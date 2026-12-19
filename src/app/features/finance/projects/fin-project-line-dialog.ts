import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finInputText,
  finMaskAmount,
  finMoney,
  finParseAmount,
  finRate,
  roundMoney,
} from '@domain/finance/fin-money';
import { FIN_PROJECT_LINE_NAME_MAX } from '@domain/finance/fin-projects-rules';
import type { FinProjectDetail, FinProjectLine } from '@services/finance/fin-projects.types';
import type { FinCurrency } from '@services/finance/finance.types';
import { FinProjectsService } from '@services/finance/fin-projects.service';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { V2FormField } from '../../v2/ui/dialog/v2-form-field';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinToastService } from '../ui/fin-toast';

export interface FinProjectLineDialogData {
  readonly projectId: string;
  /** null = Add line. */
  readonly line: FinProjectLine | null;
}

// Add / edit one budget line (Project board "Add line"; no own board, built like the
// New project fields): name, planned amount with currency and an editable EUR rate (default the
// office rate), optional expense category and comment (owner request 2026-12-19).
@Component({
  selector: 'app-fin-project-line-dialog',
  imports: [TranslatePipe, V2DialogShell, V2FormField],
  template: `
    <app-v2-dialog
      width="status"
      [title]="
        (line ? 'fin.projects.lineDialog.editTitle' : 'fin.projects.lineDialog.newTitle')
          | translate
      "
      [subtitle]="'fin.projects.lineDialog.subtitle' | translate"
      [saveLabel]="
        (line ? 'fin.projects.lineDialog.save' : 'fin.projects.lineDialog.add') | translate
      "
      [saveDisabled]="saving()"
      [invalid]="errorCount() > 0"
      [errorCount]="errorCount()"
      [hasUnsavedInput]="dirty()"
      (save)="save()"
      (invalidAttempt)="attempted.set(true)"
    >
      @if (saveError()) {
        <p class="ld-error" role="alert">{{ saveError() }}</p>
      }
      <app-v2-form-field
        [label]="'fin.projects.dialog.lineName' | translate"
        [required]="true"
        [error]="nameError()"
        hint=" "
      >
        <input
          required
          cdkFocusInitial
          [attr.maxlength]="nameMax"
          [attr.aria-invalid]="!!nameError()"
          [value]="name()"
          (input)="name.set($any($event.target).value)"
        />
      </app-v2-form-field>
      <div class="ld-row">
        <app-v2-form-field
          class="ld-grow"
          [label]="'fin.projects.dialog.plannedAmount' | translate"
          [error]="plannedError()"
          hint=" "
        >
          <input
            class="ld-mono"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0,00"
            [attr.aria-invalid]="!!plannedError()"
            [value]="planned()"
            (input)="setPlanned($event)"
          />
        </app-v2-form-field>
        <app-v2-form-field [label]="'fin.field.currency' | translate" hint=" ">
          <select (change)="setCurrency($any($event.target).value)">
            <option value="PLN" [selected]="currency() === 'PLN'">PLN</option>
            <option value="EUR" [selected]="currency() === 'EUR'">EUR</option>
          </select>
        </app-v2-form-field>
      </div>
      @if (currency() === 'EUR') {
        <app-v2-form-field
          [label]="'fin.entry.rate' | translate"
          [error]="rateError()"
          [hint]="rateHint()"
        >
          <input
            class="ld-mono"
            inputmode="decimal"
            autocomplete="off"
            [placeholder]="defaultRate()"
            [attr.aria-invalid]="!!rateError()"
            [value]="rateText()"
            (input)="rateText.set($any($event.target).value)"
          />
        </app-v2-form-field>
      }
      <app-v2-form-field
        [label]="'fin.projects.lineDialog.category' | translate"
        [hint]="'fin.projects.lineDialog.categoryHint' | translate"
      >
        <select (change)="categoryId.set($any($event.target).value || null)">
          <option value="" [selected]="!categoryId()">
            {{ 'fin.projects.lineDialog.noCategory' | translate }}
          </option>
          @for (c of categories(); track c.id) {
            <option [value]="c.id" [selected]="c.id === categoryId()">
              {{ text.categoryName(c) }}
            </option>
          }
        </select>
      </app-v2-form-field>
      <app-v2-form-field [label]="'fin.entry.comment' | translate" hint=" ">
        <textarea
          rows="3"
          maxlength="1000"
          [placeholder]="'fin.projects.lineDialog.commentPlaceholder' | translate"
          [value]="comment()"
          (input)="comment.set($any($event.target).value)"
        ></textarea>
      </app-v2-form-field>
    </app-v2-dialog>
  `,
  styles: `
    @use '../ui/fin';

    .ld-mono {
      @include fin.mono;
    }

    .ld-row {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }

    .ld-grow {
      flex: 1 1 auto;
      min-width: 0;
    }

    .ld-error {
      @include fin.note(error);

      margin: 0 0 12px;
    }
  `,
})
export class FinProjectLineDialog {
  private readonly ref = inject<DialogRef<FinProjectDetail>>(DialogRef);
  private readonly service = inject(FinProjectsService);
  private readonly session = inject(FinSession);
  private readonly toast = inject(FinToastService);
  protected readonly text = inject(FinText);
  private readonly data = inject<FinProjectLineDialogData>(DIALOG_DATA);

  protected readonly line = this.data.line;
  protected readonly nameMax = FIN_PROJECT_LINE_NAME_MAX;

  protected readonly name = signal(this.line?.name ?? '');
  protected readonly planned = signal(this.line ? finInputText(this.line.planned) : '');
  protected readonly categoryId = signal<string | null>(this.line?.categoryId ?? null);
  protected readonly currency = signal<FinCurrency>(this.line?.currency ?? 'PLN');
  /** Empty = the office EUR rate. */
  protected readonly rateText = signal(
    this.line?.currency === 'EUR' && this.line.rate ? finRate(this.line.rate) : '',
  );
  protected readonly comment = signal(this.line?.comment ?? '');
  protected readonly defaultRate = computed(() => finRate(this.session.eurRate()));
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');

  /** Active expense categories, plus the line's current one if it is no longer active. */
  protected readonly categories = computed(() =>
    this.session
      .categories()
      .filter((c) => c.kind === 'expense' && (c.isActive || c.id === this.line?.categoryId))
      .sort((a, b) => a.sort - b.sort),
  );

  private readonly plannedValue = computed(() =>
    this.planned().trim() ? finParseAmount(this.planned()) : 0,
  );
  /** EUR rate to save; null = invalid text. */
  private readonly rateValue = computed<number | null>(() => {
    const text = this.rateText().replace(/\s/g, '').replace(',', '.');
    if (!text) return this.session.eurRate();
    const rate = Number(text);
    return Number.isFinite(rate) && rate > 0 && rate < 1000
      ? Math.round(rate * 10000) / 10000
      : null;
  });
  protected readonly rateError = computed(() =>
    this.attempted() && this.currency() === 'EUR' && this.rateValue() === null
      ? this.text.t('fin.projects.err.amount')
      : '',
  );
  /** `= 4 440,00 zł` under the rate, or the default-rate hint while empty. */
  protected readonly rateHint = computed(() => {
    const planned = this.plannedValue();
    const rate = this.rateValue();
    if (planned && rate) return `= ${finMoney(roundMoney(planned * rate), 'none')}`;
    return this.text.t('fin.entry.rateHint', { rate: this.defaultRate() });
  });

  protected readonly nameError = computed(() => {
    if (!this.attempted()) return '';
    const name = this.name().trim();
    if (!name) return this.text.t('fin.projects.err.required');
    return name.length > this.nameMax ? this.text.t('fin.projects.err.tooLong') : '';
  });
  protected readonly plannedError = computed(() =>
    this.attempted() && this.plannedValue() === null ? this.text.t('fin.projects.err.amount') : '',
  );
  protected readonly errorCount = computed(() => {
    const name = this.name().trim();
    return (
      (!name || name.length > this.nameMax ? 1 : 0) +
      (this.plannedValue() === null ? 1 : 0) +
      (this.currency() === 'EUR' && this.rateValue() === null ? 1 : 0)
    );
  });
  protected readonly dirty = computed(
    () =>
      this.name() !== (this.line?.name ?? '') ||
      this.planned() !== (this.line ? finInputText(this.line.planned) : '') ||
      this.categoryId() !== (this.line?.categoryId ?? null) ||
      this.currency() !== (this.line?.currency ?? 'PLN') ||
      this.comment() !== (this.line?.comment ?? ''),
  );

  protected setCurrency(value: string): void {
    this.currency.set(value === 'EUR' ? 'EUR' : 'PLN');
  }

  protected setPlanned(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = finMaskAmount(input.value);
    this.planned.set(input.value);
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set('');
    const body = {
      name: this.name().trim(),
      planned: this.plannedValue() ?? 0,
      categoryId: this.categoryId(),
      currency: this.currency(),
      ...(this.currency() === 'EUR' ? { rate: this.rateValue() ?? this.session.eurRate() } : {}),
      comment: this.comment().trim(),
    };
    try {
      const detail = this.line
        ? await this.service.updateLine(this.data.projectId, this.line.id, body)
        : await this.service.createLine(this.data.projectId, body);
      this.toast.show(
        this.text.t(this.line ? 'fin.projects.lineDialog.saved' : 'fin.projects.lineDialog.added'),
      );
      this.ref.close(detail);
    } catch (error) {
      this.saveError.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }
}
