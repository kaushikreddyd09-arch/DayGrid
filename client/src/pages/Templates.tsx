import { useMemo, useState } from "react";
import {
  LayoutTemplate,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Loader2,
  Check,
  CalendarDays,
  X,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { Modal, ConfirmDialog } from "@/components/modal";
import { useToast } from "@/components/toast";
import { EmptyState } from "@/components/activity-item";
import { CATEGORY_STYLES } from "@/components/activity-form";
import { cn } from "@/lib/utils";
import {
  daysInMonth,
  durationLabel,
  formatMinutes,
  minutesToTimeInput,
  parseTime,
  todayKey,
  toKey,
} from "@shared/dates";

const CATEGORIES = ["Work", "Study", "Personal", "Health", "Other"] as const;

type Category = (typeof CATEGORIES)[number];

type Block = {
  title: string;
  startMinutes: number;
  endMinutes: number;
  category: Category;
  description: string;
};

const STARTERS: { name: string; description: string; blocks: Block[] }[] = [
  {
    name: "Workday",
    description: "A focused weekday — deep work first, then meetings.",
    blocks: [
      { title: "Morning planning", startMinutes: 540, endMinutes: 570, category: "Work", description: "" },
      { title: "Deep work", startMinutes: 570, endMinutes: 720, category: "Work", description: "" },
      { title: "Lunch", startMinutes: 720, endMinutes: 780, category: "Personal", description: "" },
      { title: "Meetings & email", startMinutes: 780, endMinutes: 960, category: "Work", description: "" },
      { title: "Wrap-up & tomorrow's plan", startMinutes: 1020, endMinutes: 1050, category: "Work", description: "" },
    ],
  },
  {
    name: "Weekend",
    description: "A slower day with room for health and the people you love.",
    blocks: [
      { title: "Slow morning", startMinutes: 540, endMinutes: 630, category: "Personal", description: "" },
      { title: "Long walk", startMinutes: 630, endMinutes: 720, category: "Health", description: "" },
      { title: "Reading", startMinutes: 960, endMinutes: 1020, category: "Study", description: "" },
      { title: "Dinner with family", startMinutes: 1140, endMinutes: 1230, category: "Personal", description: "" },
    ],
  },
  {
    name: "Study Day",
    description: "Structured revision with deliberate breaks.",
    blocks: [
      { title: "Revision block 1", startMinutes: 480, endMinutes: 600, category: "Study", description: "" },
      { title: "Break", startMinutes: 600, endMinutes: 615, category: "Personal", description: "" },
      { title: "Revision block 2", startMinutes: 615, endMinutes: 735, category: "Study", description: "" },
      { title: "Lunch", startMinutes: 735, endMinutes: 795, category: "Personal", description: "" },
      { title: "Practice problems", startMinutes: 795, endMinutes: 915, category: "Study", description: "" },
    ],
  },
  {
    name: "Personal Day",
    description: "A day for yourself — movement, rest and quiet.",
    blocks: [
      { title: "Morning routine", startMinutes: 420, endMinutes: 480, category: "Personal", description: "" },
      { title: "Exercise", startMinutes: 480, endMinutes: 540, category: "Health", description: "" },
      { title: "Creative time", startMinutes: 600, endMinutes: 720, category: "Personal", description: "" },
    ],
  },
];

function emptyBlock(): Block {
  return { title: "", startMinutes: 540, endMinutes: 600, category: "Work", description: "" };
}

export default function Templates() {
  const { push } = useToast();
  const utils = trpc.useUtils();

  const list = trpc.templates.list.useQuery();
  const create = trpc.templates.create.useMutation();
  const update = trpc.templates.update.useMutation();
  const remove = trpc.templates.remove.useMutation();
  const apply = trpc.templates.applyToDates.useMutation();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([emptyBlock()]);
  const [error, setError] = useState<string | null>(null);

  const [applyId, setApplyId] = useState<string | null>(null);
  const [applyDates, setApplyDates] = useState<{ date: string; pick: boolean }[]>([]);
  const [applyMode, setApplyMode] = useState<"merge" | "replace">("merge");
  const [confirmReplace, setConfirmReplace] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [seedOpen, setSeedOpen] = useState(false);

  const templates = list.data ?? [];

  function openNew() {
    setEditingId(null);
    setName("");
    setDescription("");
    setBlocks([emptyBlock()]);
    setError(null);
    setEditorOpen(true);
  }

  function openEdit(t: (typeof templates)[number]) {
    setEditingId(t.id);
    setName(t.name);
    setDescription(t.description ?? "");
    setBlocks(
      t.blocks.length
        ? t.blocks.map((b) => ({
            title: b.title,
            startMinutes: b.startMinutes,
            endMinutes: b.endMinutes,
            category: b.category as Category,
            description: b.description ?? "",
          }))
        : [emptyBlock()],
    );
    setError(null);
    setEditorOpen(true);
  }

  async function saveTemplate() {
    setError(null);
    const valid = blocks.filter((b) => b.title.trim() && b.endMinutes > b.startMinutes);
    if (!name.trim()) {
      setError("Please give your template a name.");
      return;
    }
    if (valid.length === 0) {
      setError("Add at least one activity with a name and a valid time range.");
      return;
    }
    try {
      if (editingId) {
        await update.mutateAsync({
          id: editingId,
          name: name.trim(),
          description: description.trim() || null,
          blocks: valid.map((b) => ({ ...b, title: b.title.trim(), description: b.description || null })),
        });
        push("success", "Template updated.");
      } else {
        await create.mutateAsync({
          name: name.trim(),
          description: description.trim() || null,
          blocks: valid.map((b) => ({ ...b, title: b.title.trim(), description: b.description || null })),
        });
        push("success", "Template created.");
      }
      await utils.templates.list.invalidate();
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the template. Please try again.");
    }
  }

  async function seedStarters() {
    try {
      for (const s of STARTERS) {
        await create.mutateAsync({
          name: s.name,
          description: s.description,
          blocks: s.blocks.map((b) => ({ ...b, description: b.description || null })),
        });
      }
      await utils.templates.list.invalidate();
      push("success", "Four starter templates added.");
      setSeedOpen(false);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Unable to add the starter templates.");
    }
  }

  function openApply(t: (typeof templates)[number]) {
    setApplyId(t.id);
    setApplyMode("merge");
    const today = todayKey();
    const p = today.split("-").map(Number);
    const days = daysInMonth(p[0], p[1]);
    setApplyDates(
      Array.from({ length: days }, (_, i) => ({
        date: toKey(p[0], p[1], i + 1),
        pick: i + 1 === p[2],
      })),
    );
  }

  const pickedDates = useMemo(() => applyDates.filter((d) => d.pick).map((d) => d.date), [applyDates]);

  async function runApply() {
    if (!applyId || pickedDates.length === 0) return;
    try {
      const res = await apply.mutateAsync({ id: applyId, dates: pickedDates, mode: applyMode });
      await Promise.all([
        utils.activities.byDate.invalidate(),
        utils.activities.inRange.invalidate(),
        utils.activities.monthMarkers.invalidate(),
        utils.activities.all.invalidate(),
        utils.insights.summary.invalidate(),
      ]);
      push(
        "success",
        `${res.added} ${res.added === 1 ? "activity" : "activities"} added across ${res.dates} ${res.dates === 1 ? "date" : "dates"}${
          res.skipped ? ` · ${res.skipped} skipped due to overlaps` : ""
        }.`,
      );
      setApplyId(null);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Unable to apply the template.");
    }
  }

  async function onDelete() {
    if (!deleteId) return;
    try {
      await remove.mutateAsync({ id: deleteId });
      await utils.templates.list.invalidate();
      push("success", "Template deleted.");
      setDeleteId(null);
    } catch (err) {
      push("error", err instanceof Error ? err.message : "Unable to delete the template.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="dg-eyebrow">Templates</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Reusable days
          </h1>
          <p className="mt-1 text-sm text-taupe">
            Save a routine once, then fill any date with it in a single step.
          </p>
        </div>
        <div className="flex gap-2">
          {templates.length === 0 && (
            <button
              onClick={() => setSeedOpen(true)}
              className="dg-focus inline-flex items-center gap-2 rounded-lg border border-hairline bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-warmgrey"
            >
              <Copy className="h-4 w-4" /> Add starters
            </button>
          )}
          <button
            onClick={openNew}
            className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> New template
          </button>
        </div>
      </div>

      {list.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="dg-skeleton h-40 w-full" />
          ))}
        </div>
      ) : templates.length === 0 ? (
        <EmptyState
          icon={LayoutTemplate}
          title="No templates yet"
          body="A template is a saved day you can reuse. Start with one of ours, or build your own routine from scratch."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => setSeedOpen(true)}
                className="dg-focus inline-flex items-center gap-2 rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
              >
                <Copy className="h-3.5 w-3.5" /> Use the starter templates
              </button>
              <button
                onClick={openNew}
                className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" /> Create your own
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {templates.map((t) => (
            <div key={t.id} className="dg-card flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-foreground">{t.name}</h2>
                  {t.description && <p className="mt-0.5 text-xs text-taupe">{t.description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    onClick={() => openEdit(t)}
                    className="dg-focus rounded-md p-1.5 text-taupe transition-colors hover:bg-warmgrey hover:text-foreground"
                    aria-label={`Edit ${t.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteId(t.id)}
                    className="dg-focus rounded-md p-1.5 text-taupe transition-colors hover:bg-warmgrey hover:text-destructive"
                    aria-label={`Delete ${t.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex-1 space-y-1">
                {t.blocks.length === 0 ? (
                  <p className="text-xs text-taupe">This template has no activities yet.</p>
                ) : (
                  t.blocks.slice(0, 5).map((b) => (
                    <div key={b.id} className="flex items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          (CATEGORY_STYLES[b.category] ?? CATEGORY_STYLES.Other).dot,
                        )}
                      />
                      <span className="w-24 shrink-0 text-taupe">{formatMinutes(b.startMinutes, "24")}</span>
                      <span className="truncate text-foreground/80">{b.title}</span>
                    </div>
                  ))
                )}
                {t.blocks.length > 5 && (
                  <p className="text-[0.65rem] text-taupe">+{t.blocks.length - 5} more</p>
                )}
              </div>

              <button
                onClick={() => openApply(t)}
                className="dg-focus mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-hairline px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-warmgrey"
              >
                <CalendarDays className="h-3.5 w-3.5" /> Apply to dates
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Editor */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? "Edit template" : "New template"}
        description="Activities in a template have a title, a time range and a category."
        size="lg"
        footer={
          <>
            <button
              onClick={() => setEditorOpen(false)}
              className="dg-focus rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
            >
              Cancel
            </button>
            <button
              onClick={saveTemplate}
              disabled={create.isPending || update.isPending}
              className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {(create.isPending || update.isPending) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingId ? "Save changes" : "Create template"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-name" className="mb-1.5 block text-sm font-medium text-foreground">
                Template name
              </label>
              <input
                id="tpl-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Workday"
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground placeholder:text-taupe/60 focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="tpl-desc" className="mb-1.5 block text-sm font-medium text-foreground">
                Description <span className="font-normal text-taupe">(optional)</span>
              </label>
              <input
                id="tpl-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this day is for"
                className="dg-focus h-10 w-full rounded-lg border border-hairline bg-background px-3 text-sm text-foreground placeholder:text-taupe/60 focus:border-gold/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">Activities</span>
              <button
                onClick={() => setBlocks((b) => [...b, emptyBlock()])}
                className="dg-focus inline-flex items-center gap-1 rounded-md border border-hairline px-2.5 py-1 text-xs font-medium text-foreground hover:bg-warmgrey"
              >
                <Plus className="h-3 w-3" /> Add row
              </button>
            </div>
            <div className="space-y-2">
              {blocks.map((b, i) => (
                <div key={i} className="rounded-lg border border-hairline bg-background/50 p-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      value={b.title}
                      onChange={(e) =>
                        setBlocks((prev) => prev.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                      }
                      placeholder="Activity name"
                      className="dg-focus h-9 min-w-0 flex-1 rounded-md border border-hairline bg-card px-2.5 text-sm text-foreground placeholder:text-taupe/60"
                    />
                    <button
                      onClick={() => setBlocks((prev) => prev.filter((_, j) => j !== i))}
                      className="dg-focus shrink-0 rounded-md p-1.5 text-taupe hover:bg-warmgrey hover:text-destructive"
                      aria-label="Remove row"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      value={minutesToTimeInput(b.startMinutes)}
                      onChange={(e) => {
                        const v = parseTime(e.target.value);
                        if (v !== null)
                          setBlocks((prev) => prev.map((x, j) => (j === i ? { ...x, startMinutes: v } : x)));
                      }}
                      className="dg-focus h-8 w-28 rounded-md border border-hairline bg-card px-2 text-xs text-foreground"
                      aria-label="Start time"
                    />
                    <span className="text-xs text-taupe">to</span>
                    <input
                      type="time"
                      value={minutesToTimeInput(b.endMinutes)}
                      onChange={(e) => {
                        const v = parseTime(e.target.value);
                        if (v !== null)
                          setBlocks((prev) => prev.map((x, j) => (j === i ? { ...x, endMinutes: v } : x)));
                      }}
                      className="dg-focus h-8 w-28 rounded-md border border-hairline bg-card px-2 text-xs text-foreground"
                      aria-label="End time"
                    />
                    <select
                      value={b.category}
                      onChange={(e) =>
                        setBlocks((prev) => prev.map((x, j) => (j === i ? { ...x, category: e.target.value as Category } : x)))
                      }
                      className="dg-focus h-8 rounded-md border border-hairline bg-card px-2 text-xs text-foreground"
                      aria-label="Category"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {b.endMinutes > b.startMinutes && (
                      <span className="text-[0.65rem] text-taupe">
                        {durationLabel(b.endMinutes - b.startMinutes)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </Modal>

      {/* Apply to dates */}
      <Modal
        open={Boolean(applyId)}
        onClose={() => setApplyId(null)}
        title="Apply template to dates"
        description="Choose the dates you want to fill. Existing activities are kept unless you choose to replace."
        size="lg"
        footer={
          <>
            <button
              onClick={() => setApplyId(null)}
              className="dg-focus rounded-lg border border-hairline px-4 py-2 text-sm font-medium text-foreground hover:bg-warmgrey"
            >
              Cancel
            </button>
            <button
              onClick={() => (applyMode === "replace" ? setConfirmReplace(true) : runApply())}
              disabled={pickedDates.length === 0 || apply.isPending}
              className="dg-focus inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {apply.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Apply to {pickedDates.length} {pickedDates.length === 1 ? "date" : "dates"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            {[
              { v: "merge", label: "Keep existing activities", hint: "Template activities that clash with something already on the day are skipped." },
              { v: "replace", label: "Replace the day", hint: "Everything already saved on those dates is deleted first." },
            ].map((o) => (
              <label
                key={o.v}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors",
                  applyMode === o.v ? "border-gold/50 bg-gold-wash" : "border-hairline hover:bg-warmgrey/40",
                )}
              >
                <input
                  type="radio"
                  name="apply-mode"
                  checked={applyMode === o.v}
                  onChange={() => setApplyMode(o.v as "merge" | "replace")}
                  className="mt-0.5 h-3.5 w-3.5 accent-[var(--gold)]"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">{o.label}</span>
                  <span className="mt-0.5 block text-xs text-taupe">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">Dates this month</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setApplyDates((d) => d.map((x) => ({ ...x, pick: true })))}
                  className="text-xs text-taupe underline underline-offset-2 hover:text-foreground"
                >
                  Select all
                </button>
                <button
                  onClick={() => setApplyDates((d) => d.map((x) => ({ ...x, pick: false })))}
                  className="text-xs text-taupe underline underline-offset-2 hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {applyDates.map((d) => (
                <button
                  key={d.date}
                  onClick={() =>
                    setApplyDates((prev) =>
                      prev.map((x) => (x.date === d.date ? { ...x, pick: !x.pick } : x)),
                    )
                  }
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-md text-xs transition-colors",
                    d.pick
                      ? "bg-charcoal text-ivory dark:bg-foreground dark:text-background"
                      : "border border-hairline text-foreground/70 hover:bg-warmgrey",
                  )}
                  aria-pressed={d.pick}
                >
                  {d.pick && <Check className="mr-0.5 h-2.5 w-2.5" />}
                  {Number(d.date.slice(-2))}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        onConfirm={() => {
          setConfirmReplace(false);
          runApply();
        }}
        title="Replace these days?"
        body={`Every activity already saved on the ${pickedDates.length} selected ${pickedDates.length === 1 ? "date" : "dates"} will be deleted and replaced with this template. This cannot be undone.`}
        confirmLabel="Replace and apply"
        destructive
        busy={apply.isPending}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={onDelete}
        title="Delete this template?"
        body="The template and its activities will be removed. Schedules you have already applied from it are not affected."
        confirmLabel="Delete template"
        destructive
        busy={remove.isPending}
      />

      <ConfirmDialog
        open={seedOpen}
        onClose={() => setSeedOpen(false)}
        onConfirm={seedStarters}
        title="Add the starter templates?"
        body="Workday, Weekend, Study Day and Personal Day will be added to your account. You can edit or delete them afterwards."
        confirmLabel="Add templates"
        busy={create.isPending}
      />
    </div>
  );
}
