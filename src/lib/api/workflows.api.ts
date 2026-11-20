import { baseApi } from "./baseApi";
import type {
  CreateWorkflowRequest,
  StageRobot,
  Paginated,
  UpdateWorkflowRequest,
  Workflow,
  WorkflowExecution,
  WorkflowExecutionsArgs,
  WorkflowOverview,
  WorkflowSummary,
  WorkflowTestResult,
} from "@/types/api";

export const workflowsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWorkflows: builder.query<WorkflowSummary[], void>({
      query: () => "/workflows",
      providesTags: (result) =>
        result
          ? [
              ...result.map((w) => ({ type: "Workflows" as const, id: w.id })),
              { type: "Workflows" as const, id: "LIST" },
            ]
          : [{ type: "Workflows" as const, id: "LIST" }],
    }),
    getWorkflowsOverview: builder.query<WorkflowOverview, void>({
      query: () => "/workflows/overview",
      providesTags: [{ type: "Workflows", id: "LIST" }],
    }),
    // Dry run against the newest matching record; sends nothing.
    testWorkflow: builder.mutation<WorkflowTestResult, string>({
      query: (id) => ({ url: `/workflows/${id}/test`, method: "POST" }),
    }),
    // "AI helper": a description -> an unsaved draft (same shape as the create body).
    aiDraftWorkflow: builder.mutation<CreateWorkflowRequest, { prompt: string }>({
      query: (body) => ({ url: "/workflows/ai-draft", method: "POST", body }),
    }),
    // Robots of one pipeline: workflows run when a deal enters one of its stages.
    getStageRobots: builder.query<StageRobot[], string>({
      query: (pipelineId) => ({ url: "/workflows/stage-robots", params: { pipelineId } }),
      providesTags: [{ type: "Workflows", id: "LIST" }],
    }),
    getWorkflow: builder.query<Workflow, string>({
      query: (id) => `/workflows/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Workflows", id }],
    }),
    createWorkflow: builder.mutation<Workflow, CreateWorkflowRequest>({
      query: (body) => ({ url: "/workflows", method: "POST", body }),
      invalidatesTags: [{ type: "Workflows", id: "LIST" }],
    }),
    updateWorkflow: builder.mutation<Workflow, { id: string; body: UpdateWorkflowRequest }>({
      query: ({ id, body }) => ({ url: `/workflows/${id}`, method: "PUT", body }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Workflows", id },
        { type: "Workflows", id: "LIST" },
      ],
    }),
    removeWorkflow: builder.mutation<void, string>({
      query: (id) => ({ url: `/workflows/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Workflows", id: "LIST" }],
    }),
    toggleWorkflow: builder.mutation<Workflow, string>({
      query: (id) => ({ url: `/workflows/${id}/toggle`, method: "PATCH" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Workflows", id },
        { type: "Workflows", id: "LIST" },
      ],
    }),
    getWorkflowExecutions: builder.query<Paginated<WorkflowExecution>, WorkflowExecutionsArgs>({
      query: ({ id, ...params }) => ({ url: `/workflows/${id}/executions`, params }),
      providesTags: (_result, _error, { id }) => [{ type: "Workflows", id: `${id}-EXECUTIONS` }],
    }),
    getWorkflowExecution: builder.query<WorkflowExecution, { id: string; executionId: string }>({
      query: ({ id, executionId }) => `/workflows/${id}/executions/${executionId}`,
    }),
  }),
});

export const {
  useGetWorkflowsQuery,
  useGetWorkflowQuery,
  useCreateWorkflowMutation,
  useUpdateWorkflowMutation,
  useRemoveWorkflowMutation,
  useToggleWorkflowMutation,
  useGetWorkflowExecutionsQuery,
  useGetWorkflowExecutionQuery,
  useGetWorkflowsOverviewQuery,
  useTestWorkflowMutation,
  useAiDraftWorkflowMutation,
  useGetStageRobotsQuery,
} = workflowsApi;
