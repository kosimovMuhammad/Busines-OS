"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import { ru as ruLocale } from "date-fns/locale";
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  Globe,
  BellOff,
  CircleCheck,
  Clock,
  Eye,
  Handshake,
  MessageCircle,
  MessageSquare,
  Receipt,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatAvatar } from "@/components/communications/chat-avatar";
import { cn } from "@/lib/utils";
import { useRouter } from "@/i18n/navigation";
import {
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from "@/lib/api/notifications.api";
import { isCallNotification, notificationRoute } from "@/lib/notifications/route";
import type { ChatChannel } from "@/lib/chat/types";
import type { Notification } from "@/types/api";
import type { NotificationType } from "@/types/enums";

const TYPE_ICON: Record<NotificationType, typeof Bell> = {
  DealAssigned: Handshake,
  DealStageChanged: TrendingUp,
  TaskAssigned: CircleCheck,
  TaskDue: Clock,
  TaskOverdue: AlertTriangle,
  MentionInComment: MessageSquare,
  LeadAssigned: UserPlus,
  PaymentReceived: Receipt,
  InviteAccepted: UserCheck,
  RoleChanged: ShieldCheck,
  NewMessage: MessageCircle,
  IncomingCall: Bell,
  MissedCall: Bell,
  WebFormSubmitted: Globe,
  BookingCreated: CalendarCheck,
};

const CHAT_CHANNELS = ["Telegram", "Whatsapp", "Instagram", "Email", "Sms"];

/** Avatar corner icon: the chat's channel, a phone for calls, none for domain notifications. */
function avatarChannel(n: Notification): ChatChannel | undefined {
  if (isCallNotification(n)) return "PhoneCall";
  return n.channel && CHAT_CHANNELS.includes(n.channel) ? (n.channel as ChatChannel) : undefined;
}

export function NotificationsPanel() {
  const t = useTranslations("topbar.notifications");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Kept live by the NotificationCreated / Updated / UnreadNotificationCountChanged hub events.
  const { data: unread } = useGetUnreadNotificationCountQuery();
  const { data, isLoading } = useGetNotificationsQuery({ limit: 20 });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();

  const count = unread?.count ?? 0;
  const countLabel = count > 9 ? "9+" : String(count);

  const handleOpenNotification = (notification: Notification) => {
    if (!notification.isRead) markRead(notification.id);
    const route = notificationRoute(notification);
    setOpen(false);
    if (route) router.push(route);
  };

  const preview = (n: Notification): string => {
    if (n.type === "IncomingCall" || n.type === "MissedCall") {
      const video = /video/i.test(n.body ?? "");
      const key = n.type === "IncomingCall" ? (video ? "incomingVideoCall" : "incomingCall") : video ? "missedVideoCall" : "missedCall";
      return t(key);
    }
    return n.body ?? "";
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={t("title")}
            data-testid="notifications-bell"
            className="relative flex size-9 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary"
          />
        }
      >
        <Bell className="size-[18px]" />
        {count > 0 && (
          <span
            data-testid="notifications-badge"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white"
          >
            {countLabel}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[22rem] p-0" align="end" data-testid="notifications-popover">
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <p className="text-sm font-semibold text-text-primary">{t("title")}</p>
          {count > 0 && (
            <button
              type="button"
              data-testid="notifications-mark-all"
              onClick={() => markAllRead()}
              disabled={isMarkingAll}
              className="text-xs text-accent-primary hover:underline disabled:opacity-50"
            >
              {t("markAllRead")}
            </button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto p-2" data-testid="notifications-list">
          {isLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !data || data.data.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <BellOff className="size-5 text-text-tertiary" />
              <p className="text-sm text-text-tertiary">{t("empty")}</p>
            </div>
          ) : (
            data.data.map((notification) => {
              const Icon = TYPE_ICON[notification.type] ?? Bell;
              const channel = avatarChannel(notification);
              const name = notification.title || t("unknownSender");
              const when = new Date(notification.updatedAt ?? notification.createdAt);
              const n = notification.count ?? 1;
              const text = preview(notification);
              return (
                <div
                  key={notification.id}
                  role="button"
                  tabIndex={0}
                  data-testid="notification-item"
                  data-unread={!notification.isRead}
                  data-channel={notification.channel ?? ""}
                  onClick={() => handleOpenNotification(notification)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleOpenNotification(notification);
                    }
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-border-glow focus-visible:outline-none",
                    !notification.isRead && "bg-surface-elevated/60"
                  )}
                >
                  {channel || notification.avatarUrl ? (
                    <ChatAvatar name={name} src={notification.avatarUrl} size={36} channel={channel} />
                  ) : (
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-text-tertiary">
                      <Icon className="size-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {!notification.isRead && (
                        <span data-testid="notification-unread-dot" className="size-1.5 shrink-0 rounded-full bg-accent-primary" />
                      )}
                      <p className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">{name}</p>
                      <span className="shrink-0 text-[11px] text-text-tertiary">
                        {formatDistanceToNow(when, { addSuffix: true, locale: locale === "ru" ? ruLocale : undefined })}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <p className="min-w-0 flex-1 truncate text-xs text-text-secondary">{text}</p>
                      {n > 1 && (
                        <span
                          data-testid="notification-count"
                          className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-accent-primary px-1.5 text-[10px] font-semibold text-white"
                        >
                          {n > 99 ? "99+" : n}
                        </span>
                      )}
                    </div>
                  </div>

                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-label={t("open")}
                          data-testid="notification-open"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenNotification(notification);
                          }}
                          className="flex size-8 shrink-0 items-center justify-center rounded-full text-text-tertiary transition-colors hover:bg-surface hover:text-text-primary"
                        />
                      }
                    >
                      <Eye className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent>{t("open")}</TooltipContent>
                  </Tooltip>
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
