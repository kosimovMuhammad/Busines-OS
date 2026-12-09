"use client";

import { useTranslations } from "next-intl";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { CHANNEL_LABEL_KEY, TAB_CHANNELS } from "@/lib/chat/channels";
import type { ChatChannel } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChannelIcon } from "./channel-icons";

/** Monochrome channel codes of the Nexus OS inbox (channels are told apart by code, not brand colour). */
export const CHANNEL_CODE: Record<ChatChannel, string> = {
  Whatsapp: "WA",
  Telegram: "TG",
  Instagram: "IG",
  Email: "@",
  Sms: "SMS",
  PhoneCall: "TEL",
  ManualNote: "N",
};

export function ChannelCode({ channel, className }: { channel: ChatChannel; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] border border-border-strong bg-surface px-1 text-[9px] leading-none font-semibold text-text-secondary",
        className
      )}
    >
      {CHANNEL_CODE[channel]}
    </span>
  );
}

// Brand ink for the selected channel only; the rest stay neutral so the row reads as one control.
const ACTIVE_ICON_CLASS: Partial<Record<ChatChannel, string>> = {
  Whatsapp: "text-[#25d366]",
  Telegram: "text-[#2aabee]",
  Email: "text-text-primary",
  Sms: "text-text-primary",
};

/** Channel filter of the conversation list: icon, name and unread count per channel. */
export function ChannelTabs({
  active,
  onChange,
}: {
  active: ChatChannel;
  onChange: (channel: ChatChannel) => void;
}) {
  const t = useTranslations("chat");

  const { data: counts } = useGetUnreadCountsQuery();
  // SMS only appears once that channel actually has conversations.
  const { data: smsProbe } = useGetConversationsQuery({ channel: "Sms", limit: 1 });
  const hasSms = (smsProbe?.items.length ?? 0) > 0;

  const unreadFor = (ch: ChatChannel) =>
    counts?.channels.find((c) => c.channel === ch)?.unreadCount ?? 0;

  const channels: ChatChannel[] = hasSms ? [...TAB_CHANNELS, "Sms"] : TAB_CHANNELS;

  return (
    <div
      role="tablist"
      aria-label={t("tabs.label")}
      className="flex items-center gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]"
    >
      {channels.map((ch) => {
        const isActive = ch === active;
        const unread = unreadFor(ch);
        const label = t(`channels.${CHANNEL_LABEL_KEY[ch]}`);
        return (
          <button
            key={ch}
            role="tab"
            type="button"
            aria-selected={isActive}
            aria-label={label}
            onClick={() => onChange(ch)}
            className={cn(
              "group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] transition-colors",
              isActive
                ? "bg-fill font-medium text-text-primary shadow-[inset_0_0_0_1px_var(--border-subtle)]"
                : "text-text-secondary hover:bg-fill/60 hover:text-text-primary"
            )}
          >
            <ChannelIcon
              channel={ch}
              size={13}
              mono={!isActive}
              className={cn("shrink-0", isActive ? ACTIVE_ICON_CLASS[ch] : "opacity-70 group-hover:opacity-100")}
            />
            <span>{label}</span>
            {unread > 0 && (
              <span
                data-testid={`unread-badge-${ch}`}
                className={cn(
                  "min-w-[18px] rounded-full px-1.5 text-center text-[10px] leading-[16px] font-semibold tabular-nums",
                  isActive ? "bg-accent-primary text-primary-foreground" : "bg-fill text-text-secondary"
                )}
              >
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
