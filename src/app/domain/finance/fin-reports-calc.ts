// Pure calculations of the Finance report screens (F7): owners month rows and difference bar,
// shares, project margins, cash-flow groups, salary filters and sums. Locale-free.

import { finMoney, roundMoney, type FinSignMode } from './fin-money';
import { finMonthsBetween } from './fin-reports-period';
import type {
  FinCashflowAccount,
  FinOwnerKey,
  FinOwnerMonthTotal,
  FinProjectReportItem,
  FinSalaryPerson,
} from '@services/finance/fin-reports.types';

// ---- owners ----------------------------------------------------------------------------------

export interface FinOwnerRow extends FinOwnerMonthTotal {
  /** Banaszek − Nick this month (+ = Banaszek ahead). */
  readonly diff: number;
  /** Cumulative Banaszek − Nick from the start of the range up to this month. */
  readonly running: number;
}

/** One row per month of the range (gaps filled with zeros), newest first. */
export function finOwnerRows(
  months: readonly FinOwnerMonthTotal[],
  from: string,
  to: string,
): FinOwnerRow[] {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const keys = finMonthsBetween(from, to);
  for (const m of months) if (!keys.includes(m.month)) keys.push(m.month);
  keys.sort();
  let running = 0;
  const rows = keys.map((month) => {
    const m = byMonth.get(month) ?? { month, nick: 0, banaszek: 0, nickEur: 0, banaszekEur: 0 };
    const diff = roundMoney(m.banaszek - m.nick);
    running = roundMoney(running + diff);
    return { ...m, diff, running };
  });
  return rows.reverse();
}

/** Who is ahead by a signed Banaszek − Nick difference; `null` = equal. */
export function finLeaderOf(diff: number): FinOwnerKey | null {
  const value = roundMoney(diff);
  if (value > 0) return 'banaszek';
  if (value < 0) return 'nick';
  return null;
}

/** Bar fill in % of the full width: difference / larger total × half width (0…50). */
export function finOwnerBarPercent(nick: number, banaszek: number): number {
  const larger = Math.max(Math.abs(nick), Math.abs(banaszek));
  if (larger === 0) return 0;
  return Math.min(50, (Math.abs(banaszek - nick) / larger) * 50);
}

// ---- shares, percents ------------------------------------------------------------------------

/** Table figure without the currency: `9 400,00`, `−15 445,40`; `always` adds `+`. */
export function finNum(value: number, sign: FinSignMode = 'auto'): string {
  return finMoney(value, sign, '').trimEnd();
}

/** Share in % (1 dp); `null` when the total is 0. */
export function finShare(value: number, total: number): number | null {
  if (!total) return null;
  return Math.round((value / total) * 1000) / 10;
}

/** `52,5 %`, `100 %`, `0 %`; `—` for `null`. */
export function finPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const abs = Math.round(Math.abs(value) * 10) / 10;
  const text = (abs % 1 === 0 ? String(abs) : abs.toFixed(1)).replace('.', ',');
  return `${value < 0 && abs > 0 ? '−' : ''}${text} %`;
}

// ---- projects --------------------------------------------------------------------------------

export interface FinProjectMargin {
  /** Value − spent so far (board ReportProjects). */
  readonly margin: number;
  readonly pct: number | null;
}

export function finProjectMargin(value: number, spent: number): FinProjectMargin {
  const margin = roundMoney(value - spent);
  return { margin, pct: value > 0 ? Math.round((margin / value) * 1000) / 10 : null };
}

export interface FinProjectsSum {
  readonly value: number;
  readonly planned: number;
  readonly received: number;
  readonly spent: number;
}

export function finProjectsSum(items: readonly FinProjectReportItem[]): FinProjectsSum {
  let value = 0;
  let planned = 0;
  let received = 0;
  let spent = 0;
  for (const p of items) {
    value += p.contractValuePln;
    planned += p.plannedPln;
    received += p.receivedPln;
    spent += p.spentPln;
  }
  return {
    value: roundMoney(value),
    planned: roundMoney(planned),
    received: roundMoney(received),
    spent: roundMoney(spent),
  };
}

// ---- cash flow -------------------------------------------------------------------------------

export interface FinCashflowRow {
  readonly account: Pick<FinCashflowAccount, 'accountId' | 'code' | 'kind' | 'name'>;
  readonly openingPln: number;
  readonly inPln: number;
  readonly outPln: number;
  readonly closingPln: number;
}

export interface FinCashflowGroup {
  readonly month: string;
  readonly rows: readonly FinCashflowRow[];
  readonly total: Omit<FinCashflowRow, 'account'>;
}

/** One block per month, newest first; rows keep the API account order; plus "All money". */
export function finCashflowGroups(accounts: readonly FinCashflowAccount[]): FinCashflowGroup[] {
  const months = new Map<string, FinCashflowRow[]>();
  for (const a of accounts) {
    const account = { accountId: a.accountId, code: a.code, kind: a.kind, name: a.name };
    for (const m of a.months) {
      const rows = months.get(m.month) ?? [];
      rows.push({ account, ...pickFlow(m) });
      months.set(m.month, rows);
    }
  }
  return [...months.keys()]
    .sort()
    .reverse()
    .map((month) => {
      const rows = months.get(month) ?? [];
      const sum = (pick: (r: FinCashflowRow) => number) =>
        roundMoney(rows.reduce((acc, r) => acc + pick(r), 0));
      return {
        month,
        rows,
        total: {
          openingPln: sum((r) => r.openingPln),
          inPln: sum((r) => r.inPln),
          outPln: sum((r) => r.outPln),
          closingPln: sum((r) => r.closingPln),
        },
      };
    });
}

function pickFlow(m: Omit<FinCashflowRow, 'account'>): Omit<FinCashflowRow, 'account'> {
  return { openingPln: m.openingPln, inPln: m.inPln, outPln: m.outPln, closingPln: m.closingPln };
}

// ---- salaries --------------------------------------------------------------------------------

export type FinSalaryKindFilter = 'all' | 'employee' | 'contractor';

export function finSalaryFilter(
  people: readonly FinSalaryPerson[],
  kind: FinSalaryKindFilter,
): FinSalaryPerson[] {
  return kind === 'all' ? [...people] : people.filter((p) => p.kind === kind);
}

export interface FinSalarySum {
  readonly rate: number;
  readonly tax: number;
  readonly paid: number;
  /** Sum of the positive "left to pay" of people with a rate. */
  readonly left: number;
  readonly paidCount: number;
  /** People with a rate (the "of N paid" base). */
  readonly withRate: number;
}

export function finSalarySum(people: readonly FinSalaryPerson[]): FinSalarySum {
  let rate = 0;
  let tax = 0;
  let paid = 0;
  let left = 0;
  let paidCount = 0;
  let withRate = 0;
  for (const p of people) {
    paid += p.paidPln;
    tax += p.taxPln ?? 0;
    if (p.monthlyRatePln !== null) {
      withRate += 1;
      rate += p.monthlyRatePln;
      left += Math.max(0, p.leftPln ?? 0);
    }
    if (p.status === 'paid') paidCount += 1;
  }
  return {
    rate: roundMoney(rate),
    tax: roundMoney(tax),
    paid: roundMoney(paid),
    left: roundMoney(left),
    paidCount,
    withRate,
  };
}
