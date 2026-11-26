import { useState } from "react";
import { Link } from "wouter";
import {
  LifeBuoy,
  ChevronDown,
  CalendarDays,
  Clock,
  Repeat,
  LayoutTemplate,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const FAQ = [
  {
    q: "How far does the calendar go?",
    a: "Every single date from 1 January 2025 to 31 December 2200 — all 64,000+ of them. Weekdays and leap years are calculated, not stored, so February 2100 correctly has 28 days while February 2100 in a naive calendar would not.",
  },
  {
    q: "Why is a date empty when I open it?",
    a: "Because nothing has been planned for it yet. DAYGRID never creates timetables automatically — a day only has activities once you add them. That is deliberate: it keeps your data honest and your account small.",
  },
  {
    q: "Can I use any time range, or only whole hours?",
    a: "Any range you like. Start and end times are exact to the minute, and there are quick buttons for 15, 30, 45, 60, 90 and 120 minutes. An activity from 09:15 to 10:05 is perfectly valid.",
  },
  {
    q: "What happens if two activities overlap?",
    a: "DAYGRID detects the clash before saving and shows you exactly which activity it collides with. The save is refused until you adjust the times — you can never accidentally create a double booking.",
  },
  {
    q: "How do recurring activities work?",
    a: "Choose a repeat when you create an activity: every day, weekdays, weekends, weekly, selected weekdays, or specific dates. The series is stored as a rule and expanded only within the window you asked for — it never writes thousands of rows. When you edit one occurrence you can choose to change just that day or the whole series.",
  },
  {
    q: "What is a template?",
    a: "A saved day you can reuse. Build a Workday once, then apply it to any date — or to a whole month at once. You choose whether to keep what is already on those days or replace it, and DAYGRID asks before replacing anything.",
  },
  {
    q: "Where do the Insights numbers come from?",
    a: "Only from activities you have actually saved. Planned counts, completion percentages, time by category and the weekly and monthly breakdowns are all calculated from your own records — there is no sample data anywhere in the app.",
  },
  {
    q: "I forgot my password. What now?",
    a: "Use your recovery code. On the sign-in page choose Forgot password, enter your username and the code you saved at registration, then set a new password. The old code stops working and a new one is issued. If you have lost the code, there is no other way in — that is the trade for not collecting an email address.",
  },
  {
    q: "Can anyone else see my timetables?",
    a: "No. Every query is scoped to your account on the server, from your verified session. No request accepts a user id from the browser, so changing an id in a request cannot reach another person's data.",
  },
  {
    q: "Does my data follow me to another device?",
    a: "Yes. Everything is stored in the database against your account, not in this browser. Sign in anywhere and your timetables, templates and settings are there.",
  },
];

export default function Help() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      <div>
        <p className="dg-eyebrow">Help & Support</p>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          How DAYGRID works
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-taupe">
          Short answers to the questions that come up most. Everything below describes what the app
          actually does.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { icon: CalendarDays, title: "Plan a month", body: "Open Calendar, pick any date from 2025 to 2200, and add activities to it.", to: "/app/calendar" },
          { icon: Clock, title: "Build a day", body: "Exact start and end times, five categories, and overlap detection before saving.", to: "/app/calendar" },
          { icon: Repeat, title: "Set a routine", body: "Repeat an activity daily, weekly or on chosen weekdays — as a rule, not thousands of rows.", to: "/app/calendar" },
          { icon: LayoutTemplate, title: "Reuse a day", body: "Save a template and apply it to one date or a whole month in a single step.", to: "/app/templates" },
          { icon: TrendingUp, title: "Read your time", body: "Insights shows planned versus completed, time by category and your busiest days.", to: "/app/insights" },
          { icon: ShieldCheck, title: "Keep it private", body: "Your password, recovery code and account security live in Settings.", to: "/app/settings" },
        ].map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.title}
              to={c.to}
              className="dg-card group flex flex-col p-4 transition-colors hover:border-gold/40"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-wash">
                <Icon className="h-4 w-4 text-gold" />
              </span>
              <h2 className="mt-3 font-display text-sm font-semibold text-foreground">{c.title}</h2>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-taupe">{c.body}</p>
              <span className="mt-2.5 inline-flex items-center gap-1 text-[0.65rem] font-medium text-foreground">
                Open <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>

      <div className="dg-card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-hairline px-5 py-3.5">
          <LifeBuoy className="h-4 w-4 text-gold" />
          <h2 className="font-display text-sm font-semibold text-foreground">Frequently asked</h2>
        </div>
        <div className="divide-y divide-hairline">
          {FAQ.map((item, i) => (
            <div key={item.q}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="dg-focus flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-warmgrey/40"
                aria-expanded={open === i}
              >
                <span className="text-sm font-medium text-foreground">{item.q}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-taupe transition-transform",
                    open === i && "rotate-180",
                  )}
                />
              </button>
              {open === i && (
                <div className="px-5 pb-4">
                  <p className="max-w-3xl text-sm leading-relaxed text-taupe">{item.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="dg-card p-5">
        <h2 className="font-display text-sm font-semibold text-foreground">Still stuck?</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-taupe">
          DAYGRID has no support inbox — there is no email system behind it, so nothing you send
          would reach anyone. If something is not behaving as described above, note the page, the
          date and what you expected, and raise it with whoever gave you access to this workspace.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/privacy"
            className="dg-focus rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-foreground hover:bg-warmgrey"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className="dg-focus rounded-lg border border-hairline px-3 py-1.5 text-xs font-medium text-foreground hover:bg-warmgrey"
          >
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
