import type { Notification } from "@/types/api";

// relatedEntityType values come from the backend: "conversation" / "call" for the incoming-event
// notifications, PascalCase for the older domain ones (Deal, Contact, ...). Compared case-insensitively.
const ENTITY_ROUTE: Record<string, (id: string) => string> = {
  deal: (id) => `/deals/${id}`,
  contact: (id) => `/contacts/${id}`,
  invoice: (id) => `/invoices/${id}`,
  // Tasks have no detail route (they open from a sheet on the list page).
  task: () => "/tasks",
};

const CHAT_CHANNELS = new Set(["Telegram", "Whatsapp", "Instagram", "Email", "Sms"]);

export const isCallNotification = (n: Pick<Notification, "type">) =>
  n.type === "IncomingCall" || n.type === "MissedCall";

/**
 * Where a notification leads (app-relative path, locale is added by the router):
 *  - chat message  -> /communications?channel=<Channel>&c=<conversationId>&message=<messageId>
 *    (the chat opens on the right tab and scrolls to / loads the message via ?around=)
 *  - call          -> /communications (calls are colleague <-> colleague: there is no chat to open and
 *                     the call history REST route is not available to every role)
 *  - everything else -> the entity's detail page, or null.
 */
export function notificationRoute(n: Notification): string | null {
  const type = n.relatedEntityType?.toLowerCase();
  if (isCallNotification(n) || type === "call") return "/communications";
  if (type === "conversation" && n.relatedEntityId) {
    const params = new URLSearchParams();
    if (n.channel && CHAT_CHANNELS.has(n.channel)) params.set("channel", n.channel);
    params.set("c", n.relatedEntityId);
    if (n.messageId) params.set("message", n.messageId);
    return `/communications?${params.toString()}`;
  }
  if (type && n.relatedEntityId) return ENTITY_ROUTE[type]?.(n.relatedEntityId) ?? null;
  return null;
}

/** Newest first: updatedAt (a new message in the same chat bumps the row), else createdAt. */
export function sortNotifications<T extends Pick<Notification, "createdAt" | "updatedAt">>(list: T[]): T[] {
  const t = (n: T) => new Date(n.updatedAt ?? n.createdAt).getTime();
  return [...list].sort((a, b) => t(b) - t(a));
}
