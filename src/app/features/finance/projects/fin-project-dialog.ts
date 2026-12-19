import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finDigits, finMaskAmount, finMoney, finRate } from '@domain/finance/fin-money';
import {
  finApplyCrmLead,
  type FinCrmFilled,
  FIN_PROJECT_CRM_CODE_MAX,
  FIN_PROJECT_NAME_MAX,
  FIN_PROJECT_NOTE_MAX,
  FIN_PROJECT_VISIBLE_STATUSES,
  finDraftContractPln,
  finDraftErrorCount,
  finDraftPlanned,
  finProjectDraftFrom,
  finProjectDraftToInput,
  finProjectDraftToPatch,
  finValidateProjectDraft,
  type FinDraftError,
  type FinProjectDraft,
  type FinProjectLineDraft,
} from '@domain/finance/fin-projects-rules';
import type { FinCurrency, FinProjectStatus } from '@services/finance/finance.types';
import type {
  FinCrmLead,
  FinProject,
  FinProjectDetail,
} from '@services/finance/fin-projects.types';
import { FinProjectsService } from '@services/finance/fin-projects.service';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { V2FormField } from '../../v2/ui/dialog/v2-form-field';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';

export interface FinProjectDialogData {
  /** null = New project (with budget lines); a project = Edit project (no lines). */
  readonly project: FinProject | null;
}

const CURRENCIES: readonly FinCurrency[] = ['PLN', 'EUR'];
const DEFAULT_LINES = ['production', 'transport', 'installation', 'other'] as const;

let nextKey = 0;
const lineKey = (): string => `l${nextKey++}`;

// New project / Edit project popup (FIN-project-new board, 640): name, CRM code, start date,
// contract value + currency, budget lines (name + planned, create only), notes. Footer shows the
// planned total and the expected margin. Closes with the saved project detail.
@Component({
  selector: 'app-fin-project-dialog',
  imports: [TranslatePipe, V2DialogShell, V2FormField, FinIcon],
  templateUrl: './fin-project-dialog.html',
  styleUrl: './fin-project-dialog.scss',
})
export class FinProjectDialog {
  private readonly ref = inject<DialogRef<FinProjectDetail>>(DialogRef);
  private readonly service = inject(FinProjectsService);
  private readonly session = inject(FinSession);
  private readonly toast = inject(FinToastService);
  protected readonly text = inject(FinText);
  protected readonly data = inject<FinProjectDialogData>(DIALOG_DATA);

  protected readonly isNew = !this.data.project;
  protected readonly currencies = CURRENCIES;
  protected readonly statuses = FIN_PROJECT_VISIBLE_STATUSES;
  protected readonly nameMax = FIN_PROJECT_NAME_MAX;
  protected readonly crmMax = FIN_PROJECT_CRM_CODE_MAX;
  protected readonly noteMax = FIN_PROJECT_NOTE_MAX;

  private readonly initial: FinProjectDraft = finProjectDraftFrom(
    this.data.project,
    this.isNew
      ? DEFAULT_LINES.map((id) => ({
          key: lineKey(),
          name: this.text.t(`fin.projects.default.${id}`),
          planned: '',
        }))
      : [],
  );

  protected readonly draft = signal<FinProjectDraft>(this.initial);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  protected readonly errors = computed(() => finValidateProjectDraft(this.draft()));
  protected readonly errorCount = computed(() => finDraftErrorCount(this.errors()));
  protected readonly dirty = computed(
    () => JSON.stringify(this.draft()) !== JSON.stringify(this.initial),
  );

  protected readonly plannedPln = computed(() => finDraftPlanned(this.draft().lines));
  protected readonly contractPln = computed(() =>
    finDraftContractPln(this.draft(), this.session.eurRate()),
  );
  protected readonly summary = computed(() => {
    const contract = this.contractPln();
    return {
      planned: finMoney(this.plannedPln()),
      margin: contract === null ? '—' : finMoney(contract - this.plannedPln()),
    };
  });
  protected readonly eurHint = computed(() => {
    const pln = this.contractPln();
    if (this.draft().currency !== 'EUR' || pln === null) return '';
    return this.text.t('fin.projects.dialog.eurHint', {
      pln: finMoney(pln),
      rate: finRate(this.session.eurRate()),
    });
  });

  // ---- CRM lead search (F-D16): from 3 characters, read-only, fills code / name / contract ----
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private searchSeq = 0;
  protected readonly crmResults = signal<readonly FinCrmLead[]>([]);
  protected readonly crmOpen = signal(false);
  protected readonly crmSearching = signal(false);
  protected readonly crmFilled = signal<readonly FinCrmFilled[]>([]);
  protected readonly crmEmpty = computed(
    () => this.crmOpen() && !this.crmSearching() && this.crmResults().length === 0,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.searchTimer && clearTimeout(this.searchTimer));
  }

  protected typeCrmCode(value: string): void {
    this.draft.update((d) => ({ ...d, crmCode: value, crmProjectId: null }));
    this.crmFilled.set([]);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const q = value.trim();
    if (q.length < 3) {
      this.crmOpen.set(false);
      this.crmResults.set([]);
      return;
    }
    this.searchTimer = setTimeout(() => void this.searchCrm(q), 250);
  }

  private async searchCrm(q: string): Promise<void> {
    const seq = ++this.searchSeq;
    this.crmSearching.set(true);
    this.crmOpen.set(true);
    try {
      const { items } = await this.service.crmLeads(q);
      if (seq === this.searchSeq) this.crmResults.set(items);
    } catch {
      if (seq === this.searchSeq) this.crmResults.set([]);
    } finally {
      if (seq === this.searchSeq) this.crmSearching.set(false);
    }
  }

  protected pickCrmLead(lead: FinCrmLead): void {
    const placeholder =
      !!this.data.project?.note?.startsWith('Imported from Ledger') &&
      this.draft().name.trim() === this.initial.name.trim();
    const result = finApplyCrmLead(this.draft(), lead, placeholder);
    this.draft.set(result.draft);
    this.crmFilled.set(result.filled);
    this.crmOpen.set(false);
  }

  /** Esc closes the list first, the dialog only when the list is closed. */
  protected escapeCrm(event: Event): void {
    if (!this.crmOpen()) return;
    event.stopPropagation();
    this.crmOpen.set(false);
  }

  protected closeCrm(): void {
    // Let a click on a result land before the list closes.
    setTimeout(() => this.crmOpen.set(false), 150);
  }

  protected crmLeadMeta(lead: FinCrmLead): string {
    const parts: string[] = [];
    if (lead.crmProjectId) parts.push(this.text.t('fin.projects.crm.hasProject'));
    if (lead.contract) {
      parts.push(
        this.text.t('fin.projects.crm.contract', {
          amount: `${finDigitsText(lead.contract.amount)} ${lead.contract.currency}`,
        }),
      );
    }
    if (lead.linkedProject && lead.linkedProject.id !== this.data.project?.id) {
      parts.push(this.text.t('fin.projects.crm.usedBy', { name: lead.linkedProject.name }));
    }
    return parts.join(' · ');
  }

  protected readonly crmFilledText = computed(() => {
    const filled = this.crmFilled().filter((f) => f !== 'code');
    if (!this.crmFilled().length) return '';
    if (!filled.length) return this.text.t('fin.projects.crm.linkedOnly');
    return this.text.t('fin.projects.crm.filled', {
      fields: filled
        .map((f) => this.text.t(`fin.projects.crm.field.${f}` as MessageKey))
        .join(', '),
    });
  });

  protected set<K extends keyof FinProjectDraft>(key: K, value: FinProjectDraft[K]): void {
    this.draft.update((d) => ({ ...d, [key]: value }));
  }

  protected setAmount(event: Event): void {
    const input = event.target as HTMLInputElement;
    const masked = finMaskAmount(input.value);
    input.value = masked;
    this.set('contractValue', masked);
  }

  protected setLinePlanned(key: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = finMaskAmount(input.value);
    this.setLine(key, { planned: input.value });
  }

  protected setLine(key: string, patch: Partial<FinProjectLineDraft>): void {
    this.set(
      'lines',
      this.draft().lines.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }

  protected addLine(): void {
    this.set('lines', [...this.draft().lines, { key: lineKey(), name: '', planned: '' }]);
  }

  protected removeLine(key: string): void {
    this.set(
      'lines',
      this.draft().lines.filter((l) => l.key !== key),
    );
  }

  protected setCurrency(value: string): void {
    this.set('currency', value as FinCurrency);
  }

  protected statusKey(status: FinProjectStatus): MessageKey {
    return `fin.projects.status.${status}`;
  }

  protected setStatus(value: string): void {
    this.set('status', value as FinProjectStatus);
  }

  /** Field message, shown after the first Save press. */
  protected err(
    error: FinDraftError | undefined,
    kind: 'text' | 'amount' | 'date' = 'text',
  ): string {
    if (!this.attempted() || !error) return '';
    if (error === 'required') return this.text.t('fin.projects.err.required');
    if (error === 'tooLong') return this.text.t('fin.projects.err.tooLong');
    return this.text.t(kind === 'date' ? 'fin.projects.err.date' : 'fin.projects.err.amount');
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set('');
    try {
      const project = this.data.project;
      const detail = project
        ? await this.service.update(project.id, finProjectDraftToPatch(this.draft()))
        : await this.service.create(finProjectDraftToInput(this.draft()));
      this.toast.show(
        this.text.t(project ? 'fin.projects.dialog.saved' : 'fin.projects.dialog.created'),
      );
      this.ref.close(detail);
    } catch (error) {
      this.saveError.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }
}

function finDigitsText(value: number): string {
  return finDigits(value, value % 1 === 0 ? 0 : 2);
}
