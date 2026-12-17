import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finParsePercent, finPersonMonthlyCost } from '@domain/finance/fin-admin';
import { finInputText, finMaskAmount, finParseAmount } from '@domain/finance/fin-money';
import { FinAdminService } from '@services/finance/fin-admin.service';
import type { FinPaysAs, FinPersonInput } from '@services/finance/fin-admin.types';
import type { FinPerson, FinPersonKind } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { FinToastService } from '../ui/fin-toast';
import { V2DialogShell } from '../../v2/ui/dialog/v2-dialog-shell';
import { V2FormField } from '../../v2/ui/dialog/v2-form-field';
import { V2SegmentedControl, type V2SegmentOption } from '../../v2/ui/v2-segmented-control';

export interface FinPersonDialogData {
  readonly person: FinPerson | null;
}

type TaxUnit = 'pln' | 'pct';
type Field = 'name' | 'owner' | 'rate' | 'tax';

// Board shows Employee / Contractor / Owner / Client; Company is a real `fin_people.kind`
// (shops, suppliers) so it is offered too.
const KINDS: readonly FinPersonKind[] = [
  'employee',
  'contractor',
  'owner_person',
  'client',
  'company',
];

// Add / edit person (PersonNew.dc.html, 560): full name, role, job title, pay (monthly rate,
// tax per month in zł or % of the rate, pays as) for employees and contractors, active.
// Finance-only record, no CRM profile link.
@Component({
  selector: 'app-fin-person-dialog',
  imports: [TranslatePipe, V2DialogShell, V2FormField, V2SegmentedControl],
  templateUrl: './fin-person-dialog.html',
  styleUrl: './fin-person-dialog.scss',
})
export class FinPersonDialog {
  private readonly ref = inject<DialogRef<FinPerson>>(DialogRef);
  private readonly data = inject<FinPersonDialogData>(DIALOG_DATA);
  private readonly admin = inject(FinAdminService);
  private readonly toast = inject(FinToastService);
  private readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly editing = this.data.person;
  private readonly start = {
    name: this.editing?.name ?? '',
    kind: this.editing?.kind ?? ('employee' as FinPersonKind),
    jobTitle: this.editing?.jobTitle ?? '',
    owner: this.editing?.ownerAccountId ?? '',
    rate: finInputText(this.editing?.monthlyRate ?? null),
    unit: (this.editing?.taxPercent != null ? 'pct' : 'pln') as TaxUnit,
    tax:
      this.editing?.taxPercent != null
        ? String(this.editing.taxPercent).replace('.', ',')
        : finInputText(this.editing?.taxAmount ?? null),
    paysAs: (this.editing?.paysAs as FinPaysAs | null) ?? null,
    active: this.editing?.isActive ?? true,
  };

  protected readonly name = signal(this.start.name);
  protected readonly kind = signal<FinPersonKind>(this.start.kind);
  protected readonly jobTitle = signal(this.start.jobTitle);
  protected readonly ownerAccountId = signal(this.start.owner);
  protected readonly rate = signal(this.start.rate);
  protected readonly taxUnit = signal<TaxUnit>(this.start.unit);
  protected readonly tax = signal(this.start.tax);
  protected readonly paysAs = signal<FinPaysAs>(
    this.start.paysAs ?? (this.start.kind === 'contractor' ? 'contractor' : 'salary'),
  );
  protected readonly active = signal(this.start.active);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected readonly kindOptions = computed<readonly V2SegmentOption<FinPersonKind>[]>(() =>
    KINDS.map((value) => ({
      value,
      label: this.text.t(`fin.admin.catalog.kind.${value}` as MessageKey),
    })),
  );
  protected readonly unitOptions: readonly V2SegmentOption<TaxUnit>[] = [
    { value: 'pln', label: 'zł' },
    { value: 'pct', label: '%' },
  ];
  protected readonly paysAsOptions = computed<readonly V2SegmentOption<FinPaysAs>[]>(() => [
    { value: 'salary', label: this.text.t('fin.admin.catalog.paysSalary') },
    { value: 'contractor', label: this.text.t('fin.admin.catalog.paysContractor') },
  ]);
  protected readonly ownerAccounts = computed(() =>
    this.session.accounts().filter((a) => a.kind === 'owner'),
  );

  protected readonly hasPay = computed(
    () => this.kind() === 'employee' || this.kind() === 'contractor',
  );
  protected readonly rateValue = computed(() => finParseAmount(this.rate()));
  protected readonly taxAmount = computed(() =>
    this.taxUnit() === 'pln' ? finParseAmount(this.tax()) : null,
  );
  protected readonly taxPercent = computed(() =>
    this.taxUnit() === 'pct' ? finParsePercent(this.tax()) : null,
  );
  protected readonly cost = computed(() =>
    finPersonMonthlyCost(this.rateValue(), this.taxAmount(), this.taxPercent()),
  );

  protected readonly errors = computed<Readonly<Record<Field, string>>>(() => {
    const pay = this.hasPay();
    const taxBad =
      pay && !!this.tax().trim() && this.taxAmount() === null && this.taxPercent() === null;
    return {
      name: !this.name().trim() ? this.text.t('fin.admin.catalog.errName') : '',
      owner:
        this.kind() === 'owner_person' && !this.ownerAccountId()
          ? this.text.t('fin.admin.catalog.errOwner')
          : '',
      rate:
        pay && !!this.rate().trim() && this.rateValue() === null
          ? this.text.t('fin.admin.catalog.errAmount')
          : '',
      tax: taxBad
        ? this.text.t(
            this.taxUnit() === 'pct'
              ? 'fin.admin.catalog.errPercent'
              : 'fin.admin.catalog.errAmount',
          )
        : '',
    };
  });
  protected readonly errorCount = computed(
    () => Object.values(this.errors()).filter(Boolean).length,
  );

  protected readonly dirty = computed(
    () =>
      this.name() !== this.start.name ||
      this.kind() !== this.start.kind ||
      this.jobTitle() !== this.start.jobTitle ||
      this.rate() !== this.start.rate ||
      this.tax() !== this.start.tax ||
      this.active() !== this.start.active,
  );

  protected shown(field: Field): string {
    return this.attempted() ? this.errors()[field] : '';
  }

  protected setKind(kind: FinPersonKind): void {
    this.kind.set(kind);
    if (kind === 'contractor') this.paysAs.set('contractor');
    if (kind === 'employee') this.paysAs.set('salary');
    if (kind === 'owner_person' && !this.ownerAccountId()) {
      this.ownerAccountId.set(this.ownerAccounts()[0]?.id ?? '');
    }
  }

  protected maskRate(value: string): void {
    this.rate.set(finMaskAmount(value));
  }

  protected maskTax(value: string): void {
    this.tax.set(this.taxUnit() === 'pln' ? finMaskAmount(value) : value.replace(/[^\d.,]/g, ''));
  }

  protected setUnit(unit: TaxUnit): void {
    this.taxUnit.set(unit);
    this.tax.set('');
  }

  protected async save(): Promise<void> {
    if (this.saving()) return;
    const pay = this.hasPay();
    const body: FinPersonInput = {
      kind: this.kind(),
      name: this.name().trim(),
      jobTitle: this.jobTitle().trim() || null,
      ownerAccountId: this.kind() === 'owner_person' ? this.ownerAccountId() || null : null,
      monthlyRate: pay ? this.rateValue() : null,
      taxAmount: pay ? this.taxAmount() : null,
      taxPercent: pay ? this.taxPercent() : null,
      paysAs: pay ? this.paysAs() : null,
      isActive: this.active(),
    };
    this.saving.set(true);
    this.error.set('');
    try {
      const saved = this.editing
        ? await this.admin.updatePerson(this.editing.id, body)
        : await this.admin.createPerson(body);
      this.toast.show(this.text.t('fin.admin.catalog.personSaved'));
      this.ref.close(saved);
    } catch (error) {
      this.error.set(this.text.error(error));
    } finally {
      this.saving.set(false);
    }
  }
}
