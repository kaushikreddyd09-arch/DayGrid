import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Plus } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { MonthCalendar } from "@/components/month-calendar";
import { ActivityFormModal, CATEGORY_STYLES, type ActivityDraft } from "@/components/activity-form";
import { ActivityItem } from "@/components/activity-item";
import { cn } from "@/lib/utils";
import {
  formatDateLong,
  MONTH_NAMES,
  parseKey,
  todayKey,
} from "@shared/dates";

export default function CalendarPage() {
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

  const dayActivities = trpc.activities.byDate.useQuery({ date: selected });

  const monthFrom = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-01`;
  const monthTo = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate()}`;
  const monthRows = trpc.activities.inRange.useQuery({ from: monthFrom, to: monthTo });

  const list = dayActivities.data ?? [];
  const monthList = monthRows.data ?? [];

  // Group the month's activities by date for the side panel.
  const byDate = monthList.reduce<Record<string, typeof monthList>>((acc, a) => {
    (acc[a.date] ??= []).push(a);
    return acc;
  }, {});
  const monthDates = Object.keys(byDate).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dg-eyebrow">Calendar</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {MONTH_NAMES[cursor.month - 1]} {cursor.year}
          </h1>
          <p className="mt-1 text-sm text-taupe">
            Every date from 2025 to 2200. Select a day to plan it.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="dg-focus inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> Add activity
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <MonthCalendar
          year={cursor.year}
          month={cursor.month}
          onMonthChange={(y, m) => setCursor({ year: y, month: m })}
          selected={selected}
          onSelect={setSelected}
          weekStart={weekStart}
        />

        <div className="space-y-4">
          <div className="dg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="dg-eyebrow">Selected day</p>
                <h2 className="mt-1 font-display text-base font-semibold text-foreground">
                  {formatDateLong(selected)}
                </h2>
              </div>
              <button
                onClick={() => navigate(`/app/day/${selected}`)}
                className="dg-focus inline-flex shrink-0 items-center gap-1 rounded-md border border-hairline px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-warmgrey"
              >
                Open <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="mt-3">
              {dayActivities.isLoading ? (
                <div className="space-y-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="dg-skeleton h-14 w-full" />
                  ))}
                </div>
              ) : list.length === 0 ? (
                <div className="rounded-lg border border-dashed border-hairline px-4 py-6 text-center">
                  <p className="text-sm text-taupe">Nothing planned for this day.</p>
                  <button
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(true);
                    }}
                    className="dg-focus mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline underline-offset-2"
                  >
                    <Plus className="h-3 w-3" /> Add the first activity
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {list.map((a) => (
                    <ActivityItem
                      key={a.id}
                      activity={a}
                      timeFormat={timeFormat}
                      compact
                      onEdit={(draft) => {
                        setEditing(draft);
                        setFormOpen(true);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="dg-card p-4">
            <div className="flex items-center justify-between">
              <p className="dg-eyebrow">Planned this month</p>
              <span className="text-[0.65rem] text-taupe">
                {monthDates.length} {monthDates.length === 1 ? "day" : "days"}
              </span>
            </div>
            {monthDates.length === 0 ? (
              <p className="mt-3 text-sm text-taupe">
                No activities saved in {MONTH_NAMES[cursor.month - 1]} {cursor.year} yet.
              </p>
            ) : (
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {monthDates.map((d) => (
                  <button
                    key={d}
                    onClick={() => setSelected(d)}
                    className={cn(
                      "w-full rounded-lg border px-3 py-2 text-left transition-colors",
                      d === selected
                        ? "border-gold/50 bg-gold-wash"
                        : "border-hairline hover:bg-warmgrey/50",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">
                        {parseKey(d).day} {MONTH_NAMES[parseKey(d).month - 1]}
                      </span>
                      <span className="text-[0.6rem] text-taupe">{byDate[d].length} items</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {byDate[d].slice(0, 3).map((a) => (
                        <span
                          key={a.id}
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.6rem]",
                            (CATEGORY_STYLES[a.category] ?? CATEGORY_STYLES.Other).chip,
                          )}
                        >
                          {a.title.length > 18 ? `${a.title.slice(0, 18)}…` : a.title}
                        </span>
                      ))}
                      {byDate[d].length > 3 && (
                        <span className="text-[0.6rem] text-taupe">+{byDate[d].length - 3}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ActivityFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        date={editing?.date ?? selected}
        editing={editing}
      />
    </div>
  );
}
