// Pure rules of the Finance Admin screens (F8): bank import preview, categorise queue,
// people pay, category codes, month close. No Angular, no locale.

import type {
  FinCashflowReport,
  FinImport,
  FinImportLine,
  FinListBody,
} from '@services/finance/fin-admin.types';
import type { FinEntryListItem, FinEntryStatus } from '@services/finance/finance.types';
import { roundMoney } from './fin-money';

/** Bare array or `{ items }` → array. */
export function finListItems<T>(body: FinListBody<T> | null | undefined): readonly T[] {
  if (!body) return [];
  return Array.isArray(body) ? body : ((body as { items?: readonly T[] }).items ?? []);
}

// ---- Bank import -----------------------------------------------------------------------------

export type FinImportLineState = 'new' | 'match' | 'duplicate';
export type FinImportFilter = 'all' | FinImportLineState;

export function finImportLineState(line: FinImportLine): FinImportLineState {
  if (line.duplicate) return 'duplicate';
  return line.match ? 'match' : 'new';
}

export function finImportCounts(
  lines: readonly FinImportLine[],
): Readonly<Record<FinImportFilter, number>> {
  const counts = { all: lines.length, new: 0, match: 0, duplicate: 0 };
  for (const line of lines) counts[finImportLineState(line)]++;
  return counts;
}

/** Lines ticked by default: everything except duplicates. */
export function finDefaultImportSelection(lines: readonly FinImportLine[]): ReadonlySet<string> {
  return new Set(lines.filter((l) => !l.duplicate).map((l) => l.id));
}

/** Latest import that was not undone. */
export function finLastImport(imports: readonly FinImport[]): FinImport | null {
  return (
    [...imports]
      .filter((i) => !i.undoneAt)
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0] ?? null
  );
}

/** Months (`YYYY-MM`) an import's lines fall in. */
export function finImportMonths(item: Pick<FinImport, 'periodFrom' | 'periodTo'>): string[] {
  const from = (item.periodFrom ?? item.periodTo)?.slice(0, 7);
  const to = (item.periodTo ?? item.periodFrom)?.slice(0, 7);
  if (!from || !to) return [];
  const months: string[] = [];
  for (let m = from; m <= to && months.length < 120; m = finAddMonths(m, 1)) months.push(m);
  return months;
}

export function finImportTouchesClosedMonth(
  item: Pick<FinImport, 'periodFrom' | 'periodTo'>,
  closedMonths: readonly string[],
): boolean {
  return finImportMonths(item).some((m) => closedMonths.includes(m));
}

/** Only the last import can be undone, and not when it touches a closed month. */
export function finUndoableImportId(
  imports: readonly FinImport[],
  closedMonths: readonly string[],
): string | null {
  const last = finLastImport(imports);
  if (!last || finImportTouchesClosedMonth(last, closedMonths)) return null;
  return last.id;
}

// ---- Categorise ------------------------------------------------------------------------------

/** `ORLEN Warszawa`, `orlen  warszawa ` → `orlen warszawa`. */
export function finCounterpartyKey(counterparty: string | null | undefined): string {
  return (counterparty ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** First word of a counterparty, as the "Apply to all from ORLEN" label shows it. */
export function finCounterpartyShort(counterparty: string | null | undefined): string {
  return (counterparty ?? '').trim().split(/\s+/)[0] ?? '';
}

export interface FinCategoriseSuggestion {
  readonly categoryId: string | null;
  readonly personId: string | null;
}

/**
 * Counterparty → category / person of the most recent already categorised entry with that
 * counterparty (bank lines categorised earlier). Entries come newest first.
 */
export function finCounterpartySuggestions(
  entries: readonly FinEntryListItem[],
): ReadonlyMap<string, FinCategoriseSuggestion> {
  const map = new Map<string, FinCategoriseSuggestion>();
  for (const entry of entries) {
    const key = finCounterpartyKey(entry.counterparty);
    if (!key || map.has(key) || entry.status === 'needs_category' || !entry.category) continue;
    map.set(key, { categoryId: entry.category.id, personId: entry.person?.id ?? null });
  }
  return map;
}

export interface FinCategoriseDraft {
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly projectId: string | null;
  readonly applyAll: boolean;
  readonly suggested: boolean;
}

/** Start values of a queue row: what the entry has, else the counterparty suggestion. */
export function finCategoriseStart(
  entry: FinEntryListItem,
  suggestions: ReadonlyMap<string, FinCategoriseSuggestion>,
): FinCategoriseDraft {
  const hint = suggestions.get(finCounterpartyKey(entry.counterparty));
  const categoryId = entry.category?.id ?? hint?.categoryId ?? null;
  return {
    categoryId,
    personId: entry.person?.id ?? hint?.personId ?? null,
    projectId: entry.project?.id ?? null,
    applyAll: false,
    suggested: !entry.category && !!hint?.categoryId,
  };
}

/** A row can be saved once it leaves Needs category: expense → category, income → project. */
export function finCategoriseReady(
  entry: Pick<FinEntryListItem, 'type'>,
  draft: Pick<FinCategoriseDraft, 'categoryId' | 'projectId'>,
): boolean {
  if (entry.type === 'income') return !!draft.projectId;
  if (entry.type === 'expense') return !!draft.categoryId;
  return false;
}

/** Ids of other rows with the same counterparty (the "Apply to all from …" targets). */
export function finSameCounterpartyIds(
  entries: readonly Pick<FinEntryListItem, 'id' | 'counterparty' | 'type'>[],
  source: Pick<FinEntryListItem, 'id' | 'counterparty' | 'type'>,
): string[] {
  const key = finCounterpartyKey(source.counterparty);
  if (!key) return [];
  return entries
    .filter(
      (e) =>
        e.id !== source.id && e.type === source.type && finCounterpartyKey(e.counterparty) === key,
    )
    .map((e) => e.id);
}

// ---- People ----------------------------------------------------------------------------------

/** Tax per month in PLN: fixed amount, or `%` of the rate. */
export function finPersonTax(
  rate: number | null,
  taxAmount: number | null,
  taxPercent: number | null,
): number | null {
  if (taxAmount != null) return taxAmount;
  if (taxPercent != null && rate != null) return roundMoney((rate * taxPercent) / 100);
  return null;
}

/** Monthly cost = rate + tax; `null` while the rate isn't set. */
export function finPersonMonthlyCost(
  rate: number | null,
  taxAmount: number | null,
  taxPercent: number | null,
): number | null {
  if (rate == null) return null;
  return roundMoney(rate + (finPersonTax(rate, taxAmount, taxPercent) ?? 0));
}

/** Parses a typed percent `23`, `12,5` → number in 0..100, else null. */
export function finParsePercent(text: string): number | null {
  const cleaned = text.replace(/[\s%]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value >= 0 && value <= 100 ? value : null;
}

// ---- Categories ------------------------------------------------------------------------------

const TRANSLIT: Readonly<Record<string, string>> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
  '&': 'and',
};

/** `Business trips` → `business_trips`, unique among `taken` (`_2`, `_3` …), ≤ 40 chars. */
export function finCategoryCode(name: string, taken: readonly string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[ąćęłńóśźż&]/g, (ch) => TRANSLIT[ch] ?? '')
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 36) || 'category';
  let code = base;
  for (let n = 2; taken.includes(code); n++) code = `${base}_${n}`;
  return code;
}

// ---- Month close -----------------------------------------------------------------------------

/** `2026-12` + 1 → `2027-01`. */
export function finAddMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Last `count` months up to the month of `today`, newest first. */
export function finRecentMonths(today: string, count: number): string[] {
  const current = today.slice(0, 7);
  return Array.from({ length: count }, (_, i) => finAddMonths(current, -i));
}

/** First and last day of a `YYYY-MM` month. */
export function finMonthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

export interface FinMonthIssues {
  readonly toVerify: number;
  readonly needsCategory: number;
}

/** Counts of open statuses per month (`YYYY-MM`); deleted entries are ignored. */
export function finIssuesByMonth(
  entries: readonly Pick<FinEntryListItem, 'occurredOn' | 'status' | 'deletedAt'>[],
): ReadonlyMap<string, FinMonthIssues> {
  const map = new Map<string, { toVerify: number; needsCategory: number }>();
  const bump = (month: string, status: FinEntryStatus) => {
    const row = map.get(month) ?? { toVerify: 0, needsCategory: 0 };
    if (status === 'to_verify') row.toVerify++;
    if (status === 'needs_category') row.needsCategory++;
    map.set(month, row);
  };
  for (const e of entries) if (!e.deletedAt) bump(e.occurredOn.slice(0, 7), e.status);
  return map;
}

/** Closing balance per month for bank and cash accounts (summed by kind). */
export function finClosingByMonth(
  report: FinCashflowReport | null | undefined,
): ReadonlyMap<string, { bank: number; cash: number }> {
  const map = new Map<string, { bank: number; cash: number }>();
  for (const account of report?.accounts ?? []) {
    if (account.kind !== 'bank' && account.kind !== 'cash') continue;
    for (const m of account.months) {
      const row = map.get(m.month) ?? { bank: 0, cash: 0 };
      if (account.kind === 'bank') row.bank = roundMoney(row.bank + m.closingPln);
      else row.cash = roundMoney(row.cash + m.closingPln);
      map.set(m.month, row);
    }
  }
  return map;
}
