import { Component, input } from '@angular/core';

import { FinIcon, type FinIconName } from './fin-icon';

export type FinTileTone = 'normal' | 'muted' | 'warning';

// Balance tile (FIN-components): icon + label, 28px mono amount, caption. `muted` (Credit 0,
// Unspecified) = sunk fill and muted amount; `warning` = red border and red caption.
@Component({
  selector: 'app-fin-balance-tile',
  imports: [FinIcon],
  host: { '[attr.data-tone]': 'tone()', '[class.is-linked]': 'linked()' },
  template: `
    <div class="head">
      @if (icon(); as name) {
        <app-fin-icon [name]="name" [size]="18" [style.color]="iconColor()" />
      }
      <span class="label">{{ label() }}</span>
      @if (linked()) {
        <app-fin-icon class="go" name="arrow" [size]="14" />
      }
    </div>
    <div class="amount">{{ amount() }}</div>
    <div class="caption">
      @if (tone() === 'warning') {
        <app-fin-icon name="alert" [size]="14" />
      }
      <span>{{ caption() }}</span>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-sizing: border-box;
      min-width: 0;
      padding: 18px 20px;
      background: var(--v2-surface);
      border: 1px solid var(--v2-line);
      border-radius: var(--v2-radius-lg);
    }

    :host([data-tone='muted']) {
      background: #fafaf8;
    }

    :host(.is-linked) {
      cursor: pointer;
      transition: border-color 120ms ease;
    }

    :host(.is-linked:hover) {
      border-color: var(--v2-ink-3, #b9b6ae);
    }

    .label {
      flex: 1 1 auto;
      min-width: 0;
    }

    .go {
      color: var(--v2-muted);
      transition: transform 120ms ease;
    }

    :host(.is-linked:hover) .go {
      color: var(--v2-ink);
      transform: translateX(2px);
    }

    :host([data-tone='warning']) {
      border-color: #f1c5c0;
    }

    .head {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--v2-ink-2);
      font-size: 13px;
      font-weight: 500;
    }

    .amount {
      overflow: hidden;
      color: var(--v2-ink);
      font-family: var(--v2-font-mono);
      font-size: 28px;
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.01em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    :host([data-tone='muted']) .amount {
      color: var(--v2-muted);
    }

    .caption {
      display: flex;
      gap: 6px;
      color: var(--v2-muted);
      font-size: 12px;
      line-height: 1.45;
    }

    :host([data-tone='warning']) .caption {
      color: var(--v2-danger);
    }
  `,
})
export class FinBalanceTile {
  readonly label = input.required<string>();
  readonly amount = input.required<string>();
  readonly caption = input('');
  readonly icon = input<FinIconName | null>(null);
  readonly iconColor = input('var(--v2-ink-2)');
  readonly tone = input<FinTileTone>('normal');
  /** Rendered inside a link: hover border and an arrow after the label. */
  readonly linked = input(false);
}
