import { Dialog } from '@angular/cdk/dialog';
import { createGlobalPositionStrategy } from '@angular/cdk/overlay';
import { DestroyRef, inject, Injector, Service, signal, type Signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import type { FinEntryListItem, FinEntryType, FinTemplate } from '@services/finance/finance.types';
import { V2DialogService } from '../v2/ui/dialog/v2-dialog.service';

/** Phone layout of the Finance boards (Mobile page: 390 px; brief: ≤ 600 px). */
export const FIN_MOBILE_QUERY = '(max-width: 600px)';

/** Live `≤ 600 px` flag for screens that swap to their phone layout. Call in an injection context. */
export function finMobileSignal(): Signal<boolean> {
  const query = typeof matchMedia === 'function' ? matchMedia(FIN_MOBILE_QUERY) : null;
  const value = signal(query?.matches ?? false);
  if (query) {
    const listener = (event: MediaQueryListEvent) => value.set(event.matches);
    query.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
  }
  return value.asReadonly();
}

export interface FinAddOptions {
  readonly type?: FinEntryType;
  readonly projectId?: string | null;
  readonly template?: FinTemplate | null;
}

/**
 * One place that opens the entry popups from any finance screen: Add entry (desktop dialog, or
 * the full-screen sheet on a phone), Edit entry, the entry drawer and Count cash. Popups load
 * lazily. Resolves with the saved entry, or `null` when closed without saving.
 */
@Service()
export class FinEntryLauncher {
  private readonly dialogs = inject(V2DialogService);
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);

  isMobile(): boolean {
    return typeof matchMedia === 'function' && matchMedia(FIN_MOBILE_QUERY).matches;
  }

  async openAdd(options: FinAddOptions = {}): Promise<FinEntryListItem | null> {
    if (this.isMobile()) {
      const { openFinAddEntrySheet } = await import('./mobile/fin-add-entry-sheet');
      const ref = openFinAddEntrySheet(this.dialog, {
        template: options.template ?? null,
        projectId: options.projectId ?? null,
      });
      return (await firstValueFrom(ref.closed)) ?? null;
    }
    const { FinEntryDialog } = await import('./dialogs/fin-entry-dialog');
    const ref = this.dialogs.open<FinEntryListItem>(FinEntryDialog, {
      type: options.type,
      projectId: options.projectId ?? null,
    });
    return (await firstValueFrom(ref.closed)) ?? null;
  }

  async openEdit(entryId: string): Promise<FinEntryListItem | null> {
    const { FinEntryDialog } = await import('./dialogs/fin-entry-dialog');
    const ref = this.dialogs.open<FinEntryListItem>(FinEntryDialog, { entryId });
    return (await firstValueFrom(ref.closed)) ?? null;
  }

  /** Right-side drawer (EntryDrawer board, 520 px; full width on a phone). */
  async openDrawer(entryId: string): Promise<void> {
    const { FinEntryDrawer } = await import('./dialogs/fin-entry-drawer');
    const ref = this.dialog.open(FinEntryDrawer, {
      data: { entryId },
      hasBackdrop: true,
      backdropClass: 'v2-dialog-backdrop',
      panelClass: 'v2-dialog-panel',
      positionStrategy: createGlobalPositionStrategy(this.injector).right('0').top('0'),
      width: this.isMobile() ? '100vw' : '520px',
      height: '100dvh',
      restoreFocus: true,
    });
    await firstValueFrom(ref.closed);
  }

  async openCountCash(): Promise<void> {
    const { FinCountCashDialog } = await import('./dialogs/fin-count-cash-dialog');
    await firstValueFrom(this.dialogs.open(FinCountCashDialog).closed);
  }
}
