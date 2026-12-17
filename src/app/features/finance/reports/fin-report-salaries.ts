import { Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finMoney } from '@domain/finance/fin-money';
import {
  finNum,
  finSalaryFilter,
  finSalarySum,
  type FinSalaryKindFilter,
} from '@domain/finance/fin-reports-calc';
import { finMonthsBetween, finToday } from '@domain/finance/fin-reports-period';
import { v2PluralCategory } from '@domain/v2/plural';
import { FinReportsService } from '@services/finance/fin-reports.service';
import type {
  FinReportQuery,
  FinSalariesReport,
  FinSalaryPerson,
  FinSalaryStatus,
} from '@services/finance/fin-reports.types';
import { V2Button } from '../../v2/ui/v2-button';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinReportState } from './fin-report-state';

const STATUS_COLOR: Readonly<Record<FinSalaryStatus, string>> = {
  not_paid: 'var(--v2-danger)',
  partly_paid: 'var(--v2-status-thinking)',
  paid: 'var(--v2-status-success)',
  rate_not_set: 'var(--v2-faint)',
};

interface SalaryBlock {
  readonly period: string;
  readonly current: boolean;
  readonly people: readonly FinSalaryPerson[];
}

/**
 * Salaries report (board ReportSalaries): one block per salary month (For period), newest
 * first; the current month shows rate, tax, paid, left to pay and status per person.
 */
@Component({
  selector: 'app-fin-report-salaries',
  imports: [FinIcon, FinReportState, RouterLink, TranslatePipe, V2Button],
  templateUrl: './fin-report-salaries.html',
  styleUrl: './fin-report-salaries.scss',
})
export class FinReportSalaries {
  private readonly reports = inject(FinReportsService);
  private readonly launcher = inject(FinEntryLauncher);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  readonly query = input.required<FinReportQuery>();
  readonly kindFilter = input<FinSalaryKindFilter>('all');

  protected readonly report = resource({
    params: () => ({ query: this.query(), v: this.reports.changes() }),
    loader: ({ params }) => this.reports.report('salaries', params.query),
  });

  protected readonly data = computed<FinSalariesReport | null>(() =>
    this.report.hasValue() ? this.report.value() : null,
  );

  private readonly currentMonth = finToday().slice(0, 7);

  /** Every month of the range up to the current one (empty months too), newest first. */
  protected readonly blocks = computed<SalaryBlock[]>(() => {
    const data = this.data();
    if (!data) return [];
    const byPeriod = new Map(data.periods.map((p) => [p.period, p]));
    const months = finMonthsBetween(data.from, data.to).filter(
      (m) => m <= this.currentMonth || byPeriod.has(m),
    );
    for (const p of data.periods) if (!months.includes(p.period)) months.push(p.period);
    return months
      .sort()
      .reverse()
      .map((period) => ({
        period,
        current: period === this.currentMonth,
        people: finSalaryFilter(byPeriod.get(period)?.people ?? [], this.kindFilter()),
      }));
  });

  protected sum(people: readonly FinSalaryPerson[]) {
    return finSalarySum(people);
  }

  protected kindLabel(kind: string | null): string {
    const key = kind === 'employee' || kind === 'contractor' ? kind : 'other';
    return this.text.t(`fin.reports.salaries.kind.${key}` as MessageKey);
  }

  protected statusLabel(status: FinSalaryStatus): string {
    return this.text.t(`fin.reports.salaries.status.${status}` as MessageKey);
  }

  protected statusColor(status: FinSalaryStatus): string {
    return STATUS_COLOR[status];
  }

  protected peopleText(n: number): string {
    const category = v2PluralCategory(this.text.locale(), n);
    return this.text.t(`fin.reports.salaries.people.${category}` as MessageKey, { n });
  }

  protected money(value: number): string {
    return finMoney(value);
  }

  protected num(value: number): string {
    return finNum(value);
  }

  /** Entries of the person (null person: all expenses). */
  protected entriesLink(person: FinSalaryPerson): Record<string, string> {
    // TODO(finance): the entries list has no "For period" filter yet; the link shows all of the
    // person's expenses.
    return { type: 'expense', ...(person.personId ? { personId: person.personId } : {}) };
  }

  protected pay(): void {
    void this.launcher.openAdd({ type: 'expense' });
  }
}
