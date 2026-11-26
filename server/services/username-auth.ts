// ── Username-only authentication ────────────────────────────────────────────
// DAYGRID's people never see an email address. The platform's account system is
// email + password, so this service maps a username to an internal identity
// (`<username>@daygrid.local`) that is never displayed, never verified and never
// typed by anyone. Everything the person interacts with is username + password.
//
// Security properties this file is responsible for:
//   • usernames are unique CASE-INSENSITIVELY, and the database is the final
//     authority (a UNIQUE index on lower(username)) — the availability check in
//     the UI is a convenience, not the guarantee;
//   • passwords are hashed by _core's bcrypt path, never stored or logged;
//   • recovery codes are crypto-random, shown once, and stored only as a bcrypt
//     hash;
//   • login and recovery are rate-limited per username;
//   • a failed login never reveals whether the username exists.
import type { Context } from "hono";
import { compare, hash as bcryptHash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { db } from "../_core/db";
import { isUniqueViolation } from "../_core/db-errors";
import { users } from "../../drizzle/schema";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "../_core/auth";
import * as q from "../db";
import {
  generateRecoveryCode,
  internalEmail,
  normaliseRecoveryCode,
  normalizeUsername,
  RECOVERY_FORMAT,
  USERNAME_RE,
  USERNAME_RULES,
  validatePassword,
  validateUsername,
} from "../../shared/username";

// The pure rules live in shared/username.ts so they can be tested and reused
// without a database connection. Re-exported here so existing imports keep
// working and there is exactly one definition of each rule.
export {
  generateRecoveryCode,
  internalEmail,
  normaliseRecoveryCode,
  normalizeUsername,
  RECOVERY_FORMAT,
  USERNAME_RE,
  USERNAME_RULES,
  validatePassword,
  validateUsername,
};

// ── rate limiting ───────────────────────────────────────────────────────────

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const RECOVERY_MAX_ATTEMPTS = 5;
const RECOVERY_LOCK_MS = 15 * 60 * 1000;

export async function assertLoginAllowed(username: string) {
  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  const n = await q.countRecentLoginAttempts(username, since);
  if (n >= LOGIN_MAX_ATTEMPTS) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many login attempts. Please try again in a few minutes.",
    });
  }
}

// ── registration ────────────────────────────────────────────────────────────

export type RegisterResult = {
  recoveryCode: string;
  user: { id: string; username: string; fullName: string };
};

export async function registerAccount(
  c: Context,
  input: { fullName: string; username: string; password: string },
): Promise<RegisterResult> {
  const fullName = input.fullName.trim();
  const username = input.username.trim();

  if (fullName.length < 2) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Please enter your full name." });
  }
  const usernameError = validateUsername(username);
  if (usernameError) throw new TRPCError({ code: "BAD_REQUEST", message: usernameError });
  const passwordError = validatePassword(input.password);
  if (passwordError) throw new TRPCError({ code: "BAD_REQUEST", message: passwordError });

  // Fast path: a friendly answer before we create anything.
  if (await q.usernameExists(username)) {
    throw new TRPCError({ code: "CONFLICT", message: "Username already taken." });
  }

  let createdUserId: string | null = null;
  try {
    const sessionUser = await registerLocalUser(internalEmail(username), input.password, fullName);
    createdUserId = sessionUser.id;

    // The UNIQUE index on lower(username) is the real guarantee. Two people
    // registering "karthik26" and "Karthik26" at the same instant both pass the
    // check above; exactly one of these inserts succeeds.
    await q.createProfile({ userId: sessionUser.id, fullName, username });

    const recoveryCode = generateRecoveryCode();
    const recoveryCodeHash = await bcryptHash(recoveryCode, 10);
    await q.createSecurity(sessionUser.id, recoveryCodeHash);

    await authProvider().login(c, internalEmail(username), input.password);

    return { recoveryCode, user: { id: sessionUser.id, username, fullName } };
  } catch (e) {
    // Compensate: a half-created account (user row without a profile) would be
    // unreachable and would also block the username forever.
    if (createdUserId) {
      await db.delete(users).where(eq(users.id, createdUserId)).catch(() => undefined);
    }
    if (e instanceof EmailTakenError || isUniqueViolation(e)) {
      throw new TRPCError({ code: "CONFLICT", message: "Username already taken." });
    }
    throw e;
  }
}

// ── login ───────────────────────────────────────────────────────────────────

export async function loginWithUsername(c: Context, username: string, password: string) {
  const u = username.trim();
  if (!u || !password) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Please enter your username and password." });
  }
  await assertLoginAllowed(u);

  const profile = await q.getProfileByUsername(u);
  // Same message and roughly the same work whether the username exists or not,
  // so the response cannot be used to enumerate accounts.
  if (!profile) {
    await q.recordLoginAttempt(u);
    await compare(password, "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or password." });
  }

  try {
    const user = await authProvider().login(c, internalEmail(profile.username), password);
    await q.clearLoginAttempts(u);
    return { id: user.id, username: profile.username, fullName: profile.fullName };
  } catch (e) {
    if (e instanceof AuthError) {
      await q.recordLoginAttempt(u);
      throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or password." });
    }
    throw e;
  }
}

// ── recovery ────────────────────────────────────────────────────────────────

export async function verifyRecovery(username: string, code: string) {
  const u = username.trim();
  if (!u || !code.trim()) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Please enter your username and recovery code." });
  }

  const profile = await q.getProfileByUsername(u);
  if (!profile) {
    // Deliberately identical to a wrong code: never confirm a username exists.
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or recovery code." });
  }

  const security = await q.getSecurity(profile.userId);
  if (!security) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or recovery code." });
  }

  if (security.recoveryLockedUntil && security.recoveryLockedUntil.getTime() > Date.now()) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many recovery attempts. Please try again in a few minutes.",
    });
  }

  const ok = await compare(normaliseRecoveryCode(code), security.recoveryCodeHash);
  if (!ok) {
    const attempts = security.recoveryAttempts + 1;
    const lock = attempts >= RECOVERY_MAX_ATTEMPTS ? new Date(Date.now() + RECOVERY_LOCK_MS) : null;
    await q.bumpRecoveryAttempts(profile.userId, lock);
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid username or recovery code." });
  }

  await q.resetRecoveryAttempts(profile.userId);
  return { userId: profile.userId, username: profile.username };
}

/**
 * Set a new password after a verified recovery, and rotate the recovery code.
 *
 * This is the one place that writes `users.password_hash`. _core owns that
 * column and exposes no password-change primitive, so a recovery flow has to
 * write it directly — with a hash produced by the same bcrypt cost _core uses,
 * which is what keeps `authProvider().login` able to verify it afterwards.
 */
export async function resetPasswordWithRecovery(
  username: string,
  code: string,
  newPassword: string,
): Promise<{ recoveryCode: string }> {
  const passwordError = validatePassword(newPassword);
  if (passwordError) throw new TRPCError({ code: "BAD_REQUEST", message: passwordError });

  const { userId } = await verifyRecovery(username, code);

  const passwordHash = await bcryptHash(newPassword, 10);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));

  // The old code is dead the moment it is used — a recovery code is single-use.
  const recoveryCode = generateRecoveryCode();
  await q.replaceRecoveryCode(userId, await bcryptHash(recoveryCode, 10));

  return { recoveryCode };
}

/** Change password from inside the app (knows the current password). */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const profile = await q.getProfileByUserId(userId);
  if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Account not found." });

  const passwordError = validatePassword(newPassword);
  if (passwordError) throw new TRPCError({ code: "BAD_REQUEST", message: passwordError });

  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row?.passwordHash) throw new TRPCError({ code: "BAD_REQUEST", message: "Password change is unavailable for this account." });

  const ok = await compare(currentPassword, row.passwordHash);
  if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Your current password is incorrect." });

  await db.update(users).set({ passwordHash: await bcryptHash(newPassword, 10) }).where(eq(users.id, userId));
  return { ok: true };
}

/** Regenerate a recovery code for a signed-in user who lost theirs. */
export async function regenerateRecoveryCode(userId: string, currentPassword: string) {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row?.passwordHash) throw new TRPCError({ code: "BAD_REQUEST", message: "Not available for this account." });
  const ok = await compare(currentPassword, row.passwordHash);
  if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Your password is incorrect." });

  const recoveryCode = generateRecoveryCode();
  await q.replaceRecoveryCode(userId, await bcryptHash(recoveryCode, 10));
  return { recoveryCode };
}
