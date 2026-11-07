import type * as signalR from "@microsoft/signalr";
import { chatBaseApi } from "@/lib/api/chatBase";
import { conversationsApi } from "@/lib/api/conversations.api";
import { messagesApi } from "@/lib/api/messages.api";
import { notifyChatConnectionReady } from "./connection";
import { noteTyping } from "./typing";
import {
  applyPinEvent,
  patchConversation,
  setReactions,
  upsertMessage,
  type AppDispatch,
} from "./cache";
import type {
  ConversationUpdatedEvent,
  PresenceChangedEvent,
  MessageDto,
  MessagePinnedEvent,
  ReactionChangedEvent,
} from "./types";

// Event names follow docs/api/FRONTEND_HANDOFF.md (section 6, "SignalR events").
// Handlers write straight into the RTK Query cache so the open chat updates
// without a refetch; list/badge data is refreshed with a debounced invalidation.

let invalidateTimer: ReturnType<typeof setTimeout> | null = null;

function refreshLists(dispatch: AppDispatch) {
  if (invalidateTimer) return;
  invalidateTimer = setTimeout(() => {
    invalidateTimer = null;
    dispatch(
      chatBaseApi.util.invalidateTags([
        { type: "Conversations", id: "LIST" },
        { type: "UnreadCounts", id: "LIST" },
      ])
    );
  }, 400);
}

export function registerChatHandlers(
  connection: signalR.HubConnection,
  dispatch: AppDispatch,
  getMyUserId: () => string | null
) {
  connection.on("MessageCreated", (message: MessageDto) => {
    // The sender's own optimistic copy (temp id) is dropped when the real one
    // arrives; matching is by id once the POST response replaced the temp one.
    upsertMessage(dispatch, message);
    refreshLists(dispatch);
  });

  const onChanged = (message: MessageDto) => {
    upsertMessage(dispatch, message);
    refreshLists(dispatch);
  };
  connection.on("MessageUpdated", onChanged);
  connection.on("MessageDeleted", onChanged);

  connection.on("ReactionChanged", (e: ReactionChangedEvent) => {
    setReactions(dispatch, e.conversationId, e.messageId, e.reactions, getMyUserId());
  });

  connection.on("MessagePinned", (e: MessagePinnedEvent) => {
    applyPinEvent(dispatch, e);
  });

  connection.on("ConversationUpdated", (e: ConversationUpdatedEvent) => {
    const { conversationId, ...patch } = e;
    patchConversation(dispatch, conversationId, patch);
    refreshLists(dispatch);
  });

  // Emitted once the background job fills the real name / avatar (Part C/H).
  connection.on("ContactProfileUpdated", (e: { conversationId?: string }) => {
    if (e?.conversationId) {
      dispatch(
        conversationsApi.util.invalidateTags([{ type: "Conversations", id: e.conversationId }])
      );
    }
    refreshLists(dispatch);
  });

  connection.on("Typing", (e: { conversationId: string; userId: string; userName: string }) => {
    if (e.userId !== getMyUserId()) noteTyping(e);
  });

  // CRM users' presence (company-wide). Patches the cached GET /presence/users list.
  connection.on("PresenceChanged", (e: PresenceChangedEvent) => {
    dispatch(
      conversationsApi.util.updateQueryData("getUsersPresence", undefined, (draft) => {
        const u = draft.find((x) => x.userId === e.userId);
        if (u) {
          u.isOnline = e.isOnline;
          u.lastSeenAt = e.lastSeenAt;
        } else draft.push({ userId: e.userId, name: "", isOnline: e.isOnline, lastSeenAt: e.lastSeenAt });
      })
    );
  });

  // Counters: everyone with access gets a hint to refetch; the reader gets the new number.
  connection.on("UnreadCountsChanged", () => refreshLists(dispatch));

  // The legacy event is still emitted for every stored message: use it as a
  // safety net for list/badge freshness.
  connection.on("newCommunication", () => refreshLists(dispatch));

  // After a reconnect we may have missed events: refresh everything cached.
  connection.onreconnected(() => {
    notifyChatConnectionReady();
    dispatch(
      chatBaseApi.util.invalidateTags([
        { type: "Conversations", id: "LIST" },
        { type: "UnreadCounts", id: "LIST" },
        { type: "Pinned" },
      ])
    );
    // Re-pull the newest page of every open history (older pages are kept by getMessages' merge).
    dispatch((d: AppDispatch, getState: () => unknown) => {
      const cached = messagesApi.util.selectCachedArgsForQuery(
        getState() as Parameters<typeof messagesApi.util.selectCachedArgsForQuery>[0],
        "getMessages"
      );
      const seen = new Set<string>();
      for (const arg of cached) {
        if (seen.has(arg.conversationId)) continue;
        seen.add(arg.conversationId);
        d(
          messagesApi.endpoints.getMessages.initiate(
            { conversationId: arg.conversationId },
            { forceRefetch: true, subscribe: false }
          )
        );
      }
    });
  });
}
