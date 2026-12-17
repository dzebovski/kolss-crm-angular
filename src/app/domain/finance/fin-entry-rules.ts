import type {
  FinAccount,
  FinAccountKind,
  FinCategory,
  FinCurrency,
  FinEntryInput,
  FinEntryListItem,
  FinEntryType,
  FinPerson,
} from '@services/finance/finance.types';
import { finToPln, roundMoney } from './fin-money';

// Entry rules of the Finance portal (brief §1, FIN-add-entry board "fieldsByType" and
// "validation"). Pure: the dialogs, the mobile sheet and the tests share them.

export const FIN_ENTRY_TYPES: readonly FinEntryType[] = [
  'expense',
  'contribution',
  'income',
  'transfer',
  'adjustment',
];

/** Account kinds a type may take money FROM (income comes from a client: none). */
export const FIN_FROM_KINDS: Readonly<Record<FinEntryType, readonly FinAccountKind[]>> = {
  expense: ['bank', 'cash', 'credit', 'owner'],
  contribution: ['owner'],
  income: [],
  transfer: ['bank', 'cash'],
  adjustment: ['cash'],
};

/** Account kinds a type puts money TO (expense goes to a category: none). */
export const FIN_TO_KINDS: Readonly<Record<FinEntryType, readonly FinAccountKind[]>> = {
  expense: [],
  contribution: ['bank', 'cash'],
  income: ['bank', 'cash'],
  transfer: ['bank', 'cash'],
  adjustment: [],
};

/** Category codes that need "For period" (salary month). */
export const FIN_PERIOD_CATEGORY_CODES: readonly string[] = ['salary', 'contractor'];

export const FIN_DEFAULT_EUR_RATE = 4.44;
export const FIN_COMMENT_MAX = 1000;

export interface FinEntryDraft {
  readonly type: FinEntryType;
  readonly amount: number | null;
  readonly currency: FinCurrency;
  /** EUR rate for this entry; ignored for PLN. */
  readonly rate: number | null;
  readonly fromAccountId: string | null;
  readonly toAccountId: string | null;
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly projectId: string | null;
  readonly projectLineId: string | null;
  /** `YYYY-MM` of the salary month. */
  readonly forPeriod: string | null;
  readonly occurredOn: string;
  readonly comment: string;
  readonly adjSign: 1 | -1 | null;
}

export type FinEntryField =
  | 'amount'
  | 'rate'
  | 'from'
  | 'to'
  | 'paidBy'
  | 'category'
  | 'project'
  | 'forPeriod'
  | 'date'
  | 'comment';

export type FinEntryError =
  | 'amount_required'
  | 'rate_required'
  | 'from_required'
  | 'to_required'
  | 'same_account'
  | 'paid_by_required'
  | 'category_required'
  | 'project_required'
  | 'period_required'
  | 'date_required'
  | 'month_closed'
  | 'reason_required'
  | 'comment_too_long';

export interface FinRuleContext {
  readonly accounts: readonly FinAccount[];
  readonly categories: readonly FinCategory[];
  readonly people: readonly FinPerson[];
  /** `YYYY-MM`. */
  readonly closedMonths: readonly string[];
  /** Owner (super admin) may write into closed months. */
  readonly isOwner: boolean;
}

export function finNeedsFrom(type: FinEntryType): boolean {
  return FIN_FROM_KINDS[type].length > 0;
}

export function finNeedsTo(type: FinEntryType): boolean {
  return FIN_TO_KINDS[type].length > 0;
}

/** Accounts offered as FROM for a type (active only; the legacy account never). */
export function finFromAccounts(
  type: FinEntryType,
  accounts: readonly FinAccount[],
): readonly FinAccount[] {
  return sortAccounts(accounts.filter((a) => a.isActive && FIN_FROM_KINDS[type].includes(a.kind)));
}

export function finToAccounts(
  type: FinEntryType,
  accounts: readonly FinAccount[],
): readonly FinAccount[] {
  return sortAccounts(accounts.filter((a) => a.isActive && FIN_TO_KINDS[type].includes(a.kind)));
}

function sortAccounts(accounts: readonly FinAccount[]): readonly FinAccount[] {
  return [...accounts].sort((a, b) => a.sort - b.sort);
}

/** People linked to an owner account (Owner Banaszek → Paulina, Norbert). */
export function finOwnerPeople(
  accountId: string | null,
  people: readonly FinPerson[],
): readonly FinPerson[] {
  if (!accountId) return [];
  return people.filter((p) => p.ownerAccountId === accountId && p.isActive);
}

/**
 * "Paid by" is asked when the money comes from an owner account made of more than one person
 * (Banaszek = Paulina + Norbert). A one-person owner account fills the person by itself.
 */
export function finNeedsPaidBy(
  draft: FinEntryDraft,
  ctx: Pick<FinRuleContext, 'accounts' | 'people'>,
): boolean {
  if (draft.type !== 'expense' && draft.type !== 'contribution') return false;
  const from = ctx.accounts.find((a) => a.id === draft.fromAccountId);
  return from?.kind === 'owner' && finOwnerPeople(from.id, ctx.people).length > 1;
}

export function finCategoryNeedsPeriod(category: FinCategory | null | undefined): boolean {
  return !!category && FIN_PERIOD_CATEGORY_CODES.includes(category.code);
}

export function finNeedsPeriod(draft: FinEntryDraft, categories: readonly FinCategory[]): boolean {
  return (
    draft.type === 'expense' &&
    finCategoryNeedsPeriod(categories.find((c) => c.id === draft.categoryId))
  );
}

/** Person field on Add entry: "Paid to" for expenses, "Paid by" (client) for income. */
export function finShowsPerson(type: FinEntryType): boolean {
  return type === 'expense' || type === 'income';
}

export function finIsMonthClosed(day: string, closedMonths: readonly string[]): boolean {
  return closedMonths.includes(day.slice(0, 7));
}

/** Per-field errors of a draft; empty object = valid. */
export function finValidateEntry(
  draft: FinEntryDraft,
  ctx: FinRuleContext,
): Partial<Record<FinEntryField, FinEntryError>> {
  const errors: Partial<Record<FinEntryField, FinEntryError>> = {};
  if (draft.amount == null || !(draft.amount > 0)) errors.amount = 'amount_required';
  if (draft.currency === 'EUR' && !(draft.rate != null && draft.rate > 0)) {
    errors.rate = 'rate_required';
  }
  if (finNeedsFrom(draft.type) && !draft.fromAccountId) errors.from = 'from_required';
  if (finNeedsTo(draft.type) && !draft.toAccountId) errors.to = 'to_required';
  if (
    draft.type === 'transfer' &&
    draft.fromAccountId &&
    draft.fromAccountId === draft.toAccountId
  ) {
    errors.to = 'same_account';
  }
  if (finNeedsPaidBy(draft, ctx)) {
    const owners = finOwnerPeople(draft.fromAccountId, ctx.people);
    if (!owners.some((p) => p.id === draft.personId)) errors.paidBy = 'paid_by_required';
  }
  if (draft.type === 'expense' && !draft.categoryId) errors.category = 'category_required';
  if (draft.type === 'income' && !draft.projectId) errors.project = 'project_required';
  if (finNeedsPeriod(draft, ctx.categories) && !draft.forPeriod) {
    errors.forPeriod = 'period_required';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.occurredOn)) errors.date = 'date_required';
  else if (!ctx.isOwner && finIsMonthClosed(draft.occurredOn, ctx.closedMonths)) {
    errors.date = 'month_closed';
  }
  if (draft.type === 'adjustment' && !draft.comment.trim()) errors.comment = 'reason_required';
  if (draft.comment.length > FIN_COMMENT_MAX) errors.comment = 'comment_too_long';
  return errors;
}

/** Request body: fields that don't belong to the type are sent as null. */
export function finDraftToInput(
  draft: FinEntryDraft,
  ctx: Pick<FinRuleContext, 'accounts' | 'people' | 'categories'>,
): FinEntryInput {
  const t = draft.type;
  const rate = draft.currency === 'EUR' ? (draft.rate ?? FIN_DEFAULT_EUR_RATE) : 1;
  let personId: string | null =
    finShowsPerson(t) || finNeedsPaidBy(draft, ctx) ? draft.personId : null;
  // One-person owner account: that person paid.
  if ((t === 'expense' || t === 'contribution') && !finNeedsPaidBy(draft, ctx)) {
    const from = ctx.accounts.find((a) => a.id === draft.fromAccountId);
    if (from?.kind === 'owner') {
      const owners = finOwnerPeople(from.id, ctx.people);
      if (owners.length === 1) personId = owners[0].id;
      else if (t === 'contribution') personId = null;
    } else if (t === 'contribution') {
      personId = null;
    }
  }
  const period =
    finNeedsPeriod(draft, ctx.categories) && draft.forPeriod ? `${draft.forPeriod}-01` : null;
  return {
    type: t,
    occurredOn: draft.occurredOn,
    amount: roundMoney(draft.amount ?? 0),
    currency: draft.currency,
    rate,
    fromAccountId: finNeedsFrom(t) ? draft.fromAccountId : null,
    toAccountId: finNeedsTo(t) ? draft.toAccountId : null,
    categoryId: t === 'expense' ? draft.categoryId : null,
    personId,
    projectId: t === 'expense' || t === 'income' ? draft.projectId : null,
    projectLineId: t === 'expense' || t === 'income' ? draft.projectLineId : null,
    forPeriod: period,
    adjSign: t === 'adjustment' ? (draft.adjSign ?? 1) : null,
    comment: draft.comment.trim() || null,
  };
}

/** PLN value of the draft (EUR × rate). */
export function finDraftPln(draft: FinEntryDraft): number {
  if (draft.amount == null) return 0;
  return draft.currency === 'EUR'
    ? finToPln(draft.amount, draft.rate ?? 0)
    : roundMoney(draft.amount);
}

/**
 * Signed PLN value as lists show it: expense −, income / contribution +, adjustment by its
 * sign, transfer unsigned (0 direction → shown without a sign, in `ink-2`).
 */
export function finSignedPln(
  item: Pick<FinEntryListItem, 'type' | 'amountPln' | 'adjSign'>,
): number {
  switch (item.type) {
    case 'expense':
      return -item.amountPln;
    case 'income':
    case 'contribution':
      return item.amountPln;
    case 'adjustment':
      return (item.adjSign ?? 1) * item.amountPln;
    case 'transfer':
      return item.amountPln;
  }
}

/** Change of one account's balance caused by an entry (PLN). */
export function finBalanceDelta(
  entry: Pick<FinEntryInput, 'type' | 'fromAccountId' | 'toAccountId' | 'adjSign'>,
  amountPln: number,
  accountId: string,
): number {
  let delta = 0;
  if (entry.type === 'adjustment') {
    return entry.fromAccountId === accountId || entry.toAccountId === accountId
      ? (entry.adjSign ?? 1) * amountPln
      : 0;
  }
  if (entry.fromAccountId === accountId) delta -= amountPln;
  if (entry.toAccountId === accountId) delta += amountPln;
  return roundMoney(delta);
}

/** Previous month (`YYYY-MM`) of a day — default "For period" of a salary. */
export function finPreviousMonth(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function finEmptyDraft(today: string, type: FinEntryType = 'expense'): FinEntryDraft {
  return {
    type,
    amount: null,
    currency: 'PLN',
    rate: null,
    fromAccountId: null,
    toAccountId: null,
    categoryId: null,
    personId: null,
    projectId: null,
    projectLineId: null,
    forPeriod: null,
    occurredOn: today,
    comment: '',
    adjSign: null,
  };
}

/** Draft of an existing entry (Edit entry). */
export function finDraftFromEntry(entry: FinEntryListItem): FinEntryDraft {
  return {
    type: entry.type,
    amount: entry.amount,
    currency: entry.currency,
    rate: entry.currency === 'EUR' ? entry.rate : null,
    fromAccountId: entry.from?.id ?? null,
    toAccountId: entry.to?.id ?? null,
    categoryId: entry.category?.id ?? null,
    personId: entry.person?.id ?? null,
    projectId: entry.project?.id ?? null,
    projectLineId: entry.projectLine?.id ?? null,
    forPeriod: entry.forPeriod ? entry.forPeriod.slice(0, 7) : null,
    occurredOn: entry.occurredOn,
    comment: entry.comment ?? '',
    adjSign: entry.adjSign,
  };
}
