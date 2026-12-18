import { describe, expect, it } from 'vitest';

import type { FinEntryListItem } from '@services/finance/finance.types';
import {
  finEntriesCsv,
  finFiltersFromQuery,
  finFiltersToQuery,
  finPeriodValue,
  finRecentMonths,
} from './fin-entries-filter';

const query = (params: Record<string, string>) => (key: string) => params[key] ?? null;

describe('entries filters', () => {
  it('opens on the current month without params', () => {
    const f = finFiltersFromQuery(query({}), '2026-12-17');
    expect([f.from, f.to]).toEqual(['2026-12-01', '2026-12-31']);
    expect(finPeriodValue(f)).toBe('2026-12');
  });

  it('a report link without dates means all time; all=1 too', () => {
    expect(finFiltersFromQuery(query({ personId: 'p1' }), '2026-12-17').from).toBe('');
    expect(finFiltersFromQuery(query({ all: '1' }), '2026-12-17').from).toBe('');
  });

  it('round-trips through the URL and flags custom ranges', () => {
    const f = finFiltersFromQuery(query({ from: '2026-11-03', to: '2026-11-20' }), '2026-12-17');
    expect(finPeriodValue(f)).toBe('custom');
    const params = finFiltersToQuery({ ...f, from: '', to: '' });
    expect(params['all']).toBe('1');
    expect(params['from']).toBeNull();
  });

  it('lists months newest first across the year boundary', () => {
    expect(finRecentMonths('2026-02-10', 3)).toEqual(['2026-02', '2026-01', '2025-12']);
  });
});

describe('entries CSV', () => {
  it('uses BOM, semicolons, decimal comma and quotes', () => {
    const entry = {
      occurredOn: '2026-12-17',
      type: 'expense',
      signedPln: -500,
      amount: 500,
      currency: 'PLN',
      rate: 1,
      person: null,
      counterparty: 'ORLEN',
      project: null,
      forPeriod: null,
      comment: 'a; "b"',
      createdBy: { id: 'u', name: 'Olena' },
    } as unknown as FinEntryListItem;
    const csv = finEntriesCsv([entry], {
      header: ['Date'],
      type: () => 'Expense',
      status: () => 'To verify',
      from: () => 'Cash',
      to: () => '',
      category: () => 'Fuel',
    });
    expect(csv.startsWith('\ufeffDate\r\n2026-12-17;Expense;-500,00;500,00;PLN;1,00')).toBe(true);
    expect(csv).toContain(';ORLEN;;;To verify;"a; ""b""";Olena');
  });
});
