import { baseApi } from "./baseApi";
import type {
  ClientCompany,
  ClientCompanyDetail,
  ClientCompanyInput,
  ImportClientCompaniesResult,
  Paginated,
} from "@/types/api";

// Decimals come as strings from the API; consumers get numbers.
const MONEY = ["openDealsValue", "wonValue", "debt", "overdue"] as const;
const normalize = (c: ClientCompany): ClientCompany => {
  const out = { ...c };
  for (const k of MONEY) out[k] = Number(c[k]);
  return out;
};

export type ClientCompaniesQueryArgs = { search?: string; page?: number; limit?: number };

const LIST = { type: "ClientCompanies" as const, id: "LIST" };

export const clientCompaniesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getClientCompanies: builder.query<Paginated<ClientCompany>, ClientCompaniesQueryArgs | void>({
      query: (params) => ({ url: "/client-companies", params: params ?? undefined }),
      transformResponse: (r: Paginated<ClientCompany>) => ({ ...r, data: r.data.map(normalize) }),
      providesTags: [LIST],
    }),
    getClientCompany: builder.query<ClientCompanyDetail, string>({
      query: (id) => `/client-companies/${id}`,
      transformResponse: (r: ClientCompanyDetail) => ({
        ...r,
        company: normalize(r.company),
        deals: r.deals.map((d) => ({ ...d, value: Number(d.value) })),
        invoices: r.invoices.map((i) => ({ ...i, amount: Number(i.amount), paid: Number(i.paid) })),
      }),
      providesTags: (_r, _e, id) => [{ type: "ClientCompanies", id }],
    }),
    createClientCompany: builder.mutation<ClientCompany, ClientCompanyInput>({
      query: (body) => ({ url: "/client-companies", method: "POST", body }),
      invalidatesTags: [LIST, "Contacts"],
    }),
    updateClientCompany: builder.mutation<ClientCompany, { id: string; body: Partial<ClientCompanyInput> }>({
      query: ({ id, body }) => ({ url: `/client-companies/${id}`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { id }) => [LIST, { type: "ClientCompanies", id }, "Contacts"],
    }),
    removeClientCompany: builder.mutation<void, string>({
      query: (id) => ({ url: `/client-companies/${id}`, method: "DELETE" }),
      invalidatesTags: [LIST, "Contacts"],
    }),
    linkClientCompanyContact: builder.mutation<void, { id: string; contactId: string }>({
      query: ({ id, contactId }) => ({ url: `/client-companies/${id}/contacts`, method: "POST", body: { contactId } }),
      invalidatesTags: (_r, _e, { id }) => [LIST, { type: "ClientCompanies", id }, "Contacts"],
    }),
    unlinkClientCompanyContact: builder.mutation<void, { id: string; contactId: string }>({
      query: ({ id, contactId }) => ({ url: `/client-companies/${id}/contacts/${contactId}`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { id }) => [LIST, { type: "ClientCompanies", id }, "Contacts"],
    }),
    importClientCompanies: builder.mutation<ImportClientCompaniesResult, void>({
      query: () => ({ url: "/client-companies/import-from-contacts", method: "POST" }),
      invalidatesTags: [LIST, "Contacts"],
    }),
  }),
});

export const {
  useGetClientCompaniesQuery,
  useGetClientCompanyQuery,
  useCreateClientCompanyMutation,
  useUpdateClientCompanyMutation,
  useRemoveClientCompanyMutation,
  useLinkClientCompanyContactMutation,
  useUnlinkClientCompanyContactMutation,
  useImportClientCompaniesMutation,
} = clientCompaniesApi;
