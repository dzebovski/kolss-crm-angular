import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '@core/i18n/translate.pipe';
import type { V2TaskCounts, V2TaskList } from '@domain/v2/task.types';
import { V2_TASK_VIEW_LABEL, type V2TaskTitledView } from './v2-task-labels';
import type { V2TasksPageView } from './v2-tasks-query';

interface NavLink {
  readonly view: V2TaskTitledView;
  readonly count: number | null;
  readonly danger: boolean;
}

// Views and task lists (Tasks-my-day-panel.dc.html, left card, 248px): My day, Upcoming, All
// tasks (admins, curators), Team (super admins; not drawn, added 2026-12-02), Done, then TASK LISTS with a + button and `done/total` per list.
// The links keep the search and the source chips and drop the task selection.
@Component({
  selector: 'app-v2-tasks-sidebar',
  imports: [RouterLink, TranslatePipe],
  template: `
    <nav class="v2-tasks-nav" [attr.aria-label]="'v2.tasks.nav.label' | translate">
      @for (link of links(); track link.view) {
        <a
          class="v2-tasks-nav__item"
          routerLink="."
          [queryParams]="{
            view: link.view === 'my_day' ? null : link.view,
            list: null,
            task: null,
            who: null,
          }"
          queryParamsHandling="merge"
          [attr.aria-current]="link.view === view() && !listId() ? 'page' : null"
        >
          <span>{{ label(link.view) | translate }}</span>
          @if (link.count !== null) {
            <span class="v2-tasks-nav__count" [class.v2-tasks-nav__count--danger]="link.danger">
              {{
                link.danger
                  ? ('v2.tasks.nav.overdue' | translate: { count: link.count })
                  : link.count
              }}
            </span>
          }
        </a>
      }

      <div class="v2-tasks-nav__lists-head">
        <span class="v2-tasks-nav__lists-title">{{ 'v2.tasks.nav.lists' | translate }}</span>
        <button
          type="button"
          class="v2-tasks-nav__add"
          [attr.aria-label]="'v2.tasks.nav.newList' | translate"
          (click)="newList.emit()"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
        </button>
      </div>

      @if (listsFailed()) {
        <p class="v2-tasks-nav__note" role="alert">{{ 'v2.tasks.nav.listsError' | translate }}</p>
      }
      @for (list of lists(); track list.id) {
        <a
          class="v2-tasks-nav__item"
          routerLink="."
          [queryParams]="{ view: null, list: list.id, task: null, who: null }"
          queryParamsHandling="merge"
          [attr.aria-current]="list.id === listId() ? 'page' : null"
        >
          <span class="v2-tasks-nav__dot" [style.background]="list.color" aria-hidden="true"></span>
          <span class="v2-tasks-nav__name">{{ list.name }}</span>
          <span class="v2-tasks-nav__count">{{ list.doneCount }}/{{ list.taskCount }}</span>
        </a>
      }

      <p class="v2-tasks-nav__note">{{ 'v2.tasks.nav.listsNote' | translate }}</p>
    </nav>
  `,
  styleUrl: './v2-tasks-sidebar.scss',
})
export class V2TasksSidebar {
  readonly view = input.required<V2TasksPageView>();
  readonly listId = input<string | null>(null);
  readonly counts = input<V2TaskCounts | null>(null);
  readonly lists = input<readonly V2TaskList[]>([]);
  readonly listsFailed = input(false);
  /** "All tasks" is for admins and curators. */
  readonly canViewAll = input(false);
  /** "Team" is for super admins. */
  readonly canViewTeam = input(false);

  readonly newList = output<void>();

  protected readonly links = computed<readonly NavLink[]>(() => {
    const counts = this.counts();
    const links: NavLink[] = [
      {
        view: 'my_day',
        count: counts?.myDay ?? null,
        danger: false,
      },
      {
        view: 'upcoming',
        count: counts?.upcoming ?? null,
        danger: false,
      },
    ];
    if (this.canViewAll()) {
      links.push({
        view: 'all',
        count: counts?.overdue ?? null,
        danger: true,
      });
    }
    if (this.canViewTeam()) {
      links.push({ view: 'team', count: null, danger: false });
    }
    links.push({ view: 'done', count: null, danger: false });
    return links;
  });

  protected label(view: V2TaskTitledView): (typeof V2_TASK_VIEW_LABEL)[V2TaskTitledView] {
    return V2_TASK_VIEW_LABEL[view];
  }
}
