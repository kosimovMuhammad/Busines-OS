import { chatBaseApi } from "./chatBase";
import type { Contact } from "@/types/api";
import type {
  ConversationDto,
  ConversationPresenceDto,
  CreateConversationContactBody,
  MessageSearchPageDto,
  UserPresenceDto,
  ConversationPageDto,
  ConversationsQuery,
  UnreadCountsDto,
} from "@/lib/chat/types";

export type ConversationsFilters = Omit<ConversationsQuery, "cursor">;

export type UpdateConversationBody = {
  isArchived?: boolean;
  assignedUserId?: string;
  clearAssignee?: boolean;
  isBlocked?: boolean;
};

export const conversationsApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Cursor-paginated list. Page 1 stays live (tag invalidation / realtime);
    // later pages are fetched lazily by the list component and appended locally.
    getConversations: builder.query<
      ConversationPageDto,
      ConversationsFilters & { cursor?: string }
    >({
      query: ({ cursor, limit = 30, ...filters }) => ({
        url: "/conversations",
        params: { ...filters, cursor, limit },
      }),
      providesTags: [{ type: "Conversations", id: "LIST" }],
    }),

    getConversation: builder.query<ConversationDto, string>({
      query: (id) => `/conversations/${id}`,
      providesTags: (_r, _e, id) => [{ type: "Conversations", id }],
    }),

    getUnreadCounts: builder.query<UnreadCountsDto, void>({
      query: () => "/conversations/unread-counts",
      providesTags: [{ type: "UnreadCounts", id: "LIST" }],
    }),

    markConversationRead: builder.mutation<
      { conversationId: string; lastReadMessageId: string | null; unreadCount: number },
      { id: string; messageId?: string }
    >({
      query: ({ id, messageId }) => ({
        url: `/conversations/${id}/read`,
        method: "POST",
        body: messageId ? { messageId } : {},
      }),
      invalidatesTags: [{ type: "UnreadCounts", id: "LIST" }],
    }),

    // Customer presence: no provider exposes it today (supported:false) -> UI shows the channel.
    getConversationPresence: builder.query<ConversationPresenceDto, string>({
      query: (id) => `/conversations/${id}/presence`,
      keepUnusedDataFor: 60,
    }),

    // CRM users' initial online state; live updates come from the PresenceChanged hub event.
    getUsersPresence: builder.query<UserPresenceDto[], void>({
      query: () => "/presence/users",
    }),

    searchConversationMessages: builder.query<
      MessageSearchPageDto,
      { id: string; q: string; cursor?: string; limit?: number }
    >({
      query: ({ id, q, cursor, limit = 20 }) => ({
        url: `/conversations/${id}/messages/search`,
        params: { q, cursor, limit },
      }),
      keepUnusedDataFor: 30,
    }),

    // Fetches the customer's Telegram / Instagram profile (name, photo) again right now.
    refreshConversationProfile: builder.mutation<ConversationDto, string>({
      query: (id) => ({ url: `/conversations/${id}/refresh-profile`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "Conversations", id },
        { type: "Conversations", id: "LIST" },
        "Contacts",
      ],
    }),

    linkConversationContact: builder.mutation<ConversationDto, { id: string; contactId: string }>({
      query: ({ id, contactId }) => ({
        url: `/conversations/${id}/link-contact`,
        method: "POST",
        body: { contactId },
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "Conversations", id },
        { type: "Conversations", id: "LIST" },
      ],
    }),

    createConversationContact: builder.mutation<
      { conversation: ConversationDto; contact: Contact },
      { id: string; body: CreateConversationContactBody }
    >({
      query: ({ id, body }) => ({
        url: `/conversations/${id}/create-contact`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "Conversations", id },
        { type: "Conversations", id: "LIST" },
        "Contacts",
      ],
    }),

    // Opens (or returns) the conversation with a contact on a channel: the "new message" button.
    openConversation: builder.mutation<ConversationDto, { contactId: string; channel: string }>({
      query: (body) => ({ url: "/conversations", method: "POST", body }),
      invalidatesTags: [{ type: "Conversations", id: "LIST" }],
    }),

    updateConversation: builder.mutation<
      ConversationDto,
      { id: string; body: UpdateConversationBody }
    >({
      query: ({ id, body }) => ({ url: `/conversations/${id}`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => [
        { type: "Conversations", id },
        { type: "Conversations", id: "LIST" },
        { type: "UnreadCounts", id: "LIST" },
      ],
    }),

    // Deletes chats with their messages from the CRM for everyone (communications.delete). The rows leave
    // every cached list as soon as the server confirms; lists and badges are then refetched.
    deleteConversations: builder.mutation<{ deleted: number; failed: string[] }, string[]>({
      query: (ids) =>
        ids.length === 1
          ? { url: `/conversations/${ids[0]}`, method: "DELETE" }
          : { url: "/conversations/bulk-delete", method: "POST", body: { ids } },
      transformResponse: (res: { deleted: number; failed: string[] } | null | undefined, _meta, ids) =>
        res && typeof res.deleted === "number" ? res : { deleted: ids.length, failed: [] },
      async onQueryStarted(ids, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const failed = new Set(data.failed);
          removeConversationsFromLists(dispatch, ids.filter((id) => !failed.has(id)));
        } catch {
          // errorToastMiddleware shows it; nothing was removed locally
        }
      },
      invalidatesTags: [
        { type: "Conversations", id: "LIST" },
        { type: "UnreadCounts", id: "LIST" },
      ],
    }),
  }),
});

// Drops conversations from every cached page of GET /conversations (used after a delete, ours or a
// colleague's ConversationDeleted event).
export function removeConversationsFromLists(
  dispatch: (action: unknown) => unknown,
  ids: string[]
) {
  if (ids.length === 0) return;
  const gone = new Set(ids);
  dispatch((d: (action: unknown) => unknown, getState: () => unknown) => {
    const cached = conversationsApi.util.selectCachedArgsForQuery(
      getState() as Parameters<typeof conversationsApi.util.selectCachedArgsForQuery>[0],
      "getConversations"
    );
    for (const args of cached) {
      d(
        conversationsApi.util.updateQueryData("getConversations", args, (draft) => {
          draft.items = draft.items.filter((c) => !gone.has(c.id));
        })
      );
    }
  });
}

export const {
  useGetConversationsQuery,
  useLazyGetConversationsQuery,
  useGetConversationQuery,
  useDeleteConversationsMutation,
  useGetUnreadCountsQuery,
  useMarkConversationReadMutation,
  useUpdateConversationMutation,
  useOpenConversationMutation,
  useGetConversationPresenceQuery,
  useGetUsersPresenceQuery,
  useLazySearchConversationMessagesQuery,
  useSearchConversationMessagesQuery,
  useLinkConversationContactMutation,
  useRefreshConversationProfileMutation,
  useCreateConversationContactMutation,
} = conversationsApi;
