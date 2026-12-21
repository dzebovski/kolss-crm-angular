// Request / response types of the Finance projects API (`/v1/finance/projects*`), following the
// handlers in kolss-platform-api `internal/crmapi/fin_projects.go`. Money in PLN unless the
// field says otherwise; days ISO `YYYY-MM-DD`.

import type { FinCurrency, FinEntryListItem, FinProjectStatus } from './finance.types';

/** A finance project with its totals (list item and the `project` of the detail). */
export interface FinProject {
  readonly id: string;
  readonly name: string;
  /** CRM code (`W0xxx`); null when not linked. */
  readonly crmCode: string | null;
  readonly crmProjectId: string | null;
  readonly status: FinProjectStatus;
  /** In `currency`. */
  readonly contractValue: number;
  readonly currency: FinCurrency;
  readonly contractValuePln: number;
  readonly startedOn: string | null;
  readonly note: string | null;
  /** Σ planned of the budget lines. */
  readonly plannedPln: number;
  readonly linesCount: number;
  readonly receivedPln: number;
  readonly spentPln: number;
  /** Contract value − Σ planned. */
  readonly expectedMarginPln: number;
  /** Expected margin / contract value × 100 (one decimal); null when the value is 0. */
  readonly marginPct: number | null;
  /** Received − spent. */
  readonly currentMarginPln: number;
  /** Spent over Σ planned, or any line over its plan. */
  readonly overBudget: boolean;
  readonly lastEntryOn: string | null;
  readonly entriesCount: number;
  readonly createdAt: string;
  readonly updatedAt: string | null;
}

export interface FinProjectLine {
  readonly id: string;
  readonly name: string;
  readonly categoryId: string | null;
  /** Amount in the line currency. */
  readonly planned: number;
  /** 2.50.0: PLN / EUR, rate (1 for PLN), planned × rate, comment. */
  readonly currency?: FinCurrency;
  readonly rate?: number;
  readonly plannedPln?: number;
  readonly comment?: string | null;
  readonly sort: number;
  /** Σ expenses linked to the project + this line. */
  readonly actualPln: number;
  readonly remainingPln: number;
  readonly overBudget: boolean;
  readonly entriesCount: number;
}

/** `GET /v1/finance/projects/{id}`; also the answer of every project / line write. */
export interface FinProjectDetail {
  readonly project: FinProject;
  readonly lines: readonly FinProjectLine[];
  /** Expenses of the project without a budget line. */
  readonly unassignedSpentPln: number;
  /** Up to 500 entries of the project, newest first. */
  readonly entries: readonly FinEntryListItem[];
}

export interface FinProjectsList {
  readonly items: readonly FinProject[];
}

export interface FinProjectLineInput {
  readonly name: string;
  readonly planned: number;
  readonly currency?: FinCurrency;
  /** EUR only; the API uses the office EUR rate when it is missing. */
  readonly rate?: number;
  /** `''` clears it. */
  readonly comment?: string | null;
  readonly categoryId?: string | null;
  readonly sort?: number;
}

export type FinProjectLinePatch = Partial<FinProjectLineInput>;

export interface FinProjectInput {
  readonly name: string;
  readonly crmCode?: string | null;
  readonly contractValue: number;
  readonly currency?: FinCurrency;
  readonly status?: FinProjectStatus;
  readonly startedOn?: string | null;
  readonly note?: string | null;
  readonly lines?: readonly FinProjectLineInput[];
}

/** PATCH: only the sent fields change; `''` / null clears crmCode, startedOn and note. */
export type FinProjectPatch = Partial<Omit<FinProjectInput, 'lines'>>;

/** `GET /v1/finance/crm-leads?q=` item (API 2.51.0): a CRM lead of the office, read-only. */
export interface FinCrmLead {
  readonly leadId: string;
  /** Lead reference id (`w0257`). */
  readonly code: string;
  readonly name: string | null;
  readonly clientStatus: string | null;
  readonly v2Status: string | null;
  /** The lead's CRM project, when it has one. */
  readonly crmProjectId: string | null;
  /** Latest signed contract with an amount. */
  readonly contract: {
    readonly amount: number;
    readonly currency: string;
    readonly signedAt: string | null;
    readonly number: string | null;
  } | null;
  /** Finance project that already uses this code. */
  readonly linkedProject: { readonly id: string; readonly name: string } | null;
}

/** `GET /v1/finance/projects/{id}/suggestions[?skipped=1]` (API 2.51.0, skips 2.52.0). */
export interface FinProjectSuggestions {
  /** Words that were matched (folded: lower case, no Polish diacritics). */
  readonly tokens: readonly string[];
  readonly items: readonly FinEntryListItem[];
  /** Unlinked entries skipped for this project. */
  readonly skippedCount: number;
}
