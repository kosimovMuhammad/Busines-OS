import { baseApi } from "./baseApi";
import { PublicFormError } from "./marketing.api";
import type { Booking, BookingConfirmation, BookingPage, BookingPageInput, BookingSlot, PublicBookingPage } from "@/types/api";

const priced = <T extends { price: unknown }>(s: T) => ({ ...s, price: s.price == null ? null : Number(s.price) });

export const bookingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBookingPages: builder.query<BookingPage[], void>({
      query: () => "/booking-pages",
      transformResponse: (pages: BookingPage[]) => pages.map((p) => ({ ...p, services: p.services.map(priced) })),
      providesTags: [{ type: "BookingPages", id: "LIST" }],
    }),
    getBookings: builder.query<Booking[], string>({
      query: (id) => `/booking-pages/${id}/bookings`,
      providesTags: (_r, _e, id) => [{ type: "BookingPages", id }],
    }),
    createBookingPage: builder.mutation<BookingPage, BookingPageInput>({
      query: (body) => ({ url: "/booking-pages", method: "POST", body }),
      invalidatesTags: [{ type: "BookingPages", id: "LIST" }],
    }),
    updateBookingPage: builder.mutation<BookingPage, { id: string; body: BookingPageInput }>({
      query: ({ id, body }) => ({ url: `/booking-pages/${id}`, method: "PUT", body }),
      invalidatesTags: [{ type: "BookingPages", id: "LIST" }],
    }),
    removeBookingPage: builder.mutation<void, string>({
      query: (id) => ({ url: `/booking-pages/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "BookingPages", id: "LIST" }],
    }),
  }),
});

export const {
  useGetBookingPagesQuery,
  useGetBookingsQuery,
  useCreateBookingPageMutation,
  useUpdateBookingPageMutation,
  useRemoveBookingPageMutation,
} = bookingApi;

// ---- public booking page (no login, no store) ----

const apiUrl = () => process.env.NEXT_PUBLIC_API_URL ?? "";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiUrl()}${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    const code = m && typeof m === "object" && !Array.isArray(m) ? (m.code ?? null) : null;
    const text = typeof m === "string" ? m : Array.isArray(m) ? m.join(" ") : (m?.message ?? res.statusText);
    throw new PublicFormError(res.status, code, text);
  }
  return body as T;
}

const k = (key: string) => encodeURIComponent(key);

export const getPublicBooking = async (key: string) => {
  const page = await call<PublicBookingPage>(`/public/booking/${k(key)}`);
  return { ...page, services: page.services.map(priced) };
};

export const getBookingSlots = (key: string, serviceId: string, date: string, staffId?: string) =>
  call<BookingSlot[]>(
    `/public/booking/${k(key)}/slots?${new URLSearchParams({ serviceId, date, ...(staffId ? { staffId } : {}) })}`
  );

export const bookSlot = (key: string, body: Record<string, string | undefined>) =>
  call<BookingConfirmation>(`/public/booking/${k(key)}`, { method: "POST", body: JSON.stringify(body) });
