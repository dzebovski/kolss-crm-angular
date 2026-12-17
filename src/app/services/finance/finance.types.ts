// Hand-written request / response types of the Finance API (`/v1/finance/*`, brief
// finance-portal-dev-prompt.md §4, OpenAPI 2.49.0). The generated client in
// `core/api/generated` replaces these once the lead syncs it; keep field names identical to
// the contract. Money is a JSON number in PLN unless the field says otherwise; days are ISO
// `YYYY-MM-DD`, months `YYYY-MM`, timestamps ISO 8601.

export type FinRole = 'owner' | 'manager' | 'basic';
/** Role a super admin grants in Accounts (`fin_members.role`). */
export type FinMemberRole = 'basic' | 'manager';
export type FinEntryType = 'expense' | 'contribution' | 'income' | 'transfer' | 'adjustment';
export type FinAccountKind = 'bank' | 'cash' | 'credit' | 'owner' | 'legacy';
export type FinEntryStatus = 'to_verify' | 'verified' | 'needs_category';
/** Entries filter also accepts `deleted` (soft-deleted rows, greyed). */
export type FinStatusFilter = FinEntryStatus | 'deleted';
export type FinEntrySource = 'manual' | 'ledger' | 'bank';
export type FinCurrency = 'PLN' | 'EUR';
export type FinPersonKind = 'employee' | 'contractor' | 'owner_person' | 'client' | 'company';
export type FinCategoryKind = 'expense' | 'income';
export type FinProjectStatus = 'active' | 'done' | 'archived';
export type FinFilePurpose = 'receipt' | 'import';
export type FinFileStatus = 'awaiting_upload' | 'ready';
export type FinBulkAction = 'verify' | 'set_category' | 'set_project';
export type FinReportKind = 'owners' | 'spending' | 'salaries' | 'projects' | 'cashflow';

export const FIN_ERROR_CODES = [
  'fin_forbidden',
  'fin_month_closed',
  'fin_validation',
  'fin_version_conflict',
  'fin_file_too_large',
  'fin_file_type',
  'fin_import_format',
] as const;
export type FinErrorCode = (typeof FIN_ERROR_CODES)[number];

// ---- Reference data -------------------------------------------------------------------------

export interface FinAccount {
  readonly id: string;
  readonly kind: FinAccountKind;
  readonly name: string;
  readonly currency: FinCurrency;
  readonly isActive: boolean;
  readonly sort: number;
}

export interface FinCategory {
  readonly id: string;
  readonly code: string;
  readonly nameUk: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly icon: string | null;
  readonly kind: FinCategoryKind;
  readonly sort: number;
  readonly isActive: boolean;
}

export interface FinPerson {
  readonly id: string;
  readonly kind: FinPersonKind;
  readonly name: string;
  readonly profileId: string | null;
  /** Owner people (Paulina, Norbert → Owner Banaszek). */
  readonly ownerAccountId: string | null;
  readonly isActive: boolean;
  /** Role / position text (CategoriesPeople board); optional in the contract. */
  readonly role?: string | null;
  readonly note?: string | null;
}

export interface FinProjectLine {
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  readonly categoryId: string | null;
  readonly planned: number;
  readonly sort: number;
}

/** Active project as `/lookups` returns it (with its budget lines). */
export interface FinProjectRef {
  readonly id: string;
  readonly name: string;
  readonly crmCode: string | null;
  readonly status: FinProjectStatus;
  readonly lines: readonly FinProjectLine[];
}

/** One of the last 5 distinct entries, offered as "Repeat" (type/from/category/person/amount). */
export interface FinTemplate {
  readonly type: FinEntryType;
  readonly fromAccountId: string | null;
  readonly toAccountId: string | null;
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly amount: number;
  readonly currency: FinCurrency;
}

export interface FinLookups {
  readonly accounts: readonly FinAccount[];
  readonly categories: readonly FinCategory[];
  readonly people: readonly FinPerson[];
  readonly projects: readonly FinProjectRef[];
  readonly templates: readonly FinTemplate[];
  readonly eurRate: number;
  readonly role: FinRole;
  /** Closed months, `YYYY-MM`. */
  readonly closedMonths: readonly string[];
}

// ---- Entries ---------------------------------------------------------------------------------

export interface FinEntryListItem {
  readonly id: string;
  readonly type: FinEntryType;
  readonly occurredOn: string;
  readonly amount: number;
  readonly currency: FinCurrency;
  readonly rate: number;
  readonly amountPln: number;
  readonly fromAccountId: string | null;
  readonly toAccountId: string | null;
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly projectId: string | null;
  readonly projectLineId: string | null;
  /** First day of the salary month (`YYYY-MM-01`). */
  readonly forPeriod: string | null;
  /** +1 / −1 for adjustments. */
  readonly adjSign: 1 | -1 | null;
  readonly comment: string | null;
  readonly status: FinEntryStatus;
  readonly source: FinEntrySource;
  readonly sourceRef: string | null;
  /** Counterparty text of an imported bank line (shown when no person is linked). */
  readonly counterparty?: string | null;
  readonly fileCount: number;
  readonly createdAt: string;
  readonly createdByName: string | null;
  readonly updatedAt: string | null;
  readonly deletedAt: string | null;
  readonly version: number;
}

export interface FinEntriesQuery {
  readonly from?: string;
  readonly to?: string;
  readonly type?: readonly FinEntryType[];
  readonly accountId?: readonly string[];
  readonly categoryId?: readonly string[];
  readonly personId?: readonly string[];
  readonly projectId?: readonly string[];
  readonly status?: readonly FinStatusFilter[];
  readonly source?: readonly FinEntrySource[];
  readonly q?: string;
  readonly cursor?: string;
  readonly limit?: number;
}

export interface FinTotals {
  readonly inPln: number;
  readonly outPln: number;
  readonly netPln: number;
}

export interface FinEntriesPage {
  readonly items: readonly FinEntryListItem[];
  readonly totals: FinTotals;
  readonly nextCursor: string | null;
}

export type FinHistoryAction = 'create' | 'update' | 'delete' | 'verify' | 'attach' | 'restore';

export interface FinHistoryItem {
  readonly id: string;
  readonly action: FinHistoryAction;
  readonly changedByName: string | null;
  readonly changedAt: string;
  readonly before: Readonly<Record<string, unknown>> | null;
  readonly after: Readonly<Record<string, unknown>> | null;
}

export interface FinFile {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly status: FinFileStatus;
  readonly uploadedByName: string | null;
  readonly createdAt: string;
}

export interface FinEntryPermissions {
  readonly canEdit: boolean;
  readonly canDelete: boolean;
  readonly canVerify: boolean;
}

export interface FinEntryDetail extends FinEntryListItem {
  readonly history: readonly FinHistoryItem[];
  readonly files: readonly FinFile[];
  readonly permissions: FinEntryPermissions;
}

export interface FinEntryInput {
  readonly type: FinEntryType;
  readonly occurredOn: string;
  readonly amount: number;
  readonly currency: FinCurrency;
  readonly rate: number;
  readonly fromAccountId: string | null;
  readonly toAccountId: string | null;
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly projectId: string | null;
  readonly projectLineId: string | null;
  readonly forPeriod: string | null;
  readonly adjSign: 1 | -1 | null;
  readonly comment: string | null;
}

export interface FinEntryPatch extends Partial<FinEntryInput> {
  readonly version: number;
}

export interface FinBulkRequest {
  readonly ids: readonly string[];
  readonly action: FinBulkAction;
  /** Category id / project id; omitted for `verify`. */
  readonly value?: string | null;
}

export interface FinBulkResult {
  readonly updated: number;
}

// ---- Overview --------------------------------------------------------------------------------

export interface FinBalance {
  readonly accountId: string;
  readonly kind: FinAccountKind;
  readonly name: string;
  readonly balancePln: number;
  /** Server-built caption ("Statement 16 Dec 2026 · imported …"); shown when present. */
  readonly subtitle: string | null;
  readonly statementBalance?: number | null;
  readonly statementDate?: string | null;
  readonly mismatchPln?: number | null;
}

export interface FinOwnerTotals {
  readonly nick: number;
  readonly banaszek: number;
  readonly byPerson: readonly {
    readonly personId: string;
    readonly name: string;
    readonly totalPln: number;
  }[];
}

export interface FinOverview {
  readonly balances: readonly FinBalance[];
  readonly totalAvailablePln: number;
  readonly lastUpdated: { readonly at: string | null; readonly byName: string | null };
  readonly month: {
    readonly inPln: number;
    readonly outPln: number;
    readonly netPln: number;
    readonly topCategories: readonly {
      readonly categoryId: string;
      readonly name: string;
      readonly outPln: number;
    }[];
  };
  readonly owners: {
    readonly period: FinOwnerTotals;
    readonly allTime: FinOwnerTotals;
    readonly leader: string | null;
  };
  readonly attention: {
    readonly needsCategory: number;
    readonly toVerify: number;
    readonly mismatch?: number | null;
  };
  readonly recent: readonly FinEntryListItem[];
}

// ---- Files -----------------------------------------------------------------------------------

export interface FinFileUploadRequest {
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly entryId?: string | null;
  readonly purpose: FinFilePurpose;
}

export interface FinFileUpload {
  readonly id: string;
  readonly uploadUrl: string;
  readonly headers: Readonly<Record<string, string>>;
  /** HTTP method of the presigned upload; PUT when omitted. */
  readonly method?: string;
}

export interface FinDownloadUrl {
  readonly url: string;
}

// ---- Admin -----------------------------------------------------------------------------------

export interface FinCashCountRequest {
  readonly countedPln: number;
  readonly reason: string;
}

export interface FinSettings {
  readonly eurRate: number;
}

export interface FinMonthClose {
  /** `YYYY-MM`. */
  readonly month: string;
  readonly closedAt: string | null;
  readonly closedByName: string | null;
  readonly reopenedAt: string | null;
  readonly reopenedByName: string | null;
}

/** `PUT /v1/users/{userId}/finance-access` body. */
export interface FinAccessRequest {
  readonly role: FinMemberRole;
}
