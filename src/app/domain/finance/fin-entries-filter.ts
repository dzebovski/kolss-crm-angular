import type {
  FinEntriesQuery,
  FinEntryListItem,
  FinEntrySource,
  FinEntryType,
  FinStatusFilter,
} from '@services/finance/finance.types';
import { finMonthRange } from './fin-mobile';

/** Entries page filters, one value each, kept in the URL query. */
export interface FinEntriesFilters {
  /** `YYYY-MM-DD`; both empty = all time. */
  readonly from: string;
  readonly to: string;
  readonly type: FinEntryType | '';
  readonly accountId: string;
  readonly categoryId: string;
  readonly personId: string;
  readonly projectId: string;
  readonly status: FinStatusFilter | '';
  readonly source: FinEntrySource | '';
  readonly q: string;
}

export const FIN_FILTER_KEYS = [
  'from',
  'to',
  'type',
  'accountId',
  'categoryId',
  'personId',
  'projectId',
  'status',
  'source',
  'q',
] as const satisfies readonly (keyof FinEntriesFilters)[];

/** URL flag for an explicit "All time" (no from / to and no other filter means this month). */
export const FIN_ALL_TIME_PARAM = 'all';

/**
 * Filters from the URL query. With no period and no other filter the page opens on the
 * current month (Entries board); any filter from a report link without dates means all time.
 */
export function finFiltersFromQuery(
  get: (key: string) => string | null,
  today: string,
): FinEntriesFilters {
  const value = (key: (typeof FIN_FILTER_KEYS)[number]) => (get(key) ?? '').split(',')[0].trim();
  const filters = Object.fromEntries(FIN_FILTER_KEYS.map((k) => [k, value(k)])) as Record<
    (typeof FIN_FILTER_KEYS)[number],
    string
  >;
  const hasAny = FIN_FILTER_KEYS.some((k) => filters[k] !== '');
  if (!hasAny && get(FIN_ALL_TIME_PARAM) === null && today) {
    const month = finMonthRange(today.slice(0, 7));
    filters.from = month.from;
    filters.to = month.to;
  }
  return filters as unknown as FinEntriesFilters;
}

/** Query params for the router (empty values dropped, All time flagged). */
export function finFiltersToQuery(filters: FinEntriesFilters): Record<string, string | null> {
  const params: Record<string, string | null> = {};
  for (const key of FIN_FILTER_KEYS) params[key] = filters[key] || null;
  params[FIN_ALL_TIME_PARAM] = !filters.from && !filters.to ? '1' : null;
  return params;
}

export function finFiltersToApi(filters: FinEntriesFilters, limit = 50): FinEntriesQuery {
  const one = <T extends string>(v: T | '') => (v ? [v] : undefined);
  return {
    from: filters.from || undefined,
    to: filters.to || undefined,
    type: one(filters.type),
    accountId: one(filters.accountId),
    categoryId: one(filters.categoryId),
    personId: one(filters.personId),
    projectId: one(filters.projectId),
    status: one(filters.status),
    source: one(filters.source),
    q: filters.q || undefined,
    limit,
  };
}

/** Period select value: `YYYY-MM` for a whole month, `all`, or `custom`. */
export function finPeriodValue(filters: Pick<FinEntriesFilters, 'from' | 'to'>): string {
  if (!filters.from && !filters.to) return 'all';
  const month = filters.from.slice(0, 7);
  const range = month ? finMonthRange(month) : null;
  return range && range.from === filters.from && range.to === filters.to ? month : 'custom';
}

/** Last `count` months, newest first (`YYYY-MM`). */
export function finRecentMonths(today: string, count = 12): readonly string[] {
  const out: string[] = [];
  let year = Number(today.slice(0, 4));
  let month = Number(today.slice(5, 7));
  for (let i = 0; i < count; i++) {
    out.push(`${year}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return out;
}

export interface FinCsvLabels {
  readonly header: readonly string[];
  readonly type: (e: FinEntryListItem) => string;
  readonly status: (e: FinEntryListItem) => string;
  readonly from: (e: FinEntryListItem) => string;
  readonly to: (e: FinEntryListItem) => string;
  readonly category: (e: FinEntryListItem) => string;
}

const csvNumber = (value: number) => value.toFixed(2).replace('.', ',');
const csvCell = (value: string) =>
  /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/** Excel-friendly CSV (UTF-8 BOM, `;`, decimal comma) of the listed entries. */
export function finEntriesCsv(items: readonly FinEntryListItem[], labels: FinCsvLabels): string {
  const rows = items.map((e) => [
    e.occurredOn,
    labels.type(e),
    csvNumber(e.signedPln),
    csvNumber(e.amount),
    e.currency,
    csvNumber(e.rate),
    labels.from(e),
    labels.to(e),
    labels.category(e),
    e.person?.name ?? e.counterparty ?? '',
    e.project?.name ?? '',
    e.forPeriod ?? '',
    labels.status(e),
    e.comment ?? '',
    e.createdBy?.name ?? '',
  ]);
  return '\ufeff' + [labels.header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
}
