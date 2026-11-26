import { useState } from "react";
import { Check, Pencil, Trash2, Repeat, Clock, MoreHorizontal } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useToast } from "@/components/toast";
import { ConfirmDialog } from "@/components/modal";
import { CATEGORY_STYLES, type ActivityDraft } from "@/components/activity-form";
import { cn } from "@/lib/utils";
import { durationLabel, formatMinutes } from "@shared/dates";

export type ActivityRow = {
  id: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  title: string;
  category: string;
  description: string | null;
  isCompleted: boolean;
  recurrenceId: string | null;
};

export function ActivityItem({
  activity,
  timeFormat = "24",
  onEdit,
  compact = false,
}: {
  activity: ActivityRow;
  timeFormat?: "12" | "24";
  onEdit: (a: ActivityDraft) => void;
  compact?: boolean;
}) {
  const { push } = useToast();
  const utils = trpc.useUtils();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggle = trpc.activities.toggleComplete.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.activities.byDate.invalidate(),
        utils.activities.inRange.invalidate(),
        utils.activities.monthMarkers.invalidate(),
        utils.activities.all.invalidate(),
        utils.insights.summary.invalidate(),
      ]);
    },
  });

  const remove = trpc.activities.remove.useMutation();

  const style = CATEGORY_STYLES[activity.category] ?? CATEGORY_STYLES.Other;
  const duration = activity.endMinutes - activity.startMinutes;

  async function onDelete(scope: "one" | "series") {
    try {
      await remove.mutateAsync({ id: activity.id, scope });
      await Promise.all([
        utils.activities.byDate.invalidate(),
        utils.activities.inRange.invalidate(),
        utils.activities.monthMarkers.invalidate(),
        utils.activities.all.invalidate(),
        utils.insights.summary.invalidate(),
      ]);
      push("success", scope === "series" ? "Series deleted." : "Activity deleted.");
      setConfirmDelete(false);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Unable to delete. Please try again.");
    }
  }

  return (
    <>
      <div
        className={cn(
          "group relative flex items-start gap-3 rounded-xl border border-hairline bg-card px-3.5 py-3 transition-colors hover:border-gold/40",
          activity.isCompleted && "opacity-70",
        )}
      >
        <button
          onClick={() => toggle.mutate({ id: activity.id, isCompleted: !activity.isCompleted })}
          className={cn(
            "dg-focus mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors",
            activity.isCompleted
              ? "border-gold bg-gold text-white"
              : "border-hairline hover:border-gold",
          )}
          aria-label={activity.isCompleted ? "Mark as not completed" : "Mark as completed"}
          style={{ height: "1.125rem", width: "1.125rem" }}
        >
          {activity.isCompleted && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p
              className={cn(
                "text-sm font-medium text-foreground",
                activity.isCompleted && "line-through decoration-taupe/60",
              )}
            >
              {activity.title}
            </p>
            {activity.recurrenceId && (
              <span className="inline-flex items-center gap-0.5 text-[0.6rem] text-taupe">
                <Repeat className="h-2.5 w-2.5" /> repeats
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-taupe">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatMinutes(activity.startMinutes, timeFormat)} – {formatMinutes(activity.endMinutes, timeFormat)}
            </span>
            <span className="text-taupe/50">·</span>
            <span>{durationLabel(duration)}</span>
            <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.65rem]", style.chip)}>
              <span className={cn("h-1 w-1 rounded-full", style.dot)} />
              {activity.category}
            </span>
          </div>
          {!compact && activity.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-taupe">{activity.description}</p>
          )}
        </div>

        <div className="relative flex shrink-0 items-center gap-0.5">
          <button
            onClick={() =>
              onEdit({
                id: activity.id,
                date: activity.date,
                startMinutes: activity.startMinutes,
                endMinutes: activity.endMinutes,
                title: activity.title,
                category: activity.category,
                description: activity.description ?? "",
                recurrenceId: activity.recurrenceId,
              })
            }
            className="dg-focus rounded-md p-1.5 text-taupe opacity-0 transition-all hover:bg-warmgrey hover:text-foreground focus:opacity-100 group-hover:opacity-100"
            aria-label="Edit activity"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="dg-focus rounded-md p-1.5 text-taupe transition-colors hover:bg-warmgrey hover:text-foreground"
            aria-label="More actions"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="dg-scale-in absolute right-0 top-8 z-20 w-44 rounded-lg border border-hairline bg-card p-1 shadow-[var(--shadow-lift)]">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmDelete(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-destructive hover:bg-warmgrey"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => onDelete(activity.recurrenceId ? "series" : "one")}
        title="Delete this activity?"
        body={
          activity.recurrenceId
            ? `"${activity.title}" is part of a repeating series. Deleting will remove every occurrence in the series. This cannot be undone.`
            : `"${activity.title}" will be permanently removed from this day. This cannot be undone.`
        }
        confirmLabel={activity.recurrenceId ? "Delete series" : "Delete activity"}
        destructive
        busy={remove.isPending}
      />
    </>
  );
}

/** A designed empty state — never a blank panel. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-card/50 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-wash">
        <Icon className="h-5 w-5 text-gold" />
      </span>
      <h3 className="mt-4 font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-taupe">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
