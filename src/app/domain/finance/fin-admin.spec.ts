import { describe, expect, it } from 'vitest';

import type { FinImport, FinImportLine } from '@services/finance/fin-admin.types';
import type { FinEntryListItem } from '@services/finance/finance.types';
import {
  finAddMonths,
  finCategoriseReady,
  finCategoriseStart,
  finCategoryCode,
  finClosingByMonth,
  finCounterpartySuggestions,
  finDefaultImportSelection,
  finImportCounts,
  finIssuesByMonth,
  finListItems,
  finMonthBounds,
  finParsePercent,
  finPersonMonthlyCost,
  finRecentMonths,
  finSameCounterpartyIds,
  finUndoableImportId,
} from './fin-admin';

function line(id: string, extra: Partial<FinImportLine> = {}): FinImportLine {
  return {
    id,
    lineNo: Number(id),
    bookedOn: '2026-12-16',
    amount: -10,
    currency: 'PLN',
    counterparty: 'ORLEN',
    description: null,
    balanceAfter: null,
    duplicate: false,
    match: null,
    ...extra,
  };
}

function imp(id: string, importedAt: string, extra: Partial<FinImport> = {}): FinImport {
  return {
    id,
    accountId: 'a',
    fileId: null,
    fileName: `${id}.csv`,
    periodFrom: '2026-12-01',
    periodTo: '2026-12-16',
    statementBalance: null,
    statementDate: null,
    linesTotal: 1,
    linesImported: 1,
    linesMatched: 0,
    linesDuplicate: 0,
    importedBy: null,
    importedAt,
    undoneAt: null,
    ...extra,
  };
}

function entry(extra: Partial<FinEntryListItem>): FinEntryListItem {
  return {
    id: 'e',
    type: 'expense',
    occurredOn: '2026-12-16',
    status: 'needs_category',
    counterparty: 'ORLEN Warszawa',
    category: null,
    person: null,
    project: null,
    deletedAt: null,
    ...extra,
  } as FinEntryListItem;
}

describe('finance admin: lists and import', () => {
  it('normalises bare arrays and { items }', () => {
    expect(finListItems([1, 2])).toEqual([1, 2]);
    expect(finListItems({ items: [3] })).toEqual([3]);
    expect(finListItems(null)).toEqual([]);
  });

  it('counts preview lines and skips duplicates by default', () => {
    const lines = [line('1'), line('2', { match: 'x' }), line('3', { duplicate: true })];
    expect(finImportCounts(lines)).toEqual({ all: 3, new: 1, match: 1, duplicate: 1 });
    expect([...finDefaultImportSelection(lines)]).toEqual(['1', '2']);
  });

  it('allows undo only for the last live import outside closed months', () => {
    const list = [imp('old', '2026-12-02T10:00:00Z'), imp('new', '2026-12-16T09:00:00Z')];
    expect(finUndoableImportId(list, [])).toBe('new');
    expect(finUndoableImportId(list, ['2026-12'])).toBeNull();
    const undone = [list[0], { ...list[1], undoneAt: '2026-12-16T10:00:00Z' }];
    expect(finUndoableImportId(undone, [])).toBe('old');
  });
});

describe('finance admin: categorise', () => {
  it('suggests by counterparty from categorised entries', () => {
    const done = entry({
      id: 'd',
      status: 'to_verify',
      counterparty: 'orlen  warszawa',
      category: { id: 'fuel' } as FinEntryListItem['category'],
      person: { id: 'p1', name: 'A', kind: 'employee' },
    });
    const map = finCounterpartySuggestions([done]);
    const start = finCategoriseStart(entry({ id: 'n' }), map);
    expect(start).toMatchObject({ categoryId: 'fuel', personId: 'p1', suggested: true });
  });

  it('needs a category for expenses and a project for income', () => {
    expect(finCategoriseReady({ type: 'expense' }, { categoryId: 'c', projectId: null })).toBe(
      true,
    );
    expect(finCategoriseReady({ type: 'income' }, { categoryId: 'c', projectId: null })).toBe(
      false,
    );
    expect(finCategoriseReady({ type: 'income' }, { categoryId: null, projectId: 'p' })).toBe(true);
  });

  it('finds other rows with the same counterparty and type', () => {
    const rows = [
      entry({ id: 'a' }),
      entry({ id: 'b', counterparty: 'ORLEN WARSZAWA' }),
      entry({ id: 'c', counterparty: 'Allegro' }),
      entry({ id: 'd', type: 'income' }),
    ];
    expect(finSameCounterpartyIds(rows, rows[0])).toEqual(['b']);
  });
});

describe('finance admin: people and categories', () => {
  it('adds a fixed or percent tax to the rate', () => {
    expect(finPersonMonthlyCost(5200, 1140, null)).toBe(6340);
    expect(finPersonMonthlyCost(5000, null, 20)).toBe(6000);
    expect(finPersonMonthlyCost(null, 100, null)).toBeNull();
    expect(finParsePercent('12,5')).toBe(12.5);
    expect(finParsePercent('120')).toBeNull();
  });

  it('builds unique snake_case codes', () => {
    expect(finCategoryCode('Business trips', [])).toBe('business_trips');
    expect(finCategoryCode('Opłaty', ['oplaty'])).toBe('oplaty_2');
    expect(finCategoryCode('!!!', [])).toBe('category');
  });
});

describe('finance admin: month close', () => {
  it('walks months and bounds', () => {
    expect(finAddMonths('2026-12', 1)).toBe('2027-01');
    expect(finAddMonths('2026-01', -1)).toBe('2025-12');
    expect(finRecentMonths('2026-12-17', 3)).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(finMonthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('counts open issues per month and sums closings by kind', () => {
    const issues = finIssuesByMonth([
      entry({ status: 'to_verify' }),
      entry({ status: 'needs_category' }),
      entry({ status: 'to_verify', deletedAt: 'x' }),
      entry({ status: 'verified', occurredOn: '2026-11-02' }),
    ]);
    expect(issues.get('2026-12')).toEqual({ toVerify: 1, needsCategory: 1 });
    const closing = finClosingByMonth({
      from: '',
      to: '',
      accounts: [
        {
          accountId: '1',
          code: null,
          kind: 'bank',
          name: 'Erste',
          months: [{ month: '2026-12', openingPln: 0, inPln: 0, outPln: 0, closingPln: 7300 }],
        },
        {
          accountId: '2',
          code: null,
          kind: 'credit',
          name: 'Credit',
          months: [{ month: '2026-12', openingPln: 0, inPln: 0, outPln: 0, closingPln: 50 }],
        },
      ],
    });
    expect(closing.get('2026-12')).toEqual({ bank: 7300, cash: 0 });
  });
});
