import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import { I18nService } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { v2ProjectNameTooLong } from '@domain/v2/project.mapper';
import type { V2Project } from '@domain/v2/project.types';
import { V2ProjectsService } from '@services/v2/v2-projects.service';
import { V2DialogShell } from '../../ui/dialog/v2-dialog-shell';
import { V2FormField } from '../../ui/dialog/v2-form-field';
import { V2ProjectNotice } from './v2-project-notice';

export interface V2ProjectNameData {
  readonly project: V2Project;
}

// Project name (owner, 2026-12-04): the project's own optional name, saved through
// PATCH /v1/projects/{id}. An emptied field clears it, and the card shows the client's name
// again. The lead's name is never touched. Closes with the updated project, or null.
@Component({
  selector: 'app-v2-project-name-dialog',
  imports: [FormField, TranslatePipe, V2DialogShell, V2FormField, V2ProjectNotice],
  template: `
    <app-v2-dialog
      [title]="'v2.project.name.dialogTitle' | translate"
      [subtitle]="subtitle"
      width="form"
      [hint]="'v2.projectPopup.timelineHint' | translate"
      [cancelLabel]="'v2.projectPopup.cancel' | translate"
      [saveLabel]="'v2.projectPopup.saveChanges' | translate"
      [saveDisabled]="saving()"
      [invalid]="tooLong()"
      [errorCount]="tooLong() ? 1 : 0"
      [hasUnsavedInput]="changed()"
      (save)="save()"
      (invalidAttempt)="touched.set(true)"
    >
      @if (error(); as message) {
        <app-v2-project-notice tone="danger">{{ message }}</app-v2-project-notice>
      }
      <app-v2-form-field
        [label]="'v2.project.name.label' | translate"
        [hint]="'v2.project.name.hint' | translate"
        [error]="touched() && tooLong() ? ('v2.project.name.tooLong' | translate) : ''"
      >
        <input cdkFocusInitial autocomplete="off" [formField]="fields.name" />
      </app-v2-form-field>
    </app-v2-dialog>
  `,
})
export class V2ProjectNameDialog {
  private readonly dialogRef = inject<DialogRef<V2Project | null>>(DialogRef);
  private readonly projects = inject(V2ProjectsService);
  private readonly i18n = inject(I18nService);
  private readonly data = inject<V2ProjectNameData>(DIALOG_DATA);

  private readonly project = this.data.project;
  protected readonly subtitle = `${this.project.code} · ${this.project.clientName}`;
  protected readonly model = signal({ name: this.project.name ?? '' });
  protected readonly fields = form(this.model);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly touched = signal(false);

  private readonly next = computed(() => this.model().name.trim() || null);
  protected readonly tooLong = computed(() => v2ProjectNameTooLong(this.model().name));
  protected readonly changed = computed(() => this.next() !== this.project.name);

  protected async save(): Promise<void> {
    if (this.saving() || this.tooLong()) return;
    if (!this.changed()) {
      this.dialogRef.close(null);
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      this.dialogRef.close(
        await this.projects.updateDetails(this.project.id, { name: this.next() }),
      );
    } catch (error) {
      this.error.set(
        this.i18n.localizeError(error instanceof Error ? error.message : 'error.actionFailed'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
