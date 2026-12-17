// Finance reports (F7): `GET /v1/finance/reports/{kind}?from&to[&format=csv]`. Shapes follow
// `kolss-platform-api/internal/crmapi/fin_reports.go` exactly. All money is PLN (numbers, 2 dp);
// months are `YYYY-MM`, days `YYYY-MM-DD`.

export type FinReportKind = 'owners' | 'spending' | 'salaries' | 'projects' | 'cashflow';

export const FIN_REPORT_KINDS: readonly FinReportKind[] = [
  'owners',
  'spending',
  'salaries',
  'projects',
  'cashflow',
];

/** `from`/`to` omitted = API default (1 Jan → today; projects: all time). */
export interface FinReportQuery {
  readonly from?: string | null;
  readonly to?: string | null;
}

export interface FinPlnEur {
  readonly pln: number;
  readonly eur: number;
}

export type FinOwnerKey = 'nick' | 'banaszek';

export interface FinOwnerPersonTotal {
  readonly personId: string | null;
  readonly name: string | null;
  readonly owner: FinOwnerKey;
  readonly pln: number;
  readonly eur: number;
}

export interface FinOwnerMonthTotal {
  readonly month: string;
  readonly nick: number;
  readonly banaszek: number;
  readonly nickEur: number;
  readonly banaszekEur: number;
}

export interface FinOwnersReport {
  readonly from: string;
  readonly to: string;
  readonly nick: FinPlnEur;
  readonly banaszek: FinPlnEur;
  readonly byPerson: readonly FinOwnerPersonTotal[];
  /** `nick_contribution`, `nick_expense`, `banaszek_contribution`, `banaszek_expense` (PLN). */
  readonly byKind: Readonly<Record<string, number>> | null;
  /** Only months with money; the client fills the gaps. */
  readonly months: readonly FinOwnerMonthTotal[];
  /** Absolute difference. */
  readonly difference: FinPlnEur;
  readonly leader: FinOwnerKey | null;
  readonly eurRate: number;
}

export interface FinSpendingCategory {
  /** `null` = expenses without a category ("Needs category"). */
  readonly categoryId: string | null;
  readonly code: string | null;
  readonly nameUk: string | null;
  readonly namePl: string | null;
  readonly nameEn: string | null;
  readonly totalPln: number;
  /** `YYYY-MM` → PLN; missing month = 0. */
  readonly months: Readonly<Record<string, number>>;
}

export interface FinSpendingSource {
  readonly accountId: string;
  readonly code: string | null;
  readonly name: string;
  readonly totalPln: number;
}

export interface FinSpendingReport {
  readonly from: string;
  readonly to: string;
  readonly months: readonly string[];
  readonly categories: readonly FinSpendingCategory[];
  readonly bySource: readonly FinSpendingSource[];
  readonly totalPln: number;
}

export type FinSalaryStatus = 'not_paid' | 'partly_paid' | 'paid' | 'rate_not_set';

export interface FinSalaryPerson {
  readonly personId: string | null;
  readonly name: string | null;
  /** `employee` | `contractor` | other people kinds. */
  readonly kind: string | null;
  readonly paysAs: string | null;
  readonly monthlyRatePln: number | null;
  readonly taxPln: number | null;
  readonly paidPln: number;
  /** Rate − paid; `null` when the rate is not set. */
  readonly leftPln: number | null;
  readonly status: FinSalaryStatus;
}

export interface FinSalaryPeriod {
  /** Salary month (For period) `YYYY-MM`. */
  readonly period: string;
  readonly paidPln: number;
  readonly people: readonly FinSalaryPerson[];
}

export interface FinSalariesReport {
  readonly from: string;
  readonly to: string;
  /** Newest first. */
  readonly periods: readonly FinSalaryPeriod[];
}

export interface FinProjectReportItem {
  readonly id: string;
  readonly name: string;
  readonly crmCode: string | null;
  readonly status: string;
  readonly contractValue: number;
  readonly currency: string;
  readonly contractValuePln: number;
  readonly plannedPln: number;
  readonly receivedPln: number;
  readonly spentPln: number;
  readonly expectedMarginPln: number;
  readonly marginPct: number | null;
  readonly currentMarginPln: number;
  readonly overBudget: boolean;
  readonly lastEntryOn: string | null;
  readonly entriesCount: number;
}

export interface FinProjectsReportTotals {
  readonly contractValuePln?: number;
  readonly plannedPln?: number;
  readonly receivedPln?: number;
  readonly spentPln?: number;
  readonly expectedMarginPln?: number;
  readonly currentMarginPln?: number;
}

export interface FinProjectsReport {
  readonly items: readonly FinProjectReportItem[];
  readonly totals: FinProjectsReportTotals;
  readonly allTime: boolean;
  readonly from?: string;
  readonly to?: string;
}

export interface FinCashflowMonth {
  readonly month: string;
  readonly openingPln: number;
  readonly inPln: number;
  /** Positive. */
  readonly outPln: number;
  readonly closingPln: number;
}

export interface FinCashflowAccount {
  readonly accountId: string;
  readonly code: string | null;
  readonly kind: string;
  readonly name: string;
  readonly months: readonly FinCashflowMonth[];
}

export interface FinCashflowReport {
  readonly from: string;
  readonly to: string;
  readonly accounts: readonly FinCashflowAccount[];
}

export interface FinReportByKind {
  readonly owners: FinOwnersReport;
  readonly spending: FinSpendingReport;
  readonly salaries: FinSalariesReport;
  readonly projects: FinProjectsReport;
  readonly cashflow: FinCashflowReport;
}
