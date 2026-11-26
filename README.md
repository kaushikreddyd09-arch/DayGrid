# DAYGRID

**Your time. Beautifully organised.**

A full-stack monthly and daily timetable planner. Every date from **1 January 2025 to
31 December 2200** is supported, with username-only accounts, recovery codes, recurring
schedules, templates and real insights.

---

## Stack

| Layer | Choice |
|---|---|
| App | React + TypeScript (Vite SPA) |
| API | tRPC over Hono (`server/routers.ts`) |
| Database | Postgres via Drizzle ORM (`drizzle/schema.ts`) |
| Auth | Username + password, session cookie (platform `_core`) |
| Charts | Recharts |
| Styling | Tailwind CSS v4 with a custom token layer (`client/src/index.css`) |

## Running it

```bash
pnpm install
pnpm dev          # API on :3001, web on :3000
pnpm test         # vitest
pnpm typecheck    # tsc --noEmit
```

The dev database and session secret are provisioned by the platform. **No extra
environment variables are required** — there is no third-party service to configure.

## How authentication works

The platform's account system is email + password. DAYGRID gives you a **username-only**
experience by mapping each username to an internal identity:

```
karthik26  →  karthik26@daygrid.local
```

You never see or type that address, and no email is ever collected, verified or sent.

- **Uniqueness is case-insensitive and enforced by the database.** `karthik26`,
  `Karthik26` and `KARTHIK26` all normalise to the same value, so only the first can
  register. The availability check, the `INSERT` and the login lookup all go through
  one function (`normalizeUsername` in `shared/username.ts`), so they cannot disagree.
- **Passwords** are hashed by the platform's auth layer. Plain text is never stored.
- **Recovery codes** are 16 characters from a 31-symbol alphabet (no `0/O/1/I/L`, which
  people transcribe wrongly), generated with `crypto.getRandomValues`, shown **once** at
  registration, and stored only as a hash. Using one invalidates it and issues a new one.
- **Rate limiting** applies to login and to recovery attempts.

## Data model

| Table | Purpose |
|---|---|
| `profiles` | `user_id`, `full_name`, `username` (unique, case-insensitive) |
| `activities` | `user_id`, `date`, `start_minutes`, `end_minutes`, `title`, `category`, `description`, `is_completed`, `recurrence_id` |
| `templates` | `user_id`, `name`, `description` |
| `template_activities` | blocks belonging to a template |
| `user_settings` | `theme`, `time_format`, `date_format`, `timezone`, `week_start_day` |
| `account_security` | `recovery_code_hash`, attempt counters |

Times are stored as **minutes from midnight** (integers), not timestamps. That removes
every timezone ambiguity from the timetable itself: 09:00 is 540 wherever you are.

## Ownership and authorization

The platform's database layer is Drizzle over a single connection, so Postgres Row Level
Security policies would not actually be enforced. The equivalent guarantee is implemented
one layer up, and it is the only way any query runs:

- Every business procedure is a `protectedProcedure`, so an unauthenticated call is
  rejected before it reaches the database.
- Every query filters on `ctx.user.id`, which comes from the **verified server session** —
  never from the request body. No API accepts a user id from the browser.
- A row belonging to someone else is indistinguishable from a row that does not exist:
  `getActivity(userId, id)` returns nothing, and the caller sees "That activity no longer
  exists." rather than a permission error that would confirm the row is real.

## The calendar

`shared/dates.ts` computes everything — nothing is enumerated, so the full 176-year range
costs nothing to support.

- Dates are plain `YYYY-MM-DD` strings; all arithmetic goes through **UTC**, so a date
  cannot shift by a day for a visitor east or west of the server.
- Leap years follow the Gregorian rule: **2100 is not a leap year**, 2000 and 2400 are.
- `server/routers.test.ts` walks **all 64,282 days** in the range and checks each one
  against the platform `Date`, so a weekday drift or a broken leap rule cannot slip through.
- **No timetable is ever created automatically.** A date with no activities stays empty;
  only what you enter is stored.

## Overlapping activities

Intervals are **half-open**: `[start, end)`. Back-to-back blocks (10:00–11:00 then
11:00–12:00) are legal; a genuine overlap is not.

The client warns live as you type, and the server refuses the write independently — the
same predicate in both places (`overlaps` in `shared/dates.ts` mirrors the SQL in
`findConflicts`), so the warning and the refusal can never disagree.

## Recurring schedules

Repeat modes: none, every day, every weekday, every weekend, selected weekdays, weekly,
custom dates. Expansion is **bounded** — a rule is capped at a horizon and refuses a
pattern that produces no dates, so a recurrence can never write tens of thousands of rows.
Editing one occurrence detaches it from the series, leaving the rest untouched.

## Project layout

```
shared/          dates.ts · recurrence.ts · username.ts · types.ts   (pure, tested)
server/          routers.ts · db.ts · services/username-auth.ts
drizzle/         schema.ts + generated migrations
client/src/      pages/ · components/ · _core/ (platform, do not edit)
```

## What this app does not do

Stated plainly so nothing is a surprise:

- **No email is ever sent.** The recovery code is the only account-recovery path.
- **No notifications fire by themselves.** The bell shows in-app items derived from your
  own data; nothing is scheduled or pushed.
- **No drag-and-drop on touch devices.** Activities are moved with the edit form, which
  works everywhere.
- **No payments, no sharing, no multi-user collaboration.** Each account is private.
