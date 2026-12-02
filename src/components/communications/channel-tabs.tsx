"use client";

import { useTranslations } from "next-intl";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { CHANNEL_LABEL_KEY, TAB_CHANNELS } from "@/lib/chat/channels";
import type { ChatChannel } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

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

/** "Каналы WA TG IG @ SMS": the channel filter inside the conversation list. */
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
    <div className="flex items-center gap-1.5 px-3 pb-2">
      <span className="shrink-0 text-[11px] text-text-tertiary">{t("list.channelsLabel")}</span>
      <div role="tablist" aria-label={t("tabs.label")} className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
        {channels.map((ch) => {
          const isActive = ch === active;
          const unread = unreadFor(ch);
          return (
            <button
              key={ch}
              role="tab"
              type="button"
              aria-selected={isActive}
              title={t(`channels.${CHANNEL_LABEL_KEY[ch]}`)}
              aria-label={t(`channels.${CHANNEL_LABEL_KEY[ch]}`)}
              onClick={() => onChange(ch)}
              className={cn(
                "inline-flex h-5 shrink-0 items-center gap-1 rounded-[4px] border px-1 text-[10px] font-semibold transition-colors",
                isActive
                  ? "border-acc-300 bg-selected text-selected-ink"
                  : "border-border-strong bg-surface text-text-secondary hover:bg-fill"
              )}
            >
              {CHANNEL_CODE[ch]}
              {unread > 0 && (
                <span
                  data-testid={`unread-badge-${ch}`}
                  className="text-[10px] font-semibold text-accent-primary tabular-nums"
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
