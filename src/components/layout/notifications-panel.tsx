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
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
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

type Tab = "all" | "mentions" | "assigned" | "calls";
const TAB_TYPES: Record<Exclude<Tab, "all">, NotificationType[]> = {
  mentions: ["MentionInComment"],
  assigned: ["DealAssigned", "TaskAssigned", "LeadAssigned"],
  calls: ["IncomingCall", "MissedCall"],
};
// quiet tint per kind of event: danger for misses / overdue, success for money, accent for the rest
function tone(type: NotificationType) {
  if (type === "MissedCall" || type === "TaskOverdue") return "bg-danger-bg text-danger";
  if (type === "PaymentReceived") return "bg-success-bg text-success";
  if (type === "TaskDue") return "bg-warning-bg text-warning";
  return "bg-fill text-text-secondary";
}

/** Design S5: notifications as a slide-over on the right, filtered by kind and grouped by day. */
export function NotificationsPanel() {
  const t = useTranslations("topbar.notifications");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");

  // Kept live by the NotificationCreated / Updated / UnreadNotificationCountChanged hub events.
  const { data: unread } = useGetUnreadNotificationCountQuery();
  const { data, isLoading } = useGetNotificationsQuery({ limit: 20 });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();

  const count = unread?.count ?? 0;
  const countLabel = count > 9 ? "9+" : String(count);
  const all = data?.data ?? [];
  const inTab = (n: Notification, k: Tab) => k === "all" || TAB_TYPES[k].includes(n.type);
  const shown = all.filter((n) => inTab(n, tab));
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const groups = [
    { key: "today", items: shown.filter((n) => new Date(n.updatedAt ?? n.createdAt) >= startOfToday) },
    { key: "earlier", items: shown.filter((n) => new Date(n.updatedAt ?? n.createdAt) < startOfToday) },
  ].filter((g) => g.items.length);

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

  const row = (notification: Notification) => {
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
        className="group flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-fill focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {channel || notification.avatarUrl ? (
          <ChatAvatar name={name} src={notification.avatarUrl} size={28} channel={channel} />
        ) : (
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", tone(notification.type))}>
            <Icon className="size-3.5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-text-primary">{name}</p>
          <p className="line-clamp-2 text-[12px] text-text-secondary">{text}</p>
          <p className="mt-0.5 text-[11px] text-text-tertiary">
            {formatDistanceToNow(when, { addSuffix: true, locale: locale === "ru" ? ruLocale : undefined })}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {n > 1 ? (
            <span
              data-testid="notification-count"
              className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
            >
              {n > 99 ? "99+" : n}
            </span>
          ) : (
            !notification.isRead && <span data-testid="notification-unread-dot" className="mt-1 size-1.5 rounded-full bg-accent-primary" />
          )}
          {n > 1 && !notification.isRead && <span data-testid="notification-unread-dot" className="sr-only" />}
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
                  className="flex size-6 items-center justify-center rounded-md text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface hover:text-text-primary focus-visible:opacity-100"
                />
              }
            >
              <Eye className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>{t("open")}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-label={t("title")}
        data-testid="notifications-bell"
        onClick={() => setOpen(true)}
        className="relative flex size-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-fill hover:text-text-primary"
      >
        <Bell className="size-4" strokeWidth={1.75} />
        {count > 0 && (
          <span
            data-testid="notifications-badge"
            className="absolute top-0 right-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-danger px-1 text-[9px] leading-none font-semibold text-white"
          >
            {countLabel}
          </span>
        )}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent showCloseButton={false} className="flex w-full flex-col gap-0 p-0 sm:max-w-[380px]" data-testid="notifications-popover">
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
            <SheetTitle className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
              {t("title")}
              {count > 0 && <span className="rounded-full bg-selected px-1.5 py-0.5 text-[11px] font-medium text-selected-ink">{t("newCount", { count })}</span>}
            </SheetTitle>
            {count > 0 && (
              <button
                type="button"
                data-testid="notifications-mark-all"
                onClick={() => markAllRead()}
                disabled={isMarkingAll}
                className="text-[12px] text-accent-text hover:underline disabled:opacity-50"
              >
                {t("markAllRead")}
              </button>
            )}
          </div>
          <div className="flex gap-3 border-b border-border-subtle px-4" role="tablist">
            {(["all", "mentions", "assigned", "calls"] as Tab[]).map((k) => {
              const c = k === "all" ? 0 : all.filter((n) => inTab(n, k) && !n.isRead).length;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn(
                    "-mb-px h-8 border-b-2 text-[12px]",
                    tab === k ? "border-accent-primary font-medium text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"
                  )}
                >
                  {t(`tabs.${k}`)}
                  {c > 0 && <span className="ml-1 text-text-tertiary tabular-nums">{c}</span>}
                </button>
              );
            })}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2" data-testid="notifications-list">
            {isLoading ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : shown.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
                <BellOff className="size-5 text-text-tertiary" />
                <p className="text-[13px] text-text-tertiary">{t("empty")}</p>
              </div>
            ) : (
              groups.map((g) => (
                <section key={g.key} className="mb-2">
                  <p className="px-2 pt-1 pb-1 text-[11px] font-medium text-text-tertiary">{t(g.key)}</p>
                  {g.items.map(row)}
                </section>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
