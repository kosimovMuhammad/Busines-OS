import { baseApi } from "./baseApi";
import type { Pipeline, PipelineStageType } from "@/types/api";

export type CreatePipelineBody = { name: string; copyStagesFromPipelineId?: string };
export type UpdatePipelineBody = { name?: string; isDefault?: boolean };
export type CreateStageBody = {
  name: string;
  type?: PipelineStageType;
  defaultProbability?: number;
  color?: string;
  order?: number;
};
export type UpdateStageBody = {
  name?: string;
  type?: PipelineStageType;
  defaultProbability?: number;
  color?: string;
};

const LIST_TAG = { type: "Pipelines" as const, id: "LIST" };

// Stage/pipeline edits also change what the deals board shows (names, colors,
// moved deals), so they refresh the deals list too.
const refresh = [LIST_TAG, { type: "Deals" as const, id: "LIST" }];

export const pipelinesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPipelines: builder.query<Pipeline[], void>({
      query: () => "/pipelines",
      providesTags: [LIST_TAG],
    }),
    createPipeline: builder.mutation<Pipeline, CreatePipelineBody>({
      query: (body) => ({ url: "/pipelines", method: "POST", body }),
      invalidatesTags: [LIST_TAG],
    }),
    updatePipeline: builder.mutation<Pipeline, { id: string; body: UpdatePipelineBody }>({
      query: ({ id, body }) => ({ url: `/pipelines/${id}`, method: "PATCH", body }),
      invalidatesTags: [LIST_TAG],
    }),
    deletePipeline: builder.mutation<void, { id: string; moveDealsToStageId?: string }>({
      query: ({ id, moveDealsToStageId }) => ({
        url: `/pipelines/${id}`,
        method: "DELETE",
        params: moveDealsToStageId ? { moveDealsToStageId } : undefined,
      }),
      invalidatesTags: refresh,
    }),
    createPipelineStage: builder.mutation<Pipeline, { pipelineId: string; body: CreateStageBody }>({
      query: ({ pipelineId, body }) => ({
        url: `/pipelines/${pipelineId}/stages`,
        method: "POST",
        body,
      }),
      invalidatesTags: refresh,
    }),
    updatePipelineStage: builder.mutation<
      Pipeline,
      { pipelineId: string; stageId: string; body: UpdateStageBody }
    >({
      query: ({ pipelineId, stageId, body }) => ({
        url: `/pipelines/${pipelineId}/stages/${stageId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: refresh,
    }),
    deletePipelineStage: builder.mutation<
      Pipeline,
      { pipelineId: string; stageId: string; moveDealsToStageId?: string }
    >({
      query: ({ pipelineId, stageId, moveDealsToStageId }) => ({
        url: `/pipelines/${pipelineId}/stages/${stageId}`,
        method: "DELETE",
        params: moveDealsToStageId ? { moveDealsToStageId } : undefined,
      }),
      invalidatesTags: refresh,
    }),
    reorderPipelineStages: builder.mutation<Pipeline, { pipelineId: string; stageIds: string[] }>({
      query: ({ pipelineId, stageIds }) => ({
        url: `/pipelines/${pipelineId}/stages/reorder`,
        method: "POST",
        body: { stageIds },
      }),
      invalidatesTags: refresh,
    }),
  }),
});

export const {
  useGetPipelinesQuery,
  useCreatePipelineMutation,
  useUpdatePipelineMutation,
  useDeletePipelineMutation,
  useCreatePipelineStageMutation,
  useUpdatePipelineStageMutation,
  useDeletePipelineStageMutation,
  useReorderPipelineStagesMutation,
} = pipelinesApi;
