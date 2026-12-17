import { Component, computed, inject, input } from '@angular/core';

import type { FinEntryListItem } from '@services/finance/finance.types';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinMobileLabels } from './fin-mobile-labels';

// Entry row of the phone lists (FIN-mobile-home "Last entries", FIN-entries-mobile): 36px icon
// circle, title + source · day, amount in mono and the status when it isn't verified. Opens the
// entry drawer.
@Component({
  selector: 'app-fin-mobile-row',
  imports: [FinIcon],
  template: `
    <button type="button" class="row" (click)="open()">
      <span class="icon"><app-fin-icon [name]="icon()" [size]="18" /></span>
      <span class="main">
        <span class="title">{{ title() }}</span>
        <span class="sub">{{ subtitle() }}</span>
      </span>
      <span class="end">
        <span class="amount" [class.is-transfer]="entry().type === 'transfer'">{{ amount() }}</span>
        @if (status(); as status) {
          <span class="status" [class.is-category]="entry().status === 'needs_category'">{{
            status
          }}</span>
        }
      </span>
    </button>
  `,
  styles: `
    @use '../../../../styles/v2/interactive';

    :host {
      display: block;
      border-bottom: 1px solid var(--v2-line-soft);
    }

    :host(:last-child) {
      border-bottom: 0;
    }

    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      box-sizing: border-box;
      width: 100%;
      min-height: 44px;
      padding: 12px 16px;
      border: 0;
      background: transparent;
      color: var(--v2-ink);
      font: inherit;
      text-align: left;
      cursor: pointer;

      @include interactive.states(ghost);
    }

    .icon {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: var(--v2-radius-pill);
      background: var(--v2-surface-sunk);
      color: var(--v2-ink-2);
    }

    .main {
      display: flex;
      flex-direction: column;
      flex-grow: 1;
      min-width: 0;
    }

    .title {
      overflow: hidden;
      font-size: 14px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sub {
      overflow: hidden;
      color: var(--v2-muted);
      font-size: 12px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .end {
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      align-items: flex-end;
      gap: 2px;
    }

    .amount {
      font-family: var(--v2-font-mono);
      font-variant-numeric: tabular-nums;
      font-weight: 500;
      white-space: nowrap;
    }

    .amount.is-transfer {
      color: var(--v2-ink-2);
    }

    .status {
      color: var(--v2-warning-ink);
      font-size: 11px;
    }

    .status.is-category {
      color: var(--v2-info-ink);
    }
  `,
})
export class FinMobileRow {
  private readonly labels = inject(FinMobileLabels);
  private readonly text = inject(FinText);
  private readonly launcher = inject(FinEntryLauncher);

  readonly entry = input.required<FinEntryListItem>();

  protected readonly icon = computed(() => this.labels.rowIcon(this.entry()));
  protected readonly title = computed(() => this.labels.rowTitle(this.entry()));
  protected readonly subtitle = computed(() => this.labels.rowSubtitle(this.entry()));
  protected readonly amount = computed(() => this.text.entryAmount(this.entry()));
  protected readonly status = computed(() => {
    const status = this.entry().status;
    return status === 'verified' ? null : this.text.status(status);
  });

  protected open(): void {
    void this.launcher.openDrawer(this.entry().id);
  }
}
