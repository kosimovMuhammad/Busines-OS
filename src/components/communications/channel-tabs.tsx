"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useRole } from "@/lib/hooks/useRole";
import { CHANNEL_LABEL_KEY, CHANNEL_THEME, TAB_CHANNELS } from "@/lib/chat/channels";
import type { ChatChannel } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChannelIcon } from "./channel-icons";

export function ChannelTabs({
  active,
  onChange,
}: {
  active: ChatChannel;
  onChange: (channel: ChatChannel) => void;
}) {
  const t = useTranslations("chat");
  const { hasRole } = useRole();
  const canManageIntegrations = hasRole(["Owner", "Admin"]);

  const { data: counts } = useGetUnreadCountsQuery();
  // SMS only appears once that channel actually has conversations.
  const { data: smsProbe } = useGetConversationsQuery({ channel: "Sms", limit: 1 });
  const hasSms = (smsProbe?.items.length ?? 0) > 0;

  const unreadFor = (ch: ChatChannel) =>
    counts?.channels.find((c) => c.channel === ch)?.unreadCount ?? 0;

  const channels: ChatChannel[] = hasSms ? [...TAB_CHANNELS, "Sms"] : TAB_CHANNELS;

  return (
    <div className="flex items-center gap-2 border-b border-border-subtle bg-surface px-3 md:px-5">
      <div
        role="tablist"
        aria-label={t("tabs.label")}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {channels.map((ch) => {
          const theme = CHANNEL_THEME[ch];
          const isActive = ch === active;
          const unread = unreadFor(ch);
          return (
            <button
              key={ch}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onChange(ch)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 px-3 py-3.5 text-sm font-medium transition-colors md:px-4",
                isActive ? "text-text-primary" : "text-text-tertiary hover:text-text-secondary"
              )}
            >
              <span style={{ color: theme.color }} className="flex">
                <ChannelIcon channel={ch} size={18} />
              </span>
              <span className={cn(isActive && "font-semibold")}>{t(`channels.${CHANNEL_LABEL_KEY[ch]}`)}</span>
              {unread > 0 && (
                <span
                  data-testid={`unread-badge-${ch}`}
                  className={cn(
                    "flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                    ch === "Instagram"
                      ? "bg-[#d62976] text-white"
                      : "bg-surface-elevated text-text-secondary"
                  )}
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
              {isActive && (
                <span
                  className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full"
                  style={{ background: theme.underline }}
                />
              )}
            </button>
          );
        })}
      </div>

      {canManageIntegrations && (
        <Link
          href="/settings/integrations"
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-accent-gradient px-3 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 md:text-sm"
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">{t("connectChannel")}</span>
        </Link>
      )}
    </div>
  );
}
