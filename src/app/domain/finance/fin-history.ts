import type { FinHistoryItem } from '@services/finance/finance.types';

/** History fields the drawer shows (DB column → field label key), in display order. */
export const FIN_HISTORY_FIELDS = [
  ['amount', 'amount'],
  ['currency', 'currency'],
  ['rate', 'rate'],
  ['from_account_id', 'from'],
  ['to_account_id', 'to'],
  ['category_id', 'category'],
  ['person_id', 'person'],
  ['project_id', 'project'],
  ['project_line_id', 'projectLine'],
  ['for_period', 'forPeriod'],
  ['occurred_on', 'date'],
  ['comment', 'comment'],
  ['status', 'status'],
] as const;

export type FinHistoryField = (typeof FIN_HISTORY_FIELDS)[number][1];

export interface FinHistoryChange {
  readonly field: FinHistoryField;
  readonly before: unknown;
  readonly after: unknown;
}

/** Visible field changes of one history row (technical columns such as `version` dropped). */
export function finHistoryChanges(item: Pick<FinHistoryItem, 'changes'>): FinHistoryChange[] {
  const changes = item.changes ?? {};
  return FIN_HISTORY_FIELDS.filter(([column]) => column in changes).map(([column, field]) => ({
    field,
    before: changes[column][0] ?? null,
    after: changes[column][1] ?? null,
  }));
}

/** Avatar letters: "Olena K." → "OK", "Oleksandr" → "O". */
export function finInitials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
