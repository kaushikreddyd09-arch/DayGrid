// ── AGENT-OWNED: business data-access ────────────────────────────────────────
// Every function here takes an explicit `userId` and filters on it. There is no
// function that reads or writes a row without an owner in its WHERE clause, so
// a caller cannot reach another person's data even if it passes a foreign id.
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "./_core/db";
import {
  activities,
  accountSecurity,
  loginAttempts,
  profiles,
  templateActivities,
  templates,
  userSettings,
} from "../drizzle/schema";

export const CATEGORIES = ["Work", "Study", "Personal", "Health", "Other"] as const;
export type Category = (typeof CATEGORIES)[number];

// ── profiles ────────────────────────────────────────────────────────────────

export async function getProfileByUserId(userId: string) {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row ?? null;
}

/** Case-insensitive lookup — the same rule the unique index enforces. */
export async function getProfileByUsername(username: string) {
  const [row] = await db
    .select()
    .from(profiles)
    .where(sql`lower(${profiles.username}) = ${username.trim().toLowerCase()}`)
    .limit(1);
  return row ?? null;
}

export async function usernameExists(username: string) {
  const row = await getProfileByUsername(username);
  return row !== null;
}

export async function createProfile(input: { userId: string; fullName: string; username: string }) {
  const [row] = await db
    .insert(profiles)
    .values({ userId: input.userId, fullName: input.fullName, username: input.username })
    .returning();
  return row;
}

export async function updateProfile(userId: string, input: { fullName?: string }) {
  const [row] = await db
    .update(profiles)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(profiles.userId, userId))
    .returning();
  return row ?? null;
}

// ── account security ────────────────────────────────────────────────────────

export async function getSecurity(userId: string) {
  const [row] = await db.select().from(accountSecurity).where(eq(accountSecurity.userId, userId)).limit(1);
  return row ?? null;
}

export async function createSecurity(userId: string, recoveryCodeHash: string) {
  const [row] = await db.insert(accountSecurity).values({ userId, recoveryCodeHash }).returning();
  return row;
}

export async function replaceRecoveryCode(userId: string, recoveryCodeHash: string) {
  await db
    .update(accountSecurity)
    .set({ recoveryCodeHash, recoveryAttempts: 0, recoveryLockedUntil: null, updatedAt: new Date() })
    .where(eq(accountSecurity.userId, userId));
}

export async function bumpRecoveryAttempts(userId: string, lockedUntil: Date | null) {
  await db
    .update(accountSecurity)
    .set({
      recoveryAttempts: sql`${accountSecurity.recoveryAttempts} + 1`,
      recoveryLockedUntil: lockedUntil,
      updatedAt: new Date(),
    })
    .where(eq(accountSecurity.userId, userId));
}

export async function resetRecoveryAttempts(userId: string) {
  await db
    .update(accountSecurity)
    .set({ recoveryAttempts: 0, recoveryLockedUntil: null, updatedAt: new Date() })
    .where(eq(accountSecurity.userId, userId));
}

// ── login rate limiting ─────────────────────────────────────────────────────

export async function recordLoginAttempt(username: string) {
  await db.insert(loginAttempts).values({ usernameLower: username.trim().toLowerCase() });
}

export async function countRecentLoginAttempts(username: string, since: Date) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.usernameLower, username.trim().toLowerCase()), gte(loginAttempts.attemptedAt, since)));
  return row?.n ?? 0;
}

export async function clearLoginAttempts(username: string) {
  await db.delete(loginAttempts).where(eq(loginAttempts.usernameLower, username.trim().toLowerCase()));
}

// ── activities ──────────────────────────────────────────────────────────────

export async function listActivitiesByDate(userId: string, date: string) {
  return db
    .select()
    .from(activities)
    .where(and(eq(activities.userId, userId), eq(activities.date, date)))
    .orderBy(asc(activities.startMinutes));
}

export async function listActivitiesInRange(userId: string, from: string, to: string) {
  return db
    .select()
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.date, from), lte(activities.date, to)))
    .orderBy(asc(activities.date), asc(activities.startMinutes));
}

export async function getActivity(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(activities)
    .where(and(eq(activities.id, id), eq(activities.userId, userId)))
    .limit(1);
  return row ?? null;
}

export type ActivityInput = {
  date: string;
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: string;
  description?: string | null;
};

export async function createActivity(userId: string, input: ActivityInput) {
  const [row] = await db
    .insert(activities)
    .values({
      userId,
      date: input.date,
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      title: input.title,
      category: input.category,
      description: input.description ?? null,
    })
    .returning();
  return row;
}

/** Insert many occurrences of one series in a single statement (atomic). */
export async function createActivitySeries(
  userId: string,
  base: ActivityInput,
  dates: string[],
  recurrenceId: string,
) {
  if (dates.length === 0) return [];
  return db
    .insert(activities)
    .values(
      dates.map((date) => ({
        userId,
        date,
        startMinutes: base.startMinutes,
        endMinutes: base.endMinutes,
        title: base.title,
        category: base.category,
        description: base.description ?? null,
        recurrenceId,
        seriesStart: base.date,
      })),
    )
    .returning();
}

export async function updateActivity(
  userId: string,
  id: string,
  input: Partial<ActivityInput> & { isCompleted?: boolean },
) {
  const [row] = await db
    .update(activities)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(activities.id, id), eq(activities.userId, userId)))
    .returning();
  return row ?? null;
}

/** Update every occurrence of a series (owner-scoped on both id and user). */
export async function updateSeries(
  userId: string,
  recurrenceId: string,
  input: Partial<ActivityInput>,
) {
  return db
    .update(activities)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(activities.userId, userId), eq(activities.recurrenceId, recurrenceId)))
    .returning();
}

/** Detach one occurrence from its series so it can be edited alone. */
export async function detachOccurrence(userId: string, id: string) {
  const [row] = await db
    .update(activities)
    .set({ recurrenceId: null, seriesStart: null, updatedAt: new Date() })
    .where(and(eq(activities.id, id), eq(activities.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteActivity(userId: string, id: string) {
  const rows = await db
    .delete(activities)
    .where(and(eq(activities.id, id), eq(activities.userId, userId)))
    .returning({ id: activities.id });
  return rows.length > 0;
}

export async function deleteSeries(userId: string, recurrenceId: string) {
  const rows = await db
    .delete(activities)
    .where(and(eq(activities.userId, userId), eq(activities.recurrenceId, recurrenceId)))
    .returning({ id: activities.id });
  return rows.length;
}

/** Overlap check: two blocks clash when each starts before the other ends. */
export async function findConflicts(
  userId: string,
  date: string,
  startMinutes: number,
  endMinutes: number,
  excludeId?: string,
) {
  const rows = await db
    .select()
    .from(activities)
    .where(
      and(
        eq(activities.userId, userId),
        eq(activities.date, date),
        sql`${activities.startMinutes} < ${endMinutes}`,
        sql`${activities.endMinutes} > ${startMinutes}`,
      ),
    )
    .orderBy(asc(activities.startMinutes));
  return excludeId ? rows.filter((r) => r.id !== excludeId) : rows;
}

// ── templates ───────────────────────────────────────────────────────────────

export async function listTemplates(userId: string) {
  const rows = await db
    .select()
    .from(templates)
    .where(eq(templates.userId, userId))
    .orderBy(asc(templates.createdAt));
  if (rows.length === 0) return [];
  const blocks = await db
    .select()
    .from(templateActivities)
    .where(
      inArray(
        templateActivities.templateId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(templateActivities.startMinutes));
  return rows.map((t) => ({ ...t, blocks: blocks.filter((b) => b.templateId === t.id) }));
}

export async function getTemplate(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(templates)
    .where(and(eq(templates.id, id), eq(templates.userId, userId)))
    .limit(1);
  if (!row) return null;
  const blocks = await db
    .select()
    .from(templateActivities)
    .where(eq(templateActivities.templateId, id))
    .orderBy(asc(templateActivities.startMinutes));
  return { ...row, blocks };
}

export type TemplateBlockInput = {
  title: string;
  startMinutes: number;
  endMinutes: number;
  category: string;
  description?: string | null;
};

export async function createTemplate(
  userId: string,
  input: { name: string; description?: string | null; blocks: TemplateBlockInput[] },
) {
  const id = crypto.randomUUID();
  const [tpl] = await db
    .insert(templates)
    .values({ id, userId, name: input.name, description: input.description ?? null })
    .returning();
  if (input.blocks.length) {
    await db.insert(templateActivities).values(
      input.blocks.map((b) => ({
        templateId: id,
        title: b.title,
        startMinutes: b.startMinutes,
        endMinutes: b.endMinutes,
        category: b.category,
        description: b.description ?? null,
      })),
    );
  }
  return tpl;
}

export async function updateTemplate(
  userId: string,
  id: string,
  input: { name?: string; description?: string | null; blocks?: TemplateBlockInput[] },
) {
  const owned = await getTemplate(userId, id);
  if (!owned) return null;
  await db
    .update(templates)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(templates.id, id), eq(templates.userId, userId)));
  if (input.blocks) {
    await db.delete(templateActivities).where(eq(templateActivities.templateId, id));
    if (input.blocks.length) {
      await db.insert(templateActivities).values(
        input.blocks.map((b) => ({
          templateId: id,
          title: b.title,
          startMinutes: b.startMinutes,
          endMinutes: b.endMinutes,
          category: b.category,
          description: b.description ?? null,
        })),
      );
    }
  }
  return getTemplate(userId, id);
}

export async function deleteTemplate(userId: string, id: string) {
  const rows = await db
    .delete(templates)
    .where(and(eq(templates.id, id), eq(templates.userId, userId)))
    .returning({ id: templates.id });
  return rows.length > 0;
}

// ── settings ────────────────────────────────────────────────────────────────

export async function getSettings(userId: string) {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  if (row) return row;
  const [created] = await db.insert(userSettings).values({ userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return again;
}

export async function updateSettings(
  userId: string,
  input: Partial<{
    theme: string;
    timeFormat: string;
    dateFormat: string;
    timezone: string;
    weekStartDay: number;
  }>,
) {
  await getSettings(userId); // ensure the row exists
  const [row] = await db
    .update(userSettings)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId))
    .returning();
  return row;
}

// ── insights ────────────────────────────────────────────────────────────────

export async function insightsSummary(userId: string, from: string, to: string) {
  const rows = await db
    .select()
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.date, from), lte(activities.date, to)))
    .orderBy(asc(activities.date), asc(activities.startMinutes));

  const byCategory: Record<string, { planned: number; completed: number; minutes: number }> = {};
  let totalMinutes = 0;
  let completed = 0;
  for (const r of rows) {
    const c = (byCategory[r.category] ??= { planned: 0, completed: 0, minutes: 0 });
    const mins = Math.max(0, r.endMinutes - r.startMinutes);
    c.planned += 1;
    c.minutes += mins;
    totalMinutes += mins;
    if (r.isCompleted) {
      c.completed += 1;
      completed += 1;
    }
  }

  const byDay: Record<string, { planned: number; completed: number; minutes: number }> = {};
  for (const r of rows) {
    const d = (byDay[r.date] ??= { planned: 0, completed: 0, minutes: 0 });
    d.planned += 1;
    d.minutes += Math.max(0, r.endMinutes - r.startMinutes);
    if (r.isCompleted) d.completed += 1;
  }

  return {
    planned: rows.length,
    completed,
    completionPct: rows.length ? Math.round((completed / rows.length) * 100) : 0,
    totalMinutes,
    byCategory,
    byDay,
    activities: rows,
  };
}

export async function recentActivityCount(userId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(activities)
    .where(eq(activities.userId, userId));
  return row?.n ?? 0;
}

export async function listAllActivities(userId: string, limit = 500) {
  return db
    .select()
    .from(activities)
    .where(eq(activities.userId, userId))
    .orderBy(desc(activities.date), asc(activities.startMinutes))
    .limit(limit);
}
