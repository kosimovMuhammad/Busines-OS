import { baseApi } from "./baseApi";

export type IceServersDto = {
  iceServers: RTCIceServer[];
  ttlSeconds: number;
  expiresAt: string;
};

export type CallLogDto = {
  id: string;
  direction: "Outgoing" | "Incoming";
  otherUserId: string;
  otherUserName: string;
  video: boolean;
  outcome: "Answered" | "Missed" | "NoAnswer" | "Rejected" | "Busy";
  startedAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  durationSec: number | null;
  endReason: string | null;
};

export type CallHistoryDto = { items: CallLogDto[]; nextBefore: string | null; hasMore: boolean };

const callsBase = baseApi.enhanceEndpoints({ addTagTypes: ["Calls"] });

export const callsApi = callsBase.injectEndpoints({
  endpoints: (builder) => ({
    // TURN credentials are short-lived: never serve them from cache.
    getIceServers: builder.query<IceServersDto, void>({
      query: () => "/calls/ice-servers",
      keepUnusedDataFor: 0,
    }),
    getCallHistory: builder.query<CallHistoryDto, { withUserId?: string; before?: string; limit?: number } | void>({
      query: (params) => ({ url: "/calls/history", params: params ?? undefined }),
      providesTags: [{ type: "Calls", id: "LIST" }],
    }),
  }),
});

export const { useGetIceServersQuery, useGetCallHistoryQuery, useLazyGetIceServersQuery } = callsApi;
