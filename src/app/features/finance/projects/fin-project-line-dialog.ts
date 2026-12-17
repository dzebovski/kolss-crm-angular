import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finInputText, finMaskAmount, finParseAmount } from '@domain/finance/fin-money';
import { FIN_PROJECT_LINE_NAME_MAX } from '@domain/finance/fin-projects-rules';
import type { FinProjectDetail, FinProjectLine } from '@services/finance/fin-projects.types';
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
// New project fields): name, planned amount, optional expense category.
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
      <app-v2-form-field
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
    </app-v2-dialog>
  `,
  styles: `
    @use '../ui/fin';

    .ld-mono {
      @include fin.mono;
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
    return (!name || name.length > this.nameMax ? 1 : 0) + (this.plannedValue() === null ? 1 : 0);
  });
  protected readonly dirty = computed(
    () =>
      this.name() !== (this.line?.name ?? '') ||
      this.planned() !== (this.line ? finInputText(this.line.planned) : '') ||
      this.categoryId() !== (this.line?.categoryId ?? null),
  );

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
