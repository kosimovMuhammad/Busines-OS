"use client";

import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Archive, Check, Clock, Link2, MoreHorizontal, Pause, Play, Trash2, Pencil, Undo2 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRole } from "@/lib/hooks/useRole";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { useGetUsersQuery } from "@/lib/api/users.api";
import {
  useArchiveTaskMutation,
  useGetTaskTimeEntriesQuery,
  useGetTaskTimelineQuery,
  useRemoveTimeEntryMutation,
  useRestoreTaskMutation,
  useStartTimerMutation,
  useStopTimerMutation,
  useUpdateTaskMutation,
  useUpdateTaskStatusMutation,
} from "@/lib/api/tasks.api";
import { describeEvent, isTaskEvent, type ActivityLine } from "@/lib/tasks/activity";
import { assigneeLabel, PRIORITIES, shortId, STATUSES } from "@/lib/tasks/utils";
import { DuePicker, OptionMenu } from "./task-menus";
import { Person, PriorityLabel, StatusIcon, TONE_CLASS, useDueLabel } from "./task-ui";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";

const TIME_ENTRY_DELETE_ROLES = ["Owner", "Admin", "Manager"] as const;
const NONE = "__none__";

function useDuration() {
  const t = useTranslations("pages.tasks.detail");
  return (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return m ? `${h} ${t("hoursShort")} ${m} ${t("minutesShort")}` : `${h} ${t("hoursShort")}`;
    return `${m} ${t("minutesShort")}`;
  };
}

const valueBtn =
  "-mx-2 inline-flex min-h-7 items-center gap-2 rounded-md px-2 py-0.5 text-left text-[13px] text-text-primary transition-colors hover:bg-surface-elevated disabled:cursor-default disabled:hover:bg-transparent";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
      <span className="text-[13px] text-text-tertiary">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function TaskDetailSheet({
  task,
  isActiveTimer,
  hasOtherActiveTimer,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  task: Task | null;
  isActiveTimer: boolean;
  hasOtherActiveTimer: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("pages.tasks.detail");
  const tStatus = useTranslations("enums.taskStatus");
  const tc = useTranslations("pages.tasks.create");
  const locale = useLocale();
  const dueLabel = useDueLabel();
  const { hasRole } = useRole();
  const canDeleteEntries = hasRole([...TIME_ENTRY_DELETE_ROLES]);
  const canMutate = useCanMutate("tasks", "update");
  const canDelete = useCanMutate("tasks", "delete");

  const { data: users } = useGetUsersQuery();
  const { data: entries, isLoading: entriesLoading } = useGetTaskTimeEntriesQuery(task?.id ?? "", {
    skip: !task,
  });
  const { data: timeline } = useGetTaskTimelineQuery(task?.id ?? "", { skip: !task });
  const [removeEntry] = useRemoveTimeEntryMutation();
  const [startTimer, { isLoading: isStarting }] = useStartTimerMutation();
  const [stopTimer, { isLoading: isStopping }] = useStopTimerMutation();
  const [updateTask] = useUpdateTaskMutation();
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [archiveTask] = useArchiveTaskMutation();
  const [restoreTask] = useRestoreTaskMutation();

  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const dayFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const timeFmt = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
  const tActivity = useTranslations("pages.tasks.detail.log");
  const tPriority = useTranslations("enums.taskPriority");
  const describe = (line: ActivityLine): string => {
    switch (line.kind) {
      case "created":
        return tActivity("created", { title: line.title });
      case "status":
        return line.from
          ? tActivity("status", { from: tStatus(line.from as TaskStatus), to: tStatus(line.to as TaskStatus) })
          : tActivity("statusTo", { to: tStatus(line.to as TaskStatus) });
      case "priority":
        return line.from
          ? tActivity("priority", { from: tPriority(line.from as TaskPriority), to: tPriority(line.to as TaskPriority) })
          : tActivity("priorityTo", { to: tPriority(line.to as TaskPriority) });
      case "title":
        return tActivity("title");
      case "description":
        return tActivity("description");
      case "due":
        return line.to
          ? tActivity("due", { value: dateTime.format(new Date(line.to)) })
          : tActivity("dueCleared");
      case "assignee": {
        const name = users?.find((u) => u.id === line.userId)?.name;
        return name ? tActivity("assignee", { name }) : tActivity("unassigned");
      }
      case "deal":
        return tActivity("deal");
      case "contact":
        return tActivity("contact");
      case "archived":
        return line.archived ? tActivity("archived") : tActivity("restored");
      case "text":
        return line.text;
    }
  };
  const events = (timeline ?? [])
    .filter((e) => !!task && isTaskEvent(e, task.id))
    .map((e) => ({ e, lines: describeEvent(e) }))
    .filter((x) => x.lines.length > 0);
  const totalSec = (entries ?? []).reduce((sum, e) => sum + (e.durationSec ?? 0), 0);

  const patch = (body: Parameters<typeof updateTask>[0]["body"]) =>
    task && updateTask({ id: task.id, body });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("linkCopied"));
    } catch {
      // clipboard unavailable - nothing to do
    }
  };

  const archived = !!task && (task.isArchived || task.status === "Archived");
  const done = task?.status === "Completed";
  const due = task ? dueLabel(task) : null;
  const assignee = task ? assigneeLabel(task) : null;

  return (
    <Sheet open={!!task} onOpenChange={onOpenChange}>
      <SheetContent
        showCloseButton={false}
        className="w-full gap-0 sm:max-w-[34rem] data-[side=right]:sm:max-w-[34rem]"
      >
        {task && (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-3">
              <p className="text-[13px] text-text-tertiary">
                {t("breadcrumb")} / <span className="text-text-primary">ЗД-{shortId(task.id)}</span>
              </p>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="icon-sm" onClick={copyLink} aria-label={t("copyLink")}>
                  <Link2 className="size-4" />
                </Button>
                {(canMutate || canDelete) && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className="inline-flex size-7 items-center justify-center rounded-md hover:bg-surface-elevated"
                    aria-label="Menu"
                  >
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-44">
                    {canMutate && (
                      <DropdownMenuItem onClick={onEdit}>
                        <Pencil /> {tc("save")}
                      </DropdownMenuItem>
                    )}
                    {canMutate &&
                      (archived ? (
                        <DropdownMenuItem onClick={() => restoreTask(task.id)}>
                          <Undo2 /> {t("restore")}
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => {
                            archiveTask(task.id);
                            onOpenChange(false);
                          }}
                        >
                          <Archive /> {t("archive")}
                        </DropdownMenuItem>
                      ))}
                    {canDelete && (
                      <DropdownMenuItem variant="destructive" onClick={onDelete}>
                        <Trash2 />
                        <DeleteLabel />
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              <SheetTitle className="text-xl leading-snug font-semibold text-text-primary">
                {task.title}
              </SheetTitle>

              <div className="space-y-1.5">
                <Row label={t("status")}>
                  <OptionMenu
                    disabled={!canMutate}
                    className={valueBtn}
                    trigger={
                      <>
                        <StatusIcon status={task.status} className="size-3.5" />
                        {tStatus(task.status)}
                      </>
                    }
                    options={STATUSES.map((s) => ({
                      value: s,
                      label: (
                        <span className="flex items-center gap-2">
                          <StatusIcon status={s} className="size-3.5" />
                          {tStatus(s)}
                        </span>
                      ),
                    }))}
                    onSelect={(v) => updateStatus({ id: task.id, status: v as TaskStatus })}
                  />
                </Row>
                <Row label={t("priority")}>
                  <OptionMenu
                    disabled={!canMutate}
                    className={valueBtn}
                    trigger={<PriorityLabel priority={task.priority} />}
                    options={PRIORITIES.map((p) => ({ value: p, label: <PriorityLabel priority={p} /> }))}
                    onSelect={(v) => patch({ priority: v as TaskPriority })}
                  />
                </Row>
                <Row label={t("assignee")}>
                  <OptionMenu
                    disabled={!canMutate}
                    className={valueBtn}
                    trigger={assignee ? <Person name={assignee} size="md" /> : <span className="text-text-tertiary">—</span>}
                    options={[
                      { value: NONE, label: tc("none") },
                      ...(users ?? []).map((u) => ({ value: u.id, label: u.name })),
                    ]}
                    onSelect={(v) => patch({ assignedTo: v === NONE ? undefined : v })}
                  />
                </Row>
                <Row label={t("due")}>
                  <DuePicker
                    disabled={!canMutate}
                    className={valueBtn}
                    value={task.dueDate ? new Date(task.dueDate) : null}
                    onChange={(d) => patch({ dueDate: d ? d.toISOString() : undefined })}
                    trigger={
                      <span className={cn(due && TONE_CLASS[due.tone])}>
                        {task.dueDate ? `${dayFmt.format(new Date(task.dueDate))}, ${timeFmt.format(new Date(task.dueDate))}` : t("noDue")}
                      </span>
                    }
                  />
                </Row>
                {task.contactName && (
                  <Row label={t("contact")}>
                    <span className="text-[13px] text-text-primary">{task.contactName}</span>
                  </Row>
                )}
                {task.dealTitle && (
                  <Row label={t("deal")}>
                    <span className="text-[13px] text-text-primary">{task.dealTitle}</span>
                  </Row>
                )}
                <Row label={t("created")}>
                  <span className="text-[13px] text-text-secondary">{dateTime.format(new Date(task.createdAt))}</span>
                </Row>
              </div>

              <section className="space-y-2">
                <h4 className="text-base font-semibold text-text-primary">{t("description")}</h4>
                {task.description ? (
                  <p className="text-sm whitespace-pre-wrap text-text-secondary">{task.description}</p>
                ) : (
                  <p className="text-sm text-text-tertiary">{t("noDescription")}</p>
                )}
              </section>

              <TimeCard
                task={task}
                entries={entries}
                loading={entriesLoading}
                totalSec={totalSec}
                isActiveTimer={isActiveTimer}
                disabled={!canMutate || isStarting || isStopping || (hasOtherActiveTimer && !isActiveTimer)}
                canDeleteEntries={canDeleteEntries}
                onToggle={() => (isActiveTimer ? stopTimer(task.id) : startTimer(task.id))}
                onRemove={(entryId) => removeEntry({ taskId: task.id, entryId })}
                dateTime={dateTime}
              />

              <section className="space-y-3">
                <h4 className="text-base font-semibold text-text-primary">{t("activity")}</h4>
                {!timeline ? (
                  <Skeleton className="h-12 w-full" />
                ) : events.length === 0 ? (
                  <p className="text-sm text-text-tertiary">{t("noActivity")}</p>
                ) : (
                  <ul className="space-y-3">
                    {events.map(({ e, lines }, i) => (
                      <li key={`${e.timestamp}-${i}`} className="text-sm">
                        {lines.map((line, j) => (
                          <p key={j} className="text-text-primary">
                            {e.userName && <span className="font-medium">{e.userName} </span>}
                            {describe(line)}
                          </p>
                        ))}
                        <p className="text-xs text-text-tertiary">{dateTime.format(new Date(e.timestamp))}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="flex items-center gap-2 border-t border-border-subtle px-5 py-3">
              <Button
                type="button"
                disabled={!canMutate}
                onClick={() => updateStatus({ id: task.id, status: done ? "Todo" : "Completed" })}
              >
                {done ? <Undo2 className="size-4" /> : <Check className="size-4" />}
                {done ? t("markTodo") : t("markDone")}
              </Button>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t("close")}
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function DeleteLabel() {
  const t = useTranslations("pages.tasks");
  return <>{t("delete")}</>;
}

function TimeCard({
  entries,
  loading,
  totalSec,
  isActiveTimer,
  disabled,
  canDeleteEntries,
  onToggle,
  onRemove,
  dateTime,
}: {
  task: Task;
  entries: import("@/types/api").TimeEntry[] | undefined;
  loading: boolean;
  totalSec: number;
  isActiveTimer: boolean;
  disabled: boolean;
  canDeleteEntries: boolean;
  onToggle: () => void;
  onRemove: (entryId: string) => void;
  dateTime: Intl.DateTimeFormat;
}) {
  const t = useTranslations("pages.tasks.detail");
  const formatDuration = useDuration();
  return (
    <section className="space-y-3 rounded-xl border border-border-subtle bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-text-primary">{t("timeEntries")}</h4>
          <p className="text-xs text-text-tertiary">
            {t("total")} {formatDuration(totalSec)}
          </p>
        </div>
        <Button type="button" size="sm" variant={isActiveTimer ? "destructive" : "outline"} disabled={disabled} onClick={onToggle}>
          {isActiveTimer ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {isActiveTimer ? t("stopTimer") : t("startTimer")}
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-12 w-full" />
      ) : !entries || entries.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-text-tertiary">
          <Clock className="size-4" /> {t("noEntries")}
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
              <span className="min-w-0 truncate text-text-primary">{e.userName}</span>
              <span className="shrink-0 text-text-tertiary">{dateTime.format(new Date(e.startedAt))}</span>
              <span className="w-20 shrink-0 text-right font-medium text-text-primary">
                {e.durationSec != null ? formatDuration(e.durationSec) : "—"}
              </span>
              {canDeleteEntries && (
                <button
                  type="button"
                  onClick={() => onRemove(e.id)}
                  className="flex size-6 shrink-0 items-center justify-center rounded-md text-text-tertiary hover:bg-danger/10 hover:text-danger"
                  aria-label={t("deleteEntry")}
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
