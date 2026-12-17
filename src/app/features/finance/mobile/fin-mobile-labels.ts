import { inject, Service } from '@angular/core';

import { finRowParts } from '@domain/finance/fin-mobile';
import type {
  FinAccountRef,
  FinCategoryRef,
  FinEntryListItem,
  FinTemplate,
} from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { finCategoryIcon, type FinIconName } from '../ui/fin-icon';

/** Short chip name of an owner account: `Owner Nick` → `Nick` (FIN-add-entry-mobile chips). */
export function finOwnerChipName(name: string): string {
  return name.replace(/^owner\s+/i, '');
}

/** Labels of the phone rows and Repeat chips (FIN-mobile-home, FIN-entries-mobile boards). */
@Service()
export class FinMobileLabels {
  private readonly session = inject(FinSession);
  private readonly text = inject(FinText);

  account(ref: FinAccountRef | null | undefined): string {
    if (!ref) return this.text.t('fin.account.client');
    const account = this.session.accountById().get(ref.id);
    return account ? this.text.accountShort(account) : ref.name;
  }

  category(ref: FinCategoryRef | null | undefined): string {
    if (!ref) return '';
    const locale = this.text.locale();
    return (locale === 'uk' ? ref.nameUk : locale === 'pl' ? ref.namePl : ref.nameEn) || ref.nameEn;
  }

  rowTitle(entry: FinEntryListItem): string {
    const parts = finRowParts(entry);
    let what = '';
    switch (parts.what.kind) {
      case 'category':
        what = this.category(parts.what.entry.category);
        break;
      case 'account':
        what = this.account(parts.what.account);
        break;
      case 'needsCategory':
        what = this.text.t('fin.flow.needsCategory');
        break;
      case 'project':
        what = parts.what.name;
        break;
      case 'none':
        what = this.text.type(entry.type);
    }
    return parts.who ? `${what} · ${parts.who}` : what;
  }

  rowSubtitle(entry: FinEntryListItem): string {
    return `${this.account(finRowParts(entry).source)} · ${this.text.day(entry.occurredOn)}`;
  }

  rowIcon(entry: FinEntryListItem): FinIconName {
    switch (entry.type) {
      case 'expense':
        return entry.category ? finCategoryIcon(entry.category.code, entry.category.icon) : 'alert';
      case 'contribution':
        return this.session.isSharedOwner(entry.from?.id) ? 'owners' : 'owner';
      case 'income':
        return 'client';
      case 'transfer':
        return 'repeat';
      case 'adjustment':
        return 'cash';
    }
  }

  /** `Fuel · Cash · Andrii` */
  templateLabel(template: FinTemplate): string {
    const category = template.categoryId
      ? this.session.categoryById().get(template.categoryId)
      : null;
    const what = category ? this.text.categoryName(category) : this.text.type(template.type);
    const accountId = template.type === 'income' ? template.toAccountId : template.fromAccountId;
    const account = accountId ? this.session.accountById().get(accountId) : null;
    const where = account
      ? account.kind === 'owner'
        ? finOwnerChipName(account.name)
        : this.text.accountShort(account)
      : '';
    const person = template.personId ? this.session.personById().get(template.personId) : null;
    return [what, where, person?.name.split(' ')[0]].filter(Boolean).join(' · ');
  }

  templateIcon(template: FinTemplate): FinIconName {
    const category = template.categoryId
      ? this.session.categoryById().get(template.categoryId)
      : null;
    if (category) return finCategoryIcon(category.code, category.icon);
    return template.type === 'income'
      ? 'client'
      : template.type === 'transfer'
        ? 'repeat'
        : 'owner';
  }
}
