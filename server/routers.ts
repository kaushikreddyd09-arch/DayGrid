// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
// Every protected procedure derives the owner from ctx.user.id — the verified
// server-side session. No procedure accepts a user id from the client, so
// changing an id in a request cannot reach another person's data.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { authProvider } from "./_core/auth";
import * as q from "./db";
import {
  changePassword,
  loginWithUsername,
  regenerateRecoveryCode,
  registerAccount,
  resetPasswordWithRecovery,
  validateUsername,
  verifyRecovery,
} from "./services/username-auth";
import { expandRecurrence, recurrenceIsUsable, type Recurrence } from "../shared/recurrence";
import { isValidKey, MAX_YEAR, MIN_YEAR } from "../shared/dates";

const dateKey = z.string().refine(isValidKey, { message: "That date is outside the supported range (2025–2200)." });
const minutes = z.number().int().min(0).max(1440);
const category = z.enum(q.CATEGORIES);

const recurrenceSchema = z.object({
  mode: z.enum(["none", "daily", "weekdays", "weekends", "weekly", "custom-weekdays", "custom-dates"]),
  weekdays: z.array(z.number().int().min(0).max(6)).optional(),
  dates: z.array(dateKey).optional(),
  until: dateKey.optional(),
});

const activityInput = z.object({
  date: dateKey,
  startMinutes: minutes,
  endMinutes: minutes,
  title: z.string().trim().min(1, "Please give the activity a name.").max(120),
  category,
  description: z.string().trim().max(1000).optional().nullable(),
});

function assertTimeRange(start: number, end: number) {
  if (end <= start) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "The end time must be after the start time." });
  }
}

// ── auth ────────────────────────────────────────────────────────────────────

const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    const profile = await q.getProfileByUserId(ctx.user.id);
    if (!profile) return null;
    return { id: ctx.user.id, username: profile.username, fullName: profile.fullName, role: ctx.user.role };
  }),

  checkUsername: publicProcedure
    .input(z.object({ username: z.string() }))
    .query(async ({ input }) => {
      const error = validateUsername(input.username);
      if (error) return { available: false, reason: error };
      const taken = await q.usernameExists(input.username);
      return { available: !taken, reason: taken ? "Username already taken." : "Username available." };
    }),

  register: publicProcedure
    .input(
      z.object({
        fullName: z.string().trim().min(2).max(80),
        username: z.string().trim().min(3).max(24),
        password: z.string().min(8).max(200),
      }),
    )
    .mutation(async ({ ctx, input }) => registerAccount(ctx.c, input)),

  login: publicProcedure
    .input(z.object({ username: z.string().trim().min(1), password: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => loginWithUsername(ctx.c, input.username, input.password)),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),

  verifyRecovery: publicProcedure
    .input(z.object({ username: z.string().trim().min(1), code: z.string().trim().min(1) }))
    .mutation(async ({ input }) => {
      const { username } = await verifyRecovery(input.username, input.code);
      return { ok: true, username };
    }),

  resetPassword: publicProcedure
    .input(
      z.object({
        username: z.string().trim().min(1),
        code: z.string().trim().min(1),
        newPassword: z.string().min(8).max(200),
      }),
    )
    .mutation(async ({ input }) => resetPasswordWithRecovery(input.username, input.code, input.newPassword)),

  changePassword: protectedProcedure
    .input(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(200) }))
    .mutation(async ({ ctx, input }) => changePassword(ctx.user.id, input.currentPassword, input.newPassword)),

  regenerateRecoveryCode: protectedProcedure
    .input(z.object({ currentPassword: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => regenerateRecoveryCode(ctx.user.id, input.currentPassword)),
});

// ── profile ─────────────────────────────────────────────────────────────────

const profileRouter = router({
  get: protectedProcedure.query(async ({ ctx }) => {
    const profile = await q.getProfileByUserId(ctx.user.id);
    if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found." });
    return profile;
  }),

  update: protectedProcedure
    .input(z.object({ fullName: z.string().trim().min(2).max(80) }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.updateProfile(ctx.user.id, { fullName: input.fullName });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found." });
      return row;
    }),
});

// ── activities ──────────────────────────────────────────────────────────────

const activitiesRouter = router({
  byDate: protectedProcedure
    .input(z.object({ date: dateKey }))
    .query(({ ctx, input }) => q.listActivitiesByDate(ctx.user.id, input.date)),

  inRange: protectedProcedure
    .input(z.object({ from: dateKey, to: dateKey }))
    .query(({ ctx, input }) => q.listActivitiesInRange(ctx.user.id, input.from, input.to)),

  /** Dates in a month that have at least one activity — drives the calendar dots. */
  monthMarkers: protectedProcedure
    .input(z.object({ year: z.number().int().min(MIN_YEAR).max(MAX_YEAR), month: z.number().int().min(1).max(12) }))
    .query(async ({ ctx, input }) => {
      const from = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const lastDay = new Date(Date.UTC(input.year, input.month, 0)).getUTCDate();
      const to = `${input.year}-${String(input.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
      const rows = await q.listActivitiesInRange(ctx.user.id, from, to);
      const map: Record<string, { count: number; completed: number }> = {};
      for (const r of rows) {
        const m = (map[r.date] ??= { count: 0, completed: 0 });
        m.count += 1;
        if (r.isCompleted) m.completed += 1;
      }
      return map;
    }),

  conflicts: protectedProcedure
    .input(z.object({ date: dateKey, startMinutes: minutes, endMinutes: minutes, excludeId: z.string().uuid().optional() }))
    .query(async ({ ctx, input }) => {
      if (input.endMinutes <= input.startMinutes) return [];
      return q.findConflicts(ctx.user.id, input.date, input.startMinutes, input.endMinutes, input.excludeId);
    }),

  create: protectedProcedure
    .input(
      activityInput.extend({
        recurrence: recurrenceSchema.optional(),
        /** Set only after the person has been shown the clash and said save anyway. */
        allowOverlap: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertTimeRange(input.startMinutes, input.endMinutes);
      const rule = (input.recurrence ?? { mode: "none" }) as Recurrence;
      const { allowOverlap, ...payload } = input;

      if (rule.mode === "none") {
        // The conflict check applies to a single activity exactly as it does to
        // a series: a slot that overlaps an existing one must never be written
        // silently. The client shows the clash, then re-sends with
        // allowOverlap once the person has confirmed.
        if (!allowOverlap) {
          const clash = await q.findConflicts(
            ctx.user.id,
            payload.date,
            payload.startMinutes,
            payload.endMinutes,
          );
          if (clash.length) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `This time slot overlaps with "${clash[0].title}".`,
            });
          }
        }
        return { created: [await q.createActivity(ctx.user.id, payload)], series: false };
      }
      if (!recurrenceIsUsable(rule)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Please choose at least one day for the repeat." });
      }

      const dates = expandRecurrence(input.date, rule);
      if (dates.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That repeat pattern produces no dates." });
      }

      // Conflict check across every occurrence before writing anything.
      if (!allowOverlap) {
        for (const d of dates) {
          const clash = await q.findConflicts(ctx.user.id, d, input.startMinutes, input.endMinutes);
          if (clash.length) {
            throw new TRPCError({
              code: "CONFLICT",
              message: `This time slot overlaps with "${clash[0].title}" on ${d}.`,
            });
          }
        }
      }

      const recurrenceId = crypto.randomUUID();
      const created = await q.createActivitySeries(ctx.user.id, payload, dates, recurrenceId);
      return { created, series: true, recurrenceId, occurrences: dates.length };
    }),

  update: protectedProcedure
    .input(
      activityInput.partial().extend({
        id: z.string().uuid(),
        isCompleted: z.boolean().optional(),
        scope: z.enum(["one", "series"]).default("one"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await q.getActivity(ctx.user.id, input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "That activity no longer exists." });

      const start = input.startMinutes ?? existing.startMinutes;
      const end = input.endMinutes ?? existing.endMinutes;
      if (input.startMinutes !== undefined || input.endMinutes !== undefined) assertTimeRange(start, end);

      const date = input.date ?? existing.date;
      const { id, scope, ...rest } = input;

      if (scope === "series" && existing.recurrenceId) {
        const clash = await q.findConflicts(ctx.user.id, date, start, end, id);
        if (clash.length) {
          throw new TRPCError({ code: "CONFLICT", message: `This time slot overlaps with "${clash[0].title}".` });
        }
        const rows = await q.updateSeries(ctx.user.id, existing.recurrenceId, {
          ...(rest.title !== undefined ? { title: rest.title } : {}),
          ...(rest.category !== undefined ? { category: rest.category } : {}),
          ...(rest.description !== undefined ? { description: rest.description } : {}),
          ...(input.startMinutes !== undefined ? { startMinutes: input.startMinutes } : {}),
          ...(input.endMinutes !== undefined ? { endMinutes: input.endMinutes } : {}),
        });
        return { updated: rows.length, scope: "series" as const };
      }

      const clash = await q.findConflicts(ctx.user.id, date, start, end, id);
      if (clash.length) {
        throw new TRPCError({ code: "CONFLICT", message: `This time slot overlaps with "${clash[0].title}".` });
      }

      // Editing one occurrence of a series detaches it, so the rest of the
      // series keeps its original definition.
      if (existing.recurrenceId) await q.detachOccurrence(ctx.user.id, id);

      const row = await q.updateActivity(ctx.user.id, id, {
        ...(rest.date !== undefined ? { date: rest.date } : {}),
        ...(rest.title !== undefined ? { title: rest.title } : {}),
        ...(rest.category !== undefined ? { category: rest.category } : {}),
        ...(rest.description !== undefined ? { description: rest.description } : {}),
        ...(input.startMinutes !== undefined ? { startMinutes: input.startMinutes } : {}),
        ...(input.endMinutes !== undefined ? { endMinutes: input.endMinutes } : {}),
        ...(input.isCompleted !== undefined ? { isCompleted: input.isCompleted } : {}),
      });
      return { updated: row ? 1 : 0, scope: "one" as const };
    }),

  toggleComplete: protectedProcedure
    .input(z.object({ id: z.string().uuid(), isCompleted: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.updateActivity(ctx.user.id, input.id, { isCompleted: input.isCompleted });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That activity no longer exists." });
      return row;
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string().uuid(), scope: z.enum(["one", "series"]).default("one") }))
    .mutation(async ({ ctx, input }) => {
      const existing = await q.getActivity(ctx.user.id, input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "That activity no longer exists." });
      if (input.scope === "series" && existing.recurrenceId) {
        const n = await q.deleteSeries(ctx.user.id, existing.recurrenceId);
        return { deleted: n, scope: "series" as const };
      }
      await q.deleteActivity(ctx.user.id, input.id);
      return { deleted: 1, scope: "one" as const };
    }),

  /** Move an activity to another date/time (drag-and-drop, or the edit form). */
  move: protectedProcedure
    .input(z.object({ id: z.string().uuid(), date: dateKey, startMinutes: minutes, endMinutes: minutes }))
    .mutation(async ({ ctx, input }) => {
      assertTimeRange(input.startMinutes, input.endMinutes);
      const existing = await q.getActivity(ctx.user.id, input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "That activity no longer exists." });
      const clash = await q.findConflicts(ctx.user.id, input.date, input.startMinutes, input.endMinutes, input.id);
      if (clash.length) {
        throw new TRPCError({ code: "CONFLICT", message: `This time slot overlaps with "${clash[0].title}".` });
      }
      if (existing.recurrenceId) await q.detachOccurrence(ctx.user.id, input.id);
      const row = await q.updateActivity(ctx.user.id, input.id, {
        date: input.date,
        startMinutes: input.startMinutes,
        endMinutes: input.endMinutes,
      });
      return row;
    }),

  /** All saved schedules, for My Timetables. */
  all: protectedProcedure.query(({ ctx }) => q.listAllActivities(ctx.user.id)),
});

// ── templates ───────────────────────────────────────────────────────────────

const blockSchema = z.object({
  title: z.string().trim().min(1).max(120),
  startMinutes: minutes,
  endMinutes: minutes,
  category,
  description: z.string().trim().max(1000).optional().nullable(),
});

const templatesRouter = router({
  list: protectedProcedure.query(({ ctx }) => q.listTemplates(ctx.user.id)),

  create: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(80), description: z.string().trim().max(300).optional().nullable(), blocks: z.array(blockSchema).max(60) }))
    .mutation(async ({ ctx, input }) => {
      for (const b of input.blocks) assertTimeRange(b.startMinutes, b.endMinutes);
      return q.createTemplate(ctx.user.id, input);
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(80).optional(),
        description: z.string().trim().max(300).optional().nullable(),
        blocks: z.array(blockSchema).max(60).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.blocks) for (const b of input.blocks) assertTimeRange(b.startMinutes, b.endMinutes);
      const row = await q.updateTemplate(ctx.user.id, input.id, input);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That template no longer exists." });
      return row;
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const ok = await q.deleteTemplate(ctx.user.id, input.id);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "That template no longer exists." });
      return { ok: true };
    }),

  /**
   * Apply a template to one or more dates.
   * `mode: "merge"` keeps existing activities and skips clashing blocks;
   * `mode: "replace"` clears the day first. The UI asks before replacing.
   */
  applyToDates: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        dates: z.array(dateKey).min(1).max(62),
        mode: z.enum(["merge", "replace"]).default("merge"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const tpl = await q.getTemplate(ctx.user.id, input.id);
      if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "That template no longer exists." });
      if (tpl.blocks.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That template has no activities to apply." });
      }

      let added = 0;
      let skipped = 0;
      let cleared = 0;

      for (const date of input.dates) {
        if (input.mode === "replace") {
          const existing = await q.listActivitiesByDate(ctx.user.id, date);
          for (const e of existing) {
            await q.deleteActivity(ctx.user.id, e.id);
            cleared += 1;
          }
        }
        for (const b of tpl.blocks) {
          const clash = await q.findConflicts(ctx.user.id, date, b.startMinutes, b.endMinutes);
          if (clash.length) {
            skipped += 1;
            continue;
          }
          await q.createActivity(ctx.user.id, {
            date,
            startMinutes: b.startMinutes,
            endMinutes: b.endMinutes,
            title: b.title,
            category: b.category,
            description: b.description ?? null,
          });
          added += 1;
        }
      }
      return { added, skipped, cleared, dates: input.dates.length };
    }),
});

// ── settings ────────────────────────────────────────────────────────────────

const settingsRouter = router({
  get: protectedProcedure.query(({ ctx }) => q.getSettings(ctx.user.id)),

  update: protectedProcedure
    .input(
      z.object({
        theme: z.enum(["light", "dark"]).optional(),
        timeFormat: z.enum(["12", "24"]).optional(),
        dateFormat: z.string().max(30).optional(),
        timezone: z.string().max(60).optional(),
        weekStartDay: z.number().int().min(0).max(6).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => q.updateSettings(ctx.user.id, input)),
});

// ── insights ────────────────────────────────────────────────────────────────

const insightsRouter = router({
  summary: protectedProcedure
    .input(z.object({ from: dateKey, to: dateKey }))
    .query(({ ctx, input }) => q.insightsSummary(ctx.user.id, input.from, input.to)),

  overview: protectedProcedure.query(async ({ ctx }) => {
    const total = await q.recentActivityCount(ctx.user.id);
    return { totalActivities: total };
  }),
});

export const appRouter = router({
  auth: authRouter,
  profile: profileRouter,
  activities: activitiesRouter,
  templates: templatesRouter,
  settings: settingsRouter,
  insights: insightsRouter,
});

export type AppRouter = typeof appRouter;
