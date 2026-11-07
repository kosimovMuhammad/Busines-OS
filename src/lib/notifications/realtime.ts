import type * as signalR from "@microsoft/signalr";
import { notificationsApi } from "@/lib/api/notifications.api";
import type { AppDispatch } from "@/lib/chat/cache";
import type { Notification } from "@/types/api";
import { sortNotifications } from "./route";

// SignalR events on /hubs/messaging, sent only to the affected user's own tabs (handoff section 13):
//  NotificationCreated            NotificationDto  -> add on top
//  NotificationUpdated            NotificationDto  -> replace the row with the same id
//  UnreadNotificationCountChanged { unreadCount }  -> bell badge (unread ROWS, one per chat)
// They patch every cached GET /notifications page, so the open popover updates without a refetch.

function patchLists(dispatch: AppDispatch, fn: (items: Notification[]) => Notification[]) {
  dispatch((d: AppDispatch, getState: () => unknown) => {
    const cached = notificationsApi.util.selectCachedArgsForQuery(
      getState() as Parameters<typeof notificationsApi.util.selectCachedArgsForQuery>[0],
      "getNotifications"
    );
    for (const args of cached) {
      d(
        notificationsApi.util.updateQueryData("getNotifications", args, (draft) => {
          const before = draft.data.length;
          draft.data = sortNotifications(fn(draft.data)).slice(0, Math.max(args.limit ?? 20, before));
        })
      );
    }
  });
}

export function upsertNotification(items: Notification[], n: Notification): Notification[] {
  const i = items.findIndex((x) => x.id === n.id);
  if (i < 0) return [n, ...items];
  const next = [...items];
  next[i] = n;
  return next;
}

export function registerNotificationHandlers(connection: signalR.HubConnection, dispatch: AppDispatch) {
  const onNotification = (n: Notification) => patchLists(dispatch, (items) => upsertNotification(items, n));
  connection.on("NotificationCreated", onNotification);
  connection.on("NotificationUpdated", onNotification);

  connection.on("UnreadNotificationCountChanged", (e: { unreadCount: number }) => {
    dispatch(
      notificationsApi.util.updateQueryData("getUnreadNotificationCount", undefined, (draft) => {
        draft.count = e.unreadCount;
      })
    );
    // read-all only sends this event with 0: mark every cached row read.
    if (e.unreadCount === 0) {
      patchLists(dispatch, (items) =>
        items.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt: n.readAt ?? new Date().toISOString() }))
      );
    }
  });

  // Events may have been missed while disconnected.
  connection.onreconnected(() => {
    dispatch(
      notificationsApi.util.invalidateTags([
        { type: "Notifications", id: "LIST" },
        { type: "Notifications", id: "COUNT" },
      ])
    );
  });
}
