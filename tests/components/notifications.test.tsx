import { describe, it, expect, vi, afterEach } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockApi, renderChat } from "./utils";
import { notificationRoute, sortNotifications } from "@/lib/notifications/route";
import { registerNotificationHandlers } from "@/lib/notifications/realtime";
import { NotificationsPanel } from "@/components/layout/notifications-panel";
import type { Notification } from "@/types/api";

const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  push.mockClear();
});

const n = (over: Partial<Notification>): Notification => ({
  id: "n1",
  type: "NewMessage",
  title: "Anna Petrova",
  body: "Hello there",
  relatedEntityType: "conversation",
  relatedEntityId: "c1",
  isRead: false,
  createdAt: "2026-11-07T10:00:00Z",
  readAt: null,
  channel: "Telegram",
  avatarUrl: null,
  updatedAt: "2026-11-07T10:00:00Z",
  count: 1,
  messageId: "m1",
  deepLink: null,
  ...over,
});

describe("notificationRoute", () => {
  it("chat message -> channel tab + conversation + message", () => {
    expect(notificationRoute(n({}))).toBe("/communications?channel=Telegram&c=c1&message=m1");
    expect(notificationRoute(n({ channel: "Instagram", messageId: null }))).toBe("/communications?channel=Instagram&c=c1");
    expect(notificationRoute(n({ channel: "Email" }))).toContain("channel=Email");
  });
  it("calls -> communications", () => {
    expect(
      notificationRoute(n({ type: "MissedCall", relatedEntityType: "call", relatedEntityId: "k1", channel: null }))
    ).toBe("/communications");
  });
  it("domain notifications keep their detail routes, unknown ones have none", () => {
    expect(
      notificationRoute(n({ type: "DealAssigned", relatedEntityType: "Deal", relatedEntityId: "d1", channel: null }))
    ).toBe("/deals/d1");
    expect(
      notificationRoute(n({ type: "RoleChanged", relatedEntityType: null, relatedEntityId: null, channel: null }))
    ).toBeNull();
  });
  it("sorts by updatedAt (a new message bumps the row), newest first", () => {
    const sorted = sortNotifications([
      n({ id: "a", updatedAt: "2026-11-07T09:00:00Z" }),
      n({ id: "b", updatedAt: "2026-11-07T11:00:00Z" }),
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

describe("NotificationsPanel", () => {
  const routes = (items: Notification[], unread = items.filter((i) => !i.isRead).length) => [
    { match: /^GET \/notifications\/unread-count/, body: { count: unread } },
    { match: /^GET \/notifications\?/, body: { data: items, page: 1, limit: 20, total: items.length } },
    { match: /^PATCH \/notifications\/.+\/read/, body: {} },
    { match: /^PATCH \/notifications\/read-all/, body: {} },
  ];
  const openPanel = async () => {
    await userEvent.click(await screen.findByTestId("notifications-bell"));
    return screen.findByTestId("notifications-list");
  };

  it("one row per chat: name, one-line preview, count, unread dot, eye; no 'View all'", async () => {
    mockApi(
      routes([
        n({ id: "a", count: 3, title: "Anna Petrova", body: "Is the order ready?" }),
        n({ id: "b", channel: "Instagram", title: "mm", body: "Hi", isRead: true, relatedEntityId: "c2", messageId: "m2" }),
        n({ id: "c", type: "MissedCall", channel: null, relatedEntityType: "call", relatedEntityId: "k", title: "E2E Agent", body: "Missed video call" }),
      ])
    );
    renderChat(<NotificationsPanel />);
    const box = await openPanel();
    const items = await within(box).findAllByTestId("notification-item");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText("Anna Petrova")).toBeInTheDocument();
    expect(within(items[0]).getByText("Is the order ready?")).toBeInTheDocument();
    expect(within(items[0]).getByTestId("notification-count")).toHaveTextContent("3");
    expect(within(items[0]).getByTestId("notification-unread-dot")).toBeInTheDocument();
    expect(within(items[0]).getByTestId("notification-open")).toHaveAccessibleName("Open");
    expect(within(items[1]).queryByTestId("notification-unread-dot")).not.toBeInTheDocument();
    expect(within(items[1]).queryByTestId("notification-count")).not.toBeInTheDocument();
    expect(within(items[2]).getByText("Missed video call")).toBeInTheDocument();
    expect(screen.queryByText(/view all/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("notifications-mark-all")).toHaveTextContent("Mark all as read");
    expect(screen.getByTestId("notifications-badge")).toHaveTextContent("2");
  });

  it("badge caps at 9+, and mark-all is hidden when nothing is unread", async () => {
    mockApi(routes([n({ id: "a" })], 12));
    const first = renderChat(<NotificationsPanel />);
    expect(await screen.findByTestId("notifications-badge")).toHaveTextContent("9+");
    first.unmount();
    mockApi(routes([n({ id: "a", isRead: true })], 0));
    renderChat(<NotificationsPanel />);
    await openPanel();
    expect(screen.queryByTestId("notifications-badge")).not.toBeInTheDocument();
    expect(screen.queryByTestId("notifications-mark-all")).not.toBeInTheDocument();
  });

  it("keeps the empty state", async () => {
    mockApi(routes([]));
    renderChat(<NotificationsPanel />);
    await openPanel();
    expect(await screen.findByText("You're all caught up.")).toBeInTheDocument();
  });

  it("the eye opens the exact chat message and marks the notification read", async () => {
    const { calls } = mockApi(routes([n({ id: "a" })]));
    renderChat(<NotificationsPanel />);
    const box = await openPanel();
    await userEvent.click(await within(box).findByTestId("notification-open"));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/communications?channel=Telegram&c=c1&message=m1");
    await waitFor(() =>
      expect(calls.some((c) => c.method === "PATCH" && c.url.pathname === "/notifications/a/read")).toBe(true)
    );
  });

  it("clicking the row navigates once", async () => {
    mockApi(routes([n({ id: "a" })]));
    renderChat(<NotificationsPanel />);
    const box = await openPanel();
    await userEvent.click(await within(box).findByText("Hello there"));
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("mark all as read calls PATCH /notifications/read-all", async () => {
    const { calls } = mockApi(routes([n({ id: "a" })]));
    renderChat(<NotificationsPanel />);
    await openPanel();
    await userEvent.click(screen.getByTestId("notifications-mark-all"));
    await waitFor(() => expect(calls.some((c) => c.url.pathname === "/notifications/read-all")).toBe(true));
  });

  it("SignalR events update the open list and the bell live", async () => {
    mockApi(routes([n({ id: "a", title: "Anna Petrova" })]));
    const handlers: Record<string, (p: unknown) => void> = {};
    const { store } = renderChat(<NotificationsPanel />);
    registerNotificationHandlers(
      { on: (e: string, f: (p: unknown) => void) => (handlers[e] = f), onreconnected: () => {} } as never,
      store.dispatch as never
    );
    const box = await openPanel();
    await within(box).findAllByTestId("notification-item");

    act(() =>
      handlers.NotificationCreated(
        n({ id: "z", title: "New Person", body: "fresh", updatedAt: "2026-11-07T12:00:00Z", channel: "Whatsapp", relatedEntityId: "c9" })
      )
    );
    await waitFor(() => expect(within(box).getAllByTestId("notification-item")[0]).toHaveTextContent("New Person"));

    act(() => handlers.NotificationUpdated(n({ id: "a", body: "second message", count: 2, updatedAt: "2026-11-07T13:00:00Z" })));
    await waitFor(() => {
      const first = within(box).getAllByTestId("notification-item")[0];
      expect(first).toHaveTextContent("second message");
      expect(within(first).getByTestId("notification-count")).toHaveTextContent("2");
    });
    expect(within(box).getAllByTestId("notification-item")).toHaveLength(2);

    act(() => handlers.UnreadNotificationCountChanged({ unreadCount: 14 }));
    await waitFor(() => expect(screen.getByTestId("notifications-badge")).toHaveTextContent("9+"));
    act(() => handlers.UnreadNotificationCountChanged({ unreadCount: 0 }));
    await waitFor(() => expect(screen.queryByTestId("notifications-badge")).not.toBeInTheDocument());
    expect(within(box).queryAllByTestId("notification-unread-dot")).toHaveLength(0);
  });
});
