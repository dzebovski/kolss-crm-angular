import { computed, effect, inject, Injectable, linkedSignal, signal } from '@angular/core';

import {
  FIN_MOBILE_TOP_CATEGORIES,
  finKeypadPress,
  finRankByUse,
  type FinKeypadKey,
} from '@domain/finance/fin-mobile';
import {
  finFromAccounts,
  finNeedsFrom,
  finNeedsPaidBy,
  finNeedsPeriod,
  finNeedsTo,
  finOwnerPeople,
  finPreviousMonth,
  finShowsPerson,
  finToAccounts,
  finValidateEntry,
  type FinEntryDraft,
  type FinEntryField,
} from '@domain/finance/fin-entry-rules';
import { finInputText, finParseAmount } from '@domain/finance/fin-money';
import type {
  FinCurrency,
  FinEntryListItem,
  FinEntryType,
  FinPerson,
  FinTemplate,
} from '@services/finance/finance.types';
import { FinSession } from '../fin-session';

/** Fields that live under "Person, more" (the rest are on the amount screen). */
export const FIN_MORE_FIELDS: readonly FinEntryField[] = [
  'project',
  'forPeriod',
  'date',
  'comment',
];

const PERSON_SUGGESTIONS = 4;

/**
 * Draft state of the phone Add entry sheet: signals per field, options ranked by the viewer's
 * recent entries, validation through the shared entry rules. Provided per sheet.
 */
@Injectable()
export class FinAddEntryForm {
  private readonly session = inject(FinSession);

  readonly type = signal<FinEntryType>('expense');
  readonly amountText = signal('');
  readonly currency = signal<FinCurrency>('PLN');
  /** Empty = the default rate from settings. */
  readonly rateText = signal('');
  readonly fromId = signal<string | null>(null);
  readonly toId = signal<string | null>(null);
  readonly categoryId = signal<string | null>(null);
  readonly personId = signal<string | null>(null);
  readonly personQuery = signal('');
  readonly projectId = signal<string | null>(null);
  readonly projectLineId = signal<string | null>(null);
  readonly forPeriod = signal<string | null>(null);
  readonly occurredOn = linkedSignal(() => this.session.value()?.today ?? '');
  readonly comment = signal('');
  /** Adjustments only: +1 more in the cash box, −1 less. */
  readonly adjSign = signal<1 | -1>(1);
  readonly allCategories = signal(false);

  private readonly templates = computed(() => this.session.value()?.templates ?? []);
  readonly today = computed(() => this.session.value()?.today ?? '');

  readonly rate = computed(() => finParseAmount(this.rateText()) ?? this.session.eurRate());

  readonly draft = computed<FinEntryDraft>(() => ({
    type: this.type(),
    amount: finParseAmount(this.amountText()),
    currency: this.currency(),
    rate: this.currency() === 'EUR' ? this.rate() : null,
    fromAccountId: this.fromId(),
    toAccountId: this.toId(),
    categoryId: this.categoryId(),
    personId: this.personId(),
    projectId: this.projectId(),
    projectLineId: this.projectLineId(),
    forPeriod: this.forPeriod(),
    occurredOn: this.occurredOn(),
    comment: this.comment(),
    adjSign: this.type() === 'adjustment' ? this.adjSign() : null,
  }));

  readonly errors = computed(() => finValidateEntry(this.draft(), this.session.ruleContext()));

  readonly needsFrom = computed(() => finNeedsFrom(this.type()));
  readonly needsTo = computed(() => finNeedsTo(this.type()));
  readonly showsCategory = computed(() => this.type() === 'expense');
  readonly showsPerson = computed(() => finShowsPerson(this.type()));
  readonly needsPeriod = computed(() => finNeedsPeriod(this.draft(), this.session.categories()));
  readonly needsPaidBy = computed(() => finNeedsPaidBy(this.draft(), this.session.ruleContext()));

  readonly fromOptions = computed(() =>
    finRankByUse(
      finFromAccounts(this.type(), this.session.accounts()),
      this.templates().map((t) => t.fromAccountId),
    ),
  );
  readonly toOptions = computed(() =>
    finRankByUse(
      finToAccounts(this.type(), this.session.accounts()),
      this.templates().map((t) => t.toAccountId),
    ),
  );
  readonly paidByOptions = computed(() =>
    this.needsPaidBy() ? finOwnerPeople(this.fromId(), this.session.people()) : [],
  );

  private readonly rankedCategories = computed(() =>
    finRankByUse(
      this.session.categories().filter((c) => c.kind === 'expense' && c.isActive),
      this.templates().map((t) => t.categoryId),
    ),
  );
  readonly categoryOptions = computed(() => {
    const all = this.rankedCategories();
    if (this.allCategories()) return all;
    const top = all.slice(0, FIN_MOBILE_TOP_CATEGORIES);
    const picked = all.find((c) => c.id === this.categoryId());
    return picked && !top.includes(picked) ? [...top.slice(0, -1), picked] : top;
  });
  readonly hasMoreCategories = computed(
    () => this.rankedCategories().length > FIN_MOBILE_TOP_CATEGORIES,
  );

  readonly projectLines = computed(
    () => this.session.projectById().get(this.projectId() ?? '')?.lines ?? [],
  );

  readonly personSuggestions = computed<readonly FinPerson[]>(() => {
    const people = this.session.people().filter((p) => p.isActive && p.kind !== 'owner_person');
    const query = this.personQuery().trim().toLowerCase();
    if (query) {
      return people
        .filter((p) => p.id !== this.personId() && p.name.toLowerCase().includes(query))
        .slice(0, PERSON_SUGGESTIONS);
    }
    const ids = new Set(this.templates().map((t) => t.personId));
    return people.filter((p) => ids.has(p.id)).slice(0, PERSON_SUGGESTIONS - 1);
  });

  constructor() {
    // Keep From / To valid for the type (most used first) once the lookups are there.
    effect(() => {
      const from = this.fromOptions();
      if (this.needsFrom() && !from.some((a) => a.id === this.fromId())) {
        this.fromId.set(from[0]?.id ?? null);
      }
    });
    effect(() => {
      if (!this.needsTo()) return;
      const options = this.toOptions();
      const from = this.type() === 'transfer' ? this.fromId() : null;
      const current = this.toId();
      if (!options.some((a) => a.id === current) || current === from) {
        this.toId.set(options.find((a) => a.id !== from)?.id ?? null);
      }
    });
  }

  press(key: FinKeypadKey): void {
    this.amountText.update((text) => finKeypadPress(text, key));
  }

  pickCategory(id: string): void {
    this.categoryId.set(id);
    if (this.needsPeriod() && !this.forPeriod() && this.today()) {
      this.forPeriod.set(finPreviousMonth(this.today()));
    }
  }

  pickFrom(id: string): void {
    this.fromId.set(id);
    // A different source: the previous owner's "Paid by" person no longer applies.
    const person = this.session.personById().get(this.personId() ?? '');
    if (person?.ownerAccountId && person.ownerAccountId !== id) {
      this.personId.set(null);
      this.personQuery.set('');
    }
  }

  pickPerson(person: FinPerson): void {
    this.personId.set(person.id);
    this.personQuery.set(person.name);
  }

  typePerson(text: string): void {
    this.personQuery.set(text);
    const current = this.session.personById().get(this.personId() ?? '');
    if (current?.name !== text) this.personId.set(null);
  }

  pickProject(id: string): void {
    this.projectId.set(id || null);
    this.projectLineId.set(null);
  }

  toggleCurrency(): void {
    this.currency.update((c) => (c === 'PLN' ? 'EUR' : 'PLN'));
  }

  /** Edit entry: every field from the saved entry. */
  load(entry: FinEntryListItem): void {
    this.type.set(entry.type);
    this.amountText.set(finInputText(entry.amount));
    this.currency.set(entry.currency);
    this.rateText.set(entry.currency === 'EUR' ? finInputText(entry.rate) : '');
    this.fromId.set(entry.from?.id ?? null);
    this.toId.set(entry.to?.id ?? null);
    this.categoryId.set(entry.category?.id ?? null);
    this.personId.set(entry.person?.id ?? null);
    this.personQuery.set(entry.person?.name ?? '');
    this.projectId.set(entry.project?.id ?? null);
    this.projectLineId.set(entry.projectLine?.id ?? null);
    this.forPeriod.set(entry.forPeriod ? entry.forPeriod.slice(0, 7) : null);
    this.occurredOn.set(entry.occurredOn);
    this.comment.set(entry.comment ?? '');
    this.adjSign.set(entry.adjSign ?? 1);
  }

  apply(template: FinTemplate): void {
    this.type.set(template.type);
    this.fromId.set(template.fromAccountId);
    this.toId.set(template.toAccountId);
    this.categoryId.set(template.categoryId);
    this.personId.set(template.personId);
    this.personQuery.set(this.session.personById().get(template.personId ?? '')?.name ?? '');
    this.projectId.set(template.projectId);
    this.projectLineId.set(null);
    this.currency.set(template.currency);
    this.amountText.set(finInputText(template.amount));
    this.forPeriod.set(null);
    if (template.categoryId) this.pickCategory(template.categoryId);
  }
}
