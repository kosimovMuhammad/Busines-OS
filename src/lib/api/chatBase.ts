import { baseApi } from "./baseApi";

// The chat (Telegram-style) endpoints use their own cache tags. They are
// registered here via enhanceEndpoints rather than in baseApi's tagTypes so the
// chat feature stays self-contained. Every chat api file injects its endpoints
// into this enhanced api (same reducer / middleware as baseApi).
export const chatBaseApi = baseApi.enhanceEndpoints({
  addTagTypes: ["Conversations", "UnreadCounts", "Messages", "Pinned", "Stickers", "Capabilities"],
});
