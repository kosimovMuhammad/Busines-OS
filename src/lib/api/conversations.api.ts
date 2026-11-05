import { chatBaseApi } from "./chatBase";
import type {
  ConversationDto,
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
  }),
});

export const {
  useGetConversationsQuery,
  useLazyGetConversationsQuery,
  useGetConversationQuery,
  useGetUnreadCountsQuery,
  useMarkConversationReadMutation,
  useUpdateConversationMutation,
} = conversationsApi;
