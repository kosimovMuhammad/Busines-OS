"use client";

import { useLocale, useTranslations } from "next-intl";
import { Archive, Check, Circle, CircleDot } from "lucide-react";
import { cn } from "@/lib/utils";
import { hasTime, initials, isDueToday, isOverdue, overdueDays, startOfToday } from "@/lib/tasks/utils";
import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";
import { intlLocale } from "@/lib/chat/format";

export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  const base = cn("size-4 shrink-0", className);
  if (status === "Completed") return <Check className={cn(base, "text-success")} />;
  if (status === "Archived") return <Archive className={cn(base, "text-text-tertiary")} />;
  if (status === "InProgress") return <CircleDot className={cn(base, "text-accent-primary")} />;
  return <Circle className={cn(base, "text-text-tertiary")} />;
}

const PRIORITY_DOT: Record<TaskPriority, string> = {
  Urgent: "bg-danger",
  High: "bg-warning",
  Medium: "bg-text-tertiary",
  Low: "border border-text-tertiary bg-transparent",
};

export function PriorityLabel({ priority, className }: { priority: TaskPriority; className?: string }) {
  const t = useTranslations("enums.taskPriority");
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] text-text-primary", className)}>
      <span className={cn("size-1.5 rounded-full", PRIORITY_DOT[priority])} aria-hidden />
      {t(priority)}
    </span>
  );
}

const AVATAR_TINTS = [
  "bg-indigo-500/25 text-indigo-300",
  "bg-emerald-500/25 text-emerald-300",
  "bg-amber-500/25 text-amber-300",
  "bg-rose-500/25 text-rose-300",
  "bg-sky-500/25 text-sky-300",
  "bg-fuchsia-500/25 text-fuchsia-300",
];

const tintFor = (name: string) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
};

// "Фарзона Рахимова" -> "Фарзона Р."
const shortName = (name: string) => {
  const [first, last] = name.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : first;
};

export function Person({ name, size = "sm", short }: { name: string; size?: "sm" | "md"; short?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 text-[13px] text-text-primary">
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full font-semibold",
          tintFor(name),
          size === "sm" ? "size-5 text-[9px]" : "size-6 text-[10px]"
        )}
      >
        {initials(name)}
      </span>
      <span className="truncate">{short ? shortName(name) : name}</span>
    </span>
  );
}

export function useDueLabel() {
  const t = useTranslations("pages.tasks.due");
  const locale = useLocale();
  const dayFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" });
  const timeFmt = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", hour12: false });

  return (task: Task): { label: string; tone: "danger" | "warning" | "info" | "muted" } => {
    if (!task.dueDate) return { label: t("none"), tone: "muted" };
    const d = new Date(task.dueDate);
    const time = hasTime(task.dueDate) ? timeFmt.format(d) : null;
    if (isOverdue(task)) return { label: t("overdueBy", { count: overdueDays(task) }), tone: "danger" };
    if (isDueToday(task)) return { label: time ? t("todayAt", { time }) : t("today"), tone: "warning" };
    const tomorrow = startOfToday();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (d >= tomorrow && d.getTime() < tomorrow.getTime() + 86_400_000) {
      return { label: time ? t("tomorrowAt", { time }) : t("tomorrow"), tone: "info" };
    }
    return { label: dayFmt.format(d), tone: "muted" };
  };
}

export const TONE_CLASS = {
  danger: "text-danger",
  warning: "text-warning",
  info: "text-accent-primary",
  muted: "text-text-tertiary",
} as const;
