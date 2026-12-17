import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finCategoryCode } from '@domain/finance/fin-admin';
import { FinAdminService } from '@services/finance/fin-admin.service';
import type { FinCategory, FinCategoryKind } from '@services/finance/finance.types';
import { FinText } from '../fin-text';
import { finCategoryIcon, FinIcon, type FinIconName } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { V2FormField } from '../../v2/ui/dialog/v2-form-field';
import { V2SegmentedControl, type V2SegmentOption } from '../../v2/ui/v2-segmented-control';

export interface FinCategoryDialogData {
  readonly category: FinCategory | null;
  /** Codes already used in the office (new codes must be unique). */
  readonly taken: readonly string[];
}

const ICONS: readonly FinIconName[] = [
  'tag',
  'salary',
  'fuel',
  'transport',
  'rent',
  'office',
  'exhibition',
  'production',
  'purchase',
  'vat',
  'accounting',
  'bank',
  'cash',
  'credit',
  'receipt',
  'client',
  'wallet',
];

// Add / edit category (CategoriesPeople.dc.html "Add category"; fields name, icon, active).
// Names in uk / pl / en (all required), type expense | income (new categories only), icon.
@Component({
  selector: 'app-fin-category-dialog',
  imports: [FinIcon, TranslatePipe, V2DialogShell, V2FormField, V2SegmentedControl],
  templateUrl: './fin-category-dialog.html',
  styleUrl: './fin-category-dialog.scss',
})
export class FinCategoryDialog {
  private readonly ref = inject<DialogRef<FinCategory>>(DialogRef);
  private readonly data = inject<FinCategoryDialogData>(DIALOG_DATA);
  private readonly admin = inject(FinAdminService);
  private readonly toast = inject(FinToastService);
  protected readonly text = inject(FinText);

  protected readonly icons = ICONS;
  protected readonly editing = this.data.category;
  protected readonly nameUk = signal(this.editing?.nameUk ?? '');
  protected readonly namePl = signal(this.editing?.namePl ?? '');
  protected readonly nameEn = signal(this.editing?.nameEn ?? '');
  protected readonly kind = signal<FinCategoryKind>(this.editing?.kind ?? 'expense');
  protected readonly icon = signal<FinIconName>(
    finCategoryIcon(this.editing?.code, this.editing?.icon),
  );
  protected readonly active = signal(this.editing?.isActive ?? true);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly kindOptions = computed<readonly V2SegmentOption<FinCategoryKind>[]>(() => [
    { value: 'expense', label: this.text.t('fin.admin.catalog.kindExpense') },
    { value: 'income', label: this.text.t('fin.admin.catalog.kindIncome') },
  ]);

  protected readonly missing = computed(() =>
    [this.nameUk(), this.namePl(), this.nameEn()].map((n) => !n.trim()),
  );
  protected readonly errorCount = computed(() => this.missing().filter(Boolean).length);

  protected readonly dirty = computed(
    () =>
      this.nameUk() !== (this.editing?.nameUk ?? '') ||
      this.namePl() !== (this.editing?.namePl ?? '') ||
      this.nameEn() !== (this.editing?.nameEn ?? '') ||
      this.active() !== (this.editing?.isActive ?? true),
  );

  protected fieldError(index: number): string {
    return this.attempted() && this.missing()[index]
      ? this.text.t('fin.admin.catalog.errName')
      : '';
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const body = {
      nameUk: this.nameUk().trim(),
      namePl: this.namePl().trim(),
      nameEn: this.nameEn().trim(),
      icon: this.icon(),
      isActive: this.active(),
    };
    try {
      const saved = this.editing
        ? await this.admin.updateCategory(this.editing.id, body)
        : await this.admin.createCategory({
            ...body,
            kind: this.kind(),
            code: finCategoryCode(body.nameEn, this.data.taken),
          });
      this.toast.show(this.text.t('fin.admin.catalog.catSaved'));
      this.ref.close(saved);
    } catch (error) {
      this.error.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }
}
