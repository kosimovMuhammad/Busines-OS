import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { messagesApi } from "@/lib/api/messages.api";
import { conversationsApi } from "@/lib/api/conversations.api";
import type {
  ConversationDto,
  MessageDto,
  MessagePageDto,
  MessageReactionDto,
  MessagePinnedEvent,
} from "./types";

// Cache surgery for realtime events and optimistic updates. Message caches are
// keyed by conversation id alone (see messagesApi.getMessages), so
// { conversationId } addresses the whole loaded history of a conversation.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AppDispatch = ThunkDispatch<any, any, UnknownAction>;

function sortByTime(items: MessageDto[]) {
  items.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

export function upsertMessage(dispatch: AppDispatch, message: MessageDto, removeIds: string[] = []) {
  dispatch(
    messagesApi.util.updateQueryData(
      "getMessages",
      { conversationId: message.conversationId },
      (draft) => {
        if (removeIds.length) draft.items = draft.items.filter((m) => !removeIds.includes(m.id));
        const i = draft.items.findIndex((m) => m.id === message.id);
        if (i >= 0) draft.items[i] = message;
        // A jumped window (hasNewer) is not the live tail: new messages show up on "jump to latest".
        else if (draft.hasNewer) return;
        else {
          draft.items.push(message);
          sortByTime(draft.items);
        }
      }
    )
  );
}

/** Replaces the cached history with a window loaded via ?around= (a detached slice of the chat). */
export function setMessagesWindow(dispatch: AppDispatch, conversationId: string, page: MessagePageDto) {
  dispatch(
    messagesApi.util.updateQueryData("getMessages", { conversationId }, (draft) => {
      draft.items = page.items;
      draft.nextBefore = page.nextBefore;
      draft.hasMore = page.hasMore;
      draft.nextAfter = page.nextAfter ?? null;
      draft.hasNewer = !!page.hasNewer;
    })
  );
}

/**
 * If the cache holds a jumped window, reloads the newest page (replacing the window) so the
 * live tail is shown again. Resolves immediately when already on the tail.
 */
export async function ensureLiveTail(dispatch: AppDispatch, conversationId: string): Promise<void> {
  const windowed = dispatch((_d: AppDispatch, getState: () => unknown) => {
    const sel = messagesApi.endpoints.getMessages.select({ conversationId });
    return !!sel(getState() as Parameters<typeof sel>[0]).data?.hasNewer;
  }) as unknown as boolean;
  if (!windowed) return;
  await dispatch(
    messagesApi.endpoints.getMessages.initiate({ conversationId }, { forceRefetch: true, subscribe: false })
  );
}

/** Patches one message; returns an undo() for optimistic rollback. */
export function patchMessage(
  dispatch: AppDispatch,
  conversationId: string,
  messageId: string,
  patch: Partial<MessageDto> | ((m: MessageDto) => void)
) {
  return dispatch(
    messagesApi.util.updateQueryData("getMessages", { conversationId }, (draft) => {
      const m = draft.items.find((x) => x.id === messageId);
      if (!m) return;
      if (typeof patch === "function") patch(m);
      else Object.assign(m, patch);
    })
  );
}

export function removeMessages(dispatch: AppDispatch, conversationId: string, ids: string[]) {
  return dispatch(
    messagesApi.util.updateQueryData("getMessages", { conversationId }, (draft) => {
      draft.items = draft.items.filter((m) => !ids.includes(m.id));
    })
  );
}

export function setReactions(
  dispatch: AppDispatch,
  conversationId: string,
  messageId: string,
  reactions: MessageReactionDto[],
  myUserId?: string | null
) {
  // Events are user-neutral (reactedByMe always false): derive it from userIds.
  const mapped = reactions.map((r) => ({
    ...r,
    reactedByMe: myUserId ? r.userIds.includes(myUserId) : r.reactedByMe,
  }));
  return patchMessage(dispatch, conversationId, messageId, { reactions: mapped });
}

export function applyPinEvent(dispatch: AppDispatch, e: MessagePinnedEvent) {
  patchMessage(dispatch, e.conversationId, e.messageId, {
    isPinned: e.isPinned,
    pinnedAt: e.pinnedAt,
  });
  dispatch(
    messagesApi.util.updateQueryData("getPinnedMessages", e.conversationId, (draft) => {
      const rest = draft.filter((m) => m.id !== e.messageId);
      draft.splice(0, draft.length, ...(e.isPinned ? [e.message, ...rest] : rest));
    })
  );
}

/** Patches a conversation in every cached conversation list and its own entry. */
export function patchConversation(dispatch: AppDispatch, id: string, patch: Partial<ConversationDto>) {
  dispatch((d: AppDispatch, getState: () => unknown) => {
    const cached = conversationsApi.util.selectCachedArgsForQuery(
      getState() as Parameters<typeof conversationsApi.util.selectCachedArgsForQuery>[0],
      "getConversations"
    );
    for (const args of cached) {
      d(
        conversationsApi.util.updateQueryData("getConversations", args, (draft) => {
          const c = draft.items.find((x) => x.id === id);
          if (c) Object.assign(c, patch);
        })
      );
    }
    d(
      conversationsApi.util.updateQueryData("getConversation", id, (draft) => {
        Object.assign(draft, patch);
      })
    );
  });
}
