import { describe, expect, it } from 'vitest';

import { finHistoryChanges, finInitials } from './fin-history';

describe('finHistoryChanges', () => {
  it('keeps visible fields in display order and drops technical ones', () => {
    const changes = finHistoryChanges({
      changes: { version: [1, 2], person_id: [null, 'p1'], amount: [450, 500] },
    });
    expect(changes).toEqual([
      { field: 'amount', before: 450, after: 500 },
      { field: 'person', before: null, after: 'p1' },
    ]);
  });

  it('handles a missing changes map', () => {
    expect(finHistoryChanges({ changes: null })).toEqual([]);
  });
});

describe('finInitials', () => {
  it('takes up to two letters', () => {
    expect(finInitials('Olena K.')).toBe('OK');
    expect(finInitials('Oleksandr')).toBe('O');
    expect(finInitials(null)).toBe('');
  });
});
