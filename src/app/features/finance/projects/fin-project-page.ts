import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { KolssApiError } from '@core/api/generated/kolss-api.client';
import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FIN_MINUS, finDigits, finEur, finMoney, finRate } from '@domain/finance/fin-money';
import {
  FIN_PROJECT_VISIBLE_STATUSES,
  finLinePlannedPln,
  finLinesTotals,
  finLineUsedPct,
  finReceivedPct,
} from '@domain/finance/fin-projects-rules';
import { v2PluralCategory } from '@domain/v2/plural';
import type { FinProjectDetail, FinProjectLine } from '@services/finance/fin-projects.types';
import type { FinProjectStatus } from '@services/finance/finance.types';
import { FinProjectsService } from '@services/finance/fin-projects.service';
import { V2DialogService } from '../../v2/ui/dialog/v2-dialog.service';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { FinProjectEntries } from './fin-project-entries';
import { FinProjectDialog, type FinProjectDialogData } from './fin-project-dialog';
import { FinProjectLineDialog, type FinProjectLineDialogData } from './fin-project-line-dialog';
import { FinProjectStatusPill } from './fin-project-status';
import { FinProjectSuggestions } from './fin-project-suggestions';

type FinProjectTab = 'lines' | 'entries';

// One project (FIN-project board): breadcrumb, title + status, actions (Edit project, Add line —
// managers; Client payment / Add expense here — everyone), meta line, five KPI tiles, tabs
// Budget lines (planned vs actual per line, over-budget tag) and Entries (rows open the drawer).
@Component({
  selector: 'app-fin-project-page',
  imports: [
    FinProjectSuggestions,
    TranslatePipe,
    RouterLink,
    V2Button,
    V2StatePanel,
    FinIcon,
    FinProjectStatusPill,
    FinProjectEntries,
  ],
  templateUrl: './fin-project-page.html',
  styleUrl: './fin-project-page.scss',
})
export class FinProjectPage {
  private readonly service = inject(FinProjectsService);
  private readonly router = inject(Router);
  private readonly dialogs = inject(V2DialogService);
  private readonly launcher = inject(FinEntryLauncher);
  private readonly toast = inject(FinToastService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  /** Route param `projects/:projectId`. */
  readonly projectId = input.required<string>();

  protected readonly tab = signal<FinProjectTab>('lines');
  protected readonly confirmLineId = signal<string | null>(null);
  protected readonly deleting = signal(false);
  protected readonly statuses = FIN_PROJECT_VISIBLE_STATUSES;
  protected readonly savingStatus = signal(false);
  /** Inline "Delete project?" bar under the header. */
  protected readonly confirmDelete = signal(false);
  protected readonly deletingProject = signal(false);

  protected readonly detail = resource({
    params: () => ({ id: this.projectId(), v: this.service.changes() }),
    loader: ({ params }) => this.service.get(params.id),
  });

  /** Last loaded detail of this project, kept while a refetch after a save runs. */
  protected readonly data = linkedSignal<
    FinProjectDetail | undefined,
    FinProjectDetail | undefined
  >({
    source: () => (this.detail.hasValue() ? this.detail.value() : undefined),
    computation: (value, previous) =>
      value ?? (previous?.value?.project.id === this.projectId() ? previous.value : undefined),
  });

  protected readonly notFound = computed(() => {
    const error = this.detail.error();
    return error instanceof KolssApiError && (error.status === 404 || error.status === 400);
  });
  protected readonly failed = computed(
    () => !this.data() && this.detail.status() === 'error' && !this.notFound(),
  );

  protected readonly project = computed(() => this.data()?.project);
  protected readonly lines = computed(() => this.data()?.lines ?? []);
  protected readonly entries = computed(() => this.data()?.entries ?? []);
  protected readonly unassigned = computed(() => this.data()?.unassignedSpentPln ?? 0);
  protected readonly linesTotals = computed(() => finLinesTotals(this.lines(), this.unassigned()));

  protected readonly receivedPct = computed(() => {
    const p = this.project();
    return p ? finReceivedPct(p) : null;
  });
  protected readonly spentEntries = computed(() => {
    const n = this.entries().filter((e) => e.type === 'expense' && !e.deletedAt).length;
    const category = v2PluralCategory(this.text.locale(), n);
    return this.text.t(`fin.projects.kpi.spentEntries.${category}` as MessageKey, { n });
  });
  protected readonly marginPct = computed(() => {
    const pct = this.project()?.marginPct;
    return pct == null ? '—' : `${pct < 0 ? FIN_MINUS : ''}${finDigits(pct, 1)} %`;
  });
  protected readonly contractSub = computed(() => {
    const p = this.project();
    if (!p) return '';
    return p.currency === 'EUR'
      ? this.text.eurLine(p.contractValue, p.contractValuePln, this.session.eurRate())
      : p.currency;
  });
  protected readonly meta = computed(() => {
    const p = this.project();
    if (!p) return '';
    const parts = [
      p.crmCode
        ? this.text.t('fin.projects.meta.crm', { code: p.crmCode })
        : this.text.t('fin.projects.meta.crmNone'),
    ];
    if (p.startedOn) {
      parts.push(this.text.t('fin.projects.meta.started', { date: this.text.date(p.startedOn) }));
    }
    if (p.note) parts.push(this.text.t('fin.projects.meta.notes', { note: p.note }));
    return parts.join(' · ');
  });

  protected money(value: number): string {
    return finMoney(value);
  }

  /** Table figure without the currency (`24 000,00`, `−250,00`). */
  protected num(value: number): string {
    return (value < 0 ? FIN_MINUS : '') + finDigits(value);
  }

  protected plannedPln(line: FinProjectLine): number {
    return finLinePlannedPln(line);
  }

  /** `€1 000 × 4,44` under an EUR line's planned PLN. */
  protected eurNote(line: FinProjectLine): string {
    return `${finEur(line.planned)} × ${finRate(line.rate ?? 0)}`;
  }

  protected used(line: FinProjectLine): number {
    return finLineUsedPct(line);
  }

  protected reload(): void {
    this.detail.reload();
  }

  protected async editProject(): Promise<void> {
    const project = this.project();
    if (!project) return;
    const ref = this.dialogs.open<FinProjectDetail, FinProjectDialogData>(FinProjectDialog, {
      project,
    });
    await firstValueFrom(ref.closed);
  }

  protected async openLine(line: FinProjectLine | null): Promise<void> {
    const ref = this.dialogs.open<FinProjectDetail, FinProjectLineDialogData>(
      FinProjectLineDialog,
      { projectId: this.projectId(), line },
    );
    await firstValueFrom(ref.closed);
  }

  protected async deleteLine(line: FinProjectLine): Promise<void> {
    if (this.deleting()) return;
    this.deleting.set(true);
    try {
      await this.service.deleteLine(this.projectId(), line.id);
      this.confirmLineId.set(null);
      this.toast.show(this.text.t('fin.projects.line.deleted'));
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.deleting.set(false);
    }
  }

  protected statusKey(status: FinProjectStatus): MessageKey {
    return `fin.projects.status.${status}`;
  }

  protected async setStatus(status: FinProjectStatus): Promise<void> {
    if (this.project()?.status === status || this.savingStatus()) return;
    this.savingStatus.set(true);
    try {
      await this.service.update(this.projectId(), { status });
      this.toast.show(
        this.text.t('fin.projects.statusSaved', { status: this.text.t(this.statusKey(status)) }),
      );
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.savingStatus.set(false);
    }
  }

  /**
   * Delete = status `archived` (owner decision 2026-12-18): the project leaves the list and the
   * entry pickers; its entries, lines and CRM links stay untouched.
   */
  protected async deleteProject(): Promise<void> {
    if (this.deletingProject()) return;
    this.deletingProject.set(true);
    try {
      await this.service.update(this.projectId(), { status: 'archived' });
      this.toast.show(this.text.t('fin.projects.deleted'));
      void this.router.navigate(['/finance/projects']);
    } catch (error) {
      this.toast.show(this.text.error(error));
      this.deletingProject.set(false);
    }
  }

  protected addEntry(type: 'expense' | 'income'): void {
    const p = this.project();
    void this.launcher.openAdd({
      type,
      projectId: this.projectId(),
      projectLabel: p ? (p.crmCode ? `${p.crmCode} · ` : '') + p.name : null,
    });
  }
}
