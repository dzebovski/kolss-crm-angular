import type { MessageKey } from '@core/i18n/messages';
import { v2PluralCategory } from '@domain/v2/plural';
import type { FinText } from '../fin-text';

/** Plural bases of the admin messages (`.one|few|many|other`). */
export type FinAdminPluralBase =
  'fin.admin.import.submit' | 'fin.admin.cat.count' | 'fin.admin.cat.save';

/** `FinText.plural` for the admin bases (its own base type is fixed to core keys). */
export function finAdminPlural(text: FinText, base: FinAdminPluralBase, n: number): string {
  return text.t(`${base}.${v2PluralCategory(text.locale(), n)}` as MessageKey, { n });
}
