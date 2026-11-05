"use client";

import { memo, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Ban, CornerUpRight, Pin, Check } from "lucide-react";
import { useLongPress } from "@/hooks/use-long-press";
import type { ChannelTheme } from "@/lib/chat/channels";
import { formatClock } from "@/lib/chat/format";
import type { MessageDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { Emoji } from "./emoji";
import { AttachmentView } from "./message-attachments";
import { MessageTicks } from "./message-ticks";

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

function highlight(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const out: React.ReactNode[] = [];
  let i = 0;
  let idx = lower.indexOf(q, i);
  while (idx !== -1) {
    if (idx > i) out.push(text.slice(i, idx));
    out.push(
      <mark key={idx} className="rounded bg-yellow-300/80 px-0.5 text-black">
        {text.slice(idx, idx + q.length)}
      </mark>
    );
    i = idx + q.length;
    idx = lower.indexOf(q, i);
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}

function renderText(content: string, query: string): React.ReactNode {
  return content.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-2 hover:opacity-80"
        onClick={(e) => e.stopPropagation()}
      >
        {part}
      </a>
    ) : (
      <span key={i}>{highlight(part, query)}</span>
    )
  );
}

export type BubbleProps = {
  message: MessageDto;
  theme: ChannelTheme;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  selectionMode: boolean;
  selected: boolean;
  canReact: boolean;
  flash: boolean;
  searchQuery: string;
  onOpenMenu: (message: MessageDto, x: number, y: number) => void;
  onToggleSelect: (id: string) => void;
  onToggleReaction: (message: MessageDto, emoji: string) => void;
  onJumpTo: (messageId: string) => void;
};

function MessageBubbleBase({
  message: m,
  theme,
  isFirstInGroup,
  isLastInGroup,
  selectionMode,
  selected,
  canReact,
  flash,
  searchQuery,
  onOpenMenu,
  onToggleSelect,
  onToggleReaction,
  onJumpTo,
}: BubbleProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const outbound = m.direction === "Outbound";

  const longPress = useLongPress((x, y) => !selectionMode && onOpenMenu(m, x, y));

  const sticker = useMemo(
    () => !m.isDeleted && m.attachments.length === 1 && m.attachments[0].type === "Sticker" && !m.content,
    [m]
  );
  const failed = m.status === "Failed";

  const bubbleStyle: React.CSSProperties = sticker
    ? {}
    : {
        background: outbound ? theme.outBg : theme.inBg,
        color: outbound ? theme.outText : undefined,
      };

  const radius = outbound
    ? cn("rounded-2xl", isLastInGroup && "rounded-br-md")
    : cn("rounded-2xl", isLastInGroup && "rounded-bl-md");

  return (
    <div
      id={`msg-${m.id}`}
      data-testid="message"
      data-message-id={m.id}
      data-direction={m.direction}
      className={cn(
        "group/msg relative flex w-full items-end gap-2 px-3 md:px-6",
        outbound ? "justify-end" : "justify-start",
        isFirstInGroup ? "mt-2" : "mt-0.5",
        selected && "bg-accent-primary/10",
        flash && "bg-yellow-400/10"
      )}
      onClick={() => selectionMode && onToggleSelect(m.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!selectionMode) onOpenMenu(m, e.clientX, e.clientY);
      }}
      {...longPress}
    >
      {selectionMode && (
        <span
          className={cn(
            "mr-1 flex size-5 shrink-0 items-center justify-center self-center rounded-full border-2",
            outbound && "order-last ml-1",
            selected ? "border-accent-primary bg-accent-primary text-white" : "border-text-tertiary"
          )}
        >
          {selected && <Check className="size-3" />}
        </span>
      )}

      <div className={cn("flex min-w-0 max-w-[82%] flex-col md:max-w-[68%]", outbound ? "items-end" : "items-start")}>
        <div
          className={cn(
            "relative max-w-full select-text overflow-hidden",
            sticker ? "" : "px-3 py-2 text-sm shadow-sm",
            radius,
            failed && "ring-1 ring-danger/70"
          )}
          style={bubbleStyle}
        >
          {m.isDeleted ? (
            <span className="flex items-center gap-1.5 text-sm italic opacity-70">
              <Ban className="size-3.5" />
              {t("message.deleted")}
            </span>
          ) : (
            <>
              {m.forwardedFromMessageId && (
                <div className="mb-1 flex items-center gap-1 text-[11px] font-medium opacity-75">
                  <CornerUpRight className="size-3" />
                  {t("message.forwarded")}
                </div>
              )}

              {m.replyTo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onJumpTo(m.replyTo!.id);
                  }}
                  className="mb-1.5 block w-full min-w-[160px] rounded-md border-l-[3px] bg-black/20 px-2 py-1 text-left"
                  style={{ borderLeftColor: outbound ? "rgba(255,255,255,0.8)" : theme.accent }}
                >
                  <span
                    className="block truncate text-xs font-semibold"
                    style={{ color: outbound ? "rgba(255,255,255,0.95)" : theme.accent }}
                  >
                    {m.replyTo.senderName ??
                      (m.replyTo.direction === "Outbound" ? t("list.you") : t("message.customer"))}
                  </span>
                  <span className="line-clamp-2 text-xs opacity-80">
                    {m.replyTo.isDeleted
                      ? t("message.deleted")
                      : m.replyTo.preview || (m.replyTo.hasAttachment ? t("message.attachment") : "")}
                  </span>
                </button>
              )}

              {m.attachments.length > 0 && (
                <div className={cn("space-y-1.5", m.content && "mb-1.5")}>
                  {m.attachments.map((a) => (
                    <AttachmentView key={a.id} a={a} voiceColor={outbound ? theme.outText : "#e5e7eb"} />
                  ))}
                </div>
              )}

              {m.htmlBody ? (
                <div
                  className="prose-sm max-w-full overflow-x-auto break-words [&_a]:underline [&_img]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: m.htmlBody }}
                />
              ) : (
                m.content && (
                  <p className="break-words whitespace-pre-wrap">{renderText(m.content, searchQuery)}</p>
                )
              )}
            </>
          )}

          {!sticker && (
            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
              {m.isPinned && <Pin className="size-3 -rotate-45" />}
              {m.isEdited && !m.isDeleted && <span>{t("message.edited")}</span>}
              <span>{formatClock(m.timestamp, locale)}</span>
              {outbound && !m.isDeleted && <MessageTicks status={m.status} size={13} />}
            </div>
          )}
        </div>

        {sticker && (
          <div className="mt-0.5 flex items-center gap-1 text-[10px] text-text-tertiary">
            <span>{formatClock(m.timestamp, locale)}</span>
            {outbound && <MessageTicks status={m.status} size={12} />}
          </div>
        )}

        {failed && (
          <span className="mt-0.5 text-[11px] text-danger">
            {t("message.failed")}
            {m.errorCode ? ` (${m.errorCode})` : ""}
          </span>
        )}

        {/* Telegram inline keyboard (display only: customers press the callbacks). */}
        {!m.isDeleted && m.buttons && m.buttons.length > 0 && (
          <div className="mt-1 w-full space-y-1" data-testid="inline-buttons">
            {m.buttons.map((row, ri) => (
              <div key={ri} className="flex gap-1">
                {row.map((b, bi) =>
                  b.url ? (
                    <a
                      key={bi}
                      href={b.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 truncate rounded-lg bg-black/30 px-3 py-1.5 text-center text-xs font-medium text-white backdrop-blur hover:bg-black/40"
                    >
                      {b.text}
                    </a>
                  ) : (
                    <span
                      key={bi}
                      className="flex-1 truncate rounded-lg bg-black/30 px-3 py-1.5 text-center text-xs font-medium text-white/90"
                    >
                      {b.text}
                    </span>
                  )
                )}
              </div>
            ))}
          </div>
        )}

        {!m.isDeleted && m.reactions.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1" data-testid="reactions">
            {m.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                disabled={!canReact || selectionMode}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleReaction(m, r.emoji);
                }}
                className={cn(
                  "flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs transition-colors",
                  r.reactedByMe
                    ? "border-accent-primary/70 bg-accent-primary/25 text-text-primary"
                    : "border-border-subtle bg-surface-elevated text-text-secondary",
                  canReact && !selectionMode && "hover:border-accent-primary/60"
                )}
              >
                <Emoji char={r.emoji} size={16} />
                <span className="font-medium">{r.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const MessageBubble = memo(MessageBubbleBase);
