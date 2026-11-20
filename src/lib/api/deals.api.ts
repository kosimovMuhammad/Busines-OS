import { baseApi } from "./baseApi";
import type {
  CreateDealRequest,
  Deal,
  DealStageHistoryEntry,
  TaskTimelineEvent,
  UpdateDealRequest,
} from "@/types/api";
import type { DealStage } from "@/types/enums";

export type DealsQueryArgs = {
  stage?: DealStage;
  ownerId?: string;
  contactId?: string;
  pipelineId?: string;
  stageId?: string;
};

// The API serializes decimal fields (e.g. `value`) as strings; coerce to
// number here so every consumer works with real numbers.
function normalizeDeal(deal: Deal): Deal {
  return { ...deal, value: Number(deal.value) };
}

// Stage robots run on the server after the save returns (a task, a repeat-sale deal), so a moment later
// the deal, its tasks and the board are refetched to show what they did.
const ROBOT_SETTLE_MS = 1500;
function refetchAfterRobots(dispatch: (action: unknown) => unknown, dealId?: string) {
  setTimeout(() => {
    dispatch(
      baseApi.util.invalidateTags([
        { type: "Deals", id: "LIST" },
        { type: "Tasks", id: "LIST" },
        ...(dealId ? [{ type: "Deals" as const, id: dealId }] : []),
      ])
    );
  }, ROBOT_SETTLE_MS);
}

export const dealsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDeals: builder.query<Deal[], DealsQueryArgs | void>({
      query: (params) => ({ url: "/deals", params: params ?? undefined }),
      transformResponse: (response: Deal[]) => response.map(normalizeDeal),
      providesTags: (result) =>
        result
          ? [
              ...result.map((d) => ({ type: "Deals" as const, id: d.id })),
              { type: "Deals" as const, id: "LIST" },
            ]
          : [{ type: "Deals" as const, id: "LIST" }],
    }),
    getDeal: builder.query<Deal, string>({
      query: (id) => `/deals/${id}`,
      transformResponse: normalizeDeal,
      providesTags: (_result, _error, id) => [{ type: "Deals", id }],
    }),
    createDeal: builder.mutation<Deal, CreateDealRequest>({
      query: (body) => ({ url: "/deals", method: "POST", body }),
      transformResponse: normalizeDeal,
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        try {
          const { data } = await queryFulfilled;
          refetchAfterRobots(dispatch, data.id);
        } catch {
          // the error toast is shown elsewhere
        }
      },
      invalidatesTags: [{ type: "Deals", id: "LIST" }],
    }),
    updateDeal: builder.mutation<Deal, { id: string; body: UpdateDealRequest }>({
      query: ({ id, body }) => ({ url: `/deals/${id}`, method: "PATCH", body }),
      transformResponse: normalizeDeal,
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Deals", id },
        { type: "Deals", id: "LIST" },
      ],
    }),
    updateDealStage: builder.mutation<Deal, { id: string; stage: DealStage; rowVersion?: string }>({
      query: ({ id, stage, rowVersion }) => ({
        url: `/deals/${id}/stage`,
        method: "PATCH",
        body: { stage, rowVersion },
      }),
      transformResponse: normalizeDeal,
      // Optimistic per TZ §8.3 (drag-and-drop should feel instant); roll
      // back the board's cached list if the request fails.
      onQueryStarted: async ({ id, stage }, { dispatch, queryFulfilled }) => {
        const patchResult = dispatch(
          dealsApi.util.updateQueryData("getDeals", undefined, (draft) => {
            const deal = draft.find((d) => d.id === id);
            if (deal) deal.stage = stage;
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Deals", id },
        { type: "Deals", id: "LIST" },
      ],
    }),
    // Stage changes on the pipeline-aware API. lostReason is required by the
    // server when the target stage has type "Lost".
    moveDeal: builder.mutation<Deal, { id: string; stageId: string; lostReason?: string; rowVersion?: string }>({
      query: ({ id, stageId, lostReason, rowVersion }) => ({
        url: `/deals/${id}/move`,
        method: "POST",
        body: { stageId, lostReason, rowVersion },
      }),
      transformResponse: normalizeDeal,
      onQueryStarted: async ({ id }, { dispatch, queryFulfilled }) => {
        try {
          await queryFulfilled;
          refetchAfterRobots(dispatch, id);
        } catch {
          // the board rolls back on its own; the error toast is shown elsewhere
        }
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Deals", id },
        { type: "Deals", id: "LIST" },
        { type: "Pipelines", id: "LIST" },
      ],
    }),
    getDealStageHistory: builder.query<DealStageHistoryEntry[], string>({
      query: (id) => `/deals/${id}/stage-history`,
      providesTags: (_result, _error, id) => [{ type: "Deals", id }],
    }),
    // Activity-log + communications merged by the server (same shape as the task timeline).
    getDealTimeline: builder.query<TaskTimelineEvent[], string>({
      query: (id) => `/deals/${id}/timeline`,
      providesTags: (_result, _error, id) => [{ type: "Deals", id }, { type: "Deals", id: `TIMELINE_${id}` }],
    }),
    removeDeal: builder.mutation<void, string>({
      query: (id) => ({ url: `/deals/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Deals", id: "LIST" }],
    }),
  }),
});

export const {
  useGetDealsQuery,
  useGetDealQuery,
  useCreateDealMutation,
  useUpdateDealMutation,
  useUpdateDealStageMutation,
  useMoveDealMutation,
  useGetDealStageHistoryQuery,
  useGetDealTimelineQuery,
  useRemoveDealMutation,
} = dealsApi;
