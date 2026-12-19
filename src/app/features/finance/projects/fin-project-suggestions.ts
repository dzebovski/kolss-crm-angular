import { Component, computed, inject, input, resource, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FinanceService } from '@services/finance/finance.service';
import { FinProjectsService } from '@services/finance/fin-projects.service';
import { V2Button } from '../../v2/ui/v2-button';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinText } from '../fin-text';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinToastService } from '../ui/fin-toast';
import { FinTypeTag } from '../ui/fin-type-tag';

/**
 * "Maybe belongs to this project" (F-D16): unlinked income / expense entries whose comment or
 * bank counterparty mentions the project, its CRM code or client. The manager ticks rows and
 * links them with the bulk `set_project`; nothing is linked automatically. Hidden when empty.
 */
@Component({
  selector: 'app-fin-project-suggestions',
  imports: [TranslatePipe, V2Button, FinFlowLine, FinTypeTag],
  template: `
    @if (items().length) {
      <section class="ps" [attr.aria-label]="'fin.projects.suggest.title' | translate">
        <div class="ps__head">
          <button
            type="button"
            class="ps__toggle"
            [attr.aria-expanded]="open()"
            (click)="open.set(!open())"
          >
            <b>{{ 'fin.projects.suggest.title' | translate }} · {{ items().length }}</b>
            <span class="ps__hint">{{ 'fin.projects.suggest.hint' | translate }}</span>
          </button>
          @if (open()) {
            <div class="ps__actions">
              <button type="button" appV2Button size="sm" (click)="toggleAll()">
                {{
                  (allSelected() ? 'fin.projects.suggest.none' : 'fin.projects.suggest.all')
                    | translate
                }}
              </button>
              <button
                type="button"
                appV2Button
                size="sm"
                variant="primary"
                [disabled]="!selected().size || linking()"
                (click)="link()"
              >
                {{ 'fin.projects.suggest.link' | translate: { n: selected().size } }}
              </button>
            </div>
          }
        </div>
        @if (open()) {
          <ul class="ps__list">
            @for (e of items(); track e.id) {
              <li class="ps__row">
                <input
                  type="checkbox"
                  [id]="'ps-' + e.id"
                  [checked]="selected().has(e.id)"
                  (change)="toggle(e.id)"
                />
                <label class="ps__date" [for]="'ps-' + e.id">{{ text.date(e.occurredOn) }}</label>
                <app-fin-type-tag [type]="e.type" />
                <span class="ps__body">
                  <app-fin-flow-line [entry]="e" />
                  <button type="button" class="ps__comment" (click)="launcher.openDrawer(e.id)">
                    {{ e.comment || e.counterparty || '—' }}
                  </button>
                </span>
                <span class="ps__amt">{{ text.entryAmount(e) }}</span>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
  styles: `
    @use '../ui/fin';

    .ps {
      @include fin.card;

      display: flex;
      flex-direction: column;
      padding: 0;
      border-color: var(--v2-status-progress, #c9d8f0);
    }

    .ps__head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 16px;
      padding: 12px 16px;
    }

    .ps__toggle {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--v2-ink);
      font: inherit;
      font-size: 14px;
      text-align: left;
      cursor: pointer;
    }

    .ps__hint {
      color: var(--v2-muted);
      font-size: 12px;
    }

    .ps__actions {
      display: flex;
      gap: 8px;
    }

    .ps__list {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: 0;
      border-top: 1px solid var(--v2-line-soft);
      list-style: none;
    }

    .ps__row {
      display: grid;
      grid-template-columns: auto 92px auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      border-bottom: 1px solid var(--v2-line-soft);
      font-size: 13px;

      &:last-child {
        border-bottom: 0;
      }
    }

    .ps__date {
      white-space: nowrap;
      cursor: pointer;
    }

    .ps__body {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .ps__comment {
      overflow: hidden;
      padding: 0;
      border: 0;
      background: none;
      color: var(--v2-muted);
      font: inherit;
      font-size: 12px;
      text-align: left;
      text-overflow: ellipsis;
      white-space: nowrap;
      cursor: pointer;

      &:hover {
        color: var(--v2-ink);
        text-decoration: underline;
      }
    }

    .ps__amt {
      @include fin.mono;

      white-space: nowrap;
    }
  `,
})
export class FinProjectSuggestions {
  readonly projectId = input.required<string>();

  private readonly projects = inject(FinProjectsService);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly launcher = inject(FinEntryLauncher);
  protected readonly text = inject(FinText);

  protected readonly open = signal(true);
  protected readonly linking = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  private readonly data = resource({
    params: () => ({ id: this.projectId(), v: this.projects.changes() }),
    loader: ({ params }) => this.projects.suggestions(params.id),
  });
  protected readonly items = computed(() => (this.data.hasValue() ? this.data.value().items : []));
  protected readonly allSelected = computed(
    () => this.items().length > 0 && this.items().every((e) => this.selected().has(e.id)),
  );

  protected toggle(id: string): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected toggleAll(): void {
    this.selected.set(this.allSelected() ? new Set() : new Set(this.items().map((e) => e.id)));
  }

  protected async link(): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length || this.linking()) return;
    this.linking.set(true);
    try {
      const result = await this.finance.bulk({
        ids,
        action: 'set_project',
        value: this.projectId(),
      });
      this.selected.set(new Set());
      this.toast.show(
        result.skipped
          ? this.text.t('fin.projects.suggest.linkedSkipped', {
              n: result.updated,
              skipped: result.skipped,
            })
          : this.text.t('fin.projects.suggest.linked', { n: result.updated }),
      );
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.linking.set(false);
    }
  }
}
