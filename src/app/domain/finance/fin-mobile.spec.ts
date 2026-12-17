import { describe, expect, it } from 'vitest';

import type { FinEntryListItem, FinMoneyBalance } from '@services/finance/finance.types';
import {
  finGroupByDay,
  finKeypadPress,
  finMonthRange,
  finRankByUse,
  finRowParts,
  finToastBalance,
  type FinKeypadKey,
} from './fin-mobile';

function press(keys: string): string {
  let text = '';
  for (const key of keys.split(' ')) text = finKeypadPress(text, key as FinKeypadKey);
  return text;
}

function entry(partial: Partial<FinEntryListItem>): FinEntryListItem {
  return {
    id: 'e',
    type: 'expense',
    occurredOn: '2026-12-17',
    amount: 100,
    currency: 'PLN',
    rate: 1,
    amountPln: 100,
    direction: 'out',
    signedPln: -100,
    adjSign: null,
    from: null,
    to: null,
    category: null,
    person: null,
    project: null,
    projectLine: null,
    forPeriod: null,
    comment: null,
    status: 'to_verify',
    source: 'manual',
    sourceRef: null,
    counterparty: null,
    filesCount: 0,
    createdBy: null,
    createdAt: '2026-12-17T10:00:00Z',
    updatedAt: null,
    version: 1,
    deletedAt: null,
    monthClosed: false,
    ...partial,
  };
}

const cash = { id: 'cash', code: 'cash', kind: 'cash' as const, name: 'Cash' };
const bank = { id: 'bank', code: 'bank', kind: 'bank' as const, name: 'Erste' };

describe('finKeypadPress', () => {
  it('groups thousands and keeps two decimals', () => {
    expect(press('1 2 5 0 , 5 0 7')).toBe('1 250,50');
  });

  it('adds a leading zero before the comma and ignores a second comma', () => {
    expect(press(', 5 ,')).toBe('0,5');
  });

  it('deletes the last digit and regroups', () => {
    expect(press('1 0 0 0 del')).toBe('100');
    expect(press('1 2 , del')).toBe('12');
  });
});

describe('finRankByUse', () => {
  it('puts most used first and keeps ties in order', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(finRankByUse(items, ['c', 'b', 'c', null]).map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('finGroupByDay', () => {
  it('sums days without transfers and flags transfer-only days', () => {
    const groups = finGroupByDay([
      entry({ id: '1', occurredOn: '2026-12-17', signedPln: -500 }),
      entry({ id: '2', occurredOn: '2026-12-17', type: 'income', signedPln: 300 }),
      entry({ id: '3', occurredOn: '2026-12-10', type: 'transfer', signedPln: 1000 }),
    ]);
    expect(groups.map((g) => [g.day, g.totalPln, g.transferOnly])).toEqual([
      ['2026-12-17', -200, false],
      ['2026-12-10', 0, true],
    ]);
  });
});

describe('finRowParts', () => {
  it('shows needs category with the counterparty for an uncategorised expense', () => {
    const parts = finRowParts(entry({ from: bank, counterparty: 'ORLEN' }));
    expect(parts.what.kind).toBe('needsCategory');
    expect(parts.who).toBe('ORLEN');
    expect(parts.source).toBe(bank);
  });

  it('shows the destination for a transfer, without a person', () => {
    const parts = finRowParts(entry({ type: 'transfer', from: bank, to: cash }));
    expect(parts.what).toEqual({ kind: 'account', account: cash });
    expect(parts.who).toBeNull();
    expect(parts.source).toBe(bank);
  });
});

describe('finToastBalance', () => {
  const balances: FinMoneyBalance[] = [
    { accountId: 'cash', code: 'cash', kind: 'cash', name: 'Cash', balancePln: 740 },
    { accountId: 'credit', code: 'credit', kind: 'credit', name: 'Credit', balancePln: 0 },
  ];

  it('prefers the source money account, then the destination', () => {
    expect(
      finToastBalance({ fromAccountId: 'cash', toAccountId: null }, balances)?.balancePln,
    ).toBe(740);
    expect(
      finToastBalance({ fromAccountId: 'owner', toAccountId: 'cash' }, balances)?.accountId,
    ).toBe('cash');
    expect(finToastBalance({ fromAccountId: 'owner', toAccountId: null }, balances)).toBeNull();
  });
});

describe('finMonthRange', () => {
  it('returns the first and last day', () => {
    expect(finMonthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(finMonthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });
});
