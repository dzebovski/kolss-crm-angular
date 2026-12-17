import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finDefaultImportSelection,
  finImportCounts,
  finImportLineState,
  finImportTouchesClosedMonth,
  finLastImport,
  finUndoableImportId,
  type FinImportFilter,
} from '@domain/finance/fin-admin';
import { finCheckImport } from '@domain/finance/fin-file-rules';
import { FinAdminService } from '@services/finance/fin-admin.service';
import type { FinImport, FinImportLine, FinImportPreview } from '@services/finance/fin-admin.types';
import { FinanceService } from '@services/finance/finance.service';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { finAdminPlural } from './fin-admin-plural';

type Phase = 'idle' | 'uploading' | 'reading' | 'ready' | 'importing';

const FILTERS: readonly FinImportFilter[] = ['all', 'new', 'match', 'duplicate'];

// Bank import (BankImport.dc.html, manager+): 1 statement file (CSV ≤ 1 MB, two-step upload
// with purpose `import`) → 2 preview (new / match / duplicate, tick lines) → import → history
// with "Undo last import" (last only, not when its month is closed).
@Component({
  selector: 'app-fin-import-page',
  imports: [FinIcon, RouterLink, TranslatePipe, V2Button, V2StatePanel],
  templateUrl: './fin-import-page.html',
  styleUrl: './fin-import-page.scss',
})
export class FinImportPage {
  private readonly admin = inject(FinAdminService);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly filters = FILTERS;
  protected readonly bankAccounts = computed(() =>
    this.session
      .accounts()
      .filter((a) => a.kind === 'bank' && a.isActive)
      .sort((a, b) => a.sort - b.sort),
  );
  protected readonly accountId = linkedSignal(() => this.bankAccounts()[0]?.id ?? '');

  protected readonly phase = signal<Phase>('idle');
  protected readonly progress = signal(0);
  protected readonly error = signal('');
  protected readonly fileName = signal('');
  protected readonly preview = signal<FinImportPreview | null>(null);
  protected readonly filter = signal<FinImportFilter>('all');
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly confirmUndo = signal(false);
  protected readonly undoing = signal(false);

  protected readonly history = resource({
    params: () => ({ v: this.admin.changes() }),
    loader: () => this.admin.imports(),
  });
  protected readonly imports = computed<readonly FinImport[]>(() =>
    this.history.hasValue() ? this.history.value() : [],
  );
  protected readonly lastImport = computed(() => finLastImport(this.imports()));
  protected readonly undoableId = computed(() =>
    finUndoableImportId(this.imports(), this.session.closedMonths()),
  );

  protected readonly lines = computed(() => this.preview()?.lines ?? []);
  protected readonly counts = computed(() => finImportCounts(this.lines()));
  protected readonly visibleLines = computed(() => {
    const filter = this.filter();
    return filter === 'all'
      ? this.lines()
      : this.lines().filter((l) => finImportLineState(l) === filter);
  });
  protected readonly selectedCount = computed(
    () => this.lines().filter((l) => !l.duplicate && this.selected().has(l.id)).length,
  );
  protected readonly busy = computed(() => this.phase() !== 'idle' && this.phase() !== 'ready');

  protected readonly accountName = computed(
    () => this.session.accountById().get(this.accountId())?.name ?? '',
  );

  protected filterLabel(filter: FinImportFilter): string {
    return this.text.t(`fin.admin.import.filter.${filter}` as MessageKey);
  }

  protected stateOf(line: FinImportLine): ReturnType<typeof finImportLineState> {
    return finImportLineState(line);
  }

  protected submitLabel(): string {
    return finAdminPlural(this.text, 'fin.admin.import.submit', this.selectedCount());
  }

  protected period(from: string | null, to: string | null): string {
    if (!from && !to) return '—';
    if (!from || !to || from === to) return this.text.date((from ?? to) as string);
    if (from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01') && this.isMonthEnd(to)) {
      return this.text.month(from);
    }
    return `${this.text.day(from)} – ${this.text.date(to)}`;
  }

  private isMonthEnd(day: string): boolean {
    const d = new Date(`${day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.getUTCDate() === 1;
  }

  protected matchText(line: FinImportLine): string {
    const e = line.matchEntry;
    if (!e) return this.text.t('fin.admin.import.matchesAny');
    const parts = [`${this.text.type(e.type)} ${this.text.day(e.occurredOn)}`];
    if (e.type === 'transfer' && e.from && e.to) {
      parts.push(`${e.from.name} → ${e.to.name}`);
    } else if (e.category) {
      parts.push(this.text.categoryName(this.session.categoryById().get(e.category.id)));
    } else if (e.type === 'contribution' && e.from) {
      parts.push(e.from.name);
    }
    if (e.person?.name) parts.push(e.person.name);
    return this.text.t('fin.admin.import.matches', { what: parts.filter(Boolean).join(' · ') });
  }

  protected duplicateText(line: FinImportLine): string {
    return line.duplicateImportedAt
      ? this.text.t('fin.admin.import.duplicateOf', {
          date: this.text.day(line.duplicateImportedAt),
        })
      : this.text.t('fin.admin.import.duplicateAny');
  }

  protected isClosed(item: FinImport): boolean {
    return finImportTouchesClosedMonth(item, this.session.closedMonths());
  }

  protected toggle(line: FinImportLine, checked: boolean): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (checked) next.add(line.id);
      else next.delete(line.id);
      return next;
    });
  }

  protected async pick(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy()) return;
    this.error.set('');
    const check = finCheckImport(file);
    if (check === 'type') {
      this.error.set(this.text.t('fin.error.fin_import_format'));
      return;
    }
    if (check === 'too_large') {
      this.error.set(this.text.t('fin.error.fin_file_too_large'));
      return;
    }
    const accountId = this.accountId();
    if (!accountId) return;
    this.preview.set(null);
    this.fileName.set(file.name);
    this.progress.set(0);
    this.phase.set('uploading');
    try {
      // Browsers report CSV as "" or application/vnd.ms-excel; the API accepts text/csv.
      const csv = new File([file], file.name, { type: 'text/csv' });
      const uploaded = await this.finance.uploadFile(csv, 'import', null, (n) =>
        this.progress.set(n),
      );
      this.phase.set('reading');
      const preview = await this.admin.preview({ fileId: uploaded.id, accountId });
      this.preview.set(preview);
      this.selected.set(finDefaultImportSelection(preview.lines));
      this.filter.set('all');
      this.phase.set('ready');
      if (!preview.lines.length) this.error.set(this.text.t('fin.admin.import.noLines'));
    } catch (error) {
      this.phase.set('idle');
      this.fileName.set('');
      this.error.set(this.text.error(error));
    }
  }

  protected cancel(): void {
    this.preview.set(null);
    this.fileName.set('');
    this.error.set('');
    this.phase.set('idle');
  }

  protected async commit(): Promise<void> {
    const preview = this.preview();
    if (!preview || this.busy() || !this.selectedCount()) return;
    const ids = preview.lines.filter((l) => !l.duplicate && this.selected().has(l.id));
    this.phase.set('importing');
    this.error.set('');
    try {
      const result = await this.admin.commitImport({
        fileId: preview.fileId,
        accountId: preview.accountId,
        lineIds: ids.map((l) => l.id),
      });
      this.toast.show(
        this.text.t('fin.admin.import.done', {
          n: result.linesImported + result.linesMatched,
          duplicates: result.linesDuplicate,
        }),
      );
      this.cancel();
    } catch (error) {
      this.phase.set('ready');
      this.error.set(this.text.error(error));
    }
  }

  protected async undo(item: FinImport): Promise<void> {
    if (this.undoing()) return;
    this.undoing.set(true);
    try {
      await this.admin.undoImport(item.id);
      this.toast.show(this.text.t('fin.admin.import.undone'));
      this.confirmUndo.set(false);
    } catch (error) {
      this.error.set(this.text.error(error));
    } finally {
      this.undoing.set(false);
    }
  }
}
