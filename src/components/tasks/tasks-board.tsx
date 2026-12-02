"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { assigneeLabel, STATUSES } from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { Person, PriorityLabel, StatusIcon, TONE_CLASS, useDueLabel } from "./task-ui";
import type { Task } from "@/types/api";
import type { TaskStatus } from "@/types/enums";

// Short, human-scannable reference tag (e.g. "TASK-4F2A") - purely cosmetic.
function taskTag(id: string) {
  return `TASK-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

// Prefer the column under the pointer; fall back to rect overlap.
const collision: CollisionDetection = (args) => {
  const pointer = pointerWithin(args);
  return pointer.length > 0 ? pointer : rectIntersection(args);
};

function TaskCard({
  task,
  onOpen,
  overlay = false,
}: {
  task: Task;
  onOpen?: (task: Task) => void;
  overlay?: boolean;
}) {
  const dueLabel = useDueLabel();
  const canMutate = useCanMutate("tasks", "update");
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !canMutate || overlay,
  });
  const due = dueLabel(task);
  const assignee = assigneeLabel(task);

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      {...(overlay ? {} : listeners)}
      {...(overlay ? {} : attributes)}
      onClick={overlay ? undefined : () => onOpen?.(task)}
      className={cn(
        // shrink-0: in the scrolling column a card keeps its full height instead of being squeezed and clipped.
        "shrink-0 space-y-2 rounded-lg border border-border-subtle/40 bg-surface p-2.5 text-left shadow-sm",
        canMutate && !overlay ? "cursor-grab active:cursor-grabbing" : "cursor-default",
        isDragging && "opacity-0",
        overlay && "rotate-1 scale-105 shadow-2xl ring-1 ring-border-subtle"
      )}
    >
      <p className="tabular-nums text-[10px] tracking-wide text-text-tertiary">{taskTag(task.id)}</p>
      <p className="text-sm font-medium text-text-primary">{task.title}</p>
      {/* Wraps instead of overlapping: on a narrow column the assignee moves under the chips. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pt-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "shrink-0 rounded-full border border-border-subtle px-2 py-0.5 text-[11px]",
              TONE_CLASS[due.tone]
            )}
          >
            {due.label}
          </span>
          <span className="shrink-0 rounded-full border border-border-subtle px-2 py-0.5 text-[11px] text-text-secondary">
            <PriorityLabel priority={task.priority} className="text-[11px]" />
          </span>
        </div>
        {assignee && <Person name={assignee} short />}
      </div>
    </div>
  );
}

function TaskColumn({
  status,
  tasks,
  onOpen,
}: {
  status: TaskStatus;
  tasks: Task[];
  onOpen: (task: Task) => void;
}) {
  const t = useTranslations("pages.tasks.board");
  const tStatus = useTranslations("enums.taskStatus");
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    // The columns share the full width (at least 280px each; narrower screens scroll sideways).
    <div className="flex h-full min-w-[280px] flex-1 basis-0 flex-col rounded-xl bg-surface-elevated p-2.5">
      <div className="flex items-center gap-2 px-1 pb-2">
        <StatusIcon status={status} />
        <span className="truncate text-sm font-medium text-text-primary">{tStatus(status)}</span>
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-xs text-text-secondary">
          {tasks.length}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl border border-dashed border-transparent transition-colors",
          isOver && "border-border-glow bg-surface-elevated/30"
        )}
      >
        {tasks.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-text-tertiary">{t("empty")}</p>
        )}
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

// Status columns; cards can be dragged between them to change status.
export function TasksBoard({
  tasks,
  onOpen,
}: {
  tasks: Task[];
  onOpen: (task: Task) => void;
}) {
  const [updateStatus] = useUpdateTaskStatusMutation();
  const canMutate = useCanMutate("tasks", "update");
  const autoScroll = useDragAutoScroll();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [activeId, setActiveId] = useState<string | null>(null);
  // Optimistic status per task until the server data catches up.
  const [overrides, setOverrides] = useState<Record<string, TaskStatus>>({});

  // Fresh server data replaces the optimistic statuses. Reset while rendering (React's pattern for "state derived
  // from a prop"), not in an effect, which would render the stale board once more first.
  const [seenTasks, setSeenTasks] = useState(tasks);
  if (seenTasks !== tasks) {
    setSeenTasks(tasks);
    setOverrides({});
  }

  const columns = useMemo(
    () =>
      STATUSES.map((status) => ({
        status,
        tasks: tasks.filter((x) => (overrides[x.id] ?? x.status) === status),
      })),
    [tasks, overrides]
  );

  const activeTask = activeId ? tasks.find((x) => x.id === activeId) : null;

  const handleDragStart = (event: DragStartEvent) => setActiveId(event.active.id as string);

  const handleDragMove = (event: DragMoveEvent) =>
    autoScroll.onDragMove({ activatorEvent: event.activatorEvent, delta: event.delta });

  const handleDragEnd = async (event: DragEndEvent) => {
    autoScroll.onDragEnd();
    setActiveId(null);
    const taskId = event.active.id as string;
    const status = event.over?.id as TaskStatus | undefined;
    const task = tasks.find((x) => x.id === taskId);
    if (!canMutate || !task || !status || !STATUSES.includes(status)) return;
    if ((overrides[taskId] ?? task.status) === status) return;

    setOverrides((o) => ({ ...o, [taskId]: status }));
    try {
      await updateStatus({ id: taskId, status }).unwrap();
    } catch {
      // error toast is shown by the middleware; put the card back
      setOverrides((o) => {
        const { [taskId]: _removed, ...rest } = o;
        return rest;
      });
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
    autoScroll.onDragCancel();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {/* A definite height (like the deals board) so every column stretches to the bottom, whatever it holds;
          each column scrolls on its own. */}
      <div className="no-scrollbar flex h-[calc(100vh-14rem)] min-h-[24rem] gap-3 overflow-x-auto">
        {columns.map(({ status, tasks: column }) => (
          <TaskColumn key={status} status={status} tasks={column} onOpen={onOpen} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
        {activeTask ? <TaskCard task={activeTask} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
