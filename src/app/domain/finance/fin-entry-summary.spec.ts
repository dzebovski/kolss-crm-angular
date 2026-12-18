import { describe, expect, it } from 'vitest';

import type { FinAccount, FinMoneyBalance } from '@services/finance/finance.types';
import { finEmptyDraft, type FinEntryDraft } from './fin-entry-rules';
import { finEntrySummary } from './fin-entry-summary';

const acc = (id: string, kind: FinAccount['kind']): FinAccount => ({
  id,
  code: id,
  kind,
  name: id,
  currency: 'PLN',
  isActive: true,
  sort: 0,
});
const accounts = new Map(
  [acc('bank', 'bank'), acc('cash', 'cash'), acc('credit', 'credit'), acc('nick', 'owner')].map(
    (a) => [a.id, a],
  ),
);
const balances: FinMoneyBalance[] = [
  { accountId: 'bank', code: 'bank', kind: 'bank', name: 'Bank', balancePln: 7300 },
  { accountId: 'cash', code: 'cash', kind: 'cash', name: 'Cash', balancePln: 1240 },
  { accountId: 'credit', code: 'credit', kind: 'credit', name: 'Credit', balancePln: -200 },
];
const draft = (patch: Partial<FinEntryDraft>): FinEntryDraft => ({
  ...finEmptyDraft('2026-12-17'),
  ...patch,
});

describe('finEntrySummary', () => {
  it('expense from cash lowers the cash box', () => {
    const s = finEntrySummary(draft({ fromAccountId: 'cash' }), 500, balances, accounts, false);
    expect(s).toMatchObject({ kind: 'expense', now: 1240, after: 740 });
  });

  it('owner pocket and credit', () => {
    expect(
      finEntrySummary(draft({ fromAccountId: 'nick' }), 500, balances, accounts, false).kind,
    ).toBe('owner');
    expect(
      finEntrySummary(draft({ fromAccountId: 'credit' }), 500, balances, accounts, false),
    ).toMatchObject({ kind: 'credit', now: 200, after: 700 });
  });

  it('transfer shows both sides', () => {
    const s = finEntrySummary(
      draft({ type: 'transfer', fromAccountId: 'bank', toAccountId: 'cash' }),
      1000,
      balances,
      accounts,
      false,
    );
    expect(s).toMatchObject({ kind: 'transfer', fromAfter: 6300, after: 2240 });
  });

  it('contribution goes to the destination', () => {
    const s = finEntrySummary(
      draft({ type: 'contribution', fromAccountId: 'nick', toAccountId: 'bank' }),
      100,
      balances,
      accounts,
      false,
    );
    expect(s).toMatchObject({ kind: 'contribution', accountId: 'bank', after: 7400 });
  });
});
