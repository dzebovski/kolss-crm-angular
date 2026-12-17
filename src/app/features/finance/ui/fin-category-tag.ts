import { Component, computed, inject, input } from '@angular/core';

import type { FinCategory } from '@services/finance/finance.types';
import { FinText } from '../fin-text';
import { FinIcon, finCategoryIcon } from './fin-icon';

// Category tag (FIN-components "Money-flow line"): icon + name in a neutral 24px tag; no
// category = "Needs category" with the alert icon.
@Component({
  selector: 'app-fin-category-tag',
  imports: [FinIcon],
  template: `<app-fin-icon [name]="icon()" [size]="14" />{{ label() }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      height: 24px;
      padding: 0 9px 0 7px;
      border-radius: var(--v2-radius-pill);
      background: var(--v2-surface-sunk);
      color: var(--v2-ink-2);
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
    }

    app-fin-icon {
      color: var(--v2-muted);
    }
  `,
})
export class FinCategoryTag {
  private readonly text = inject(FinText);
  readonly category = input<FinCategory | null | undefined>(null);

  protected readonly icon = computed(() => {
    const category = this.category();
    return category ? finCategoryIcon(category.code, category.icon) : 'alert';
  });
  protected readonly label = computed(() => {
    const category = this.category();
    return category ? this.text.categoryName(category) : this.text.t('fin.flow.needsCategory');
  });
}
