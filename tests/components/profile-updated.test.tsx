import type * as signalR from "@microsoft/signalr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { makeStore } from "@/store/store";
import { contactsApi } from "@/lib/api/contacts.api";
import { conversationsApi } from "@/lib/api/conversations.api";
import { registerChatHandlers } from "@/lib/chat/realtime";
import type { ConversationDto } from "@/lib/chat/types";
import { mockApi } from "./utils";

// Regression: a new Instagram customer stayed "Instagram <id>" in the inbox until a hard reload (Ctrl+F5),
// because the ContactProfileUpdated payload was ignored and the CRM contact cache was never refreshed.

const conversation: ConversationDto = {
  id: "conv-1",
  channel: "Instagram",
  channelAccountId: "acc-1",
  contactId: "contact-1",
  isLinked: true,
  displayName: "Instagram 17900000000000001",
  username: null,
  avatarUrl: null,
  isVerified: false,
  lastMessagePreview: "hello",
  lastMessageAt: "2026-11-10T10:00:00Z",
  lastMessageDirection: "Inbound",
  lastMessageStatus: "Received",
  lastInboundAt: "2026-11-10T10:00:00Z",
  unreadCount: 1,
  isArchived: false,
  assignedUserId: null,
  assignedUserName: null,
  windowExpiresAt: null,
  createdAt: "2026-11-10T10:00:00Z",
} as ConversationDto;

function fakeConnection() {
  const handlers = new Map<string, (payload: unknown) => void>();
  const connection = {
    on: (name: string, fn: (payload: unknown) => void) => handlers.set(name, fn),
    onreconnected: () => undefined,
  } as unknown as signalR.HubConnection;
  return { connection, emit: (name: string, payload: unknown) => handlers.get(name)?.(payload) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ContactProfileUpdated", () => {
  it("shows the real name at once in the chat list and header, and refetches the CRM contact", async () => {
    let contactName = "Instagram 17900000000000001";
    const { calls } = mockApi([
      { match: /^GET \/conversations\/conv-1$/, body: () => conversation },
      { match: /^GET \/conversations\?/, body: () => ({ items: [conversation], nextCursor: null }) },
      { match: /^GET \/contacts\/contact-1$/, body: () => ({ id: "contact-1", firstName: contactName, lastName: null }) },
    ]);
    const store = makeStore();
    await store.dispatch(conversationsApi.endpoints.getConversations.initiate({}));
    await store.dispatch(conversationsApi.endpoints.getConversation.initiate("conv-1"));
    await store.dispatch(contactsApi.endpoints.getContact.initiate("contact-1"));

    const { connection, emit } = fakeConnection();
    registerChatHandlers(connection, store.dispatch, () => "me");

    contactName = "Jamshed K"; // the server now has the fetched profile
    emit("ContactProfileUpdated", {
      conversationId: "conv-1",
      channel: "Instagram",
      contactId: "contact-1",
      displayName: "Jamshed K",
      username: "jamshed",
      avatarUrl: "https://files.test/a.jpg",
      isVerified: true,
    });

    // Patched synchronously from the payload - no reload, no waiting for a refetch.
    const list = conversationsApi.endpoints.getConversations.select({})(store.getState());
    expect(list.data?.items[0]).toMatchObject({ displayName: "Jamshed K", username: "jamshed", avatarUrl: "https://files.test/a.jpg", isVerified: true });
    const single = conversationsApi.endpoints.getConversation.select("conv-1")(store.getState());
    expect(single.data?.displayName).toBe("Jamshed K");

    // The contact lives in another cache (details panel, /contacts): it is refetched.
    await waitFor(() => {
      const contact = contactsApi.endpoints.getContact.select("contact-1")(store.getState());
      expect(contact.data?.firstName).toBe("Jamshed K");
    });
    expect(calls.filter((c) => c.url.pathname === "/contacts/contact-1")).toHaveLength(2);
  });

  it("without a conversation id it only refreshes the lists", async () => {
    mockApi([{ match: /^GET \/conversations\?/, body: () => ({ items: [conversation], nextCursor: null }) }]);
    const store = makeStore();
    await store.dispatch(conversationsApi.endpoints.getConversations.initiate({}));
    const { connection, emit } = fakeConnection();
    registerChatHandlers(connection, store.dispatch, () => "me");

    expect(() => emit("ContactProfileUpdated", {})).not.toThrow();
  });
});
