"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useGetAssistantConversationQuery,
  useGetAssistantConversationsQuery,
  useSendAssistantMessageMutation,
} from "@/lib/api/ai.api";
import { AiMark } from "./ai-tools";
import { AiLabel } from "./ai-ui";

function TypingDots() {
  return (
    <span className="flex items-center gap-1 px-1 py-1">
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:-0.3s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:-0.15s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary" />
    </span>
  );
}

export function AiAssistantPanel({
  initialQuestion,
  onQuestionConsumed,
}: {
  /** Question typed on the overview (?q=): sent once on open. */
  initialQuestion?: string | null;
  onQuestionConsumed?: () => void;
}) {
  const t = useTranslations("pages.ai.hub.assistant");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [sendMessage, { isLoading: isSending }] = useSendAssistantMessageMutation();
  const { data: recent } = useGetAssistantConversationsQuery(20);
  const listRef = useRef<HTMLUListElement>(null);

  const { data: conversation } = useGetAssistantConversationQuery(conversationId ?? "", {
    skip: !conversationId,
    pollingInterval: awaitingReply ? 1500 : 0,
  });
  const messages = conversationId ? (conversation?.messages ?? []) : [];

  // Keep polling until the assistant's row leaves "Pending" (Completed or Failed).
  const [prevConversation, setPrevConversation] = useState(conversation);
  if (conversation !== prevConversation) {
    setPrevConversation(conversation);
    const last = conversation?.messages[conversation.messages.length - 1];
    if (last) setAwaitingReply(last.role === "User" || last.status === "Pending");
  }

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, awaitingReply]);

  const send = async (preset?: string, chatId: string | null = conversationId) => {
    const text = (preset ?? message).trim();
    if (!text) return;
    setMessage("");
    setAwaitingReply(true);
    try {
      const result = await sendMessage({ conversationId: chatId ?? undefined, message: text }).unwrap();
      setConversationId(result.conversationId);
    } catch {
      setAwaitingReply(false);
    }
  };

  // Question from the overview search box: start a new chat with it, once.
  const consumed = useRef<string | null>(null);
  useEffect(() => {
    if (!initialQuestion || consumed.current === initialQuestion) return;
    consumed.current = initialQuestion;
    onQuestionConsumed?.();
    void send(initialQuestion, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  const openChat = (id: string | null) => {
    setConversationId(id);
    setAwaitingReply(false);
    setMessage("");
  };

  const suggestions = [0, 1, 2, 3].map((i) => t(`suggestions.${i}`));
  const empty = messages.length === 0 && !awaitingReply;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_1fr]">
      <aside className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-4 lg:min-h-[38rem]">
        <button
          type="button"
          onClick={() => openChat(null)}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-background/40 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-elevated"
        >
          <Plus className="size-4" />
          {t("newChat")}
        </button>
        <AiLabel>{t("recent")}</AiLabel>
        {(recent ?? []).length === 0 ? (
          <p className="text-sm text-text-tertiary">{t("noChats")}</p>
        ) : (
          <ul className="-mt-2 space-y-1 overflow-y-auto">
            {recent!.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => openChat(c.id)}
                  className={cn(
                    "w-full truncate rounded-xl px-3.5 py-2.5 text-left text-[15px] transition-colors",
                    c.id === conversationId
                      ? "bg-surface-elevated font-medium text-text-primary"
                      : "text-text-secondary hover:bg-surface-elevated/60 hover:text-text-primary"
                  )}
                >
                  {c.title || t("untitled")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <div className="flex min-h-[38rem] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        {empty ? (
          <div className="ai-stars m-6 flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl px-4 py-10 text-center">
            <AiMark className="size-10" />
            <h2 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{t("emptyTitle")}</h2>
            <div className="grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={isSending}
                  onClick={() => send(s)}
                  className="min-h-[5.5rem] rounded-xl border border-border-subtle bg-surface/90 px-5 py-4 text-left text-[15px] font-medium text-text-primary transition-colors hover:border-border-glow hover:bg-surface-elevated"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul ref={listRef} className="flex-1 space-y-4 overflow-y-auto p-6">
            {messages.map((m) => {
              if (m.role === "Assistant" && m.status === "Pending") return null;
              if (m.role === "Assistant" && m.status === "Failed") {
                return (
                  <li key={m.id} className="flex justify-start">
                    <div className="max-w-[80%] rounded-2xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
                      {t("failed")}
                    </div>
                  </li>
                );
              }
              return (
                <li key={m.id} className={cn("flex", m.role === "User" ? "justify-end" : "justify-start gap-3")}>
                  {m.role === "Assistant" && (
                    <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-elevated">
                      <AiMark />
                    </span>
                  )}
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] whitespace-pre-wrap",
                      m.role === "User"
                        ? "bg-accent-primary text-white"
                        : "border border-border-subtle bg-surface-elevated text-text-primary"
                    )}
                  >
                    {m.content}
                  </div>
                </li>
              );
            })}
            {awaitingReply && (
              <li className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-full bg-surface-elevated">
                  <AiMark />
                </span>
                <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-surface-elevated px-4 py-2">
                  <TypingDots />
                  <span className="text-xs text-text-tertiary">{t("thinking")}</span>
                </div>
              </li>
            )}
          </ul>
        )}

        <form
          className="border-t border-border-subtle px-4 py-4 sm:px-14"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-background/40 py-1.5 pr-1.5 pl-5 focus-within:ring-2 focus-within:ring-border-glow">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-text-primary placeholder:text-text-tertiary focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t("send")}
              disabled={isSending || !message.trim()}
              className="ai-glow flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-primary text-white transition-opacity disabled:opacity-50 disabled:shadow-none"
            >
              {isSending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-5" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
