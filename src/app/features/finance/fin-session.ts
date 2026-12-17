import { computed, inject, resource, Service } from '@angular/core';

import { AuthService } from '@core/auth/auth.service';
import { finAccessFrom, finIsManager } from '@domain/finance/fin-access';
import { finOwnerPeople } from '@domain/finance/fin-entry-rules';
import { FinanceService } from '@services/finance/finance.service';
import type {
  FinAccount,
  FinCategory,
  FinLookups,
  FinPerson,
  FinProjectRef,
  FinRole,
} from '@services/finance/finance.types';

/**
 * The viewer's finance context, shared by every finance screen and popup: `/lookups`
 * (accounts, categories, people, projects, templates, EUR rate, role, closed months),
 * reloaded after each saved change, plus id → item maps for display.
 */
@Service()
export class FinSession {
  private readonly finance = inject(FinanceService);
  private readonly auth = inject(AuthService);

  readonly lookups = resource({
    params: () => ({ version: this.finance.changes() }),
    loader: () => this.finance.lookups(),
  });

  readonly value = computed<FinLookups | undefined>(() =>
    this.lookups.hasValue() ? this.lookups.value() : undefined,
  );

  private readonly access = computed(() => finAccessFrom(this.auth.me()?.permissions));

  /** Role from `/lookups`, else from `/v1/me`. */
  readonly role = computed<FinRole | null>(
    () => this.value()?.role ?? this.access().financeRole ?? null,
  );
  readonly isOwner = computed(() => this.role() === 'owner');
  /** Manager rights: edit any entry, verify, bulk, import, close months, catalogues. */
  readonly isManager = computed(() => this.access().canManageFinance || finIsManager(this.role()));
  readonly currentUserId = computed(() => this.auth.profile()?.id ?? null);

  readonly accounts = computed<readonly FinAccount[]>(() => this.value()?.accounts ?? []);
  readonly categories = computed<readonly FinCategory[]>(() => this.value()?.categories ?? []);
  readonly people = computed<readonly FinPerson[]>(() => this.value()?.people ?? []);
  readonly projects = computed<readonly FinProjectRef[]>(() => this.value()?.projects ?? []);
  readonly closedMonths = computed<readonly string[]>(() => this.value()?.closedMonths ?? []);
  readonly eurRate = computed(() => this.value()?.eurRate ?? 4.44);

  readonly accountById = computed(() => new Map(this.accounts().map((a) => [a.id, a])));
  readonly categoryById = computed(() => new Map(this.categories().map((c) => [c.id, c])));
  readonly personById = computed(() => new Map(this.people().map((p) => [p.id, p])));
  readonly projectById = computed(() => new Map(this.projects().map((p) => [p.id, p])));

  /** Owner account made of more than one person (Banaszek): its sources use the "two people" look. */
  isSharedOwner(accountId: string | null | undefined): boolean {
    return !!accountId && finOwnerPeople(accountId, this.people()).length > 1;
  }

  firstAccount(kind: FinAccount['kind']): FinAccount | undefined {
    return this.accounts()
      .filter((a) => a.kind === kind && a.isActive)
      .sort((a, b) => a.sort - b.sort)[0];
  }

  /** Rule context of `finValidateEntry` / `finDraftToInput`. */
  readonly ruleContext = computed(() => ({
    accounts: this.accounts(),
    categories: this.categories(),
    people: this.people(),
    closedMonths: this.closedMonths(),
    isOwner: this.isOwner(),
  }));
}
