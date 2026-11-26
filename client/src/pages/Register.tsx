import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import {
  Check,
  X,
  Eye,
  EyeOff,
  Copy,
  Download,
  Loader2,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { LogoLockup, Spark } from "@/components/brand";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";

type Step = "details" | "recovery";

function passwordChecks(pw: string) {
  return [
    { label: "At least 8 characters", ok: pw.length >= 8 },
    { label: "Contains a letter", ok: /[a-zA-Z]/.test(pw) },
    { label: "Contains a number", ok: /[0-9]/.test(pw) },
  ];
}

export default function Register() {
  const { user } = useAuth();
  const { push } = useToast();
  const utils = trpc.useUtils();

  const [step, setStep] = useState<Step>("details");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [savedCode, setSavedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [debounced, setDebounced] = useState("");

  // Debounce the availability check so typing does not fire a request per key.
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(username.trim()), 420);
    return () => window.clearTimeout(t);
  }, [username]);

  const availability = trpc.auth.checkUsername.useQuery(
    { username: debounced },
    { enabled: debounced.length >= 3, retry: false, staleTime: 5_000 },
  );

  const register = trpc.auth.register.useMutation();

  const checks = useMemo(() => passwordChecks(password), [password]);
  const pwStrong = checks.every((c) => c.ok);
  const matches = password.length > 0 && password === confirm;
  const canSubmit =
    fullName.trim().length >= 2 &&
    username.trim().length >= 3 &&
    pwStrong &&
    matches &&
    accepted &&
    !register.isPending;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    try {
      const res = await register.mutateAsync({
        fullName: fullName.trim(),
        username: username.trim(),
        password,
      });
      setRecoveryCode(res.recoveryCode);
      setStep("recovery");
      await utils.auth.me.invalidate();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "We could not create your account. Please try again.";
      setError(msg);
      push("error", msg);
    }
  }

  async function copyCode() {
    if (!recoveryCode) return;
    try {
      await navigator.clipboard.writeText(recoveryCode);
      push("success", "Recovery code copied to your clipboard.");
    } catch {
      push("error", "Your browser blocked the clipboard. Please select and copy the code manually.");
    }
  }

  function downloadCode() {
    if (!recoveryCode) return;
    const body = [
      "DAYGRID — Recovery Code",
      "=======================",
      "",
      `Username: ${username.trim()}`,
      `Recovery code: ${recoveryCode}`,
      "",
      "Keep this somewhere safe. It is the only way to reset your password",
      "if you forget it, and it will not be shown again.",
      "",
      `Generated: ${new Date().toISOString()}`,
    ].join("\n");
    const blob = new Blob([body], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daygrid-recovery-${username.trim().toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    push("success", "Recovery code saved to your device.");
  }

  // Only redirect once the person has confirmed they saved the code — otherwise
  // the one-time code would be lost by a re-render.
  if (user && step === "details") return <Redirect to="/app" />;

  if (step === "recovery" && recoveryCode) {
    return (
      <main className="dg-grain relative flex min-h-screen items-center justify-center px-5 py-12">
        <div className="w-full max-w-lg">
          <div className="mb-8 text-center">
            <LogoLockup />
          </div>
          <div className="dg-card dg-fade-in p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-wash">
                <ShieldCheck className="h-4 w-4 text-gold" />
              </span>
              <div>
                <h1 className="font-display text-xl font-semibold text-foreground">
                  Save your recovery code
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-taupe">
                  Save this code in a safe place. You'll need it if you ever forget your password.
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-gold/40 bg-gold-wash p-5 text-center">
              <p className="dg-eyebrow">Your recovery code</p>
              <p className="mt-2 font-mono text-xl font-semibold tracking-[0.14em] text-foreground sm:text-2xl">
                {recoveryCode}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  onClick={copyCode}
                  className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-warmgrey"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button
                  onClick={downloadCode}
                  className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-warmgrey"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-hairline bg-background/60 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <p className="text-xs leading-relaxed text-taupe">
                This code is shown <strong className="text-foreground">only once</strong>. DAYGRID
                stores only a hash of it, so we cannot show it to you again. If you lose it, you
                will not be able to recover your account.
              </p>
            </div>

            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-hairline p-3 transition-colors hover:bg-warmgrey/50">
              <input
                type="checkbox"
                checked={savedCode}
                onChange={(e) => setSavedCode(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
              />
              <span className="text-sm text-foreground">
                I have saved my recovery code in a safe place.
              </span>
            </label>

            <Link
              to="/app"
              aria-disabled={!savedCode}
              onClick={(e) => {
                if (!savedCode) e.preventDefault();
              }}
              className={cn(
                "dg-focus mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-opacity",
                savedCode
                  ? "bg-primary text-primary-foreground hover:opacity-90"
                  : "cursor-not-allowed bg-warmgrey text-taupe",
              )}
            >
              Enter my dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="dg-grain relative flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <LogoLockup />
        </div>

        <div className="dg-card dg-fade-in p-6 sm:p-8">
          <h1 className="font-display text-xl font-semibold text-foreground">Create your account</h1>
          <p className="mt-1 text-sm text-taupe">
            A username and a password. No email, no verification.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-foreground">
                Full name
              </label>
              <input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                placeholder="Karthik Raman"
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground placeholder:text-taupe/70 focus:border-gold/60 focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-foreground">
                Username
              </label>
              <div className="relative">
                <input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                  autoComplete="username"
                  placeholder="karthik26"
                  className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 pr-9 text-sm text-foreground placeholder:text-taupe/70 focus:border-gold/60 focus:outline-none"
                  required
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {availability.isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-taupe" />}
                  {!availability.isFetching && availability.data?.available && (
                    <Check className="h-4 w-4 text-gold" />
                  )}
                  {!availability.isFetching && availability.data && !availability.data.available && (
                    <X className="h-4 w-4 text-destructive" />
                  )}
                </span>
              </div>
              <p
                className={cn(
                  "mt-1.5 text-xs",
                  availability.data?.available
                    ? "text-gold"
                    : availability.data && !availability.data.available
                      ? "text-destructive"
                      : "text-taupe",
                )}
              >
                {debounced.length < 3
                  ? "3–24 characters. Letters, numbers, dots, underscores or hyphens."
                  : availability.data?.reason ?? "Checking availability…"}
              </p>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-foreground">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 pr-10 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-taupe hover:text-foreground"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {checks.map((c) => (
                    <li
                      key={c.label}
                      className={cn("flex items-center gap-1.5 text-xs", c.ok ? "text-gold" : "text-taupe")}
                    >
                      {c.ok ? <Check className="h-3 w-3" /> : <span className="h-3 w-3 rounded-full border border-hairline" />}
                      {c.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-foreground">
                Confirm password
              </label>
              <div className="relative">
                <input
                  id="confirm"
                  type={showConfirm ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 pr-10 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-taupe hover:text-foreground"
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirm.length > 0 && !matches && (
                <p className="mt-1.5 text-xs text-destructive">Passwords do not match.</p>
              )}
            </div>

            <div className="rounded-lg border border-hairline bg-background/60 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Spark size={10} className="text-gold" /> Recovery code
              </p>
              <p className="mt-1 text-xs leading-relaxed text-taupe">
                We will generate a one-time recovery code after you create your account. It is the
                only way to reset your password if you forget it.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
              />
              <span className="text-xs leading-relaxed text-taupe">
                I agree to the{" "}
                <Link to="/terms" className="text-foreground underline underline-offset-2">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link to="/privacy" className="text-foreground underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="dg-focus flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {register.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating your account…
                </>
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-taupe">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-foreground underline underline-offset-2">
              Sign In
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-taupe">
          <Link to="/" className="hover:text-foreground">
            ← Back to DAYGRID
          </Link>
        </p>
      </div>
    </main>
  );
}
