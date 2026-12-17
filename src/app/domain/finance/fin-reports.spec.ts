import { describe, expect, it } from 'vitest';

import type { FinCashflowAccount, FinSalaryPerson } from '@services/finance/fin-reports.types';
import {
  finCashflowGroups,
  finLeaderOf,
  finOwnerBarPercent,
  finOwnerRows,
  finPercent,
  finProjectMargin,
  finSalaryFilter,
  finSalarySum,
  finShare,
} from './fin-reports-calc';
import {
  finCustomRange,
  finIsDay,
  finIsLastPeriod,
  finMonthsBetween,
  finPresetRange,
  finShiftPeriod,
} from './fin-reports-period';

describe('finance report periods', () => {
  it('builds month / quarter / year ranges, capped at today', () => {
    expect(finPresetRange('month', '2026-11-10', '2026-12-17')).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(finPresetRange('month', '2026-12-03', '2026-12-17')).toEqual({
      from: '2026-12-01',
      to: '2026-12-17',
    });
    expect(finPresetRange('quarter', '2026-08-20', '2026-12-17')).toEqual({
      from: '2026-07-01',
      to: '2026-09-30',
    });
    expect(finPresetRange('year', '2025-02-01', '2026-12-17')).toEqual({
      from: '2025-01-01',
      to: '2025-12-31',
    });
    expect(finPresetRange('month', '2024-02-10', '2026-12-17').to).toBe('2024-02-29');
  });

  it('steps periods and stops at the current one', () => {
    expect(finShiftPeriod('month', '2026-01-15', -1)).toBe('2025-12-01');
    expect(finShiftPeriod('quarter', '2026-11-15', 1)).toBe('2027-01-01');
    expect(finShiftPeriod('year', '2026-06-01', -1)).toBe('2025-01-01');
    expect(finIsLastPeriod('month', '2026-12-01', '2026-12-17')).toBe(true);
    expect(finIsLastPeriod('month', '2026-11-01', '2026-12-17')).toBe(false);
  });

  it('lists months and validates custom days', () => {
    expect(finMonthsBetween('2026-11-15', '2027-01-02')).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(finMonthsBetween('2026-12-01', '2026-11-01')).toEqual([]);
    expect(finIsDay('2026-02-30')).toBe(false);
    expect(finCustomRange('2026-12-01', '2026-11-01')).toBeNull();
    expect(finCustomRange('2026-11-01', '2026-12-01')).toEqual({
      from: '2026-11-01',
      to: '2026-12-01',
    });
  });
});

describe('finance report calculations', () => {
  it('fills owner months newest first with running difference', () => {
    const rows = finOwnerRows(
      [{ month: '2026-12', nick: 9270, banaszek: 11180, nickEur: 0, banaszekEur: 0 }],
      '2026-11-01',
      '2026-12-17',
    );
    expect(rows.map((r) => [r.month, r.diff, r.running])).toEqual([
      ['2026-12', 1910, 1910],
      ['2026-11', 0, 0],
    ]);
    expect(finLeaderOf(1910)).toBe('banaszek');
    expect(finLeaderOf(-1)).toBe('nick');
    expect(finLeaderOf(0)).toBeNull();
  });

  it('sizes the difference bar from the middle', () => {
    expect(finOwnerBarPercent(9270, 11180)).toBeCloseTo(8.54, 2);
    expect(finOwnerBarPercent(0, 0)).toBe(0);
    expect(finOwnerBarPercent(0, 100)).toBe(50);
  });

  it('formats shares and margins', () => {
    expect(finShare(9400, 17895.4)).toBe(52.5);
    expect(finShare(1, 0)).toBeNull();
    expect(finPercent(52.5)).toBe('52,5 %');
    expect(finPercent(100)).toBe('100 %');
    expect(finPercent(-3.25)).toBe('−3,3 %');
    expect(finPercent(null)).toBe('—');
    expect(finProjectMargin(42000, 9400)).toEqual({ margin: 32600, pct: 77.6 });
    expect(finProjectMargin(0, 100).pct).toBeNull();
  });

  it('groups cash flow by month with an All money total', () => {
    const accounts: FinCashflowAccount[] = [
      {
        accountId: 'b',
        code: 'bank',
        kind: 'bank',
        name: 'Erste',
        months: [
          { month: '2026-11', openingPln: 0, inPln: 100, outPln: 0, closingPln: 100 },
          { month: '2026-12', openingPln: 100, inPln: 50, outPln: 20, closingPln: 130 },
        ],
      },
      {
        accountId: 'c',
        code: 'cash',
        kind: 'cash',
        name: 'Cash',
        months: [{ month: '2026-12', openingPln: 10, inPln: 0, outPln: 5, closingPln: 5 }],
      },
    ];
    const groups = finCashflowGroups(accounts);
    expect(groups.map((g) => g.month)).toEqual(['2026-12', '2026-11']);
    expect(groups[0].rows.map((r) => r.account.accountId)).toEqual(['b', 'c']);
    expect(groups[0].total).toEqual({ openingPln: 110, inPln: 50, outPln: 25, closingPln: 135 });
  });

  it('filters and sums salary rows', () => {
    const person = (over: Partial<FinSalaryPerson>): FinSalaryPerson => ({
      personId: 'p',
      name: 'P',
      kind: 'employee',
      paysAs: null,
      monthlyRatePln: null,
      taxPln: null,
      paidPln: 0,
      leftPln: null,
      status: 'rate_not_set',
      ...over,
    });
    const people = [
      person({ monthlyRatePln: 4800, leftPln: 4800, status: 'not_paid' }),
      person({
        kind: 'contractor',
        monthlyRatePln: 1000,
        paidPln: 1000,
        leftPln: 0,
        status: 'paid',
      }),
      person({ paidPln: 200 }),
    ];
    expect(finSalaryFilter(people, 'contractor')).toHaveLength(1);
    expect(finSalarySum(people)).toEqual({
      rate: 5800,
      tax: 0,
      paid: 1200,
      left: 4800,
      paidCount: 1,
      withRate: 2,
    });
  });
});
