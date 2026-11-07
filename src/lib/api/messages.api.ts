import { chatBaseApi } from "./chatBase";
import type {
  MessageActionResult,
  MessageDto,
  MessagePageDto,
  SendMessageBody,
} from "@/lib/chat/types";

/** before = older page, after = newer page (only when the cache holds a jumped window). */
export type GetMessagesArg = { conversationId: string; before?: string; after?: string };

/** One-off windows (not merged into the live cache): jump target (?around=) or newer page (?after=). */
export type MessageWindowArg =
  | { conversationId: string; around: string; limit?: number }
  | { conversationId: string; after: string; limit?: number };

export type DeleteScope = "local" | "everyone";

export type BulkResult = {
  items: { id: string; ok: boolean; code: string | null; providerSync?: unknown }[];
};

export type ForwardResult = {
  messages: MessageDto[];
  failures: { conversationId: string; messageId: string; code: string; message: string }[];
};

export const messagesApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Newest page is oldest-first; older pages are prepended by `merge`.
    getMessages: builder.query<MessagePageDto, GetMessagesArg>({
      query: ({ conversationId, before, after }) => ({
        url: `/conversations/${conversationId}/messages`,
        params: { before, after, limit: 50 },
      }),
      serializeQueryArgs: ({ queryArgs }) => queryArgs.conversationId,
      merge: (current, incoming, { arg }) => {
        if (arg.after) {
          const seen = new Set(current.items.map((m) => m.id));
          current.items.push(...incoming.items.filter((m) => !seen.has(m.id)));
          current.nextAfter = incoming.nextAfter ?? null;
          current.hasNewer = !!incoming.hasNewer;
          return;
        }
        if (arg.before) {
          const seen = new Set(current.items.map((m) => m.id));
          current.items.unshift(...incoming.items.filter((m) => !seen.has(m.id)));
          current.nextBefore = incoming.nextBefore;
          current.hasMore = incoming.hasMore;
          return;
        }
        // Cache holds a jumped (?around=) window: the newest page replaces it entirely.
        if (current.hasNewer) {
          current.items = incoming.items;
          current.nextBefore = incoming.nextBefore;
          current.hasMore = incoming.hasMore;
          current.nextAfter = null;
          current.hasNewer = false;
          return;
        }
        // Refetch of the newest page: keep older history we already loaded.
        const first = incoming.items[0];
        const older = first
          ? current.items.filter(
              (m) =>
                new Date(m.timestamp).getTime() < new Date(first.timestamp).getTime() &&
                !incoming.items.some((i) => i.id === m.id)
            )
          : [];
        // Drop optimistic temp messages: the refetch carries the real ones.
        current.items = [...older, ...incoming.items];
        if (!older.length) {
          current.nextBefore = incoming.nextBefore;
          current.hasMore = incoming.hasMore;
        }
      },
      forceRefetch: ({ currentArg, previousArg }) =>
        currentArg?.before !== previousArg?.before || currentArg?.after !== previousArg?.after,
      providesTags: (_r, _e, { conversationId }) => [{ type: "Messages", id: conversationId }],
    }),

    getMessageWindow: builder.query<MessagePageDto, MessageWindowArg>({
      query: ({ conversationId, limit = 50, ...rest }) => ({
        url: `/conversations/${conversationId}/messages`,
        params: { ...rest, limit },
      }),
      keepUnusedDataFor: 30,
    }),

    getPinnedMessages: builder.query<MessageDto[], string>({
      query: (conversationId) => `/conversations/${conversationId}/pinned`,
      providesTags: (_r, _e, id) => [{ type: "Pinned", id }],
    }),

    sendMessage: builder.mutation<MessageDto, { conversationId: string; body: SendMessageBody }>({
      query: ({ conversationId, body }) => ({
        url: `/conversations/${conversationId}/messages`,
        method: "POST",
        body,
      }),
    }),

    editMessage: builder.mutation<MessageActionResult, { id: string; text: string }>({
      query: ({ id, text }) => ({ url: `/messages/${id}`, method: "PATCH", body: { text } }),
    }),

    deleteMessage: builder.mutation<MessageActionResult, { id: string; scope: DeleteScope }>({
      query: ({ id, scope }) => ({
        url: `/messages/${id}`,
        method: "DELETE",
        params: { scope },
      }),
    }),

    bulkDeleteMessages: builder.mutation<BulkResult, { ids: string[]; scope: DeleteScope }>({
      query: (body) => ({ url: "/messages/bulk-delete", method: "POST", body }),
    }),

    pinMessage: builder.mutation<MessageActionResult, string>({
      query: (id) => ({ url: `/messages/${id}/pin`, method: "POST" }),
    }),

    unpinMessage: builder.mutation<MessageActionResult, string>({
      query: (id) => ({ url: `/messages/${id}/pin`, method: "DELETE" }),
    }),

    forwardMessages: builder.mutation<
      ForwardResult,
      { messageIds: string[]; targetConversationIds: string[] }
    >({
      query: (body) => ({ url: "/messages/forward", method: "POST", body }),
      invalidatesTags: [{ type: "Conversations", id: "LIST" }],
    }),

    addReaction: builder.mutation<MessageActionResult, { id: string; emoji: string }>({
      query: ({ id, emoji }) => ({
        url: `/messages/${id}/reactions`,
        method: "POST",
        body: { emoji },
      }),
    }),

    removeReaction: builder.mutation<MessageActionResult, { id: string; emoji?: string }>({
      query: ({ id, emoji }) => ({
        url: `/messages/${id}/reactions`,
        method: "DELETE",
        params: emoji ? { emoji } : undefined,
      }),
    }),

    reportMessage: builder.mutation<
      unknown,
      { id: string; reason: string; blockSender?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `/messages/${id}/report`, method: "POST", body }),
      invalidatesTags: [{ type: "Conversations", id: "LIST" }],
    }),
  }),
});

export const {
  useGetMessagesQuery,
  useLazyGetMessagesQuery,
  useLazyGetMessageWindowQuery,
  useGetPinnedMessagesQuery,
  useSendMessageMutation,
  useEditMessageMutation,
  useDeleteMessageMutation,
  useBulkDeleteMessagesMutation,
  usePinMessageMutation,
  useUnpinMessageMutation,
  useForwardMessagesMutation,
  useAddReactionMutation,
  useRemoveReactionMutation,
  useReportMessageMutation,
} = messagesApi;
