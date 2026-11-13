"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { assigneeLabel, STATUSES } from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { Person, PriorityLabel, StatusIcon, TONE_CLASS, useDueLabel } from "./task-ui";
import type { Task } from "@/types/api";
import type { TaskStatus } from "@/types/enums";

// Three status columns; cards can be dragged between them to change status.
export function TasksBoard({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (task: Task) => void;
}) {
  const t = useTranslations("pages.tasks.board");
  const tStatus = useTranslations("enums.taskStatus");
  const dueLabel = useDueLabel();
  const canMutate = useCanMutate("tasks", "update");
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [overColumn, setOverColumn] = useState<string | null>(null);

  const columns: { id: string; label: React.ReactNode; tasks: Task[]; status: TaskStatus }[] = STATUSES.map((status) => ({
    id: status,
    status,
    label: (
      <>
        <StatusIcon status={status} />
        <span className="font-medium text-text-primary">{tStatus(status)}</span>
      </>
    ),
    tasks: tasks.filter((x) => x.status === status),
  }));

  return (
    <div className="overflow-x-auto pb-2">
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(16rem, 1fr))` }}
      >
      {columns.map(({ id, status, label, tasks: column }) => {
        return (
          <div
            key={id}
            onDragOver={(e) => {
              if (!canMutate) return;
              e.preventDefault();
              setOverColumn(id);
            }}
            onDragLeave={() => setOverColumn((c) => (c === id ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              setOverColumn(null);
              const taskId = e.dataTransfer.getData("text/plain");
              const task = tasks.find((x) => x.id === taskId);
              if (task && task.status !== status && canMutate) updateStatus({ id: taskId, status });
            }}
            className={cn(
              "flex min-h-48 flex-col gap-2 rounded-xl border border-border-subtle bg-surface-elevated/30 p-2 transition-colors",
              overColumn === id && "border-accent-primary/60 bg-accent-primary/5"
            )}
          >
            <div className="flex items-center gap-2 px-2 py-1 text-[13px]">
              {label}
              <span className="text-text-tertiary">{column.length}</span>
            </div>
            {column.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-tertiary">{t("empty")}</p>}
            {column.map((task) => {
              const due = dueLabel(task);
              const assignee = assigneeLabel(task);
              return (
                <button
                  key={task.id}
                  type="button"
                  draggable={canMutate}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                  onClick={() => onOpen(task)}
                  className="space-y-2 rounded-lg border border-border-subtle bg-surface p-3 text-left transition-colors hover:border-border-strong"
                >
                  <p className="text-sm font-medium text-text-primary">{task.title}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("text-xs", TONE_CLASS[due.tone])}>{due.label}</span>
                    <PriorityLabel priority={task.priority} className="text-xs" />
                  </div>
                  {assignee && <Person name={assignee} />}
                </button>
              );
            })}
          </div>
        );
      })}
      </div>
    </div>
  );
}
