import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FIN_MINUS, finDigits, finEur } from '@domain/finance/fin-money';
import {
  FIN_PROJECT_VISIBLE_STATUSES,
  finProjectStatusCounts,
  finProjectsTotals,
  finValueMinusSpent,
} from '@domain/finance/fin-projects-rules';
import type { FinProjectStatus } from '@services/finance/finance.types';
import type { FinProject, FinProjectDetail } from '@services/finance/fin-projects.types';
import { FinProjectsService } from '@services/finance/fin-projects.service';
import { V2DialogService } from '../../v2/ui/dialog/v2-dialog.service';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinProjectDialog, type FinProjectDialogData } from './fin-project-dialog';
import { FinProjectStatusPill } from './fin-project-status';

// Projects list (FIN-projects board): status chips with counts, table of projects with
// contract value, received, spent, value − spent and last entry, totals in the footer.
// Managers create projects ("New project" popup); everyone with finance access reads.
@Component({
  selector: 'app-fin-projects-page',
  imports: [TranslatePipe, RouterLink, V2Button, V2StatePanel, FinIcon, FinProjectStatusPill],
  templateUrl: './fin-projects-page.html',
  styleUrl: './fin-projects-page.scss',
})
export class FinProjectsPage {
  private readonly service = inject(FinProjectsService);
  private readonly dialogs = inject(V2DialogService);
  private readonly router = inject(Router);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly statuses = FIN_PROJECT_VISIBLE_STATUSES;
  protected readonly status = signal<FinProjectStatus>('active');
  protected readonly skeletonRows = [0, 1, 2];

  /** Every status in one request: the chips need all counts. */
  protected readonly list = resource({
    params: () => ({ v: this.service.changes() }),
    loader: () => this.service.list(),
  });

  /** Last loaded list, kept while a refetch after a save runs (no flash to skeleton). */
  private readonly items = linkedSignal<
    readonly FinProject[] | undefined,
    readonly FinProject[] | undefined
  >({
    source: () => (this.list.hasValue() ? this.list.value().items : undefined),
    computation: (items, previous) => items ?? previous?.value,
  });

  protected readonly loaded = computed(() => this.items() !== undefined);
  protected readonly failed = computed(() => !this.loaded() && this.list.status() === 'error');
  protected readonly counts = computed(() => finProjectStatusCounts(this.items() ?? []));
  protected readonly rows = computed(() =>
    (this.items() ?? []).filter((p) => p.status === this.status()),
  );
  protected readonly totals = computed(() => finProjectsTotals(this.rows()));

  protected statusKey(status: FinProjectStatus): MessageKey {
    return `fin.projects.status.${status}`;
  }

  /** Table figure without the currency (`42 000,00`, `−1 200,00`). */
  protected num(value: number): string {
    return (value < 0 ? FIN_MINUS : '') + finDigits(value);
  }

  protected eur(value: number): string {
    return finEur(value);
  }

  protected valueMinusSpent(p: FinProject): number {
    return finValueMinusSpent(p);
  }

  protected reload(): void {
    this.list.reload();
  }

  protected async create(): Promise<void> {
    const ref = this.dialogs.open<FinProjectDetail, FinProjectDialogData>(FinProjectDialog, {
      project: null,
    });
    const detail = await firstValueFrom(ref.closed);
    if (detail) await this.router.navigate(['/finance/projects', detail.project.id]);
  }
}
