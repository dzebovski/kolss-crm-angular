import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Component, inject, input, output, Service } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FinIcon } from './fin-icon';

const TOAST_MS = 6000;

// Toast (FIN-components "Toasts"): ink bar at the bottom, check icon, text, optional Undo
// (outlined on ink), 6 s. Renders in the CDK overlay so it outlives the dialog that raised it.
@Component({
  selector: 'app-fin-toast',
  imports: [FinIcon, TranslatePipe],
  host: { role: 'status', 'aria-live': 'polite' },
  template: `
    <app-fin-icon name="check" [size]="16" />
    <span class="text">{{ message() }}</span>
    @if (undoable()) {
      <button type="button" (click)="undo.emit()">{{ 'fin.common.undo' | translate }}</button>
    }
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: calc(100vw - 32px);
      box-sizing: border-box;
      padding: 10px 8px 10px 14px;
      background: #17171a;
      color: #ffffff;
      border-radius: 12px;
      font-family: 'Onest Variable', 'Onest', system-ui, sans-serif;
      font-size: 14px;
      box-shadow: 0 12px 32px rgba(23, 23, 26, 0.24);
    }

    .text {
      min-width: 0;
      padding-right: 6px;
    }

    button {
      flex-shrink: 0;
      height: 30px;
      padding: 0 10px;
      border: 1px solid #55554f;
      border-radius: 6px;
      background: transparent;
      color: #ffffff;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    button:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    button:focus-visible {
      outline: 2px solid #ffffff;
      outline-offset: 2px;
    }
  `,
})
export class FinToast {
  readonly message = input.required<string>();
  readonly undoable = input(false);
  readonly undo = output<void>();
}

@Service()
export class FinToastService {
  private readonly overlay = inject(Overlay);
  private ref: OverlayRef | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** One toast at a time. With `onUndo` the toast shows Undo; pressing it closes the toast. */
  show(message: string, onUndo?: () => void): void {
    this.dismiss();
    const ref = this.overlay.create({
      positionStrategy: this.overlay.position().global().centerHorizontally().bottom('24px'),
    });
    const component = ref.attach(new ComponentPortal(FinToast));
    component.setInput('message', message);
    component.setInput('undoable', !!onUndo);
    if (onUndo) {
      component.instance.undo.subscribe(() => {
        this.dismiss();
        onUndo();
      });
    }
    this.ref = ref;
    this.timer = setTimeout(() => this.dismiss(), TOAST_MS);
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.ref?.dispose();
    this.ref = null;
  }
}
