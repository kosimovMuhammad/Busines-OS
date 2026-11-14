"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, MessageSquarePlus, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useGetAssistantConversationQuery,
  useGetAssistantConversationsQuery,
  useSendAssistantMessageMutation,
} from "@/lib/api/ai.api";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

function TypingDots() {
  return (
    <span className="flex items-center gap-1 px-1 py-1">
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:-0.3s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary [animation-delay:-0.15s]" />
      <span className="size-1.5 animate-bounce rounded-full bg-text-tertiary" />
    </span>
  );
}

export function AiAssistantPanel() {
  const t = useTranslations("pages.ai.assistant");
  const th = useTranslations("pages.ai.hub.assistant");
  const { data: recent } = useGetAssistantConversationsQuery(20);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sendMessage, { isLoading: isSending }] = useSendAssistantMessageMutation();

  const [awaitingReply, setAwaitingReply] = useState(false);

  const { data: conversation } = useGetAssistantConversationQuery(conversationId ?? "", {
    skip: !conversationId,
    pollingInterval: awaitingReply ? 1500 : 0,
  });

  const messages = conversation?.messages ?? [];

  // Effect (not derived-during-render) since this depends on polled data
  // that changes on its own timer, not a caller-supplied id/prop - only
  // fires when the RTK Query cache reference for `conversation` actually
  // changes, so it can't feed a render-loop the way reading pollingInterval
  // off render-derived state could. Keep polling until the assistant's row
  // leaves "Pending" (Completed or Failed - see AiAssistantMessage).
  const [prevConversation, setPrevConversation] = useState(conversation);
  if (conversation !== prevConversation) {
    setPrevConversation(conversation);
    const last = conversation?.messages[conversation.messages.length - 1];
    if (last) setAwaitingReply(last.role === "User" || last.status === "Pending");
  }

  const openChat = (id: string | null) => {
    setConversationId(id);
    setAwaitingReply(false);
    setMessage("");
  };

  const handleSend = async (preset?: string) => {
    const text = (preset ?? message).trim();
    if (!text) return;
    setMessage("");
    setAwaitingReply(true);
    try {
      const result = await sendMessage({
        conversationId: conversationId ?? undefined,
        message: text,
      }).unwrap();
      setConversationId(result.conversationId);
    } catch {
      setAwaitingReply(false);
      // errorToastMiddleware shows the calm "AI is being activated" toast
    }
  };

  const suggestions = [0, 1, 2, 3].map((i) => th(`suggestions.${i}`));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[14rem_1fr]">
      <aside className="space-y-2 rounded-2xl border border-border-subtle bg-surface p-2 lg:max-h-[36rem] lg:overflow-y-auto">
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => openChat(null)}>
          <MessageSquarePlus className="size-4" />
          {th("newChat")}
        </Button>
        {(recent ?? []).length === 0 ? (
          <p className="px-2 py-3 text-xs text-text-tertiary">{th("noChats")}</p>
        ) : (
          <ul className="space-y-0.5">
            {recent!.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => openChat(c.id)}
                  className={cn(
                    "w-full truncate rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                    c.id === conversationId
                      ? "bg-accent-primary/10 text-accent-primary"
                      : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                  )}
                >
                  {c.title || th("untitled")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

    <div className="flex min-h-[28rem] flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-4">
      {messages.length === 0 && !awaitingReply ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
          <div className="bg-accent-gradient glow-accent flex size-12 items-center justify-center rounded-full text-white">
            <Sparkles className="size-5" />
          </div>
          <p className="max-w-sm text-sm text-text-secondary">{t("empty")}</p>
          <div className="flex max-w-xl flex-wrap justify-center gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={isSending}
                onClick={() => handleSend(s)}
                className="rounded-full border border-border-subtle bg-background px-3 py-1.5 text-xs text-text-secondary transition-colors hover:border-border-glow/50 hover:text-text-primary"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="flex-1 space-y-3 overflow-y-auto">
          {messages.map((m) => {
            if (m.role === "Assistant" && m.status === "Pending") return null;

            if (m.role === "Assistant" && m.status === "Failed") {
              return (
                <li key={m.id} className="flex justify-start">
                  <div className="flex max-w-[80%] items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-2 text-xs text-warning">
                    <Sparkles className="size-3.5 shrink-0" />
                    {t("messageFailed")}
                  </div>
                </li>
              );
            }

            return (
              <li key={m.id} className={`flex ${m.role === "User" ? "justify-end" : "justify-start"}`}>
                <div
                  className={
                    m.role === "User"
                      ? "max-w-[80%] rounded-2xl bg-accent-gradient px-4 py-2 text-sm text-white"
                      : "flex max-w-[80%] items-start gap-2 rounded-2xl border border-border-glow/30 bg-surface-elevated px-4 py-2"
                  }
                >
                  {m.role === "Assistant" && <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-primary" />}
                  <span className="whitespace-pre-wrap text-sm text-text-primary">{m.content}</span>
                </div>
              </li>
            );
          })}
          {awaitingReply && (
            <li className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl border border-border-glow/30 bg-surface-elevated px-4 py-2">
                <Sparkles className="size-3.5 text-accent-primary" />
                <TypingDots />
              </div>
            </li>
          )}
        </ul>
      )}

      <div className="flex items-end gap-2">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("placeholder")}
          className={`${inputClass} min-h-12 resize-none`}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <Button
          type="button"
          size="icon"
          aria-label={t("send")}
          onClick={() => handleSend()}
          disabled={isSending || !message.trim()}
        >
          {isSending ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </div>
    </div>
    </div>
  );
}
