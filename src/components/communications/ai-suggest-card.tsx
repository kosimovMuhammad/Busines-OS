"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { useSuggestReplyMutation } from "@/lib/api/ai.api";
import { chatErrorInfo, retryAfterSeconds } from "@/lib/chat/errors";
import type { ChannelTheme } from "@/lib/chat/channels";

// 429 without a retryAfter body: back off for a minute instead of letting the user hammer it.
const DEFAULT_RETRY_SECONDS = 60;

type Units = { h: string; m: string; s: string };

function formatWait(seconds: number, u: Units): string {
  const s = Math.max(1, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}${u.h} ${m}${u.m}`;
  if (m > 0) return `${m}${u.m} ${s % 60}${u.s}`;
  return `${s}${u.s}`;
}

// "AI suggested reply" card above the composer. The model is metered (free quota), so
// nothing is requested until the user clicks "Suggest reply"; a new customer message
// resets the card back to that button. Nothing is sent: Insert puts the text in the
// composer. The parent only mounts it when useAiFeatureEnabled() is true.
export function AiSuggestCard({
  conversationId,
  lastInboundId,
  theme,
  onInsert,
}: {
  conversationId: string;
  /** Newest customer message id: a new one clears the old suggestions. */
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
  /** Epoch ms until which the quota is exhausted (429). */
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // New customer message / other chat: drop the stale suggestions, wait for a click again.
  const scope = `${conversationId}:${lastInboundId ?? ""}`;
  const [seenScope, setSeenScope] = useState(scope);
  if (seenScope !== scope) {
    setSeenScope(scope);
    setSuggestions([]);
    setIndex(0);
    setFailed(false);
  }

  useEffect(() => {
    if (retryAt === null) return;
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= retryAt) setRetryAt(null);
    }, 1000);
    return () => clearInterval(id);
  }, [retryAt]);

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
      else if (status === 429) {
        const n = Date.now();
        setNow(n);
        setRetryAt(n + (retryAfterSeconds(err) ?? DEFAULT_RETRY_SECONDS) * 1000);
      } else setFailed(true);
    }
  }, [conversationId, suggest]);

  if (hidden || !lastInboundId) return null;

  const text = suggestions[index];
  const limited = retryAt !== null && retryAt > now;
  const waitLabel = limited ? formatWait((retryAt - now) / 1000, {
        h: t("hoursShort"),
        m: t("minutesShort"),
        s: t("secondsShort"),
      })
    : "";

  const header = (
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
  );

  return (
    <div
      data-testid="ai-suggest-card"
      className="mx-3 mb-2 rounded-xl border border-border-subtle bg-surface-elevated/80 p-3 md:mx-4"
      style={{ borderLeft: `3px solid ${theme.accent}` }}
    >
      {header}

      {limited && <p className="mb-2 text-sm text-text-tertiary">{t("rateLimited", { time: waitLabel })}</p>}

      {!text && !isLoading && !failed ? (
        <button
          type="button"
          data-testid="ai-suggest-button"
          disabled={limited}
          onClick={() => void run()}
          className="flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
          style={{ background: theme.sendBg }}
        >
          <Sparkles className="size-3.5" />
          {t("suggest")}
        </button>
      ) : (
        <>
          {isLoading && !text ? (
            <p className="flex items-center gap-2 text-sm text-text-tertiary">
              <Loader2 className="size-3.5 animate-spin" />
              {t("generating")}
            </p>
          ) : failed && !text ? (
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
              disabled={isLoading || limited}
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
        </>
      )}
    </div>
  );
}
