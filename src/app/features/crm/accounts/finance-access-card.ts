import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';

import { I18nService } from '@core/i18n/i18n.service';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { FinanceService } from '@services/finance/finance.service';
import type { FinMemberRole, FinRole } from '@services/finance/finance.types';
import { UiSwitch } from '@ui/form/ui-switch';

/**
 * Accounts › employee: "Finance portal" access (F-D2). Switch on = a `fin_members` row with
 * Basic or Manager; super admins are the implicit Owner and have no switch. Super admins only
 * reach this page (route guard); the API checks again.
 */
@Component({
  selector: 'app-finance-access-card',
  imports: [TranslatePipe, UiSwitch],
  template: `
    <section class="profile-panel" aria-labelledby="finance-access-title">
      <h2 id="finance-access-title">{{ 'fin.access.title' | translate }}</h2>
      @if (role() === 'owner') {
        <p class="owner">
          <b>{{ 'fin.role.owner' | translate }}</b> · {{ 'fin.access.ownerHint' | translate }}
        </p>
      } @else {
        <app-ui-switch
          [label]="'fin.access.switch' | translate"
          [checked]="enabled()"
          [disabled]="saving()"
          (checkedChange)="toggle($event)"
        />
        @if (enabled()) {
          <div class="roles" role="radiogroup" [attr.aria-label]="'fin.access.role' | translate">
            @for (r of roles; track r) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="selected() === r"
                [disabled]="saving()"
                (click)="setRole(r)"
              >
                {{ roleLabel(r) }}
              </button>
            }
          </div>
          <p class="hint">
            {{
              (selected() === 'manager' ? 'fin.access.managerHint' : 'fin.access.basicHint')
                | translate
            }}
          </p>
        } @else {
          <p class="hint">{{ 'fin.access.offHint' | translate }}</p>
        }
        @if (message(); as text) {
          <p class="msg" [class.msg--error]="failed()" role="status">{{ text }}</p>
        }
      }
    </section>
  `,
  styles: `
    .profile-panel {
      display: grid;
      gap: var(--ui-space-3);
      padding: var(--ui-space-5);
      border: 1px solid var(--ui-border);
      border-radius: var(--ui-radius-lg);
      background: var(--ui-surface-raised);
      box-shadow: var(--ui-shadow-1);
    }

    h2 {
      margin: 0;
      font-size: 1rem;
    }

    .roles {
      display: inline-flex;
      justify-self: start;
      gap: 2px;
      padding: 3px;
      border-radius: var(--ui-radius-md);
      background: var(--ui-ink-180);

      button {
        min-width: 96px;
        height: 32px;
        border: 0;
        border-radius: var(--ui-radius-sm);
        background: transparent;
        color: var(--ui-text);
        font: inherit;
        font-size: 0.875rem;
        cursor: pointer;
      }

      button[aria-checked='true'] {
        background: var(--ui-surface-raised);
        box-shadow: var(--ui-shadow-1);
        font-weight: 600;
      }
    }

    .owner,
    .hint,
    .msg {
      margin: 0;
      font-size: 0.875rem;
    }

    .hint {
      color: var(--ui-text-muted);
    }

    .msg--error {
      color: var(--ui-danger);
    }
  `,
})
export class FinanceAccessCard {
  private readonly finance = inject(FinanceService);
  private readonly i18n = inject(I18nService);

  readonly userId = input.required<string>();
  /** `financeRole` from `/v1/users` (`owner` for super admins). */
  readonly role = input<FinRole | null>(null);
  readonly changed = output<FinMemberRole | null>();

  protected readonly roles: readonly FinMemberRole[] = ['basic', 'manager'];
  protected readonly selected = linkedSignal<FinMemberRole | null>(() => {
    const role = this.role();
    return role === 'basic' || role === 'manager' ? role : null;
  });
  protected readonly enabled = computed(() => this.selected() !== null);
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly failed = signal(false);

  protected roleLabel(role: FinMemberRole): string {
    return this.i18n.t(role === 'manager' ? 'fin.role.manager' : 'fin.role.basic');
  }

  protected toggle(on: boolean): void {
    void this.save(on ? (this.selected() ?? 'basic') : null);
  }

  protected setRole(role: FinMemberRole): void {
    if (role !== this.selected()) void this.save(role);
  }

  private async save(role: FinMemberRole | null): Promise<void> {
    const previous = this.selected();
    this.selected.set(role);
    this.saving.set(true);
    this.message.set('');
    try {
      if (role) await this.finance.grantAccess(this.userId(), { role });
      else await this.finance.revokeAccess(this.userId());
      this.failed.set(false);
      this.message.set(this.i18n.t('fin.access.saved'));
      this.changed.emit(role);
    } catch {
      this.selected.set(previous);
      this.failed.set(true);
      this.message.set(this.i18n.t('fin.access.error'));
    } finally {
      this.saving.set(false);
    }
  }
}
