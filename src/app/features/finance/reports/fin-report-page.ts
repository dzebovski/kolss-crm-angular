import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { FinSalaryKindFilter } from '@domain/finance/fin-reports-calc';
import {
  finCustomRange,
  finIsLastPeriod,
  finPresetRange,
  finShiftPeriod,
  finToday,
  type FinReportPreset,
  type FinStepPreset,
} from '@domain/finance/fin-reports-period';
import { FinReportsService } from '@services/finance/fin-reports.service';
import {
  FIN_REPORT_KINDS,
  type FinReportKind,
  type FinReportQuery,
} from '@services/finance/fin-reports.types';
import { V2Button } from '../../v2/ui/v2-button';
import { V2SegmentedControl, type V2SegmentOption } from '../../v2/ui/v2-segmented-control';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { FinReportCashflow } from './fin-report-cashflow';
import { FinReportOwners, type FinCurrencyMode } from './fin-report-owners';
import { FinReportProjects } from './fin-report-projects';
import { FinReportSalaries } from './fin-report-salaries';
import { FinReportSpending } from './fin-report-spending';

const DEFAULT_PRESET: Readonly<Record<FinReportKind, FinReportPreset>> = {
  owners: 'year',
  spending: 'year',
  salaries: 'year',
  projects: 'all',
  cashflow: 'month',
};

const STEP_PRESETS: readonly FinReportPreset[] = ['month', 'quarter', 'year'];

/**
 * Reports (boards ReportOwners / ReportSpending / ReportSalaries / ReportProjects /
 * ReportCashflow): title, period toolbar (Month / Quarter / Year / Custom, Projects also All
 * time; Salaries steps by year), exports, and the view of the route's `kind`.
 */
@Component({
  selector: 'app-fin-report-page',
  imports: [
    FinIcon,
    FinReportCashflow,
    FinReportOwners,
    FinReportProjects,
    FinReportSalaries,
    FinReportSpending,
    TranslatePipe,
    V2Button,
    V2SegmentedControl,
  ],
  templateUrl: './fin-report-page.html',
  styleUrl: './fin-report-page.scss',
})
export class FinReportPage {
  private readonly reports = inject(FinReportsService);
  private readonly toast = inject(FinToastService);
  private readonly launcher = inject(FinEntryLauncher);
  private readonly document = inject(DOCUMENT);
  protected readonly text = inject(FinText);

  /** Route param `:kind`. */
  readonly kind = input('');

  protected readonly today = finToday();
  protected readonly reportKind = computed<FinReportKind>(() => {
    const kind = this.kind() as FinReportKind;
    return FIN_REPORT_KINDS.includes(kind) ? kind : 'owners';
  });

  protected readonly preset = linkedSignal<FinReportPreset>(
    () => DEFAULT_PRESET[this.reportKind()],
  );
  protected readonly anchor = signal(this.today);
  protected readonly customFrom = signal('');
  protected readonly customTo = signal('');
  protected readonly currency = signal<FinCurrencyMode>('both');
  protected readonly salaryKind = signal<FinSalaryKindFilter>('all');
  protected readonly exporting = signal(false);

  protected readonly titleKey = computed(
    () => `fin.reports.title.${this.reportKind()}` as MessageKey,
  );

  protected readonly presetOptions = computed<V2SegmentOption<FinReportPreset>[]>(() => {
    const values: FinReportPreset[] =
      this.reportKind() === 'projects'
        ? ['all', 'month', 'quarter', 'year', 'custom']
        : ['month', 'quarter', 'year', 'custom'];
    return values.map((value) => ({
      value,
      label: this.text.t(`fin.reports.preset.${value}` as MessageKey),
    }));
  });

  protected readonly currencyOptions = computed<V2SegmentOption<FinCurrencyMode>[]>(() =>
    (['both', 'pln', 'eur'] as const).map((value) => ({
      value,
      label: this.text.t(`fin.reports.currency.${value}`),
    })),
  );

  protected readonly salaryKindOptions = computed<V2SegmentOption<FinSalaryKindFilter>[]>(() =>
    (['all', 'employee', 'contractor'] as const).map((value) => ({
      value,
      label: this.text.t(`fin.reports.salaries.kind.${value}`),
    })),
  );

  /** Step preset in use (Salaries always steps by year). */
  protected readonly step = computed<FinStepPreset | null>(() => {
    if (this.reportKind() === 'salaries') return 'year';
    const preset = this.preset();
    return STEP_PRESETS.includes(preset) ? (preset as FinStepPreset) : null;
  });

  /** `null` while a custom range is incomplete or reversed. */
  protected readonly query = computed<FinReportQuery | null>(() => {
    const step = this.step();
    if (step) return finPresetRange(step, this.anchor(), this.today);
    if (this.preset() === 'all') return {};
    return finCustomRange(this.customFrom(), this.customTo());
  });

  protected readonly rangeLabel = computed(() => {
    const step = this.step();
    const query = this.query();
    if (!step || !query?.from || !query.to) return '';
    if (step === 'month') return this.text.month(query.from);
    if (step === 'year') return query.from.slice(0, 4);
    return `${this.text.monthShort(query.from)} – ${this.text.monthShort(query.to)}`;
  });

  protected readonly isLast = computed(() => {
    const step = this.step();
    return !step || finIsLastPeriod(step, this.anchor(), this.today);
  });

  protected setPreset(preset: FinReportPreset): void {
    if (preset === 'custom') {
      const current = this.query();
      this.customFrom.set(current?.from ?? `${this.today.slice(0, 4)}-01-01`);
      this.customTo.set(current?.to ?? this.today);
    }
    this.preset.set(preset);
  }

  protected shift(step: -1 | 1): void {
    const preset = this.step();
    if (!preset || (step === 1 && this.isLast())) return;
    this.anchor.set(finShiftPeriod(preset, this.anchor(), step));
  }

  protected inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected pay(): void {
    void this.launcher.openAdd({ type: 'expense' });
  }

  protected async exportCsv(): Promise<void> {
    const query = this.query();
    if (!query || this.exporting()) return;
    this.exporting.set(true);
    const kind = this.reportKind();
    try {
      const blob = await this.reports.exportCsv(kind, query);
      const view = this.document.defaultView;
      if (!view) return;
      const url = view.URL.createObjectURL(blob);
      const link = this.document.createElement('a');
      link.href = url;
      link.download =
        query.from && query.to
          ? `finance-${kind}-${query.from}-${query.to}.csv`
          : `finance-${kind}-all-time.csv`;
      link.click();
      view.URL.revokeObjectURL(url);
    } catch {
      this.toast.show(this.text.t('fin.reports.exportError'));
    } finally {
      this.exporting.set(false);
    }
  }
}
