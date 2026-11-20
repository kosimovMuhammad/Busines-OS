import { baseApi } from "./baseApi";
import type {
  CreateInvoiceFromDealRequest,
  DealProducts,
  Invoice,
  LineItem,
  LineItemInput,
  LineTotals,
} from "@/types/api";

// The API serializes decimals as strings; every consumer gets real numbers.
export function normalizeLineItem(r: LineItem): LineItem {
  return {
    ...r,
    quantity: Number(r.quantity),
    unitPrice: Number(r.unitPrice),
    discountPercent: Number(r.discountPercent),
    taxPercent: Number(r.taxPercent),
    net: Number(r.net),
    tax: Number(r.tax),
    total: Number(r.total),
  };
}

export function normalizeTotals(t: LineTotals): LineTotals {
  return {
    gross: Number(t.gross),
    discount: Number(t.discount),
    net: Number(t.net),
    tax: Number(t.tax),
    total: Number(t.total),
  };
}

const normalize = (d: DealProducts): DealProducts => ({
  ...d,
  rows: d.rows.map(normalizeLineItem),
  totals: normalizeTotals(d.totals),
});

export const dealProductsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDealProducts: builder.query<DealProducts, string>({
      query: (dealId) => `/deals/${dealId}/products`,
      transformResponse: normalize,
      providesTags: (_r, _e, dealId) => [{ type: "DealProducts", id: dealId }],
    }),
    // Saves the whole table; the deal value becomes the rows' total, so the deal and the board refresh too.
    replaceDealProducts: builder.mutation<DealProducts, { dealId: string; rows: LineItemInput[] }>({
      query: ({ dealId, rows }) => ({ url: `/deals/${dealId}/products`, method: "PUT", body: { rows } }),
      transformResponse: normalize,
      invalidatesTags: (_r, _e, { dealId }) => [
        { type: "DealProducts", id: dealId },
        { type: "Deals", id: dealId },
        { type: "Deals", id: "LIST" },
      ],
    }),
    createInvoiceFromDeal: builder.mutation<Invoice, { dealId: string; body: CreateInvoiceFromDealRequest }>({
      query: ({ dealId, body }) => ({ url: `/invoices/from-deal/${dealId}`, method: "POST", body }),
      transformResponse: (r: Invoice) => ({ ...r, amount: Number(r.amount) }),
      invalidatesTags: [{ type: "Invoicing", id: "LIST" }],
    }),
  }),
});

export const { useGetDealProductsQuery, useReplaceDealProductsMutation, useCreateInvoiceFromDealMutation } =
  dealProductsApi;
