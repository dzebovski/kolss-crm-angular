import { Component } from '@angular/core';

export interface FinEntryDialogData {
  readonly entryId?: string | null;
  readonly type?: import('@services/finance/finance.types').FinEntryType;
  readonly projectId?: string | null;
}

// TODO(finance): placeholder.
@Component({ selector: 'app-fin-entry-dialog', template: '' })
export class FinEntryDialog {}
