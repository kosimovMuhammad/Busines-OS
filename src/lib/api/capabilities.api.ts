import { chatBaseApi } from "./chatBase";
import type { ChannelCapabilitiesDto, ChatChannel } from "@/lib/chat/types";

export const capabilitiesApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    getChannelCapabilities: builder.query<ChannelCapabilitiesDto, ChatChannel>({
      query: (channel) => `/communications/channels/${channel}/capabilities`,
      providesTags: (_r, _e, channel) => [{ type: "Capabilities", id: channel }],
      keepUnusedDataFor: 3600,
    }),
  }),
});

export const { useGetChannelCapabilitiesQuery } = capabilitiesApi;
