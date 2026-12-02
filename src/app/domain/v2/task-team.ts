import { ROLE_SUPER_ADMIN } from '@core/roles/roles';
import { calendarDayDiff } from './date-format';
import { v2ParseTaskDate, v2TaskIsOverdue, type V2TaskAssignable } from './task-view';
import type { V2Task } from './task.types';

/**
 * Team view of the Tasks page (super admin): everyone's open tasks of the `all` feed counted
 * per office and per person. Pure; the caller passes `now`, the offices to show and the active
 * people of each office (so someone with nothing planned still gets a row with zeros).
 */

export interface V2TeamCounts {
  readonly overdue: number;
  /** Open, due today and not overdue. */
  readonly today: number;
  /** Open, due after today or without a date. */
  readonly upcoming: number;
  /** Finished today (the `all` feed returns only today's done items). */
  readonly doneToday: number;
}

export interface V2TeamRow extends V2TeamCounts {
  /** `null` = tasks nobody is assigned to. */
  readonly assigneeId: string | null;
  readonly name: string;
  /** Days past due of the oldest overdue item, 0 when nothing is overdue. */
  readonly oldestOverdueDays: number;
}

export interface V2TeamOffice {
  readonly officeId: string;
  readonly officeCode: string;
  readonly totals: V2TeamCounts;
  readonly rows: readonly V2TeamRow[];
}

export interface V2TeamOfficeInput {
  readonly id: string;
  readonly code: string;
}

export interface V2TeamPersonInput {
  readonly id: string;
  readonly name: string;
  readonly officeIds: readonly string[];
}

/**
 * The people who get a row even with nothing planned: active office members. Super admins are
 * no office's members, so they show only where they have tasks.
 */
export function v2TeamPeople(employees: readonly V2TaskAssignable[]): readonly V2TeamPersonInput[] {
  return employees
    .filter((employee) => employee.status === 'active' && employee.role !== ROLE_SUPER_ADMIN)
    .map((employee) => ({
      id: employee.id,
      name: employee.displayName,
      officeIds: employee.officeUuids,
    }));
}

const ZERO: V2TeamCounts = { overdue: 0, today: 0, upcoming: 0, doneToday: 0 };

type Bucket = keyof V2TeamCounts;

function bucketOf(task: V2Task, now: Date): Bucket {
  if (task.status === 'done') return 'doneToday';
  if (v2TaskIsOverdue(task, now)) return 'overdue';
  const date = v2ParseTaskDate(task.dueDate);
  return date && calendarDayDiff(date, now) <= 0 ? 'today' : 'upcoming';
}

function overdueDays(task: V2Task, now: Date): number {
  const date = v2ParseTaskDate(task.dueDate);
  const offset = date ? calendarDayDiff(date, now) : 0;
  return Math.max(task.overdueDays, -offset, 1);
}

function add(counts: V2TeamCounts, bucket: Bucket): V2TeamCounts {
  return { ...counts, [bucket]: counts[bucket] + 1 };
}

/** Worst first: overdue, then today, then the open load; people by name; unassigned last. */
function compareRows(a: V2TeamRow, b: V2TeamRow): number {
  if ((a.assigneeId === null) !== (b.assigneeId === null)) return a.assigneeId === null ? 1 : -1;
  return (
    b.overdue - a.overdue ||
    b.today - a.today ||
    b.upcoming - a.upcoming ||
    a.name.localeCompare(b.name)
  );
}

export function v2TaskTeamSummary(
  tasks: readonly V2Task[],
  offices: readonly V2TeamOfficeInput[],
  people: readonly V2TeamPersonInput[],
  now: Date,
): readonly V2TeamOffice[] {
  return offices.map((office) => {
    const rows = new Map<string, V2TeamRow>();
    const rowFor = (id: string | null, name: string): V2TeamRow =>
      rows.get(id ?? '') ?? { ...ZERO, assigneeId: id, name, oldestOverdueDays: 0 };

    for (const person of people) {
      if (person.officeIds.includes(office.id)) rows.set(person.id, rowFor(person.id, person.name));
    }

    let totals = ZERO;
    for (const task of tasks) {
      if (task.officeId !== office.id) continue;
      const bucket = bucketOf(task, now);
      totals = add(totals, bucket);
      const id = task.assignee?.id ?? null;
      const row = rowFor(id, task.assignee?.name ?? '');
      rows.set(id ?? '', {
        ...row,
        ...add(row, bucket),
        oldestOverdueDays:
          bucket === 'overdue'
            ? Math.max(row.oldestOverdueDays, overdueDays(task, now))
            : row.oldestOverdueDays,
      });
    }

    return {
      officeId: office.id,
      officeCode: office.code,
      totals,
      rows: [...rows.values()].sort(compareRows),
    };
  });
}

/** Sum of the offices' totals, for the cards above the tables. */
export function v2TeamTotals(offices: readonly V2TeamOffice[]): V2TeamCounts {
  return offices.reduce<V2TeamCounts>(
    (sum, office) => ({
      overdue: sum.overdue + office.totals.overdue,
      today: sum.today + office.totals.today,
      upcoming: sum.upcoming + office.totals.upcoming,
      doneToday: sum.doneToday + office.totals.doneToday,
    }),
    ZERO,
  );
}
