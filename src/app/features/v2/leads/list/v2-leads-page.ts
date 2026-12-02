import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { I18nService } from '@core/i18n/i18n.service';
import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { isOfficeId, OFFICE_CONFIG } from '@core/office/office.config';
import { SessionService } from '@core/session/session.service';
import { formatV2ReportDate } from '@domain/v2/date-format';
import {
  V2_LEAD_PERIOD_DAYS,
  V2_LEAD_RATING_FILTERS,
  V2_LEAD_STATUS_FILTERS,
  v2PeriodStart,
  type V2LeadPeriod,
  type V2ListSort,
} from '@domain/v2/lead-list.rules';
import type { V2LeadListItem, V2LeadRating, V2LeadStatus } from '@domain/v2/lead-view.types';
import { v2PluralCategory } from '@domain/v2/plural';
import { V2LeadsListService, type V2LeadsListFilters } from '@services/v2/v2-leads-list.service';
import { UsersService } from '@services/users.service';
import { V2_NOW } from '../../core/v2-clock';
import { V2_NAV_ITEMS, type V2NavLinkItem } from '../../shell/v2-nav.config';
import { V2Button } from '../../ui/v2-button';
import { V2EmptyState } from '../../ui/v2-empty-state';
import type { V2SegmentOption } from '../../ui/v2-segmented-control';
import { V2_RATING_LABEL, V2_STATUS_LABEL } from '../../ui/v2-tone';
import { V2LeadsFilters, type V2LeadChip } from './v2-leads-filters';
import type { V2DateRange } from './v2-date-range-picker';
import { V2CreateLeadLauncher } from './v2-create-lead-launcher';
import { parseV2LeadsQuery, toV2LeadsQueryParams, type V2LeadsQuery } from './v2-leads-query';
import { V2LeadsTable } from './v2-leads-table';

/** URL update delay after typing in search, as the v1 list; also debounces the server fetch. */
const SEARCH_URL_DELAY_MS = 300;

const PERIOD_LABEL: Record<V2LeadPeriod, MessageKey> = {
  week: 'v2.leads.period.week',
  month: 'v2.leads.period.month',
  d40: 'v2.leads.period.d40',
  m6: 'v2.leads.period.m6',
  custom: 'v2.leads.period.custom',
};

const salesTab = (id: string): V2NavLinkItem =>
  V2_NAV_ITEMS.find((item): item is V2NavLinkItem => item.kind === 'link' && item.id === id)!;

// Leads home from the "KOLSS CRM v2" canvas (Main.dc.html, PAGE): title row with the Sales
// sub-tabs and Create lead, result count, filters, leads table. Data comes from
// `GET /v1/leads` (server paging, search, status/rating and period filters) and
// `GET /v1/leads/facets` (chip counts + totals) through `V2LeadsListService`; filter state
// lives in the query params, "Show more" appends the next 30-row page (D10, provisional).
@Component({
  selector: 'app-v2-leads-page',
  imports: [RouterLink, TranslatePipe, V2Button, V2EmptyState, V2LeadsFilters, V2LeadsTable],
  templateUrl: './v2-leads-page.html',
  styleUrl: './v2-leads-page.scss',
})
export class V2LeadsPage {
  private readonly leadsList = inject(V2LeadsListService);
  private readonly usersService = inject(UsersService);
  private readonly session = inject(SessionService);
  private readonly i18n = inject(I18nService);
  private readonly clock = inject(V2_NOW);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly createLead = inject(V2CreateLeadLauncher);

  // Query params, bound by `withComponentInputBinding()`.
  readonly q = input<string>();
  readonly sort = input<string>();
  readonly period = input<string>();
  readonly createdFrom = input<string>();
  readonly createdTo = input<string>();
  readonly status = input<string>();
  readonly rating = input<string>();

  protected readonly query = computed(() =>
    parseV2LeadsQuery({
      q: this.q(),
      sort: this.sort(),
      period: this.period(),
      createdFrom: this.createdFrom(),
      createdTo: this.createdTo(),
      status: this.status(),
      rating: this.rating(),
    }),
  );

  /**
   * What the search field shows. Follows the URL, except when the URL change is our own delayed
   * write: the viewer may have typed more since.
   */
  protected readonly searchText = linkedSignal<string, string>({
    source: () => this.query().q,
    computation: (q, previous) => (previous && q === this.writtenQ ? previous.value : q),
  });
  private writtenQ: string | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly tabs = [salesTab('leads'), salesTab('projects'), salesTab('clients')];

  /** The filters that go to the API. Search follows the URL, so the fetch is debounced too. */
  private readonly filters = computed<V2LeadsListFilters>(() => ({
    officeId: this.session.selectedOfficeId(),
    days: V2_LEAD_PERIOD_DAYS[this.query().period],
    createdFrom: this.query().createdFrom,
    createdTo: this.query().createdTo,
    search: this.query().q,
    statuses: this.query().statuses,
    ratings: this.query().ratings,
    sort: this.query().sort,
  }));

  /** Office + period only, ignoring search and chips: the "in this period" denominator. */
  private readonly periodFilters = computed<V2LeadsListFilters>(() => ({
    officeId: this.session.selectedOfficeId(),
    days: V2_LEAD_PERIOD_DAYS[this.query().period],
    createdFrom: this.query().createdFrom,
    createdTo: this.query().createdTo,
    search: '',
    statuses: [],
    ratings: [],
    sort: this.query().sort,
  }));

  /** The first page (30 rows). Reloads whenever the filters change; discards stale in-flight loads. */
  private readonly leadsResource = resource({
    params: () => this.filters(),
    loader: ({ params }) => this.leadsList.list(params, ''),
  });

  /**
   * Extra rows appended by "Show more", and the cursor to continue from. Both reset to their
   * defaults whenever `filters()` changes identity, alongside the "show more" busy/error state,
   * so a filter change can never leave a stale cursor, a stuck spinner or an old error behind.
   */
  private readonly moreItems = linkedSignal<V2LeadsListFilters, readonly V2LeadListItem[]>({
    source: () => this.filters(),
    computation: () => [],
  });
  /** `null` = no "Show more" fetched yet for these filters; fall back to the first page's cursor. */
  private readonly moreCursor = linkedSignal<V2LeadsListFilters, string | null>({
    source: () => this.filters(),
    computation: () => null,
  });
  protected readonly loadingMore = linkedSignal<V2LeadsListFilters, boolean>({
    source: () => this.filters(),
    computation: () => false,
  });
  protected readonly moreError = linkedSignal<V2LeadsListFilters, string>({
    source: () => this.filters(),
    computation: () => '',
  });

  /** The cursor "Show more" would use next; empty once the list has no further pages. */
  private readonly nextCursor = computed(() => {
    const manual = this.moreCursor();
    if (manual !== null) return manual;
    return this.leadsResource.hasValue() ? this.leadsResource.value().nextCursor : '';
  });
  protected readonly hasMore = computed(() => this.nextCursor() !== '');

  // Manager names come from the employees list, as in v1; resolved here rather than baked into
  // the service's mapping, so a page fetched before the employees list arrives still gets names
  // once it does, without an extra round trip to the leads endpoint.
  private readonly employeesResource = resource({
    loader: () => this.usersService.listManagers(),
  });
  private readonly managerNames = computed(() => {
    const employees = this.employeesResource.hasValue() ? this.employeesResource.value() : [];
    return new Map(employees.map((employee) => [employee.id, employee.displayName]));
  });

  /** Chip counts + shown total: office/period/search/statuses/ratings, as `matchesV2LeadChips`. */
  private readonly chipFacetsResource = resource({
    params: () => this.filters(),
    loader: ({ params }) => this.leadsList.facets(params),
  });

  /** Period total (office/period only), for "N of M in this period". */
  private readonly periodFacetsResource = resource({
    params: () => this.periodFilters(),
    loader: ({ params }) => this.leadsList.facets(params),
  });

  /** Taken when the leads arrive, so ages stay stable between reloads. */
  protected readonly now = computed(() => {
    this.leadsResource.status();
    return this.clock();
  });

  /** First load or a new filter set: no rows to keep showing. */
  protected readonly loading = computed(
    () => this.leadsResource.isLoading() && !this.leadsResource.hasValue(),
  );
  protected readonly loaded = computed(() => this.leadsResource.hasValue());

  protected readonly loadError = computed(() => {
    if (this.leadsResource.status() !== 'error') return '';
    const error = this.leadsResource.error();
    return error instanceof Error ? this.i18n.localizeError(error.message) : '';
  });

  protected readonly shownLeads = computed(() => {
    const names = this.managerNames();
    const firstPage = this.leadsResource.hasValue() ? this.leadsResource.value().items : [];
    const items = [...firstPage, ...this.moreItems()];
    return items.map((item) =>
      item.managerId ? { ...item, managerName: names.get(item.managerId) ?? null } : item,
    );
  });

  protected readonly filtersActive = computed(
    () =>
      this.query().q.trim() !== '' ||
      this.query().statuses.length > 0 ||
      this.query().ratings.length > 0,
  );

  protected readonly periodOptions = computed<readonly V2SegmentOption<V2LeadPeriod>[]>(() => {
    this.i18n.locale();
    return (Object.keys(PERIOD_LABEL) as V2LeadPeriod[]).map((value) => ({
      value,
      label: this.i18n.t(PERIOD_LABEL[value]),
    }));
  });

  /** Newest / Recent activity, as the v1 list; in Recent activity the period means "active within". */
  protected readonly sortOptions = computed<readonly V2SegmentOption<V2ListSort>[]>(() => {
    this.i18n.locale();
    return [
      { value: 'created', label: this.i18n.t('v2.list.sort.created') },
      { value: 'activity', label: this.i18n.t('v2.list.sort.activity') },
    ];
  });

  protected readonly rangeOpen = signal(false);
  protected readonly displayedPeriod = computed<V2LeadPeriod>(() =>
    this.rangeOpen() ? 'custom' : this.query().period,
  );
  protected readonly rangeFrom = computed(() => {
    const query = this.query();
    if (query.period === 'custom' && query.createdFrom) return query.createdFrom;
    const days = V2_LEAD_PERIOD_DAYS[query.period] ?? V2_LEAD_PERIOD_DAYS.d40!;
    return isoDate(v2PeriodStart(this.now(), days));
  });
  protected readonly rangeTo = computed(() => {
    const query = this.query();
    return query.period === 'custom' && query.createdTo ? query.createdTo : isoDate(this.now());
  });

  protected readonly rangeLabel = computed(() => {
    if (this.query().period === 'custom') {
      return `${formatV2ReportDate(localDate(this.rangeFrom()))} – ${formatV2ReportDate(localDate(this.rangeTo()))}`;
    }
    const days = V2_LEAD_PERIOD_DAYS[this.query().period] ?? 0;
    const today = this.now();
    return `${formatV2ReportDate(v2PeriodStart(today, days))} – ${formatV2ReportDate(today)}`;
  });

  private readonly chipFacets = computed(() =>
    this.chipFacetsResource.hasValue() ? this.chipFacetsResource.value() : null,
  );

  protected readonly statusChips = computed<readonly V2LeadChip<V2LeadStatus>[]>(() => {
    const facets = this.chipFacets();
    return V2_LEAD_STATUS_FILTERS.map((value) => ({
      value,
      labelKey: V2_STATUS_LABEL[value],
      count: facets?.v2Status[value] ?? 0,
      selected: this.query().statuses.includes(value),
    }));
  });

  protected readonly ratingChips = computed<readonly V2LeadChip<V2LeadRating>[]>(() => {
    const facets = this.chipFacets();
    return V2_LEAD_RATING_FILTERS.map((value) => ({
      value,
      labelKey: V2_RATING_LABEL[value],
      count: facets?.rating[value] ?? 0,
      selected: this.query().ratings.includes(value),
    }));
  });

  /** The bold count in the result row: every lead matching the current filters, not just loaded. */
  protected readonly shownCount = computed(() =>
    this.chipFacetsResource.hasValue() ? this.chipFacetsResource.value().total : 0,
  );
  protected readonly shownNoun = computed(() =>
    this.i18n.t(`v2.leads.shown.${v2PluralCategory(this.i18n.locale(), this.shownCount())}`),
  );
  protected readonly shownContext = computed(() =>
    this.filtersActive()
      ? this.i18n.t('v2.leads.ofInPeriod', {
          total: this.periodFacetsResource.hasValue() ? this.periodFacetsResource.value().total : 0,
          office: this.officeLabel(),
        })
      : this.i18n.t('v2.leads.inPeriod', { office: this.officeLabel() }),
  );

  private readonly officeLabel = computed(() => {
    const filter = this.session.officeFilter();
    return this.i18n.t(isOfficeId(filter) ? OFFICE_CONFIG[filter].nameKey : 'office.all');
  });

  protected retry(): void {
    this.leadsResource.reload();
    this.chipFacetsResource.reload();
    this.periodFacetsResource.reload();
  }

  protected openCreateLead(): void {
    void this.createLead.open();
  }

  /**
   * One `GET /v1/leads` request at the current cursor, appended to the accumulated rows. Guards
   * against a double click while a request is in flight, and discards the response if the
   * filters changed while it was in flight (the `filters()` computed then returns a new object,
   * so the identity check below fails and the stale response is dropped instead of applied).
   */
  protected showMore(): void {
    if (this.loadingMore()) return;
    const cursor = this.nextCursor();
    if (!cursor) return;
    const requestFilters = this.filters();
    this.loadingMore.set(true);
    this.moreError.set('');
    this.leadsList.list(requestFilters, cursor).then(
      (page) => {
        const stale = requestFilters !== this.filters();
        this.loadingMore.set(false);
        if (stale) return;
        this.moreItems.update((items) => [...items, ...page.items]);
        this.moreCursor.set(page.nextCursor);
      },
      (error: unknown) => {
        const stale = requestFilters !== this.filters();
        this.loadingMore.set(false);
        if (stale) return;
        this.moreError.set(error instanceof Error ? this.i18n.localizeError(error.message) : '');
      },
    );
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  protected onSearch(text: string): void {
    this.searchText.set(text);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.navigate({ q: text }), SEARCH_URL_DELAY_MS);
  }

  protected onPeriod(period: V2LeadPeriod): void {
    this.rangeOpen.set(false);
    this.navigate({ period });
  }

  protected onSort(sort: V2ListSort): void {
    this.navigate({ sort });
  }

  protected openCustomRange(): void {
    this.rangeOpen.set(true);
  }

  protected applyCustomRange(range: V2DateRange): void {
    this.rangeOpen.set(false);
    this.navigate({ period: 'custom', createdFrom: range.from, createdTo: range.to });
  }

  protected toggleStatus(status: V2LeadStatus): void {
    const statuses = this.query().statuses;
    this.navigate({
      statuses: statuses.includes(status)
        ? statuses.filter((value) => value !== status)
        : [...statuses, status],
    });
  }

  protected toggleRating(rating: V2LeadRating): void {
    const ratings = this.query().ratings;
    this.navigate({
      ratings: ratings.includes(rating)
        ? ratings.filter((value) => value !== rating)
        : [...ratings, rating],
    });
  }

  /** Clears search and chips; the period stays, as on the board. */
  protected clearFilters(): void {
    clearTimeout(this.searchTimer);
    this.searchText.set('');
    this.navigate({ q: '', statuses: [], ratings: [] });
  }

  private navigate(patch: Partial<V2LeadsQuery>): void {
    const queryParams = toV2LeadsQueryParams({ ...this.query(), q: this.searchText(), ...patch });
    this.writtenQ = queryParams['q'] ?? '';
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
