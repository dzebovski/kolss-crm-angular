// Period math of the Finance reports (F7, boards Report*): presets Month / Quarter / Year /
// Custom (+ All time for Projects P&L), stepping back and forth, and the month list of a range.
// Days are calendar days `YYYY-MM-DD`, computed in UTC so the browser zone never shifts them.

export type FinReportPreset = 'month' | 'quarter' | 'year' | 'custom' | 'all';
export type FinStepPreset = 'month' | 'quarter' | 'year';

export interface FinDayRange {
  readonly from: string;
  readonly to: string;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function finIsDay(value: string | null | undefined): value is string {
  const match = value ? DAY.exec(value) : null;
  if (!match) return false;
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  return date.toISOString().slice(0, 10) === value;
}

function iso(year: number, monthIndex: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

function parts(day: string): { year: number; month: number } {
  return { year: +day.slice(0, 4), month: +day.slice(5, 7) - 1 };
}

const SPAN: Readonly<Record<FinStepPreset, number>> = { month: 1, quarter: 3, year: 12 };

/** First day of the period of `preset` that contains `anchor`. */
export function finPeriodStart(preset: FinStepPreset, anchor: string): string {
  const { year, month } = parts(anchor);
  if (preset === 'year') return iso(year, 0, 1);
  if (preset === 'quarter') return iso(year, month - (month % 3), 1);
  return iso(year, month, 1);
}

/**
 * Range of the period containing `anchor`; the end is capped at `today` when the period is the
 * current one (reports never show future months).
 */
export function finPresetRange(preset: FinStepPreset, anchor: string, today: string): FinDayRange {
  const from = finPeriodStart(preset, anchor);
  const { year, month } = parts(from);
  const end = iso(year, month + SPAN[preset], 0);
  return { from, to: from <= today && today < end ? today : end };
}

/** Anchor of the previous (`step` −1) or next (+1) period. */
export function finShiftPeriod(preset: FinStepPreset, anchor: string, step: -1 | 1): string {
  const { year, month } = parts(finPeriodStart(preset, anchor));
  return iso(year, month + step * SPAN[preset], 1);
}

/** The next period starts after today: no "next" button. */
export function finIsLastPeriod(preset: FinStepPreset, anchor: string, today: string): boolean {
  return finShiftPeriod(preset, anchor, 1) > today;
}

/** `YYYY-MM` of every month the range touches, oldest first. */
export function finMonthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  if (from > to) return out;
  const { year } = parts(from);
  let { month } = parts(from);
  const last = to.slice(0, 7);
  for (let guard = 0; guard < 600; guard += 1) {
    const key = iso(year, month, 1).slice(0, 7);
    if (key > last) break;
    out.push(key);
    month += 1;
  }
  return out;
}

/** `YYYY-MM-DD` of the viewer's local "today". */
export function finToday(now: Date = new Date()): string {
  return iso(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Custom range from two typed days; `null` while invalid (missing or reversed). */
export function finCustomRange(from: string, to: string): FinDayRange | null {
  if (!finIsDay(from) || !finIsDay(to) || from > to) return null;
  return { from, to };
}

/** First and last day of a `YYYY-MM` month. */
export function finMonthRange(month: string): FinDayRange {
  const { year, month: index } = parts(`${month}-01`);
  return { from: iso(year, index, 1), to: iso(year, index + 1, 0) };
}
