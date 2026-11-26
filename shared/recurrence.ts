// ── Recurrence engine ───────────────────────────────────────────────────────
// A recurrence is a RULE, not a table of rows. Given a start date and a rule we
// compute the dates the user actually asked for — never the whole 2025–2200
// range. That is what keeps a "every day" activity from writing 64,000 rows.
import { addDays, diffDays, isValidKey, parseKey, toKey, weekdayOf } from "./dates";

export const REPEAT_MODES = [
  "none",
  "daily",
  "weekdays",
  "weekends",
  "weekly",
  "custom-weekdays",
  "custom-dates",
] as const;

export type RepeatMode = (typeof REPEAT_MODES)[number];

export type Recurrence = {
  mode: RepeatMode;
  /** For custom-weekdays: 0=Sun … 6=Sat. */
  weekdays?: number[];
  /** For custom-dates: explicit date keys. */
  dates?: string[];
  /** Inclusive end of the series. Omitted = 1 year from the start, capped. */
  until?: string;
};

export const REPEAT_LABELS: Record<RepeatMode, string> = {
  none: "Does not repeat",
  daily: "Every day",
  weekdays: "Every weekday (Mon–Fri)",
  weekends: "Every weekend (Sat–Sun)",
  weekly: "Weekly on the same day",
  "custom-weekdays": "Selected weekdays",
  "custom-dates": "Selected dates",
};

/** Hard ceiling on how many occurrences one series may materialise. */
export const MAX_OCCURRENCES = 400;

/**
 * Expand a rule into concrete date keys, starting at `startKey`.
 *
 * `horizonDays` bounds the window (default 365). The result always includes the
 * start date itself when it matches the rule, and is sorted ascending.
 */
export function expandRecurrence(
  startKey: string,
  rule: Recurrence,
  horizonDays = 365,
): string[] {
  if (!isValidKey(startKey)) return [];
  if (rule.mode === "none") return [startKey];

  const until = rule.until && isValidKey(rule.until) ? rule.until : null;
  const limit = Math.min(horizonDays, until ? diffDays(startKey, until) : horizonDays);
  if (limit < 0) return [];

  if (rule.mode === "custom-dates") {
    const set = new Set((rule.dates ?? []).filter(isValidKey));
    set.add(startKey);
    return [...set].sort().slice(0, MAX_OCCURRENCES);
  }

  const out: string[] = [];
  const startWeekday = weekdayOf(startKey);
  const wanted = new Set(rule.weekdays ?? []);

  for (let i = 0; i <= limit && out.length < MAX_OCCURRENCES; i++) {
    const key = addDays(startKey, i);
    if (until && key > until) break;
    const wd = weekdayOf(key);
    let match = false;
    switch (rule.mode) {
      case "daily":
        match = true;
        break;
      case "weekdays":
        match = wd >= 1 && wd <= 5;
        break;
      case "weekends":
        match = wd === 0 || wd === 6;
        break;
      case "weekly":
        match = wd === startWeekday;
        break;
      case "custom-weekdays":
        match = wanted.has(wd);
        break;
    }
    if (match) out.push(key);
  }
  return out;
}

/** Human sentence for a rule, used in the UI and in series labels. */
export function describeRecurrence(rule: Recurrence, startKey: string): string {
  if (rule.mode === "none") return "Does not repeat";
  if (rule.mode === "custom-weekdays") {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const list = (rule.weekdays ?? []).slice().sort().map((d) => names[d]);
    return list.length ? `Every ${list.join(", ")}` : "Selected weekdays";
  }
  if (rule.mode === "custom-dates") {
    const n = (rule.dates ?? []).length;
    return `${n} selected date${n === 1 ? "" : "s"}`;
  }
  if (rule.mode === "weekly") {
    const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return `Every ${names[weekdayOf(startKey)]}`;
  }
  return REPEAT_LABELS[rule.mode];
}

/** Guard used by the API: reject a rule that would produce nothing. */
export function recurrenceIsUsable(rule: Recurrence): boolean {
  if (rule.mode === "custom-weekdays") return (rule.weekdays ?? []).length > 0;
  if (rule.mode === "custom-dates") return (rule.dates ?? []).length > 0;
  return true;
}

export function monthOfKey(key: string): { year: number; month: number } {
  const p = parseKey(key);
  return { year: p.year, month: p.month };
}

export function keyFromParts(year: number, month: number, day: number): string {
  return toKey(year, month, day);
}
