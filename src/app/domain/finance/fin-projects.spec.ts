import { describe, expect, it } from 'vitest';

import {
  finApplyCrmLead,
  finDraftContractPln,
  finDraftErrorCount,
  finDraftPlanned,
  finLineUsedPct,
  finLinesTotals,
  finProjectDraftFrom,
  finProjectDraftToInput,
  finProjectDraftToPatch,
  finProjectStatusCounts,
  finProjectsTotals,
  finReceivedPct,
  finValidateProjectDraft,
  finValueMinusSpent,
  type FinProjectDraft,
} from './fin-projects-rules';

const draft = (patch: Partial<FinProjectDraft> = {}): FinProjectDraft => ({
  ...finProjectDraftFrom(null),
  name: 'Kitchen Wilanów',
  contractValue: '42 000,00',
  lines: [
    { key: 'a', name: 'Production', planned: '24 000,00' },
    { key: 'b', name: 'Transport', planned: '1 200' },
    { key: 'c', name: '', planned: '' },
  ],
  ...patch,
});

describe('fin projects: list figures (FIN-projects board)', () => {
  const items = [
    { status: 'active' as const, contractValuePln: 42000, receivedPln: 18000, spentPln: 9400 },
    { status: 'active' as const, contractValuePln: 11500, receivedPln: 0, spentPln: 650 },
    { status: 'done' as const, contractValuePln: 1000, receivedPln: 1000, spentPln: 0 },
  ];

  it('counts statuses', () => {
    expect(finProjectStatusCounts(items)).toEqual({ active: 2, done: 1, archived: 0 });
  });

  it('value − spent and totals', () => {
    expect(finValueMinusSpent(items[0])).toBe(32600);
    expect(finProjectsTotals(items.slice(0, 2))).toEqual({
      contractPln: 53500,
      receivedPln: 18000,
      spentPln: 10050,
      valueMinusSpentPln: 43450,
    });
  });

  it('received share of the contract', () => {
    expect(finReceivedPct(items[0])).toBe(43);
    expect(finReceivedPct({ contractValuePln: 0, receivedPln: 10 })).toBeNull();
  });
});

describe('fin projects: budget lines (FIN-project board)', () => {
  it('used bar clamps to 0..100', () => {
    expect(finLineUsedPct({ planned: 24000, actualPln: 9400 })).toBe(39);
    expect(finLineUsedPct({ planned: 400, actualPln: 650 })).toBe(100);
    expect(finLineUsedPct({ planned: 0, actualPln: 0 })).toBe(0);
    expect(finLineUsedPct({ planned: 0, actualPln: 5 })).toBe(100);
  });

  it('totals add unassigned spending to actual', () => {
    const lines = [
      { planned: 6500, actualPln: 0 },
      { planned: 400, actualPln: 650 },
      { planned: 900, actualPln: 0 },
      { planned: 300, actualPln: 0 },
    ];
    expect(finLinesTotals(lines)).toEqual({ plannedPln: 8100, actualPln: 650, remainingPln: 7450 });
    expect(finLinesTotals(lines, 50).actualPln).toBe(700);
  });
});

describe('fin projects: New project draft (FIN-project-new board)', () => {
  it('valid draft → POST body without blank rows', () => {
    const d = draft();
    expect(finDraftErrorCount(finValidateProjectDraft(d))).toBe(0);
    expect(finDraftPlanned(d.lines)).toBe(25200);
    expect(finProjectDraftToInput(d)).toEqual({
      name: 'Kitchen Wilanów',
      crmCode: null,
      contractValue: 42000,
      currency: 'PLN',
      status: 'active',
      startedOn: null,
      note: null,
      lines: [
        { name: 'Production', planned: 24000, sort: 1 },
        { name: 'Transport', planned: 1200, sort: 2 },
      ],
    });
  });

  it('required name and contract value, line rules', () => {
    const errors = finValidateProjectDraft(
      draft({
        name: ' ',
        contractValue: 'abc',
        lines: [
          { key: 'a', name: '', planned: '100' },
          { key: 'b', name: 'VAT', planned: '1,234' },
        ],
      }),
    );
    expect(errors.name).toBe('required');
    expect(errors.contractValue).toBe('invalid');
    expect(errors.lines).toEqual({ a: { name: 'required' }, b: { planned: 'invalid' } });
    expect(finDraftErrorCount(errors)).toBe(4);
    expect(finValidateProjectDraft(draft({ contractValue: '' })).contractValue).toBe('required');
    expect(finValidateProjectDraft(draft({ crmCode: 'W'.repeat(21) })).crmCode).toBe('tooLong');
  });

  it('EUR contract converts with the rate', () => {
    expect(finDraftContractPln({ contractValue: '2 000', currency: 'EUR' }, 4.44)).toBe(8880);
    expect(finDraftContractPln({ contractValue: 'x', currency: 'PLN' }, 4.44)).toBeNull();
  });

  it('edit draft round-trips a project into a PATCH body that clears empty fields', () => {
    const d = finProjectDraftFrom({
      id: 'p1',
      name: 'Wardrobe',
      crmCode: null,
      crmProjectId: null,
      status: 'done',
      contractValue: 11500,
      currency: 'PLN',
      contractValuePln: 11500,
      startedOn: '2026-12-03',
      note: null,
      plannedPln: 0,
      linesCount: 0,
      receivedPln: 0,
      spentPln: 0,
      expectedMarginPln: 0,
      marginPct: null,
      currentMarginPln: 0,
      overBudget: false,
      lastEntryOn: null,
      entriesCount: 0,
      createdAt: '',
      updatedAt: null,
    });
    expect(d.contractValue).toBe('11 500,00');
    expect(finProjectDraftToPatch(d)).toEqual({
      name: 'Wardrobe',
      crmCode: '',
      contractValue: 11500,
      currency: 'PLN',
      status: 'done',
      startedOn: '2026-12-03',
      note: '',
    });
  });
});

describe('finApplyCrmLead', () => {
  const lead = {
    code: 'w0257',
    name: 'Anna Nowak',
    crmProjectId: 'p1',
    contract: { amount: 42000, currency: 'PLN', signedAt: null, number: null },
  };

  it('fills code, CRM project, placeholder name and an empty contract value', () => {
    const { draft: d, filled } = finApplyCrmLead(
      draft({ name: 'Gdańsk', contractValue: '0,00' }),
      lead,
      true,
    );
    expect(d.crmCode).toBe('w0257');
    expect(d.crmProjectId).toBe('p1');
    expect(d.name).toBe('Anna Nowak');
    expect(d.contractValue).toBe('42 000,00');
    expect(filled).toEqual(['code', 'name', 'contract']);
  });

  it('keeps a typed name, an existing contract value and skips UAH contracts', () => {
    const typed = finApplyCrmLead(
      draft({ name: 'Kuchnia', contractValue: '10 000,00' }),
      lead,
      false,
    );
    expect(typed.draft.name).toBe('Kuchnia');
    expect(typed.draft.contractValue).toBe('10 000,00');
    const uah = finApplyCrmLead(
      draft({ name: 'X' }),
      { ...lead, contract: { ...lead.contract, currency: 'UAH' } },
      false,
    );
    expect(uah.filled).toEqual(['code']);
  });
});
