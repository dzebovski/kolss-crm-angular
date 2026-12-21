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
 * links them with the bulk `set_project`, or skips them for this project (kept in the DB for
 * everyone, restorable from "Skipped · n"); nothing is linked automatically. Hidden when there is
 * nothing to suggest and nothing skipped.
 */
@Component({
  selector: 'app-fin-project-suggestions',
  imports: [TranslatePipe, V2Button, FinFlowLine, FinTypeTag],
  templateUrl: './fin-project-suggestions.html',
  styleUrl: './fin-project-suggestions.scss',
})
export class FinProjectSuggestions {
  readonly projectId = input.required<string>();

  private readonly projects = inject(FinProjectsService);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly launcher = inject(FinEntryLauncher);
  protected readonly text = inject(FinText);

  protected readonly open = signal(true);
  protected readonly busy = signal(false);
  /** Lists the entries skipped for this project instead of the suggestions. */
  protected readonly showSkipped = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  private readonly data = resource({
    params: () => ({
      id: this.projectId(),
      skipped: this.showSkipped(),
      v: this.projects.changes(),
    }),
    loader: ({ params }) => this.projects.suggestions(params.id, params.skipped),
  });
  protected readonly items = computed(() => (this.data.hasValue() ? this.data.value().items : []));
  protected readonly skippedCount = computed(() =>
    this.data.hasValue() ? (this.data.value().skippedCount ?? 0) : 0,
  );
  protected readonly visible = computed(
    () => this.showSkipped() || this.items().length > 0 || this.skippedCount() > 0,
  );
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

  protected setView(skipped: boolean): void {
    this.selected.set(new Set());
    this.showSkipped.set(skipped);
  }

  protected async skip(ids: readonly string[]): Promise<void> {
    await this.setSkips(ids, true, 'fin.projects.suggest.skippedDone');
  }

  protected async restore(id: string): Promise<void> {
    await this.setSkips([id], false, 'fin.projects.suggest.restored');
    if (this.items().length === 0) this.showSkipped.set(false);
  }

  private async setSkips(
    ids: readonly string[],
    skipped: boolean,
    done: 'fin.projects.suggest.skippedDone' | 'fin.projects.suggest.restored',
  ): Promise<void> {
    if (!ids.length || this.busy()) return;
    this.busy.set(true);
    try {
      const result = await this.projects.setSuggestionSkips(this.projectId(), ids, skipped);
      this.selected.update((set) => new Set([...set].filter((id) => !ids.includes(id))));
      this.toast.show(this.text.t(done, { n: result.changed }));
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async link(): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length || this.busy()) return;
    this.busy.set(true);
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
      this.busy.set(false);
    }
  }
}
