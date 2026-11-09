"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { MUTATION_ALLOWED_ROLES } from "@/lib/permissions/constants";
import { useAppSelector } from "@/store/hooks";
import {
  useGetActiveTimeEntryQuery,
  useGetTasksQuery,
  useImportTasksMutation,
} from "@/lib/api/tasks.api";
import { useTasksExport } from "@/lib/hooks/useTasksExport";
import {
  isActive,
  isArchivedTask,
  isDone,
  isDueToday,
  isOverdue,
} from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { TasksToolbar, TasksViewSwitcher, applyFilters, EMPTY_FILTERS, type TaskFilters, type TasksView } from "./tasks-toolbar";
import { TasksTable } from "./tasks-table";
import { TasksBoard } from "./tasks-board";
import { TasksCalendar } from "./tasks-calendar";
import { TasksTodayView } from "./tasks-today-view";
import { TaskQuickAdd } from "./task-quick-add";
import { TasksBulkBar } from "./tasks-bulk-bar";
import { TaskFormSheet } from "./task-form-sheet";
import { DeleteTaskDialog } from "./delete-task-dialog";
import { TaskDetailSheet } from "./task-detail-sheet";
import type { Task } from "@/types/api";

type TabId = "my" | "all" | "today" | "overdue" | "unassigned" | "done" | "archive";
type View = TasksView;

const TABS: TabId[] = ["my", "all", "today", "overdue", "unassigned", "done", "archive"];
const COUNTED: TabId[] = ["my", "all", "today", "overdue", "unassigned"];
const WEEK = 7 * 86_400_000;

const VIEW_STORAGE_KEY = "tasks:view";
const VIEW_EVENT = "tasks:view-change";
const isView = (v: string | null): v is View => v === "list" || v === "board" || v === "calendar";

function subscribeView(cb: () => void) {
  window.addEventListener(VIEW_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(VIEW_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readStoredView(): View {
  try {
    const v = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return isView(v) ? v : "list";
  } catch {
    return "list";
  }
}

// ?view= wins; otherwise the last choice from localStorage (useSyncExternalStore keeps SSR and hydration consistent).
function useViewParam() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get("view");
  const stored = useSyncExternalStore(subscribeView, readStoredView, () => "list" as View);
  const view: View = isView(param) ? param : stored;

  const setView = (next: View) => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
      window.dispatchEvent(new Event(VIEW_EVENT));
    } catch {
      // storage unavailable
    }
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return [view, setView] as const;
}

export function TasksContent() {
  const t = useTranslations("pages.tasks");
  const userId = useAppSelector((s) => s.auth.user?.id);
  const exportTasks = useTasksExport();
  const [importTasks] = useImportTasksMutation();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useGetTasksQuery({ includeArchived: true });
  const { data: activeEntry } = useGetActiveTimeEntryQuery(undefined, { pollingInterval: 30000 });

  const [nowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<TabId>("my");
  const [view, setView] = useViewParam();
  const [filters, setFilters] = useState<TaskFilters>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultDue, setDefaultDue] = useState<Date | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const live = useMemo(() => all.filter((x) => !isArchivedTask(x)), [all]);

  const forTab = (id: TabId): Task[] => {
    switch (id) {
      case "my":
        return live.filter((x) => isActive(x) && x.assignedTo === userId);
      case "all":
        return live;
      case "today":
        return live.filter((x) => isActive(x) && (isDueToday(x) || isOverdue(x)));
      case "overdue":
        return live.filter(isOverdue);
      case "unassigned":
        return live.filter((x) => isActive(x) && !x.assignedTo);
      case "done":
        return live.filter(isDone);
      case "archive":
        return all.filter(isArchivedTask);
    }
  };

  const counts = Object.fromEntries(COUNTED.map((id) => [id, forTab(id).length])) as Record<TabId, number>;
  const stats = {
    todo: live.filter((x) => x.status === "Todo").length,
    inProgress: live.filter((x) => x.status === "InProgress").length,
    overdue: live.filter(isOverdue).length,
    doneWeek: live.filter((x) => isDone(x) && nowMs - new Date(x.updatedAt).getTime() < WEEK).length,
  };

  const tabTasks = forTab(tab);
  const visible = applyFilters(tabTasks, filters);
  const openTask = all.find((x) => x.id === openId) ?? null;
  const selectedTasks = all.filter((x) => selected.has(x.id));

  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleMany = (ids: string[], checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });

  const openCreate = (due: Date | null = null) => {
    setEditingTask(null);
    setDefaultDue(due);
    setSheetOpen(true);
  };

  const handleImport = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await importTasks(form).unwrap();
      toast.success(t("actions.importDone", { imported: res.importedCount, skipped: res.skippedCount }));
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const handleExport = async () => {
    try {
      await exportTasks();
    } catch {
      toast.error(t("actions.exportFailed"));
    }
  };

  const changeTab = (id: TabId) => {
    setTab(id);
    setSelected(new Set());
    setFilters(EMPTY_FILTERS);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-text-primary">{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionGuard roles={MUTATION_ALLOWED_ROLES}>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
                e.target.value = "";
              }}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="size-3.5" />
              {t("actions.import")}
            </Button>
          </PermissionGuard>
          <Button type="button" variant="outline" size="sm" onClick={() => void handleExport()}>
            <Download className="size-3.5" />
            {t("actions.export")}
          </Button>
          <PermissionGuard roles={MUTATION_ALLOWED_ROLES}>
            <Button type="button" size="sm" onClick={() => openCreate()}>
              <Plus className="size-3.5" />
              {t("createTask")}
            </Button>
          </PermissionGuard>
        </div>
      </div>

      <div className="flex gap-5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-b border-border-subtle">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => changeTab(id)}
            className={cn(
              "-mb-px shrink-0 border-b-2 pb-2 text-[13px] transition-colors",
              tab === id ? "border-accent-primary" : "border-transparent",
              id === "overdue" && counts.overdue > 0
                ? "text-danger"
                : tab === id
                  ? "text-text-primary"
                  : "text-text-tertiary hover:text-text-primary"
            )}
          >
            {t(`tabs.${id}`)}
            {COUNTED.includes(id) && (
              <span className={cn("ml-1.5", id === "overdue" && counts.overdue > 0 ? "text-danger" : "text-text-tertiary")}>
                {counts[id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "today" && <TasksViewSwitcher className="ml-auto flex w-fit" view={view} onView={setView} />}

      {tab !== "today" && (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-text-tertiary">
            <span>
              {t("stats.todo")} <b className="text-text-primary">{stats.todo}</b>
            </span>
            <span>
              {t("stats.inProgress")} <b className="text-text-primary">{stats.inProgress}</b>
            </span>
            <span className="text-danger">
              {t("stats.overdue")} <b>{stats.overdue}</b>
            </span>
            <span>
              {t("stats.doneWeek")} <b className="text-text-primary">{stats.doneWeek}</b>
            </span>
          </div>

          <TasksToolbar
            filters={filters}
            onChange={setFilters}
            lockedStatus={tab === "done" || tab === "archive"}
            view={view}
            onView={setView}
          />
        </>
      )}

      {view === "list" && tab !== "archive" && tab !== "done" && <TaskQuickAdd />}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : view === "calendar" ? (
        <TasksCalendar tasks={visible} onOpen={(x) => setOpenId(x.id)} onCreateOn={(d) => openCreate(d)} />
      ) : view === "board" ? (
        <TasksBoard tasks={visible} onOpen={(x) => setOpenId(x.id)} />
      ) : tab === "today" ? (
        <TasksTodayView
          tasks={tabTasks}
          selected={selected}
          onToggleSelect={toggleSelect}
          onToggleGroup={toggleMany}
          activeEntry={activeEntry}
          openId={openId}
          onOpen={(x) => setOpenId(x.id)}
        />
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-text-tertiary">{t("emptyTab")}</p>
      ) : (
        <TasksTable
          tasks={visible}
          selected={selected}
          onToggleSelect={toggleSelect}
          onToggleGroup={toggleMany}
          activeEntry={activeEntry}
          openId={openId}
          onOpen={(x) => setOpenId(x.id)}
        />
      )}

      {selectedTasks.length > 0 && (
        <TasksBulkBar selectedTasks={selectedTasks} onClear={() => setSelected(new Set())} />
      )}

      <TaskFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        task={editingTask}
        defaultDueDate={defaultDue}
      />

      <DeleteTaskDialog task={deletingTask} onOpenChange={(open) => !open && setDeletingTask(null)} />

      <TaskDetailSheet
        task={openTask}
        isActiveTimer={!!openTask && openTask.id === activeEntry?.taskId}
        hasOtherActiveTimer={!!activeEntry?.taskId && activeEntry.taskId !== openTask?.id}
        onOpenChange={(open) => !open && setOpenId(null)}
        onEdit={() => {
          if (!openTask) return;
          setEditingTask(openTask);
          setSheetOpen(true);
          setOpenId(null);
        }}
        onDelete={() => {
          if (!openTask) return;
          setDeletingTask(openTask);
          setOpenId(null);
        }}
      />
    </div>
  );
}
