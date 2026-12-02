"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Briefcase, ChevronDown, ChevronRight, Contact, Play } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useStartTimerMutation,
  useStopTimerMutation,
  useUpdateTaskStatusMutation,
} from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import {
  assigneeLabel,
  isOverdue,
} from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { Person, PriorityLabel, StatusIcon, TONE_CLASS, useDueLabel } from "./task-ui";
import type { Task, ActiveTimeEntry } from "@/types/api";

// "status" is the fixed list grouping; "none" is only used by the Today view sections.
export type GroupBy = "status" | "none";

export type Group = { id: string; label: string; tasks: Task[]; tone?: "danger"; icon?: React.ReactNode; collapsed?: boolean };

export type TaskColumns = {
  linked: boolean;
  assignee: boolean;
  priority: boolean;
  due: boolean;
  time: boolean;
};

export const DEFAULT_COLUMNS: TaskColumns = { linked: true, assignee: true, priority: true, due: true, time: true };

const COL_WIDTH: Record<keyof TaskColumns, string> = {
  linked: "minmax(0,14rem)",
  assignee: "minmax(0,9.5rem)",
  priority: "6.5rem",
  due: "10rem",
  time: "6rem",
};

export function gridTemplate(cols: TaskColumns) {
  const rest = (Object.keys(COL_WIDTH) as (keyof TaskColumns)[]).filter((k) => cols[k]).map((k) => COL_WIDTH[k]);
  return ["1.5rem", "minmax(0,1fr)", ...rest].join(" ");
}

// Mobile shows task + due only; from lg the user-selected column template (--cols) applies.
export const ROW_GRID =
  "grid grid-cols-[1.5rem_minmax(0,1fr)_7rem] items-center gap-x-3 lg:[grid-template-columns:var(--cols)]";

function formatElapsed(startedAt: string, now: number) {
  const s = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export function useGroups(tasks: Task[], groupBy: GroupBy): Group[] {
  const tStatus = useTranslations("enums.taskStatus");
  const t = useTranslations("pages.tasks");

  return useMemo(() => {
    if (groupBy === "none") return [{ id: "all", label: "", tasks }];

    const overdue = tasks.filter(isOverdue);
    const rest = tasks.filter((x) => !isOverdue(x));
    const groups: Group[] = [
      { id: "overdue", label: t("filters.dueOverdue"), tasks: overdue, tone: "danger", icon: <StatusIcon status="Todo" className="text-danger" /> },
      { id: "InProgress", label: tStatus("InProgress"), tasks: rest.filter((x) => x.status === "InProgress"), icon: <StatusIcon status="InProgress" /> },
      { id: "Todo", label: tStatus("Todo"), tasks: rest.filter((x) => x.status === "Todo"), icon: <StatusIcon status="Todo" /> },
      { id: "Completed", label: tStatus("Completed"), tasks: rest.filter((x) => x.status === "Completed"), icon: <StatusIcon status="Completed" />, collapsed: true },
      { id: "Archived", label: tStatus("Archived"), tasks: rest.filter((x) => x.status === "Archived" || x.isArchived), icon: <StatusIcon status="Archived" />, collapsed: true },
    ];
    return groups.filter((g) => g.tasks.length > 0);
  }, [tasks, groupBy, tStatus, t]);
}

export function TasksTable({
  tasks,
  groupBy = "status",
  selected,
  onToggleSelect,
  onToggleGroup,
  activeEntry,
  openId,
  onOpen,
  hideHeader,
}: {
  tasks: Task[];
  groupBy?: GroupBy;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleGroup: (ids: string[], checked: boolean) => void;
  activeEntry: ActiveTimeEntry | null | undefined;
  openId: string | null;
  onOpen: (task: Task) => void;
  hideHeader?: boolean;
}) {
  const t = useTranslations("pages.tasks.columns");
  const columns = DEFAULT_COLUMNS;
  const groups = useGroups(tasks, groupBy);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!activeEntry) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [activeEntry]);

  const allIds = tasks.map((x) => x.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const gridStyle = { "--cols": gridTemplate(columns) } as React.CSSProperties;

  return (
    <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface" style={gridStyle}>
      <div
        className={cn(
          ROW_GRID,
          "border-b border-border-subtle bg-surface-elevated/20 px-3 py-1.5 text-[11px] text-text-tertiary",
          hideHeader && "hidden"
        )}
      >
        <Checkbox checked={allSelected} onCheckedChange={(c) => onToggleGroup(allIds, c === true)} aria-label="select all" />
        <span>{t("task")}</span>
        {columns.linked && <span className="hidden lg:block">{t("linked")}</span>}
        {columns.assignee && <span className="hidden lg:block">{t("assignee")}</span>}
        {columns.priority && <span className="hidden lg:block">{t("priority")}</span>}
        {columns.due && <span>{t("due")}</span>}
        {columns.time && <span className="hidden lg:block">{t("time")}</span>}
      </div>

      {groups.map((group) => {
        const isCollapsed = collapsed[group.id] ?? group.collapsed ?? false;
        return (
          <div key={group.id}>
            {groupBy !== "none" && (
              <button
                type="button"
                onClick={() => setCollapsed((c) => ({ ...c, [group.id]: !isCollapsed }))}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]"
              >
                {isCollapsed ? <ChevronRight className="size-3.5 text-text-tertiary" /> : <ChevronDown className="size-3.5 text-text-tertiary" />}
                {group.icon}
                <span className={cn("font-semibold", group.tone === "danger" ? "text-danger" : "text-text-primary")}>
                  {group.label}
                </span>
                <span className="text-text-tertiary">{group.tasks.length}</span>
              </button>
            )}
            {!isCollapsed &&
              group.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  selected={selected.has(task.id)}
                  open={openId === task.id}
                  onSelect={() => onToggleSelect(task.id)}
                  onOpen={() => onOpen(task)}
                  activeEntry={activeEntry}
                  now={now}
                  columns={columns}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}

function TaskRow({
  task,
  selected,
  open,
  onSelect,
  onOpen,
  activeEntry,
  now,
  columns,
}: {
  task: Task;
  selected: boolean;
  open: boolean;
  onSelect: () => void;
  onOpen: () => void;
  activeEntry: ActiveTimeEntry | null | undefined;
  now: number;
  columns: TaskColumns;
}) {
  const tStatus = useTranslations("enums.taskStatus");
  const tDetail = useTranslations("pages.tasks.detail");
  const dueLabel = useDueLabel();
  const canMutate = useCanMutate("tasks", "update");
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [startTimer] = useStartTimerMutation();
  const [stopTimer] = useStopTimerMutation();

  const isActive = activeEntry?.taskId === task.id;
  const due = dueLabel(task);
  const assignee = assigneeLabel(task);
  const done = task.status === "Completed";
  const linked = task.dealTitle
    ? { icon: <Briefcase className="size-3.5" />, text: task.dealTitle }
    : task.contactName
      ? { icon: <Contact className="size-3.5" />, text: task.contactName }
      : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onOpen();
      }}
      className={cn(
        ROW_GRID,
        "group cursor-pointer px-3 transition-colors hover:bg-surface-elevated",
        "h-9",
        selected && "bg-selected hover:bg-selected",
        open && !selected && "bg-surface-elevated/60"
      )}
    >
      <span onClick={(e) => e.stopPropagation()} className="flex items-center">
        <Checkbox checked={selected} onCheckedChange={onSelect} aria-label={task.title} />
      </span>

      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          disabled={!canMutate}
          onClick={(e) => {
            e.stopPropagation();
            updateStatus({ id: task.id, status: done ? "Todo" : "Completed" });
          }}
          aria-label={tStatus(task.status)}
          className="shrink-0 disabled:opacity-60"
        >
          <StatusIcon status={task.status} className="size-3.5" />
        </button>
        <div className="min-w-0 leading-tight">
          <p className={cn("truncate text-[13px] font-medium text-text-primary", done && "text-text-tertiary line-through")}>
            {task.title}
          </p>
          {task.description && <p className="truncate text-[11px] text-text-tertiary">{task.description}</p>}
        </div>
      </div>

      {columns.linked && (
        <div className="hidden min-w-0 items-center gap-1.5 text-[13px] text-text-secondary lg:flex">
          {linked ? (
            <>
              <span className="shrink-0 text-text-tertiary">{linked.icon}</span>
              <span className="truncate">{linked.text}</span>
            </>
          ) : (
            <span className="text-text-tertiary">—</span>
          )}
        </div>
      )}

      {columns.assignee && (
        <div className="hidden min-w-0 lg:block">
          {assignee ? <Person name={assignee} short /> : <span className="text-[13px] text-text-tertiary">—</span>}
        </div>
      )}

      {columns.priority && (
        <div className="hidden lg:block">
          <PriorityLabel priority={task.priority} />
        </div>
      )}

      {columns.due && <span className={cn("truncate text-[13px]", TONE_CLASS[due.tone])}>{due.label}</span>}

      {columns.time && (
        <div className="hidden lg:flex" onClick={(e) => e.stopPropagation()}>
          {isActive && activeEntry ? (
            <button
              type="button"
              onClick={() => stopTimer(task.id)}
              disabled={!canMutate}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-accent-primary tabular-nums"
              aria-label={tDetail("stopTimer")}
            >
              <span className="size-1.5 rounded-full bg-accent-primary" />
              {formatElapsed(activeEntry.startedAt, now)}
            </button>
          ) : !done && !activeEntry ? (
            <button
              type="button"
              onClick={() => startTimer(task.id)}
              disabled={!canMutate}
              className="group/play flex items-center text-[13px] text-text-tertiary hover:text-text-primary"
              aria-label={tDetail("startTimer")}
            >
              <span className="group-hover/play:hidden">—</span>
              <Play className="hidden size-3.5 group-hover/play:block" />
            </button>
          ) : (
            <span className="text-[13px] text-text-tertiary">—</span>
          )}
        </div>
      )}
    </div>
  );
}
