import { baseApi } from "./baseApi";
import type {
  Campaign,
  CampaignAudience,
  CampaignChannel,
  CampaignDetail,
  CampaignPreview,
  CreateCampaignRequest,
  PublicWebForm,
  WebForm,
  WebFormInput,
} from "@/types/api";

export const marketingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCampaigns: builder.query<Campaign[], void>({
      query: () => "/campaigns",
      providesTags: [{ type: "Campaigns", id: "LIST" }],
    }),
    getCampaign: builder.query<CampaignDetail, string>({
      query: (id) => `/campaigns/${id}`,
      providesTags: (_r, _e, id) => [{ type: "Campaigns", id }],
    }),
    previewCampaign: builder.query<CampaignPreview, { channel: CampaignChannel; audience: CampaignAudience }>({
      query: (body) => ({ url: "/campaigns/preview", method: "POST", body }),
    }),
    createCampaign: builder.mutation<Campaign, CreateCampaignRequest>({
      query: (body) => ({ url: "/campaigns", method: "POST", body }),
      invalidatesTags: [{ type: "Campaigns", id: "LIST" }],
    }),
    cancelCampaign: builder.mutation<Campaign, string>({
      query: (id) => ({ url: `/campaigns/${id}/cancel`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [{ type: "Campaigns", id }, { type: "Campaigns", id: "LIST" }],
    }),

    getWebForms: builder.query<WebForm[], void>({
      query: () => "/web-forms",
      providesTags: [{ type: "WebForms", id: "LIST" }],
    }),
    createWebForm: builder.mutation<WebForm, WebFormInput>({
      query: (body) => ({ url: "/web-forms", method: "POST", body }),
      invalidatesTags: [{ type: "WebForms", id: "LIST" }],
    }),
    updateWebForm: builder.mutation<WebForm, { id: string; body: WebFormInput }>({
      query: ({ id, body }) => ({ url: `/web-forms/${id}`, method: "PUT", body }),
      invalidatesTags: [{ type: "WebForms", id: "LIST" }],
    }),
    removeWebForm: builder.mutation<void, string>({
      query: (id) => ({ url: `/web-forms/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "WebForms", id: "LIST" }],
    }),
  }),
});

export const {
  useGetCampaignsQuery,
  useGetCampaignQuery,
  usePreviewCampaignQuery,
  useCreateCampaignMutation,
  useCancelCampaignMutation,
  useGetWebFormsQuery,
  useCreateWebFormMutation,
  useUpdateWebFormMutation,
  useRemoveWebFormMutation,
} = marketingApi;

// ---- public form (no login, no store): plain fetch against the API ----

const apiUrl = () => process.env.NEXT_PUBLIC_API_URL ?? "";

export class PublicFormError extends Error {
  constructor(
    public status: number,
    public code: string | null,
    message: string
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl()}${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // Error envelope: { statusCode, error, message } where message is a string, a list of field errors or { code, message }.
    const m = body?.message;
    const code = m && typeof m === "object" && !Array.isArray(m) ? (m.code ?? null) : null;
    const text = typeof m === "string" ? m : Array.isArray(m) ? m.join(" ") : (m?.message ?? res.statusText);
    throw new PublicFormError(res.status, code, text);
  }
  return body as T;
}

export const getPublicForm = (key: string) => call<PublicWebForm>(`/public/forms/${encodeURIComponent(key)}`);

export const submitPublicForm = (key: string, body: Record<string, string | undefined>) =>
  call<{ message: string }>(`/public/forms/${encodeURIComponent(key)}`, { method: "POST", body: JSON.stringify(body) });

/** SMS length in parts: 160 Latin / 70 Unicode characters for one, 153 / 67 per part when split. */
export function smsParts(text: string) {
  if (!text) return 0;
  const unicode = /[^\x00-\x7F]/.test(text);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
}
