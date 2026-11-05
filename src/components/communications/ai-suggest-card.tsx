"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { useSuggestReplyMutation } from "@/lib/api/ai.api";
import { chatErrorInfo } from "@/lib/chat/errors";
import type { ChannelTheme } from "@/lib/chat/channels";

// "AI suggested reply" card above the composer. Nothing is sent: Insert puts the
// text in the composer. The parent only mounts it when useAiFeatureEnabled() is true.
export function AiSuggestCard({
  conversationId,
  lastInboundId,
  theme,
  onInsert,
}: {
  conversationId: string;
  /** Newest customer message id: a new one triggers a fresh suggestion. */
  lastInboundId: string | null;
  theme: ChannelTheme;
  onInsert: (text: string) => void;
}) {
  const t = useTranslations("chat.ai");
  const [suggest, { isLoading }] = useSuggestReplyMutation();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState(false);
  const fetchedFor = useRef<string | null>(null);

  const run = useCallback(async () => {
    setFailed(false);
    try {
      const res = await suggest({ conversationId }).unwrap();
      setSuggestions(res.suggestions ?? []);
      setIndex(0);
    } catch (err) {
      const { code, status } = chatErrorInfo(err);
      // 403 = plan has no AI, 422 nothing_to_reply_to: nothing useful to show.
      if (status === 403 || code === "nothing_to_reply_to") setHidden(true);
      else setFailed(true);
    }
  }, [conversationId, suggest]);

  useEffect(() => {
    if (!lastInboundId || hidden) return;
    const key = `${conversationId}:${lastInboundId}`;
    if (fetchedFor.current === key) return;
    fetchedFor.current = key;
    void run();
  }, [conversationId, lastInboundId, hidden, run]);

  if (hidden || !lastInboundId) return null;

  const text = suggestions[index];

  return (
    <div
      data-testid="ai-suggest-card"
      className="mx-3 mb-2 rounded-xl border border-border-subtle bg-surface-elevated/80 p-3 md:mx-4"
      style={{ borderLeft: `3px solid ${theme.accent}` }}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: theme.accent }}>
          <Sparkles className="size-3.5" />
          {t("title")}
        </span>
        <button
          type="button"
          aria-label={t("dismiss")}
          onClick={() => setHidden(true)}
          className="text-text-tertiary hover:text-text-primary"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {isLoading && !text ? (
        <p className="flex items-center gap-2 text-sm text-text-tertiary">
          <Loader2 className="size-3.5 animate-spin" />
          {t("generating")}
        </p>
      ) : failed ? (
        <p className="text-sm text-text-tertiary">{t("failed")}</p>
      ) : (
        <p className="line-clamp-4 text-sm text-text-primary">{text}</p>
      )}

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          disabled={!text}
          onClick={() => text && onInsert(text)}
          className="rounded-md px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
          style={{ background: theme.sendBg }}
        >
          {t("insert")}
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={() => void run()}
          className="flex items-center gap-1 rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary disabled:opacity-50"
        >
          <RefreshCw className={isLoading ? "size-3 animate-spin" : "size-3"} />
          {t("regenerate")}
        </button>
        {suggestions.length > 1 && (
          <span className="ml-auto flex items-center gap-1 text-[11px] text-text-tertiary">
            <button
              type="button"
              aria-label="previous"
              onClick={() => setIndex((i) => (i + suggestions.length - 1) % suggestions.length)}
            >
              <ChevronLeft className="size-3.5" />
            </button>
            {index + 1}/{suggestions.length}
            <button
              type="button"
              aria-label="next"
              onClick={() => setIndex((i) => (i + 1) % suggestions.length)}
            >
              <ChevronRight className="size-3.5" />
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
