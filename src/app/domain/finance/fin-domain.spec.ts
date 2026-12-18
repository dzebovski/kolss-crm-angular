import { describe, expect, it } from 'vitest';

import type { FinAccount, FinCategory, FinPerson } from '@services/finance/finance.types';
import {
  finBalanceDelta,
  finDraftToInput,
  finEmptyDraft,
  finPreviousMonth,
  finValidateEntry,
  type FinEntryDraft,
  type FinRuleContext,
} from './fin-entry-rules';
import {
  finCheckImport,
  finCheckReceipt,
  finJpegName,
  finSideSteps,
  finTargetSize,
  FIN_MAX_FILE_BYTES,
} from './fin-file-rules';
import { finEurLine, finMaskAmount, finMoney, finParseAmount, finRate } from './fin-money';
import { finAccessFrom } from './fin-access';

const account = (id: string, kind: FinAccount['kind']): FinAccount => ({
  id,
  code: id,
  kind,
  name: id,
  currency: 'PLN',
  isActive: kind !== 'legacy',
  sort: 0,
});
const category = (id: string, code: string): FinCategory => ({
  id,
  code,
  nameUk: code,
  namePl: code,
  nameEn: code,
  icon: null,
  kind: 'expense',
  sort: 0,
  isActive: true,
});
const person = (id: string, ownerAccountId: string | null): FinPerson => ({
  id,
  kind: ownerAccountId ? 'owner_person' : 'employee',
  name: id,
  jobTitle: null,
  ownerAccountId,
  monthlyRate: null,
  taxAmount: null,
  taxPercent: null,
  paysAs: null,
  isActive: true,
});

const ctx: FinRuleContext = {
  accounts: [
    account('bank', 'bank'),
    account('cash', 'cash'),
    account('nick', 'owner'),
    account('banaszek', 'owner'),
  ],
  categories: [category('fuel', 'fuel'), category('salary', 'salary')],
  people: [person('p-nick', 'nick'), person('paulina', 'banaszek'), person('norbert', 'banaszek')],
  closedMonths: ['2026-11'],
  isOwner: false,
};

const draft = (patch: Partial<FinEntryDraft>): FinEntryDraft => ({
  ...finEmptyDraft('2026-12-17'),
  ...patch,
});

describe('finance money format', () => {
  it('formats PLN with space groups, decimal comma and the real minus', () => {
    expect(finMoney(12450)).toBe('12 450,00 zł');
    expect(finMoney(-1200)).toBe('−1 200,00 zł');
    expect(finMoney(5000, 'always')).toBe('+5 000,00 zł');
    expect(finMoney(-17895.4)).toBe('−17 895,40 zł');
    expect(finMoney(1000, 'none')).toBe('1 000,00 zł');
  });

  it('shows EUR with the PLN value and the rate', () => {
    expect(finEurLine(2000, 8880, 4.44, 'rate')).toBe('€2 000 · 8 880,00 zł · rate 4,44');
    expect(finRate(4.4)).toBe('4,40');
  });

  it('parses typed amounts and masks input', () => {
    expect(finParseAmount('1 250,50')).toBe(1250.5);
    expect(finParseAmount('1250.5')).toBe(1250.5);
    expect(finParseAmount('1.250,50')).toBe(1250.5);
    expect(finParseAmount('')).toBeNull();
    expect(finParseAmount('12,345')).toBeNull();
    expect(finMaskAmount('12450')).toBe('12 450');
    expect(finMaskAmount('1250,505')).toBe('1 250,50');
    expect(finMaskAmount('0012')).toBe('12');
  });
});

describe('finance entry validation', () => {
  it('requires amount, source and category for an expense', () => {
    expect(finValidateEntry(draft({}), ctx)).toEqual({
      amount: 'amount_required',
      from: 'from_required',
      category: 'category_required',
    });
  });

  it('refuses a transfer to the same account', () => {
    const errors = finValidateEntry(
      draft({ type: 'transfer', amount: 100, fromAccountId: 'bank', toAccountId: 'bank' }),
      ctx,
    );
    expect(errors.to).toBe('same_account');
  });

  it('asks Paid by only for a two-person owner account', () => {
    const banaszek = draft({ amount: 10, fromAccountId: 'banaszek', categoryId: 'fuel' });
    expect(finValidateEntry(banaszek, ctx).paidBy).toBe('paid_by_required');
    expect(finValidateEntry({ ...banaszek, personId: 'norbert' }, ctx).paidBy).toBeUndefined();
    const nick = draft({ amount: 10, fromAccountId: 'nick', categoryId: 'fuel' });
    expect(finValidateEntry(nick, ctx).paidBy).toBeUndefined();
    expect(finDraftToInput(nick, ctx).personId).toBe('p-nick');
  });

  it('requires a project for income and For period for salaries', () => {
    expect(
      finValidateEntry(draft({ type: 'income', amount: 5, toAccountId: 'bank' }), ctx),
    ).toEqual({
      project: 'project_required',
    });
    const salary = draft({ amount: 5, fromAccountId: 'bank', categoryId: 'salary' });
    expect(finValidateEntry(salary, ctx).forPeriod).toBe('period_required');
    expect(finDraftToInput({ ...salary, forPeriod: '2026-11' }, ctx).forPeriod).toBe('2026-11-01');
  });

  it('blocks closed months except for the owner', () => {
    const closed = draft({
      amount: 5,
      fromAccountId: 'cash',
      categoryId: 'fuel',
      occurredOn: '2026-11-28',
    });
    expect(finValidateEntry(closed, ctx).date).toBe('month_closed');
    expect(finValidateEntry(closed, { ...ctx, isOwner: true }).date).toBeUndefined();
  });

  it('sends EUR with the rate and drops fields of other types', () => {
    const input = finDraftToInput(
      draft({
        type: 'contribution',
        amount: 2000,
        currency: 'EUR',
        rate: 4.44,
        fromAccountId: 'banaszek',
        toAccountId: 'bank',
        personId: 'paulina',
        categoryId: 'fuel',
      }),
      ctx,
    );
    expect(input).toMatchObject({
      rate: 4.44,
      categoryId: null,
      personId: 'paulina',
      toAccountId: 'bank',
    });
    expect(finDraftToInput(draft({ amount: 5 }), ctx).rate).toBe(1);
  });

  it('computes balance deltas and the default salary month', () => {
    const transfer = {
      type: 'transfer' as const,
      fromAccountId: 'bank',
      toAccountId: 'cash',
      adjSign: null,
    };
    expect(finBalanceDelta(transfer, 1000, 'bank')).toBe(-1000);
    expect(finBalanceDelta(transfer, 1000, 'cash')).toBe(1000);
    expect(finPreviousMonth('2027-01-05')).toBe('2026-12');
  });
});

describe('finance files', () => {
  const file = (type: string, size: number, name = 'x') => ({ type, size, name });

  it('compresses big photos and refuses other big files', () => {
    expect(finCheckReceipt(file('image/jpeg', 4_000_000))).toBe('compress');
    expect(finCheckReceipt(file('image/jpeg', 500_000))).toBe('ok');
    expect(finCheckReceipt(file('application/pdf', 2_000_000))).toBe('too_large');
    expect(finCheckReceipt(file('application/pdf', FIN_MAX_FILE_BYTES))).toBe('ok');
    expect(finCheckReceipt(file('', 10, 'scan.HEIC'))).toBe('compress');
    expect(finCheckReceipt(file('application/zip', 10))).toBe('type');
    expect(finCheckImport(file('', 10, 'erste.csv'))).toBe('ok');
    expect(finCheckImport(file('application/pdf', 10, 'erste.pdf'))).toBe('type');
  });

  it('scales the long side to 2000 px and steps down', () => {
    expect(finTargetSize(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(finTargetSize(1200, 800)).toEqual({ width: 1200, height: 800 });
    expect(finSideSteps(4000, 3000)).toEqual([2000, 1500, 1125, 844, 633]);
    expect(finJpegName('IMG_1.HEIC')).toBe('IMG_1.jpg');
  });
});

describe('finance access', () => {
  it('reads finance flags defensively', () => {
    expect(finAccessFrom({ canViewFinance: true, financeRole: 'basic' })).toEqual({
      canViewFinance: true,
      canManageFinance: false,
      financeRole: 'basic',
    });
    expect(finAccessFrom(null).canViewFinance).toBe(false);
    expect(finAccessFrom({ financeRole: 'admin' }).financeRole).toBeNull();
  });
});
