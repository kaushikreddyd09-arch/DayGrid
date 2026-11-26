import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  TrendingUp,
  ListChecks,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { MonthCalendar } from "@/components/month-calendar";
import { ActivityFormModal, CATEGORY_STYLES, type ActivityDraft } from "@/components/activity-form";
import { ActivityItem, EmptyState } from "@/components/activity-item";
import { cn } from "@/lib/utils";
import {
  addDays,
  durationLabel,
  formatDateLong,
  formatDateShort,
  formatMinutes,
  MONTH_NAMES,
  parseKey,
  todayKey,
} from "@shared/dates";

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="dg-card p-4">
      <div className="flex items-start justify-between">
        <p className="dg-eyebrow">{label}</p>
        <Icon className="h-3.5 w-3.5 text-taupe" />
      </div>
      <p className="mt-2 font-display text-2xl font-semibold text-foreground">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-taupe">{sub}</p>}
    </div>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const today = todayKey();
  const [cursor, setCursor] = useState(() => {
    const p = parseKey(today);
    return { year: p.year, month: p.month };
  });
  const [selected, setSelected] = useState(today);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityDraft | null>(null);

  const settings = trpc.settings.get.useQuery(undefined, { retry: false });
  const timeFormat = (settings.data?.timeFormat === "12" ? "12" : "24") as "12" | "24";
  const weekStart = settings.data?.weekStartDay ?? 1;

  const todayActivities = trpc.activities.byDate.useQuery({ date: today });
  const upcoming = trpc.activities.inRange.useQuery({ from: today, to: addDays(today, 14) });

  const monthFrom = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-01`;
  const monthTo = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate()}`;
  const monthInsights = trpc.insights.summary.useQuery({ from: monthFrom, to: monthTo });

  const todayList = todayActivities.data ?? [];
  const completedToday = todayList.filter((a) => a.isCompleted).length;
  const plannedMinutes = todayList.reduce((s, a) => s + (a.endMinutes - a.startMinutes), 0);

  const upcomingList = useMemo(() => {
    const rows = upcoming.data ?? [];
    return rows.filter((a) => a.date > today).slice(0, 6);
  }, [upcoming.data, today]);

  const categoryTotals = useMemo(() => {
    const by = monthInsights.data?.byCategory ?? {};
    const entries = Object.entries(by).sort((a, b) => b[1].minutes - a[1].minutes);
    const total = entries.reduce((s, [, v]) => s + v.minutes, 0);
    return { entries, total };
  }, [monthInsights.data]);

  const firstName = (user?.fullName ?? "").split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dg-eyebrow">{formatDateLong(today)}</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-1 text-sm text-taupe">
            {todayList.length === 0
              ? "Your day is waiting to be planned."
              : `${todayList.length} ${todayList.length === 1 ? "activity" : "activities"} planned today · ${completedToday} complete`}
          </p>
        </div>
        <button
          onClick={openAdd}
          className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Add activity
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Today"
          value={String(todayList.length)}
          sub={todayList.length ? `${completedToday} completed` : "Nothing planned yet"}
          icon={CalendarDays}
        />
        <StatCard
          label="Planned time"
          value={plannedMinutes ? durationLabel(plannedMinutes) : "—"}
          sub="Across today's activities"
          icon={Clock}
        />
        <StatCard
          label={`${MONTH_NAMES[cursor.month - 1]} activities`}
          value={String(monthInsights.data?.planned ?? 0)}
          sub={`${monthInsights.data?.completionPct ?? 0}% completed`}
          icon={ListChecks}
        />
        <StatCard
          label="Completion"
          value={`${monthInsights.data?.completionPct ?? 0}%`}
          sub={monthInsights.data?.planned ? `${monthInsights.data.completed} of ${monthInsights.data.planned}` : "No data yet"}
          icon={TrendingUp}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {/* Calendar */}
        <div className="space-y-3">
          <MonthCalendar
            year={cursor.year}
            month={cursor.month}
            onMonthChange={(y, m) => setCursor({ year: y, month: m })}
            selected={selected}
            onSelect={(key) => {
              setSelected(key);
              navigate(`/app/day/${key}`);
            }}
            weekStart={weekStart}
          />
          <div className="dg-card p-4">
            <div className="flex items-center justify-between">
              <p className="dg-eyebrow">Time by category</p>
              <span className="text-[0.65rem] text-taupe">{MONTH_NAMES[cursor.month - 1]}</span>
            </div>
            {categoryTotals.entries.length === 0 ? (
              <p className="mt-3 text-sm text-taupe">
                No activities this month yet. Add one and the breakdown appears here.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {categoryTotals.entries.map(([cat, v]) => {
                  const pct = categoryTotals.total ? Math.round((v.minutes / categoryTotals.total) * 100) : 0;
                  const style = CATEGORY_STYLES[cat] ?? CATEGORY_STYLES.Other;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-foreground/80">
                          <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
                          {cat}
                        </span>
                        <span className="text-taupe">
                          {durationLabel(v.minutes)} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-warmgrey">
                        <div className={cn("h-full rounded-full", style.dot)} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Today + upcoming */}
        <div className="space-y-5">
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-foreground">Today's schedule</h2>
              <Link
                to={`/app/day/${today}`}
                className="inline-flex items-center gap-1 text-xs text-taupe hover:text-foreground"
              >
                Open day <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {todayActivities.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="dg-skeleton h-16 w-full" />
                ))}
              </div>
            ) : todayList.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Your day is waiting to be planned."
                body="Nothing is scheduled for today. Add your first activity and it will appear here."
                action={
                  <button
                    onClick={openAdd}
                    className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Activity
                  </button>
                }
              />
            ) : (
              <div className="space-y-2">
                {todayList.map((a) => (
                  <ActivityItem
                    key={a.id}
                    activity={a}
                    timeFormat={timeFormat}
                    onEdit={(draft) => {
                      setEditing(draft);
                      setFormOpen(true);
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-foreground">Upcoming</h2>
              <Link to="/app/timetables" className="text-xs text-taupe hover:text-foreground">
                All timetables
              </Link>
            </div>
            {upcomingList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-hairline bg-card/50 px-4 py-6 text-center">
                <p className="text-sm text-taupe">
                  Nothing scheduled in the next two weeks.
                </p>
              </div>
            ) : (
              <div className="dg-card divide-y divide-hairline">
                {upcomingList.map((a) => (
                  <Link
                    key={a.id}
                    to={`/app/day/${a.date}`}
                    className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-warmgrey/50"
                  >
                    <div className="w-14 shrink-0">
                      <p className="text-[0.65rem] font-medium text-foreground">{formatDateShort(a.date)}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{a.title}</p>
                      <p className="text-[0.65rem] text-taupe">
                        {formatMinutes(a.startMinutes, timeFormat)} – {formatMinutes(a.endMinutes, timeFormat)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        (CATEGORY_STYLES[a.category] ?? CATEGORY_STYLES.Other).dot,
                      )}
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {monthInsights.data && monthInsights.data.planned > 0 && (
            <div className="dg-card p-4">
              <div className="flex items-center justify-between">
                <p className="dg-eyebrow">This month</p>
                <CheckCircle2 className="h-3.5 w-3.5 text-gold" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold text-foreground">
                  {monthInsights.data.completionPct}%
                </span>
                <span className="text-xs text-taupe">
                  {monthInsights.data.completed} of {monthInsights.data.planned} completed
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-warmgrey">
                <div
                  className="h-full rounded-full bg-gold transition-all"
                  style={{ width: `${monthInsights.data.completionPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <ActivityFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        date={editing?.date ?? today}
        editing={editing}
      />
    </div>
  );
}
