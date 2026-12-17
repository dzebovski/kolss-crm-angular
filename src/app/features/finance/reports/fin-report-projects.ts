import { Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finNum,
  finPercent,
  finProjectMargin,
  finProjectsSum,
} from '@domain/finance/fin-reports-calc';
import { FinReportsService } from '@services/finance/fin-reports.service';
import type {
  FinProjectReportItem,
  FinProjectsReport,
  FinReportQuery,
} from '@services/finance/fin-reports.types';
import { FinText } from '../fin-text';
import { FinReportState } from './fin-report-state';

/**
 * Projects P&L (board ReportProjects): value, planned, received, spent and margin (value −
 * spent so far) per project. The board's per-line columns (Production, Transport, …) need line
 * totals the report doesn't return.
 * TODO(finance): per-line columns once the API gives line totals in the report.
 */
@Component({
  selector: 'app-fin-report-projects',
  imports: [FinReportState, RouterLink, TranslatePipe],
  templateUrl: './fin-report-projects.html',
  styles: `
    @use 'fin-report' as rep;

    @include rep.common;

    .code {
      display: block;
      color: var(--v2-muted);
      font-size: 12px;
      font-weight: 400;
    }

    .project-link {
      color: var(--v2-ink);
      font-weight: 500;
    }

    td {
      font-size: 13px;
    }
  `,
})
export class FinReportProjects {
  private readonly reports = inject(FinReportsService);
  protected readonly text = inject(FinText);

  readonly query = input.required<FinReportQuery>();

  protected readonly report = resource({
    params: () => ({ query: this.query(), v: this.reports.changes() }),
    loader: ({ params }) => this.reports.report('projects', params.query),
  });

  protected readonly data = computed<FinProjectsReport | null>(() =>
    this.report.hasValue() ? this.report.value() : null,
  );

  protected readonly totals = computed(() => {
    const sum = finProjectsSum(this.data()?.items ?? []);
    return { ...sum, ...finProjectMargin(sum.value, sum.spent) };
  });

  protected margin(item: FinProjectReportItem) {
    return finProjectMargin(item.contractValuePln, item.spentPln);
  }

  protected statusLabel(status: string): string {
    const key = ['active', 'done', 'archived'].includes(status) ? status : 'active';
    return this.text.t(`fin.reports.projects.status.${key}` as MessageKey);
  }

  protected link(item: FinProjectReportItem, type: 'income' | 'expense'): Record<string, string> {
    const data = this.data();
    return {
      projectId: item.id,
      type,
      ...(data?.from && data.to ? { from: data.from, to: data.to } : {}),
    };
  }

  protected num(value: number): string {
    return finNum(value);
  }

  protected pct(value: number | null): string {
    return finPercent(value);
  }
}
