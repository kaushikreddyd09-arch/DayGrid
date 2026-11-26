import { useEffect, useState } from "react";
import {
  User as UserIcon,
  Palette,
  CalendarDays,
  Globe,
  ShieldCheck,
  Loader2,
  Check,
  Copy,
  Download,
  KeyRound,
  LogOut,
} from "lucide-react";
import { useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useTheme } from "@/components/theme";
import { useToast } from "@/components/toast";
import { Modal } from "@/components/modal";
import { cn } from "@/lib/utils";
import { MAX_YEAR, MIN_YEAR, WEEKDAY_NAMES } from "@shared/dates";

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

const DATE_FORMATS = ["DD MMM YYYY", "DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="dg-card p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-wash">
          <Icon className="h-4 w-4 text-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-taupe">{description}</p>}
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { push } = useToast();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  const profile = trpc.profile.get.useQuery();
  const settings = trpc.settings.get.useQuery();
  const updateProfile = trpc.profile.update.useMutation();
  const updateSettings = trpc.settings.update.useMutation();
  const changePassword = trpc.auth.changePassword.useMutation();
  const regenCode = trpc.auth.regenerateRecoveryCode.useMutation();

  const [fullName, setFullName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  const [pwOpen, setPwOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);

  const [codeOpen, setCodeOpen] = useState(false);
  const [codePw, setCodePw] = useState("");
  const [newCode, setNewCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile.data) setFullName(profile.data.fullName);
  }, [profile.data]);

  async function saveName() {
    setNameError(null);
    if (fullName.trim().length < 2) {
      setNameError("Please enter your full name.");
      return;
    }
    try {
      await updateProfile.mutateAsync({ fullName: fullName.trim() });
      await Promise.all([utils.profile.get.invalidate(), utils.auth.me.invalidate()]);
      push("success", "Profile updated.");
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Unable to save changes. Please try again.");
    }
  }

  async function saveSetting(patch: Parameters<typeof updateSettings.mutateAsync>[0]) {
    try {
      await updateSettings.mutateAsync(patch);
      await utils.settings.get.invalidate();
      push("success", "Preference saved.");
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Unable to save that preference.");
    }
  }

  async function onChangePassword() {
    setPwError(null);
    if (newPw.length < 8) {
      setPwError("Your new password must be at least 8 characters.");
      return;
    }
    if (newPw !== confirmPw) {
      setPwError("The new passwords do not match.");
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: currentPw, newPassword: newPw });
      push("success", "Password updated.");
      setPwOpen(false);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Unable to change your password.");
    }
  }

  async function onRegenCode() {
    setCodeError(null);
    try {
      const res = await regenCode.mutateAsync({ currentPassword: codePw });
      setNewCode(res.recoveryCode);
      setCodePw("");
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : "Unable to generate a new code.");
    }
  }

  function copyCode() {
    if (!newCode) return;
    navigator.clipboard.writeText(newCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function downloadCode() {
    if (!newCode) return;
    const blob = new Blob(
      [
        `DAYGRID — Recovery Code\n\nUsername: ${user?.username}\nRecovery code: ${newCode}\n\nKeep this somewhere safe. It is the only way to reset your password.\n`,
      ],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daygrid-recovery-${user?.username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onLogout() {
    await logout();
    navigate("/");
  }

  const s = settings.data;

  return (
    <div className="space-y-5">
      <div>
        <p className="dg-eyebrow">Settings</p>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Your account and preferences
        </h1>
        <p className="mt-1 text-sm text-taupe">
          Everything here is stored against your account and follows you to any device.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={UserIcon} title="Profile" description="How your name appears inside DAYGRID.">
          <div className="space-y-3">
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-xs font-medium text-foreground">
                Full name
              </label>
              <input
                id="set-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-foreground">Username</span>
              <div className="flex h-10 items-center rounded-lg border border-hairline bg-warmgrey/50 px-3">
                <span className="text-sm text-taupe">@{user?.username}</span>
              </div>
              <p className="mt-1 text-[0.65rem] text-taupe">
                Your username is permanent — it is how you sign in.
              </p>
            </div>
            {nameError && <p className="text-xs text-destructive">{nameError}</p>}
            <button
              onClick={saveName}
              disabled={updateProfile.isPending || fullName === profile.data?.fullName}
              className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
            >
              {updateProfile.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save profile
            </button>
          </div>
        </Section>

        <Section icon={Palette} title="Appearance" description="Choose the theme you prefer.">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { v: "light", label: "Light", hint: "Warm ivory" },
                { v: "dark", label: "Dark", hint: "Deep charcoal" },
              ] as const
            ).map((o) => (
              <button
                key={o.v}
                onClick={() => {
                  setTheme(o.v);
                  saveSetting({ theme: o.v });
                }}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  theme === o.v ? "border-gold bg-gold-wash" : "border-hairline hover:bg-warmgrey/50",
                )}
              >
                <span className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{o.label}</span>
                  {theme === o.v && <Check className="h-3.5 w-3.5 text-gold" />}
                </span>
                <span className="mt-0.5 block text-[0.65rem] text-taupe">{o.hint}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section icon={CalendarDays} title="Calendar" description="How dates and times are shown.">
          <div className="space-y-3">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-foreground">Time format</span>
              <div className="flex gap-2">
                {(
                  [
                    { v: "12", label: "12-hour", hint: "9:30 AM" },
                    { v: "24", label: "24-hour", hint: "09:30" },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.v}
                    onClick={() => saveSetting({ timeFormat: o.v })}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-left transition-colors",
                      s?.timeFormat === o.v ? "border-gold bg-gold-wash" : "border-hairline hover:bg-warmgrey/50",
                    )}
                  >
                    <span className="block text-xs font-medium text-foreground">{o.label}</span>
                    <span className="block text-[0.65rem] text-taupe">{o.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="set-weekstart" className="mb-1.5 block text-xs font-medium text-foreground">
                Week starts on
              </label>
              <select
                id="set-weekstart"
                value={s?.weekStartDay ?? 1}
                onChange={(e) => saveSetting({ weekStartDay: Number(e.target.value) })}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2.5 text-sm text-foreground"
              >
                {WEEKDAY_NAMES.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[0.65rem] text-taupe">
              The calendar covers {MIN_YEAR}–{MAX_YEAR} in every view.
            </p>
          </div>
        </Section>

        <Section icon={Globe} title="Regional" description="Timezone and date format.">
          <div className="space-y-3">
            <div>
              <label htmlFor="set-tz" className="mb-1.5 block text-xs font-medium text-foreground">
                Timezone
              </label>
              <select
                id="set-tz"
                value={s?.timezone ?? "Asia/Kolkata"}
                onChange={(e) => saveSetting({ timezone: e.target.value })}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2.5 text-sm text-foreground"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="set-datefmt" className="mb-1.5 block text-xs font-medium text-foreground">
                Date format
              </label>
              <select
                id="set-datefmt"
                value={s?.dateFormat ?? "DD MMM YYYY"}
                onChange={(e) => saveSetting({ dateFormat: e.target.value })}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2.5 text-sm text-foreground"
              >
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Section>

        <Section
          icon={ShieldCheck}
          title="Account security"
          description="Your password and recovery code."
        >
          <div className="space-y-2.5">
            <button
              onClick={() => {
                setPwError(null);
                setPwOpen(true);
              }}
              className="dg-focus flex w-full items-center justify-between rounded-lg border border-hairline px-3 py-2.5 text-left transition-colors hover:bg-warmgrey/50"
            >
              <span>
                <span className="block text-sm font-medium text-foreground">Change password</span>
                <span className="block text-[0.65rem] text-taupe">Requires your current password</span>
              </span>
              <KeyRound className="h-3.5 w-3.5 text-taupe" />
            </button>
            <button
              onClick={() => {
                setCodeError(null);
                setNewCode(null);
                setCodeOpen(true);
              }}
              className="dg-focus flex w-full items-center justify-between rounded-lg border border-hairline px-3 py-2.5 text-left transition-colors hover:bg-warmgrey/50"
            >
              <span>
                <span className="block text-sm font-medium text-foreground">New recovery code</span>
                <span className="block text-[0.65rem] text-taupe">
                  Replaces your current code — the old one stops working
                </span>
              </span>
              <ShieldCheck className="h-3.5 w-3.5 text-taupe" />
            </button>
            <button
              onClick={onLogout}
              className="dg-focus flex w-full items-center justify-between rounded-lg border border-hairline px-3 py-2.5 text-left transition-colors hover:bg-warmgrey/50"
            >
              <span>
                <span className="block text-sm font-medium text-foreground">Sign out</span>
                <span className="block text-[0.65rem] text-taupe">End this session on this device</span>
              </span>
              <LogOut className="h-3.5 w-3.5 text-taupe" />
            </button>
          </div>
        </Section>
      </div>

      {/* Change password */}
      <Modal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        title="Change your password"
        footer={
          <>
            <button
              onClick={() => setPwOpen(false)}
              className="dg-focus rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
            >
              Cancel
            </button>
            <button
              onClick={onChangePassword}
              disabled={changePassword.isPending}
              className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {changePassword.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Update password
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="pw-cur" className="mb-1.5 block text-xs font-medium text-foreground">
              Current password
            </label>
            <input
              id="pw-cur"
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="mb-1.5 block text-xs font-medium text-foreground">
              New password
            </label>
            <input
              id="pw-new"
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground"
            />
            <p className="mt-1 text-[0.65rem] text-taupe">At least 8 characters.</p>
          </div>
          <div>
            <label htmlFor="pw-conf" className="mb-1.5 block text-xs font-medium text-foreground">
              Confirm new password
            </label>
            <input
              id="pw-conf"
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground"
            />
          </div>
          {pwError && <p className="text-xs text-destructive">{pwError}</p>}
        </div>
      </Modal>

      {/* New recovery code */}
      <Modal
        open={codeOpen}
        onClose={() => {
          setCodeOpen(false);
          setNewCode(null);
        }}
        title="Generate a new recovery code"
        description="Your current code stops working the moment a new one is created."
        footer={
          newCode ? (
            <button
              onClick={() => {
                setCodeOpen(false);
                setNewCode(null);
              }}
              className="dg-focus rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              I have saved it
            </button>
          ) : (
            <>
              <button
                onClick={() => setCodeOpen(false)}
                className="dg-focus rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
              >
                Cancel
              </button>
              <button
                onClick={onRegenCode}
                disabled={regenCode.isPending || !codePw}
                className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {regenCode.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Generate code
              </button>
            </>
          )
        }
      >
        {newCode ? (
          <div className="space-y-3">
            <p className="text-sm text-taupe">
              Save this code somewhere safe. It is shown only once and is the only way to reset your
              password.
            </p>
            <div className="rounded-lg border border-gold/40 bg-gold-wash p-4 text-center">
              <p className="font-mono text-lg font-semibold tracking-[0.15em] text-foreground">
                {newCode}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={copyCode}
                className="dg-focus inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-foreground hover:bg-warmgrey"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-gold" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={downloadCode}
                className="dg-focus inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-foreground hover:bg-warmgrey"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-taupe">
              Confirm your password to generate a new recovery code.
            </p>
            <div>
              <label htmlFor="code-pw" className="mb-1.5 block text-xs font-medium text-foreground">
                Current password
              </label>
              <input
                id="code-pw"
                type="password"
                value={codePw}
                onChange={(e) => setCodePw(e.target.value)}
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground"
              />
            </div>
            {codeError && <p className="text-xs text-destructive">{codeError}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
