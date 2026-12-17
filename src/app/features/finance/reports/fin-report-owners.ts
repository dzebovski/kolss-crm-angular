import { Component, computed, inject, input, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finEur, finMoney, finRate, roundMoney } from '@domain/finance/fin-money';
import {
  finLeaderOf,
  finNum,
  finOwnerBarPercent,
  finOwnerRows,
} from '@domain/finance/fin-reports-calc';
import { finMonthRange } from '@domain/finance/fin-reports-period';
import { FinanceService } from '@services/finance/finance.service';
import type { FinEntryListItem } from '@services/finance/finance.types';
import { FinReportsService } from '@services/finance/fin-reports.service';
import type {
  FinOwnerKey,
  FinOwnersReport,
  FinReportQuery,
} from '@services/finance/fin-reports.types';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinIcon } from '../ui/fin-icon';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinReportState } from './fin-report-state';

export type FinCurrencyMode = 'both' | 'pln' | 'eur';

interface Figure {
  readonly main: string;
  readonly sub: string;
}

interface CardLine {
  readonly label: string;
  readonly value: Figure;
}

const ENTRIES_LIMIT = 200;

/** Owners report (board ReportOwners): owner cards, difference bar, months, owner entries. */
@Component({
  selector: 'app-fin-report-owners',
  imports: [FinFlowLine, FinIcon, FinReportState, FinStatusBadge, RouterLink, TranslatePipe],
  templateUrl: './fin-report-owners.html',
  styleUrl: './fin-report-owners.scss',
})
export class FinReportOwners {
  private readonly reports = inject(FinReportsService);
  private readonly finance = inject(FinanceService);
  private readonly session = inject(FinSession);
  private readonly launcher = inject(FinEntryLauncher);
  protected readonly text = inject(FinText);

  readonly query = input.required<FinReportQuery>();
  readonly currency = input<FinCurrencyMode>('both');

  protected readonly owners = ['nick', 'banaszek'] as const;

  protected readonly report = resource({
    params: () => ({ query: this.query(), v: this.reports.changes() }),
    loader: ({ params }) => this.reports.report('owners', params.query),
  });

  private readonly ownerAccounts = computed(() =>
    this.session.accounts().filter((a) => a.kind === 'owner'),
  );

  protected readonly entries = resource({
    params: () => {
      const ids = this.ownerAccounts().map((a) => a.id);
      if (!ids.length) return undefined;
      return { ids, query: this.query(), v: this.reports.changes() };
    },
    loader: ({ params }) =>
      this.finance.entries({
        from: params.query.from ?? undefined,
        to: params.query.to ?? undefined,
        accountId: params.ids,
        type: ['contribution', 'expense'],
        limit: ENTRIES_LIMIT,
      }),
  });

  protected readonly data = computed<FinOwnersReport | null>(() =>
    this.report.hasValue() ? this.report.value() : null,
  );

  protected readonly rows = computed(() => {
    const data = this.data();
    return data ? finOwnerRows(data.months, data.from, data.to) : [];
  });

  protected readonly barPercent = computed(() => {
    const data = this.data();
    return data ? finOwnerBarPercent(data.nick.pln, data.banaszek.pln) : 0;
  });

  protected readonly cards = computed(() => {
    const data = this.data();
    if (!data) return [];
    const kind = (key: string) => data.byKind?.[key] ?? 0;
    const eurOf = (pln: number) => roundMoney(pln / (data.eurRate || 4.44));
    return (['nick', 'banaszek'] as const).map((owner) => {
      const lines: CardLine[] = [
        {
          label: this.text.t('fin.reports.owners.contributions'),
          value: this.figure(kind(`${owner}_contribution`), eurOf(kind(`${owner}_contribution`))),
        },
        {
          label: this.text.t('fin.reports.owners.pocket'),
          value: this.figure(kind(`${owner}_expense`), eurOf(kind(`${owner}_expense`))),
        },
      ];
      for (const p of data.byPerson) {
        if (p.owner !== owner || !p.name) continue;
        lines.push({ label: p.name, value: this.figure(p.pln, p.eur) });
      }
      return { owner, total: this.figure(data[owner].pln, data[owner].eur), lines };
    });
  });

  // ---- owner entries -------------------------------------------------------------------------

  protected readonly entryFilter = signal<string>('all');

  private readonly allEntries = computed<readonly FinEntryListItem[]>(() =>
    this.entries.hasValue() ? this.entries.value().items : [],
  );

  protected readonly hasMore = computed(
    () => this.entries.hasValue() && this.entries.value().nextCursor !== null,
  );

  protected readonly chips = computed(() => {
    const items = this.allEntries();
    const chips: { id: string; label: string; count: number; owner: FinOwnerKey | null }[] = [
      {
        id: 'all',
        label: this.text.t('fin.reports.owners.allOwners'),
        count: items.length,
        owner: null,
      },
    ];
    for (const owner of ['nick', 'banaszek'] as const) {
      chips.push({
        id: owner,
        label: this.ownerShort(owner),
        count: items.filter((e) => this.ownerOf(e) === owner).length,
        owner,
      });
    }
    const people = new Map<string, { label: string; count: number }>();
    for (const e of items) {
      if (!e.person) continue;
      const entry = people.get(e.person.id) ?? { label: e.person.name ?? '', count: 0 };
      entry.count += 1;
      people.set(e.person.id, entry);
    }
    for (const [id, p] of people) chips.push({ id: `person:${id}`, ...p, owner: null });
    return chips;
  });

  protected readonly shownEntries = computed(() => {
    const filter = this.entryFilter();
    const items = this.allEntries();
    if (filter === 'all') return items;
    if (filter.startsWith('person:')) return items.filter((e) => e.person?.id === filter.slice(7));
    return items.filter((e) => this.ownerOf(e) === filter);
  });

  protected readonly entriesTotal = computed(() => {
    let pln = 0;
    let eur = 0;
    for (const e of this.shownEntries()) {
      pln += e.amountPln;
      eur += e.currency === 'EUR' ? e.amount : e.amountPln / this.session.eurRate();
    }
    return this.figure(roundMoney(pln), roundMoney(eur));
  });

  // ---- helpers -------------------------------------------------------------------------------

  protected figure(pln: number, eur: number): Figure {
    switch (this.currency()) {
      case 'pln':
        return { main: finMoney(pln), sub: '' };
      case 'eur':
        return { main: finEur(eur), sub: '' };
      default:
        return { main: finMoney(pln), sub: finEur(eur) };
    }
  }

  protected ownerLabel(owner: FinOwnerKey): string {
    return this.text.t(
      owner === 'nick' ? 'fin.reports.owners.nick' : 'fin.reports.owners.banaszek',
    );
  }

  protected ownerShort(owner: FinOwnerKey): string {
    return this.text.t(
      owner === 'nick' ? 'fin.reports.owners.nickShort' : 'fin.reports.owners.banaszekShort',
    );
  }

  protected diffText(diff: number): string {
    const leader = finLeaderOf(diff);
    if (!leader) return this.text.t('fin.reports.owners.equal');
    return this.text.t('fin.reports.owners.diffValue', {
      owner: this.ownerShort(leader),
      amount: finMoney(Math.abs(diff)),
    });
  }

  protected barLabel(data: FinOwnersReport): string {
    if (!data.leader) return this.text.t('fin.reports.owners.barEqual');
    return this.text.t('fin.reports.owners.barLabel', {
      owner: this.ownerShort(data.leader),
      amount: finMoney(data.difference.pln),
    });
  }

  protected num(value: number): string {
    return finNum(value);
  }

  protected rateText(): string {
    return finRate(this.data()?.eurRate ?? this.session.eurRate());
  }

  protected ownerOf(entry: FinEntryListItem): FinOwnerKey {
    return entry.from?.code === 'owner_nick' ? 'nick' : 'banaszek';
  }

  protected entryOwner(entry: FinEntryListItem): string {
    const owner = this.ownerShort(this.ownerOf(entry));
    return entry.person ? `${owner} · ${entry.person.name}` : owner;
  }

  protected entryEur(entry: FinEntryListItem): string {
    if (entry.currency === 'EUR') {
      return this.text.t('fin.reports.owners.eurOriginal', {
        eur: finEur(entry.amount),
        rate: finRate(entry.rate),
      });
    }
    const rate = this.session.eurRate();
    return this.text.t('fin.reports.owners.approxEur', {
      eur: finEur(entry.amountPln / rate),
      rate: finRate(rate),
    });
  }

  protected money(value: number): string {
    return finMoney(value);
  }

  /** Entries link of one owner's month. */
  protected monthLink(owner: FinOwnerKey, month: string): Record<string, string> {
    const account = this.ownerAccounts().find((a) => a.code === `owner_${owner}`);
    return { ...finMonthRange(month), ...(account ? { accountId: account.id } : {}) };
  }

  protected openEntry(id: string): void {
    void this.launcher.openDrawer(id);
  }
}
