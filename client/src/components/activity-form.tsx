import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Repeat } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/utils";
import {
  durationLabel,
  formatMinutes,
  minutesToTimeInput,
  parseTime,
} from "@shared/dates";
import { REPEAT_LABELS, type RepeatMode } from "@shared/recurrence";

export const CATEGORY_STYLES: Record<string, { dot: string; chip: string }> = {
  Work: { dot: "bg-[#4a5a6a]", chip: "bg-[#4a5a6a]/10 text-[#3a4754]" },
  Study: { dot: "bg-[#7a6a4a]", chip: "bg-[#7a6a4a]/10 text-[#5f5238]" },
  Personal: { dot: "bg-[#8a6a7a]", chip: "bg-[#8a6a7a]/10 text-[#6b5060]" },
  Health: { dot: "bg-[#5a7a5f]", chip: "bg-[#5a7a5f]/10 text-[#45604a]" },
  Other: { dot: "bg-[#89847b]", chip: "bg-[#89847b]/10 text-[#6b675f]" },
};

const CATEGORIES = ["Work", "Study", "Personal", "Health", "Other"] as const;
const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export type ActivityDraft = {
  id?: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: string;
  description: string;
  recurrenceId?: string | null;
};

const DURATIONS = [15, 30, 45, 60, 90, 120];

export function ActivityFormModal({
  open,
  onClose,
  date,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  editing?: ActivityDraft | null;
  onSaved?: () => void;
}) {
  const { push } = useToast();
  const utils = trpc.useUtils();

  const [title, setTitle] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [category, setCategory] = useState<string>("Work");
  const [description, setDescription] = useState("");
  const [repeat, setRepeat] = useState<RepeatMode>("none");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [until, setUntil] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<"one" | "series">("one");

  const isEditing = Boolean(editing?.id);
  const isSeries = Boolean(editing?.recurrenceId);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setScope("one");
    if (editing) {
      setTitle(editing.title);
      setStart(minutesToTimeInput(editing.startMinutes));
      setEnd(minutesToTimeInput(editing.endMinutes));
      setCategory(editing.category);
      setDescription(editing.description ?? "");
      setRepeat("none");
      setWeekdays([]);
      setUntil("");
    } else {
      setTitle("");
      setStart("09:00");
      setEnd("10:00");
      setCategory("Work");
      setDescription("");
      setRepeat("none");
      setWeekdays([]);
      setUntil("");
    }
  }, [open, editing]);

  const startMin = parseTime(start);
  const endMin = parseTime(end);
  const duration = startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : 0;

  // Live conflict check — the server is still the authority on save.
  const conflicts = trpc.activities.conflicts.useQuery(
    {
      date,
      startMinutes: startMin ?? 0,
      endMinutes: endMin ?? 0,
      excludeId: editing?.id,
    },
    { enabled: open && startMin !== null && endMin !== null && endMin > startMin, retry: false },
  );

  const create = trpc.activities.create.useMutation();
  const update = trpc.activities.update.useMutation();
  const busy = create.isPending || update.isPending;

  const hasConflict = (conflicts.data?.length ?? 0) > 0;
  const canSave = title.trim().length > 0 && duration > 0 && !busy && !hasConflict;

  function applyDuration(mins: number) {
    if (startMin === null) return;
    const newEnd = Math.min(1439, startMin + mins);
    setEnd(minutesToTimeInput(newEnd));
  }

  async function onSave() {
    setError(null);
    if (!title.trim()) {
      setError("Please give the activity a name.");
      return;
    }
    if (startMin === null || endMin === null) {
      setError("Please enter a valid start and end time.");
      return;
    }
    if (endMin <= startMin) {
      setError("The end time must be after the start time.");
      return;
    }

    try {
      if (isEditing && editing?.id) {
        await update.mutateAsync({
          id: editing.id,
          date,
          startMinutes: startMin,
          endMinutes: endMin,
          title: title.trim(),
          category: category as (typeof CATEGORIES)[number],
          description: description.trim() || null,
          scope: isSeries ? scope : "one",
        });
        push("success", scope === "series" ? "Series updated." : "Activity updated.");
      } else {
        const res = await create.mutateAsync({
          date,
          startMinutes: startMin,
          endMinutes: endMin,
          title: title.trim(),
          category: category as (typeof CATEGORIES)[number],
          description: description.trim() || null,
          recurrence:
            repeat === "none"
              ? { mode: "none" }
              : {
                  mode: repeat,
                  weekdays: repeat === "custom-weekdays" ? weekdays : undefined,
                  until: until || undefined,
                },
        });
        push(
          "success",
          res.series
            ? `Activity saved across ${res.occurrences} dates.`
            : "Activity saved.",
        );
      }
      await Promise.all([
        utils.activities.byDate.invalidate(),
        utils.activities.inRange.invalidate(),
        utils.activities.monthMarkers.invalidate(),
        utils.activities.all.invalidate(),
        utils.insights.summary.invalidate(),
      ]);
      onSaved?.();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to save changes. Please try again.";
      setError(msg);
    }
  }

  const conflictList = conflicts.data ?? [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit activity" : "Add activity"}
      description={isEditing ? undefined : "Give it a name, a time range and a category."}
      footer={
        <>
          <button
            onClick={onClose}
            className="dg-focus rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-warmgrey"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={!canSave}
            className="dg-focus flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isEditing ? "Save changes" : "Save Activity"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="act-title" className="mb-1.5 block text-sm font-medium text-foreground">
            Activity name
          </label>
          <input
            id="act-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Deep work — product spec"
            autoFocus
            className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground placeholder:text-taupe/60 focus:border-gold/60 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="act-start" className="mb-1.5 block text-sm font-medium text-foreground">
              Start time
            </label>
            <input
              id="act-start"
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="act-end" className="mb-1.5 block text-sm font-medium text-foreground">
              End time
            </label>
            <input
              id="act-end"
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground focus:border-gold/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-taupe">Duration</span>
          {DURATIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => applyDuration(d)}
              className={cn(
                "rounded-md border px-2 py-1 text-xs transition-colors",
                duration === d
                  ? "border-gold bg-gold-wash text-foreground"
                  : "border-hairline text-taupe hover:border-gold/50 hover:text-foreground",
              )}
            >
              {durationLabel(d)}
            </button>
          ))}
          {duration > 0 && (
            <span className="ml-auto text-xs font-medium text-foreground">{durationLabel(duration)}</span>
          )}
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-foreground">Category</span>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors",
                  category === c
                    ? "border-gold bg-gold-wash text-foreground"
                    : "border-hairline text-taupe hover:border-gold/50 hover:text-foreground",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", CATEGORY_STYLES[c].dot)} />
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="act-desc" className="mb-1.5 block text-sm font-medium text-foreground">
            Description <span className="font-normal text-taupe">(optional)</span>
          </label>
          <textarea
            id="act-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Anything worth remembering about this block."
            className="dg-focus w-full resize-none rounded-lg border border-hairline bg-background px-3 py-2 text-sm text-foreground placeholder:text-taupe/60 focus:border-gold/60 focus:outline-none"
          />
        </div>

        {!isEditing && (
          <div className="rounded-lg border border-hairline bg-background/50 p-3">
            <label htmlFor="act-repeat" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Repeat className="h-3.5 w-3.5 text-taupe" /> Repeat
            </label>
            <select
              id="act-repeat"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as RepeatMode)}
              className="dg-focus h-9 w-full rounded-lg border border-hairline bg-card px-2.5 text-sm text-foreground focus:border-gold/60 focus:outline-none"
            >
              {(Object.keys(REPEAT_LABELS) as RepeatMode[]).map((m) => (
                <option key={m} value={m}>
                  {REPEAT_LABELS[m]}
                </option>
              ))}
            </select>

            {repeat === "custom-weekdays" && (
              <div className="mt-2.5 flex flex-wrap gap-1">
                {WEEKDAY_LABELS.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setWeekdays((w) => (w.includes(i) ? w.filter((x) => x !== i) : [...w, i]))
                    }
                    className={cn(
                      "h-8 w-9 rounded-md border text-xs transition-colors",
                      weekdays.includes(i)
                        ? "border-gold bg-gold-wash text-foreground"
                        : "border-hairline text-taupe hover:border-gold/50",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {repeat !== "none" && (
              <div className="mt-2.5">
                <label htmlFor="act-until" className="mb-1 block text-xs text-taupe">
                  Repeat until <span className="text-taupe/70">(optional — defaults to one year)</span>
                </label>
                <input
                  id="act-until"
                  type="date"
                  value={until}
                  min={date}
                  max="2200-12-31"
                  onChange={(e) => setUntil(e.target.value)}
                  className="dg-focus h-9 w-full rounded-lg border border-hairline bg-card px-2.5 text-sm text-foreground focus:border-gold/60 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {isEditing && isSeries && (
          <div className="rounded-lg border border-hairline bg-background/50 p-3">
            <p className="mb-2 text-sm font-medium text-foreground">This activity repeats</p>
            <div className="space-y-1.5">
              {(
                [
                  { v: "one", label: "Only this occurrence" },
                  { v: "series", label: "Every occurrence in the series" },
                ] as const
              ).map((o) => (
                <label key={o.v} className="flex cursor-pointer items-center gap-2 text-sm text-foreground/80">
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === o.v}
                    onChange={() => setScope(o.v)}
                    className="h-3.5 w-3.5 accent-[var(--gold)]"
                  />
                  {o.label}
                </label>
              ))}
            </div>
          </div>
        )}

        {conflictList.length > 0 && (
          <div className="rounded-lg border border-gold/40 bg-gold-wash p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
              <AlertTriangle className="h-3.5 w-3.5 text-gold" /> This time slot overlaps
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {conflictList.slice(0, 3).map((c) => (
                <li key={c.id} className="text-xs text-taupe">
                  {c.title} · {formatMinutes(c.startMinutes, "12")} – {formatMinutes(c.endMinutes, "12")}
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs text-taupe">
              Adjust the start or end time so the blocks no longer overlap.
            </p>
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
