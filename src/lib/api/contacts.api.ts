import { baseApi } from "./baseApi";
import { chatBaseApi } from "./chatBase";
import type {
  BulkOperationResult,
  TimelineEvent,
  Contact,
  ContactDetail,
  CreateContactRequest,
  Paginated,
  UpdateContactRequest,
} from "@/types/api";

// A deleted contact takes its chats with it (server side): once the delete succeeds, the inbox lists and
// the unread badges (a separate API slice) are refetched too.
async function refreshChatsAfterDelete(
  _arg: unknown,
  { dispatch, queryFulfilled }: { dispatch: (action: unknown) => unknown; queryFulfilled: Promise<unknown> }
) {
  try {
    await queryFulfilled;
    dispatch(chatBaseApi.util.invalidateTags([{ type: "Conversations", id: "LIST" }, { type: "UnreadCounts", id: "LIST" }]));
  } catch {
    // nothing was deleted
  }
}

export type ContactsQueryArgs = {
  search?: string;
  tag?: string;
  ownerId?: string;
  branchId?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

export const contactsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getContacts: builder.query<Paginated<Contact>, ContactsQueryArgs>({
      query: (params) => ({ url: "/contacts", params }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map((c) => ({ type: "Contacts" as const, id: c.id })),
              { type: "Contacts" as const, id: "LIST" },
            ]
          : [{ type: "Contacts" as const, id: "LIST" }],
    }),
    getContact: builder.query<ContactDetail, string>({
      query: (id) => `/contacts/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Contacts", id }],
    }),
    createContact: builder.mutation<Contact, CreateContactRequest>({
      query: (body) => ({ url: "/contacts", method: "POST", body }),
      invalidatesTags: [{ type: "Contacts", id: "LIST" }],
    }),
    updateContact: builder.mutation<
      Contact,
      { id: string; body: UpdateContactRequest }
    >({
      query: ({ id, body }) => ({ url: `/contacts/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Contacts", id },
        { type: "Contacts", id: "LIST" },
      ],
    }),
    removeContact: builder.mutation<void, string>({
      query: (id) => ({ url: `/contacts/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Contacts", id: "LIST" }],
      onQueryStarted: refreshChatsAfterDelete,
    }),
    bulkDeleteContacts: builder.mutation<void, string[]>({
      query: (ids) => ({ url: "/contacts/bulk-delete", method: "POST", body: { ids } }),
      invalidatesTags: [{ type: "Contacts", id: "LIST" }],
      onQueryStarted: refreshChatsAfterDelete,
    }),
    bulkUpdateContacts: builder.mutation<
      BulkOperationResult,
      // rowVersions: id -> the version the client last saw; stale records are skipped and reported as failed.
      { ids: string[]; patch: UpdateContactRequest; rowVersions?: Record<string, string> }
    >({
      query: (body) => ({ url: "/contacts/bulk-update", method: "POST", body }),
      invalidatesTags: [{ type: "Contacts", id: "LIST" }],
    }),
    archiveContact: builder.mutation<void, string>({
      query: (id) => ({ url: `/contacts/${id}/archive`, method: "PATCH" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "Contacts", id },
        { type: "Contacts", id: "LIST" },
      ],
    }),
    restoreContact: builder.mutation<void, string>({
      query: (id) => ({ url: `/contacts/${id}/restore`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "Contacts", id },
        { type: "Contacts", id: "LIST" },
      ],
    }),
    importContacts: builder.mutation<{ importedCount: number; skippedCount: number; errors?: { rowNumber: number; message: string }[] }, FormData>({
      query: (body) => ({ url: "/contacts/import", method: "POST", body }),
      invalidatesTags: [{ type: "Contacts", id: "LIST" }],
    }),
    getContactTimeline: builder.query<TimelineEvent[], string>({
      query: (id) => `/contacts/${id}/timeline`,
      providesTags: (_result, _error, id) => [{ type: "Communications", id }],
    }),
  }),
});

export const {
  useGetContactsQuery,
  useGetContactQuery,
  useCreateContactMutation,
  useUpdateContactMutation,
  useRemoveContactMutation,
  useBulkDeleteContactsMutation,
  useBulkUpdateContactsMutation,
  useArchiveContactMutation,
  useRestoreContactMutation,
  useImportContactsMutation,
  useGetContactTimelineQuery,
} = contactsApi;
