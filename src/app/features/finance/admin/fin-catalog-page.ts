import { Component, computed, inject, resource } from '@angular/core';

import type { MessageKey } from '@core/i18n/messages';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { finPersonMonthlyCost, finPersonTax } from '@domain/finance/fin-admin';
import { FinAdminService } from '@services/finance/fin-admin.service';
import type { FinCategory, FinPerson } from '@services/finance/finance.types';
import { FinSession } from '../fin-session';
import { FinText } from '../fin-text';
import { finCategoryIcon, FinIcon } from '../ui/fin-icon';
import { V2DialogService } from '../../v2/ui/dialog/v2-dialog.service';
import { V2Button } from '../../v2/ui/v2-button';
import { V2StatePanel } from '../../v2/ui/v2-state-panel';
import { FinCategoryDialog, type FinCategoryDialogData } from './fin-category-dialog';
import { FinPersonDialog, type FinPersonDialogData } from './fin-person-dialog';

// Categories & people (CategoriesPeople.dc.html, manager+): categories (name with icon, state,
// edit) and Finance-only people (role, monthly rate, tax, monthly cost, state, edit) with the
// "Add person" popup (PersonNew.dc.html).
@Component({
  selector: 'app-fin-catalog-page',
  imports: [FinIcon, TranslatePipe, V2Button, V2StatePanel],
  templateUrl: './fin-catalog-page.html',
  styleUrl: './fin-catalog-page.scss',
})
export class FinCatalogPage {
  private readonly admin = inject(FinAdminService);
  private readonly dialogs = inject(V2DialogService);
  private readonly session = inject(FinSession);
  protected readonly text = inject(FinText);

  protected readonly categoriesRes = resource({
    params: () => ({ v: this.admin.changes() }),
    loader: () => this.admin.categories(),
  });
  protected readonly peopleRes = resource({
    params: () => ({ v: this.admin.changes() }),
    loader: () => this.admin.people(),
  });

  protected readonly categories = computed<readonly FinCategory[]>(() =>
    this.categoriesRes.hasValue()
      ? [...this.categoriesRes.value()].sort(
          (a, b) =>
            Number(a.kind === 'income') - Number(b.kind === 'income') ||
            Number(b.isActive) - Number(a.isActive) ||
            a.sort - b.sort,
        )
      : [],
  );
  protected readonly people = computed<readonly FinPerson[]>(() =>
    this.peopleRes.hasValue()
      ? [...this.peopleRes.value()].sort(
          (a, b) =>
            Number(b.isActive) - Number(a.isActive) ||
            Number(a.kind === 'owner_person') - Number(b.kind === 'owner_person') ||
            a.name.localeCompare(b.name),
        )
      : [],
  );

  protected icon(category: FinCategory) {
    return finCategoryIcon(category.code, category.icon);
  }

  protected hasPay(person: FinPerson): boolean {
    return person.kind === 'employee' || person.kind === 'contractor';
  }

  protected role(person: FinPerson): string {
    if (person.kind === 'owner_person' && this.session.isSharedOwner(person.ownerAccountId)) {
      const account = this.session.accountById().get(person.ownerAccountId ?? '');
      if (account) return account.name;
    }
    const kind = this.text.t(`fin.admin.catalog.kind.${person.kind}` as MessageKey);
    return person.jobTitle ? `${kind} · ${person.jobTitle}` : kind;
  }

  protected tax(person: FinPerson): number | null {
    return finPersonTax(person.monthlyRate, person.taxAmount, person.taxPercent);
  }

  protected cost(person: FinPerson): number | null {
    return finPersonMonthlyCost(person.monthlyRate, person.taxAmount, person.taxPercent);
  }

  protected openCategory(category: FinCategory | null): void {
    this.dialogs.open<FinCategory, FinCategoryDialogData>(FinCategoryDialog, {
      category,
      taken: (this.categoriesRes.hasValue() ? this.categoriesRes.value() : []).map((c) => c.code),
    });
  }

  protected openPerson(person: FinPerson | null): void {
    this.dialogs.open<FinPerson, FinPersonDialogData>(FinPersonDialog, { person });
  }
}
