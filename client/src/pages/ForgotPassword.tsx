import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Check, Copy, Download, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { LogoLockup } from "@/components/brand";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";

type Stage = "identify" | "reset" | "done";

export default function ForgotPassword() {
  const [, navigate] = useLocation();
  const { push } = useToast();
  const verify = trpc.auth.verifyRecovery.useMutation();
  const reset = trpc.auth.resetPassword.useMutation();

  const [stage, setStage] = useState<Stage>("identify");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const pwOk = newPassword.length >= 8 && /[a-zA-Z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const matches = newPassword.length > 0 && newPassword === confirm;

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await verify.mutateAsync({ username: username.trim(), code: code.trim() });
      setStage("reset");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid username or recovery code.";
      setError(msg);
    }
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!pwOk) {
      setError("Your password must be at least 8 characters and include a letter and a number.");
      return;
    }
    if (!matches) {
      setError("Passwords do not match.");
      return;
    }
    try {
      const res = await reset.mutateAsync({
        username: username.trim(),
        code: code.trim(),
        newPassword,
      });
      setNewCode(res.recoveryCode);
      setStage("done");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "We could not reset your password.";
      setError(msg);
    }
  }

  async function copyCode() {
    if (!newCode) return;
    try {
      await navigator.clipboard.writeText(newCode);
      push("success", "New recovery code copied.");
    } catch {
      push("error", "Your browser blocked the clipboard. Please copy the code manually.");
    }
  }

  function downloadCode() {
    if (!newCode) return;
    const content = [
      "DAYGRID — New Recovery Code",
      "===========================",
      "",
      `Username: ${username.trim()}`,
      `Recovery code: ${newCode}`,
      "",
      "Your previous recovery code no longer works. Keep this one safe.",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daygrid-recovery-${username.trim().toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="dg-grain relative flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <LogoLockup />
        </div>

        <div className="dg-card dg-fade-in p-6 sm:p-8">
          {stage === "identify" && (
            <>
              <h1 className="font-display text-xl font-semibold text-foreground">Reset your password</h1>
              <p className="mt-1 text-sm leading-relaxed text-taupe">
                Enter your username and the recovery code you saved when you created your account.
              </p>
              <form onSubmit={onVerify} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-foreground">
                    Username
                  </label>
                  <input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="code" className="mb-1.5 block text-sm font-medium text-foreground">
                    Recovery code
                  </label>
                  <input
                    id="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    autoComplete="off"
                    spellCheck={false}
                    className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 font-mono text-sm tracking-wider text-foreground placeholder:text-taupe/60 focus:border-gold/60 focus:outline-none"
                    required
                  />
                </div>
                {error && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={verify.isPending}
                  className="dg-focus flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {verify.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
                    </>
                  ) : (
                    <>
                      Verify code <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          {stage === "reset" && (
            <>
              <div className="flex items-center gap-2 text-xs text-gold">
                <Check className="h-3.5 w-3.5" /> Code verified
              </div>
              <h1 className="mt-2 font-display text-xl font-semibold text-foreground">Choose a new password</h1>
              <p className="mt-1 text-sm text-taupe">
                Your old recovery code will stop working once you continue.
              </p>
              <form onSubmit={onReset} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="newPassword" className="mb-1.5 block text-sm font-medium text-foreground">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="newPassword"
                      type={showPw ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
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
                  <p className={cn("mt-1.5 text-xs", pwOk ? "text-gold" : "text-taupe")}>
                    At least 8 characters, with a letter and a number.
                  </p>
                </div>
                <div>
                  <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium text-foreground">
                    Confirm new password
                  </label>
                  <input
                    id="confirm"
                    type={showPw ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                    required
                  />
                  {confirm.length > 0 && !matches && (
                    <p className="mt-1.5 text-xs text-destructive">Passwords do not match.</p>
                  )}
                </div>
                {error && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={reset.isPending || !pwOk || !matches}
                  className="dg-focus flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {reset.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Updating…
                    </>
                  ) : (
                    "Update password"
                  )}
                </button>
              </form>
            </>
          )}

          {stage === "done" && newCode && (
            <>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-wash">
                  <ShieldCheck className="h-4 w-4 text-gold" />
                </span>
                <div>
                  <h1 className="font-display text-xl font-semibold text-foreground">Password updated</h1>
                  <p className="mt-1 text-sm leading-relaxed text-taupe">
                    Your password has been changed. Here is your new recovery code — the old one no
                    longer works.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-gold/40 bg-gold-wash p-5 text-center">
                <p className="dg-eyebrow">New recovery code</p>
                <p className="mt-2 font-mono text-xl font-semibold tracking-[0.14em] text-foreground">
                  {newCode}
                </p>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <button
                    onClick={copyCode}
                    className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    onClick={downloadCode}
                    className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                </div>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-hairline p-3">
                <input
                  type="checkbox"
                  checked={saved}
                  onChange={(e) => setSaved(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
                />
                <span className="text-sm text-foreground">I have saved my new recovery code.</span>
              </label>

              <button
                onClick={() => navigate("/login")}
                disabled={!saved}
                className={cn(
                  "dg-focus mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-opacity",
                  saved
                    ? "bg-primary text-primary-foreground hover:opacity-90"
                    : "cursor-not-allowed bg-warmgrey text-taupe",
                )}
              >
                Continue to sign in <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-taupe">
          <Link to="/login" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="h-3 w-3" /> Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
