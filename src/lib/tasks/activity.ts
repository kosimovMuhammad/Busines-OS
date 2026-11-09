import type { TaskTimelineEvent } from "@/types/api";

type Change = { before: unknown; after: unknown };

// Backend enums are serialized as numbers in audit diffs.
export const STATUS_BY_INDEX = ["Todo", "InProgress", "Completed", "Archived"] as const;
export const PRIORITY_BY_INDEX = ["Low", "Medium", "High", "Urgent"] as const;

export type ActivityLine =
  | { kind: "created"; title: string }
  | { kind: "status"; from: string | null; to: string }
  | { kind: "priority"; from: string | null; to: string }
  | { kind: "title" }
  | { kind: "description" }
  | { kind: "due"; to: string | null }
  | { kind: "assignee"; userId: string | null }
  | { kind: "deal" }
  | { kind: "contact" }
  | { kind: "archived"; archived: boolean }
  | { kind: "text"; text: string };

function parseDiff(description: string | null): Record<string, Change> | null {
  if (!description || !description.trim().startsWith("{")) return null;
  try {
    const value = JSON.parse(description);
    return value && typeof value === "object" ? (value as Record<string, Change>) : null;
  } catch {
    return null;
  }
}

const idx = (v: unknown, list: readonly string[]) => (typeof v === "number" ? (list[v] ?? null) : null);

// Task timeline also carries events of the linked contact/deal - only the task's own entries belong here.
export function isTaskEvent(e: TaskTimelineEvent, taskId: string) {
  return e.entityId === taskId || e.entityType.toLowerCase() === "task";
}

// Turns one raw audit/timeline entry into human-readable lines (diff JSON -> "changed status A -> B").
export function describeEvent(e: TaskTimelineEvent): ActivityLine[] {
  const diff = parseDiff(e.description);
  if (!diff) return [{ kind: "text", text: e.description ?? e.action }];

  const lines: ActivityLine[] = [];
  const isCreate = diff.Title && diff.Title.before == null && diff.Title.after != null;

  if (isCreate) {
    return [{ kind: "created", title: String(diff.Title.after) }];
  }

  if (diff.Status) {
    const to = idx(diff.Status.after, STATUS_BY_INDEX);
    if (to) lines.push({ kind: "status", from: idx(diff.Status.before, STATUS_BY_INDEX), to });
  }
  if (diff.Priority) {
    const to = idx(diff.Priority.after, PRIORITY_BY_INDEX);
    if (to) lines.push({ kind: "priority", from: idx(diff.Priority.before, PRIORITY_BY_INDEX), to });
  }
  if (diff.Title) lines.push({ kind: "title" });
  if (diff.Description) lines.push({ kind: "description" });
  if (diff.DueDate) lines.push({ kind: "due", to: (diff.DueDate.after as string | null) ?? null });
  if (diff.AssignedTo) lines.push({ kind: "assignee", userId: (diff.AssignedTo.after as string | null) ?? null });
  if (diff.DealId) lines.push({ kind: "deal" });
  if (diff.ContactId) lines.push({ kind: "contact" });
  if (diff.IsArchived) lines.push({ kind: "archived", archived: diff.IsArchived.after === true });

  return lines;
}
