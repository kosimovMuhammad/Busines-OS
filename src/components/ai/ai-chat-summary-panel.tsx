"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CalendarDays, Check, Plus } from "lucide-react";
import { useSummarizeConversationMutation } from "@/lib/api/ai.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useCreateTaskMutation } from "@/lib/api/tasks.api";
import { useCreateMeetingMutation } from "@/lib/api/calendar.api";
import { useCan } from "@/lib/hooks/usePermissions";
import { chatErrorInfo } from "@/lib/chat/errors";
import { cn } from "@/lib/utils";
import type { ConversationDto } from "@/lib/chat/types";
import type { AiConversationSummary } from "@/types/api";
import { channelName } from "./ai-conversation-picker";
import { AiMark } from "./ai-tools";
import { AiCard, AiError, AiLabel, AiPrimaryButton, aiSelectChevron, aiSelectClass } from "./ai-ui";
import { intlLocale } from "@/lib/chat/format";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; summary: AiConversationSummary }
  | { kind: "error"; message: string };

/** Follow-up meeting: 10:00-10:30 local time on the suggested day. */
export function followUpSlot(date: string) {
  const start = new Date(date);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

const SENTIMENT_LEVEL: Record<AiConversationSummary["sentiment"], number> = { Negative: 0.2, Neutral: 0.5, Positive: 0.8 };
const SENTIMENT_COLOR: Record<AiConversationSummary["sentiment"], string> = {
  Negative: "var(--danger)",
  Neutral: "var(--warning)",
  Positive: "var(--ai-teal)",
};

function SentimentGauge({ sentiment, label }: { sentiment: AiConversationSummary["sentiment"]; label: string }) {
  const level = SENTIMENT_LEVEL[sentiment];
  const color = SENTIMENT_COLOR[sentiment];
  // Half circle, radius 40: length = pi * 40.
  const length = Math.PI * 40;
  return (
    <div className="flex shrink-0 flex-col items-center">
      <svg viewBox="0 0 100 56" className="w-24" aria-hidden>
        <path d="M10 50a40 40 0 0 1 80 0" fill="none" stroke="var(--surface-elevated)" strokeWidth="8" strokeLinecap="round" />
        <path
          d="M10 50a40 40 0 0 1 80 0"
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${length * level} ${length}`}
        />
      </svg>
      <span
        className="-mt-2 rounded-full px-2.5 py-0.5 text-sm font-medium"
        style={{ color, backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` }}
      >
        {label}
      </span>
    </div>
  );
}

export function AiChatSummaryPanel() {
  const t = useTranslations("pages.ai.hub.summary");
  const locale = useLocale();
  const canCreateTask = useCan("tasks", "create");
  const canCreateMeeting = useCan("calendar", "create");
  const { data: page } = useGetConversationsQuery({ limit: 50 });
  const [clientKey, setClientKey] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [createdTasks, setCreatedTasks] = useState<Set<number>>(new Set());
  const [meetingAdded, setMeetingAdded] = useState(false);
  const [summarize] = useSummarizeConversationMutation();
  const [createTask, { isLoading: creatingTask }] = useCreateTaskMutation();
  const [createMeeting, { isLoading: creatingMeeting }] = useCreateMeetingMutation();

  // One client = one contact (all its channels) or, for an unlinked chat, the chat itself.
  const clients = useMemo(() => {
    const map = new Map<string, { key: string; name: string; chats: ConversationDto[] }>();
    for (const c of page?.items ?? []) {
      const key = c.contactId ?? c.id;
      const entry = map.get(key) ?? { key, name: c.displayName, chats: [] };
      entry.chats.push(c);
      map.set(key, entry);
    }
    return [...map.values()];
  }, [page]);

  const client = clients.find((c) => c.key === clientKey) ?? clients[0];
  const chat = client?.chats.find((c) => c.id === conversationId) ?? client?.chats[0];

  const reset = () => {
    setState({ kind: "idle" });
    setCreatedTasks(new Set());
    setMeetingAdded(false);
  };

  const run = async () => {
    if (!chat) return;
    reset();
    setState({ kind: "loading" });
    try {
      const summary = await summarize({ conversationId: chat.id }).unwrap();
      setState({ kind: "done", summary });
    } catch (err) {
      const { code, status } = chatErrorInfo(err);
      setState({
        kind: "error",
        message: code === "nothing_to_summarize" ? t("nothing") : status === 429 ? t("rateLimited") : t("failed"),
      });
    }
  };

  const addTask = async (index: number, title: string, summary: AiConversationSummary) => {
    try {
      await createTask({ title, contactId: summary.contactId ?? undefined, dueDate: summary.followUpDate ?? undefined }).unwrap();
      setCreatedTasks((prev) => new Set(prev).add(index));
      toast.success(t("taskCreated"));
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const addMeeting = async (summary: AiConversationSummary) => {
    if (!summary.followUpDate) return;
    try {
      await createMeeting({
        title: t("meetingTitle", { name: summary.contactName }),
        contactId: summary.contactId ?? undefined,
        description: summary.summary,
        ...followUpSlot(summary.followUpDate),
      }).unwrap();
      setMeetingAdded(true);
      toast.success(t("meetingCreated"));
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const chatLabel = (c: ConversationDto) =>
    c.lastMessageAt
      ? `${channelName(c.channel)} · ${new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(new Date(c.lastMessageAt))}`
      : channelName(c.channel);

  return (
    <div className="max-w-5xl space-y-5">
      <AiCard>
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_1fr_auto]">
          <label className="space-y-2.5">
            <AiLabel>{t("client")}</AiLabel>
            <select
              value={client?.key ?? ""}
              onChange={(e) => {
                setClientKey(e.target.value);
                setConversationId("");
                reset();
              }}
              disabled={clients.length === 0}
              className={aiSelectClass}
              style={aiSelectChevron}
            >
              {clients.length === 0 && <option value="">{t("noChats")}</option>}
              {clients.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2.5">
            <AiLabel>{t("conversation")}</AiLabel>
            <select
              value={chat?.id ?? ""}
              onChange={(e) => {
                setConversationId(e.target.value);
                reset();
              }}
              disabled={!client}
              className={aiSelectClass}
              style={aiSelectChevron}
            >
              {client?.chats.map((c) => (
                <option key={c.id} value={c.id}>
                  {chatLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <AiPrimaryButton onClick={run} loading={state.kind === "loading"} disabled={!chat} className="h-9">
            {t("generate")}
          </AiPrimaryButton>
        </div>
      </AiCard>

      {state.kind === "idle" && (
        <div className="ai-stars flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-[10px] border border-border-subtle px-6 text-center">
          <AiMark className="size-9" />
          <p className="max-w-sm text-[13px] text-text-secondary">{t("hint")}</p>
        </div>
      )}

      {state.kind === "loading" && <div className="h-72 animate-pulse rounded-[10px] bg-surface-elevated" />}

      {state.kind === "error" && <AiError>{state.message}</AiError>}

      {state.kind === "done" && (
        <AiCard glow className="space-y-4">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-[13px] leading-relaxed font-medium text-text-primary">{state.summary.summary}</p>
              <p className="text-xs text-text-tertiary">{t("messages", { count: state.summary.messageCount })}</p>
            </div>
            <SentimentGauge sentiment={state.summary.sentiment} label={t(`sentiment.${state.summary.sentiment}`)} />
          </div>

          <div className="space-y-2">
            <AiLabel>{t("tasks")}</AiLabel>
            {state.summary.tasks.length === 0 ? (
              <p className="text-sm text-text-tertiary">{t("noTasks")}</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {state.summary.tasks.map((task, i) => {
                  const done = createdTasks.has(i);
                  return (
                    <li key={i} className="flex items-center justify-between gap-3 py-3">
                      <span className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex size-[18px] shrink-0 items-center justify-center rounded border-2",
                            done ? "border-ai-teal bg-ai-teal text-surface" : "border-text-tertiary"
                          )}
                        >
                          {done && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        <span className={cn("text-[13px] font-medium", done ? "text-text-tertiary line-through" : "text-text-primary")}>
                          {task}
                        </span>
                      </span>
                      {canCreateTask && !done && (
                        <button
                          type="button"
                          disabled={creatingTask}
                          onClick={() => addTask(i, task, state.summary)}
                          className="flex shrink-0 items-center gap-1.5 text-sm text-text-secondary transition-colors hover:text-text-primary disabled:opacity-50"
                        >
                          <Plus className="size-4" />
                          {t("createTask")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {state.summary.followUpDate && (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2 rounded-xl bg-warning-bg px-4 py-2 text-[13px] font-medium text-warning">
                <CalendarDays className="size-4" />
                {t("followUp", {
                  date: new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", day: "numeric", month: "long" }).format(
                    new Date(state.summary.followUpDate)
                  ),
                })}
              </span>
              {canCreateMeeting &&
                (meetingAdded ? (
                  <span className="flex items-center gap-1 text-sm text-ai-teal">
                    <Check className="size-4" />
                    {t("added")}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={creatingMeeting}
                    onClick={() => addMeeting(state.summary)}
                    className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary disabled:opacity-50"
                  >
                    {t("addToCalendar")}
                  </button>
                ))}
            </div>
          )}
        </AiCard>
      )}
    </div>
  );
}
