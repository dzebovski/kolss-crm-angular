import type { FinCurrency, FinProjectStatus } from '@services/finance/finance.types';
import type {
  FinCrmLead,
  FinProject,
  FinProjectInput,
  FinProjectLine,
  FinProjectLineInput,
  FinProjectPatch,
} from '@services/finance/fin-projects.types';
import { finParseAmount, finToPln, roundMoney } from './fin-money';

// Projects of the Finance portal (FIN-projects / FIN-project / FIN-project-new boards). Pure:
// list totals, line usage, and the New / Edit project draft with its validation (limits as the
// API checks them in fin_projects.go).

export const FIN_PROJECT_STATUSES: readonly FinProjectStatus[] = ['active', 'done', 'archived'];

/**
 * Statuses the owner works with (2026-12-18): Active and Closed (`done`). `archived` means
 * "deleted from the list" — set by Delete project, hidden from the list and the dialog; the
 * project's entries are not touched.
 */
export const FIN_PROJECT_VISIBLE_STATUSES: readonly FinProjectStatus[] = ['active', 'done'];

export const FIN_PROJECT_NAME_MAX = 160;
export const FIN_PROJECT_LINE_NAME_MAX = 120;
export const FIN_PROJECT_CRM_CODE_MAX = 20;
export const FIN_PROJECT_NOTE_MAX = 2000;
const AMOUNT_LIMIT = 1e11;

export function finProjectStatusCounts(
  items: readonly Pick<FinProject, 'status'>[],
): Record<FinProjectStatus, number> {
  const counts: Record<FinProjectStatus, number> = { active: 0, done: 0, archived: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}

/** Board column "Margin · value − spent". */
export function finValueMinusSpent(p: Pick<FinProject, 'contractValuePln' | 'spentPln'>): number {
  return roundMoney(p.contractValuePln - p.spentPln);
}

export interface FinProjectsTotals {
  readonly contractPln: number;
  readonly receivedPln: number;
  readonly spentPln: number;
  readonly valueMinusSpentPln: number;
}

export function finProjectsTotals(
  items: readonly Pick<FinProject, 'contractValuePln' | 'receivedPln' | 'spentPln'>[],
): FinProjectsTotals {
  let contract = 0;
  let received = 0;
  let spent = 0;
  for (const p of items) {
    contract += p.contractValuePln;
    received += p.receivedPln;
    spent += p.spentPln;
  }
  return {
    contractPln: roundMoney(contract),
    receivedPln: roundMoney(received),
    spentPln: roundMoney(spent),
    valueMinusSpentPln: roundMoney(contract - spent),
  };
}

/** "43% of contract"; null when the contract value is 0. */
export function finReceivedPct(
  p: Pick<FinProject, 'contractValuePln' | 'receivedPln'>,
): number | null {
  if (p.contractValuePln <= 0) return null;
  return Math.round((p.receivedPln / p.contractValuePln) * 100);
}

/** Width of the "Used" bar, 0..100. A line with no plan but spending counts as full. */
/** Planned amount in PLN (API 2.50.0 `plannedPln`; a PLN line on an older API = `planned`). */
export function finLinePlannedPln(line: Pick<FinProjectLine, 'planned' | 'plannedPln'>): number {
  return line.plannedPln ?? line.planned;
}

export function finLineUsedPct(
  line: Pick<FinProjectLine, 'planned' | 'plannedPln' | 'actualPln'>,
): number {
  const planned = finLinePlannedPln(line);
  if (planned <= 0) return line.actualPln > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((line.actualPln / planned) * 100)));
}

export interface FinLinesTotals {
  readonly plannedPln: number;
  readonly actualPln: number;
  readonly remainingPln: number;
}

/** Footer of the budget lines table; `unassignedPln` (expenses without a line) adds to actual. */
export function finLinesTotals(
  lines: readonly Pick<FinProjectLine, 'planned' | 'plannedPln' | 'actualPln'>[],
  unassignedPln = 0,
): FinLinesTotals {
  let planned = 0;
  let actual = unassignedPln;
  for (const line of lines) {
    planned += finLinePlannedPln(line);
    actual += line.actualPln;
  }
  return {
    plannedPln: roundMoney(planned),
    actualPln: roundMoney(actual),
    remainingPln: roundMoney(planned - actual),
  };
}

// ---- New / Edit project draft ---------------------------------------------------------------

export interface FinProjectLineDraft {
  /** Local row key (not the line id). */
  readonly key: string;
  readonly name: string;
  /** As typed (`24 000,00`). */
  readonly planned: string;
}

export interface FinProjectDraft {
  readonly name: string;
  readonly crmCode: string;
  /** CRM project picked from the lead search (kept while the code is unchanged). */
  readonly crmProjectId: string | null;
  /** `YYYY-MM-DD` or ''. */
  readonly startedOn: string;
  readonly contractValue: string;
  readonly currency: FinCurrency;
  readonly status: FinProjectStatus;
  readonly note: string;
  readonly lines: readonly FinProjectLineDraft[];
}

export type FinDraftError = 'required' | 'tooLong' | 'invalid';

export interface FinProjectLineErrors {
  readonly name?: FinDraftError;
  readonly planned?: FinDraftError;
}

export interface FinProjectDraftErrors {
  readonly name?: FinDraftError;
  readonly crmCode?: FinDraftError;
  readonly startedOn?: FinDraftError;
  readonly contractValue?: FinDraftError;
  readonly note?: FinDraftError;
  /** By row key. */
  readonly lines: Readonly<Record<string, FinProjectLineErrors>>;
}

export function finProjectDraftFrom(
  project: FinProject | null,
  lines: readonly FinProjectLineDraft[] = [],
): FinProjectDraft {
  return {
    name: project?.name ?? '',
    crmCode: project?.crmCode ?? '',
    crmProjectId: project?.crmProjectId ?? null,
    startedOn: project?.startedOn?.slice(0, 10) ?? '',
    contractValue: project ? finInputAmount(project.contractValue) : '',
    currency: project?.currency ?? 'PLN',
    status: project?.status ?? 'active',
    note: project?.note ?? '',
    lines,
  };
}

function finInputAmount(value: number): string {
  return roundMoney(value)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function isBlankLine(line: FinProjectLineDraft): boolean {
  return !line.name.trim() && !line.planned.trim();
}

function validAmount(text: string): number | null {
  const value = finParseAmount(text);
  return value !== null && value < AMOUNT_LIMIT ? value : null;
}

/** Planned amount of a row; empty or invalid text counts as 0. */
export function finLinePlanned(line: Pick<FinProjectLineDraft, 'planned'>): number {
  return validAmount(line.planned) ?? 0;
}

export function finDraftPlanned(lines: readonly FinProjectLineDraft[]): number {
  return roundMoney(lines.reduce((sum, line) => sum + finLinePlanned(line), 0));
}

/** Contract value in PLN (EUR × rate); null while the typed value is invalid. */
export function finDraftContractPln(
  draft: Pick<FinProjectDraft, 'contractValue' | 'currency'>,
  eurRate: number,
): number | null {
  const value = validAmount(draft.contractValue);
  if (value === null) return null;
  return draft.currency === 'EUR' ? finToPln(value, eurRate) : value;
}

/** Errors of the draft; blank line rows are ignored (they are not sent). */
export function finValidateProjectDraft(draft: FinProjectDraft): FinProjectDraftErrors {
  const name = draft.name.trim();
  const lines: Record<string, FinProjectLineErrors> = {};
  for (const line of draft.lines) {
    if (isBlankLine(line)) continue;
    const lineName = line.name.trim();
    const errors: { name?: FinDraftError; planned?: FinDraftError } = {};
    if (!lineName) errors.name = 'required';
    else if (lineName.length > FIN_PROJECT_LINE_NAME_MAX) errors.name = 'tooLong';
    if (line.planned.trim() && validAmount(line.planned) === null) errors.planned = 'invalid';
    if (errors.name || errors.planned) lines[line.key] = errors;
  }
  const contract = draft.contractValue.trim();
  return {
    name: !name ? 'required' : name.length > FIN_PROJECT_NAME_MAX ? 'tooLong' : undefined,
    crmCode: draft.crmCode.trim().length > FIN_PROJECT_CRM_CODE_MAX ? 'tooLong' : undefined,
    startedOn:
      draft.startedOn && !/^\d{4}-\d{2}-\d{2}$/.test(draft.startedOn) ? 'invalid' : undefined,
    contractValue: !contract ? 'required' : validAmount(contract) === null ? 'invalid' : undefined,
    note: draft.note.trim().length > FIN_PROJECT_NOTE_MAX ? 'tooLong' : undefined,
    lines,
  };
}

/** Number of fields with an error (dialog footer "N fields need attention"). */
export function finDraftErrorCount(errors: FinProjectDraftErrors): number {
  let count = [
    errors.name,
    errors.crmCode,
    errors.startedOn,
    errors.contractValue,
    errors.note,
  ].filter(Boolean).length;
  for (const line of Object.values(errors.lines)) {
    count += (line.name ? 1 : 0) + (line.planned ? 1 : 0);
  }
  return count;
}

function finDraftLines(lines: readonly FinProjectLineDraft[]): FinProjectLineInput[] {
  return lines
    .filter((line) => !isBlankLine(line))
    .map((line, index) => ({
      name: line.name.trim(),
      planned: finLinePlanned(line),
      sort: index + 1,
    }));
}

/** POST body of a valid draft. */
export function finProjectDraftToInput(draft: FinProjectDraft): FinProjectInput {
  return {
    name: draft.name.trim(),
    crmCode: draft.crmCode.trim() || null,
    ...(draft.crmProjectId ? { crmProjectId: draft.crmProjectId } : {}),
    contractValue: validAmount(draft.contractValue) ?? 0,
    currency: draft.currency,
    status: draft.status,
    startedOn: draft.startedOn || null,
    note: draft.note.trim() || null,
    lines: finDraftLines(draft.lines),
  };
}

/** PATCH body of a valid draft (lines change through the lines endpoints). */
export function finProjectDraftToPatch(draft: FinProjectDraft): FinProjectPatch {
  return {
    name: draft.name.trim(),
    crmCode: draft.crmCode.trim(),
    ...(draft.crmProjectId ? { crmProjectId: draft.crmProjectId } : {}),
    contractValue: validAmount(draft.contractValue) ?? 0,
    currency: draft.currency,
    status: draft.status,
    startedOn: draft.startedOn,
    note: draft.note.trim(),
  };
}

/** What a picked CRM lead filled in (dialog note). */
export type FinCrmFilled = 'code' | 'name' | 'contract';

/**
 * Applies a lead from the CRM search (F-D16): code and CRM project always; the name only when it
 * is empty or still the imported one; the contract value + currency only when the lead has a
 * signed PLN / EUR contract and the value is empty or 0. Nothing else changes.
 */
export function finApplyCrmLead(
  draft: FinProjectDraft,
  lead: Pick<FinCrmLead, 'code' | 'name' | 'crmProjectId' | 'contract'>,
  nameIsPlaceholder: boolean,
): { readonly draft: FinProjectDraft; readonly filled: readonly FinCrmFilled[] } {
  const filled: FinCrmFilled[] = ['code'];
  let next: FinProjectDraft = { ...draft, crmCode: lead.code, crmProjectId: lead.crmProjectId };
  const leadName = lead.name?.trim() ?? '';
  if (leadName && (!draft.name.trim() || nameIsPlaceholder)) {
    next = { ...next, name: leadName.slice(0, FIN_PROJECT_NAME_MAX) };
    filled.push('name');
  }
  const contract = lead.contract;
  const current = validAmount(draft.contractValue) ?? 0;
  if (
    contract &&
    contract.amount > 0 &&
    (contract.currency === 'PLN' || contract.currency === 'EUR') &&
    current === 0
  ) {
    next = {
      ...next,
      contractValue: finInputAmount(contract.amount),
      currency: contract.currency,
    };
    filled.push('contract');
  }
  return { draft: next, filled };
}
