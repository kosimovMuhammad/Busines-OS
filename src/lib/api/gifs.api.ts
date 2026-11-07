import { chatBaseApi } from "./chatBase";
import type { GifPageDto } from "@/lib/chat/types";

export const gifsApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    searchGifs: builder.query<GifPageDto, { q: string; limit?: number; pos?: string }>({
      query: ({ q, limit = 24, pos }) => ({ url: "/gifs/search", params: { q, limit, pos } }),
      keepUnusedDataFor: 120,
    }),
    trendingGifs: builder.query<GifPageDto, { limit?: number; pos?: string } | void>({
      query: (arg) => ({ url: "/gifs/trending", params: { limit: 24, ...(arg ?? {}) } }),
      keepUnusedDataFor: 120,
    }),
  }),
});

export const { useSearchGifsQuery, useTrendingGifsQuery, useLazySearchGifsQuery, useLazyTrendingGifsQuery } =
  gifsApi;
