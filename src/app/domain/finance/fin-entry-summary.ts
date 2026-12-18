import type { FinAccount, FinMoneyBalance } from '@services/finance/finance.types';
import { finBalanceDelta, type FinEntryDraft } from './fin-entry-rules';
import { roundMoney } from './fin-money';

/**
 * "After saving" line of Add entry (AddEntry board `renderVals`): which money account changes,
 * its balance now and after the entry. All amounts in PLN.
 */
export interface FinEntrySummary {
  readonly kind:
    'edit' | 'owner' | 'credit' | 'contribution' | 'income' | 'transfer' | 'adjustment' | 'expense';
  /** Account the line is about (source for expense / transfer, destination for money in). */
  readonly accountId: string | null;
  readonly destId: string | null;
  readonly now: number;
  readonly amount: number;
  readonly after: number;
  /** Transfer: the source balance after the move (`after` is the destination). */
  readonly fromAfter?: number;
  readonly sign: 1 | -1;
}

export function finEntrySummary(
  draft: FinEntryDraft,
  amountPln: number,
  balances: readonly FinMoneyBalance[],
  accounts: ReadonlyMap<string, FinAccount>,
  isEdit: boolean,
): FinEntrySummary {
  const balance = (id: string | null) => balances.find((b) => b.accountId === id)?.balancePln ?? 0;
  const base = {
    destId: draft.toAccountId,
    amount: amountPln,
    sign: (draft.adjSign ?? 1) as 1 | -1,
  };
  const from = accounts.get(draft.fromAccountId ?? '');
  const sourceId = draft.fromAccountId;
  if (isEdit) {
    const id = from && from.kind !== 'owner' ? sourceId : draft.toAccountId;
    const now = balance(id);
    return { ...base, kind: 'edit', accountId: id, now, after: now };
  }
  const after = (id: string | null) =>
    roundMoney(balance(id) + finBalanceDelta(draft, amountPln, id ?? ''));
  switch (draft.type) {
    case 'expense':
      if (from?.kind === 'owner') {
        return { ...base, kind: 'owner', accountId: sourceId, now: 0, after: amountPln };
      }
      if (from?.kind === 'credit') {
        // Credit balance is negative (debt); the board shows "credit used" as a positive number.
        const used = -balance(sourceId);
        return {
          ...base,
          kind: 'credit',
          accountId: sourceId,
          now: used,
          after: roundMoney(used + amountPln),
        };
      }
      return {
        ...base,
        kind: 'expense',
        accountId: sourceId,
        now: balance(sourceId),
        after: after(sourceId),
      };
    case 'contribution':
    case 'income':
      return {
        ...base,
        kind: draft.type,
        accountId: draft.toAccountId,
        now: balance(draft.toAccountId),
        after: after(draft.toAccountId),
      };
    case 'transfer':
      return {
        ...base,
        kind: 'transfer',
        accountId: sourceId,
        now: balance(sourceId),
        after: after(draft.toAccountId),
        fromAfter: after(sourceId),
      };
    case 'adjustment':
      return {
        ...base,
        kind: 'adjustment',
        accountId: sourceId,
        now: balance(sourceId),
        after: after(sourceId),
      };
  }
}
