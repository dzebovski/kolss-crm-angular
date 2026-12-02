import { OFFICE_CONFIG } from '@core/office/office.config';
import { groupV2LeadsByMonth, v2Initials } from './lead-list.rules';
import type { V2LeadDisplayStatus, V2LeadListItem } from './lead-view.types';
import { v2PluralCategory } from './plural';

function lead(id: string, createdAt: string, status: V2LeadDisplayStatus = 'new'): V2LeadListItem {
  return {
    id,
    code: 'K0001',
    name: 'Anna Melnyk',
    phone: '+380 67 214 58 03',
    status,
    rating: null,
    channel: 'office',
    officeId: OFFICE_CONFIG.kyiv.id,
    clientId: null,
    managerId: null,
    managerName: null,
    createdAt,
    lastActivityAt: createdAt,
    lastComment: null,
  };
}

describe('groupV2LeadsByMonth', () => {
  it('sorts newest first and groups by local calendar month', () => {
    const groups = groupV2LeadsByMonth([
      lead('a', new Date(2026, 7, 28, 16, 40).toISOString()),
      lead('b', new Date(2026, 8, 23, 10, 42).toISOString()),
      lead('c', new Date(2026, 8, 3, 11, 0).toISOString()),
      lead('d', new Date(2025, 8, 1, 9, 0).toISOString()),
    ]);
    expect(groups.map((group) => group.key)).toEqual(['2026-09', '2026-08', '2025-09']);
    expect(groups[0].items.map((item) => item.id)).toEqual(['b', 'c']);
  });

  it('orders and groups by last activity in the activity sort', () => {
    const old = lead('old', new Date(2026, 5, 1).toISOString());
    const groups = groupV2LeadsByMonth(
      [
        lead('new', new Date(2026, 8, 20).toISOString()),
        { ...old, lastActivityAt: new Date(2026, 8, 25).toISOString() },
      ],
      'activity',
    );
    expect(groups.map((group) => group.key)).toEqual(['2026-09']);
    expect(groups[0].items.map((item) => item.id)).toEqual(['old', 'new']);
  });
});

describe('v2Initials', () => {
  it('takes the first letters of the first two words', () => {
    expect(v2Initials('Iryna  Bondar')).toBe('IB');
    expect(v2Initials('paweł mazur kowalski')).toBe('PM');
  });
});

describe('v2PluralCategory', () => {
  it('maps uk and pl counts to one / few / many', () => {
    expect([1, 2, 5, 21, 22, 25].map((n) => v2PluralCategory('uk', n))).toEqual([
      'one',
      'few',
      'many',
      'one',
      'few',
      'many',
    ]);
    expect([1, 3, 12, 22].map((n) => v2PluralCategory('pl', n))).toEqual([
      'one',
      'few',
      'many',
      'few',
    ]);
    expect([1, 2].map((n) => v2PluralCategory('en', n))).toEqual(['one', 'other']);
  });
});
