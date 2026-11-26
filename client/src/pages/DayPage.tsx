import { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Sparkles,
  CalendarDays,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { ActivityFormModal, CATEGORY_STYLES, type ActivityDraft } from "@/components/activity-form";
import { ActivityItem, EmptyState } from "@/components/activity-item";
import { cn } from "@/lib/utils";
import {
  addDays,
  durationLabel,
  formatDateLong,
  formatMinutes,
  isValidKey,
  todayKey,
} from "@shared/dates";

const HOUR_HEIGHT = 56; // px per hour in the timeline

export default function DayPage() {
  const params = useParams<{ date: string }>();
  const date = params.date && isValidKey(params.date) ? params.date : todayKey();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityDraft | null>(null);

  const settings = trpc.settings.get.useQuery(undefined, { retry: false });
  const timeFormat = (settings.data?.timeFormat === "12" ? "12" : "24") as "12" | "24";

  const day = trpc.activities.byDate.useQuery({ date });
  const list = day.data ?? [];

  const totals = useMemo(() => {
    const planned = list.reduce((s, a) => s + (a.endMinutes - a.startMinutes), 0);
    const completed = list.filter((a) => a.isCompleted).length;
    const byCat: Record<string, number> = {};
    for (const a of list) byCat[a.category] = (byCat[a.category] ?? 0) + (a.endMinutes - a.startMinutes);
    return { planned, completed, byCat };
  }, [list]);

  // The timeline spans the earliest start to the latest end, padded by an hour.
  const bounds = useMemo(() => {
    if (list.length === 0) return { from: 7 * 60, to: 21 * 60 };
    const min = Math.min(...list.map((a) => a.startMinutes));
    const max = Math.max(...list.map((a) => a.endMinutes));
    return { from: Math.max(0, Math.floor(min / 60) * 60 - 60), to: Math.min(1440, Math.ceil(max / 60) * 60 + 60) };
  }, [list]);

  const hours = useMemo(() => {
    const out: number[] = [];
    for (let m = bounds.from; m <= bounds.to; m += 60) out.push(m);
    return out;
  }, [bounds]);

  const isToday = date === todayKey();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Link
              to="/app/calendar"
              className="dg-focus inline-flex items-center gap-1 rounded-md text-xs text-taupe hover:text-foreground"
            >
              <ArrowLeft className="h-3 w-3" /> Calendar
            </Link>
            {isToday && (
              <span className="rounded-full bg-gold-wash px-2 py-0.5 text-[0.6rem] font-medium tracking-wider text-gold uppercase">
                Today
              </span>
            )}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {formatDateLong(date)}
          </h1>
          <p className="mt-1 text-sm text-taupe">
            {list.length === 0
              ? "Your day is waiting to be planned."
              : `${list.length} ${list.length === 1 ? "activity" : "activities"} · ${durationLabel(totals.planned)} planned · ${totals.completed} complete`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-hairline bg-card">
            <Link
              to={`/app/day/${addDays(date, -1)}`}
              className="dg-focus rounded-l-lg p-2 text-taupe transition-colors hover:bg-warmgrey hover:text-foreground"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link
              to={`/app/day/${addDays(date, 1)}`}
              className="dg-focus rounded-r-lg border-l border-hairline p-2 text-taupe transition-colors hover:bg-warmgrey hover:text-foreground"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Add activity
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Your day is waiting to be planned."
          body="Nothing is scheduled for this date. Add your first activity with an exact start and end time."
          action={
            <button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" /> Add Activity
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* Timeline */}
          <div className="dg-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
              <p className="dg-eyebrow">Timeline</p>
              <span className="flex items-center gap-1 text-[0.65rem] text-taupe">
                <Clock className="h-3 w-3" /> {formatMinutes(bounds.from, timeFormat)} –{" "}
                {formatMinutes(bounds.to, timeFormat)}
              </span>
            </div>
            <div className="relative overflow-x-auto p-4">
              <div className="relative" style={{ height: ((bounds.to - bounds.from) / 60) * HOUR_HEIGHT }}>
                {hours.map((m) => (
                  <div
                    key={m}
                    className="absolute left-0 right-0 flex items-start gap-2"
                    style={{ top: ((m - bounds.from) / 60) * HOUR_HEIGHT }}
                  >
                    <span className="w-12 shrink-0 -translate-y-1.5 text-right text-[0.6rem] text-taupe">
                      {formatMinutes(m, timeFormat)}
                    </span>
                    <div className="mt-0 h-px flex-1 bg-hairline" />
                  </div>
                ))}

                {list.map((a) => {
                  const top = ((a.startMinutes - bounds.from) / 60) * HOUR_HEIGHT;
                  const height = Math.max(26, ((a.endMinutes - a.startMinutes) / 60) * HOUR_HEIGHT - 3);
                  const style = CATEGORY_STYLES[a.category] ?? CATEGORY_STYLES.Other;
                  return (
                    <button
                      key={a.id}
                      onClick={() =>
                        setEditing({
                          id: a.id,
                          date: a.date,
                          startMinutes: a.startMinutes,
                          endMinutes: a.endMinutes,
                          title: a.title,
                          category: a.category,
                          description: a.description ?? "",
                          recurrenceId: a.recurrenceId,
                        })
                      }
                      className={cn(
                        "dg-focus absolute left-14 right-0 overflow-hidden rounded-lg border border-hairline bg-card px-2.5 py-1.5 text-left transition-shadow hover:shadow-[var(--shadow-soft)]",
                        a.isCompleted && "opacity-60",
                      )}
                      style={{ top, height }}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
                        <span
                          className={cn(
                            "truncate text-xs font-medium text-foreground",
                            a.isCompleted && "line-through",
                          )}
                        >
                          {a.title}
                        </span>
                      </div>
                      {height > 40 && (
                        <p className="mt-0.5 truncate text-[0.6rem] text-taupe">
                          {formatMinutes(a.startMinutes, timeFormat)} – {formatMinutes(a.endMinutes, timeFormat)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* List + summary */}
          <div className="space-y-4">
            <div className="space-y-2">
              {list.map((a) => (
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

            <div className="dg-card p-4">
              <p className="dg-eyebrow">Day summary</p>
              <div className="mt-2.5 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-taupe">Planned</span>
                  <span className="font-medium text-foreground">{durationLabel(totals.planned)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-taupe">Completed</span>
                  <span className="font-medium text-foreground">
                    {totals.completed} of {list.length}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-warmgrey">
                  <div
                    className="h-full rounded-full bg-gold transition-all"
                    style={{ width: `${list.length ? (totals.completed / list.length) * 100 : 0}%` }}
                  />
                </div>
              </div>
              {Object.keys(totals.byCat).length > 0 && (
                <div className="mt-3 space-y-1.5 border-t border-hairline pt-3">
                  {Object.entries(totals.byCat).map(([cat, mins]) => (
                    <div key={cat} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-foreground/80">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            (CATEGORY_STYLES[cat] ?? CATEGORY_STYLES.Other).dot,
                          )}
                        />
                        {cat}
                      </span>
                      <span className="text-taupe">{durationLabel(mins)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/app/templates"
              className="dg-card flex items-center gap-3 p-3.5 transition-colors hover:border-gold/40"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-wash">
                <CalendarDays className="h-4 w-4 text-gold" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">Apply a template</p>
                <p className="text-xs text-taupe">Fill this day from a saved routine</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-taupe" />
            </Link>
          </div>
        </div>
      )}

      <ActivityFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        date={editing?.date ?? date}
        editing={editing}
      />
    </div>
  );
}
