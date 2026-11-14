"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CalendarPlus, Check, ListPlus, Loader2, ScrollText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useSummarizeConversationMutation } from "@/lib/api/ai.api";
import { useCreateTaskMutation } from "@/lib/api/tasks.api";
import { useCreateMeetingMutation } from "@/lib/api/calendar.api";
import { useCan } from "@/lib/hooks/usePermissions";
import { chatErrorInfo } from "@/lib/chat/errors";
import { cn } from "@/lib/utils";
import type { ConversationDto } from "@/lib/chat/types";
import type { AiConversationSummary } from "@/types/api";
import { AiConversationPicker } from "./ai-conversation-picker";

const SENTIMENT_CLASS: Record<AiConversationSummary["sentiment"], string> = {
  Positive: "bg-success/10 text-success",
  Neutral: "bg-surface-elevated text-text-secondary",
  Negative: "bg-danger/10 text-danger",
};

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

export function AiChatSummaryPanel() {
  const t = useTranslations("pages.ai.hub.summary");
  const locale = useLocale();
  const canCreateTask = useCan("tasks", "create");
  const canCreateMeeting = useCan("calendar", "create");
  const [conversation, setConversation] = useState<ConversationDto | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [createdTasks, setCreatedTasks] = useState<Set<number>>(new Set());
  const [meetingAdded, setMeetingAdded] = useState(false);
  const [summarize] = useSummarizeConversationMutation();
  const [createTask, { isLoading: creatingTask }] = useCreateTaskMutation();
  const [createMeeting, { isLoading: creatingMeeting }] = useCreateMeetingMutation();

  const select = (c: ConversationDto) => {
    setConversation(c);
    setState({ kind: "idle" });
  };

  const run = async () => {
    if (!conversation) return;
    setState({ kind: "loading" });
    setCreatedTasks(new Set());
    setMeetingAdded(false);
    try {
      const summary = await summarize({ conversationId: conversation.id }).unwrap();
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
      await createTask({
        title,
        contactId: summary.contactId ?? undefined,
        dueDate: summary.followUpDate ?? undefined,
      }).unwrap();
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

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
      <AiConversationPicker selectedId={conversation?.id ?? null} onSelect={select} />

      <div className="space-y-4">
        {!conversation ? (
          <EmptyState icon={ScrollText} title={t("pickChat")} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text-primary">{conversation.displayName}</p>
              <p className="text-xs text-text-tertiary">{conversation.channel}</p>
            </div>
            <Button type="button" onClick={run} disabled={state.kind === "loading"}>
              {state.kind === "loading" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {state.kind === "done" ? t("again") : t("generate")}
            </Button>
          </div>
        )}

        {state.kind === "loading" && (
          <div className="space-y-2">
            <div className="h-24 animate-pulse rounded-2xl bg-surface-elevated" />
            <div className="h-16 animate-pulse rounded-2xl bg-surface-elevated" />
          </div>
        )}

        {state.kind === "error" && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{state.message}</p>
        )}

        {state.kind === "done" && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border border-border-glow/30 bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", SENTIMENT_CLASS[state.summary.sentiment])}>
                  {t(`sentiment.${state.summary.sentiment}`)}
                </span>
                <span className="text-xs text-text-tertiary">{t("messages", { count: state.summary.messageCount })}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap text-text-primary">{state.summary.summary}</p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="mb-2 text-xs font-medium text-text-tertiary uppercase">{t("nextSteps")}</p>
              {state.summary.tasks.length === 0 ? (
                <p className="text-sm text-text-tertiary">{t("noTasks")}</p>
              ) : (
                <ul className="space-y-2">
                  {state.summary.tasks.map((task, i) => (
                    <li key={i} className="flex items-center justify-between gap-3">
                      <span className="text-sm text-text-primary">{task}</span>
                      {canCreateTask &&
                        (createdTasks.has(i) ? (
                          <span className="flex shrink-0 items-center gap-1 text-xs text-success">
                            <Check className="size-3.5" />
                            {t("added")}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={creatingTask}
                            onClick={() => addTask(i, task, state.summary)}
                          >
                            <ListPlus className="size-3.5" />
                            {t("createTask")}
                          </Button>
                        ))}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {state.summary.followUpDate && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
                <div>
                  <p className="text-xs font-medium text-text-tertiary uppercase">{t("followUp")}</p>
                  <p className="text-sm text-text-primary">
                    {new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }).format(
                      new Date(state.summary.followUpDate)
                    )}
                  </p>
                </div>
                {canCreateMeeting &&
                  (meetingAdded ? (
                    <span className="flex items-center gap-1 text-xs text-success">
                      <Check className="size-3.5" />
                      {t("added")}
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={creatingMeeting}
                      onClick={() => addMeeting(state.summary)}
                    >
                      <CalendarPlus className="size-3.5" />
                      {t("addToCalendar")}
                    </Button>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
