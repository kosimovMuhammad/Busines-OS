import { baseApi } from "./baseApi";
import type {
  AiAssistantConversation,
  AiAssistantConversationSummary,
  AiConversationSummary,
  AiQueryHistoryItem,
  AiAssistantMessageRequest,
  AiAssistantMessageResponse,
  AiDraftEmailRequest,
  AiDraftEmailResult,
  AiForecastRequest,
  AiForecastResult,
  AiGenerateQuotationRequest,
  AiJobQueued,
  AiQueryRequest,
  AiQueryResult,
  AiQuotationResult,
  AiSummarizeQueued,
  AiSummaryRecord,
  AiUsageResponse,
  SummarizeRequest,
} from "@/types/api";
import type { SuggestReplyResponse } from "@/lib/chat/types";

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    summarize: builder.mutation<AiSummarizeQueued, SummarizeRequest>({
      query: (body) => ({ url: "/ai/summarize", method: "POST", body }),
    }),
    getSummary: builder.query<AiSummaryRecord, string>({
      query: (id) => `/ai/summary/${id}`,
      providesTags: (_result, _error, id) => [{ type: "AI", id }],
    }),

    aiQuery: builder.mutation<AiJobQueued, AiQueryRequest>({
      query: (body) => ({ url: "/ai/query", method: "POST", body }),
      invalidatesTags: [{ type: "AI", id: "QUERY_HISTORY" }],
    }),
    getAiQueryResult: builder.query<AiQueryResult, string>({
      query: (id) => `/ai/query/result/${id}`,
    }),

    draftEmail: builder.mutation<AiJobQueued, AiDraftEmailRequest>({
      query: (body) => ({ url: "/ai/draft-email", method: "POST", body }),
    }),
    getDraftEmailResult: builder.query<AiDraftEmailResult, string>({
      query: (id) => `/ai/draft-email/result/${id}`,
    }),

    generateQuotation: builder.mutation<AiJobQueued, AiGenerateQuotationRequest>({
      query: (body) => ({ url: "/ai/generate-quotation", method: "POST", body }),
    }),
    getQuotationResult: builder.query<AiQuotationResult, string>({
      query: (id) => `/ai/generate-quotation/result/${id}`,
    }),

    // Synchronous - POST but no job/polling envelope, per the feature spec
    // ("no polling needed"). Modeled as a query (not a mutation) since it
    // doesn't mutate server state, just like getForecast on analytics.api.ts.
    getAiForecast: builder.query<AiForecastResult, AiForecastRequest | void>({
      query: (body) => ({ url: "/ai/forecast", method: "POST", body: body ?? {} }),
      providesTags: ["AI"],
    }),

    sendAssistantMessage: builder.mutation<AiAssistantMessageResponse, AiAssistantMessageRequest>({
      query: (body) => ({ url: "/ai/assistant/message", method: "POST", body }),
      invalidatesTags: (result) =>
        result
          ? [
              { type: "AI", id: result.conversationId },
              { type: "AI", id: "ASSISTANT_LIST" },
            ]
          : [],
    }),
    getAssistantConversation: builder.query<AiAssistantConversation, string>({
      query: (id) => `/ai/assistant/conversations/${id}`,
      providesTags: (_result, _error, id) => [{ type: "AI", id }],
    }),

    // Chat composer: three drafted replies; nothing is sent. 403 = plan has no AI,
    // 422 nothing_to_reply_to = no customer message yet.
    suggestReply: builder.mutation<SuggestReplyResponse, { conversationId: string; instruction?: string }>({
      query: (body) => ({ url: "/ai/suggest-reply", method: "POST", body }),
    }),

    getAssistantConversations: builder.query<AiAssistantConversationSummary[], number | void>({
      query: (limit) => ({ url: "/ai/assistant/conversations", params: { limit: limit ?? 20 } }),
      providesTags: [{ type: "AI", id: "ASSISTANT_LIST" }],
    }),
    getAiQueryHistory: builder.query<AiQueryHistoryItem[], number | void>({
      query: (limit) => ({ url: "/ai/query/history", params: { limit: limit ?? 10 } }),
      providesTags: [{ type: "AI", id: "QUERY_HISTORY" }],
    }),
    // Synchronous whole-chat summary. 422 nothing_to_summarize = the chat has no text messages yet.
    summarizeConversation: builder.mutation<AiConversationSummary, { conversationId: string }>({
      query: (body) => ({ url: "/ai/summarize-conversation", method: "POST", body }),
      invalidatesTags: ["Company"],
    }),

    getAiUsage: builder.query<AiUsageResponse, void>({
      query: () => "/company/ai-usage",
      providesTags: ["Company"],
    }),
  }),
});

export const {
  useSummarizeMutation,
  useGetSummaryQuery,
  useAiQueryMutation,
  useGetAiQueryResultQuery,
  useDraftEmailMutation,
  useGetDraftEmailResultQuery,
  useGenerateQuotationMutation,
  useGetQuotationResultQuery,
  useGetAiForecastQuery,
  useSendAssistantMessageMutation,
  useGetAssistantConversationQuery,
  useGetAiUsageQuery,
  useSuggestReplyMutation,
  useGetAssistantConversationsQuery,
  useGetAiQueryHistoryQuery,
  useSummarizeConversationMutation,
} = aiApi;
