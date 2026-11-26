import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { LogoLockup } from "@/components/brand";
import { useToast } from "@/components/toast";

export default function Login() {
  const { user } = useAuth();
  const { push } = useToast();
  const utils = trpc.useUtils();
  const login = trpc.auth.login.useMutation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }
    try {
      await login.mutateAsync({ username: username.trim(), password });
      await utils.auth.me.invalidate();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid username or password.";
      setError(msg);
      push("error", msg);
    }
  }

  if (user) return <Redirect to="/app" />;

  return (
    <main className="dg-grain relative flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <LogoLockup />
        </div>

        <div className="dg-card dg-fade-in p-6 sm:p-8">
          <h1 className="font-display text-xl font-semibold text-foreground">Welcome back</h1>
          <p className="mt-1 text-sm text-taupe">Sign in to your private workspace.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-foreground">
                Username
              </label>
              <input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                required
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-taupe underline-offset-2 hover:text-foreground hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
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
            </div>

            {error && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={login.isPending}
              className="dg-focus flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {login.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-taupe">
            New to DAYGRID?{" "}
            <Link to="/register" className="font-medium text-foreground underline underline-offset-2">
              Create Account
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
