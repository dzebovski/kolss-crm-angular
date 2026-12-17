import type {
  FinAccountRef,
  FinEntryListItem,
  FinEntryType,
  FinMoneyBalance,
  FinTemplate,
} from '@services/finance/finance.types';
import { finMaskAmount, roundMoney } from './fin-money';

// Pure helpers of the phone screens (Mobile page boards: FIN-mobile-home, FIN-add-entry-mobile,
// FIN-entries-mobile). Locale-free: the components translate the parts.

/** Entry types offered by the phone type switch (adjustments come from Count cash). */
export const FIN_MOBILE_TYPES: readonly FinEntryType[] = [
  'expense',
  'contribution',
  'income',
  'transfer',
];

/** Category cells before "More" on the phone grid (board: 8 cells = 7 + More). */
export const FIN_MOBILE_TOP_CATEGORIES = 7;

export type FinKeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'del';

/** Amount text after a keypad press (`1 250,5` + `0` → `1 250,50`). Keeps ≤ 10 integer digits. */
export function finKeypadPress(text: string, key: FinKeypadKey): string {
  if (key === 'del') return finMaskAmount(text.slice(0, -1).replace(/\s$/, ''));
  if (key === ',') return text.includes(',') ? text : finMaskAmount(`${text || '0'},`);
  const comma = text.indexOf(',');
  if (comma >= 0 && text.length - comma > 2) return text;
  if (comma < 0 && text.replace(/\D/g, '').length >= 10) return text;
  return finMaskAmount(text + key);
}

/**
 * Orders items by how often their id appears in `used` (most used first); ties keep the
 * incoming order. Used for source chips and the category grid ("most used first").
 */
export function finRankByUse<T extends { readonly id: string }>(
  items: readonly T[],
  used: readonly (string | null | undefined)[],
): readonly T[] {
  const counts = new Map<string, number>();
  for (const id of used) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  return items
    .map((item, index) => ({ item, index, n: counts.get(item.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.index - b.index)
    .map((row) => row.item);
}

/** Templates the phone sheet can repeat (no adjustments). */
export function finMobileTemplates(templates: readonly FinTemplate[]): readonly FinTemplate[] {
  return templates.filter((t) => FIN_MOBILE_TYPES.includes(t.type));
}

export interface FinDayGroup {
  readonly day: string;
  readonly items: readonly FinEntryListItem[];
  /** Day total in PLN without transfers. */
  readonly totalPln: number;
  /** Every entry of the day is a transfer (header says "Transfer only"). */
  readonly transferOnly: boolean;
}

/** Groups entries (already newest first) by `occurredOn`; the day total excludes transfers. */
export function finGroupByDay(items: readonly FinEntryListItem[]): readonly FinDayGroup[] {
  const groups: { day: string; items: FinEntryListItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.day === item.occurredOn) last.items.push(item);
    else groups.push({ day: item.occurredOn, items: [item] });
  }
  return groups.map((group) => {
    const counted = group.items.filter((i) => i.type !== 'transfer');
    return {
      day: group.day,
      items: group.items,
      totalPln: roundMoney(counted.reduce((sum, i) => sum + i.signedPln, 0)),
      transferOnly: counted.length === 0,
    };
  });
}

/** What a phone row shows first: the category, the destination account, or "Needs category". */
export type FinRowWhat =
  | { readonly kind: 'category'; readonly entry: FinEntryListItem }
  | { readonly kind: 'account'; readonly account: FinAccountRef }
  | { readonly kind: 'needsCategory' }
  | { readonly kind: 'project'; readonly name: string }
  | { readonly kind: 'none' };

export interface FinRowParts {
  readonly what: FinRowWhat;
  /** Person or counterparty after the dot. */
  readonly who: string | null;
  /** Where the money came from (`null` = client). */
  readonly source: FinAccountRef | null;
}

/**
 * Row text of the phone lists (board samples): expense `Fuel · Andrii P.` / `Cash · 17 Dec`;
 * contribution `Bank · Nick` / `Owner Nick · 15 Dec`; transfer `Cash` / `Bank · 10 Dec`;
 * uncategorised bank line `Needs category · ORLEN Warszawa`.
 */
export function finRowParts(entry: FinEntryListItem): FinRowParts {
  const who = entry.person?.name ?? entry.counterparty ?? null;
  switch (entry.type) {
    case 'expense':
      return {
        what: entry.category ? { kind: 'category', entry } : { kind: 'needsCategory' },
        who,
        source: entry.from,
      };
    case 'income':
      return {
        what: entry.to ? { kind: 'account', account: entry.to } : { kind: 'none' },
        who: who ?? entry.project?.name ?? null,
        source: null,
      };
    case 'contribution':
    case 'transfer':
      return {
        what: entry.to ? { kind: 'account', account: entry.to } : { kind: 'none' },
        who: entry.type === 'contribution' ? who : null,
        source: entry.from,
      };
    case 'adjustment':
      return {
        what: entry.from
          ? { kind: 'account', account: entry.from }
          : entry.to
            ? { kind: 'account', account: entry.to }
            : { kind: 'none' },
        who: null,
        source: entry.from ?? entry.to,
      };
  }
}

/**
 * Money account whose new balance the "Saved" toast shows: the source when it is bank / cash,
 * else the destination; `null` when no money account changed (paid from an owner's pocket).
 */
export function finToastBalance(
  input: { readonly fromAccountId: string | null; readonly toAccountId: string | null },
  balances: readonly FinMoneyBalance[],
): FinMoneyBalance | null {
  const money = (id: string | null) =>
    balances.find((b) => b.accountId === id && (b.kind === 'bank' || b.kind === 'cash')) ?? null;
  return money(input.fromAccountId) ?? money(input.toAccountId);
}

/** First and last day of a `YYYY-MM` month. */
export function finMonthRange(month: string): { readonly from: string; readonly to: string } {
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}
