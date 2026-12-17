import { Component, input, output } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';

// Loading skeleton / error / empty state of one report (shared by the five report views).
@Component({
  selector: 'app-fin-report-state',
  imports: [TranslatePipe, V2Button, V2StatePanel],
  template: `
    @switch (state()) {
      @case ('loading') {
        <div class="skeleton" aria-busy="true" [attr.aria-label]="'fin.reports.period' | translate">
          @for (row of rows; track row) {
            <span class="skeleton__bar" [style.width.%]="row"></span>
          }
        </div>
      }
      @case ('error') {
        <app-v2-state-panel
          tone="error"
          icon="alert"
          [title]="'fin.error.loadTitle' | translate"
          [hint]="'fin.error.loadHint' | translate"
        >
          <button appV2Button type="button" (click)="retry.emit()">
            {{ 'fin.common.retry' | translate }}
          </button>
        </app-v2-state-panel>
      }
      @case ('empty') {
        <app-v2-state-panel
          tone="empty"
          icon="search"
          [title]="emptyTitle() || ('fin.reports.emptyTitle' | translate)"
          [hint]="emptyHint() || ('fin.reports.emptyHint' | translate)"
        />
      }
    }
  `,
  styles: `
    @use '../ui/fin';

    @include fin.skeleton-keyframes;

    .skeleton {
      @include fin.card;

      display: flex;
      flex-direction: column;
      gap: 18px;
      padding: 24px 20px;
    }

    .skeleton__bar {
      @include fin.skeleton;
    }
  `,
})
export class FinReportState {
  readonly state = input.required<'loading' | 'error' | 'empty'>();
  readonly emptyTitle = input('');
  readonly emptyHint = input('');
  readonly retry = output();

  protected readonly rows = [38, 92, 84, 88, 70, 80];
}
