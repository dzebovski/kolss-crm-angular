import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finEntriesCsv,
  finFiltersFromQuery,
  finFiltersToApi,
  finFiltersToQuery,
  finPeriodValue,
  finRecentMonths,
  type FinEntriesFilters,
} from '@domain/finance/fin-entries-filter';
import { finMonthRange } from '@domain/finance/fin-mobile';
import { FinanceHttp } from '@services/finance/finance-http';
import { FinanceService } from '@services/finance/finance.service';
import type {
  FinBulkAction,
  FinEntryListItem,
  FinEntryType,
  FinStatusFilter,
} from '@services/finance/finance.types';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher, finMobileSignal } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinEntriesMobile } from '../mobile/fin-entries-mobile';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinIcon } from '../ui/fin-icon';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinToastService } from '../ui/fin-toast';
import { FinTypeTag } from '../ui/fin-type-tag';

const PAGE = 50;
const EXPORT_PAGE = 200;

/**
 * Entries (Entries, EntriesAccountant, EntriesEmpty boards): filters kept in the URL, quick
 * filters, In / Out / Net for the whole filter, cursor "Show more", bulk actions for managers.
 * Phones get the mobile list instead.
 */
@Component({
  selector: 'app-fin-entries-page',
  imports: [
    RouterLink,
    TranslatePipe,
    V2Button,
    V2StatePanel,
    FinEntriesMobile,
    FinFlowLine,
    FinIcon,
    FinStatusBadge,
    FinTypeTag,
  ],
  templateUrl: './fin-entries-page.html',
  styleUrl: './fin-entries-page.scss',
  host: { '[class.is-mobile]': 'mobile()' },
})
export class FinEntriesPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly finance = inject(FinanceService);
  private readonly http = inject(FinanceHttp);
  private readonly toast = inject(FinToastService);
  protected readonly launcher = inject(FinEntryLauncher);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);
  protected readonly mobile = finMobileSignal();

  private readonly query = toSignal(this.route.queryParamMap);
  protected readonly today = computed(() => this.session.value()?.today ?? '');
  protected readonly filters = computed<FinEntriesFilters>(() => {
    const map = this.query();
    return finFiltersFromQuery((k) => map?.get(k) ?? null, this.today());
  });

  protected readonly types: readonly FinEntryType[] = [
    'expense',
    'contribution',
    'income',
    'transfer',
    'adjustment',
  ];
  protected readonly statuses: readonly FinStatusFilter[] = [
    'to_verify',
    'verified',
    'needs_category',
    'deleted',
  ];
  protected readonly months = computed(() => (this.today() ? finRecentMonths(this.today()) : []));
  protected readonly period = computed(() => finPeriodValue(this.filters()));

  protected readonly firstPage = resource({
    params: () =>
      this.mobile() || !this.today()
        ? undefined
        : { q: finFiltersToApi(this.filters(), PAGE), v: this.http.changes() },
    loader: ({ params }) => this.finance.entries(params.q),
  });
  /** Pages added by "Show more" (reset when the first page reloads). */
  protected readonly more = linkedSignal<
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
  protected readonly totals = computed(() => this.firstPage.value()?.totals ?? null);
  protected readonly count = computed(() => this.totals()?.count ?? this.items().length);
  protected readonly loadingMore = signal(false);
  protected readonly exporting = signal(false);

  /** Global attention counts for the quick filter chips. */
  private readonly overview = resource({
    params: () => (this.mobile() ? undefined : { v: this.http.changes() }),
    loader: () => this.finance.overview(),
  });
  protected readonly attention = computed(() =>
    this.overview.hasValue() ? this.overview.value().attention : null,
  );
  protected readonly cashId = computed(() => this.session.firstAccount('cash')?.id ?? '');
  protected readonly quick = computed(() => {
    const f = this.filters();
    if (f.status === 'to_verify') return 'to_verify';
    if (f.status === 'needs_category') return 'needs_category';
    if (f.accountId && f.accountId === this.cashId()) return 'cash';
    return f.status || f.accountId ? '' : 'all';
  });

  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly selectable = computed(() =>
    this.items().filter((e) => !e.deletedAt && !e.monthClosed),
  );
  protected readonly allSelected = computed(
    () => this.selectable().length > 0 && this.selectable().every((e) => this.selected().has(e.id)),
  );
  protected readonly bulkMode = signal<'category' | 'project' | null>(null);
  protected readonly bulkValue = signal('');
  protected readonly bulkBusy = signal(false);

  protected setFilter<K extends keyof FinEntriesFilters>(
    key: K,
    value: FinEntriesFilters[K],
  ): void {
    this.navigate({ ...this.filters(), [key]: value });
  }

  protected setPeriod(value: string): void {
    if (value === 'all') this.navigate({ ...this.filters(), from: '', to: '' });
    else if (value !== 'custom') this.navigate({ ...this.filters(), ...finMonthRange(value) });
  }

  protected setQuick(value: 'all' | 'to_verify' | 'needs_category' | 'cash'): void {
    const f = { ...this.filters(), status: '' as const, accountId: '' };
    if (value === 'to_verify' || value === 'needs_category') {
      this.navigate({ ...f, status: value });
    } else if (value === 'cash') {
      this.navigate({ ...f, accountId: this.cashId() });
    } else {
      this.navigate(f);
    }
  }

  protected clearFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  private navigate(filters: FinEntriesFilters): void {
    this.selected.set(new Set());
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: finFiltersToQuery(filters),
      replaceUrl: true,
    });
  }

  protected periodLabel(): string {
    const f = this.filters();
    return this.text.t('fin.entries.custom', {
      from: f.from ? this.text.date(f.from) : '…',
      to: f.to ? this.text.date(f.to) : '…',
    });
  }

  protected async showMore(): Promise<void> {
    const cursor = this.more().cursor;
    if (!cursor || this.loadingMore()) return;
    this.loadingMore.set(true);
    try {
      const page = await this.finance.entries({ ...finFiltersToApi(this.filters(), PAGE), cursor });
      this.more.update((m) => ({ items: [...m.items, ...page.items], cursor: page.nextCursor }));
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.loadingMore.set(false);
    }
  }

  protected toggle(id: string): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
    this.bulkMode.set(null);
    this.bulkValue.set('');
  }

  protected toggleAll(): void {
    this.selected.set(this.allSelected() ? new Set() : new Set(this.selectable().map((e) => e.id)));
  }

  protected async bulk(action: FinBulkAction, value: string | null = null): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length || this.bulkBusy()) return;
    this.bulkBusy.set(true);
    try {
      const result = await this.finance.bulk({ ids, action, value });
      const done = this.text.plural('fin.entries.bulkDone', result.updated);
      this.toast.show(
        result.skipped
          ? `${done} · ${this.text.t('fin.entries.skipped', { n: result.skipped })}`
          : done,
      );
      this.selected.set(new Set());
      this.bulkMode.set(null);
      this.bulkValue.set('');
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.bulkBusy.set(false);
    }
  }

  /** CSV of every entry under the current filters (all pages). */
  protected async exportCsv(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const all: FinEntryListItem[] = [];
      let cursor: string | undefined;
      do {
        const page = await this.finance.entries({
          ...finFiltersToApi(this.filters(), EXPORT_PAGE),
          cursor,
        });
        all.push(...page.items);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      const t = (k: MessageKey) => this.text.t(k);
      const csv = finEntriesCsv(all, {
        header: [
          t('fin.col.date'),
          t('fin.col.type'),
          t('fin.entries.amountPln'),
          t('fin.field.amount'),
          t('fin.field.currency'),
          t('fin.field.rate'),
          t('fin.field.from'),
          t('fin.field.to'),
          t('fin.col.category'),
          t('fin.col.person'),
          t('fin.col.project'),
          t('fin.col.forPeriod'),
          t('fin.col.status'),
          t('fin.field.comment'),
          t('fin.col.createdBy'),
        ],
        type: (e) => this.text.type(e.type),
        status: (e) => this.text.status(e.deletedAt ? 'deleted' : e.status),
        from: (e) => e.from?.name ?? (e.type === 'income' ? t('fin.account.client') : ''),
        to: (e) => e.to?.name ?? '',
        category: (e) => this.categoryName(e),
      });
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `finance-entries-${this.filters().from || 'all'}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      this.toast.show(this.text.t('fin.entries.exportFailed'));
    } finally {
      this.exporting.set(false);
    }
  }

  protected categoryName(e: FinEntryListItem): string {
    return e.category ? this.text.categoryName(this.session.categoryById().get(e.category.id)) : '';
  }

  protected amountClass(e: FinEntryListItem): string {
    if (e.type === 'transfer') return 'amt amt--move';
    return e.signedPln < 0 ? 'amt' : 'amt amt--in';
  }
}
