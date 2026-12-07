"use client";

import { memo, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Ban, Check, CornerUpRight, MoreVertical, Pin, Reply, Smile } from "lucide-react";
import { toast } from "sonner";
import { useLongPress } from "@/hooks/use-long-press";
import { useOutsideClick } from "@/hooks/use-outside-click";
import type { ChannelTheme } from "@/lib/chat/channels";
import { formatClock } from "@/lib/chat/format";
import type { ChatChannel, MessageDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";
import { Emoji } from "./emoji";
import { AttachmentView } from "./message-attachments";
import { QUICK_REACTIONS } from "./message-context-menu";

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
      <mark key={idx} className="rounded bg-yellow-300 px-0.5 text-black">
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
  channel: ChatChannel;
  /** Customer name / avatar: sender avatar of incoming groups and the reply labels. */
  peerName: string;
  peerAvatarUrl: string | null;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  selectionMode: boolean;
  selected: boolean;
  canReact: boolean;
  canReply: boolean;
  flash: boolean;
  searchQuery: string;
  /** "Seen just now" / "Delivered" ...: only set on the newest outgoing message. */
  statusLine: string | null;
  onOpenMenu: (message: MessageDto, x: number, y: number) => void;
  onToggleSelect: (id: string) => void;
  onToggleReaction: (message: MessageDto, emoji: string) => void;
  onReply: (message: MessageDto) => void;
  onJumpTo: (messageId: string) => void;
};

const BIG = 12;
const SMALL = 4;

function MessageBubbleBase({
  message: m,
  theme,
  peerName,
  peerAvatarUrl,
  isFirstInGroup,
  isLastInGroup,
  selectionMode,
  selected,
  canReact,
  canReply,
  flash,
  searchQuery,
  statusLine,
  onOpenMenu,
  onToggleSelect,
  onToggleReaction,
  onReply,
  onJumpTo,
}: BubbleProps) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const outbound = m.direction === "Outbound";
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  useOutsideClick(pickerRef, pickerOpen, () => setPickerOpen(false));

  const longPress = useLongPress((x, y) => !selectionMode && onOpenMenu(m, x, y));

  const sticker = useMemo(
    () => !m.isDeleted && m.attachments.length === 1 && m.attachments[0].type === "Sticker" && !m.content,
    [m]
  );
  // Photos / videos without text are shown as a rounded media card (no bubble around them).
  const mediaOnly = useMemo(
    () =>
      !m.isDeleted &&
      !sticker &&
      !m.content &&
      !m.htmlBody &&
      !m.replyTo &&
      !m.forwardedFromMessageId &&
      m.attachments.length > 0 &&
      m.attachments.every((a) => a.type === "Image" || a.type === "Video"),
    [m, sticker]
  );
  const failed = m.status === "Failed";
  const failReason = failed && m.errorCode ? (t.has(`errors.${m.errorCode}`) ? t(`errors.${m.errorCode}`) : m.errorCode) : null;
  const temp = m.id.startsWith("temp-");
  const bare = sticker || mediaOnly;

  // Pill shape; the corners on the avatar / edge side tighten inside a group (Instagram).
  const radius: React.CSSProperties = outbound
    ? {
        borderRadius: BIG,
        borderTopRightRadius: isFirstInGroup ? BIG : SMALL,
        borderBottomRightRadius: isLastInGroup ? BIG : SMALL,
      }
    : {
        borderRadius: BIG,
        borderTopLeftRadius: isFirstInGroup ? BIG : SMALL,
        borderBottomLeftRadius: isLastInGroup ? BIG : SMALL,
      };

  const bubbleStyle: React.CSSProperties = bare
    ? { borderRadius: 18 }
    : {
        ...radius,
        background: outbound ? theme.outBg : theme.inBg,
        border: `1px solid ${outbound ? "var(--chat-out-border)" : "var(--chat-in-border)"}`,
        color: outbound ? theme.outText : "var(--chat-in-fg)",
      };

  const replyTarget = m.replyTo
    ? m.replyTo.direction === "Outbound"
      ? outbound
        ? t("message.youRepliedSelf")
        : t("message.repliedToYou", { name: peerName })
      : outbound
        ? t("message.youReplied", { name: peerName })
        : t("message.repliedTo", { name: peerName })
    : null;

  const actionsAllowed = !selectionMode && !m.isDeleted && !temp;
  const hasMeta = m.isPinned || (m.isEdited && !m.isDeleted);

  const actions = actionsAllowed && (
    <div
      data-testid="message-actions"
      className="flex shrink-0 items-center gap-0.5 text-text-secondary opacity-0 transition-opacity group-focus-within/msg:opacity-100 group-hover/msg:opacity-100"
    >
      <span className="px-1 text-[11px] whitespace-nowrap text-text-tertiary">{formatClock(m.timestamp, locale)}</span>
      {canReact && (
        <button
          type="button"
          aria-label={t("message.react")}
          title={t("message.react")}
          data-testid="action-react"
          onClick={(e) => {
            e.stopPropagation();
            setPickerOpen((v) => !v);
          }}
          className="flex size-7 items-center justify-center rounded-full hover:bg-surface-elevated hover:text-text-primary"
        >
          <Smile className="size-[18px]" />
        </button>
      )}
      {canReply && (
        <button
          type="button"
          aria-label={t("message.replyAction")}
          title={t("message.replyAction")}
          data-testid="action-reply"
          onClick={(e) => {
            e.stopPropagation();
            onReply(m);
          }}
          className="flex size-7 items-center justify-center rounded-full hover:bg-surface-elevated hover:text-text-primary"
        >
          <Reply className="size-[18px]" />
        </button>
      )}
      <button
        type="button"
        aria-label={t("message.moreActions")}
        title={t("message.moreActions")}
        data-testid="action-more"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          onOpenMenu(m, r.left, r.bottom + 4);
        }}
        className="flex size-7 items-center justify-center rounded-full hover:bg-surface-elevated hover:text-text-primary"
      >
        <MoreVertical className="size-[18px]" />
      </button>
    </div>
  );

  return (
    <div
      id={`msg-${m.id}`}
      data-testid="message"
      data-message-id={m.id}
      data-direction={m.direction}
      className={cn(
        "group/msg relative flex w-full items-end gap-2 px-4 md:px-6",
        outbound ? "justify-end" : "justify-start",
        isFirstInGroup ? "mt-3" : "mt-0.5",
        m.reactions.length > 0 && !m.isDeleted && "mb-3",
        selected && "bg-accent-primary/10",
        flash && "bg-yellow-400/15"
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
            selected ? "border-accent-primary bg-accent-primary text-primary-foreground" : "border-text-tertiary"
          )}
        >
          {selected && <Check className="size-3" />}
        </span>
      )}

      {/* Sender avatar next to the last bubble of an incoming group */}
      {!outbound && (
        <div className="w-8 shrink-0 self-end">
          {isLastInGroup && <ChatAvatar name={peerName} src={peerAvatarUrl} size={32} />}
        </div>
      )}

      <div className={cn("flex min-w-0 max-w-[78%] flex-col md:max-w-[66%]", outbound ? "items-end" : "items-start")}>
        {replyTarget && m.replyTo && (
          <div className={cn("mb-1 flex max-w-full flex-col", outbound ? "items-end" : "items-start")}>
            <span className="mb-1 px-1 text-xs text-text-secondary" data-testid="reply-label">
              {replyTarget}
            </span>
            <button
              type="button"
              data-testid="reply-quote"
              onClick={(e) => {
                e.stopPropagation();
                onJumpTo(m.replyTo!.id);
              }}
              className={cn("flex max-w-full gap-2 text-left", outbound && "flex-row-reverse")}
            >
              <span className="w-[3px] shrink-0 rounded-full bg-text-tertiary/50" />
              <span
                className="max-w-full truncate rounded-[18px] px-3.5 py-2 text-sm"
                // Faded like Instagram, but only the background: the text keeps full contrast.
                style={{ background: "color-mix(in srgb, var(--chat-in-bg) 55%, transparent)", color: "var(--chat-in-fg)" }}
              >
                {m.replyTo.isDeleted
                  ? t("message.deleted")
                  : m.replyTo.preview || (m.replyTo.hasAttachment ? t("message.attachment") : "")}
              </span>
            </button>
          </div>
        )}

        <div className={cn("relative flex max-w-full items-center gap-1", outbound && "flex-row-reverse")}>
          <div className="relative min-w-0 max-w-full">
          <div
            className={cn(
              "relative min-w-0 max-w-full select-text",
              bare ? "overflow-hidden" : "px-3 py-2 text-[13px] leading-snug",
              !bare && "overflow-hidden",
              failed && "ring-2 ring-danger"
            )}
            style={bubbleStyle}
            data-testid="bubble"
          >
            {m.isDeleted ? (
              <span className="flex items-center gap-1.5 text-sm italic opacity-80">
                <Ban className="size-3.5" />
                {t("message.deleted")}
              </span>
            ) : (
              <>
                {m.forwardedFromMessageId && (
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-medium opacity-80">
                    <CornerUpRight className="size-3" />
                    {t("message.forwarded")}
                  </div>
                )}

                {m.attachments.length > 0 && (
                  <div className={cn("space-y-1.5", m.content && "mb-1.5")}>
                    {m.attachments.map((a) => (
                      <AttachmentView key={a.id} a={a} voiceColor={outbound ? theme.outText : "var(--chat-in-fg)"} />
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

          </div>
            {/* Reaction badge overlapping the bottom corner of the bubble */}
            {!m.isDeleted && m.reactions.length > 0 && (
              <div
                className={cn("absolute -bottom-2.5 z-[1] flex gap-0.5", outbound ? "right-2" : "left-2")}
                data-testid="reactions"
              >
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
                      "flex items-center gap-0.5 rounded-full border-2 border-background bg-surface-elevated px-1 py-px text-xs text-text-primary shadow-sm",
                      r.reactedByMe && "ring-1 ring-accent-primary/70"
                    )}
                  >
                    <Emoji char={r.emoji} size={15} />
                    {r.count > 1 && <span className="pr-0.5 text-[10px] font-semibold">{r.count}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {actions}

          {/* Quick reaction picker (the smiley next to the bubble) */}
          {pickerOpen && (
            <div
              ref={pickerRef}
              data-testid="quick-reactions"
              className={cn(
                "absolute bottom-full z-20 mb-1 flex items-center gap-0.5 rounded-full border border-border-subtle bg-surface px-1.5 py-1 shadow-xl",
                outbound ? "right-0" : "left-0"
              )}
            >
              {QUICK_REACTIONS.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-label={e}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setPickerOpen(false);
                    onToggleReaction(m, e);
                  }}
                  className="flex size-8 items-center justify-center rounded-full transition-transform hover:scale-125"
                >
                  <Emoji char={e} size={22} />
                </button>
              ))}
            </div>
          )}
        </div>

        {hasMeta && (
          <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-text-tertiary">
            {m.isPinned && <Pin className="size-3 -rotate-45" />}
            {m.isEdited && !m.isDeleted && <span>{t("message.edited")}</span>}
          </div>
        )}

        {failed && (
          // Only a short red mark under the bubble; the reason is in the tooltip and opens as a toast on click.
          <button
            type="button"
            data-testid="message-failed"
            title={failReason ?? undefined}
            onClick={(e) => {
              e.stopPropagation();
              toast.error(t("message.failed"), failReason ? { description: failReason } : undefined);
            }}
            className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] font-medium text-danger hover:underline"
          >
            <AlertCircle className="size-3" />
            {t("message.failed")}
          </button>
        )}

        {statusLine && !failed && (
          <span className="mt-1 px-1 text-xs text-text-secondary" data-testid="message-status">
            {statusLine}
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
                      className="flex-1 truncate rounded-full bg-surface-elevated px-3 py-1.5 text-center text-xs font-medium text-text-primary hover:bg-border-subtle"
                    >
                      {b.text}
                    </a>
                  ) : (
                    <span
                      key={bi}
                      className="flex-1 truncate rounded-full bg-surface-elevated px-3 py-1.5 text-center text-xs font-medium text-text-primary"
                    >
                      {b.text}
                    </span>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const MessageBubble = memo(MessageBubbleBase);
