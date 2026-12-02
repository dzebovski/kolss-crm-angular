import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { V2TeamCounts, V2TeamOffice } from '@domain/v2/task-team';

export interface V2TeamOfficeView extends V2TeamOffice {
  readonly label: string;
}

// Team view of the Tasks page (super admins; not drawn, built 2026-12-02 in the Tasks style):
// totals over the offices shown, then one card per office with a row per person. A person's
// name opens All tasks filtered to them; the office comes from the header switcher.
@Component({
  selector: 'app-v2-tasks-team',
  imports: [RouterLink, TranslatePipe],
  template: `
    <ul class="v2-team__cards" [attr.aria-label]="'v2.tasks.team.cards' | translate">
      <li class="v2-team__card" [class.v2-team__card--danger]="totals().overdue > 0">
        <span class="v2-team__card-label">{{ 'v2.tasks.team.col.overdue' | translate }}</span>
        <span class="v2-team__card-value">{{ totals().overdue }}</span>
      </li>
      <li class="v2-team__card">
        <span class="v2-team__card-label">{{ 'v2.tasks.team.col.today' | translate }}</span>
        <span class="v2-team__card-value">{{ totals().today }}</span>
      </li>
      <li class="v2-team__card">
        <span class="v2-team__card-label">{{ 'v2.tasks.team.col.upcoming' | translate }}</span>
        <span class="v2-team__card-value">{{ totals().upcoming }}</span>
      </li>
      <li class="v2-team__card">
        <span class="v2-team__card-label">{{ 'v2.tasks.team.col.doneToday' | translate }}</span>
        <span class="v2-team__card-value">{{ totals().doneToday }}</span>
      </li>
    </ul>

    @for (office of offices(); track office.officeId) {
      <section class="v2-team__office" [attr.aria-labelledby]="'v2-team-' + office.officeId">
        <header class="v2-team__head">
          <h3 class="v2-team__office-name" [id]="'v2-team-' + office.officeId">
            {{ office.label }}
          </h3>
          @if (office.totals.overdue > 0) {
            <span class="v2-team__pill v2-team__pill--danger">
              {{ 'v2.tasks.nav.overdue' | translate: { count: office.totals.overdue } }}
            </span>
          }
        </header>

        @if (office.rows.length === 0) {
          <p class="v2-team__empty">{{ 'v2.tasks.team.empty' | translate }}</p>
        } @else {
          <table class="v2-team__table">
            <thead>
              <tr>
                <th scope="col">{{ 'v2.tasks.team.col.person' | translate }}</th>
                <th scope="col" class="v2-team__num">
                  {{ 'v2.tasks.team.col.overdue' | translate }}
                </th>
                <th scope="col" class="v2-team__num">
                  {{ 'v2.tasks.team.col.today' | translate }}
                </th>
                <th scope="col" class="v2-team__num">
                  {{ 'v2.tasks.team.col.upcoming' | translate }}
                </th>
                <th scope="col" class="v2-team__num">
                  {{ 'v2.tasks.team.col.doneToday' | translate }}
                </th>
              </tr>
            </thead>
            <tbody>
              @for (row of office.rows; track row.assigneeId) {
                <tr>
                  <th scope="row" class="v2-team__person">
                    @if (row.assigneeId; as id) {
                      <a
                        class="v2-team__person-link"
                        routerLink="."
                        [queryParams]="{ view: 'all', who: id, list: null, task: null }"
                        queryParamsHandling="merge"
                        [attr.aria-label]="
                          'v2.tasks.team.openPerson' | translate: { name: row.name }
                        "
                      >
                        {{ row.name }}
                      </a>
                    } @else {
                      <span class="v2-team__unassigned">
                        {{ 'v2.tasks.team.unassigned' | translate }}
                      </span>
                    }
                  </th>
                  <td class="v2-team__num">
                    <span
                      [class.v2-team__zero]="row.overdue === 0"
                      [class.v2-team__danger]="row.overdue > 0"
                      >{{ row.overdue }}</span
                    >
                    @if (row.oldestOverdueDays > 0) {
                      <span class="v2-team__oldest">
                        {{ 'v2.tasks.team.oldest' | translate: { count: row.oldestOverdueDays } }}
                      </span>
                    }
                  </td>
                  <td class="v2-team__num" [class.v2-team__zero]="row.today === 0">
                    {{ row.today }}
                  </td>
                  <td class="v2-team__num" [class.v2-team__zero]="row.upcoming === 0">
                    {{ row.upcoming }}
                  </td>
                  <td class="v2-team__num" [class.v2-team__zero]="row.doneToday === 0">
                    {{ row.doneToday }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    }
  `,
  styleUrl: './v2-tasks-team.scss',
})
export class V2TasksTeam {
  readonly totals = input.required<V2TeamCounts>();
  readonly offices = input.required<readonly V2TeamOfficeView[]>();
}
