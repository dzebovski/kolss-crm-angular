import { Component, computed, ElementRef, inject, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import {
  finCategoriseReady,
  finCategoriseStart,
  finCounterpartyShort,
  finCounterpartySuggestions,
  finSameCounterpartyIds,
  type FinCategoriseDraft,
} from '@domain/finance/fin-admin';
import { FinanceService } from '@services/finance/finance.service';
import type { FinEntryListItem } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinIcon } from '../ui/fin-icon';
import { FinToastService } from '../ui/fin-toast';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { finAdminPlural } from './fin-admin-plural';

type Field = 'categoryId' | 'personId' | 'projectId';
type Edit = Partial<Pick<FinCategoriseDraft, Field | 'applyAll'>>;

const QUEUE_LIMIT = 200;

// Categorise queue (Categorise.dc.html, manager+): imported bank lines with status Needs
// category. Pick category / person / project inline; "Apply to all from …" copies the pick to
// the other lines of that counterparty; suggestions come from earlier categorised bank lines.
// Each line saves with PATCH /entries/{id} (version), which moves it to To verify.
@Component({
  selector: 'app-fin-categorise-page',
  imports: [FinIcon, RouterLink, TranslatePipe, V2Button, V2StatePanel],
  templateUrl: './fin-categorise-page.html',
  styleUrl: './fin-categorise-page.scss',
})
export class FinCategorisePage {
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly queue = resource({
    params: () => ({ v: this.finance.changes() }),
    loader: () => this.finance.entries({ status: ['needs_category'], limit: QUEUE_LIMIT }),
  });
  /** Earlier categorised bank lines: the source of "Suggested by counterparty". */
  private readonly done = resource({
    params: () => ({ v: this.finance.changes() }),
    loader: () =>
      this.finance.entries({ source: ['bank'], status: ['to_verify', 'verified'], limit: 200 }),
  });

  protected readonly rows = computed<readonly FinEntryListItem[]>(() =>
    this.queue.hasValue() ? this.queue.value().items.filter((e) => !e.deletedAt) : [],
  );
  protected readonly capped = computed(
    () => this.queue.hasValue() && !!this.queue.value().nextCursor,
  );
  private readonly suggestions = computed(() =>
    finCounterpartySuggestions(this.done.hasValue() ? this.done.value().items : []),
  );

  private readonly edits = signal<ReadonlyMap<string, Edit>>(new Map());
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly drafts = computed(() => {
    const map = new Map<string, FinCategoriseDraft>();
    for (const entry of this.rows()) {
      map.set(entry.id, {
        ...finCategoriseStart(entry, this.suggestions()),
        ...this.edits().get(entry.id),
      });
    }
    return map;
  });
  protected readonly ready = computed(() =>
    this.rows().filter((e) => {
      const d = this.drafts().get(e.id);
      return !!d && finCategoriseReady(e, d);
    }),
  );

  protected readonly people = computed(() =>
    this.session
      .people()
      .filter((p) => p.isActive)
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  protected categoriesFor(entry: FinEntryListItem) {
    const kind = entry.type === 'income' ? 'income' : 'expense';
    return this.session
      .categories()
      .filter((c) => c.kind === kind && c.isActive)
      .sort((a, b) => a.sort - b.sort);
  }

  protected countLabel(): string {
    return finAdminPlural(this.text, 'fin.admin.cat.count', this.rows().length);
  }

  protected saveLabel(): string {
    return finAdminPlural(this.text, 'fin.admin.cat.save', this.ready().length);
  }

  protected short(entry: FinEntryListItem): string {
    return finCounterpartyShort(entry.counterparty);
  }

  protected set(entry: FinEntryListItem, field: Field, value: string): void {
    const v = value || null;
    const draft = this.drafts().get(entry.id);
    const targets = [entry.id];
    if (draft?.applyAll && field !== 'projectId') {
      targets.push(...finSameCounterpartyIds(this.rows(), entry));
    }
    this.patchEdits(targets, { [field]: v });
  }

  protected setApplyAll(entry: FinEntryListItem, checked: boolean): void {
    this.patchEdits([entry.id], { applyAll: checked });
    if (!checked) return;
    // TODO(finance): the board says the pick is also remembered as a suggestion for future
    // imports; no API for that yet — suggestions come from earlier categorised lines.
    const draft = this.drafts().get(entry.id);
    if (!draft) return;
    this.patchEdits(finSameCounterpartyIds(this.rows(), entry), {
      categoryId: draft.categoryId,
      personId: draft.personId,
    });
  }

  private patchEdits(ids: readonly string[], patch: Edit): void {
    this.edits.update((map) => {
      const next = new Map(map);
      for (const id of ids) next.set(id, { ...next.get(id), ...patch });
      return next;
    });
  }

  protected skip(): void {
    void this.router.navigate(['/finance/overview']);
  }

  protected async saveAll(): Promise<void> {
    await this.save(this.ready());
  }

  private async save(entries: readonly FinEntryListItem[]): Promise<number> {
    if (this.saving() || !entries.length) return 0;
    this.saving.set(true);
    this.error.set('');
    let saved = 0;
    let firstError: unknown = null;
    let failed = 0;
    for (const entry of entries) {
      const d = this.drafts().get(entry.id);
      if (!d) continue;
      try {
        await this.finance.updateEntry(entry.id, {
          version: entry.version,
          categoryId: d.categoryId,
          personId: d.personId,
          projectId: d.projectId,
          ...(d.projectId !== entry.project?.id ? { projectLineId: null } : {}),
        });
        saved++;
      } catch (error) {
        failed++;
        firstError ??= error;
      }
    }
    this.saving.set(false);
    if (saved) this.toast.show(this.text.plural('fin.entries.bulkDone', saved));
    if (failed) {
      this.error.set(
        this.text.t('fin.admin.cat.failed', {
          n: failed,
          reason: this.text.error(firstError, { month: entries[0]?.occurredOn.slice(0, 7) }),
        }),
      );
    }
    return saved;
  }

  // ---- Keyboard: ↑ ↓ move · C category · P person · Enter save and next ----

  protected onKey(event: KeyboardEvent, entry: FinEntryListItem, index: number): void {
    const target = event.target as HTMLElement;
    const inControl = target.tagName === 'SELECT' || target.tagName === 'INPUT';
    if (inControl) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.focusRow(index);
      } else if (event.key === 'Enter' && target.tagName === 'SELECT') {
        event.preventDefault();
        void this.saveAndNext(entry, index);
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.focusRow(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusRow(index - 1);
        break;
      case 'c':
      case 'C':
        event.preventDefault();
        this.focusControl(index, 'category');
        break;
      case 'p':
      case 'P':
        event.preventDefault();
        this.focusControl(index, 'person');
        break;
      case 'Enter':
        event.preventDefault();
        void this.saveAndNext(entry, index);
        break;
    }
  }

  private async saveAndNext(entry: FinEntryListItem, index: number): Promise<void> {
    const d = this.drafts().get(entry.id);
    if (d && finCategoriseReady(entry, d)) await this.save([entry]);
    // Rows are tracked by id, so focus stays on the next line when the saved one leaves.
    this.focusRow(index + 1);
  }

  private rowElements(): HTMLElement[] {
    return Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('tr[data-row]'));
  }

  private focusRow(index: number): void {
    const rows = this.rowElements();
    rows[Math.max(0, Math.min(index, rows.length - 1))]?.focus();
  }

  private focusControl(index: number, kind: 'category' | 'person'): void {
    this.rowElements()[index]?.querySelector<HTMLElement>(`select[data-k="${kind}"]`)?.focus();
  }
}
