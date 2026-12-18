import { DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, resource, signal } from '@angular/core';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finMaskAmount, finParseAmount, roundMoney } from '@domain/finance/fin-money';
import { FinanceService } from '@services/finance/finance.service';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { FinText } from '../fin-text';
import { FinToastService } from '../ui/fin-toast';

/**
 * Count cash (CountCash board, 560 px): counted amount vs the computed cash balance. A
 * difference needs a reason and is saved by the API as an Adjustment; 0 only stores the count.
 */
@Component({
  selector: 'app-fin-count-cash-dialog',
  imports: [TranslatePipe, V2DialogShell],
  templateUrl: './fin-count-cash-dialog.html',
  styleUrl: './fin-count-cash-dialog.scss',
})
export class FinCountCashDialog {
  private readonly ref = inject(DialogRef);
  private readonly finance = inject(FinanceService);
  private readonly toast = inject(FinToastService);
  protected readonly text = inject(FinText);

  protected readonly countedText = signal('');
  protected readonly reason = signal('');
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly overview = resource({ loader: () => this.finance.overview() });
  protected readonly cash = computed(() =>
    this.overview.hasValue()
      ? (this.overview.value().balances.find((b) => b.kind === 'cash') ?? null)
      : null,
  );
  protected readonly today = computed(() =>
    this.overview.hasValue() ? this.text.date(this.overview.value().today) : '',
  );
  protected readonly counted = computed(() => finParseAmount(this.countedText()));
  protected readonly diff = computed(() => {
    const counted = this.counted();
    const cash = this.cash();
    return counted === null || !cash ? 0 : roundMoney(counted - cash.balancePln);
  });
  protected readonly lastCount = computed(() => {
    const at = this.cash()?.countedAt;
    return at ? `${this.text.t('fin.overview.capCounted', { date: this.text.day(at) })}` : '';
  });

  private readonly countedMissing = computed(() => this.counted() === null);
  private readonly reasonMissing = computed(() => this.diff() !== 0 && !this.reason().trim());
  protected readonly errorCount = computed(
    () => Number(this.countedMissing()) + Number(this.reasonMissing()),
  );
  protected readonly showCountedError = computed(() => this.submitted() && this.countedMissing());
  protected readonly showReasonError = computed(() => this.submitted() && this.reasonMissing());

  protected readonly hint = computed(() => {
    const cash = this.cash();
    const counted = this.counted();
    if (!cash || counted === null) return '';
    return this.diff() === 0
      ? this.text.t('fin.cash.footZero')
      : this.text.t('fin.cash.footAdjust', {
          diff: this.text.money(this.diff()),
          after: this.text.money(counted, 'none'),
        });
  });

  protected type(input: HTMLInputElement): void {
    const masked = finMaskAmount(input.value);
    if (masked !== input.value) input.value = masked;
    this.countedText.set(masked);
  }

  protected async save(): Promise<void> {
    const counted = this.counted();
    const cash = this.cash();
    if (counted === null || !cash || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      const result = await this.finance.countCash({
        countedPln: counted,
        reason: this.reason().trim() || null,
        accountId: cash.accountId,
      });
      this.ref.close(result);
      this.toast.show(
        this.text.t('fin.cash.saved', { amount: this.text.money(result.countedPln, 'none') }),
      );
    } catch (error) {
      this.error.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }
}
