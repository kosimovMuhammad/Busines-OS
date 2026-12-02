"use client";

import { memo, useState } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, MoreHorizontal, Trash2 } from "lucide-react";
import { resolveDisplayName } from "@/lib/chat/channels";
import { formatShortAgo } from "@/lib/chat/format";
import type { ConversationDto } from "@/lib/chat/types";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";
import { ChannelCode } from "./channel-tabs";

// "[Photo]", "[File]" ... are the backend's placeholders for attachment-only messages.
const isAttachmentPreview = (p: string) => /^\[[^\]]+\]/.test(p) && p.length < 40;

function ConversationRowBase({
  conversation: c,
  active,
  onSelect,
  showChannelBadge,
  selecting = false,
  selected = false,
  onToggle,
  onDelete,
  onStartSelect,
}: {
  conversation: ConversationDto;
  active: boolean;
  onSelect: (id: string) => void;
  showChannelBadge?: boolean;
  /** Selection mode: a click toggles the row instead of opening the chat. */
  selecting?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
  /** Given only when the user may delete chats (communications.delete): enables the row menu. */
  onDelete?: (id: string) => void;
  onStartSelect?: (id: string) => void;
}) {
  const t = useTranslations("chat");
  const [menuOpen, setMenuOpen] = useState(false);

  const name = resolveDisplayName(c, t("list.unknownContact"));
  const isOutbound = c.lastMessageDirection === "Outbound";
  const raw = c.lastMessagePreview?.trim() ?? "";
  const unread = c.unreadCount > 0;
  const hasMenu = !!onDelete && !selecting;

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
    <div
      className="group relative"
      onContextMenu={(e) => {
        if (!hasMenu) return;
        e.preventDefault();
        setMenuOpen(true);
      }}
    >
      <button
        type="button"
        data-testid="conversation-row"
        data-active={active}
        data-selected={selecting ? selected : undefined}
        aria-pressed={selecting ? selected : undefined}
        onClick={() => (selecting ? onToggle?.(c.id) : onSelect(c.id))}
        className={cn(
          "relative flex w-full items-start gap-2.5 border-b border-border-soft px-3 py-2.5 text-left transition-colors",
          selecting && selected
            ? "bg-selected"
            : active && !selecting
              ? "bg-selected before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent-primary"
              : "hover:bg-fill",
          hasMenu && "pr-9"
        )}
      >
        {selecting && (
          <Checkbox checked={selected} tabIndex={-1} aria-hidden className="pointer-events-none mt-2 shrink-0" />
        )}
        <div className="relative shrink-0">
          <ChatAvatar name={name} src={c.avatarUrl} size={32} />
          {showChannelBadge && <ChannelCode channel={c.channel} className="absolute -right-1.5 -bottom-1 h-3.5 px-0.5 text-[8px]" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-[13px] text-text-primary", unread ? "font-semibold" : "font-medium")}>
              {name}
            </span>
            {ago && raw && <span className="shrink-0 text-[11px] text-text-tertiary tabular-nums">{ago}</span>}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-[12px]", unread ? "text-text-primary" : "text-text-secondary")}>
              {preview}
            </span>
            {unread && (
              <span
                data-testid="row-unread"
                title={String(c.unreadCount)}
                aria-label={String(c.unreadCount)}
                className={cn(
                  "flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-accent-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums",
                  hasMenu && "group-hover:opacity-0"
                )}
              >
                {c.unreadCount > 99 ? "99+" : c.unreadCount}
              </span>
            )}
          </div>
        </div>
      </button>

      {hasMenu && (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            aria-label={t("list.rowMenu")}
            data-testid="conversation-row-menu"
            className={cn(
              "absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition-opacity outline-none hover:bg-surface hover:text-text-primary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring",
              menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            )}
          >
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-48">
            {onStartSelect && (
              <DropdownMenuItem onClick={() => onStartSelect(c.id)}>
                <CircleCheck /> {t("list.select")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onClick={() => onDelete?.(c.id)} data-testid="conversation-row-delete">
              <Trash2 /> {t("list.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

export const ConversationRow = memo(ConversationRowBase);
