import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";

export const ACTIVE_STATUSES: TaskStatus[] = ["Todo", "InProgress"];
export const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High", "Urgent"];
export const STATUSES: TaskStatus[] = ["Todo", "InProgress", "Completed"];

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const DAY = 86_400_000;

export const isActive = (t: Task) => !t.isArchived && ACTIVE_STATUSES.includes(t.status);
export const isDone = (t: Task) => !t.isArchived && t.status === "Completed";
export const isArchivedTask = (t: Task) => !!t.isArchived || t.status === "Archived";

export function isOverdue(t: Task) {
  return isActive(t) && !!t.dueDate && new Date(t.dueDate).getTime() < startOfToday().getTime();
}

export function isDueToday(t: Task) {
  if (!t.dueDate) return false;
  const d = new Date(t.dueDate).getTime();
  const s = startOfToday().getTime();
  return d >= s && d < s + DAY;
}

export function isDueThisWeek(t: Task) {
  if (!t.dueDate) return false;
  const d = new Date(t.dueDate).getTime();
  const s = startOfToday().getTime();
  return d >= s && d < s + 7 * DAY;
}

export function overdueDays(t: Task) {
  if (!t.dueDate) return 0;
  return Math.max(1, Math.ceil((startOfToday().getTime() - new Date(t.dueDate).getTime()) / DAY));
}

export function hasTime(iso: string) {
  const d = new Date(iso);
  return d.getHours() !== 0 || d.getMinutes() !== 0;
}

export function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function assigneeLabel(t: Task) {
  return t.assignee?.name ?? t.assigneeName ?? null;
}

// Short id shown in the detail breadcrumb.
export const shortId = (id: string) => id.replace(/-/g, "").slice(0, 6).toUpperCase();

export type QuickParse = {
  title: string;
  dueDate?: Date;
  priority?: TaskPriority;
};

// Lightweight natural-language parser for the quick-add line:
// "Call Farzon tomorrow 11:00" -> due tomorrow 11:00. Understands ru/en day words,
// HH:mm and priority words ("urgent", "срочно", "high", "высокий").
export function parseQuickAdd(input: string): QuickParse {
  let text = input;
  let dueDate: Date | undefined;
  let priority: TaskPriority | undefined;

  const day = /(^|\s)(сегодня|завтра|послезавтра|today|tomorrow)(?=\s|$|,)/i.exec(text);
  if (day) {
    const w = day[2].toLowerCase();
    const d = startOfToday();
    if (w === "завтра" || w === "tomorrow") d.setDate(d.getDate() + 1);
    if (w === "послезавтра") d.setDate(d.getDate() + 2);
    dueDate = d;
    text = text.replace(day[0], " ");
  }

  const time = /(^|\s)(?:в\s|at\s)?([01]?\d|2[0-3]):([0-5]\d)(?=\s|$|,)/i.exec(text);
  if (time) {
    dueDate = dueDate ?? startOfToday();
    dueDate.setHours(Number(time[2]), Number(time[3]), 0, 0);
    text = text.replace(time[0], " ");
  }

  const prio = /(^|\s)(срочно|urgent|высокий|high|низкий|low)(?=\s|$|,)/i.exec(text);
  if (prio) {
    const w = prio[2].toLowerCase();
    priority = w === "срочно" || w === "urgent" ? "Urgent" : w === "высокий" || w === "high" ? "High" : "Low";
    text = text.replace(prio[0], " ");
  }

  const title = text.replace(/\s+/g, " ").replace(/[,\s]+$/, "").trim();
  return { title, dueDate, priority };
}
