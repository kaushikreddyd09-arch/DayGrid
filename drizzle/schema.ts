import { pgTable, uuid, text, timestamp, index, bigint, integer, date, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull().unique(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES — DAYGRID
// ─────────────────────────────────────────────────────────────────────────────

/**
 * profiles — the public identity of a DAYGRID account.
 *
 * `username` is the ONLY credential the person ever types. Uniqueness is
 * case-insensitive, enforced by a UNIQUE index on lower(username) — the
 * database is the final authority, not the availability check in the UI.
 * `userId` is unique so one auth identity has exactly one profile.
 */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    username: text("username").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("profiles_username_lower_idx").on(sql`lower(${t.username})`),
    index("profiles_user_idx").on(t.userId),
  ],
);

/**
 * account_security — recovery-code material. Only a bcrypt HASH is stored;
 * the plaintext code exists once, in the registration response, and is never
 * persisted or logged. `recoveryAttempts` / `recoveryLockedUntil` implement
 * rate limiting on the recovery flow.
 */
export const accountSecurity = pgTable("account_security", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  recoveryCodeHash: text("recovery_code_hash").notNull(),
  recoveryAttempts: integer("recovery_attempts").notNull().default(0),
  recoveryLockedUntil: timestamp("recovery_locked_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * activities — one planned block on one date.
 *
 * `date` is a calendar DATE (no time, no timezone) because a timetable entry
 * belongs to a day, not an instant. `startMinutes` / `endMinutes` are minutes
 * from midnight, which makes overlap detection and duration arithmetic exact
 * integers instead of string parsing.
 *
 * Recurrence: a series is identified by `recurrenceId`. `seriesStart` marks the
 * occurrence that owns the series definition. Editing "this occurrence only"
 * detaches it by clearing `recurrenceId`; editing "the whole series" updates
 * every row sharing the id. Nothing is ever pre-generated for future dates —
 * occurrences are materialised only for the dates the user actually asked for.
 */
export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    startMinutes: integer("start_minutes").notNull(),
    endMinutes: integer("end_minutes").notNull(),
    title: text("title").notNull(),
    category: text("category").notNull().default("Other"),
    description: text("description"),
    isCompleted: boolean("is_completed").notNull().default(false),
    recurrenceId: uuid("recurrence_id"),
    seriesStart: date("series_start"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activities_user_date_idx").on(t.userId, t.date),
    index("activities_user_recurrence_idx").on(t.userId, t.recurrenceId),
  ],
);

/** templates — a reusable day plan owned by one person. */
export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("templates_user_idx").on(t.userId)],
);

/** template_activities — the blocks inside a template. Cascades with its template. */
export const templateActivities = pgTable(
  "template_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => templates.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startMinutes: integer("start_minutes").notNull(),
    endMinutes: integer("end_minutes").notNull(),
    category: text("category").notNull().default("Other"),
    description: text("description"),
  },
  (t) => [index("template_activities_template_idx").on(t.templateId)],
);

/** user_settings — one row per person; created lazily on first read. */
export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("light"),
  timeFormat: text("time_format").notNull().default("24"),
  dateFormat: text("date_format").notNull().default("dd MMM yyyy"),
  timezone: text("timezone").notNull().default("UTC"),
  weekStartDay: integer("week_start_day").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** login_attempts — brute-force protection for the username login flow. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usernameLower: text("username_lower").notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_username_idx").on(t.usernameLower, t.attemptedAt)],
);

export type Profile = typeof profiles.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type TemplateActivity = typeof templateActivities.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
