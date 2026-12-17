// Request / response types of the Finance Admin screens (F8): bank import, categories, people,
// month close. The API handlers for these routes don't exist yet (brief §4 paths); keep the
// types minimal and align them with `internal/crmapi/fin_*.go` once the backend lands.
// TODO(finance): re-check every shape here against the admin / import handlers.

import type {
  FinCategoryKind,
  FinEntryListItem,
  FinNamedRef,
  FinPersonKind,
} from './finance.types';

// ---- Bank import -----------------------------------------------------------------------------

export interface FinImportPreviewRequest {
  readonly fileId: string;
  readonly accountId: string;
}

/** One parsed statement line (`POST /v1/finance/imports/preview`). */
export interface FinImportLine {
  /** Stable id of the line inside this preview; sent back in `lineIds`. */
  readonly id: string;
  readonly lineNo: number;
  readonly bookedOn: string;
  /** Signed PLN amount as on the statement. */
  readonly amount: number;
  readonly currency: string;
  readonly counterparty: string | null;
  readonly description: string | null;
  readonly balanceAfter: number | null;
  /** Same fingerprint as an already imported line: skipped. */
  readonly duplicate: boolean;
  /** Day the duplicate was imported, when the API knows it. */
  readonly duplicateImportedAt?: string | null;
  /** Existing manual entry this line matches (linked, no new entry). */
  readonly match: string | null;
  readonly matchEntry?: FinEntryListItem | null;
}

export interface FinImportPreview {
  readonly fileId: string;
  readonly accountId: string;
  readonly fileName?: string | null;
  readonly periodFrom: string | null;
  readonly periodTo: string | null;
  readonly statementBalance: number | null;
  readonly statementDate: string | null;
  /** Column names the parser recognised. */
  readonly columns?: readonly string[];
  readonly lines: readonly FinImportLine[];
}

export interface FinImportRequest {
  readonly fileId: string;
  readonly accountId: string;
  /** Lines to import; omitted = every non-duplicate line. */
  readonly lineIds?: readonly string[];
}

/** One uploaded statement (`fin_bank_imports`). */
export interface FinImport {
  readonly id: string;
  readonly accountId: string;
  readonly fileId: string | null;
  readonly fileName: string | null;
  readonly periodFrom: string | null;
  readonly periodTo: string | null;
  readonly statementBalance: number | null;
  readonly statementDate: string | null;
  readonly linesTotal: number;
  readonly linesImported: number;
  readonly linesMatched: number;
  readonly linesDuplicate: number;
  readonly importedBy: FinNamedRef | null;
  readonly importedAt: string;
  readonly undoneAt: string | null;
}

// ---- Categories & people ---------------------------------------------------------------------

export interface FinCategoryInput {
  readonly code?: string;
  readonly nameUk: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly icon: string | null;
  readonly kind: FinCategoryKind;
  readonly isActive: boolean;
}

export type FinPaysAs = 'salary' | 'contractor';

export interface FinPersonInput {
  readonly kind: FinPersonKind;
  readonly name: string;
  readonly jobTitle: string | null;
  readonly ownerAccountId: string | null;
  readonly monthlyRate: number | null;
  readonly taxAmount: number | null;
  readonly taxPercent: number | null;
  readonly paysAs: FinPaysAs | null;
  readonly isActive: boolean;
}

/** Lists may come as a bare array or as `{ items }`; the service normalises both. */
export type FinListBody<T> = readonly T[] | { readonly items: readonly T[] };

// ---- Month close -----------------------------------------------------------------------------

/** `GET /v1/finance/reports/cashflow` (handler `finReportCashflow`). */
export interface FinCashflowReport {
  readonly from: string;
  readonly to: string;
  readonly accounts: readonly {
    readonly accountId: string;
    readonly code: string | null;
    readonly kind: string;
    readonly name: string;
    readonly months: readonly {
      readonly month: string;
      readonly openingPln: number;
      readonly inPln: number;
      readonly outPln: number;
      readonly closingPln: number;
    }[];
  }[];
}
