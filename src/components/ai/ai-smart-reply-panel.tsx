"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useSuggestReplyMutation } from "@/lib/api/ai.api";
import { chatErrorInfo } from "@/lib/chat/errors";
import type { ConversationDto } from "@/lib/chat/types";
import { AiConversationPicker, channelName } from "./ai-conversation-picker";
import { AiMark } from "./ai-tools";
import { AiCard, AiChip, AiError, AiLabel, AiOutlineButton, AiPrimaryButton, aiInputClass } from "./ai-ui";

const TONES = ["polite", "short", "formal", "tajik", "russian"] as const;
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
  const [tone, setTone] = useState<Tone>("polite");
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
      setState({
        kind: "error",
        message: code === "nothing_to_reply_to" ? t("nothingToReply") : status === 429 ? t("rateLimited") : t("failed"),
      });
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
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[23rem_1fr]">
      <AiConversationPicker selectedId={conversation?.id ?? null} onSelect={select} />

      <div className="min-w-0 space-y-5">
        {!conversation ? (
          <div className="ai-stars flex min-h-[20rem] flex-col items-center justify-center gap-3 rounded-[10px] border border-border-subtle px-6 text-center">
            <AiMark className="size-9" />
            <p className="text-[13px] text-text-secondary">{t("pickChat")}</p>
          </div>
        ) : (
          <AiCard className="space-y-5">
            <div className="max-w-xl rounded-[10px] bg-surface-elevated px-4 py-3">
              <p className="text-xs text-text-tertiary">
                {conversation.displayName} · {channelName(conversation.channel)}
              </p>
              <p className="mt-1 text-[13px] font-semibold text-text-primary">
                {conversation.lastMessagePreview ?? "—"}
              </p>
            </div>

            <div className="space-y-2.5">
              <AiLabel>{t("tone")}</AiLabel>
              <div className="flex flex-wrap gap-2">
                {TONES.map((key) => (
                  <AiChip key={key} active={tone === key} onClick={() => setTone(key)}>
                    {t(`tones.${key}`)}
                  </AiChip>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder={t("extraPlaceholder")}
                aria-label={t("extraPlaceholder")}
                className={aiInputClass}
              />
              <AiPrimaryButton onClick={run} loading={state.kind === "loading"} className="h-9">
                {t("generate")}
              </AiPrimaryButton>
            </div>
          </AiCard>
        )}

        {state.kind === "loading" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-56 animate-pulse rounded-[10px] bg-surface-elevated" />
            ))}
          </div>
        )}

        {state.kind === "error" && <AiError>{state.message}</AiError>}

        {state.kind === "done" && (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {state.suggestions.map((text, i) => (
              <li key={i} className="ai-gradient-border flex flex-col rounded-[10px] p-5">
                <p className="text-xs text-text-tertiary">{t("variant", { n: i + 1 })}</p>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed font-medium whitespace-pre-wrap text-text-primary">{text}</p>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <AiOutlineButton onClick={() => copy(text)}>
                    <Copy className="size-4" />
                    {t("copy")}
                  </AiOutlineButton>
                  <button
                    type="button"
                    onClick={() => insert(text)}
                    className="text-right text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
                  >
                    {t("insert")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
