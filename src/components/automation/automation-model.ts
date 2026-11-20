import type { CreateWorkflowRequest, Workflow } from "@/types/api";
import type {
  ConditionLogicOperator,
  ConditionOperator,
  WorkflowActionType,
  WorkflowTriggerType,
} from "@/types/enums";

// The editor's view of a workflow: one trigger, one flat condition group, ordered actions.
// configJson on the wire is a flat string map; the engine reads the keys below (see
// WorkflowActionExecutor / WorkflowExecutionService on the backend).

export const ENTITY_TYPES = ["Deal", "Contact", "TaskItem", "Invoice"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const TRIGGER_TYPES: WorkflowTriggerType[] = [
  "RecordCreated",
  "RecordUpdated",
  "RecordStatusChanged",
  "TimeBased",
  "FieldValueMatches",
];

export const ACTION_TYPES: WorkflowActionType[] = [
  "CreateTask",
  "AssignOwner",
  "SendNotification",
  "SendEmail",
  "SendWhatsAppMessage",
  "UpdateField",
];

export const OPERATORS: ConditionOperator[] = [
  "Equals",
  "NotEquals",
  "GreaterThan",
  "LessThan",
  "Contains",
  "IsEmpty",
  "IsNotEmpty",
];

export type FieldKind = "number" | "text" | "enum";
export type FieldDef = { key: string; kind: FieldKind; options?: string[] };

/** Fields a condition can test, per record type (property names of the backend entities). */
export const ENTITY_FIELDS: Record<EntityType, FieldDef[]> = {
  Deal: [
    { key: "Value", kind: "number" },
    { key: "Stage", kind: "enum", options: ["Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] },
    { key: "Probability", kind: "number" },
    { key: "Title", kind: "text" },
  ],
  Contact: [
    { key: "FirstName", kind: "text" },
    { key: "Email", kind: "text" },
    { key: "Phone", kind: "text" },
    { key: "CompanyName", kind: "text" },
  ],
  TaskItem: [
    { key: "Status", kind: "enum", options: ["Todo", "InProgress", "Completed", "Archived"] },
    { key: "Priority", kind: "enum", options: ["Low", "Medium", "High", "Urgent"] },
    { key: "Title", kind: "text" },
  ],
  Invoice: [
    { key: "Amount", kind: "number" },
    { key: "Status", kind: "enum", options: ["Draft", "Sent", "Paid", "Overdue", "Cancelled"] },
  ],
};

/** The field a "status changed" trigger watches. */
export const STATUS_FIELD: Record<EntityType, string> = {
  Deal: "Stage",
  Contact: "OwnerId",
  TaskItem: "Status",
  Invoice: "Status",
};

/** Template tokens offered under text fields, per record type. */
export const ENTITY_TOKENS: Record<EntityType, string[]> = {
  Deal: ["{{deal.title}}", "{{deal.value}}", "{{deal.stage}}"],
  Contact: ["{{contact.firstName}}", "{{contact.lastName}}", "{{contact.phone}}"],
  TaskItem: ["{{taskitem.title}}", "{{taskitem.dueDate}}"],
  Invoice: ["{{invoice.invoiceNumber}}", "{{invoice.amount}}", "{{invoice.dueDate}}"],
};

export type Repeat = "daily" | "weekly" | "monthly";

export type TriggerState = {
  type: WorkflowTriggerType;
  entityType: EntityType;
  /** RecordUpdated / RecordStatusChanged / FieldValueMatches */
  field: string;
  toStatus: string;
  operator: ConditionOperator;
  value: string;
  /** TimeBased */
  repeat: Repeat;
  time: string; // "09:00"
  weekday: number; // 0 = Sunday ... 6 = Saturday (cron)
  monthDay: number;
};

export type ConditionState = { field: string; operator: ConditionOperator; value: string };
export type ActionState = { key: string; type: WorkflowActionType; config: Record<string, string> };

export type EditorState = {
  name: string;
  description: string;
  isActive: boolean;
  trigger: TriggerState;
  logic: ConditionLogicOperator;
  conditions: ConditionState[];
  actions: ActionState[];
};

let actionSeq = 0;
export const newActionKey = () => `a${++actionSeq}`;

export function defaultActionConfig(type: WorkflowActionType): Record<string, string> {
  switch (type) {
    case "CreateTask":
      return { title: "", description: "", assignTo: "recordOwner" };
    case "SendNotification":
      return { title: "", body: "", userId: "recordOwner" };
    case "SendEmail":
      return { subject: "", body: "" };
    case "SendWhatsAppMessage":
      return { message: "" };
    case "UpdateField":
      return { field: "", value: "" };
    case "AssignOwner":
      return { userId: "" };
    case "CreateDeal":
      return { title: "", followUpInDays: "30", taskTitle: "", copyProducts: "true" };
  }
}

const blankConfig = (type: WorkflowActionType) =>
  Object.fromEntries(Object.keys(defaultActionConfig(type)).map((k) => [k, ""]));

export const defaultTrigger = (): TriggerState => ({
  type: "RecordCreated",
  entityType: "Deal",
  field: "",
  toStatus: "",
  operator: "Equals",
  value: "",
  repeat: "weekly",
  time: "09:00",
  weekday: 1,
  monthDay: 1,
});

export const emptyEditor = (): EditorState => ({
  name: "",
  description: "",
  isActive: true,
  trigger: defaultTrigger(),
  logic: "And",
  conditions: [],
  actions: [{ key: newActionKey(), type: "CreateTask", config: defaultActionConfig("CreateTask") }],
});

export function cronFor(t: Pick<TriggerState, "repeat" | "time" | "weekday" | "monthDay">) {
  const [h, m] = t.time.split(":").map((x) => Number(x) || 0);
  if (t.repeat === "daily") return `${m} ${h} * * *`;
  if (t.repeat === "weekly") return `${m} ${h} * * ${t.weekday}`;
  return `${m} ${h} ${t.monthDay} * *`;
}

/** Reads back the editor's own cron shapes; anything else falls back to weekly Monday 09:00. */
export function parseCron(cron: string | null): Pick<TriggerState, "repeat" | "time" | "weekday" | "monthDay"> {
  const fallback = { repeat: "weekly" as Repeat, time: "09:00", weekday: 1, monthDay: 1 };
  const parts = cron?.trim().split(/\s+/);
  if (!parts || parts.length !== 5) return fallback;
  const [m, h, dom, , dow] = parts;
  if (!/^\d+$/.test(m) || !/^\d+$/.test(h)) return fallback;
  const time = `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
  if (dom === "*" && dow === "*") return { ...fallback, repeat: "daily", time };
  if (dom === "*" && /^\d$/.test(dow)) return { ...fallback, repeat: "weekly", time, weekday: Number(dow) % 7 };
  if (/^\d+$/.test(dom) && dow === "*") return { ...fallback, repeat: "monthly", time, monthDay: Number(dom) };
  return fallback;
}

/** Next run in the viewer's clock (the backend computes the real one in company time on save). */
export function nextRun(t: Pick<TriggerState, "repeat" | "time" | "weekday" | "monthDay">, from = new Date()) {
  const [h, m] = t.time.split(":").map((x) => Number(x) || 0);
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setHours(h, m);
  if (t.repeat === "daily") {
    if (d <= from) d.setDate(d.getDate() + 1);
  } else if (t.repeat === "weekly") {
    let add = (t.weekday - d.getDay() + 7) % 7;
    if (add === 0 && d <= from) add = 7;
    d.setDate(d.getDate() + add);
  } else {
    d.setDate(Math.min(t.monthDay, 28));
    if (d <= from) d.setMonth(d.getMonth() + 1);
  }
  return d;
}

function parseJson(json: string | null | undefined): Record<string, string> {
  if (!json) return {};
  try {
    const v = JSON.parse(json);
    if (!v || typeof v !== "object") return {};
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x == null ? "" : String(x)]));
  } catch {
    return {};
  }
}

export function canonicalEntity(value: string | null | undefined): EntityType {
  const v = (value ?? "").toLowerCase();
  if (v === "contact") return "Contact";
  if (v === "invoice") return "Invoice";
  if (v === "task" || v === "taskitem") return "TaskItem";
  return "Deal";
}

/** Workflow (GET /workflows/{id}) or an AI/template draft -> editor state. */
export function toEditor(w: Workflow | CreateWorkflowRequest): EditorState {
  const isDetail = "id" in w;
  const trig = isDetail ? (w as Workflow).trigger : (w as CreateWorkflowRequest).trigger;
  const cfg = parseJson(trig?.configJson ?? null);
  const groups = (w.conditionGroups ?? []) as { logicOperator: ConditionLogicOperator; conditions?: { field: string; operator: ConditionOperator; value: string | null }[] }[];
  const root = groups[0];
  const actions = [...(w.actions ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  return {
    name: w.name ?? "",
    description: w.description ?? "",
    isActive: w.isActive ?? true,
    trigger: {
      ...defaultTrigger(),
      type: trig?.type ?? "RecordCreated",
      entityType: canonicalEntity(cfg.entityType),
      field: cfg.field ?? "",
      toStatus: cfg.toStatus ?? "",
      operator: (cfg.operator as ConditionOperator) || "Equals",
      value: cfg.value ?? "",
      ...parseCron(trig?.cronExpression ?? null),
    },
    logic: root?.logicOperator ?? "And",
    conditions: (root?.conditions ?? []).map((c) => ({ field: c.field, operator: c.operator, value: c.value ?? "" })),
    actions: actions.map((a) => ({
      key: newActionKey(),
      type: a.type,
      // Saved keys win; a key the save left out was empty (stripped), not the new-action default.
      config: { ...blankConfig(a.type), ...parseJson(a.configJson ?? null) },
    })),
  };
}

/** Editor state -> the create/update body. */
export function toRequest(s: EditorState): CreateWorkflowRequest {
  const t = s.trigger;
  const config: Record<string, string> = { entityType: t.entityType };
  if (t.type === "RecordUpdated" && t.field) config.field = t.field;
  if (t.type === "RecordStatusChanged") {
    config.field = STATUS_FIELD[t.entityType];
    if (t.toStatus) config.toStatus = t.toStatus;
  }
  if (t.type === "FieldValueMatches") {
    config.field = t.field;
    config.operator = t.operator;
    config.value = t.value;
  }
  return {
    name: s.name.trim(),
    description: s.description.trim() || undefined,
    isActive: s.isActive,
    trigger: {
      type: t.type,
      configJson: JSON.stringify(config),
      cronExpression: t.type === "TimeBased" ? cronFor(t) : undefined,
    },
    conditionGroups: s.conditions.length
      ? [{ logicOperator: s.logic, conditions: s.conditions.map((c) => ({ field: c.field, operator: c.operator, value: c.value })) }]
      : [],
    actions: s.actions.map((a, i) => ({ type: a.type, configJson: JSON.stringify(stripEmpty(a.config)), orderIndex: i })),
  };
}

function stripEmpty(config: Record<string, string>) {
  return Object.fromEntries(Object.entries(config).filter(([, v]) => v !== ""));
}

/** What still blocks saving, as message keys. */
export function editorProblems(s: EditorState): string[] {
  const out: string[] = [];
  if (!s.name.trim()) out.push("name");
  if (s.actions.length === 0) out.push("noActions");
  if (s.trigger.type === "FieldValueMatches" && !s.trigger.field) out.push("triggerField");
  if (s.conditions.some((c) => !c.field)) out.push("conditionField");
  for (const a of s.actions) {
    if (a.type === "AssignOwner" && !a.config.userId) out.push("assignUser");
    if (a.type === "UpdateField" && !a.config.field) out.push("updateField");
    if (a.type === "CreateTask" && !a.config.title?.trim()) out.push("taskTitle");
    if (a.type === "SendWhatsAppMessage" && !a.config.message?.trim()) out.push("whatsappText");
    if (a.type === "SendEmail" && !a.config.subject?.trim()) out.push("emailSubject");
    if (a.type === "SendNotification" && !a.config.title?.trim()) out.push("notificationTitle");
  }
  return [...new Set(out)];
}

// ---- Ready-made scenarios (templates) ----

export type TemplateCategory = "sales" | "finance" | "clients" | "team";

export type AutomationTemplate = {
  key: string;
  category: TemplateCategory;
  build: (t: (key: string) => string) => EditorState;
};

const action = (type: WorkflowActionType, config: Record<string, string>): ActionState => ({
  key: newActionKey(),
  type,
  config: { ...defaultActionConfig(type), ...config },
});

const trigger = (patch: Partial<TriggerState>): TriggerState => ({ ...defaultTrigger(), ...patch });

/** t(key) returns the raw (unformatted: texts hold {{tokens}}) text of pages.automation.templates.items.<key>. */
export const TEMPLATES: AutomationTemplate[] = [
  {
    key: "newLead",
    category: "sales",
    build: (t) => ({
      name: t("newLead.title"),
      description: t("newLead.description"),
      isActive: true,
      trigger: trigger({ type: "RecordCreated", entityType: "Deal" }),
      logic: "And",
      conditions: [],
      actions: [action("AssignOwner", { userId: "" }), action("CreateTask", { title: t("newLead.task"), assignTo: "recordOwner" })],
    }),
  },
  {
    key: "paymentReminder",
    category: "finance",
    build: (t) => ({
      name: t("paymentReminder.title"),
      description: t("paymentReminder.description"),
      isActive: true,
      trigger: trigger({ type: "TimeBased", entityType: "Invoice", repeat: "weekly", weekday: 1, time: "09:00" }),
      logic: "And",
      conditions: [
        { field: "Status", operator: "Equals", value: "Overdue" },
        { field: "Amount", operator: "GreaterThan", value: "0" },
      ],
      actions: [action("SendWhatsAppMessage", { message: t("paymentReminder.message") })],
    }),
  },
  {
    key: "dealWon",
    category: "sales",
    build: (t) => ({
      name: t("dealWon.title"),
      description: t("dealWon.description"),
      isActive: true,
      trigger: trigger({ type: "RecordStatusChanged", entityType: "Deal", toStatus: "Won" }),
      logic: "And",
      conditions: [],
      actions: [action("SendNotification", { title: t("dealWon.notification"), body: "{{deal.title}} — {{deal.value}}", userId: "recordOwner" })],
    }),
  },
  {
    key: "onboarding",
    category: "clients",
    build: (t) => ({
      name: t("onboarding.title"),
      description: t("onboarding.description"),
      isActive: true,
      trigger: trigger({ type: "RecordStatusChanged", entityType: "Deal", toStatus: "Won" }),
      logic: "And",
      conditions: [],
      actions: [action("CreateTask", { title: t("onboarding.task"), assignTo: "recordOwner" })],
    }),
  },
  {
    key: "bigDeal",
    category: "sales",
    build: (t) => ({
      name: t("bigDeal.title"),
      description: t("bigDeal.description"),
      isActive: true,
      trigger: trigger({ type: "RecordCreated", entityType: "Deal" }),
      logic: "And",
      conditions: [{ field: "Value", operator: "GreaterThan", value: "10000" }],
      actions: [
        action("SendNotification", { title: t("bigDeal.notification"), body: "{{deal.title}} — {{deal.value}}", userId: "recordOwner" }),
        action("SendEmail", { subject: t("bigDeal.emailSubject"), body: t("bigDeal.emailBody") }),
      ],
    }),
  },
  {
    key: "weeklyPlan",
    category: "team",
    build: (t) => ({
      name: t("weeklyPlan.title"),
      description: t("weeklyPlan.description"),
      isActive: true,
      trigger: trigger({ type: "TimeBased", entityType: "Deal", repeat: "weekly", weekday: 1, time: "09:00" }),
      logic: "And",
      conditions: [],
      actions: [action("CreateTask", { title: t("weeklyPlan.task"), assignTo: "" })],
    }),
  },
  {
    key: "welcome",
    category: "clients",
    build: (t) => ({
      name: t("welcome.title"),
      description: t("welcome.description"),
      isActive: true,
      trigger: trigger({ type: "RecordCreated", entityType: "Contact" }),
      logic: "And",
      conditions: [{ field: "Phone", operator: "IsNotEmpty", value: "" }],
      actions: [
        action("SendWhatsAppMessage", { message: t("welcome.message") }),
        action("SendEmail", { subject: t("welcome.emailSubject"), body: t("welcome.message") }),
      ],
    }),
  },
];
