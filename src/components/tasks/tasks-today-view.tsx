"use client";

import { useLocale, useTranslations } from "next-intl";
import { isActive, isDueToday, isOverdue } from "@/lib/tasks/utils";
import { TasksTable } from "./tasks-table";
import type { ActiveTimeEntry, Task } from "@/types/api";

// "Today" tab: big date heading, then Overdue / Today / "no due date but important" sections.
export function TasksTodayView({
  tasks,
  selected,
  onToggleSelect,
  onToggleGroup,
  activeEntry,
  openId,
  onOpen,
}: {
  tasks: Task[];
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleGroup: (ids: string[], checked: boolean) => void;
  activeEntry: ActiveTimeEntry | null | undefined;
  openId: string | null;
  onOpen: (task: Task) => void;
}) {
  const t = useTranslations("pages.tasks.today");
  const locale = useLocale();
  const heading = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const open = tasks.filter(isActive);
  const overdue = open.filter(isOverdue);
  const today = open.filter((x) => !isOverdue(x) && isDueToday(x));
  const important = open.filter((x) => !x.dueDate && (x.priority === "High" || x.priority === "Urgent"));

  const sections = [
    { id: "overdue", label: t("overdue"), list: overdue, danger: true },
    { id: "today", label: t("today"), list: today, danger: false },
    { id: "important", label: t("important"), list: important, danger: false },
  ].filter((s) => s.list.length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-text-primary capitalize">{heading}</h2>
        <p className="text-sm text-text-tertiary">
          {t("summary", { today: today.length + overdue.length, overdue: overdue.length })}
        </p>
      </div>

      {sections.length === 0 && <p className="text-sm text-text-tertiary">{t("empty")}</p>}

      {sections.map((s) => (
        <section key={s.id} className="space-y-2">
          <h3 className="flex items-baseline gap-2 text-sm font-semibold">
            <span className={s.danger ? "text-danger" : "text-text-primary"}>{s.label}</span>
            <span className="text-text-tertiary">{s.list.length}</span>
          </h3>
          <TasksTable
            tasks={s.list}
            groupBy="none"
            hideHeader
            selected={selected}
            onToggleSelect={onToggleSelect}
            onToggleGroup={onToggleGroup}
            activeEntry={activeEntry}
            openId={openId}
            onOpen={onOpen}
          />
        </section>
      ))}
    </div>
  );
}
