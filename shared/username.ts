// ── Username & password rules (pure, no database) ───────────────────────────
// Kept separate from the auth service so the rules can be unit-tested and reused
// by the client without importing anything that needs a database connection.

export const INTERNAL_DOMAIN = "daygrid.local";

/** Usernames are restricted to characters that are safe in an email local-part. */
export const USERNAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,23}$/;

export const USERNAME_RULES =
  "3–24 characters, letters, numbers, dots, underscores or hyphens, starting with a letter or number.";

/**
 * The single normalisation used for every uniqueness decision — the availability
 * check, the INSERT and the login lookup all go through this. Registering
 * `karthik26` makes `Karthik26` and `KARTHIK26` unregisterable because they
 * normalise to the same value.
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function internalEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_DOMAIN}`;
}

export function validateUsername(username: string): string | null {
  const u = username.trim();
  if (!u) return "Please choose a username.";
  if (!USERNAME_RE.test(u)) return `That username is not valid. Use ${USERNAME_RULES}`;
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return "Please choose a password.";
  if (password.length < 8) return "Your password must be at least 8 characters.";
  if (password.length > 200) return "That password is too long.";
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Your password must include at least one letter and one number.";
  }
  return null;
}

/** Shape of a recovery code, for display validation and tests. */
export const RECOVERY_FORMAT = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

// No 0/O/1/I/L: a code is read off a screen and typed back later, and those are
// the characters people transcribe wrongly.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Cryptographically random XXXX-XXXX-XXXX-XXXX. */
export function generateRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

/** Normalise what the person typed: case, spaces, missing dashes. */
export function normaliseRecoveryCode(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length !== 16) return input.trim().toUpperCase();
  return [0, 4, 8, 12].map((i) => raw.slice(i, i + 4)).join("-");
}
