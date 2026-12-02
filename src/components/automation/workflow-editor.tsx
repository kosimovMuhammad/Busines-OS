"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bell,
  CircleAlert,
  CircleCheck,
  Diamond,
  GripVertical,
  History,
  Loader2,
  Play,
  Plus,
  Save,
  Sparkles,
  Zap,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useAiDraftWorkflowMutation,
  useCreateWorkflowMutation,
  useGetWorkflowQuery,
  useTestWorkflowMutation,
  useUpdateWorkflowMutation,
} from "@/lib/api/workflows.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetCompanyQuery } from "@/lib/api/company.api";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { chatErrorInfo } from "@/lib/chat/errors";
import { cn } from "@/lib/utils";
import type { WorkflowTestResult } from "@/types/api";
import type { WorkflowActionType } from "@/types/enums";
import {
  ACTION_TYPES,
  TEMPLATES,
  cronFor,
  defaultActionConfig,
  editorProblems,
  emptyEditor,
  newActionKey,
  nextRun,
  toEditor,
  toRequest,
  type EditorState,
  type TriggerState,
} from "./automation-model";
import { ACTION_ICONS } from "./automation-ui";
import { ActionPanel, ConditionsPanel, TriggerPanel, useFieldText } from "./editor-panels";
import { AutoToggle } from "./automation-list";
import { WorkflowHistoryDialog } from "./workflow-history-dialog";
import { intlLocale } from "@/lib/chat/format";

type Selection = { kind: "trigger" } | { kind: "conditions" } | { kind: "action"; key: string };

/** "Душанбе (UTC+5)" for an IANA zone. */
function zoneLabel(tz: string, cityName: (city: string) => string) {
  let offset = "";
  try {
    offset =
      new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")
        ?.value.replace("GMT", "UTC") ?? "";
  } catch {
    offset = "";
  }
  const name = cityName(tz.split("/").pop()!.replace(/_/g, " "));
  return offset ? `${name} (${offset})` : name;
}

function NodeCard({
  selected,
  onSelect,
  icon: Icon,
  label,
  tone,
  title,
  subtitle,
  menu,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: typeof Zap;
  label: string;
  tone: "violet" | "amber" | "teal";
  title: string;
  subtitle: string;
  menu?: React.ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect()}
      className={cn(
        "relative w-full cursor-pointer rounded-[10px] border bg-surface px-6 py-6 text-left transition-colors",
        selected ? "border-accent-primary shadow-[0_0_0_1px_var(--accent-primary)]" : "border-border-subtle hover:border-border-glow"
      )}
    >
      <p
        className={cn(
          "flex items-center gap-2 text-[12px] font-medium",
          tone === "violet" ? "text-accent-text" : tone === "amber" ? "text-warning" : "text-ai-teal"
        )}
      >
        <Icon className="size-4" />
        {label}
      </p>
      <p className="mt-3 text-[14px] font-semibold text-text-primary">{title}</p>
      <p className="mt-2 truncate text-sm text-text-secondary">{subtitle}</p>
      {menu && <div className="absolute top-5 right-5">{menu}</div>}
    </div>
  );
}

function Connector({ onAdd, label }: { onAdd: (type: WorkflowActionType | "condition") => void; label: string; }) {
  const t = useTranslations("pages.automation");
  return (
    <div className="flex flex-col items-center">
      <span className="h-4 w-px bg-border-subtle" />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={label}
          className="flex size-6 items-center justify-center rounded-full border border-border-subtle bg-surface text-text-tertiary hover:text-text-primary"
        >
          <Plus className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center">
          <DropdownMenuItem onClick={() => onAdd("condition")}>
            <Diamond className="text-warning" />
            {t("editor.addCondition")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {ACTION_TYPES.map((type) => {
            const Icon = ACTION_ICONS[type];
            return (
              <DropdownMenuItem key={type} onClick={() => onAdd(type)}>
                <Icon />
                {t(`actions.${type}.title`)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="h-4 w-px bg-border-subtle" />
    </div>
  );
}

export function WorkflowEditor({ workflowId }: { workflowId?: string }) {
  const t = useTranslations("pages.automation.editor");
  const ta = useTranslations("pages.automation");
  const ti = useTranslations("pages.automation.templates.items");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ft = useFieldText();
  const aiEnabled = useAiFeatureEnabled();

  const { data: workflow, isLoading, isError } = useGetWorkflowQuery(workflowId ?? "", { skip: !workflowId });
  const { data: users = [] } = useGetUsersQuery();
  const { data: company } = useGetCompanyQuery();
  const [createWorkflow, { isLoading: creating }] = useCreateWorkflowMutation();
  const [updateWorkflow, { isLoading: updating }] = useUpdateWorkflowMutation();
  const [testWorkflow, { isLoading: testing }] = useTestWorkflowMutation();
  const [aiDraft, { isLoading: drafting }] = useAiDraftWorkflowMutation();

  const [state, setState] = useState<EditorState | null>(null);
  const [savedJson, setSavedJson] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>({ kind: "trigger" });
  const [showProblems, setShowProblems] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [testResult, setTestResult] = useState<WorkflowTestResult | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);

  // First data in -> editor state (adjusting state during render, not in an effect).
  if (state === null) {
    if (workflowId && workflow) {
      const s = toEditor(workflow);
      setState(s);
      setSavedJson(JSON.stringify(toRequest(s)));
    } else if (!workflowId) {
      const tpl = TEMPLATES.find((x) => x.key === searchParams.get("template"));
      setState(tpl ? tpl.build((k) => String(ti.raw(k))) : emptyEditor());
    }
  }

  const dirty = state ? JSON.stringify(toRequest(state)) !== savedJson : false;
  const problems = useMemo(() => (state ? editorProblems(state) : []), [state]);
  const zone = company?.timezone ?? "Asia/Dushanbe";
  const zoneText = zoneLabel(zone, (city) => (ta.has(`cities.${city}`) ? ta(`cities.${city}`) : city));

  if (workflowId && isError) {
    return (
      <div className="rounded-[10px] border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
        {t("loadFailed")}{" "}
        <Link href="/automation" className="font-medium underline">
          {t("back")}
        </Link>
      </div>
    );
  }
  if (!state || (workflowId && isLoading)) return <Skeleton className="h-[40rem] w-full rounded-[10px]" />;

  const patch = (p: Partial<EditorState>) => setState((s) => (s ? { ...s, ...p } : s));
  const patchTrigger = (p: Partial<TriggerState>) => setState((s) => (s ? { ...s, trigger: { ...s.trigger, ...p } } : s));
  const entity = state.trigger.entityType;

  const addAt = (index: number, type: WorkflowActionType | "condition") => {
    if (type === "condition") {
      if (state.conditions.length === 0) patch({ conditions: [{ field: "", operator: "Equals", value: "" }] });
      setSelection({ kind: "conditions" });
      return;
    }
    const a = { key: newActionKey(), type, config: defaultActionConfig(type) };
    const actions = [...state.actions];
    actions.splice(index, 0, a);
    patch({ actions });
    setSelection({ kind: "action", key: a.key });
  };

  const move = (key: string, dir: -1 | 1) => {
    const i = state.actions.findIndex((a) => a.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= state.actions.length) return;
    const actions = [...state.actions];
    [actions[i], actions[j]] = [actions[j], actions[i]];
    patch({ actions });
  };

  const removeAction = (key: string) => {
    patch({ actions: state.actions.filter((a) => a.key !== key) });
    setSelection({ kind: "trigger" });
  };

  const save = async () => {
    setShowProblems(true);
    if (problems.length > 0) {
      toast.error(t("fixProblems"));
      return;
    }
    const body = toRequest(state);
    try {
      if (workflowId) {
        await updateWorkflow({ id: workflowId, body }).unwrap();
        setSavedJson(JSON.stringify(body));
        toast.success(t("saved"));
      } else {
        const created = await createWorkflow(body).unwrap();
        setSavedJson(JSON.stringify(body));
        toast.success(t("created"));
        router.replace(`/automation/${created.id}`);
      }
      setShowProblems(false);
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const runTest = async () => {
    if (!workflowId) return;
    try {
      setTestResult(await testWorkflow(workflowId).unwrap());
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const runAi = async () => {
    setAiError(null);
    try {
      const draft = await aiDraft({ prompt: aiPrompt.trim() }).unwrap();
      const next = toEditor(draft);
      setState({ ...next, isActive: state.isActive });
      setSelection({ kind: "trigger" });
      setAiOpen(false);
      setAiPrompt("");
      toast.success(t("ai.applied"));
    } catch (err) {
      const { status, code } = chatErrorInfo(err);
      setAiError(status === 403 ? t("ai.noPlan") : code === "ai_draft_invalid" ? t("ai.invalid") : t("ai.failed"));
    }
  };

  // Trigger node texts
  const tr = state.trigger;
  const scheduleText =
    tr.repeat === "daily"
      ? t("schedule.daily", { time: tr.time })
      : tr.repeat === "weekly"
        ? t("schedule.weekly", { day: t(`weekdays.${tr.weekday}`), time: tr.time })
        : t("schedule.monthly", { day: tr.monthDay, time: tr.time });
  const triggerSubtitle =
    tr.type === "TimeBased"
      ? `${scheduleText} · ${ta(`entities.${entity}`)}`
      : tr.type === "RecordCreated"
        ? `${ta(`entities.${entity}`)} · ${t("anySource")}`
        : tr.type === "RecordUpdated"
          ? `${ta(`entities.${entity}`)} · ${tr.field ? ft.field(entity, tr.field) : t("anyField")}`
          : tr.type === "RecordStatusChanged"
            ? `${ta(`entities.${entity}`)} · ${tr.toStatus ? `→ ${ft.value(entity, "Status", tr.toStatus)}` : t("anyStatus")}`
            : `${ta(`entities.${entity}`)} · ${tr.field ? ft.condition(entity, { field: tr.field, operator: tr.operator, value: tr.value }) : t("pickField")}`;

  const userName = (id: string | undefined) =>
    !id ? t("nobody") : id === "recordOwner" ? t("recordOwner") : (users.find((u) => u.id === id)?.name ?? t("pickUser"));
  const actionSubtitle = (type: WorkflowActionType, c: Record<string, string>) => {
    switch (type) {
      case "CreateTask":
        return `${c.title || t("noTitle")} · ${userName(c.assignTo)}`;
      case "SendNotification":
        return `${userName(c.userId)} · ${c.title || t("noTitle")}`;
      case "SendEmail":
        return `${t("toClient")} · ${c.subject || t("noTitle")}`;
      case "SendWhatsAppMessage":
        return `${t("toClient")} · ${c.message || t("noText")}`;
      case "UpdateField":
        return c.field ? `${ft.field(entity, c.field)} → ${ft.value(entity, c.field, c.value ?? "")}` : t("pickField");
      case "AssignOwner":
        return c.userId ? userName(c.userId) : t("pickUser");
      case "CreateDeal":
        return c.title || t("noTitle");
    }
  };

  const nextRunText = (() => {
    if (tr.type !== "TimeBased") return null;
    const savedCron = workflow?.trigger?.cronExpression;
    const iso = !dirty && savedCron === cronFor(tr) && workflow?.trigger?.nextRunAtUtc ? workflow.trigger.nextRunAtUtc : null;
    const date = iso ? new Date(iso) : nextRun(tr);
    return new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: "short",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: iso ? zone : undefined,
    }).format(date);
  })();

  const selectedAction = selection.kind === "action" ? state.actions.find((a) => a.key === selection.key) : undefined;
  const panelTitle =
    selection.kind === "trigger" ? t("panel.trigger") : selection.kind === "conditions" ? t("panel.conditions") : t("panel.action");
  const saving = creating || updating;
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
  const creator = workflow ? users.find((u) => u.id === workflow.createdBy)?.name : undefined;

  return (
    <div className="space-y-5">
      <Link href="/automation" className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
        <ArrowLeft className="size-4" />
        {t("back")}
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-border-subtle pb-8">
        <div className="min-w-0 flex-1 space-y-2">
          <input
            value={state.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder={t("newTitle")}
            aria-label={t("name")}
            className={cn(
              "w-full bg-transparent text-3xl font-bold tracking-tight text-text-primary placeholder:text-text-primary focus:outline-none",
              showProblems && !state.name.trim() && "placeholder:text-danger"
            )}
          />
          <input
            value={state.description}
            onChange={(e) => patch({ description: e.target.value })}
            placeholder={t("descriptionPlaceholder")}
            aria-label={t("description")}
            className="w-full bg-transparent text-[13px] text-text-secondary placeholder:text-text-secondary focus:outline-none"
          />
          <p className={cn("pt-2 text-sm", dirty ? "text-warning" : "text-text-secondary")}>
            {!workflowId && !savedJson ? t("notSaved") : dirty ? t("unsaved") : t("allSaved")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <AutoToggle checked={state.isActive} onChange={() => patch({ isActive: !state.isActive })} label={t("active")} />
          <button
            type="button"
            onClick={runTest}
            disabled={!workflowId || dirty || testing}
            title={!workflowId || dirty ? t("saveFirst") : undefined}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border-subtle px-5 text-[13px] font-semibold text-text-primary hover:bg-surface-elevated disabled:opacity-50"
          >
            {testing ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {t("test")}
          </button>
          {workflowId && (
            <button
              type="button"
              aria-label={t("history")}
              onClick={() => setHistoryOpen(true)}
              className="flex size-12 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
            >
              <History className="size-5" />
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || (!dirty && !!savedJson)}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent-primary px-5 text-[13px] font-medium text-primary-foreground hover:bg-accent-hover disabled:opacity-50 disabled:shadow-none"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {t("save")}
          </button>
        </div>
      </header>

      {showProblems && problems.length > 0 && (
        <ul className="space-y-1 rounded-[10px] border border-warning/30 bg-warning-bg px-5 py-3 text-sm text-warning">
          {problems.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <CircleAlert className="size-4" />
              {t(`problems.${p}`)}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 overflow-hidden rounded-[10px] border border-border-subtle lg:grid-cols-[1fr_23rem]">
        <div className="auto-lattice flex flex-col items-center px-6 py-10">
          <div className="flex w-full max-w-xl flex-col items-stretch">
            <NodeCard
              selected={selection.kind === "trigger"}
              onSelect={() => setSelection({ kind: "trigger" })}
              icon={Zap}
              label={t("when")}
              tone="violet"
              title={ta(`triggers.${tr.type}.title`)}
              subtitle={triggerSubtitle}
            />
            <Connector label={t("addStep")} onAdd={(type) => addAt(0, type)} />

            {state.conditions.length > 0 && (
              <>
                <NodeCard
                  selected={selection.kind === "conditions"}
                  onSelect={() => setSelection({ kind: "conditions" })}
                  icon={Diamond}
                  label={t("if")}
                  tone="amber"
                  title={state.conditions[0].field ? ft.condition(entity, state.conditions[0]) : t("pickField")}
                  subtitle={
                    state.conditions.length > 1
                      ? state.conditions
                          .slice(1)
                          .map((c) => `${t(`logics.${state.logic}`)} ${c.field ? ft.condition(entity, c) : "…"}`)
                          .join(" · ")
                      : t("onlyCondition")
                  }
                />
                <Connector label={t("addStep")} onAdd={(type) => addAt(0, type)} />
              </>
            )}

            {state.actions.map((a, i) => {
              const Icon = ACTION_ICONS[a.type];
              return (
                <div key={a.key} className="flex flex-col items-stretch">
                  <NodeCard
                    selected={selection.kind === "action" && selection.key === a.key}
                    onSelect={() => setSelection({ kind: "action", key: a.key })}
                    icon={Icon}
                    label={`${t("then")} · ${i + 1}`}
                    tone="teal"
                    title={ta(`actions.${a.type}.title`)}
                    subtitle={actionSubtitle(a.type, a.config)}
                    menu={
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={t("actionMenu")}
                          onClick={(e) => e.stopPropagation()}
                          className="flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-elevated hover:text-text-primary"
                        >
                          <GripVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem disabled={i === 0} onClick={() => move(a.key, -1)}>
                            {t("moveUp")}
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={i === state.actions.length - 1} onClick={() => move(a.key, 1)}>
                            {t("moveDown")}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onClick={() => removeAction(a.key)}>
                            {t("removeAction")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
                  <Connector label={t("addStep")} onAdd={(type) => addAt(i + 1, type)} />
                </div>
              );
            })}

            <div className="flex justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex h-9 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 text-[13px] font-semibold text-text-primary hover:bg-surface-elevated">
                  <Plus className="size-4" />
                  {t("addAction")}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center">
                  {ACTION_TYPES.map((type) => {
                    const Icon = ACTION_ICONS[type];
                    return (
                      <DropdownMenuItem key={type} onClick={() => addAt(state.actions.length, type)}>
                        <Icon />
                        {ta(`actions.${type}.title`)}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* AI is a Pro feature: on Free/Starter the helper is not shown at all. */}
            {aiEnabled ? (
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="mx-auto mt-14 mb-6 flex items-center gap-2 text-[13px] font-semibold text-warning hover:underline"
              >
                <Sparkles className="size-5" />
                {t("ai.button")}
              </button>
            ) : (
              <div className="mb-6" />
            )}
          </div>
        </div>

        <aside className="border-t border-border-subtle bg-surface p-6 lg:border-t-0 lg:border-l">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-text-primary">{panelTitle}</h2>
            <Bell className="size-4 text-text-tertiary" />
          </div>
          {selection.kind === "trigger" && (
            <TriggerPanel trigger={tr} onChange={patchTrigger} nextRunText={nextRunText} zoneText={zoneText} />
          )}
          {selection.kind === "conditions" && <ConditionsPanel state={state} onChange={patch} />}
          {selectedAction && (
            <ActionPanel
              action={selectedAction}
              entity={entity}
              users={users}
              onChange={(config) =>
                patch({ actions: state.actions.map((a) => (a.key === selectedAction.key ? { ...a, config } : a)) })
              }
              onRemove={() => removeAction(selectedAction.key)}
            />
          )}

          {workflow && (
            <div className="mt-8 space-y-2 border-t border-border-subtle pt-6 text-sm text-text-secondary">
              {creator && <p>{t("createdBy", { name: creator })}</p>}
              <p>{t("createdAt", { date: dateFmt.format(new Date(workflow.createdAt)) })}</p>
              <p>{t("updatedAt", { date: dateFmt.format(new Date(workflow.updatedAt)) })}</p>
            </div>
          )}
        </aside>
      </div>

      {workflowId && (
        <WorkflowHistoryDialog
          workflow={historyOpen ? { id: workflowId, name: state.name } : null}
          onOpenChange={(open) => !open && setHistoryOpen(false)}
        />
      )}

      <Dialog open={!!testResult} onOpenChange={(open) => !open && setTestResult(null)}>
        <DialogContent className="gap-0 rounded-[10px] border border-border-subtle bg-surface p-0 sm:max-w-xl">
          <div className="p-7">
            <DialogTitle className="text-xl font-bold text-text-primary">{t("testResult.title")}</DialogTitle>
            <DialogDescription className="mt-2 text-sm text-text-secondary">{t("testResult.dry")}</DialogDescription>
            {testResult && (
              <div className="mt-5 space-y-4">
                <p className="text-[13px] text-text-primary">
                  {testResult.recordLabel
                    ? t("testResult.record", { entity: ta(`entities.${testResult.entityType ?? "Deal"}`), name: testResult.recordLabel })
                    : t("testResult.noRecord")}
                </p>
                <p className={cn("flex items-center gap-2 text-sm font-medium", testResult.conditionsPassed ? "text-ai-teal" : "text-warning")}>
                  {testResult.conditionsPassed ? <CircleCheck className="size-4" /> : <CircleAlert className="size-4" />}
                  {testResult.conditionsPassed ? t("testResult.passed") : t("testResult.notPassed")}
                </p>
                <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                  {testResult.actions.map((a, i) => {
                    const Icon = ACTION_ICONS[a.type];
                    return (
                      <li key={i} className="flex items-start gap-3 px-4 py-3">
                        <Icon className="mt-0.5 size-4 shrink-0 text-ai-teal" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-text-primary">{ta(`actions.${a.type}.title`)}</p>
                          {a.summary && <p className="truncate text-xs text-text-secondary">{a.summary}</p>}
                          {a.problem && <p className="text-xs text-danger">{t(`testResult.problems.${a.problem}`)}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="gap-0 rounded-[10px] border border-border-subtle bg-surface p-0 sm:max-w-xl">
          <div className="space-y-4 p-7">
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-text-primary">
              <Sparkles className="size-5 text-warning" />
              {t("ai.title")}
            </DialogTitle>
            <DialogDescription className="text-sm text-text-secondary">{t("ai.text")}</DialogDescription>
            <textarea
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={t("ai.placeholder")}
              aria-label={t("ai.title")}
              className="h-32 w-full resize-none rounded-md border border-border-strong bg-surface p-4 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
            />
            {aiError && <p className="text-sm text-danger">{aiError}</p>}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={runAi}
                disabled={drafting || !aiPrompt.trim()}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {drafting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                {t("ai.generate")}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
