import { Component, computed, inject, input } from '@angular/core';

import type { FinAccount } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon, type FinIconName } from './fin-icon';

interface SourceLook {
  readonly icon: FinIconName;
  readonly color: string;
}

/** Colour + icon per money place (FIN-components "Source chip", board data `sourceColours`). */
export function finSourceLook(account: FinAccount | null | undefined, shared: boolean): SourceLook {
  switch (account?.kind) {
    case 'bank':
      return { icon: 'bank', color: 'var(--v2-status-later)' };
    case 'cash':
      return { icon: 'cash', color: 'var(--v2-status-success)' };
    case 'credit':
      return { icon: 'credit', color: 'var(--v2-status-installation)' };
    case 'owner':
      return shared
        ? { icon: 'owners', color: 'var(--v2-status-thinking)' }
        : { icon: 'owner', color: 'var(--v2-status-invited)' };
    case 'legacy':
      return { icon: 'legacy', color: 'var(--v2-faint)' };
    default:
      return { icon: 'client', color: 'var(--v2-muted)' };
  }
}

// Source chip (FIN-components): icon in the source colour + name in an outlined pill.
// `null` account = Client (income). `sm` = 24px (lists), `md` = 28px.
@Component({
  selector: 'app-fin-source-chip',
  imports: [FinIcon],
  host: { '[attr.data-size]': 'size()' },
  template: `<app-fin-icon [name]="look().icon" [size]="15" [style.color]="look().color" />{{
      label()
    }}`,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      height: 24px;
      padding: 0 9px 0 7px;
      background: var(--v2-surface);
      border: 1px solid var(--v2-line-strong);
      border-radius: var(--v2-radius-pill);
      color: var(--v2-ink);
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
    }

    :host([data-size='md']) {
      height: 28px;
      font-size: 13px;
    }
  `,
})
export class FinSourceChip {
  private readonly session = inject(FinSession);
  private readonly text = inject(FinText);

  readonly account = input<FinAccount | null | undefined>(null);
  readonly size = input<'sm' | 'md'>('sm');

  protected readonly look = computed(() =>
    finSourceLook(this.account(), this.session.isSharedOwner(this.account()?.id)),
  );
  protected readonly label = computed(() => this.text.accountShort(this.account()));
}
