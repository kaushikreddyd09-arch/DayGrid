import { Link } from "wouter";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Repeat,
  LayoutTemplate,
  TrendingUp,
  ShieldCheck,
  Check,
} from "lucide-react";
import { Logo, Spark } from "@/components/brand";
import { useAuth } from "@/_core/useAuth";
import { formatMinutes, MONTH_SHORT, weekdayOf, toKey } from "@shared/dates";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "A calendar that never runs out",
    body: "Every date from 2025 to 2200, with correct weekdays and leap years. Page through months and years without a single missing day.",
  },
  {
    icon: Clock,
    title: "Exact times, not blocks",
    body: "Give every activity a real start and end time — 15 minutes, 45 minutes, three hours. DAYGRID warns you before two things collide.",
  },
  {
    icon: Repeat,
    title: "Recurring schedules",
    body: "Repeat daily, on weekdays, on chosen days, or on specific dates. Edit one occurrence or the whole series — you decide.",
  },
  {
    icon: LayoutTemplate,
    title: "Templates you reuse",
    body: "Save a Workday, a Study Day or your own routine, then apply it to one date or a whole month in a single step.",
  },
  {
    icon: TrendingUp,
    title: "Insights from real data",
    body: "See what you planned, what you completed and where your hours actually went — calculated from your own saved activities.",
  },
  {
    icon: ShieldCheck,
    title: "Private by design",
    body: "Your schedules belong to your account alone. Every request is authorised on the server against your session.",
  },
];

const STEPS = [
  { n: "01", title: "Create your account", body: "A username and a password. No email, no verification, no waiting." },
  { n: "02", title: "Plan a day", body: "Pick a date, add activities with exact times, and repeat what recurs." },
  { n: "03", title: "Watch the month fill", body: "Your calendar, timetables and insights build themselves from what you save." },
];

/** A miniature, real rendering of the dashboard — not a screenshot. */
function DashboardPreview() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const firstWeekday = weekdayOf(toKey(year, month, 1));
  const lead = (firstWeekday - 1 + 7) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array.from({ length: lead + days }, (_, i) => (i < lead ? null : i - lead + 1));
  const marked = new Set([3, 4, 7, 11, 12, 15, 18, 19, 22, 25, 26]);

  const sample = [
    { t: "Deep work — product spec", s: 540, e: 660, c: "Work", done: true },
    { t: "Design review", s: 690, e: 750, c: "Work", done: true },
    { t: "Strength training", s: 1080, e: 1140, c: "Health", done: false },
    { t: "Reading — systems thinking", s: 1260, e: 1320, c: "Study", done: false },
  ];

  return (
    <div className="dg-card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-hairline bg-background/60 px-4 py-2.5">
        <span className="h-2 w-2 rounded-full bg-hairline" />
        <span className="h-2 w-2 rounded-full bg-hairline" />
        <span className="h-2 w-2 rounded-full bg-hairline" />
        <span className="ml-3 text-[0.65rem] tracking-wider text-taupe">daygrid — overview</span>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-[1.15fr_1fr] sm:p-5">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <p className="font-display text-sm font-semibold text-foreground">
              {MONTH_SHORT[month - 1]} {year}
            </p>
            <p className="text-[0.6rem] text-taupe">Mon — Sun</p>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i} className="pb-1 text-[0.55rem] font-medium text-taupe">
                {d}
              </span>
            ))}
            {cells.map((d, i) => (
              <div
                key={i}
                className={
                  d === null
                    ? "aspect-square"
                    : `relative flex aspect-square items-center justify-center rounded-md text-[0.6rem] ${
                        d === 25
                          ? "bg-charcoal font-semibold text-ivory dark:bg-foreground dark:text-background"
                          : "text-foreground/70"
                      }`
                }
              >
                {d}
                {d !== null && marked.has(d) && d !== 25 && (
                  <span className="absolute bottom-1 h-[3px] w-[3px] rounded-full bg-gold" />
                )}
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[0.6rem] tracking-wider text-taupe uppercase">Today</p>
          <div className="space-y-1.5">
            {sample.map((a) => (
              <div
                key={a.t}
                className="flex items-center gap-2 rounded-lg border border-hairline bg-background/50 px-2.5 py-2"
              >
                <span
                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                    a.done ? "border-gold bg-gold" : "border-hairline"
                  }`}
                >
                  {a.done && <Check className="h-2 w-2 text-white" strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[0.65rem] font-medium ${a.done ? "text-taupe line-through" : "text-foreground"}`}>
                    {a.t}
                  </p>
                  <p className="text-[0.55rem] text-taupe">
                    {formatMinutes(a.s, "12")} – {formatMinutes(a.e, "12")}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-hairline bg-gold-wash px-2.5 py-2">
            <p className="text-[0.55rem] tracking-wider text-taupe uppercase">Completion</p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-hairline">
                <div className="h-full w-1/2 rounded-full bg-gold" />
              </div>
              <span className="text-[0.6rem] font-semibold text-foreground">50%</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="dg-focus rounded-md">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            <a href="#features" className="text-sm text-foreground/70 transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#about" className="text-sm text-foreground/70 transition-colors hover:text-foreground">
              About
            </a>
            <a href="#how" className="text-sm text-foreground/70 transition-colors hover:text-foreground">
              How it works
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link
                to="/app"
                className="dg-focus rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Open DAYGRID
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="dg-focus hidden rounded-lg px-3 py-2 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground sm:block"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="dg-focus rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="dg-grain relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-gold-wash blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:py-24 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="dg-fade-in">
            <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-card px-3 py-1.5 text-[0.65rem] tracking-[0.14em] text-taupe uppercase">
              <Spark size={10} className="text-gold" />
              A planning platform, refined
            </span>
            <h1 className="mt-6 font-display text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-foreground sm:text-6xl">
              Make every
              <br />
              moment <span className="dg-editorial italic text-gold">count.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-taupe sm:text-lg">
              Plan your days, organise your months and take control of your time with one
              beautifully designed planning platform.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to={user ? "/app" : "/register"}
                className="dg-focus group inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                {user ? "Open your dashboard" : "Get Started"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#features"
                className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg border border-hairline bg-card px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-warmgrey"
              >
                Explore DAYGRID
              </a>
            </div>
            <p className="mt-5 text-xs text-taupe">
              No email required · Your schedules stay private to your account
            </p>
          </div>
          <div className="dg-fade-in lg:pl-4">
            <DashboardPreview />
          </div>
        </div>
      </section>

      {/* Introduction */}
      <section id="about" className="border-y border-hairline bg-card">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center sm:py-20">
          <p className="dg-eyebrow">The idea</p>
          <h2 className="mt-4 font-display text-2xl leading-snug font-semibold text-foreground sm:text-3xl">
            Most planners ask you to fit your life into their boxes.
            <span className="dg-editorial italic text-gold"> DAYGRID doesn't.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-taupe">
            It is a quiet, precise instrument for people who take their time seriously — students,
            professionals, freelancers and founders. Real start and end times. A calendar that
            reaches two centuries ahead. Insights drawn from what you actually did, not what a
            template assumed.
          </p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <div className="max-w-2xl">
          <p className="dg-eyebrow">Key features</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Everything a serious planner needs. Nothing it doesn't.
          </h2>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="dg-card group p-6 transition-shadow hover:shadow-[var(--shadow-lift)]"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gold-wash">
                  <Icon className="h-4 w-4 text-gold" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-taupe">{f.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monthly + daily detail */}
      <section className="border-y border-hairline bg-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="dg-eyebrow">Monthly planning</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-foreground sm:text-3xl">
              See the shape of your month at a glance.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-taupe">
              A single, calm grid. Days with plans carry a small gold mark; today is inked in
              charcoal. Move between months and years instantly — the calendar is generated, so
              February 2100 is as accurate as February 2026.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                "Every date from 1 January 2025 to 31 December 2200",
                "Correct weekdays and leap years, computed not stored",
                "Jump to today, to any month, or to any year",
                "Unplanned days stay empty — nothing is invented for you",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm text-foreground/80">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="dg-eyebrow">Daily timetable</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-foreground sm:text-3xl">
              A day, planned to the minute.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-taupe">
              Open any date and build it. Each activity has a name, a category, an exact time range
              and an optional note. Overlaps are caught before they are saved, and a completed
              activity is struck through rather than deleted.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                "Custom durations — 15, 30, 45 minutes or any range",
                "Conflict detection before anything is written",
                "Mark complete, edit, reschedule or delete",
                "Recurring series with per-occurrence control",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm text-foreground/80">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <div className="max-w-2xl">
          <p className="dg-eyebrow">How DAYGRID works</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Three steps to a planned life.
          </h2>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative">
              <span className="dg-editorial text-4xl text-gold-soft">{s.n}</span>
              <h3 className="mt-2 font-display text-base font-semibold text-foreground">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-taupe">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-hairline bg-charcoal dark:bg-card">
        <div className="mx-auto max-w-3xl px-5 py-16 text-center sm:py-20">
          <Spark size={22} className="mx-auto text-gold" />
          <h2 className="mt-5 font-display text-3xl font-semibold tracking-tight text-ivory sm:text-4xl dark:text-foreground">
            Your time. <span className="dg-editorial italic text-gold">Beautifully organised.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-ivory/60 dark:text-taupe">
            Create an account in under a minute. No email, no verification — just a username and a
            password, and a calendar that is entirely yours.
          </p>
          <Link
            to={user ? "/app" : "/register"}
            className="dg-focus mt-8 inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3 text-sm font-medium text-charcoal transition-opacity hover:opacity-90"
          >
            {user ? "Open your dashboard" : "Create your account"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-hairline bg-background">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Logo size="sm" />
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-taupe">
                A universal monthly and daily timetable planner for people who take their time
                seriously.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-8 text-sm sm:gap-14">
              <div>
                <p className="dg-eyebrow mb-3">Product</p>
                <ul className="space-y-2 text-foreground/70">
                  <li><a href="#features" className="hover:text-foreground">Features</a></li>
                  <li><a href="#how" className="hover:text-foreground">How it works</a></li>
                  <li><Link to="/register" className="hover:text-foreground">Get started</Link></li>
                </ul>
              </div>
              <div>
                <p className="dg-eyebrow mb-3">Legal</p>
                <ul className="space-y-2 text-foreground/70">
                  <li><Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
                  <li><Link to="/terms" className="hover:text-foreground">Terms of Service</Link></li>
                  <li><Link to="/login" className="hover:text-foreground">Sign in</Link></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-hairline pt-6 text-xs text-taupe sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} DAYGRID. All rights reserved.</p>
            <p>Your time. Beautifully organised.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
