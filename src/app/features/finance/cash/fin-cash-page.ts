import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finMaskAmount, finParseAmount, roundMoney } from '@domain/finance/fin-money';
import { FinanceHttp } from '@services/finance/finance-http';
import { FinanceService } from '@services/finance/finance.service';
import type { FinEntryListItem } from '@services/finance/finance.types';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { FinTypeTag } from '../ui/fin-type-tag';

const PAGE = 50;

/**
 * Cash box page (owner decision 2026-12-18, replaces the Count cash popup): current cash
 * balance, the count / correction form for managers (a difference is saved by the API as an
 * Adjustment) and every entry that moved cash, all time.
 */
@Component({
  selector: 'app-fin-cash-page',
  imports: [RouterLink, TranslatePipe, V2Button, V2StatePanel, FinFlowLine, FinIcon, FinTypeTag],
  templateUrl: './fin-cash-page.html',
  styleUrl: './fin-cash-page.scss',
})
export class FinCashPage {
  private readonly finance = inject(FinanceService);
  private readonly http = inject(FinanceHttp);
  private readonly toast = inject(FinToastService);
  protected readonly launcher = inject(FinEntryLauncher);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly overview = resource({
    params: () => ({ v: this.http.changes() }),
    loader: () => this.finance.overview(),
  });
  protected readonly cash = computed(() =>
    this.overview.hasValue()
      ? (this.overview.value().balances.find((b) => b.kind === 'cash') ?? null)
      : null,
  );
  protected readonly cashId = computed(
    () => this.cash()?.accountId ?? this.session.firstAccount('cash')?.id ?? '',
  );
  protected readonly today = computed(() =>
    this.overview.hasValue() ? this.text.date(this.overview.value().today) : '',
  );
  protected readonly lastCount = computed(() => {
    const at = this.cash()?.countedAt;
    return at ? this.text.t('fin.overview.capCounted', { date: this.text.day(at) }) : '';
  });

  // Cash movements: all time, newest first, cursor "Show more".
  protected readonly firstPage = resource({
    params: () =>
      this.cashId() ? { accountId: this.cashId(), v: this.http.changes() } : undefined,
    loader: ({ params }) => this.finance.entries({ accountId: [params.accountId], limit: PAGE }),
  });
  private readonly more = linkedSignal<
    unknown,
    { items: FinEntryListItem[]; cursor: string | null }
  >({
    source: () => this.firstPage.value(),
    computation: (page) => ({
      items: [],
      cursor: (page as { nextCursor?: string | null } | undefined)?.nextCursor ?? null,
    }),
  });
  protected readonly items = computed(() => [
    ...(this.firstPage.value()?.items ?? []),
    ...this.more().items,
  ]);
  protected readonly hasMore = computed(() => !!this.more().cursor);
  protected readonly totalsLine = computed(() => {
    const totals = this.firstPage.value()?.totals;
    if (!totals) return '';
    return this.text.t('fin.cashPage.inOut', {
      in: this.text.money(totals.inPln, 'none'),
      out: this.text.money(totals.outPln, 'none'),
      count: String(totals.count ?? this.items().length),
    });
  });
  protected readonly loadingMore = signal(false);

  // Count / correction form.
  protected readonly countedText = signal('');
  protected readonly reason = signal('');
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly counted = computed(() => finParseAmount(this.countedText()));
  protected readonly diff = computed(() => {
    const counted = this.counted();
    const cash = this.cash();
    return counted === null || !cash ? 0 : roundMoney(counted - cash.balancePln);
  });
  protected readonly showCountedError = computed(() => this.submitted() && this.counted() === null);
  protected readonly showReasonError = computed(
    () => this.submitted() && this.diff() !== 0 && !this.reason().trim(),
  );
  protected readonly hint = computed(() => {
    const cash = this.cash();
    const counted = this.counted();
    if (!cash || counted === null) return '';
    return this.diff() === 0
      ? this.text.t('fin.cash.footZero')
      : this.text.t('fin.cash.footAdjust', {
          diff: this.text.money(this.diff()),
          after: this.text.money(counted, 'none'),
        });
  });

  protected type(input: HTMLInputElement): void {
    const masked = finMaskAmount(input.value);
    if (masked !== input.value) input.value = masked;
    this.countedText.set(masked);
  }

  protected reset(): void {
    this.countedText.set('');
    this.reason.set('');
    this.submitted.set(false);
    this.error.set(null);
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);
    const counted = this.counted();
    const cash = this.cash();
    if (counted === null || !cash || this.showReasonError() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      const result = await this.finance.countCash({
        countedPln: counted,
        reason: this.reason().trim() || null,
        accountId: cash.accountId,
      });
      this.reset();
      this.toast.show(
        this.text.t('fin.cash.saved', { amount: this.text.money(result.countedPln, 'none') }),
      );
    } catch (error) {
      this.error.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected async showMore(): Promise<void> {
    const cursor = this.more().cursor;
    if (!cursor || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await this.finance.entries({
        accountId: [this.cashId()],
        limit: PAGE,
        cursor,
      });
      this.more.update((m) => ({ items: [...m.items, ...page.items], cursor: page.nextCursor }));
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.loadingMore.set(false);
    }
  }

  /** Signed for the cash box: money into cash is +, out of cash is −. */
  protected cashAmount(e: FinEntryListItem): number {
    const id = this.cashId();
    const into = e.to?.id === id || (e.type === 'adjustment' && e.adjSign === 1);
    return into ? Math.abs(e.signedPln) : -Math.abs(e.signedPln);
  }

  protected retry(): void {
    this.overview.reload();
    this.firstPage.reload();
  }
}
