import { chatBaseApi } from "./chatBase";
import type { StickerPackDto } from "@/lib/chat/types";

export const stickersApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStickerPacks: builder.query<StickerPackDto[], void>({
      query: () => "/stickers/packs",
      providesTags: [{ type: "Stickers", id: "LIST" }],
    }),
  }),
});

export const { useGetStickerPacksQuery } = stickersApi;
