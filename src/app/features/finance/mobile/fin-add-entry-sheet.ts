import { Dialog, type DialogRef } from '@angular/cdk/dialog';
import { Component } from '@angular/core';

import type { FinEntryListItem, FinTemplate } from '@services/finance/finance.types';

/** What opens the mobile Add entry sheet (all optional). */
export interface FinAddEntrySheetData {
  readonly template?: FinTemplate | null;
  readonly projectId?: string | null;
}

// TODO(finance): placeholder until the mobile sheet is built (AddEntryMobile board).
@Component({
  selector: 'app-fin-add-entry-sheet',
  template: '',
})
export class FinAddEntrySheet {}

/** Opens the full-screen mobile Add entry sheet; closes with the created entry or nothing. */
export function openFinAddEntrySheet(
  dialog: Dialog,
  data: FinAddEntrySheetData = {},
): DialogRef<FinEntryListItem, FinAddEntrySheet> {
  return dialog.open<FinEntryListItem, FinAddEntrySheetData, FinAddEntrySheet>(FinAddEntrySheet, {
    data,
  });
}
