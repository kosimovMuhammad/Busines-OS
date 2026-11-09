"use client";

import { useTranslations } from "next-intl";
import { CalendarDays, ChevronDown, LayoutGrid, Rows2, Search, X } from "lucide-react";
import { ViewSwitcher } from "@/components/ui/view-switcher";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { isDueThisWeek, isDueToday, isOverdue, PRIORITIES, STATUSES } from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { OptionMenu } from "./task-menus";
import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";

export type TasksView = "list" | "board" | "calendar";

export function TasksViewSwitcher({
  view,
  onView,
  className,
}: {
  view: TasksView;
  onView: (v: TasksView) => void;
  className?: string;
}) {
  const t = useTranslations("pages.tasks");
  return (
    <ViewSwitcher
      className={className}
      value={view}
      onChange={onView}
      ariaLabel={t("title")}
      options={[
        { value: "list", icon: Rows2, label: t("views.list"), shortcut: "L" },
        { value: "board", icon: LayoutGrid, label: t("views.board"), shortcut: "B" },
        { value: "calendar", icon: CalendarDays, label: t("views.calendar"), shortcut: "C" },
      ]}
    />
  );
}

export type DueFilter = "" | "today" | "overdue" | "week" | "none";
export type LinkedFilter = "" | "deal" | "contact" | "none";

export type TaskFilters = {
  q: string;
  status: TaskStatus | "";
  assignee: string;
  due: DueFilter;
  linked: LinkedFilter;
  priorities: TaskPriority[];
};

export const EMPTY_FILTERS: TaskFilters = {
  q: "",
  status: "",
  assignee: "",
  due: "",
  linked: "",
  priorities: [],
};

export const isFiltered = (f: TaskFilters) =>
  !!(f.q || f.status || f.assignee || f.due || f.linked || f.priorities.length);

export function applyFilters(tasks: Task[], f: TaskFilters): Task[] {
  const q = f.q.trim().toLowerCase();
  return tasks.filter((x) => {
    if (q && !`${x.title} ${x.description ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.status && x.status !== f.status) return false;
    if (f.assignee && (f.assignee === "none" ? !!x.assignedTo : x.assignedTo !== f.assignee)) return false;
    if (f.due === "today" && !isDueToday(x)) return false;
    if (f.due === "overdue" && !isOverdue(x)) return false;
    if (f.due === "week" && !isDueThisWeek(x)) return false;
    if (f.due === "none" && x.dueDate) return false;
    if (f.linked === "deal" && !x.dealId) return false;
    if (f.linked === "contact" && !x.contactId) return false;
    if (f.linked === "none" && (x.dealId || x.contactId)) return false;
    if (f.priorities.length && !f.priorities.includes(x.priority)) return false;
    return true;
  });
}

const pill =
  "inline-flex h-[34px] items-center gap-1 rounded-md border border-dashed border-border-strong/60 px-2 text-xs text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary";
const pillActive = "border-solid border-accent-primary/60 bg-accent-primary/10 text-text-primary";

function Pill({ active, label, onClear }: { active: boolean; label: string; onClear?: () => void }) {
  return (
    <>
      {label}
      {active && onClear ? (
        <span
          role="button"
          tabIndex={0}
          aria-label="clear"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClear();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") onClear();
          }}
          className="rounded p-0.5 hover:bg-surface-elevated"
        >
          <X className="size-3" />
        </span>
      ) : (
        <ChevronDown className="size-3 opacity-60" />
      )}
    </>
  );
}

export function TasksToolbar({
  filters,
  onChange,
  lockedStatus,
  view,
  onView,
}: {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
  // Tabs like "Done"/"Archive" already pin the status, so the status filter is hidden there.
  lockedStatus?: boolean;
  view: TasksView;
  onView: (v: TasksView) => void;
}) {
  const t = useTranslations("pages.tasks");
  const tStatus = useTranslations("enums.taskStatus");
  const tPriority = useTranslations("enums.taskPriority");
  const { data: users } = useGetUsersQuery();
  const set = (patch: Partial<TaskFilters>) => onChange({ ...filters, ...patch });

  const userName = (id: string) =>
    id === "none" ? t("due.unassigned") : (users?.find((u) => u.id === id)?.name ?? "");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-tertiary" />
        <input
          value={filters.q}
          onChange={(e) => set({ q: e.target.value })}
          placeholder={t("filters.search")}
          className="h-[34px] w-72 rounded-md border border-border-subtle bg-surface pr-3 pl-8 text-xs text-text-primary outline-none placeholder:text-text-tertiary focus:border-accent-primary"
        />
      </div>

      {!lockedStatus && (
        <OptionMenu
          className={cn(pill, filters.status && pillActive)}
          trigger={
            <Pill
              active={!!filters.status}
              label={filters.status ? `${t("filters.status")}: ${tStatus(filters.status)}` : t("filters.status")}
              onClear={() => set({ status: "" })}
            />
          }
          options={STATUSES.map((s) => ({ value: s, label: tStatus(s) }))}
          onSelect={(v) => set({ status: v as TaskStatus })}
        />
      )}

      <OptionMenu
        className={cn(pill, filters.assignee && pillActive)}
        trigger={
          <Pill
            active={!!filters.assignee}
            label={filters.assignee ? `${t("filters.assignee")}: ${userName(filters.assignee)}` : t("filters.assignee")}
            onClear={() => set({ assignee: "" })}
          />
        }
        options={[
          { value: "none", label: t("due.unassigned") },
          ...(users ?? []).map((u) => ({ value: u.id, label: u.name })),
        ]}
        onSelect={(v) => set({ assignee: v })}
      />

      <OptionMenu
        className={cn(pill, filters.due && pillActive)}
        trigger={
          <Pill
            active={!!filters.due}
            label={
              filters.due
                ? `${t("filters.due")}: ${t(`filters.${{ today: "dueToday", overdue: "dueOverdue", week: "dueWeek", none: "dueNone" }[filters.due]}`)}`
                : t("filters.due")
            }
            onClear={() => set({ due: "" })}
          />
        }
        options={[
          { value: "today", label: t("filters.dueToday") },
          { value: "overdue", label: t("filters.dueOverdue") },
          { value: "week", label: t("filters.dueWeek") },
          { value: "none", label: t("filters.dueNone") },
        ]}
        onSelect={(v) => set({ due: v as DueFilter })}
      />

      <OptionMenu
        className={cn(pill, filters.linked && pillActive)}
        trigger={
          <Pill
            active={!!filters.linked}
            label={
              filters.linked
                ? `${t("filters.linked")}: ${t(`filters.${{ deal: "linkedDeal", contact: "linkedContact", none: "linkedNone" }[filters.linked]}`)}`
                : t("filters.linked")
            }
            onClear={() => set({ linked: "" })}
          />
        }
        options={[
          { value: "deal", label: t("filters.linkedDeal") },
          { value: "contact", label: t("filters.linkedContact") },
          { value: "none", label: t("filters.linkedNone") },
        ]}
        onSelect={(v) => set({ linked: v as LinkedFilter })}
      />

      <DropdownMenu>
        <DropdownMenuTrigger className={cn(pill, filters.priorities.length > 0 && pillActive)}>
          <Pill
            active={filters.priorities.length > 0}
            label={
              filters.priorities.length
                ? t("filters.priorityPrefix", { value: filters.priorities.map((p) => tPriority(p)).join(", ") })
                : t("filters.priority")
            }
            onClear={() => set({ priorities: [] })}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-auto min-w-40">
          {PRIORITIES.map((p) => (
            <DropdownMenuCheckboxItem
              key={p}
              checked={filters.priorities.includes(p)}
              onCheckedChange={(checked) =>
                set({
                  priorities: checked
                    ? [...filters.priorities, p]
                    : filters.priorities.filter((x) => x !== p),
                })
              }
            >
              {tPriority(p)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {isFiltered(filters) && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_FILTERS)}
          className="text-xs text-accent-primary hover:underline"
        >
          {t("filters.reset")}
        </button>
      )}

      <TasksViewSwitcher className="ml-auto" view={view} onView={onView} />
    </div>
  );
}
