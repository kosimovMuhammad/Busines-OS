import { baseApi } from "./baseApi";
import type {
  CreateExpenseRequest,
  Expense,
  ExpenseSummary,
  ExpensesQueryArgs,
  Paginated,
  UpdateExpenseRequest,
} from "@/types/api";

export const expensesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExpenses: builder.query<Paginated<Expense>, ExpensesQueryArgs | void>({
      query: (args) => ({ url: "/expenses", params: args ?? undefined }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map((e) => ({ type: "Expenses" as const, id: e.id })),
              { type: "Expenses" as const, id: "LIST" },
            ]
          : [{ type: "Expenses" as const, id: "LIST" }],
    }),
    getExpenseSummary: builder.query<ExpenseSummary, { from?: string; to?: string; currency?: string } | void>({
      query: (params) => ({ url: "/expenses/summary", params: params ?? undefined }),
      transformResponse: (r: ExpenseSummary) => ({
        ...r,
        total: Number(r.total),
        byCategory: r.byCategory.map((c) => ({ ...c, amount: Number(c.amount) })),
      }),
      providesTags: [{ type: "Expenses", id: "LIST" }],
    }),
    createExpense: builder.mutation<Expense, CreateExpenseRequest>({
      query: (body) => ({ url: "/expenses", method: "POST", body }),
      invalidatesTags: [{ type: "Expenses", id: "LIST" }],
    }),
    updateExpense: builder.mutation<Expense, { id: string; body: UpdateExpenseRequest }>({
      query: ({ id, body }) => ({ url: `/expenses/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Expenses", id },
        { type: "Expenses", id: "LIST" },
      ],
    }),
    removeExpense: builder.mutation<void, string>({
      query: (id) => ({ url: `/expenses/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Expenses", id: "LIST" }],
    }),
    archiveExpense: builder.mutation<void, string>({
      query: (id) => ({ url: `/expenses/${id}/archive`, method: "PATCH" }),
      invalidatesTags: [{ type: "Expenses", id: "LIST" }],
    }),
    restoreExpense: builder.mutation<void, string>({
      query: (id) => ({ url: `/expenses/${id}/restore`, method: "POST" }),
      invalidatesTags: [{ type: "Expenses", id: "LIST" }],
    }),
  }),
});

export const {
  useGetExpensesQuery,
  useGetExpenseSummaryQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useRemoveExpenseMutation,
  useArchiveExpenseMutation,
  useRestoreExpenseMutation,
} = expensesApi;
