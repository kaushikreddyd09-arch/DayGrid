import { describe, expect, it } from "vitest";
import {
  addDays,
  daysInMonth,
  diffDays,
  formatMinutes,
  isLeapYear,
  isValidKey,
  MAX_YEAR,
  MIN_YEAR,
  monthGrid,
  parseTime,
  startOfWeek,
  toKey,
  weekdayOf,
} from "../shared/dates";
import { expandRecurrence, recurrenceIsUsable } from "../shared/recurrence";
import { overlaps } from "../shared/dates";
import {
  normalizeUsername,
  RECOVERY_FORMAT,
  validatePassword,
  validateUsername,
} from "../shared/username";

// ── Calendar range 2025 → 2200 ──────────────────────────────────────────────
// The requirement is every date in the range, with correct weekdays and leap
// years. These assertions walk the whole range rather than spot-checking, so a
// broken leap rule or a weekday drift cannot slip through.
describe("calendar range 2025–2200", () => {
  it("covers exactly 176 years", () => {
    expect(MIN_YEAR).toBe(2025);
    expect(MAX_YEAR).toBe(2200);
    expect(MAX_YEAR - MIN_YEAR + 1).toBe(176);
  });

  it("counts the leap years in the range correctly", () => {
    let leap = 0;
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) if (isLeapYear(y)) leap += 1;
    // 42 leap years between 2025 and 2200: 2100 and 2200 are centuries that are
    // not divisible by 400, so neither is a leap year.
    expect(leap).toBe(42);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2200)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it("gives February 29 days only in leap years, across the whole range", () => {
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
      expect(daysInMonth(y, 2)).toBe(isLeapYear(y) ? 29 : 28);
    }
  });

  it("accepts every valid date and rejects the invalid ones", () => {
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
      for (let m = 1; m <= 12; m++) {
        const last = daysInMonth(y, m);
        expect(isValidKey(toKey(y, m, 1))).toBe(true);
        expect(isValidKey(toKey(y, m, last))).toBe(true);
        expect(isValidKey(toKey(y, m, last + 1))).toBe(false);
      }
    }
    expect(isValidKey("2024-12-31")).toBe(false);
    expect(isValidKey("2201-01-01")).toBe(false);
    expect(isValidKey("2026-13-01")).toBe(false);
    expect(isValidKey("2026-02-30")).toBe(false);
    expect(isValidKey("not-a-date")).toBe(false);
  });

  it("computes weekdays that agree with the platform Date for every day in range", () => {
    // Walking every day and comparing against Date's own UTC weekday catches any
    // drift in the addDays / weekdayOf arithmetic.
    let key = toKey(MIN_YEAR, 1, 1);
    const end = toKey(MAX_YEAR, 12, 31);
    let checked = 0;
    while (key <= end) {
      const [y, m, d] = key.split("-").map(Number);
      const expected = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      if (weekdayOf(key) !== expected) {
        throw new Error(`weekday mismatch on ${key}: ${weekdayOf(key)} vs ${expected}`);
      }
      checked += 1;
      key = addDays(key, 1);
    }
    expect(checked).toBe(64_282);
  });

  it("knows the weekday of specific landmark dates", () => {
    expect(weekdayOf("2028-02-29")).toBe(2); // Tuesday
    expect(weekdayOf("2100-02-28")).toBe(0); // Sunday
    expect(weekdayOf("2026-11-25")).toBe(3); // Wednesday
    expect(diffDays("2025-01-01", "2200-12-31")).toBe(64_281);
  });

  it("builds a grid that always contains the 1st and the last day of the month", () => {
    for (const [y, m] of [
      [2025, 1],
      [2028, 2],
      [2100, 2],
      [2200, 12],
    ] as const) {
      const cells = monthGrid(y, m, 1);
      expect(cells).toHaveLength(42);
      expect(cells.some((c) => c.key === toKey(y, m, 1))).toBe(true);
      expect(cells.some((c) => c.key === toKey(y, m, daysInMonth(y, m)))).toBe(true);
      expect(cells[0].weekday).toBe(1);
    }
  });

  it("starts a week on the configured day", () => {
    expect(startOfWeek("2026-11-25", 1)).toBe("2026-11-23");
    expect(startOfWeek("2026-11-25", 0)).toBe("2026-11-22");
  });

  it("formats and parses times in both conventions", () => {
    expect(formatMinutes(570, "24")).toBe("09:30");
    expect(formatMinutes(570, "12")).toBe("9:30 AM");
    expect(formatMinutes(0, "12")).toBe("12:00 AM");
    expect(formatMinutes(720, "12")).toBe("12:00 PM");
    expect(formatMinutes(1439, "24")).toBe("23:59");
    expect(parseTime("09:30")).toBe(570);
    expect(parseTime("00:00")).toBe(0);
    expect(parseTime("23:59")).toBe(1439);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("9:5")).toBeNull();
    expect(parseTime("")).toBeNull();
  });
});

// ── Recurrence: rules, not rows ─────────────────────────────────────────────
describe("recurrence expansion", () => {
  it("does not repeat: one date only", () => {
    expect(expandRecurrence("2026-11-25", { mode: "none" })).toEqual(["2026-11-25"]);
  });

  it("every day within a one-year horizon never writes tens of thousands of rows", () => {
    const dates = expandRecurrence("2026-01-01", { mode: "daily" });
    expect(dates).toHaveLength(366);
    expect(dates[0]).toBe("2026-01-01");
  });

  it("weekdays skips Saturday and Sunday", () => {
    const dates = expandRecurrence("2026-11-23", { mode: "weekdays", until: "2026-11-29" });
    expect(dates).toEqual(["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"]);
  });

  it("weekends picks only Saturday and Sunday", () => {
    const dates = expandRecurrence("2026-11-23", { mode: "weekends", until: "2026-11-30" });
    expect(dates).toEqual(["2026-11-28", "2026-11-29"]);
  });

  it("weekly lands on the same weekday every time", () => {
    const dates = expandRecurrence("2026-11-25", { mode: "weekly", until: "2026-12-31" });
    expect(dates.every((d) => weekdayOf(d) === 3)).toBe(true);
    expect(dates).toContain("2026-12-02");
  });

  it("custom weekdays honours the selection", () => {
    const dates = expandRecurrence("2026-11-23", {
      mode: "custom-weekdays",
      weekdays: [1, 3],
      until: "2026-12-06",
    });
    expect(dates.every((d) => [1, 3].includes(weekdayOf(d)))).toBe(true);
    expect(dates).toEqual(["2026-11-23", "2026-11-25", "2026-11-30", "2026-12-02"]);
  });

  it("an every-Monday activity lands on the Mondays only", () => {
    const dates = expandRecurrence("2026-11-23", {
      mode: "custom-weekdays",
      weekdays: [1],
      until: "2026-12-21",
    });
    expect(dates).toEqual(["2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"]);
  });

  it("caps expansion and refuses a rule with no days", () => {
    expect(expandRecurrence("2026-01-01", { mode: "daily" }, 10_000).length).toBeLessThanOrEqual(400);
    expect(recurrenceIsUsable({ mode: "custom-weekdays", weekdays: [] })).toBe(false);
    expect(recurrenceIsUsable({ mode: "custom-weekdays", weekdays: [2] })).toBe(true);
  });
});

// ── Username and password rules ─────────────────────────────────────────────
describe("username rules", () => {
  it("normalises case and whitespace, so karthik26 = KARTHIK26", () => {
    expect(normalizeUsername("  Karthik26 ")).toBe("karthik26");
    expect(normalizeUsername("KARTHIK26")).toBe("karthik26");
    expect(normalizeUsername("karthik26")).toBe("karthik26");
  });

  it("accepts a reasonable username", () => {
    expect(validateUsername("karthik26")).toBeNull();
    expect(validateUsername("a_b-c.1")).toBeNull();
  });

  it("rejects short, long, spaced and decorated usernames", () => {
    expect(validateUsername("ab")).toMatch(/not valid/i);
    expect(validateUsername("a".repeat(25))).toMatch(/not valid/i);
    expect(validateUsername("karthik 26")).toMatch(/not valid/i);
    expect(validateUsername("karthik@26")).toMatch(/not valid/i);
    expect(validateUsername("")).toMatch(/choose a username/i);
  });
});

describe("password rules", () => {
  it("requires a minimum length", () => {
    expect(validatePassword("short1")).toMatch(/at least 8/i);
    expect(validatePassword("longenough1")).toBeNull();
  });

  it("requires both a letter and a number", () => {
    expect(validatePassword("aaaaaaaaaa")).toMatch(/letter and one number/i);
    expect(validatePassword("1111111111")).toMatch(/letter and one number/i);
    expect(validatePassword("aaaaaaaaa1")).toBeNull();
  });
});

describe("recovery code format", () => {
  it("is four groups of four uppercase alphanumerics", () => {
    expect(RECOVERY_FORMAT.test("1A2B-3C4D-5E6F-7G8H")).toBe(true);
    expect(RECOVERY_FORMAT.test("1A2B3C4D5E6F7G8H")).toBe(false);
    expect(RECOVERY_FORMAT.test("1a2b-3c4d-5e6f-7g8h")).toBe(false);
  });
});

// ── Overlap detection ───────────────────────────────────────────────────────
// Regression: a single (non-recurring) activity was once written without any
// conflict check, so an overlapping slot saved silently. The rule is half-open
// intervals, and back-to-back blocks must stay legal.
describe("overlap detection", () => {
  it("flags a genuine overlap", () => {
    expect(overlaps(600, 660, 630, 690)).toBe(true); // 10:00–11:00 vs 10:30–11:30
    expect(overlaps(600, 660, 600, 660)).toBe(true); // identical
    expect(overlaps(600, 720, 620, 640)).toBe(true); // fully contained
  });

  it("allows back-to-back blocks", () => {
    expect(overlaps(600, 660, 660, 720)).toBe(false); // 11:00 boundary
    expect(overlaps(660, 720, 600, 660)).toBe(false);
  });

  it("allows disjoint blocks", () => {
    expect(overlaps(600, 660, 700, 760)).toBe(false);
    expect(overlaps(700, 760, 600, 660)).toBe(false);
  });
});
