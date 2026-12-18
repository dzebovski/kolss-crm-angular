import { inject, Service } from '@angular/core';

import { KolssApiError } from '@core/api/generated/kolss-api.client';
import { I18nService } from '@core/i18n/i18n.service';
import type { MessageKey, MessageParams } from '@core/i18n/messages';
import type { LocaleCode } from '@domain/i18n.types';
import { finEurLine, finMoney, type FinSignMode } from '@domain/finance/fin-money';
import { v2PluralCategory } from '@domain/v2/plural';
import type {
  FinAccount,
  FinCategory,
  FinEntryListItem,
  FinEntryStatus,
  FinEntryType,
} from '@services/finance/finance.types';
import { FinPrepareFileError } from '@services/finance/fin-image-compress';

const INTL_LOCALE: Record<LocaleCode, string> = { uk: 'uk-UA', pl: 'pl-PL', en: 'en-GB' };

/** Bases with `.one|few|many|other` keys in the finance messages. */
export type FinPluralBase = 'fin.entries.count' | 'fin.entries.bulkDone' | 'fin.entry.errCount';

/**
 * Text helpers of the Finance portal: money (`12 450,00 zł`), dates (calendar days formatted in
 * UTC so the browser zone never shifts them), labels of types, statuses, accounts and
 * categories, and API error messages.
 */
@Service()
export class FinText {
  private readonly i18n = inject(I18nService);

  t(key: MessageKey, params?: MessageParams): string {
    return this.i18n.t(key, params);
  }

  locale(): LocaleCode {
    return this.i18n.locale();
  }

  plural(base: FinPluralBase, n: number): string {
    const category = v2PluralCategory(this.locale(), n);
    return this.t(`${base}.${category}` as MessageKey, { n });
  }

  money(value: number, sign: FinSignMode = 'auto'): string {
    return finMoney(value, sign);
  }

  /** `€2 000 · 8 880,00 zł · rate 4,44` */
  eurLine(amount: number, amountPln: number, rate: number): string {
    return finEurLine(amount, amountPln, rate, this.t('fin.common.rate'));
  }

  private format(iso: string, options: Intl.DateTimeFormatOptions): string {
    if (!iso) return '';
    const date = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(INTL_LOCALE[this.locale()], { ...options, timeZone: 'UTC' })
      .format(date)
      .replace(/\.$/, '');
  }

  /** `17 Dec` */
  day(iso: string): string {
    return this.format(iso, { day: 'numeric', month: 'short' });
  }

  /** `17 Dec 2026` */
  date(iso: string): string {
    return this.format(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /** `December 2026` from `YYYY-MM` or a day. */
  month(month: string): string {
    const text = this.format(`${month.slice(0, 7)}-15`, { month: 'long', year: 'numeric' });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** `Nov 2026` */
  monthShort(month: string): string {
    return this.format(`${month.slice(0, 7)}-15`, { month: 'short', year: 'numeric' });
  }

  /** `08:40` in the viewer's zone. */
  time(timestamp: string | null | undefined): string {
    if (!timestamp) return '';
    return new Intl.DateTimeFormat(INTL_LOCALE[this.locale()], {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  }

  /** `17 Dec, 08:40` in the viewer's zone. */
  dateTime(timestamp: string | null | undefined): string {
    if (!timestamp) return '';
    return new Intl.DateTimeFormat(INTL_LOCALE[this.locale()], {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  }

  /** `17 Dec 2026, 08:40` in the viewer's zone. */
  fullDateTime(timestamp: string | null | undefined): string {
    if (!timestamp) return '';
    return new Intl.DateTimeFormat(INTL_LOCALE[this.locale()], {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  }

  type(type: FinEntryType): string {
    return this.t(`fin.type.${type}` as MessageKey);
  }

  status(status: FinEntryStatus | 'deleted'): string {
    return this.t(`fin.status.${status}` as MessageKey);
  }

  /** Chip label: Bank / Cash / Credit by kind; owner accounts by their name ("Owner Nick"). */
  accountShort(account: FinAccount | null | undefined): string {
    if (!account) return this.t('fin.account.client');
    switch (account.kind) {
      case 'bank':
        return this.t('fin.account.bank');
      case 'cash':
        return this.t('fin.account.cash');
      case 'credit':
        return this.t('fin.account.credit');
      case 'legacy':
        return this.t('fin.account.legacy');
      default:
        return account.name;
    }
  }

  /** Tile label: `Bank · Erste PLN`, `Cash box`, `Credit`. */
  accountLong(account: FinAccount | null | undefined): string {
    if (!account) return '';
    switch (account.kind) {
      case 'bank':
        return `${this.t('fin.account.bank')} · ${account.name}`;
      case 'cash':
        return this.t('fin.account.cashBox');
      default:
        return this.accountShort(account);
    }
  }

  categoryName(category: FinCategory | null | undefined): string {
    if (!category) return '';
    const locale = this.locale();
    return (
      (locale === 'uk' ? category.nameUk : locale === 'pl' ? category.namePl : category.nameEn) ||
      category.nameEn
    );
  }

  /** Amount as lists show it (EUR rows keep the PLN value; the rate line is separate). */
  entryAmount(entry: Pick<FinEntryListItem, 'type' | 'amountPln' | 'adjSign'>): string {
    switch (entry.type) {
      case 'expense':
        return finMoney(-entry.amountPln);
      case 'income':
      case 'contribution':
        return finMoney(entry.amountPln, 'always');
      case 'adjustment':
        return finMoney((entry.adjSign ?? 1) * entry.amountPln, 'always');
      case 'transfer':
        return finMoney(entry.amountPln, 'none');
    }
  }

  /** Message of a failed save / upload; `month` (`YYYY-MM`) fills the closed-month text. */
  error(error: unknown, context: { month?: string } = {}): string {
    if (error instanceof FinPrepareFileError) {
      if (error.code === 'too_large') return this.t('fin.error.fin_file_too_large');
      if (error.code === 'type') return this.t('fin.error.fin_file_type');
      return this.t('fin.error.decode');
    }
    if (error instanceof KolssApiError) {
      switch (error.code) {
        case 'fin_month_closed':
          return context.month
            ? this.t('fin.error.fin_month_closed', { month: this.month(context.month) })
            : this.t('fin.error.fin_month_closed_any');
        case 'fin_forbidden':
        case 'fin_validation':
        case 'fin_version_conflict':
        case 'fin_file_too_large':
        case 'fin_file_type':
        case 'fin_import_format':
        case 'fin_not_found':
        case 'fin_file_already_confirmed':
        case 'fin_file_not_uploaded':
        case 'fin_import_conflict':
        case 'fin_import_not_latest':
        case 'idempotency_conflict':
          return this.t(`fin.error.${error.code}` as MessageKey);
      }
      if (error.status === 403) return this.t('fin.error.fin_forbidden');
      if (error.status === 413) return this.t('fin.error.fin_file_too_large');
    }
    if (error instanceof Error && error.message === 'v2.documents.uploadFailed') {
      return this.t('fin.error.upload');
    }
    return this.t('fin.error.generic');
  }
}
