import type { TaskTimelineEvent } from "@/types/api";

// The API's audit log stores each change as JSON: {"Value": {"before": 12000, "after": 7401.25}, ...}.
// These helpers turn a deal's or a contact's entry into lines a person can read. Bookkeeping fields
// (UpdatedAt, RowVersion...) are dropped, and so are stage fields: stage moves have their own history.

type Change = { before: unknown; after: unknown };

export type DealLine =
  | { kind: "created"; title: string }
  | { kind: "title"; to: string }
  | { kind: "value"; from: number | null; to: number | null }
  | { kind: "probability"; from: number | null; to: number | null }
  | { kind: "closeDate"; to: string | null }
  | { kind: "owner"; userId: string | null }
  | { kind: "client" }
  | { kind: "lostReason"; to: string | null }
  | { kind: "archived"; archived: boolean };

export type ContactLine = { kind: "contactCreated"; name: string } | { kind: "contactFields"; fields: ContactField[] };

export const CONTACT_FIELDS = ["name", "phone", "email", "company", "position", "owner", "tags", "notes", "branch"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

const CONTACT_FIELD_OF: Record<string, ContactField> = {
  FirstName: "name",
  LastName: "name",
  Phone: "phone",
  Email: "email",
  CompanyName: "company",
  Position: "position",
  OwnerId: "owner",
  Tags: "tags",
  TagsJson: "tags",
  Notes: "notes",
  BranchId: "branch",
};

export function parseDiff(description: string | null | undefined): Record<string, Change> | null {
  if (!description || !description.trim().startsWith("{")) return null;
  try {
    const value = JSON.parse(description);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, Change>) : null;
  } catch {
    return null;
  }
}

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v : null);

export function describeDealChange(diff: Record<string, Change>): DealLine[] {
  if (diff.Title && diff.Title.before == null && diff.Title.after != null) {
    return [{ kind: "created", title: String(diff.Title.after) }];
  }
  const lines: DealLine[] = [];
  if (diff.Title) lines.push({ kind: "title", to: String(diff.Title.after ?? "") });
  if (diff.Value && num(diff.Value.before) !== num(diff.Value.after)) {
    lines.push({ kind: "value", from: num(diff.Value.before), to: num(diff.Value.after) });
  }
  // a stage move also resets the probability; the stage history already tells that story
  if (diff.Probability && !diff.StageId && !diff.Stage) {
    lines.push({ kind: "probability", from: num(diff.Probability.before), to: num(diff.Probability.after) });
  }
  if (diff.ExpectedCloseDate) lines.push({ kind: "closeDate", to: str(diff.ExpectedCloseDate.after) });
  if (diff.OwnerId) lines.push({ kind: "owner", userId: str(diff.OwnerId.after) });
  if (diff.ContactId) lines.push({ kind: "client" });
  if (diff.LostReason && !diff.StageId && !diff.Stage) lines.push({ kind: "lostReason", to: str(diff.LostReason.after) });
  if (diff.IsArchived) lines.push({ kind: "archived", archived: diff.IsArchived.after === true });
  return lines;
}

export function describeContactChange(diff: Record<string, Change>): ContactLine[] {
  if (diff.FirstName && diff.FirstName.before == null && diff.FirstName.after != null) {
    const name = [diff.FirstName.after, diff.LastName?.after].filter((v) => typeof v === "string" && v).join(" ");
    return [{ kind: "contactCreated", name }];
  }
  const fields = [...new Set(Object.keys(diff).map((k) => CONTACT_FIELD_OF[k]).filter((f): f is ContactField => !!f))];
  return fields.length ? [{ kind: "contactFields", fields }] : [];
}

export const eventKind = (e: TaskTimelineEvent) => {
  const type = e.entityType.toLowerCase();
  if (type === "deal") return "deal" as const;
  if (type === "taskitem" || type === "task") return "task" as const;
  if (type === "contact") return "contact" as const;
  return "other" as const;
};
