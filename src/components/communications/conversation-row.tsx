"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import { resolveDisplayName } from "@/lib/chat/channels";
import { formatShortAgo } from "@/lib/chat/format";
import type { ConversationDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";

// "[Photo]", "[File]" ... are the backend's placeholders for attachment-only messages.
const isAttachmentPreview = (p: string) => /^\[[^\]]+\]/.test(p) && p.length < 40;

function ConversationRowBase({
  conversation: c,
  active,
  onSelect,
  showChannelBadge,
}: {
  conversation: ConversationDto;
  active: boolean;
  onSelect: (id: string) => void;
  showChannelBadge?: boolean;
}) {
  const t = useTranslations("chat");

  const name = resolveDisplayName(c, t("list.unknownContact"));
  const isOutbound = c.lastMessageDirection === "Outbound";
  const raw = c.lastMessagePreview?.trim() ?? "";
  const unread = c.unreadCount > 0;

  // Instagram Direct style: "Reacted ❤️ to your message · 1 min", "You sent an attachment · 23 h", "You: text · 6 d".
  let preview: string;
  if (!raw) preview = t("list.noMessages");
  else if (isAttachmentPreview(raw) && !raw.includes(" ")) preview = isOutbound ? t("list.youSentAttachment") : t("list.sentAttachment");
  else preview = isOutbound ? `${t("list.you")}: ${raw}` : raw;
  const ago = formatShortAgo(c.lastMessageAt, {
    now: t("list.ago.now"),
    min: t("list.ago.min"),
    hour: t("list.ago.hour"),
    day: t("list.ago.day"),
    week: t("list.ago.week"),
  });

  return (
    <button
      type="button"
      data-testid="conversation-row"
      data-active={active}
      onClick={() => onSelect(c.id)}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
        active ? "bg-surface-elevated" : "hover:bg-surface-elevated/60"
      )}
    >
      <ChatAvatar name={name} src={c.avatarUrl} size={52} channel={showChannelBadge ? c.channel : undefined} />
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[15px] text-text-primary", unread ? "font-bold" : "font-semibold")}>{name}</div>
        <div
          className={cn(
            "mt-0.5 truncate text-[13px]",
            unread ? "font-semibold text-text-primary" : "text-text-secondary"
          )}
        >
          {preview}
          {ago && raw && <span className="text-text-tertiary"> · {ago}</span>}
        </div>
      </div>
      {unread && (
        <span
          data-testid="row-unread"
          title={String(c.unreadCount)}
          aria-label={String(c.unreadCount)}
          className="size-2.5 shrink-0 rounded-full bg-accent-secondary"
        />
      )}
    </button>
  );
}

export const ConversationRow = memo(ConversationRowBase);
