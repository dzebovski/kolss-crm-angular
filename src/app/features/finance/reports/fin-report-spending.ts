import { Component, computed, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { roundMoney } from '@domain/finance/fin-money';
import { finNum, finPercent, finShare } from '@domain/finance/fin-reports-calc';
import { finMonthRange } from '@domain/finance/fin-reports-period';
import { FinReportsService } from '@services/finance/fin-reports.service';
import type {
  FinReportQuery,
  FinSpendingCategory,
  FinSpendingReport,
} from '@services/finance/fin-reports.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { finCategoryIcon, FinIcon } from '../ui/fin-icon';
import { FinSourceChip } from '../ui/fin-source-chip';
import { FinReportState } from './fin-report-state';

/** Spending report (board ReportSpending): category × month, then totals by source. */
@Component({
  selector: 'app-fin-report-spending',
  imports: [FinIcon, FinReportState, FinSourceChip, RouterLink, TranslatePipe],
  templateUrl: './fin-report-spending.html',
  styles: `
    @use 'fin-report' as rep;

    @include rep.common;
  `,
})
export class FinReportSpending {
  private readonly reports = inject(FinReportsService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  readonly query = input.required<FinReportQuery>();

  protected readonly report = resource({
    params: () => ({ query: this.query(), v: this.reports.changes() }),
    loader: ({ params }) => this.reports.report('spending', params.query),
  });

  protected readonly data = computed<FinSpendingReport | null>(() =>
    this.report.hasValue() ? this.report.value() : null,
  );

  protected readonly monthTotals = computed(() => {
    const totals = new Map<string, number>();
    for (const cat of this.data()?.categories ?? []) {
      for (const [month, value] of Object.entries(cat.months)) {
        totals.set(month, roundMoney((totals.get(month) ?? 0) + value));
      }
    }
    return totals;
  });

  protected icon(cat: FinSpendingCategory) {
    if (!cat.categoryId) return 'alert' as const;
    return finCategoryIcon(cat.code, this.session.categoryById().get(cat.categoryId)?.icon);
  }

  protected name(cat: FinSpendingCategory): string {
    if (!cat.categoryId) return this.text.t('fin.flow.needsCategory');
    const locale = this.text.locale();
    const name = locale === 'uk' ? cat.nameUk : locale === 'pl' ? cat.namePl : cat.nameEn;
    return name || cat.nameEn || cat.code || '';
  }

  protected link(
    d: FinSpendingReport,
    month: string,
    cat: FinSpendingCategory,
  ): Record<string, string> {
    const range = finMonthRange(month);
    const base = {
      from: range.from < d.from ? d.from : range.from,
      to: range.to > d.to ? d.to : range.to,
      type: 'expense',
    };
    return cat.categoryId
      ? { ...base, categoryId: cat.categoryId }
      : { ...base, status: 'needs_category' };
  }

  protected num(value: number): string {
    return finNum(value);
  }

  protected share(value: number, total: number): string {
    return finPercent(finShare(value, total) ?? 0);
  }
}
