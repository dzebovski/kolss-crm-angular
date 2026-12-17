import { Component, computed, inject, input } from '@angular/core';

import type { FinEntryType } from '@services/finance/finance.types';
import { FinText } from '../fin-text';

// Type badge (FIN-components): tinted tag — Expense neutral, Contribution visit, Income done,
// Transfer progress, Adjustment task.
@Component({
  selector: 'app-fin-type-tag',
  host: { '[attr.data-type]': 'type()' },
  template: `{{ label() }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
      height: 22px;
      padding: 0 8px;
      border-radius: var(--v2-radius-pill);
      background: var(--v2-surface-sunk);
      color: var(--v2-ink-2);
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
    }

    :host([data-type='contribution']) {
      background: var(--v2-calendar-bg);
      color: var(--v2-calendar-ink);
    }

    :host([data-type='income']) {
      background: var(--v2-success-bg);
      color: var(--v2-success-ink);
    }

    :host([data-type='transfer']) {
      background: var(--v2-info-bg);
      color: var(--v2-info-ink);
    }

    :host([data-type='adjustment']) {
      background: var(--v2-event-task-bg);
      color: var(--v2-event-task-ink);
    }
  `,
})
export class FinTypeTag {
  private readonly text = inject(FinText);
  readonly type = input.required<FinEntryType>();
  protected readonly label = computed(() => this.text.type(this.type()));
}
