"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy, CornerDownLeft, Loader2, MessageSquareQuote, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { useRouter } from "@/i18n/navigation";
import { useSuggestReplyMutation } from "@/lib/api/ai.api";
import { chatErrorInfo } from "@/lib/chat/errors";
import { cn } from "@/lib/utils";
import type { ConversationDto } from "@/lib/chat/types";
import { AiConversationPicker } from "./ai-conversation-picker";

const TONES = ["friendly", "formal", "short", "sales"] as const;
type Tone = (typeof TONES)[number];

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; suggestions: string[] }
  | { kind: "error"; message: string };

// Three reply drafts for a customer chat in the chosen tone; nothing is sent - "Insert" opens the
// chat with the text in the composer.
export function AiSmartReplyPanel() {
  const t = useTranslations("pages.ai.hub.reply");
  const router = useRouter();
  const [conversation, setConversation] = useState<ConversationDto | null>(null);
  const [tone, setTone] = useState<Tone>("friendly");
  const [extra, setExtra] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [suggest] = useSuggestReplyMutation();

  const select = (c: ConversationDto) => {
    setConversation(c);
    setState({ kind: "idle" });
  };

  const run = async () => {
    if (!conversation) return;
    setState({ kind: "loading" });
    const instruction = [t(`toneInstruction.${tone}`), extra.trim()].filter(Boolean).join(". ");
    try {
      const res = await suggest({ conversationId: conversation.id, instruction }).unwrap();
      setState({ kind: "done", suggestions: res.suggestions ?? [] });
    } catch (err) {
      const { code, status } = chatErrorInfo(err);
      const message =
        code === "nothing_to_reply_to"
          ? t("nothingToReply")
          : status === 429
            ? t("rateLimited")
            : t("failed");
      setState({ kind: "error", message });
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  const insert = (text: string) => {
    if (!conversation) return;
    const params = new URLSearchParams({ c: conversation.id, draft: text });
    router.push(`/communications?${params.toString()}`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
      <AiConversationPicker selectedId={conversation?.id ?? null} onSelect={select} />

      <div className="space-y-4">
        {!conversation ? (
          <EmptyState icon={MessageSquareQuote} title={t("pickChat")} />
        ) : (
          <>
            <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
              <div>
                <p className="text-sm font-medium text-text-primary">{conversation.displayName}</p>
                {conversation.lastMessagePreview && (
                  <p className="mt-1 line-clamp-3 rounded-xl bg-surface-elevated px-3 py-2 text-sm text-text-secondary">
                    {conversation.lastMessagePreview}
                  </p>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-text-tertiary uppercase">{t("tone")}</p>
                <div className="flex flex-wrap gap-2">
                  {TONES.map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={tone === key}
                      onClick={() => setTone(key)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        tone === key
                          ? "border-accent-primary bg-accent-primary/10 text-accent-primary"
                          : "border-border-subtle text-text-secondary hover:text-text-primary"
                      )}
                    >
                      {t(`tones.${key}`)}
                    </button>
                  ))}
                </div>
              </div>

              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder={t("extraPlaceholder")}
                aria-label={t("extraPlaceholder")}
                className="w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none"
              />

              <Button type="button" onClick={run} disabled={state.kind === "loading"}>
                {state.kind === "loading" ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : state.kind === "done" ? (
                  <RefreshCw className="size-4" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {state.kind === "done" ? t("again") : t("generate")}
              </Button>
            </div>

            {state.kind === "loading" && (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-elevated" />
                ))}
              </div>
            )}

            {state.kind === "error" && (
              <p className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{state.message}</p>
            )}

            {state.kind === "done" && (
              <ul className="space-y-2">
                {state.suggestions.map((text, i) => (
                  <li key={i} className="rounded-2xl border border-border-glow/30 bg-surface p-4">
                    <p className="text-sm whitespace-pre-wrap text-text-primary">{text}</p>
                    <div className="mt-3 flex gap-2">
                      <Button type="button" size="sm" onClick={() => insert(text)}>
                        <CornerDownLeft className="size-3.5" />
                        {t("insert")}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => copy(text)}>
                        <Copy className="size-3.5" />
                        {t("copy")}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
