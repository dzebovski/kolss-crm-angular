import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, resource, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finDraftPln, finDraftToInput } from '@domain/finance/fin-entry-rules';
import { finEurLine, finMaskAmount, finRate } from '@domain/finance/fin-money';
import { finToastBalance } from '@domain/finance/fin-mobile';
import { finPrepareReceipt } from '@services/finance/fin-image-compress';
import { FinanceService } from '@services/finance/finance.service';
import type {
  FinAccount,
  FinEntryListItem,
  FinEntryType,
  FinPerson,
  FinTemplate,
} from '@services/finance/finance.types';
import { V2Button } from '../../v2/ui/v2-button';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinAddEntryForm } from '../mobile/fin-add-entry-form';
import { FinIcon, finCategoryIcon } from '../ui/fin-icon';
import { finSourceLook } from '../ui/fin-source-chip';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinToastService } from '../ui/fin-toast';
import { finEntrySummary, type FinEntrySummary } from '@domain/finance/fin-entry-summary';

export interface FinEntryDialogData {
  readonly entryId?: string | null;
  readonly type?: FinEntryType;
  readonly projectId?: string | null;
  /** Shown when `projectId` is not among the active projects (a closed project page). */
  readonly projectLabel?: string | null;
  readonly template?: FinTemplate | null;
}

const MAIN_TYPES: readonly FinEntryType[] = ['expense', 'contribution', 'income', 'transfer'];

/**
 * Desktop Add / Edit entry (AddEntry, AddEntryErrors, AddEntryEur, EditEntry boards, 640 px).
 * Same draft state and rules as the phone sheet (`FinAddEntryForm`); Edit loads the entry and
 * sends a PATCH with its `version`. Closes with the saved entry.
 */
@Component({
  selector: 'app-fin-entry-dialog',
  imports: [TranslatePipe, V2DialogShell, V2Button, FinIcon, FinStatusBadge],
  providers: [FinAddEntryForm],
  templateUrl: './fin-entry-dialog.html',
  styleUrl: './fin-entry-dialog.scss',
})
export class FinEntryDialog {
  private readonly data = inject<FinEntryDialogData | null>(DIALOG_DATA, { optional: true }) ?? {};
  private readonly ref = inject<DialogRef<FinEntryListItem>>(DialogRef);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);
  protected readonly form = inject(FinAddEntryForm);

  protected readonly mainTypes = MAIN_TYPES;
  protected readonly entryId = this.data.entryId ?? null;
  protected readonly isEdit = this.entryId !== null;
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly confirmDelete = signal(false);
  protected readonly receipt = signal<File | null>(null);
  protected readonly preparing = signal(false);
  protected readonly receiptError = signal<string | null>(null);
  protected readonly touched = signal(false);
  private idempotency: { key: string; body: string } | null = null;

  /** Edit: the saved entry (prefills the form once). */
  protected readonly detail = resource({
    params: () => this.entryId ?? undefined,
    loader: async ({ params }) => {
      const detail = await this.finance.entry(params);
      this.form.load(detail.entry);
      return detail;
    },
  });
  private readonly overview = resource({ loader: () => this.finance.overview() });

  protected readonly entry = computed(() =>
    this.detail.hasValue() ? this.detail.value().entry : null,
  );
  protected readonly ready = computed(() => !this.isEdit || this.entry() !== null);

  protected readonly title = computed(() =>
    this.text.t(this.isEdit ? 'fin.entry.editTitle' : 'fin.entry.addTitle'),
  );
  protected readonly subtitle = computed(() => {
    const entry = this.entry();
    if (!this.isEdit) return this.text.t('fin.entry.addSubtitle');
    if (!entry) return '';
    return this.text.t('fin.entry.editSubtitle', {
      what: entry.category
        ? this.text.categoryName(this.session.categoryById().get(entry.category.id))
        : this.text.type(entry.type),
      date: this.text.date(entry.occurredOn),
      by: entry.createdBy?.name ?? '—',
    });
  });

  protected readonly errors = computed(() => (this.submitted() ? this.form.errors() : {}));
  protected readonly errorCount = computed(() => Object.keys(this.form.errors()).length);
  protected readonly amountPln = computed(() => finDraftPln(this.form.draft()));
  protected readonly ratePlaceholder = computed(() => finRate(this.session.eurRate()));
  protected readonly eurLine = computed(() => {
    const draft = this.form.draft();
    if (draft.currency !== 'EUR' || draft.amount == null) return '';
    return finEurLine(
      draft.amount,
      this.amountPln(),
      draft.rate ?? 0,
      this.text.t('fin.common.rate'),
    );
  });

  protected readonly summary = computed<FinEntrySummary | null>(() => {
    if (!this.overview.hasValue()) return null;
    return finEntrySummary(
      this.form.draft(),
      this.amountPln(),
      this.overview.value().balances,
      this.session.accountById(),
      this.isEdit,
    );
  });

  protected readonly summaryText = computed(() => {
    const s = this.summary();
    if (!s) return null;
    const acc = (id: string | null) =>
      this.text.accountLong(this.session.accountById().get(id ?? ''));
    const owner = this.ownerLabel();
    const m = (v: number) => this.text.money(v, 'none');
    switch (s.kind) {
      case 'edit':
        return {
          title: this.text.t('fin.entry.balance'),
          text: this.text.t('fin.entry.sumEdit', { acc: acc(s.accountId) }),
          amount: m(s.now),
        };
      case 'owner':
        return {
          title: this.text.t('fin.entry.sumOwnerTitle'),
          text: this.text.t('fin.entry.sumContributionTitle', { owner }),
          amount: m(s.amount),
        };
      case 'credit':
        return {
          title: this.text.t('fin.entry.afterSaving'),
          text: this.text.t('fin.entry.sumCredit', { now: m(s.now), amt: m(s.amount) }),
          amount: m(s.after),
        };
      case 'contribution':
        return {
          title: this.text.t('fin.entry.sumContributionTitle', { owner }),
          text: this.text.t('fin.entry.sumPlus', {
            acc: acc(s.accountId),
            now: m(s.now),
            amt: m(s.amount),
          }),
          amount: m(s.after),
        };
      case 'income':
        return {
          title: this.text.t('fin.entry.afterSaving'),
          text: this.text.t('fin.entry.sumIncome', {
            acc: acc(s.accountId),
            now: m(s.now),
            amt: m(s.amount),
          }),
          amount: m(s.after),
        };
      case 'transfer':
        return {
          title: this.text.t('fin.entry.afterSaving'),
          text: this.text.t('fin.entry.sumTransfer', {
            acc: acc(s.accountId),
            now: m(s.now),
            amt: m(s.amount),
            after: m(s.fromAfter ?? 0),
            dest: acc(s.destId),
          }),
          amount: m(s.after),
        };
      case 'adjustment':
        return {
          title: this.text.t('fin.entry.afterSaving'),
          text: this.text.t('fin.entry.sumAdjust', {
            acc: acc(s.accountId),
            now: m(s.now),
            sign: s.sign > 0 ? '+' : '−',
            amt: m(s.amount),
          }),
          amount: m(s.after),
        };
      case 'expense':
        return {
          title: this.text.t('fin.entry.afterSaving'),
          text: this.text.t('fin.entry.sumMinus', {
            acc: acc(s.accountId),
            now: m(s.now),
            amt: m(s.amount),
          }),
          amount: m(s.after),
        };
    }
  });

  /** "Banaszek (paid by Paulina)" / "Nick". */
  private readonly ownerLabel = computed(() => {
    const from = this.session.accountById().get(this.form.fromId() ?? '');
    const name = from?.name.replace(/^Owner\s+/i, '') ?? '';
    if (!this.form.needsPaidBy()) return name;
    const person = this.session.personById().get(this.form.personId() ?? '');
    return person
      ? this.text.t('fin.entry.ownerPaidBy', { owner: name, person: person.name })
      : name;
  });

  protected readonly cashNegative = computed(() => {
    const s = this.summary();
    if (!s || s.kind === 'edit') return false;
    const cash = this.session.accountById().get(s.accountId ?? '');
    return cash?.kind === 'cash' && (s.kind === 'transfer' ? (s.fromAfter ?? 0) : s.after) < 0;
  });

  protected readonly hint = computed(
    () => this.saveError() ?? this.text.t(this.isEdit ? 'fin.entry.footEdit' : 'fin.entry.footNew'),
  );

  protected readonly paidByOwner = computed(() => {
    const from = this.session.accountById().get(this.form.fromId() ?? '');
    return from?.name.replace(/^Owner\s+/i, '') ?? '';
  });

  /** The opening project when the active-projects list does not hold it (closed project). */
  protected readonly extraProject = computed(() => {
    const id = this.data.projectId;
    if (!id || this.form.projectId() !== id) return null;
    if (this.session.projects().some((p) => p.id === id)) return null;
    return { id, label: this.data.projectLabel || id };
  });

  constructor() {
    if (this.data.type) this.form.type.set(this.data.type);
    if (this.data.template) this.form.apply(this.data.template);
    if (this.data.projectId) this.form.projectId.set(this.data.projectId);
  }

  protected chipName(account: FinAccount): string {
    return this.text.accountShort(account);
  }

  protected chipIcon(account: FinAccount) {
    return finSourceLook(account, this.session.isSharedOwner(account.id)).icon;
  }

  protected chipColor(account: FinAccount): string {
    return finSourceLook(account, this.session.isSharedOwner(account.id)).color;
  }

  protected categoryIcon = finCategoryIcon;

  protected error(field: string): string | null {
    const code = (this.errors() as Record<string, string | undefined>)[field];
    if (!code) return null;
    return this.text.t(`fin.entry.err.${code}` as MessageKey, {
      month: this.text.month(this.form.occurredOn().slice(0, 7)),
    });
  }

  protected setType(type: FinEntryType): void {
    this.form.type.set(type);
    this.touched.set(true);
  }

  protected typeAmount(value: string, input: HTMLInputElement): void {
    const masked = finMaskAmount(value);
    if (masked !== value) input.value = masked;
    this.form.amountText.set(masked);
    this.touched.set(true);
  }

  protected setCurrency(value: string): void {
    this.form.currency.set(value === 'EUR' ? 'EUR' : 'PLN');
  }

  protected pickPerson(person: FinPerson): void {
    this.form.pickPerson(person);
  }

  protected async pickReceipt(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.prepare(file);
  }

  protected async dropReceipt(event: DragEvent): Promise<void> {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) await this.prepare(file);
  }

  protected async pasteReceipt(event: ClipboardEvent): Promise<void> {
    const file = event.clipboardData?.files?.[0];
    if (!file) return;
    event.preventDefault();
    await this.prepare(file);
  }

  private async prepare(file: File): Promise<void> {
    this.receiptError.set(null);
    this.preparing.set(true);
    try {
      this.receipt.set(await finPrepareReceipt(file));
    } catch (error) {
      this.receipt.set(null);
      this.receiptError.set(this.text.error(error));
    } finally {
      this.preparing.set(false);
    }
  }

  protected markSubmitted(): void {
    this.submitted.set(true);
  }

  protected async save(): Promise<void> {
    if (this.saving() || this.preparing()) return;
    this.submitted.set(true);
    this.saveError.set(null);
    if (this.errorCount()) return;
    const draft = this.form.draft();
    const input = finDraftToInput(draft, this.session.ruleContext());
    const month = draft.occurredOn.slice(0, 7);
    this.saving.set(true);
    try {
      const entry = this.entry();
      const result = entry
        ? await this.finance.updateEntry(entry.id, { ...input, version: entry.version })
        : await this.finance.createEntry(input, this.keyFor(JSON.stringify(input)));
      let receiptFailed = false;
      const receipt = this.receipt();
      if (receipt) {
        try {
          await this.finance.uploadFile(receipt, 'receipt', result.entry.id);
        } catch {
          receiptFailed = true;
        }
      }
      this.ref.close(result.entry);
      this.showSaved(input, result, receiptFailed, !entry);
    } catch (error) {
      this.saveError.set(this.text.error(error, { month }));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const entry = this.entry();
    if (!entry || this.saving()) return;
    this.saving.set(true);
    try {
      await this.finance.deleteEntry(entry.id);
      this.ref.close();
      this.toast.show(this.text.t('fin.entry.deleted'));
    } catch (error) {
      this.confirmDelete.set(false);
      this.saveError.set(this.text.error(error, { month: entry.occurredOn.slice(0, 7) }));
    } finally {
      this.saving.set(false);
    }
  }

  /** Same Idempotency-Key while the body is unchanged (double click / retry). */
  private keyFor(body: string): string {
    if (this.idempotency?.body !== body) this.idempotency = { key: crypto.randomUUID(), body };
    return this.idempotency.key;
  }

  private showSaved(
    input: ReturnType<typeof finDraftToInput>,
    result: Awaited<ReturnType<FinanceService['createEntry']>>,
    receiptFailed: boolean,
    undoable: boolean,
  ): void {
    const balance = finToastBalance(input, result.balances);
    const message = receiptFailed
      ? this.text.t('fin.entry.savedNoReceipt')
      : balance
        ? this.text.t('fin.entry.saved', {
            acc: this.text.accountShort(this.session.accountById().get(balance.accountId)),
            amount: this.text.money(balance.balancePln),
          })
        : this.text.t('fin.entry.savedPlain');
    const id = result.entry.id;
    this.toast.show(message, undoable ? () => void this.undo(id) : undefined);
  }

  private async undo(id: string): Promise<void> {
    try {
      await this.finance.deleteEntry(id);
      this.toast.show(this.text.t('fin.entry.undone'));
    } catch (error) {
      this.toast.show(this.text.error(error));
    }
  }
}
