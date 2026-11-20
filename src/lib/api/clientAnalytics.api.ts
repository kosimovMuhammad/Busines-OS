import { baseApi } from "./baseApi";
import type { AbcReport, LostClients } from "@/types/api";

// Money and percentages arrive as strings (decimal); the page sorts and sums them.
const num = (v: unknown) => Number(v ?? 0);

const normalizeAbc = (r: AbcReport): AbcReport => ({
  ...r,
  total: num(r.total),
  classes: r.classes.map((c) => ({ ...c, revenue: num(c.revenue), sharePercent: num(c.sharePercent) })),
  rows: r.rows.map((row) => ({
    ...row,
    revenue: num(row.revenue),
    sharePercent: num(row.sharePercent),
    cumulativePercent: num(row.cumulativePercent),
    quantity: row.quantity == null ? null : num(row.quantity),
  })),
});

const normalizeLost = (r: LostClients): LostClients => ({
  ...r,
  revenueAtRisk: num(r.revenueAtRisk),
  rows: r.rows.map((row) => ({ ...row, lifetimeRevenue: num(row.lifetimeRevenue) })),
});

export type Period = { from?: string; to?: string };

export const clientAnalyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAbcClients: builder.query<AbcReport, Period>({
      query: (params) => ({ url: "/client-analytics/abc/clients", params }),
      transformResponse: normalizeAbc,
    }),
    getAbcProducts: builder.query<AbcReport, Period>({
      query: (params) => ({ url: "/client-analytics/abc/products", params }),
      transformResponse: normalizeAbc,
    }),
    getLostClients: builder.query<LostClients, { minDays: number }>({
      query: (params) => ({ url: "/client-analytics/lost", params }),
      transformResponse: normalizeLost,
      providesTags: [{ type: "Tasks", id: "LIST" }],
    }),
    createFollowUpTasks: builder.mutation<{ created: number; skipped: number }, { contactIds: string[]; title: string; dueInDays: number }>({
      query: (body) => ({ url: "/client-analytics/follow-up-tasks", method: "POST", body }),
      invalidatesTags: [{ type: "Tasks", id: "LIST" }],
    }),
  }),
});

export const { useGetAbcClientsQuery, useGetAbcProductsQuery, useGetLostClientsQuery, useCreateFollowUpTasksMutation } = clientAnalyticsApi;
