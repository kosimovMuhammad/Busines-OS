"use client";

import { memo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { resolveDisplayName } from "@/lib/chat/channels";
import { formatListTime } from "@/lib/chat/format";
import type { ConversationDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";
import { MessageTicks } from "./message-ticks";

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
  const locale = useLocale();

  const name = resolveDisplayName(c, t("list.unknownContact"));
  const isOutbound = c.lastMessageDirection === "Outbound";
  const preview = c.lastMessagePreview?.trim() || t("list.noMessages");
  const showUsername =
    c.channel === "Instagram" && c.username && name !== `@${c.username.replace(/^@/, "")}`;

  return (
    <button
      type="button"
      data-testid="conversation-row"
      data-active={active}
      onClick={() => onSelect(c.id)}
      className={cn(
        "flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-left transition-colors",
        active
          ? "border-l-accent-primary bg-surface-elevated"
          : "border-l-transparent hover:bg-surface-elevated/60"
      )}
    >
      <ChatAvatar
        name={name}
        src={c.avatarUrl}
        size={42}
        channel={showChannelBadge ? c.channel : undefined}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-text-primary">{name}</span>
          <span
            className={cn(
              "shrink-0 text-[11px]",
              c.unreadCount > 0 ? "font-medium text-accent-secondary" : "text-text-tertiary"
            )}
          >
            {formatListTime(c.lastMessageAt, locale, t("time.yesterday"))}
          </span>
        </div>
        {showUsername && (
          <div className="truncate text-[11px] text-text-tertiary">@{c.username?.replace(/^@/, "")}</div>
        )}
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1 text-xs text-text-secondary">
            {isOutbound && (
              <>
                <MessageTicks status={c.lastMessageStatus} size={13} className="shrink-0" />
                <span className="shrink-0 text-text-tertiary">{t("list.you")}:</span>
              </>
            )}
            <span className="truncate">{preview}</span>
          </span>
          {c.unreadCount > 0 && (
            <span
              data-testid="row-unread"
              className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-accent-primary px-1.5 text-[10px] font-semibold text-white"
            >
              {c.unreadCount > 99 ? "99+" : c.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export const ConversationRow = memo(ConversationRowBase);
