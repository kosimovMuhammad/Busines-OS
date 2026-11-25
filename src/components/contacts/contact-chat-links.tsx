"use client";

import { useTranslations } from "next-intl";
import { ChannelIcon } from "@/components/communications/channel-icons";
import { useOpenChat } from "@/lib/hooks/useOpenChat";
import { CHANNEL_LABEL_KEY } from "@/lib/chat/channels";
import { cn } from "@/lib/utils";
import type { ChatChannel } from "@/lib/chat/types";

/**
 * A contact's channels as small buttons: each opens that chat inside the CRM inbox (never the outside app).
 * Clicks stop here, so a button inside a clickable row does not also open the row.
 */
export function ContactChatLinks({
  contactId,
  chats,
  size = 11,
  max = 3,
  className,
}: {
  contactId: string;
  chats: { channel: ChatChannel; id: string }[];
  size?: number;
  max?: number;
  className?: string;
}) {
  const t = useTranslations("pages.contacts");
  const tCh = useTranslations("chat.channels");
  const { open, opening } = useOpenChat();
  if (chats.length === 0) return null;

  return (
    <span className={cn("flex shrink-0 items-center gap-0.5", className)}>
      {chats.slice(0, max).map((c) => {
        const label = t("openChat", { channel: tCh(CHANNEL_LABEL_KEY[c.channel]) });
        return (
          <button
            key={c.channel}
            type="button"
            disabled={opening}
            aria-label={label}
            title={label}
            onClick={(e) => {
              e.stopPropagation();
              void open(contactId, c.channel, c.id);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="flex items-center justify-center rounded p-0.5 text-text-tertiary opacity-80 hover:bg-surface-elevated hover:text-text-primary hover:opacity-100"
          >
            <ChannelIcon channel={c.channel} size={size} />
          </button>
        );
      })}
    </span>
  );
}
