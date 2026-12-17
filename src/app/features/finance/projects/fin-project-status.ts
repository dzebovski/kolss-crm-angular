import { Component, computed, input } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { MessageKey } from '@core/i18n/messages';
import type { FinProjectStatus } from '@services/finance/finance.types';

const DOT: Record<FinProjectStatus, string> = {
  active: 'var(--v2-status-success)',
  done: 'var(--v2-status-later)',
  archived: 'var(--v2-faint)',
};

// Project status (FIN-projects board): k-status pill, dot + word.
@Component({
  selector: 'app-fin-project-status',
  imports: [TranslatePipe],
  template: `<span class="dot" [style.background]="dot()" aria-hidden="true"></span
    >{{ key() | translate }}`,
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
      vertical-align: middle;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: var(--v2-radius-pill);
    }
  `,
})
export class FinProjectStatusPill {
  readonly status = input.required<FinProjectStatus>();

  protected readonly dot = computed(() => DOT[this.status()]);
  protected readonly key = computed(() => `fin.projects.status.${this.status()}` as MessageKey);
}
