import { DIALOG_DATA, Dialog, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, resource, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finBalanceDelta, finDraftPln, finDraftToInput } from '@domain/finance/fin-entry-rules';
import { finRate } from '@domain/finance/fin-money';
import {
  FIN_MOBILE_TYPES,
  finMobileTemplates,
  finToastBalance,
  type FinKeypadKey,
} from '@domain/finance/fin-mobile';
import { finPrepareReceipt } from '@services/finance/fin-image-compress';
import { FinanceService } from '@services/finance/finance.service';
import type {
  FinAccount,
  FinEntryListItem,
  FinEntryType,
  FinTemplate,
} from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinCategoryTag } from '../ui/fin-category-tag';
import { FinIcon, finCategoryIcon } from '../ui/fin-icon';
import { FinSourceChip, finSourceLook } from '../ui/fin-source-chip';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinToastService } from '../ui/fin-toast';
import { FIN_MORE_FIELDS, FinAddEntryForm } from './fin-add-entry-form';
import { FinKeypad } from './fin-keypad';
import { FinMobileLabels, finOwnerChipName } from './fin-mobile-labels';

/** What opens the mobile Add entry sheet (all optional). */
export interface FinAddEntrySheetData {
  readonly template?: FinTemplate | null;
  readonly projectId?: string | null;
}

/**
 * Full-screen phone Add entry (FIN-add-entry-mobile boards): type switch, Repeat chips, amount
 * on a keypad, source chips, category grid and Save above the keypad; person, project, period,
 * date, comment and the receipt photo under "Person, more". Closes with the created entry and
 * shows "Saved · Cash 740,00 zł" with Undo.
 */
@Component({
  selector: 'app-fin-add-entry-sheet',
  imports: [TranslatePipe, FinIcon, FinKeypad, FinSourceChip, FinCategoryTag, FinStatusBadge],
  providers: [FinAddEntryForm],
  templateUrl: './fin-add-entry-sheet.html',
  styleUrl: './fin-add-entry-sheet.scss',
  host: { '(keydown)': 'onKey($event)' },
})
export class FinAddEntrySheet {
  private readonly data = inject<FinAddEntrySheetData | null>(DIALOG_DATA, { optional: true });
  private readonly ref = inject<DialogRef<FinEntryListItem>>(DialogRef);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);
  protected readonly labels = inject(FinMobileLabels);
  protected readonly form = inject(FinAddEntryForm);

  protected readonly types: readonly FinEntryType[] = FIN_MOBILE_TYPES;
  protected readonly view = signal<'main' | 'more'>('main');
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly receipt = signal<File | null>(null);
  protected readonly preparing = signal(false);
  protected readonly receiptError = signal<string | null>(null);
  private idempotency: { key: string; body: string } | null = null;

  /** Current balances for the "Cash after" line. */
  private readonly overview = resource({ loader: () => this.finance.overview() });

  protected readonly templates = computed(() =>
    finMobileTemplates(this.session.value()?.templates ?? []).slice(0, 5),
  );
  protected readonly ratePlaceholder = computed(() => finRate(this.session.eurRate()));
  protected readonly amountPln = computed(() => finDraftPln(this.form.draft()));
  protected readonly errors = computed(() => (this.submitted() ? this.form.errors() : {}));
  protected readonly category = computed(
    () => this.session.categoryById().get(this.form.categoryId() ?? '') ?? null,
  );
  protected readonly from = computed(
    () => this.session.accountById().get(this.form.fromId() ?? '') ?? null,
  );

  /** `Cash after 740,00 zł` for the bank / cash account the entry changes. */
  protected readonly after = computed(() => {
    if (!this.overview.hasValue()) return null;
    const draft = this.form.draft();
    const ids = [draft.fromAccountId, draft.toAccountId];
    const balance = this.overview
      .value()
      .balances.find((b) => ids.includes(b.accountId) && (b.kind === 'bank' || b.kind === 'cash'));
    if (!balance) return null;
    const account = this.session.accountById().get(balance.accountId);
    const value = balance.balancePln + finBalanceDelta(draft, this.amountPln(), balance.accountId);
    return this.text.t('fin.mobile.after', {
      acc: this.text.accountShort(account),
      amount: this.text.money(value),
    });
  });

  constructor() {
    const data = this.data ?? {};
    if (data.template) this.form.apply(data.template);
    if (data.projectId) this.form.projectId.set(data.projectId);
  }

  protected chipName(account: FinAccount): string {
    return account.kind === 'owner'
      ? finOwnerChipName(account.name)
      : this.text.accountShort(account);
  }

  protected chipIcon(account: FinAccount) {
    return finSourceLook(account, this.session.isSharedOwner(account.id));
  }

  protected categoryIcon = finCategoryIcon;

  protected error(field: string): string | null {
    const code = (this.errors() as Record<string, string | undefined>)[field];
    if (!code) return null;
    return this.text.t(`fin.entry.err.${code}` as MessageKey, {
      month: this.text.month(this.form.occurredOn()),
    });
  }

  protected setType(type: FinEntryType): void {
    this.form.type.set(type);
  }

  protected repeat(template: FinTemplate): void {
    this.form.apply(template);
    this.submitted.set(false);
  }

  protected press(key: FinKeypadKey): void {
    this.form.press(key);
  }

  /** Hardware keyboard on the amount screen: digits, comma / dot, Backspace. */
  protected onKey(event: KeyboardEvent): void {
    if (this.view() !== 'main') return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    const key = event.key;
    if (/^\d$/.test(key)) this.form.press(key as FinKeypadKey);
    else if (key === ',' || key === '.') this.form.press(',');
    else if (key === 'Backspace') this.form.press('del');
    else return;
    event.preventDefault();
  }

  protected async pickReceipt(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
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

  protected close(): void {
    this.ref.close();
  }

  protected async save(): Promise<void> {
    if (this.saving() || this.preparing()) return;
    this.submitted.set(true);
    this.saveError.set(null);
    const fields = Object.keys(this.form.errors());
    if (fields.length) {
      const onMain = fields.some((f) => !FIN_MORE_FIELDS.includes(f as never));
      this.view.set(onMain ? 'main' : 'more');
      return;
    }
    const draft = this.form.draft();
    const input = finDraftToInput(draft, this.session.ruleContext());
    const body = JSON.stringify(input);
    // Same key while the body is unchanged (double tap / retry), a new one after an edit.
    if (this.idempotency?.body !== body) this.idempotency = { key: crypto.randomUUID(), body };
    this.saving.set(true);
    let result;
    try {
      result = await this.finance.createEntry(input, this.idempotency.key);
    } catch (error) {
      this.saveError.set(this.text.error(error, { month: draft.occurredOn.slice(0, 7) }));
      this.saving.set(false);
      return;
    }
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
    this.toast.show(message, () => void this.undo(id));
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

/** Opens the full-screen mobile Add entry sheet; closes with the created entry or nothing. */
export function openFinAddEntrySheet(
  dialog: Dialog,
  data: FinAddEntrySheetData = {},
): DialogRef<FinEntryListItem, FinAddEntrySheet> {
  return dialog.open<FinEntryListItem, FinAddEntrySheetData, FinAddEntrySheet>(FinAddEntrySheet, {
    data,
    width: '100vw',
    height: '100dvh',
    maxWidth: '100vw',
    maxHeight: '100dvh',
    hasBackdrop: true,
    backdropClass: 'v2-dialog-backdrop',
    ariaLabelledBy: 'fin-add-entry-sheet-title',
    autoFocus: 'dialog',
    restoreFocus: true,
  });
}
