import { Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finCashflowGroups, finNum } from '@domain/finance/fin-reports-calc';
import { finMonthRange } from '@domain/finance/fin-reports-period';
import { FinReportsService } from '@services/finance/fin-reports.service';
import type { FinCashflowReport, FinReportQuery } from '@services/finance/fin-reports.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinSourceChip } from '../ui/fin-source-chip';
import { FinReportState } from './fin-report-state';

/**
 * Cash flow (board ReportCashflow): opening / in / out / closing per money place and month,
 * newest month first, with an "All money" row per month. In / Out include transfers.
 */
@Component({
  selector: 'app-fin-report-cashflow',
  imports: [FinReportState, FinSourceChip, RouterLink, TranslatePipe],
  templateUrl: './fin-report-cashflow.html',
  styles: `
    @use 'fin-report' as rep;

    @include rep.common;

    .all td {
      border-top: 1px solid var(--v2-line);
      background: #fafaf8;
      font-weight: 600;
    }

    tbody + tbody tr:first-child th,
    tbody + tbody tr:first-child td {
      border-top: 8px solid var(--v2-surface);
    }

    td {
      font-size: 13px;
    }
  `,
})
export class FinReportCashflow {
  private readonly reports = inject(FinReportsService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  readonly query = input.required<FinReportQuery>();

  protected readonly report = resource({
    params: () => ({ query: this.query(), v: this.reports.changes() }),
    loader: ({ params }) => this.reports.report('cashflow', params.query),
  });

  protected readonly data = computed<FinCashflowReport | null>(() =>
    this.report.hasValue() ? this.report.value() : null,
  );

  protected readonly groups = computed(() => finCashflowGroups(this.data()?.accounts ?? []));

  protected link(accountId: string, month: string): Record<string, string> {
    const data = this.data();
    const range = finMonthRange(month);
    return {
      accountId,
      from: data && range.from < data.from ? data.from : range.from,
      to: data && range.to > data.to ? data.to : range.to,
    };
  }

  protected num(value: number): string {
    return finNum(value);
  }

  protected signed(value: number): string {
    return finNum(value, 'always');
  }
}
