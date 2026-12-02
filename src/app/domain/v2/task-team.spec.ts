import type { V2Task } from './task.types';
import { v2TaskTeamSummary, v2TeamTotals } from './task-team';

// Fri 25 Sep 2026, 14:30.
const NOW = new Date(2026, 8, 25, 14, 30);

const task = (patch: Partial<V2Task> = {}): V2Task => ({
  id: 'manual:t',
  sourceId: 't',
  source: 'manual',
  kind: 'personal',
  subKind: 'task',
  title: 'Task',
  note: '',
  status: 'todo',
  dueDate: '2026-09-25',
  dueTime: null,
  overdueDays: 0,
  officeId: 'waw',
  officeCode: 'warsaw',
  assignee: { id: 'u1', name: 'Kasia' },
  createdBy: null,
  link: null,
  list: null,
  version: 1,
  canManage: true,
  canEdit: true,
  automatic: false,
  ...patch,
});

const OFFICES = [
  { id: 'kyiv', code: 'kyiv' },
  { id: 'waw', code: 'warsaw' },
];

describe('v2TaskTeamSummary', () => {
  it('counts each office apart, in bucket order overdue · today · upcoming · done today', () => {
    const [kyiv, warsaw] = v2TaskTeamSummary(
      [
        task({ dueDate: '2026-09-20', overdueDays: 5 }),
        task({ dueDate: '2026-09-23', overdueDays: 2 }),
        task(),
        task({ dueDate: '2026-09-28' }),
        task({ dueDate: null }),
        task({ status: 'done' }),
        task({ officeId: 'kyiv', officeCode: 'kyiv', assignee: { id: 'u9', name: 'Olena' } }),
      ],
      OFFICES,
      [],
      NOW,
    );
    expect(warsaw.totals).toEqual({ overdue: 2, today: 1, upcoming: 2, doneToday: 1 });
    expect(warsaw.rows).toEqual([
      {
        assigneeId: 'u1',
        name: 'Kasia',
        overdue: 2,
        today: 1,
        upcoming: 2,
        doneToday: 1,
        oldestOverdueDays: 5,
      },
    ]);
    expect(kyiv.totals).toEqual({ overdue: 0, today: 1, upcoming: 0, doneToday: 0 });
  });

  it('lists active people with nothing planned, sorts worst first and puts unassigned last', () => {
    const [, warsaw] = v2TaskTeamSummary(
      [
        task({ assignee: null }),
        task({ assignee: { id: 'u2', name: 'Bartek' } }),
        task({ dueDate: '2026-09-24', overdueDays: 1 }),
      ],
      OFFICES,
      [
        { id: 'u3', name: 'Ania', officeIds: ['waw'] },
        { id: 'u4', name: 'Oksana', officeIds: ['kyiv'] },
      ],
      NOW,
    );
    expect(warsaw.rows.map((row) => row.assigneeId)).toEqual(['u1', 'u2', 'u3', null]);
    expect(warsaw.rows[2]).toMatchObject({ name: 'Ania', overdue: 0, today: 0, upcoming: 0 });
  });

  it('sums the offices for the cards', () => {
    const summary = v2TaskTeamSummary(
      [task(), task({ officeId: 'kyiv', officeCode: 'kyiv', dueDate: '2026-09-01' })],
      OFFICES,
      [],
      NOW,
    );
    expect(v2TeamTotals(summary)).toEqual({ overdue: 1, today: 1, upcoming: 0, doneToday: 0 });
  });
});
