import { Component, inject, input } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { FinEntryListItem } from '@services/finance/finance.types';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinTypeTag } from '../ui/fin-type-tag';

// Entries tab of a project (FIN-project board): compact table, a row opens the entry drawer.
@Component({
  selector: 'app-fin-project-entries',
  imports: [TranslatePipe, V2StatePanel, FinFlowLine, FinStatusBadge, FinTypeTag],
  templateUrl: './fin-project-entries.html',
  styleUrl: './fin-project-entries.scss',
})
export class FinProjectEntries {
  private readonly launcher = inject(FinEntryLauncher);
  private readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  readonly entries = input.required<readonly FinEntryListItem[]>();

  protected categoryLabel(entry: FinEntryListItem): string {
    const id = entry.category?.id;
    return id ? this.text.categoryName(this.session.categoryById().get(id)) : '';
  }

  protected openEntry(entry: FinEntryListItem): void {
    void this.launcher.openDrawer(entry.id);
  }
}
