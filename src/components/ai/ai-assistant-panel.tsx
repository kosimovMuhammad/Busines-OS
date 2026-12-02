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
  docked = false,
}: {
  /** Right-hand dock (400px) next to any page: one column, history in a select. */
  docked?: boolean;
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

  const history = (recent ?? []).length === 0 ? (
    <p className="px-2 text-[12px] text-text-tertiary">{t("noChats")}</p>
  ) : (
    <ul className="space-y-0.5 overflow-y-auto">
      {recent!.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => openChat(c.id)}
            className={cn(
              "w-full truncate rounded-md px-2 py-1.5 text-left text-[13px] transition-colors",
              c.id === conversationId ? "bg-selected font-medium text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
            )}
          >
            {c.title || t("untitled")}
          </button>
        </li>
      ))}
    </ul>
  );

  const thread = empty ? (
    <div className="flex flex-1 flex-col justify-end gap-3 p-4">
      <p className="text-[13px] font-medium text-text-primary">{t("emptyTitle")}</p>
    </div>
  ) : (
    <ul ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
      {messages.map((m) => {
        if (m.role === "Assistant" && m.status === "Pending") return null;
        if (m.role === "Assistant" && m.status === "Failed") {
          return (
            <li key={m.id} className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[13px] text-danger">
              {t("failed")}
            </li>
          );
        }
        return m.role === "User" ? (
          <li key={m.id} className="flex justify-end">
            <div className="max-w-[85%] rounded-[10px] bg-fill px-3 py-2 text-[13px] whitespace-pre-wrap text-text-primary">{m.content}</div>
          </li>
        ) : (
          <li key={m.id} className="text-[13px] leading-relaxed whitespace-pre-wrap text-text-primary">
            {m.content}
          </li>
        );
      })}
      {awaitingReply && (
        <li className="flex items-center gap-2 text-[12px] text-text-tertiary">
          <TypingDots />
          {t("thinking")}
        </li>
      )}
    </ul>
  );

  const composer = (
    <div className="border-t border-border-subtle p-3">
      {empty && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={isSending}
              onClick={() => send(s)}
              className="rounded-md border border-border-subtle bg-surface px-2 py-1 text-left text-[12px] text-text-secondary transition-colors hover:bg-fill hover:text-text-primary"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="rounded-[10px] border border-border-strong bg-surface p-2 focus-within:border-accent-primary focus-within:ring-2 focus-within:ring-ring"
      >
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          rows={2}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="w-full resize-none bg-transparent px-1 text-[13px] text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
        <div className="flex items-center justify-between">
          <span className="px-1 text-[11px] text-text-tertiary">{t("enterHint")}</span>
          <button
            type="submit"
            aria-label={t("send")}
            disabled={isSending || !message.trim()}
            className="flex size-7 items-center justify-center rounded-md bg-accent-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {isSending ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowUp className="size-4" />}
          </button>
        </div>
      </form>
    </div>
  );

  if (docked) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex items-center gap-1 border-b border-border-subtle px-3 py-1.5">
          <select
            aria-label={t("recent")}
            value={conversationId ?? ""}
            onChange={(e) => openChat(e.target.value || null)}
            className="h-7 min-w-0 flex-1 truncate rounded-md bg-transparent text-[12px] text-text-secondary hover:bg-fill focus:outline-none"
          >
            <option value="">{t("newChat")}</option>
            {(recent ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.title || t("untitled")}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => openChat(null)}
            aria-label={t("newChat")}
            title={t("newChat")}
            className="flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary"
          >
            <Plus className="size-4" />
          </button>
        </div>
        {thread}
        {composer}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-2 rounded-[10px] border border-border-subtle bg-surface p-2 lg:min-h-[36rem]">
        <button
          type="button"
          onClick={() => openChat(null)}
          className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface text-[13px] font-medium text-text-primary transition-colors hover:bg-fill"
        >
          <Plus className="size-3.5" />
          {t("newChat")}
        </button>
        <p className="px-2 pt-2 text-[11px] text-text-tertiary">{t("recent")}</p>
        {history}
      </aside>
      <div className="flex min-h-[36rem] flex-col overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
        {thread}
        {composer}
      </div>
    </div>
  );
}
