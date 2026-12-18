import { Component, computed, inject, resource, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finClosingByMonth,
  finIssuesByMonth,
  finMonthBounds,
  finRecentMonths,
} from '@domain/finance/fin-admin';
import { finMoney } from '@domain/finance/fin-money';
import { FinAdminService } from '@services/finance/fin-admin.service';
import { FinanceService } from '@services/finance/finance.service';
import type { FinMonthClose } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';

const STEP = 6;
const ISSUE_LIMIT = 200;

interface MonthRow {
  readonly month: string;
  readonly inPln: number;
  readonly outPln: number;
  readonly bank: number | null;
  readonly cash: number | null;
  readonly toVerify: number;
  readonly needsCategory: number;
  readonly mismatch: boolean;
  readonly issues: number;
  readonly closed: boolean;
  readonly closure: FinMonthClose | null;
}

// Month close (MonthClose.dc.html, manager+): last months with In / Out (entries totals,
// transfers excluded), closing Bank / Cash (cashflow report), open issues (To verify, Needs
// category, bank mismatch on the current month). Close needs 0 issues; the owner may close
// anyway. Closed months show who closed them and can be reopened.
@Component({
  selector: 'app-fin-month-close-page',
  imports: [FinIcon, TranslatePipe, V2Button, V2StatePanel],
  templateUrl: './fin-month-close-page.html',
  styleUrl: './fin-month-close-page.scss',
})
export class FinMonthClosePage {
  private readonly admin = inject(FinAdminService);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly count = signal(STEP);
  protected readonly busyMonth = signal<string | null>(null);
  protected readonly error = signal('');

  private readonly today = computed(() => this.session.value()?.today ?? '');
  protected readonly months = computed(() =>
    this.today() ? finRecentMonths(this.today(), this.count()) : [],
  );

  protected readonly data = resource({
    params: () =>
      this.months().length
        ? { months: this.months(), today: this.today(), v: this.admin.changes() }
        : undefined,
    loader: async ({ params }) => {
      const from = finMonthBounds(params.months[params.months.length - 1]).from;
      const [cashflow, totals, open, overview] = await Promise.all([
        this.admin.cashflow(from, params.today),
        Promise.all(
          params.months.map((m) => this.finance.entries({ ...finMonthBounds(m), limit: 1 })),
        ),
        this.finance.entries({
          from,
          to: params.today,
          status: ['to_verify', 'needs_category'],
          limit: ISSUE_LIMIT,
        }),
        this.finance.overview().catch(() => null),
      ]);
      return { cashflow, totals, open, overview };
    },
  });

  /** Who / when closed; the route may not exist yet, so a failure only hides these details. */
  private readonly closures = resource({
    params: () => ({ v: this.admin.changes() }),
    loader: () => this.admin.monthCloses(),
  });

  protected readonly capped = computed(
    () => this.data.hasValue() && !!this.data.value().open.nextCursor,
  );

  protected readonly rows = computed<readonly MonthRow[]>(() => {
    if (!this.data.hasValue()) return [];
    const { cashflow, totals, open, overview } = this.data.value();
    const closing = finClosingByMonth(cashflow);
    const issues = finIssuesByMonth(open.items);
    const closures = this.closures.hasValue() ? this.closures.value() : [];
    const closedMonths = this.session.closedMonths();
    const current = this.today().slice(0, 7);
    const mismatchNow =
      !!overview?.attention.mismatch ||
      !!overview?.balances.some((b) => b.kind === 'bank' && !!b.mismatchPln);
    return this.months().map((month, i) => {
      const t = totals[i]?.totals;
      // Server month state wins (counts, mismatch, closed); entries are the fallback.
      const state = closures.find((x) => x.month === month);
      const issue = state ?? issues.get(month) ?? { toVerify: 0, needsCategory: 0 };
      const mismatch = state ? !!state.mismatchPln : month === current && mismatchNow;
      const c = closing.get(month);
      return {
        month,
        inPln: t?.inPln ?? 0,
        outPln: t?.outPln ?? 0,
        bank: c ? c.bank : null,
        cash: c ? c.cash : null,
        toVerify: issue.toVerify,
        needsCategory: issue.needsCategory,
        mismatch,
        issues: issue.toVerify + issue.needsCategory + (mismatch ? 1 : 0),
        closed: state ? state.isClosed : closedMonths.includes(month),
        closure: state?.isClosed ? state : null,
      };
    });
  });

  /** Table figure without the currency, as the board shows it: `+36 150,00`. */
  protected figure(value: number, sign: 'always' | 'auto'): string {
    return finMoney(value, sign, '').trim();
  }

  protected monthName(month: string): string {
    return this.text.month(month);
  }

  protected async close(row: MonthRow, force = false): Promise<void> {
    if (this.busyMonth()) return;
    this.busyMonth.set(row.month);
    this.error.set('');
    try {
      await this.admin.closeMonth(row.month, force && this.session.isOwner());
      const name = this.monthName(row.month);
      this.toast.show(this.text.t('fin.admin.month.closedToast', { month: name }), () => {
        void this.reopen(row);
      });
    } catch (error) {
      this.error.set(this.text.error(error, { month: row.month }));
    } finally {
      this.busyMonth.set(null);
    }
  }

  protected async reopen(row: MonthRow): Promise<void> {
    if (this.busyMonth()) return;
    this.busyMonth.set(row.month);
    this.error.set('');
    try {
      await this.admin.reopenMonth(row.month);
      this.toast.show(
        this.text.t('fin.admin.month.reopenedToast', { month: this.monthName(row.month) }),
      );
    } catch (error) {
      this.error.set(this.text.error(error, { month: row.month }));
    } finally {
      this.busyMonth.set(null);
    }
  }

  protected showEarlier(): void {
    this.count.update((n) => n + STEP);
  }
}
