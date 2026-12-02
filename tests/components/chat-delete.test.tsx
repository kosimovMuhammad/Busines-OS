import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConversationList } from "@/components/communications/conversation-list";
import type { ConversationDto } from "@/lib/chat/types";
import { mockApi, renderChat } from "./utils";

// Deleting chats from the inbox list: one from the row menu, or many with "select" + "select all".

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/communications",
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.unstubAllGlobals());

const chat = (id: string, name: string): ConversationDto =>
  ({
    id, channel: "Telegram", channelAccountId: "bot", contactId: null, isLinked: false, displayName: name, username: null,
    avatarUrl: null, isVerified: false, lastMessagePreview: "hi", lastMessageAt: "2026-11-10T10:00:00Z",
    lastMessageDirection: "Inbound", lastMessageStatus: "Received", lastInboundAt: null, unreadCount: 0, isArchived: false,
    assignedUserId: null, assignedUserName: null, windowExpiresAt: null, createdAt: "2026-11-10T10:00:00Z",
  }) as ConversationDto;

function setup(permissionKeys: string[]) {
  let items = [chat("c1", "Anna"), chat("c2", "Bahrom"), chat("c3", "Dilnoza")];
  const api = mockApi([
    { match: /^GET \/users\/me\/permissions$/, body: { userId: "me", roleId: "r", roleName: "x", permissionKeys, overrides: [] } },
    { match: /^GET \/conversations\?/, body: () => ({ items, nextCursor: null, hasMore: false }) },
    {
      match: /^DELETE \/conversations\/c\d$/,
      status: 204,
      body: ({ url }: { url: URL }) => {
        items = items.filter((c) => !url.pathname.endsWith(c.id));
        return null;
      },
    },
    {
      match: /^POST \/conversations\/bulk-delete$/,
      body: ({ body }: { body: unknown }) => {
        const ids = (body as { ids: string[] }).ids;
        items = items.filter((c) => !ids.includes(c.id));
        return { deleted: ids.length, failed: [] };
      },
    },
  ]);
  const onActiveDeleted = vi.fn();
  renderChat(<ConversationList channel="Telegram" activeId="c2" onSelect={vi.fn()} onActiveDeleted={onActiveDeleted} onChannelChange={vi.fn()} />, "Manager");
  return { ...api, onActiveDeleted };
}

const ALL = ["communications.read", "communications.create", "communications.update", "communications.delete"];

describe("deleting chats", () => {
  it("deletes one chat from its row menu after confirming", async () => {
    const { calls } = setup(ALL);
    await screen.findByText("Anna");

    const row = screen.getByText("Anna").closest(".group") as HTMLElement;
    await userEvent.click(within(row).getByTestId("conversation-row-menu"));
    await userEvent.click(await screen.findByTestId("conversation-row-delete"));
    expect(await screen.findByText("Delete this chat?")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("confirm-delete-chats"));

    await waitFor(() => expect(screen.queryByText("Anna")).toBeNull());
    expect(calls.some((c) => c.method === "DELETE" && c.url.pathname === "/conversations/c1")).toBe(true);
    expect(screen.getByText("Bahrom")).toBeInTheDocument();
  });

  it("selects all chats and deletes them in one request, closing the open one", async () => {
    const { calls, onActiveDeleted } = setup(ALL);
    await screen.findByText("Anna");

    await userEvent.click(screen.getByTestId("select-chats-button"));
    await userEvent.click(screen.getByTestId("select-all"));
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    // Clicking a row in selection mode toggles it instead of opening the chat.
    await userEvent.click(screen.getByText("Dilnoza"));
    expect(screen.getByText("2 selected")).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("delete-selected"));
    expect(await screen.findByText("Delete 2 chats?")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("confirm-delete-chats"));

    await waitFor(() => expect(screen.queryByText("Anna")).toBeNull());
    expect(screen.queryByText("Bahrom")).toBeNull();
    expect(screen.getByText("Dilnoza")).toBeInTheDocument();
    expect(calls.find((c) => c.url.pathname === "/conversations/bulk-delete")?.body).toEqual({ ids: ["c1", "c2"] });
    expect(onActiveDeleted).toHaveBeenCalled(); // c2 was open
    expect(screen.queryByTestId("selection-bar")).toBeNull();
  });

  it("a role without communications.delete gets no menu and no select button", async () => {
    setup(["communications.read", "communications.create", "communications.update"]);
    await screen.findByText("Anna");
    await waitFor(() => expect(screen.queryByTestId("select-chats-button")).toBeNull());
    expect(screen.queryByTestId("conversation-row-menu")).toBeNull();
  });
});

describe("ConversationDeleted (realtime)", () => {
  it("drops the chat from the list and tells the page to close it, without refetching it (no 404)", async () => {
    const { makeStore } = await import("@/store/store");
    const { conversationsApi } = await import("@/lib/api/conversations.api");
    const { registerChatHandlers } = await import("@/lib/chat/realtime");
    const { onChatDeleted } = await import("@/lib/chat/deleted-chats");

    const { calls } = mockApi([
      { match: /^GET \/conversations\?/, body: { items: [chat("c1", "Anna"), chat("c2", "Bahrom")], nextCursor: null, hasMore: false } },
      { match: /^GET \/conversations\/c1$/, body: chat("c1", "Anna") },
    ]);
    const store = makeStore();
    await store.dispatch(conversationsApi.endpoints.getConversations.initiate({ channel: "Telegram" }));
    const open = store.dispatch(conversationsApi.endpoints.getConversation.initiate("c1"));
    await open;

    const handlers = new Map<string, (p: unknown) => void>();
    const connection = { on: (n: string, fn: (p: unknown) => void) => handlers.set(n, fn), onreconnected: () => undefined };
    registerChatHandlers(connection as never, store.dispatch, () => "me");
    const closed: string[] = [];
    const stop = onChatDeleted((id) => closed.push(id));

    handlers.get("ConversationDeleted")?.({ conversationId: "c1" });

    const list = conversationsApi.endpoints.getConversations.select({ channel: "Telegram" })(store.getState());
    expect(list.data?.items.map((c) => c.id)).toEqual(["c2"]);
    expect(closed).toEqual(["c1"]);
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c.url.pathname === "/conversations/c1")).toHaveLength(1); // only the initial load
    stop();
    open.unsubscribe();
  });
});
