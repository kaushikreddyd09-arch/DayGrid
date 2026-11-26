import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { TrendingUp, CheckCircle2, Clock, Target, BarChart3 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { EmptyState } from "@/components/activity-item";
import { cn } from "@/lib/utils";
import {
  MONTH_SHORT,
  addDays,
  daysInMonth,
  durationLabel,
  parseKey,
  startOfWeek,
  todayKey,
  toKey,
  weekKeys,
} from "@shared/dates";

const CATEGORY_COLORS: Record<string, string> = {
  Work: "#4a5a6a",
  Study: "#7a6a4a",
  Personal: "#8a6a7a",
  Health: "#5a7a5f",
  Other: "#89847b",
};

type Range = "week" | "month" | "year";

export default function Insights() {
  const today = todayKey();
  const [range, setRange] = useState<Range>("month");
  const [anchor, setAnchor] = useState(() => {
    const p = parseKey(today);
    return { year: p.year, month: p.month };
  });

  const settings = trpc.settings.get.useQuery(undefined, { retry: false });
  const weekStart = settings.data?.weekStartDay ?? 1;

  const window = useMemo(() => {
    if (range === "week") {
      const start = startOfWeek(today, weekStart);
      return { from: start, to: addDays(start, 6) };
    }
    if (range === "month") {
      const from = toKey(anchor.year, anchor.month, 1);
      const to = toKey(anchor.year, anchor.month, daysInMonth(anchor.year, anchor.month));
      return { from, to };
    }
    return { from: toKey(anchor.year, 1, 1), to: toKey(anchor.year, 12, 31) };
  }, [range, anchor, today, weekStart]);

  const summary = trpc.insights.summary.useQuery(window);

  const data = summary.data;

  const categoryData = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.byCategory)
      .map(([name, v]) => ({
        name,
        minutes: v.minutes,
        hours: Math.round((v.minutes / 60) * 10) / 10,
        planned: v.planned,
        completed: v.completed,
      }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [data]);

  const trendData = useMemo(() => {
    if (!data) return [];
    if (range === "year") {
      return MONTH_SHORT.map((label, i) => {
        const m = i + 1;
        const prefix = `${anchor.year}-${String(m).padStart(2, "0")}`;
        const rows = Object.entries(data.byDay).filter(([d]) => d.startsWith(prefix));
        const planned = rows.reduce((s, [, v]) => s + v.planned, 0);
        const completed = rows.reduce((s, [, v]) => s + v.completed, 0);
        return { label, planned, completed };
      });
    }
    if (range === "week") {
      const keys = weekKeys(today, weekStart);
      const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return keys.map((k) => ({
        label: names[parseKey(k).day === 1 ? new Date(k + "T00:00:00Z").getUTCDay() : new Date(k + "T00:00:00Z").getUTCDay()],
        planned: data.byDay[k]?.planned ?? 0,
        completed: data.byDay[k]?.completed ?? 0,
      }));
    }
    // month: one bar per week of the month
    const days = daysInMonth(anchor.year, anchor.month);
    const buckets = Math.ceil(days / 7);
    return Array.from({ length: buckets }, (_, i) => {
      const startDay = i * 7 + 1;
      const endDay = Math.min(days, startDay + 6);
      let planned = 0;
      let completed = 0;
      for (let d = startDay; d <= endDay; d++) {
        const k = toKey(anchor.year, anchor.month, d);
        planned += data.byDay[k]?.planned ?? 0;
        completed += data.byDay[k]?.completed ?? 0;
      }
      return { label: `${startDay}–${endDay}`, planned, completed };
    });
  }, [data, range, anchor, today, weekStart]);

  const rangeLabel =
    range === "week"
      ? "This week"
      : range === "month"
        ? `${MONTH_SHORT[anchor.month - 1]} ${anchor.year}`
        : String(anchor.year);

  function shiftYear(delta: number) {
    setAnchor((a) => ({ ...a, year: Math.min(2200, Math.max(2025, a.year + delta)) }));
  }

  const hasData = (data?.planned ?? 0) > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dg-eyebrow">Insights</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            How your time is actually spent
          </h1>
          <p className="mt-1 text-sm text-taupe">
            Calculated from your saved activities — nothing here is estimated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-hairline bg-card p-0.5">
            {(["week", "month", "year"] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                  range === r
                    ? "bg-charcoal text-ivory dark:bg-foreground dark:text-background"
                    : "text-taupe hover:text-foreground",
                )}
              >
                {r}
              </button>
            ))}
          </div>
          {range === "year" && (
            <div className="flex items-center gap-1 rounded-lg border border-hairline bg-card px-1">
              <button onClick={() => shiftYear(-1)} className="px-2 py-1 text-xs text-taupe hover:text-foreground">
                ‹
              </button>
              <span className="text-xs font-medium text-foreground">{anchor.year}</span>
              <button onClick={() => shiftYear(1)} className="px-2 py-1 text-xs text-taupe hover:text-foreground">
                ›
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-taupe">
        {rangeLabel} · {window.from} → {window.to}
      </p>

      {summary.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dg-skeleton h-24 w-full" />
          ))}
        </div>
      ) : !hasData ? (
        <EmptyState
          icon={BarChart3}
          title="No data for this period yet"
          body="Insights are built from activities you have actually saved. Plan a few days and this page fills with real numbers."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Activities planned", value: String(data?.planned ?? 0), sub: "In this period", icon: TrendingUp },
              { label: "Completed", value: String(data?.completed ?? 0), sub: `${data?.completionPct ?? 0}% of planned`, icon: CheckCircle2 },
              { label: "Time planned", value: durationLabel(data?.totalMinutes ?? 0), sub: "Total scheduled", icon: Clock },
              {
                label: "Completion rate",
                value: `${data?.completionPct ?? 0}%`,
                sub: data?.planned ? `${data.completed} of ${data.planned}` : "—",
                icon: Target,
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="dg-card p-4">
                  <div className="flex items-start justify-between">
                    <p className="dg-eyebrow">{s.label}</p>
                    <Icon className="h-3.5 w-3.5 text-taupe" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-semibold text-foreground">{s.value}</p>
                  <p className="mt-0.5 text-xs text-taupe">{s.sub}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Time by category */}
            <div className="dg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-foreground">Time by category</h2>
                <span className="text-[0.65rem] text-taupe">{durationLabel(data?.totalMinutes ?? 0)}</span>
              </div>
              <div className="mt-2 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="minutes"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryData.map((entry) => (
                        <Cell key={entry.name} fill={CATEGORY_COLORS[entry.name] ?? "#89847b"} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [durationLabel(Number(value)), "Time"] as [string, string]}
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--hairline)",
                        background: "var(--card)",
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 space-y-1.5">
                {categoryData.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-foreground/80">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: CATEGORY_COLORS[c.name] ?? "#89847b" }}
                      />
                      {c.name}
                    </span>
                    <span className="text-taupe">
                      {durationLabel(c.minutes)} · {c.completed}/{c.planned} done
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Planned vs completed */}
            <div className="dg-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-foreground">
                  Planned vs completed
                </h2>
                <span className="text-[0.65rem] capitalize text-taupe">{range}</span>
              </div>
              <div className="mt-3 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "var(--taupe)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 10, fill: "var(--taupe)" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: "1px solid var(--hairline)",
                        background: "var(--card)",
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="planned" fill="#e9e7e1" radius={[4, 4, 0, 0]} name="Planned" />
                    <Bar dataKey="completed" fill="#b49a70" radius={[4, 4, 0, 0]} name="Completed" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Cumulative trend */}
          <div className="dg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-foreground">Activity volume</h2>
              <span className="text-[0.65rem] text-taupe">{trendData.length} points</span>
            </div>
            <div className="mt-3 h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 4, right: 8, bottom: 0, left: -22 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "var(--taupe)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "var(--taupe)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: "1px solid var(--hairline)",
                      background: "var(--card)",
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="planned"
                    stroke="#89847b"
                    strokeWidth={2}
                    dot={false}
                    name="Planned"
                  />
                  <Line
                    type="monotone"
                    dataKey="completed"
                    stroke="#b49a70"
                    strokeWidth={2}
                    dot={false}
                    name="Completed"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Busiest days */}
          <div className="dg-card p-4">
            <h2 className="font-display text-sm font-semibold text-foreground">Busiest days</h2>
            <div className="mt-3 space-y-2">
              {Object.entries(data?.byDay ?? {})
                .sort((a, b) => b[1].minutes - a[1].minutes)
                .slice(0, 6)
                .map(([d, v]) => {
                  const max = Math.max(...Object.values(data?.byDay ?? {}).map((x) => x.minutes), 1);
                  return (
                    <div key={d} className="flex items-center gap-3">
                      <span className="w-24 shrink-0 text-xs text-taupe">{d}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-warmgrey">
                        <div
                          className="h-full rounded-full bg-gold"
                          style={{ width: `${(v.minutes / max) * 100}%` }}
                        />
                      </div>
                      <span className="w-16 shrink-0 text-right text-xs text-foreground/80">
                        {durationLabel(v.minutes)}
                      </span>
                      <span className="w-10 shrink-0 text-right text-[0.65rem] text-taupe">
                        {v.completed}/{v.planned}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
