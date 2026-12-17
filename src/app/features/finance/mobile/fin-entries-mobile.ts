import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finGroupByDay, finMonthRange } from '@domain/finance/fin-mobile';
import { FinanceService } from '@services/finance/finance.service';
import type {
  FinEntriesPage,
  FinEntriesQuery,
  FinEntryListItem,
  FinTotals,
} from '@services/finance/finance.types';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinMobileRow } from './fin-mobile-row';

type Quick = 'all' | 'to_verify' | 'needs_category' | 'cash';

const PAGE = 50;
const INTL: Record<string, string> = { uk: 'uk-UA', pl: 'pl-PL', en: 'en-GB' };

/** The list endpoint also returns `totals.count` (fin_entries.go); the core type omits it. */
type FinTotalsWithCount = FinTotals & { readonly count?: number };

/**
 * Phone Entries (FIN-entries-mobile board, ≤ 600 px): month chip, quick filters with counts,
 * entries grouped by day (day total without transfers), "Show more" by cursor and the floating
 * Add entry button. Rows open the entry drawer.
 */
@Component({
  selector: 'app-fin-entries-mobile',
  imports: [TranslatePipe, FinIcon, FinMobileRow, V2StatePanel],
  templateUrl: './fin-entries-mobile.html',
  styleUrl: './fin-entries-mobile.scss',
})
export class FinEntriesMobile {
  private readonly finance = inject(FinanceService);
  private readonly session = inject(FinSession);
  private readonly launcher = inject(FinEntryLauncher);
  protected readonly text = inject(FinText);

  protected readonly today = computed(() => this.session.value()?.today ?? '');
  /** `YYYY-MM`; follows the office day until the person picks a month. */
  protected readonly month = linkedSignal(() => this.today().slice(0, 7));
  protected readonly quick = signal<Quick>('all');

  private readonly query = computed<FinEntriesQuery | null>(() => {
    const month = this.month();
    if (!month) return null;
    const range = finMonthRange(month);
    const quick = this.quick();
    const cash = this.session.firstAccount('cash');
    return {
      ...range,
      limit: PAGE,
      status: quick === 'to_verify' || quick === 'needs_category' ? [quick] : undefined,
      accountId: quick === 'cash' && cash ? [cash.id] : undefined,
    };
  });

  protected readonly first = resource({
    params: () => {
      const query = this.query();
      return query ? { query, v: this.finance.changes() } : undefined;
    },
    loader: ({ params }) => this.finance.entries(params.query),
  });

  /** Counts of the To verify / Needs category chips in the picked month. */
  protected readonly counts = resource({
    params: () => {
      const month = this.month();
      return month ? { month, v: this.finance.changes() } : undefined;
    },
    loader: async ({ params }) => {
      const range = finMonthRange(params.month);
      const [verify, category] = await Promise.all(
        (['to_verify', 'needs_category'] as const).map((status) =>
          this.finance.entries({ ...range, status: [status], limit: 1 }),
        ),
      );
      return { to_verify: countOf(verify), needs_category: countOf(category) };
    },
  });

  /** Pages loaded with "Show more"; reset when the first page reloads. */
  private readonly more = linkedSignal<FinEntriesPage | undefined, FinEntriesPage[]>({
    source: () => (this.first.hasValue() ? this.first.value() : undefined),
    computation: () => [],
  });
  protected readonly loadingMore = signal(false);
  protected readonly moreError = signal(false);

  private readonly items = computed<readonly FinEntryListItem[]>(() => {
    if (!this.first.hasValue()) return [];
    return [this.first.value(), ...this.more()].flatMap((page) => page.items);
  });
  protected readonly groups = computed(() => finGroupByDay(this.items()));
  protected readonly nextCursor = computed(() => {
    if (!this.first.hasValue()) return null;
    return (this.more().at(-1) ?? this.first.value()).nextCursor;
  });
  protected readonly loaded = computed(() => this.first.hasValue());

  protected readonly quickFilters: readonly { id: Quick; key: MessageKey }[] = [
    { id: 'all', key: 'fin.entries.quickAll' },
    { id: 'to_verify', key: 'fin.status.to_verify' },
    { id: 'needs_category', key: 'fin.status.needs_category' },
    { id: 'cash', key: 'fin.entries.quickCash' },
  ];

  protected count(id: Quick): number | null {
    if (id !== 'to_verify' && id !== 'needs_category') return null;
    return this.counts.hasValue() ? this.counts.value()[id] : null;
  }

  protected dayLabel(day: string): string {
    if (day === this.today()) return this.text.t('fin.mobile.today', { date: this.text.day(day) });
    const date = new Date(`${day}T12:00:00Z`);
    const weekday = new Intl.DateTimeFormat(INTL[this.text.locale()], {
      weekday: 'short',
      timeZone: 'UTC',
    })
      .format(date)
      .replace(/\.$/, '');
    return `${weekday} ${this.text.day(day)}`;
  }

  protected pickMonth(value: string): void {
    if (/^\d{4}-\d{2}$/.test(value)) this.month.set(value);
  }

  protected openPicker(input: HTMLInputElement): void {
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  protected async showMore(): Promise<void> {
    const cursor = this.nextCursor();
    const query = this.query();
    if (!cursor || !query || this.loadingMore()) return;
    this.loadingMore.set(true);
    this.moreError.set(false);
    try {
      const page = await this.finance.entries({ ...query, cursor });
      this.more.update((pages) => [...pages, page]);
    } catch {
      this.moreError.set(true);
    } finally {
      this.loadingMore.set(false);
    }
  }

  protected add(): void {
    void this.launcher.openAdd();
  }

  protected retry(): void {
    this.first.reload();
  }
}

function countOf(page: FinEntriesPage): number {
  return (page.totals as FinTotalsWithCount).count ?? page.items.length;
}
