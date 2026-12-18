import { Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FinanceHttp } from '@services/finance/finance-http';
import { FinanceService } from '@services/finance/finance.service';
import type { FinBalance, FinEntryListItem } from '@services/finance/finance.types';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinEntryLauncher, finMobileSignal } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinMobileHome } from '../mobile/fin-mobile-home';
import { FinBalanceTile, type FinTileTone } from '../ui/fin-balance-tile';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinIcon, type FinIconName } from '../ui/fin-icon';
import { finSourceLook } from '../ui/fin-source-chip';
import { FinTypeTag } from '../ui/fin-type-tag';

interface FinTile {
  readonly id: string;
  readonly label: string;
  readonly amount: string;
  readonly caption: string;
  readonly icon: FinIconName;
  readonly color: string;
  readonly tone: FinTileTone;
  /** Where a click on the tile goes: cash → Cash box page, other accounts → filtered Entries. */
  readonly link: { readonly route: string; readonly query: Record<string, string> | null } | null;
}

/**
 * Finance Overview (Main, OverviewEmpty, OverviewMismatch boards): balance tiles, bank mismatch
 * alert, this month in / out / net and the last 10 entries. Phones get the mobile home instead.
 */
@Component({
  selector: 'app-fin-overview-page',
  imports: [
    RouterLink,
    TranslatePipe,
    V2Button,
    V2StatePanel,
    FinBalanceTile,
    FinFlowLine,
    FinIcon,
    FinTypeTag,
    FinMobileHome,
  ],
  templateUrl: './fin-overview-page.html',
  styleUrl: './fin-overview-page.scss',
  host: { '[class.is-mobile]': 'mobile()' },
})
export class FinOverviewPage {
  private readonly finance = inject(FinanceService);
  private readonly http = inject(FinanceHttp);
  protected readonly launcher = inject(FinEntryLauncher);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);
  protected readonly mobile = finMobileSignal();

  protected readonly overview = resource({
    params: () => (this.mobile() ? undefined : { v: this.http.changes() }),
    loader: () => this.finance.overview(),
  });
  protected readonly data = computed(() =>
    this.overview.hasValue() ? this.overview.value() : null,
  );

  protected readonly lastUpdated = computed(() => {
    const last = this.data()?.lastUpdated;
    const office = this.text.t('fin.common.warsaw');
    if (!last?.at) return this.text.t('fin.overview.neverUpdated', { office });
    const at = this.text.fullDateTime(last.at);
    return last.byName
      ? this.text.t('fin.overview.lastUpdated', { at, by: last.byName, office })
      : this.text.t('fin.overview.lastUpdatedNoBy', { at, office });
  });

  protected readonly mismatch = computed(
    () => this.data()?.balances.find((b) => b.kind === 'bank' && !!b.mismatchPln) ?? null,
  );

  protected readonly empty = computed(() => {
    const d = this.data();
    return !!d && d.recent.length === 0 && d.balances.every((b) => !b.balancePln);
  });

  protected readonly tiles = computed<readonly FinTile[]>(() => {
    const d = this.data();
    if (!d) return [];
    const tiles = d.balances
      .filter((b) => b.kind !== 'legacy' || b.balancePln !== 0)
      .filter(
        (b) => b.kind === 'bank' || b.kind === 'cash' || b.kind === 'credit' || b.kind === 'legacy',
      )
      .map((b) => this.tile(b));
    return [
      ...tiles,
      {
        id: 'total',
        label: this.text.t('fin.overview.total'),
        amount: this.text.money(d.totalAvailablePln, 'none'),
        caption: this.text.t('fin.overview.totalHint'),
        icon: 'wallet',
        color: 'var(--v2-ink-2)',
        tone: 'normal',
        link: null,
      },
    ];
  });

  protected readonly monthLabel = computed(() => {
    const month = this.data()?.month.month;
    return month ? this.text.month(month) : '';
  });

  private tile(b: FinBalance): FinTile {
    const account = this.session.accountById().get(b.accountId);
    const look = finSourceLook(account, false);
    const base = {
      id: b.accountId,
      label:
        b.kind === 'bank'
          ? `${this.text.t('fin.account.bank')} · ${b.name}`
          : this.text.accountLong(account) || b.name,
      icon: look.icon,
      color: look.color,
      link:
        b.kind === 'cash'
          ? { route: '/finance/cash', query: null }
          : { route: '/finance/entries', query: { accountId: b.accountId, all: '1' } },
    };
    if (b.kind === 'bank' && b.mismatchPln) {
      return {
        ...base,
        amount: this.text.money(b.balancePln, 'none'),
        caption: this.text.t('fin.overview.statementSays', {
          amount: this.text.money(b.statementBalance ?? 0, 'none'),
        }),
        tone: 'warning',
      };
    }
    if (b.kind === 'credit') {
      return {
        ...base,
        amount: this.text.money(b.balancePln),
        caption: b.balancePln
          ? `${this.text.t('fin.overview.creditUsed')} ${this.text.money(-b.balancePln, 'none')}`
          : this.text.t('fin.overview.noCredit'),
        tone: b.balancePln ? 'normal' : 'muted',
      };
    }
    if (b.kind === 'legacy') {
      return {
        ...base,
        amount: this.text.money(b.balancePln),
        caption: this.text.t('fin.overview.legacyHint'),
        tone: 'muted',
      };
    }
    return {
      ...base,
      amount: this.text.money(b.balancePln, 'none'),
      caption: this.caption(b),
      tone: 'normal',
    };
  }

  /** Bank: statement + import time; cash: last entry + count date (server subtitle is English). */
  private caption(b: FinBalance): string {
    if (b.kind === 'bank' && b.importedAt) {
      const at = this.text.dateTime(b.importedAt);
      return b.statementDate
        ? this.text.t('fin.overview.capStatement', { date: this.text.date(b.statementDate), at })
        : this.text.t('fin.overview.capImported', { at });
    }
    const parts: string[] = [];
    if (b.lastEntryAt) {
      parts.push(
        this.text.t('fin.overview.capLastEntry', { at: this.text.dateTime(b.lastEntryAt) }),
      );
    }
    if (b.kind === 'cash' && b.countedAt) {
      parts.push(this.text.t('fin.overview.capCounted', { date: this.text.day(b.countedAt) }));
    }
    return parts.join(' · ') || this.text.t('fin.overview.capNothing');
  }

  protected entryClass(entry: FinEntryListItem): string {
    if (entry.type === 'transfer') return 'amt amt--move';
    return entry.signedPln < 0 ? 'amt' : 'amt amt--in';
  }

  protected retry(): void {
    this.overview.reload();
  }
}
