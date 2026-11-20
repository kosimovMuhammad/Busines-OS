"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useCreateWorkflowMutation,
  useRemoveWorkflowMutation,
  useUpdateWorkflowMutation,
} from "@/lib/api/workflows.api";
import type { PipelineStage, StageRobot, User } from "@/types/api";
import { KIND_ICONS } from "./robot-visuals";
import {
  KIND_ACTION,
  PRIORITIES,
  defaultForm,
  kindOf,
  kindsFor,
  parseConfig,
  robotConfig,
  robotRequest,
  validate,
  type RobotForm,
  type RobotKind,
} from "./robot-model";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {children}
      {hint && <span className="block text-xs text-text-tertiary">{hint}</span>}
    </label>
  );
}

/** Add or edit one robot of a stage. A new robot first picks its kind; an existing one keeps it. */
export function RobotFormDialog({
  open,
  onOpenChange,
  stage,
  robot,
  users,
  canDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stage: PipelineStage | null;
  robot: StageRobot | null;
  users: User[];
  canDelete: boolean;
}) {
  const t = useTranslations("pages.deals.robots");
  const texts = { taskTitle: t("defaults.taskTitle"), repeatTaskTitle: t("defaults.repeatTaskTitle") };

  const initial = (): { kind: RobotKind | null; form: RobotForm } => {
    const kind = robot ? kindOf(robot.actions[0]?.type) : null;
    if (robot && kind) return { kind, form: { ...defaultForm(kind, texts), ...parseConfig(robot.actions[0]?.configJson) } };
    return { kind: null, form: {} };
  };
  const [state, setState] = useState(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setState(initial());
      setConfirmDelete(false);
    }
  }

  const [create, { isLoading: creating }] = useCreateWorkflowMutation();
  const [update, { isLoading: updating }] = useUpdateWorkflowMutation();
  const [remove, { isLoading: removing }] = useRemoveWorkflowMutation();
  const busy = creating || updating || removing;

  const { kind, form } = state;
  const set = (key: string, value: string) => setState((s) => ({ ...s, form: { ...s.form, [key]: value } }));
  const pick = (k: RobotKind) => setState({ kind: k, form: defaultForm(k, texts) });
  const problem = kind ? validate(kind, form) : null;

  if (!stage) return null;
  const name = kind ? `${stage.name} → ${t(`kinds.${kind}`)}` : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kind || problem) return;
    try {
      if (robot) {
        await update({
          id: robot.id,
          body: { name, actions: [{ type: KIND_ACTION[kind], configJson: JSON.stringify(robotConfig(kind, form)), orderIndex: 0 }] },
        }).unwrap();
        toast.success(t("saved"));
      } else {
        await create(robotRequest(stage.id, kind, form, name)).unwrap();
        toast.success(t("created"));
      }
      onOpenChange(false);
    } catch {
      // errorToastMiddleware shows the reason (e.g. the plan's automation limit)
    }
  };

  const doDelete = async () => {
    if (!robot) return;
    try {
      await remove(robot.id).unwrap();
      toast.success(t("deleted"));
      onOpenChange(false);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  const userSelect = (key: string, label: string, withOwner: boolean) => (
    <Field label={label}>
      <select aria-label={label} value={form[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={inputClass}>
        {withOwner ? <option value="recordOwner">{t("fields.dealOwner")}</option> : <option value="">{t("fields.pickUser")}</option>}
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
    </Field>
  );
  const text = (key: string, label: string, opts: { area?: boolean; placeholder?: string; hint?: string } = {}) => (
    <Field label={label} hint={opts.hint}>
      {opts.area ? (
        <textarea aria-label={label} rows={3} value={form[key] ?? ""} placeholder={opts.placeholder} onChange={(e) => set(key, e.target.value)} className={inputClass} />
      ) : (
        <input aria-label={label} value={form[key] ?? ""} placeholder={opts.placeholder} onChange={(e) => set(key, e.target.value)} className={inputClass} />
      )}
    </Field>
  );
  const days = (key: string, label: string, hint?: string) => (
    <div className="grid grid-cols-2 gap-3">
      <Field label={label} hint={hint}>
        <input aria-label={label} inputMode="numeric" value={form[key] ?? ""} onChange={(e) => set(key, e.target.value.replace(/\D/g, ""))} className={inputClass} />
      </Field>
      <Field label={t("fields.time")}>
        <input aria-label={t("fields.time")} type="time" value={form.dueTime ?? "10:00"} onChange={(e) => set("dueTime", e.target.value)} className={inputClass} />
      </Field>
    </div>
  );
  const templateHint = t("fields.templateHint", { title: "{{deal.title}}", value: "{{deal.value}}" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{robot ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>{t("whenEnters", { stage: stage.name })}</DialogDescription>
        </DialogHeader>

        {!kind ? (
          <div className="grid grid-cols-2 gap-2">
            {kindsFor(stage).map((k) => {
              const Icon = KIND_ICONS[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => pick(k)}
                  className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-3 text-left transition-colors hover:border-accent-primary/50 hover:bg-surface-elevated"
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-accent-text" />
                  <span>
                    <span className="block text-sm font-medium text-text-primary">{t(`kinds.${k}`)}</span>
                    <span className="block text-xs text-text-tertiary">{t(`kindHints.${k}`)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <form id="robot-form" onSubmit={submit} className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-elevated px-3 py-2 text-sm text-text-primary">
              <span className="font-medium">{t(`kinds.${kind}`)}</span>
              {!robot && (
                <button type="button" onClick={() => setState({ kind: null, form: {} })} className="text-xs text-accent-text hover:underline">
                  {t("changeKind")}
                </button>
              )}
            </div>

            {kind === "task" && (
              <>
                {text("title", t("fields.taskTitle"), { hint: templateHint })}
                {days("dueInDays", t("fields.dueInDays"), t("fields.dueInDaysHint"))}
                <div className="grid grid-cols-2 gap-3">
                  {userSelect("assignTo", t("fields.assignee"), true)}
                  <Field label={t("fields.priority")}>
                    <select aria-label={t("fields.priority")} value={form.priority ?? "Medium"} onChange={(e) => set("priority", e.target.value)} className={inputClass}>
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {t(`priorities.${p}`)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </>
            )}
            {kind === "notify" && (
              <>
                {userSelect("userId", t("fields.recipient"), true)}
                {text("title", t("fields.notifyTitle"), { hint: templateHint })}
                {text("body", t("fields.text"), { area: true })}
              </>
            )}
            {kind === "whatsapp" && (
              <>
                <p className="text-xs text-text-tertiary">{t("fields.toClientHint")}</p>
                {text("message", t("fields.message"), { area: true, placeholder: t("fields.messagePlaceholder"), hint: templateHint })}
              </>
            )}
            {kind === "email" && (
              <>
                <p className="text-xs text-text-tertiary">{t("fields.toClientHint")}</p>
                {text("subject", t("fields.subject"), { hint: templateHint })}
                {text("body", t("fields.text"), { area: true })}
              </>
            )}
            {kind === "owner" && userSelect("userId", t("fields.newOwner"), false)}
            {kind === "repeat" && (
              <>
                <p className="text-xs text-text-tertiary">{t("fields.repeatHint")}</p>
                {text("title", t("fields.dealTitle"), { hint: templateHint })}
                {days("followUpInDays", t("fields.followUpInDays"))}
                {text("taskTitle", t("fields.taskTitle"))}
                <label className="flex items-center gap-2 text-sm text-text-primary">
                  <input type="checkbox" checked={form.copyProducts !== "false"} onChange={(e) => set("copyProducts", e.target.checked ? "true" : "false")} className="size-4 accent-[var(--accent-primary)]" />
                  {t("fields.copyProducts")}
                </label>
              </>
            )}
            {problem && <p className="text-xs text-danger">{t(`errors.${problem}`)}</p>}
          </form>
        )}

        <DialogFooter className={cn("gap-2", robot && canDelete && "sm:justify-between")}>
          {robot && canDelete && (
            <Button type="button" variant={confirmDelete ? "destructive" : "ghost"} onClick={confirmDelete ? doDelete : () => setConfirmDelete(true)} disabled={busy}>
              <Trash2 className="size-3.5" />
              {confirmDelete ? t("confirmDelete") : t("delete")}
            </Button>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            {kind && (
              <Button type="submit" form="robot-form" disabled={busy || !!problem}>
                {(creating || updating) && <Loader2 className="size-3.5 animate-spin" />}
                {robot ? t("save") : t("add")}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
