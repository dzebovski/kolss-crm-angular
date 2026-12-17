import { Component, output } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { FinKeypadKey } from '@domain/finance/fin-mobile';
import { FinIcon } from '../ui/fin-icon';

const DIGITS: readonly FinKeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

// Amount keypad of FIN-add-entry-mobile: 3 × 4 grid of 48px white keys on #e6e5e1 — digits,
// decimal comma, 0 and backspace.
@Component({
  selector: 'app-fin-keypad',
  imports: [FinIcon, TranslatePipe],
  template: `
    @for (digit of digits; track digit) {
      <button type="button" (click)="press.emit(digit)">{{ digit }}</button>
    }
    <button
      type="button"
      [attr.aria-label]="'fin.mobile.decimalComma' | translate"
      (click)="press.emit(',')"
    >
      ,
    </button>
    <button type="button" (click)="press.emit('0')">0</button>
    <button
      type="button"
      [attr.aria-label]="'fin.mobile.deleteDigit' | translate"
      (click)="press.emit('del')"
    >
      <app-fin-icon name="back" [size]="22" />
    </button>
  `,
  styles: `
    @use '../../../../styles/v2/interactive';

    :host {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
      padding: 8px 8px calc(16px + env(safe-area-inset-bottom));
      background: var(--v2-line);
    }

    button {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 48px;
      border: 0;
      border-radius: var(--v2-radius-md);
      background: var(--v2-surface);
      box-shadow: var(--v2-shadow-control);
      color: var(--v2-ink);
      font-family: var(--v2-font-mono);
      font-size: 22px;
      font-weight: 500;
      cursor: pointer;
      touch-action: manipulation;

      @include interactive.states(surface);
    }
  `,
})
export class FinKeypad {
  protected readonly digits = DIGITS;
  readonly press = output<FinKeypadKey>();
}
