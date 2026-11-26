// ── Calendar engine: 2025-01-01 → 2200-12-31 ────────────────────────────────
// Every date is handled as a plain "YYYY-MM-DD" string and every arithmetic
// operation goes through UTC. Using local-time Date objects here would make a
// date shift by one day for anyone east or west of the server, which is exactly
// the bug that makes a calendar show the wrong weekday.
//
// Nothing in this file enumerates dates. Months, weekdays and leap years are
// computed, so the whole 176-year range costs nothing to support.

export const MIN_YEAR = 2025;
export const MAX_YEAR = 2200;

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export const WEEKDAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
] as const;

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Gregorian leap year. 2100 is NOT a leap year; 2000 and 2400 are. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month1: number): number {
  const table = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month1 === 2 && isLeapYear(year)) return 29;
  return table[month1 - 1];
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Build a canonical date key. */
export function toKey(year: number, month1: number, day: number): string {
  return `${year}-${pad2(month1)}-${pad2(day)}`;
}

export function parseKey(key: string): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function isValidKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const { year, month, day } = parseKey(key);
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/** UTC midnight for a date key — the only Date this module creates. */
export function toUTC(key: string): Date {
  const { year, month, day } = parseKey(key);
  return new Date(Date.UTC(year, month - 1, day));
}

export function fromUTC(d: Date): string {
  return toKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** 0 = Sunday … 6 = Saturday. Computed, never looked up. */
export function weekdayOf(key: string): number {
  return toUTC(key).getUTCDay();
}

export function addDays(key: string, n: number): string {
  const d = toUTC(key);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function addMonths(year: number, month1: number, n: number): { year: number; month: number } {
  const total = year * 12 + (month1 - 1) + n;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

export function clampYear(year: number): number {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, year));
}

/** Days between two keys (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** Today in the visitor's own timezone, clamped into the supported range. */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const clamped = Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
  if (clamped !== y) return toKey(clamped, 1, 1);
  return toKey(y, m, d);
}

export type CalendarCell = {
  key: string;
  day: number;
  inMonth: boolean;
  weekday: number;
};

/**
 * The 6×7 grid for a month, starting on `weekStart` (0 = Sunday, 1 = Monday).
 * Leading/trailing days come from the adjacent months so the grid is always
 * rectangular — that is what makes the layout stable as you page through years.
 */
export function monthGrid(year: number, month1: number, weekStart = 1): CalendarCell[] {
  const first = toKey(year, month1, 1);
  const firstWeekday = weekdayOf(first);
  const lead = (firstWeekday - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const key = addDays(start, i);
    const p = parseKey(key);
    cells.push({
      key,
      day: p.day,
      inMonth: p.year === year && p.month === month1,
      weekday: weekdayOf(key),
    });
  }
  return cells;
}

/** Weekday labels in the order the grid renders them. */
export function weekdayLabels(weekStart = 1): string[] {
  return Array.from({ length: 7 }, (_, i) => WEEKDAY_SHORT[(weekStart + i) % 7]);
}

export function formatDateLong(key: string): string {
  const { year, month, day } = parseKey(key);
  return `${WEEKDAY_NAMES[weekdayOf(key)]}, ${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatDateShort(key: string): string {
  const { year, month, day } = parseKey(key);
  return `${day} ${MONTH_SHORT[month - 1]} ${year}`;
}

/** Minutes from midnight → "09:30" (24h) or "9:30 AM" (12h). */
export function formatMinutes(minutes: number, timeFormat: "12" | "24" = "24"): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (timeFormat === "24") return `${pad2(h)}:${pad2(mm)}`;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(mm)} ${suffix}`;
}

/** "09:30" → 570. Returns null for anything that is not a valid time. */
export function parseTime(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

export function minutesToTimeInput(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/** Every date key in a month — used for "apply template to whole month". */
export function monthKeys(year: number, month1: number): string[] {
  const n = daysInMonth(year, month1);
  return Array.from({ length: n }, (_, i) => toKey(year, month1, i + 1));
}

export function startOfWeek(key: string, weekStart = 1): string {
  const wd = weekdayOf(key);
  return addDays(key, -((wd - weekStart + 7) % 7));
}

export function weekKeys(key: string, weekStart = 1): string[] {
  const start = startOfWeek(key, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Half-open interval overlap: [aStart, aEnd) vs [bStart, bEnd).
 * Touching edges (10:00–11:00 and 11:00–12:00) do NOT overlap, which is what
 * back-to-back activities need. This mirrors the SQL predicate in
 * server/db.ts findConflicts, so the client warning and the server refusal
 * can never disagree.
 */
export function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}
