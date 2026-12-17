import { Component, computed, inject, input } from '@angular/core';

import type { FinEntryStatus } from '@services/finance/finance.types';
import { FinText } from '../fin-text';

const DOT: Record<FinEntryStatus | 'deleted', string> = {
  to_verify: 'var(--v2-status-thinking)',
  verified: 'var(--v2-status-success)',
  needs_category: 'var(--v2-status-later)',
  deleted: 'var(--v2-faint)',
};

// Status badge (FIN-components): dot + word in an outlined pill; Deleted is struck through.
@Component({
  selector: 'app-fin-status-badge',
  host: { '[class.is-deleted]': "status() === 'deleted'" },
  template: `<span class="dot" [style.background]="dot()" aria-hidden="true"></span>{{ label() }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      height: 24px;
      padding: 0 9px;
      background: var(--v2-surface);
      border: 1px solid var(--v2-line-strong);
      border-radius: var(--v2-radius-pill);
      color: var(--v2-ink);
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
    }

    :host(.is-deleted) {
      color: var(--v2-muted);
      text-decoration: line-through;
    }

    .dot {
      flex-shrink: 0;
      width: 8px;
      height: 8px;
      border-radius: var(--v2-radius-pill);
    }
  `,
})
export class FinStatusBadge {
  private readonly text = inject(FinText);
  readonly status = input.required<FinEntryStatus | 'deleted'>();
  protected readonly dot = computed(() => DOT[this.status()]);
  protected readonly label = computed(() => this.text.status(this.status()));
}
