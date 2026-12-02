"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Task } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

const MAX_PER_DAY = 3;
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

// Month grid (Mon-first) placing each task on its due day. Clicking an empty area of a day creates a task for it.
export function TasksCalendar({
  tasks,
  onOpen,
  onCreateOn,
}: {
  tasks: Task[];
  onOpen: (task: Task) => void;
  onCreateOn: (day: Date) => void;
}) {
  const t = useTranslations("pages.tasks.calendar");
  const locale = useLocale();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const k = key(new Date(task.dueDate));
      map.set(k, [...(map.get(k) ?? []), task]);
    }
    return map;
  }, [tasks]);

  const monthFmt = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" });
  const weekdayFmt = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short" });
  const offset = (cursor.getDay() + 6) % 7;
  const gridStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1 - offset);
  const days = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  const today = key(new Date());
  const weekdays = days.slice(0, 7).map((d) => weekdayFmt.format(d));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 className="text-base font-semibold text-text-primary capitalize">{monthFmt.format(cursor)}</h3>
        <div className="ml-auto flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-border-subtle bg-surface">
        {weekdays.map((w) => (
          <div key={w} className="border-b border-border-subtle px-2 py-1.5 text-xs text-text-tertiary capitalize">
            {w}
          </div>
        ))}
        {days.map((day) => {
          const list = byDay.get(key(day)) ?? [];
          const inMonth = day.getMonth() === cursor.getMonth();
          return (
            <div
              key={day.toISOString()}
              onClick={() => onCreateOn(day)}
              className={cn(
                "min-h-24 cursor-pointer border-r border-b border-border-subtle p-1.5 text-xs transition-colors hover:bg-surface-elevated/30 [&:nth-child(7n)]:border-r-0",
                !inMonth && "opacity-40"
              )}
            >
              <span
                className={cn(
                  "mb-1 inline-flex size-5 items-center justify-center rounded-full text-[11px] text-text-secondary",
                  key(day) === today && "bg-accent-primary font-semibold text-primary-foreground"
                )}
              >
                {day.getDate()}
              </span>
              <div className="space-y-0.5">
                {list.slice(0, MAX_PER_DAY).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(task);
                    }}
                    className={cn(
                      "block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] text-text-primary hover:bg-surface-elevated",
                      task.status === "Completed" ? "bg-success-bg line-through" : "bg-accent-primary/10"
                    )}
                  >
                    {task.title}
                  </button>
                ))}
                {list.length > MAX_PER_DAY && (
                  <p className="px-1.5 text-[11px] text-text-tertiary">{t("more", { count: list.length - MAX_PER_DAY })}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
