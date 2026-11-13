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
          "flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors",
          selecting && selected
            ? "bg-accent-primary/10"
            : active && !selecting
              ? "bg-surface-elevated"
              : "hover:bg-surface-elevated/60",
          hasMenu && "pr-12"
        )}
      >
        {selecting && (
          <Checkbox checked={selected} tabIndex={-1} aria-hidden className="pointer-events-none shrink-0" />
        )}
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
            className={cn("size-2.5 shrink-0 rounded-full bg-accent-secondary", hasMenu && "group-hover:opacity-0")}
          />
        )}
      </button>

      {hasMenu && (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            aria-label={t("list.rowMenu")}
            data-testid="conversation-row-menu"
            className={cn(
              "absolute top-1/2 right-3 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary transition-opacity outline-none hover:bg-surface hover:text-text-primary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-border-glow",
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
