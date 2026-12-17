import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finMobileTemplates } from '@domain/finance/fin-mobile';
import { FinanceService } from '@services/finance/finance.service';
import type { FinBalance, FinTemplate } from '@services/finance/finance.types';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinMobileLabels } from './fin-mobile-labels';
import { FinMobileRow } from './fin-mobile-row';

const RECENT = 5;

/**
 * Phone home of Finance (FIN-mobile-home board, ≤ 600 px): Bank and Cash tiles, Credit and
 * Total, the big Add entry button, Repeat chips (last entries as templates) and the last 5
 * entries. Rendered by the overview page on a phone.
 */
@Component({
  selector: 'app-fin-mobile-home',
  imports: [TranslatePipe, RouterLink, FinIcon, FinMobileRow, V2StatePanel],
  templateUrl: './fin-mobile-home.html',
  styleUrl: './fin-mobile-home.scss',
})
export class FinMobileHome {
  private readonly finance = inject(FinanceService);
  private readonly session = inject(FinSession);
  private readonly launcher = inject(FinEntryLauncher);
  protected readonly text = inject(FinText);
  protected readonly labels = inject(FinMobileLabels);

  protected readonly overview = resource({
    params: () => ({ v: this.finance.changes() }),
    loader: () => this.finance.overview(),
  });

  protected readonly data = computed(() =>
    this.overview.hasValue() ? this.overview.value() : undefined,
  );

  private balance(kind: FinBalance['kind']): FinBalance | null {
    return this.data()?.balances.find((b) => b.kind === kind) ?? null;
  }

  protected readonly bank = computed(() => this.balance('bank'));
  protected readonly cash = computed(() => this.balance('cash'));
  protected readonly credit = computed(() => this.balance('credit'));
  protected readonly recent = computed(() => this.data()?.recent.slice(0, RECENT) ?? []);
  protected readonly templates = computed(() =>
    finMobileTemplates(this.session.value()?.templates ?? []).slice(0, RECENT),
  );

  protected readonly bankNote = computed(() => {
    const bank = this.bank();
    const day = bank?.statementDate ?? bank?.importedAt ?? null;
    return day
      ? this.text.t('fin.mobile.statement', { date: this.text.day(day) })
      : this.text.t('fin.mobile.noStatement');
  });

  protected readonly cashNote = computed(() => {
    const counted = this.cash()?.countedAt;
    return counted
      ? this.text.t('fin.mobile.counted', { date: this.text.day(counted) })
      : this.text.t('fin.mobile.notCounted');
  });

  protected add(template: FinTemplate | null = null): void {
    void this.launcher.openAdd({ template });
  }

  protected retry(): void {
    this.overview.reload();
  }
}
