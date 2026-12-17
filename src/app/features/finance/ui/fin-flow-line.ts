import { Component, computed, inject, input } from '@angular/core';

import type { FinEntryListItem } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinCategoryTag } from './fin-category-tag';
import { FinIcon } from './fin-icon';
import { FinSourceChip } from './fin-source-chip';

// Money-flow line (FIN-components): source → destination · person, used in every list.
// Expense → category tag; contribution / income / transfer → account chip; income shows the
// project after the dot, an imported line its counterparty when no person is linked.
@Component({
  selector: 'app-fin-flow-line',
  imports: [FinCategoryTag, FinIcon, FinSourceChip],
  template: `
    <app-fin-source-chip [account]="from()" [size]="size()" />
    @if (showTo()) {
      <app-fin-icon class="arrow" name="arrow" [size]="14" />
      @if (entry().type === 'expense') {
        <app-fin-category-tag [category]="category()" />
      } @else {
        <app-fin-source-chip [account]="to()" [size]="size()" />
      }
    }
    @if (who(); as name) {
      <span class="sep">·</span><span class="who">{{ name }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      white-space: nowrap;
    }

    .arrow {
      color: var(--v2-subtle);
    }

    .sep {
      color: var(--v2-muted);
    }

    .who {
      overflow: hidden;
      color: var(--v2-ink-2);
      text-overflow: ellipsis;
    }
  `,
})
export class FinFlowLine {
  private readonly session = inject(FinSession);

  readonly entry = input.required<FinEntryListItem>();
  readonly size = input<'sm' | 'md'>('sm');
  /** Hide the "· person" part (e.g. when a Person column follows). */
  readonly showPerson = input(true);

  protected readonly from = computed(() => {
    const e = this.entry();
    // Adjustments sit on one account (from or to); income comes from a client (null).
    const id = e.fromAccountId ?? (e.type === 'adjustment' ? e.toAccountId : null);
    return id ? this.session.accountById().get(id) : null;
  });
  protected readonly to = computed(() => {
    const id = this.entry().toAccountId;
    return id ? this.session.accountById().get(id) : null;
  });
  protected readonly showTo = computed(() => this.entry().type !== 'adjustment');
  protected readonly category = computed(() => {
    const id = this.entry().categoryId;
    return id ? this.session.categoryById().get(id) : null;
  });
  protected readonly who = computed(() => {
    if (!this.showPerson()) return '';
    const e = this.entry();
    const person = e.personId ? this.session.personById().get(e.personId)?.name : null;
    if (person) return person;
    if (e.counterparty) return e.counterparty;
    if (e.type === 'income' && e.projectId) {
      return this.session.projectById().get(e.projectId)?.name ?? '';
    }
    return '';
  });
}
