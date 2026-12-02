"use client";

import { useLocale, useTranslations } from "next-intl";
import { Check, Plus, Trash2, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { User } from "@/types/api";
import type { ConditionOperator, WorkflowTriggerType } from "@/types/enums";
import {
  ENTITY_FIELDS,
  ENTITY_TOKENS,
  ENTITY_TYPES,
  OPERATORS,
  TRIGGER_TYPES,
  cronFor,
  type ActionState,
  type ConditionState,
  type EditorState,
  type EntityType,
  type FieldDef,
  type Repeat,
  type TriggerState,
} from "./automation-model";
import { intlLocale } from "@/lib/chat/format";

export const panelInput =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-2.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";
export const panelSelect = `${panelInput} appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10 font-medium`;
export const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

export function PanelLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2.5 text-sm text-text-secondary">{children}</p>;
}

/** Shows a field's label and, for enum fields, a translated value when one exists. */
export function useFieldText() {
  const t = useTranslations("pages.automation");
  const locale = useLocale();
  const field = (entity: EntityType, key: string) =>
    t.has(`fields.${entity}.${key}`) ? t(`fields.${entity}.${key}`) : key;
  const value = (entity: EntityType, key: string, raw: string) => {
    const def = ENTITY_FIELDS[entity].find((f) => f.key === key);
    if (def?.kind === "number" && raw !== "" && !Number.isNaN(Number(raw))) {
      const n = new Intl.NumberFormat(intlLocale(locale)).format(Number(raw));
      return key === "Value" || key === "Amount" ? `${n} TJS` : n;
    }
    return t.has(`values.${raw}`) ? t(`values.${raw}`) : raw;
  };
  const condition = (entity: EntityType, c: ConditionState) =>
    c.operator === "IsEmpty" || c.operator === "IsNotEmpty"
      ? `${field(entity, c.field)} ${t(`operators.${c.operator}`)}`
      : `${field(entity, c.field)} ${t(`operators.${c.operator}`)} ${value(entity, c.field, c.value)}`;
  return { field, value, condition };
}

/** "{{invoice.amount}}" -> "invoice_amount" (message keys cannot contain dots). */
const tokenKey = (token: string) => token.replace(/[{}\s]/g, "").replace(".", "_");

/** Friendly names for template tokens and a sample text with the tokens filled in, so nobody reads raw {{...}} code. */
function useTokenText() {
  const t = useTranslations("pages.automation.editor");
  const locale = useLocale();
  const label = (token: string) => {
    const k = tokenKey(token);
    return t.has(`tokenLabels.${k}`) ? t(`tokenLabels.${k}`) : token;
  };
  const sample = (key: string) => {
    if (t.has(`tokenSamples.${key}`)) return t(`tokenSamples.${key}`);
    if (key.endsWith("value") || key.endsWith("amount")) return new Intl.NumberFormat(intlLocale(locale)).format(1250);
    if (key.endsWith("dueDate"))
      return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long" }).format(new Date(2026, 11, 15));
    if (key === "invoice_invoiceNumber") return "INV-0042";
    if (key === "contact_phone") return "+992 90 123 45 67";
    return null;
  };
  const preview = (text: string) =>
    text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, name: string) => sample(name.replace(".", "_")) ?? m);
  return { label, preview };
}

function TokenHints({ entity, text, onPick }: { entity: EntityType; text: string; onPick: (token: string) => void }) {
  const t = useTranslations("pages.automation.editor");
  const { label, preview } = useTokenText();
  const hasTokens = /\{\{/.test(text);
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ENTITY_TOKENS[entity].map((tok) => (
          <button
            key={tok}
            type="button"
            onClick={() => onPick(tok)}
            aria-label={t("tokenInsert", { name: label(tok) })}
            title={tok}
            className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-xs text-text-secondary hover:text-text-primary"
          >
            <Plus className="size-3" />
            {label(tok)}
          </button>
        ))}
      </div>
      {hasTokens && (
        <p className="mt-2 rounded-xl bg-surface-elevated px-3 py-2 text-xs whitespace-pre-wrap text-text-secondary">
          <span className="font-medium text-text-primary">{t("tokenPreview")}: </span>
          {preview(text)}
        </p>
      )}
    </>
  );
}

function ValueInput({
  def,
  value,
  onChange,
  label,
}: {
  def: FieldDef | undefined;
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const t = useTranslations("pages.automation");
  if (def?.kind === "enum") {
    return (
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={panelSelect} style={chevron}>
        <option value="">—</option>
        {def.options!.map((o) => (
          <option key={o} value={o}>
            {t.has(`values.${o}`) ? t(`values.${o}`) : o}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      aria-label={label}
      type={def?.kind === "number" ? "number" : "text"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={panelInput}
    />
  );
}

export function TriggerPanel({
  trigger,
  onChange,
  nextRunText,
  zoneText,
}: {
  trigger: TriggerState;
  onChange: (patch: Partial<TriggerState>) => void;
  nextRunText: string | null;
  zoneText: string;
}) {
  const t = useTranslations("pages.automation.editor");
  const ta = useTranslations("pages.automation");
  const fields = ENTITY_FIELDS[trigger.entityType];
  // Invoices don't raise change events, so they only make sense on a schedule.
  const entities = ENTITY_TYPES.filter((e) => trigger.type === "TimeBased" || e !== "Invoice");
  const statusDef = trigger.entityType === "Deal" ? fields.find((f) => f.key === "Stage") : fields.find((f) => f.key === "Status");

  return (
    <div className="space-y-4">
      <div>
        <PanelLabel>{t("event")}</PanelLabel>
        <div className="space-y-2.5">
          {TRIGGER_TYPES.map((type: WorkflowTriggerType) => {
            const active = trigger.type === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    type,
                    entityType: type !== "TimeBased" && trigger.entityType === "Invoice" ? "Deal" : trigger.entityType,
                  })
                }
                className={cn(
                  "flex h-9 w-full items-center gap-3 rounded-xl border px-4 text-left text-sm font-medium transition-colors",
                  active
                    ? "border-accent-primary/40 bg-selected text-accent-text"
                    : "border-border-subtle bg-surface text-text-primary hover:bg-surface-elevated"
                )}
              >
                <Zap className="size-4 shrink-0" />
                <span className="flex-1">{ta(`triggers.${type}.title`)}</span>
                {active && <Check className="size-4" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <PanelLabel>{t("recordType")}</PanelLabel>
        <select
          aria-label={t("recordType")}
          value={trigger.entityType}
          onChange={(e) => onChange({ entityType: e.target.value as EntityType, field: "", toStatus: "" })}
          className={panelSelect}
          style={chevron}
        >
          {entities.map((e) => (
            <option key={e} value={e}>
              {ta(`entities.${e}`)}
            </option>
          ))}
        </select>
        {trigger.type === "TimeBased" && <p className="mt-2 text-xs text-text-tertiary">{t("forEachRecord")}</p>}
      </div>

      {trigger.type === "RecordUpdated" && (
        <div>
          <PanelLabel>{t("watchField")}</PanelLabel>
          <select aria-label={t("watchField")} value={trigger.field} onChange={(e) => onChange({ field: e.target.value })} className={panelSelect} style={chevron}>
            <option value="">{t("anyField")}</option>
            {fields.map((f) => (
              <option key={f.key} value={f.key}>
                {ta.has(`fields.${trigger.entityType}.${f.key}`) ? ta(`fields.${trigger.entityType}.${f.key}`) : f.key}
              </option>
            ))}
          </select>
        </div>
      )}

      {trigger.type === "RecordStatusChanged" && statusDef && (
        <div>
          <PanelLabel>{t("toStatus")}</PanelLabel>
          <ValueInput def={statusDef} value={trigger.toStatus} onChange={(v) => onChange({ toStatus: v })} label={t("toStatus")} />
        </div>
      )}

      {trigger.type === "FieldValueMatches" && (
        <div className="space-y-3">
          <PanelLabel>{t("matchRule")}</PanelLabel>
          <select aria-label={t("field")} value={trigger.field} onChange={(e) => onChange({ field: e.target.value })} className={panelSelect} style={chevron}>
            <option value="">{t("pickField")}</option>
            {fields.map((f) => (
              <option key={f.key} value={f.key}>
                {ta.has(`fields.${trigger.entityType}.${f.key}`) ? ta(`fields.${trigger.entityType}.${f.key}`) : f.key}
              </option>
            ))}
          </select>
          <select
            aria-label={t("operator")}
            value={trigger.operator}
            onChange={(e) => onChange({ operator: e.target.value as ConditionOperator })}
            className={panelSelect}
            style={chevron}
          >
            {OPERATORS.map((o) => (
              <option key={o} value={o}>
                {ta(`operators.${o}`)}
              </option>
            ))}
          </select>
          <ValueInput def={fields.find((f) => f.key === trigger.field)} value={trigger.value} onChange={(v) => onChange({ value: v })} label={t("value")} />
        </div>
      )}

      {trigger.type === "TimeBased" && (
        <>
          <div>
            <PanelLabel>{t("repeat")}</PanelLabel>
            <select
              aria-label={t("repeat")}
              value={trigger.repeat}
              onChange={(e) => onChange({ repeat: e.target.value as Repeat })}
              className={panelSelect}
              style={chevron}
            >
              {(["daily", "weekly", "monthly"] as Repeat[]).map((r) => (
                <option key={r} value={r}>
                  {t(`repeats.${r}`)}
                </option>
              ))}
            </select>
          </div>
          {trigger.repeat === "weekly" && (
            <div>
              <PanelLabel>{t("weekday")}</PanelLabel>
              <select
                aria-label={t("weekday")}
                value={trigger.weekday}
                onChange={(e) => onChange({ weekday: Number(e.target.value) })}
                className={panelSelect}
                style={chevron}
              >
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <option key={d} value={d}>
                    {t(`weekdays.${d}`)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {trigger.repeat === "monthly" && (
            <div>
              <PanelLabel>{t("monthDay")}</PanelLabel>
              <input
                type="number"
                min={1}
                max={28}
                aria-label={t("monthDay")}
                value={trigger.monthDay}
                onChange={(e) => onChange({ monthDay: Math.min(28, Math.max(1, Number(e.target.value) || 1)) })}
                className={panelInput}
              />
            </div>
          )}
          <div>
            <PanelLabel>{t("time", { zone: zoneText })}</PanelLabel>
            <input type="time" aria-label={t("timeLabel")} value={trigger.time} onChange={(e) => onChange({ time: e.target.value || "09:00" })} className={panelInput} />
            <p className="mt-2 font-mono text-xs tracking-widest text-text-secondary">{cronFor(trigger)}</p>
            {nextRunText && <p className="mt-3 text-xs text-warning">{t("nextRun", { when: nextRunText })}</p>}
          </div>
        </>
      )}
    </div>
  );
}

export function ConditionsPanel({
  state,
  onChange,
}: {
  state: EditorState;
  onChange: (patch: Partial<EditorState>) => void;
}) {
  const t = useTranslations("pages.automation.editor");
  const ta = useTranslations("pages.automation");
  const entity = state.trigger.entityType;
  const fields = ENTITY_FIELDS[entity];
  const update = (i: number, patch: Partial<ConditionState>) =>
    onChange({ conditions: state.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <div className="space-y-5">
      <div>
        <PanelLabel>{t("logic")}</PanelLabel>
        <div className="inline-flex rounded-xl border border-border-subtle p-1">
          {(["And", "Or"] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={state.logic === l}
              onClick={() => onChange({ logic: l })}
              className={cn("rounded-lg px-4 py-1.5 text-sm", state.logic === l ? "bg-surface-elevated font-semibold text-text-primary" : "text-text-secondary")}
            >
              {t(`logics.${l}`)}
            </button>
          ))}
        </div>
      </div>

      {state.conditions.map((c, i) => (
        <div key={i} className="space-y-2.5 rounded-xl border border-border-subtle bg-background/30 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-tertiary">{t("conditionN", { n: i + 1 })}</span>
            <button
              type="button"
              aria-label={t("removeCondition")}
              onClick={() => onChange({ conditions: state.conditions.filter((_, j) => j !== i) })}
              className="text-text-tertiary hover:text-danger"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <select aria-label={t("field")} value={c.field} onChange={(e) => update(i, { field: e.target.value, value: "" })} className={panelSelect} style={chevron}>
            <option value="">{t("pickField")}</option>
            {fields.map((f) => (
              <option key={f.key} value={f.key}>
                {ta.has(`fields.${entity}.${f.key}`) ? ta(`fields.${entity}.${f.key}`) : f.key}
              </option>
            ))}
          </select>
          <select
            aria-label={t("operator")}
            value={c.operator}
            onChange={(e) => update(i, { operator: e.target.value as ConditionOperator })}
            className={panelSelect}
            style={chevron}
          >
            {OPERATORS.map((o) => (
              <option key={o} value={o}>
                {ta(`operators.${o}`)}
              </option>
            ))}
          </select>
          {c.operator !== "IsEmpty" && c.operator !== "IsNotEmpty" && (
            <ValueInput def={fields.find((f) => f.key === c.field)} value={c.value} onChange={(v) => update(i, { value: v })} label={t("value")} />
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={() => onChange({ conditions: [...state.conditions, { field: "", operator: "Equals", value: "" }] })}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-subtle text-sm font-medium text-text-secondary hover:text-text-primary"
      >
        <Plus className="size-4" />
        {t("addCondition")}
      </button>
    </div>
  );
}

export function ActionPanel({
  action,
  entity,
  users,
  onChange,
  onRemove,
}: {
  action: ActionState;
  entity: EntityType;
  users: User[];
  onChange: (config: Record<string, string>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("pages.automation.editor");
  const ta = useTranslations("pages.automation");
  const c = action.config;
  const set = (key: string, value: string) => onChange({ ...c, [key]: value });
  const append = (key: string) => (tok: string) => set(key, `${c[key] ?? ""}${c[key] ? " " : ""}${tok}`);

  const text = (key: string, label: string, multiline = false) => (
    <div>
      <PanelLabel>{label}</PanelLabel>
      {multiline ? (
        <textarea
          aria-label={label}
          value={c[key] ?? ""}
          onChange={(e) => set(key, e.target.value)}
          className={`${panelInput} h-28 resize-y py-3`}
        />
      ) : (
        <input aria-label={label} value={c[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={panelInput} />
      )}
      <TokenHints entity={entity} text={c[key] ?? ""} onPick={append(key)} />
    </div>
  );

  const userSelect = (key: string, label: string, opts: { owner?: boolean; none?: boolean }) => (
    <div>
      <PanelLabel>{label}</PanelLabel>
      <select aria-label={label} value={c[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={panelSelect} style={chevron}>
        {opts.none && <option value="">{t("nobody")}</option>}
        {!opts.none && !opts.owner && <option value="">{t("pickUser")}</option>}
        {opts.owner && <option value="recordOwner">{t("recordOwner")}</option>}
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-5">
      {action.type === "CreateTask" && (
        <>
          {text("title", t("taskTitle"))}
          {text("description", t("description"), true)}
          {userSelect("assignTo", t("assignee"), { owner: true, none: true })}
        </>
      )}
      {action.type === "SendNotification" && (
        <>
          {userSelect("userId", t("recipient"), { owner: true })}
          {text("title", t("notificationTitle"))}
          {text("body", t("text"), true)}
        </>
      )}
      {action.type === "SendEmail" && (
        <>
          <p className="text-xs text-text-tertiary">{t("emailHint")}</p>
          {text("subject", t("subject"))}
          {text("body", t("text"), true)}
        </>
      )}
      {action.type === "SendWhatsAppMessage" && (
        <>
          <p className="text-xs text-text-tertiary">{t("whatsappHint")}</p>
          {text("message", t("message"), true)}
        </>
      )}
      {action.type === "UpdateField" && (
        <>
          <div>
            <PanelLabel>{t("field")}</PanelLabel>
            <select aria-label={t("field")} value={c.field ?? ""} onChange={(e) => onChange({ ...c, field: e.target.value, value: "" })} className={panelSelect} style={chevron}>
              <option value="">{t("pickField")}</option>
              {ENTITY_FIELDS[entity].map((f) => (
                <option key={f.key} value={f.key}>
                  {ta.has(`fields.${entity}.${f.key}`) ? ta(`fields.${entity}.${f.key}`) : f.key}
                </option>
              ))}
            </select>
          </div>
          <div>
            <PanelLabel>{t("newValue")}</PanelLabel>
            <ValueInput def={ENTITY_FIELDS[entity].find((f) => f.key === c.field)} value={c.value ?? ""} onChange={(v) => set("value", v)} label={t("newValue")} />
          </div>
        </>
      )}
      {action.type === "AssignOwner" && userSelect("userId", t("manager"), {})}

      <button
        type="button"
        onClick={onRemove}
        className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
      >
        <Trash2 className="size-4" />
        {t("removeAction")}
      </button>
    </div>
  );
}
