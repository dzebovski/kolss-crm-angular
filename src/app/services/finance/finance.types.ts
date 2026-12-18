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
  'fin_not_found',
  'fin_file_already_confirmed',
  'fin_file_not_uploaded',
  'fin_import_conflict',
  'fin_import_not_latest',
] as const;
export type FinErrorCode = (typeof FIN_ERROR_CODES)[number];

// ---- Reference data -------------------------------------------------------------------------

export interface FinAccount {
  readonly id: string;
  /** Seed code (`bank`, `cash`, `credit`, `owner_nick`, `owner_banaszek`, `legacy`). */
  readonly code: string;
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
  /** Role / position text (CategoriesPeople board). */
  readonly jobTitle: string | null;
  /** Owner people (Paulina, Norbert → Owner Banaszek). */
  readonly ownerAccountId: string | null;
  readonly monthlyRate: number | null;
  readonly taxAmount: number | null;
  readonly taxPercent: number | null;
  readonly paysAs: string | null;
  readonly isActive: boolean;
}

/** Budget line as `/lookups` lists it under an active project. */
export interface FinProjectLineRef {
  readonly id: string;
  readonly name: string;
  readonly categoryId: string | null;
}

/** Active project as `/lookups` returns it (with its budget lines). */
export interface FinProjectRef {
  readonly id: string;
  readonly name: string;
  readonly crmCode: string | null;
  readonly status: FinProjectStatus;
  readonly lines: readonly FinProjectLineRef[];
}

/** One of the viewer's last 5 distinct entries, offered as "Repeat". */
export interface FinTemplate {
  readonly type: FinEntryType;
  readonly fromAccountId: string | null;
  readonly toAccountId: string | null;
  readonly categoryId: string | null;
  readonly personId: string | null;
  readonly projectId: string | null;
  readonly amount: number;
  readonly currency: FinCurrency;
  readonly lastUsedOn: string;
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
  /** Office calendar day (`YYYY-MM-DD`, Warsaw). */
  readonly today: string;
  readonly officeId: string;
}

// ---- Entries ---------------------------------------------------------------------------------

export interface FinAccountRef {
  readonly id: string;
  readonly code: string;
  readonly kind: FinAccountKind;
  readonly name: string;
}

export interface FinCategoryRef {
  readonly id: string;
  readonly code: string;
  readonly icon: string | null;
  readonly nameUk: string;
  readonly namePl: string;
  readonly nameEn: string;
}

export interface FinNamedRef {
  readonly id: string;
  readonly name: string | null;
}

export interface FinEntryListItem {
  readonly id: string;
  readonly type: FinEntryType;
  readonly occurredOn: string;
  readonly amount: number;
  readonly currency: FinCurrency;
  readonly rate: number;
  readonly amountPln: number;
  readonly direction: 'in' | 'out' | 'move';
  /** Signed PLN value: expense −, income / contribution +, adjustment by sign, transfer +. */
  readonly signedPln: number;
  /** +1 / −1 for adjustments. */
  readonly adjSign: 1 | -1 | null;
  readonly from: FinAccountRef | null;
  readonly to: FinAccountRef | null;
  readonly category: FinCategoryRef | null;
  readonly person: (FinNamedRef & { readonly kind: FinPersonKind }) | null;
  readonly project: FinNamedRef | null;
  readonly projectLine: FinNamedRef | null;
  /** Salary month `YYYY-MM`. */
  readonly forPeriod: string | null;
  readonly comment: string | null;
  readonly status: FinEntryStatus;
  readonly source: FinEntrySource;
  readonly sourceRef: string | null;
  /** Counterparty text of an imported bank line. */
  readonly counterparty: string | null;
  readonly filesCount: number;
  readonly createdBy: FinNamedRef | null;
  readonly createdAt: string;
  readonly updatedAt: string | null;
  readonly version: number;
  readonly deletedAt: string | null;
  readonly monthClosed: boolean;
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
  /** Matching entries (all pages). */
  readonly count?: number;
}

export interface FinEntriesPage {
  readonly items: readonly FinEntryListItem[];
  readonly totals: FinTotals;
  readonly nextCursor: string | null;
}

export interface FinHistoryItem {
  readonly id: string;
  readonly action: string;
  readonly at: string;
  readonly by: FinNamedRef | null;
  /** Field → [old, new]. */
  readonly changes: Readonly<Record<string, readonly [unknown, unknown]>> | null;
}

export interface FinFile {
  readonly id: string;
  readonly entryId: string | null;
  readonly importId: string | null;
  readonly purpose: FinFilePurpose;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly status: FinFileStatus;
  readonly uploadedBy: FinNamedRef | null;
  readonly createdAt: string;
}

export interface FinEntryPermissions {
  readonly canEdit: boolean;
  readonly canDelete: boolean;
  readonly canVerify: boolean;
  readonly canAttach: boolean;
}

/** `GET /v1/finance/entries/{id}`. */
export interface FinEntryDetail {
  readonly entry: FinEntryListItem;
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
  /** `YYYY-MM`. */
  readonly forPeriod: string | null;
  readonly adjSign: 1 | -1 | null;
  readonly comment: string | null;
  /** Ready receipts to attach on create. */
  readonly fileIds?: readonly string[];
}

export interface FinEntryPatch extends Partial<FinEntryInput> {
  readonly version: number;
  /** Managers: `verified` marks the entry verified. */
  readonly status?: FinEntryStatus;
}

/** Money accounts after a write (bank, cash, credit). */
export interface FinMoneyBalance {
  readonly accountId: string;
  readonly code: string;
  readonly kind: FinAccountKind;
  readonly name: string;
  readonly balancePln: number;
}

/** Create / update / delete answer. */
export interface FinMutation {
  readonly entry: FinEntryListItem;
  readonly balances: readonly FinMoneyBalance[];
}

export interface FinBulkRequest {
  readonly ids: readonly string[];
  readonly action: FinBulkAction;
  /** Category id / project id; omitted for `verify`. */
  readonly value?: string | null;
}

export interface FinBulkResult {
  readonly updated: number;
  readonly skipped: number;
}

// ---- Overview --------------------------------------------------------------------------------

export interface FinBalance extends FinMoneyBalance {
  /** Server caption in English; the UI builds its own from the fields below. */
  readonly subtitle: string;
  readonly lastEntryAt: string | null;
  readonly countedAt?: string | null;
  readonly importedAt?: string | null;
  readonly statementBalance?: number | null;
  readonly statementDate?: string | null;
  readonly mismatchPln?: number | null;
}

export interface FinOwnerTotals {
  readonly from?: string;
  readonly to?: string;
  readonly nick: number;
  readonly banaszek: number;
  readonly nickEur: number;
  readonly banaszekEur: number;
  readonly byPerson: readonly {
    readonly personId: string;
    readonly name: string;
    readonly owner: string;
    readonly pln: number;
    readonly eur: number;
  }[];
}

export interface FinOverview {
  readonly balances: readonly FinBalance[];
  readonly totalAvailablePln: number;
  readonly lastUpdated: { readonly at: string | null; readonly byName: string | null };
  readonly month: {
    readonly month: string;
    readonly inPln: number;
    readonly outPln: number;
    readonly netPln: number;
    readonly topCategories: readonly {
      readonly categoryId: string | null;
      readonly code: string | null;
      readonly name: string | null;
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
  readonly today: string;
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
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly expiresAt: string;
  readonly mimeType: string;
}

export interface FinDownloadUrl {
  readonly url: string;
  readonly expiresAt: string;
}

// ---- Admin -----------------------------------------------------------------------------------

export interface FinCashCountRequest {
  readonly countedPln: number;
  /** Required when the count differs from the computed balance. */
  readonly reason: string | null;
  /** Cash account; the office's cash box when omitted. */
  readonly accountId?: string;
}

export interface FinCashCountResult {
  readonly accountId: string;
  readonly computedPln: number;
  readonly countedPln: number;
  readonly differencePln: number;
  /** The adjustment entry, `null` when there was no difference. */
  readonly entry: FinEntryListItem | null;
  readonly balances: readonly FinMoneyBalance[];
}

export interface FinSettings {
  readonly eurRate: number;
}

/** Month state from `GET /v1/finance/month-closes` and close / reopen answers. */
export interface FinMonthClose {
  /** `YYYY-MM`. */
  readonly month: string;
  readonly isClosed: boolean;
  readonly closedAt: string | null;
  readonly closedBy: FinNamedRef | null;
  readonly reopenedAt: string | null;
  readonly reopenedBy: FinNamedRef | null;
  readonly entries: number;
  readonly toVerify: number;
  readonly needsCategory: number;
  readonly mismatchPln: number | null;
  readonly canClose: boolean;
}

/** `PUT /v1/users/{userId}/finance-access` body. */
export interface FinAccessRequest {
  readonly role: FinMemberRole;
}
