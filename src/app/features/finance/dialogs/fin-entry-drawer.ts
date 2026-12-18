import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, resource, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finFileSize } from '@domain/finance/fin-file-rules';
import { finHistoryChanges, finInitials, type FinHistoryChange } from '@domain/finance/fin-history';
import { finPrepareReceipt } from '@services/finance/fin-image-compress';
import { FinanceHttp } from '@services/finance/finance-http';
import { FinanceService } from '@services/finance/finance.service';
import type { FinFile, FinHistoryItem } from '@services/finance/finance.types';
import { V2Button } from '../../v2/ui/v2-button';
import { FinEntryLauncher } from '../fin-entry-launcher';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinCategoryTag } from '../ui/fin-category-tag';
import { FinFlowLine } from '../ui/fin-flow-line';
import { FinIcon } from '../ui/fin-icon';
import { FinSourceChip } from '../ui/fin-source-chip';
import { FinStatusBadge } from '../ui/fin-status-badge';
import { FinToastService } from '../ui/fin-toast';
import { FinTypeTag } from '../ui/fin-type-tag';

export interface FinEntryDrawerData {
  readonly entryId: string;
}

/**
 * Right-side entry drawer (EntryDrawer, EntryDrawerAccountant boards, 520 px): amount and flow,
 * Details / History tabs, receipts (open, attach), and for managers Delete, Edit, Mark verified.
 * Reloads after any finance write.
 */
@Component({
  selector: 'app-fin-entry-drawer',
  imports: [
    TranslatePipe,
    V2Button,
    FinCategoryTag,
    FinFlowLine,
    FinIcon,
    FinSourceChip,
    FinStatusBadge,
    FinTypeTag,
  ],
  templateUrl: './fin-entry-drawer.html',
  styleUrl: './fin-entry-drawer.scss',
  host: { role: 'dialog', '[attr.aria-label]': "text.t('fin.drawer.label')" },
})
export class FinEntryDrawer {
  private readonly data = inject<FinEntryDrawerData>(DIALOG_DATA);
  private readonly ref = inject(DialogRef);
  private readonly finance = inject(FinanceService);
  private readonly http = inject(FinanceHttp);
  private readonly toast = inject(FinToastService);
  private readonly launcher = inject(FinEntryLauncher);
  protected readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly tab = signal<'details' | 'history'>('details');
  protected readonly busy = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly uploading = signal<number | null>(null);

  protected readonly detail = resource({
    params: () => ({ id: this.data.entryId, v: this.http.changes() }),
    loader: ({ params }) => this.finance.entry(params.id),
  });
  protected readonly d = computed(() => (this.detail.hasValue() ? this.detail.value() : null));
  protected readonly entry = computed(() => this.d()?.entry ?? null);
  protected readonly perms = computed(() => this.d()?.permissions ?? null);
  protected readonly history = computed(() => [...(this.d()?.history ?? [])].reverse());

  protected readonly from = computed(() =>
    this.session.accountById().get(this.entry()?.from?.id ?? ''),
  );
  protected readonly to = computed(() =>
    this.session.accountById().get(this.entry()?.to?.id ?? ''),
  );
  protected readonly category = computed(() =>
    this.session.categoryById().get(this.entry()?.category?.id ?? ''),
  );
  /** Owner Banaszek: the person is who paid, not who received. */
  protected readonly paidBy = computed(() => {
    const e = this.entry();
    return e?.from?.kind === 'owner' && e.person ? e.person.name : null;
  });
  protected readonly person = computed(() => {
    const e = this.entry();
    if (!e || this.paidBy()) return null;
    const p = this.session.personById().get(e.person?.id ?? '');
    const name = e.person?.name ?? e.counterparty;
    return name ? (p?.jobTitle ? `${name} · ${p.jobTitle}` : name) : null;
  });
  protected readonly source = computed(() => {
    const e = this.entry();
    if (!e) return '';
    if (e.source === 'bank') return this.text.t('fin.common.bankImport');
    if (e.source === 'ledger') return this.text.t('fin.common.ledger');
    return this.text.t('fin.drawer.manual');
  });
  protected readonly canVerify = computed(
    () => !!this.perms()?.canVerify && this.entry()?.status !== 'verified',
  );

  protected close(): void {
    this.ref.close();
  }

  protected actionText(item: FinHistoryItem): string {
    switch (item.action) {
      case 'create':
        return this.text.t('fin.history.create', {
          status: this.text.status(this.entry()?.status ?? 'to_verify'),
        });
      case 'update':
      case 'delete':
      case 'verify':
      case 'attach':
      case 'detach':
      case 'restore':
        return this.text.t(`fin.history.${item.action}` as MessageKey);
      default:
        return item.action;
    }
  }

  protected changes(item: FinHistoryItem): FinHistoryChange[] {
    return item.action === 'update' ? finHistoryChanges(item) : [];
  }

  protected fieldLabel(change: FinHistoryChange): string {
    return this.text.t(`fin.field.${change.field}` as MessageKey);
  }

  /** History value: ids → names, money, months, dates. */
  protected value(change: FinHistoryChange, raw: unknown): string {
    if (raw === null || raw === undefined || raw === '') return this.text.t('fin.common.notSet');
    const s = String(raw);
    switch (change.field) {
      case 'amount':
        return this.text.money(Number(raw), 'none');
      case 'from':
      case 'to':
        return this.text.accountLong(this.session.accountById().get(s)) || s;
      case 'category':
        return this.text.categoryName(this.session.categoryById().get(s)) || s;
      case 'person':
        return this.session.personById().get(s)?.name ?? s;
      case 'project':
        return this.session.projectById().get(s)?.name ?? s;
      case 'forPeriod':
        return this.text.month(s.slice(0, 7));
      case 'date':
        return this.text.date(s.slice(0, 10));
      case 'status':
        return this.text.status(s as 'verified');
      default:
        return s;
    }
  }

  protected initials = finInitials;

  protected fileMeta(file: FinFile): string {
    return this.text.t('fin.drawer.fileMeta', {
      kind: this.text.t(
        file.mimeType === 'application/pdf' ? 'fin.drawer.pdf' : 'fin.drawer.photo',
      ),
      size: finFileSize(file.sizeBytes),
      by: file.uploadedBy?.name ?? '—',
    });
  }

  protected async open(file: FinFile): Promise<void> {
    // Open the tab synchronously (popup blockers), then point it at the signed URL.
    const tab = window.open('', '_blank');
    try {
      const url = await this.finance.downloadUrl(file.id);
      if (tab) tab.location.href = url;
      else window.open(url, '_blank', 'noopener');
    } catch (error) {
      tab?.close();
      this.toast.show(this.text.error(error));
    }
  }

  protected async attach(input: HTMLInputElement): Promise<void> {
    const picked = input.files?.[0];
    input.value = '';
    const entry = this.entry();
    if (!picked || !entry || this.uploading() !== null) return;
    this.uploading.set(0);
    try {
      const file = await finPrepareReceipt(picked);
      await this.finance.uploadFile(file, 'receipt', entry.id, (p) => this.uploading.set(p));
      this.toast.show(this.text.t('fin.drawer.attached'));
    } catch (error) {
      this.toast.show(this.text.error(error));
    } finally {
      this.uploading.set(null);
    }
  }

  protected async verify(): Promise<void> {
    const entry = this.entry();
    if (!entry || this.busy()) return;
    this.busy.set(true);
    try {
      await this.finance.updateEntry(entry.id, { status: 'verified', version: entry.version });
      this.toast.show(this.text.t('fin.drawer.verified'));
    } catch (error) {
      this.toast.show(this.text.error(error, { month: entry.occurredOn.slice(0, 7) }));
    } finally {
      this.busy.set(false);
    }
  }

  protected edit(): void {
    const entry = this.entry();
    if (entry) void this.launcher.openEdit(entry.id);
  }

  protected async remove(): Promise<void> {
    const entry = this.entry();
    if (!entry || this.busy()) return;
    this.busy.set(true);
    try {
      await this.finance.deleteEntry(entry.id);
      this.confirmDelete.set(false);
      this.toast.show(this.text.t('fin.drawer.deleted'));
    } catch (error) {
      this.toast.show(this.text.error(error, { month: entry.occurredOn.slice(0, 7) }));
    } finally {
      this.busy.set(false);
    }
  }
}
