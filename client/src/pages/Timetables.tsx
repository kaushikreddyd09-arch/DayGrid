import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { Search, SlidersHorizontal, X, ListChecks, ArrowRight, Clock } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { ActivityFormModal, type ActivityDraft } from "@/components/activity-form";
import { ActivityItem, EmptyState } from "@/components/activity-item";
import { cn } from "@/lib/utils";
import {
  MONTH_NAMES,
  durationLabel,
  formatDateLong,
  parseKey,
} from "@shared/dates";

const CATEGORIES = ["All", "Work", "Study", "Personal", "Health", "Other"] as const;

export default function Timetables() {
  const [location, navigate] = useLocation();
  const initialQ = new URLSearchParams(window.location.search).get("q") ?? "";
  const [q, setQ] = useState(initialQ);
  const [category, setCategory] = useState<string>("All");
  const [year, setYear] = useState<string>("All");
  const [month, setMonth] = useState<string>("All");
  const [sort, setSort] = useState<"date-desc" | "date-asc" | "title">("date-desc");
  const [showFilters, setShowFilters] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityDraft | null>(null);

  const settings = trpc.settings.get.useQuery(undefined, { retry: false });
  const timeFormat = (settings.data?.timeFormat === "12" ? "12" : "24") as "12" | "24";

  const all = trpc.activities.all.useQuery();

  const rows = useMemo(() => {
    let list = all.data ?? [];

    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(needle) ||
          (a.description ?? "").toLowerCase().includes(needle) ||
          a.date.includes(needle),
      );
    }
    if (category !== "All") list = list.filter((a) => a.category === category);
    if (year !== "All") list = list.filter((a) => a.date.startsWith(year));
    if (month !== "All") list = list.filter((a) => parseKey(a.date).month === Number(month));

    const sorted = [...list];
    if (sort === "date-desc") sorted.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.startMinutes - b.startMinutes));
    if (sort === "date-asc") sorted.sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : a.startMinutes - b.startMinutes));
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [all.data, q, category, year, month, sort]);

  // Group by date so the list reads as a set of days, not a flat dump.
  const grouped = useMemo(() => {
    const out: { date: string; items: typeof rows }[] = [];
    for (const row of rows) {
      const last = out[out.length - 1];
      if (last && last.date === row.date) last.items.push(row);
      else out.push({ date: row.date, items: [row] });
    }
    return out;
  }, [rows]);

  const totalMinutes = rows.reduce((s, a) => s + (a.endMinutes - a.startMinutes), 0);
  const years = useMemo(() => {
    const set = new Set((all.data ?? []).map((a) => a.date.slice(0, 4)));
    return [...set].sort();
  }, [all.data]);

  const activeFilters = [category !== "All", year !== "All", month !== "All"].filter(Boolean).length;

  function clearFilters() {
    setCategory("All");
    setYear("All");
    setMonth("All");
    setQ("");
    if (location.includes("?q=")) navigate("/app/timetables");
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="dg-eyebrow">My Timetables</p>
        <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Every day you have planned
        </h1>
        <p className="mt-1 text-sm text-taupe">
          Only dates with saved activities appear here — unplanned days stay empty.
        </p>
      </div>

      {/* Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-taupe" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by activity name, note or date…"
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-card pl-9 pr-9 text-sm text-foreground placeholder:text-taupe focus:border-gold/60 focus:outline-none"
              aria-label="Search activities"
            />
            {q && (
              <button
                onClick={() => setQ("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-taupe hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={cn(
              "dg-focus inline-flex items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
              showFilters || activeFilters > 0
                ? "border-gold/50 bg-gold-wash text-foreground"
                : "border-hairline bg-card text-foreground hover:bg-warmgrey",
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeFilters > 0 && (
              <span className="rounded-full bg-gold px-1.5 text-[0.6rem] font-semibold text-white">
                {activeFilters}
              </span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="dg-card grid gap-3 p-3.5 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-taupe">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2 text-sm text-foreground"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === "All" ? "All categories" : c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-taupe">Year</label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2 text-sm text-foreground"
              >
                <option value="All">All years</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-taupe">Month</label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2 text-sm text-foreground"
              >
                <option value="All">All months</option>
                {MONTH_NAMES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-taupe">Sort by</label>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-background px-2 text-sm text-foreground"
              >
                <option value="date-desc">Newest first</option>
                <option value="date-asc">Oldest first</option>
                <option value="title">Activity name</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Summary line */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-taupe">
        <span>
          <strong className="font-semibold text-foreground">{rows.length}</strong>{" "}
          {rows.length === 1 ? "activity" : "activities"}
        </span>
        {rows.length > 0 && (
          <>
            <span>·</span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" /> {durationLabel(totalMinutes)} total
            </span>
            <span>·</span>
            <span>{grouped.length} {grouped.length === 1 ? "day" : "days"}</span>
          </>
        )}
        {(activeFilters > 0 || q) && (
          <button onClick={clearFilters} className="text-foreground underline underline-offset-2">
            Clear all
          </button>
        )}
      </div>

      {/* Results */}
      {all.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dg-skeleton h-20 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={all.data && all.data.length > 0 ? "Nothing matches those filters" : "No timetables saved yet"}
          body={
            all.data && all.data.length > 0
              ? "Try a different search term, or clear the filters to see everything you have planned."
              : "Once you add activities to a date, that date appears here with everything on it."
          }
          action={
            all.data && all.data.length > 0 ? (
              <button
                onClick={clearFilters}
                className="dg-focus inline-flex items-center gap-2 rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
              >
                Clear filters
              </button>
            ) : (
              <Link
                to="/app/calendar"
                className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Open the calendar <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <div key={group.date}>
              <div className="mb-2 flex items-center justify-between">
                <Link
                  to={`/app/day/${group.date}`}
                  className="dg-focus group inline-flex items-center gap-1.5 rounded"
                >
                  <h2 className="font-display text-sm font-semibold text-foreground">
                    {formatDateLong(group.date)}
                  </h2>
                  <ArrowRight className="h-3 w-3 text-taupe opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
                <span className="text-[0.65rem] text-taupe">
                  {group.items.length} {group.items.length === 1 ? "activity" : "activities"}
                </span>
              </div>
              <div className="space-y-2">
                {group.items.map((a) => (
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
            </div>
          ))}
        </div>
      )}

      <ActivityFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        date={editing?.date ?? new Date().toISOString().slice(0, 10)}
        editing={editing}
      />
    </div>
  );
}
