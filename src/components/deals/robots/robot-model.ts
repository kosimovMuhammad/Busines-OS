import type { CreateWorkflowRequest, PipelineStage } from "@/types/api";
import type { WorkflowActionType } from "@/types/enums";

// A stage robot is a workflow with one action, run when a deal enters a stage. The board offers a few
// ready kinds instead of the full automation editor; each maps onto one workflow action type.
export type RobotKind = "task" | "notify" | "whatsapp" | "email" | "owner" | "repeat";

export const KIND_ACTION: Record<RobotKind, WorkflowActionType> = {
  task: "CreateTask",
  notify: "SendNotification",
  whatsapp: "SendWhatsAppMessage",
  email: "SendEmail",
  owner: "AssignOwner",
  repeat: "CreateDeal",
};

export function kindOf(type: WorkflowActionType | undefined): RobotKind | null {
  const hit = (Object.keys(KIND_ACTION) as RobotKind[]).find((k) => KIND_ACTION[k] === type);
  return hit ?? null;
}

/** Repeat sale only makes sense once the deal is closed (won: sell again; lost: try again later). */
export function kindsFor(stage: Pick<PipelineStage, "type">): RobotKind[] {
  const base: RobotKind[] = ["task", "notify", "whatsapp", "email", "owner"];
  return stage.type === "Open" ? base : [...base, "repeat"];
}

export type RobotForm = Record<string, string>;

export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;

/** Defaults for a new robot; texts come from the caller so they are in the user's language. */
export function defaultForm(kind: RobotKind, texts: { taskTitle: string; repeatTaskTitle: string }): RobotForm {
  switch (kind) {
    case "task":
      return { title: texts.taskTitle, dueInDays: "1", dueTime: "10:00", assignTo: "recordOwner", priority: "Medium" };
    case "notify":
      return { userId: "recordOwner", title: "", body: "" };
    case "whatsapp":
      return { message: "" };
    case "email":
      return { subject: "", body: "" };
    case "owner":
      return { userId: "" };
    case "repeat":
      return { title: "{{deal.title}}", followUpInDays: "30", dueTime: "10:00", taskTitle: texts.repeatTaskTitle, copyProducts: "true" };
  }
}

const KEYS: Record<RobotKind, string[]> = {
  task: ["title", "dueInDays", "dueTime", "assignTo", "priority"],
  notify: ["userId", "title", "body"],
  whatsapp: ["message"],
  email: ["subject", "body"],
  owner: ["userId"],
  repeat: ["title", "followUpInDays", "dueTime", "taskTitle", "copyProducts"],
};

export function parseConfig(json: string | null | undefined): RobotForm {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v == null ? "" : String(v)]));
  } catch {
    return {};
  }
}

/** Keeps the keys this kind uses, trimmed; an empty "days" means "no deadline" and is left out. */
export function robotConfig(kind: RobotKind, form: RobotForm): RobotForm {
  const out: RobotForm = {};
  for (const key of KEYS[kind]) {
    const value = (form[key] ?? "").trim();
    if (value !== "") out[key] = value;
  }
  if (kind === "task" && !out.dueInDays) delete out.dueTime;
  return out;
}

const isDays = (v: string | undefined) => v !== undefined && /^\d{1,3}$/.test(v.trim()) && Number(v) <= 365;

/** The first problem with the form, as a message key, or null when it can be saved. */
export function validate(kind: RobotKind, form: RobotForm): string | null {
  const has = (k: string) => (form[k] ?? "").trim().length > 0;
  switch (kind) {
    case "task":
      if (!has("title")) return "needTitle";
      if (has("dueInDays") && !isDays(form.dueInDays)) return "badDays";
      return null;
    case "notify":
      return has("title") ? null : "needTitle";
    case "whatsapp":
      return has("message") ? null : "needMessage";
    case "email":
      return has("subject") && has("body") ? null : "needEmail";
    case "owner":
      return has("userId") ? null : "needUser";
    case "repeat":
      return isDays(form.followUpInDays) ? null : "badDays";
  }
}

export const stageTriggerConfig = (stageId: string) =>
  JSON.stringify({ entityType: "Deal", field: "StageId", toStatus: stageId });

export function robotRequest(stageId: string, kind: RobotKind, form: RobotForm, name: string): CreateWorkflowRequest {
  return {
    name,
    isActive: true,
    trigger: { type: "RecordStatusChanged", configJson: stageTriggerConfig(stageId) },
    conditionGroups: [],
    actions: [{ type: KIND_ACTION[kind], configJson: JSON.stringify(robotConfig(kind, form)), orderIndex: 0 }],
  };
}
