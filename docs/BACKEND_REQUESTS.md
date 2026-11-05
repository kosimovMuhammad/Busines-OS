# Backend requests (from the frontend Communications page)

Source of truth reviewed: `docs/api/swagger.json` + `docs/api/FRONTEND_HANDOFF.md` (copied 2026-11-06).
Every item below is something the design needs that the API does not expose yet. The frontend
**hides** the related element (hide, don't lock) until the endpoint exists, and does not fake it.

## 1. Instagram folders: Primary / General / Requests
Design 03 shows these sub-tabs in the Instagram list.
- `GET /conversations?channel=Instagram&folder=primary|general|requests`
- Add `folder: "primary" | "general" | "requests" | null` to `ConversationDto`.
- Instagram's own API returns this via the conversation `folder` field (Messaging API `GET /me/conversations?folder=...`).

## 2. Link a conversation to a contact
Detail panel shows "Link to contact" for `isLinked: false`. Existing endpoints
(`POST /telegram/chat-links/{id}/link-contact`, `POST /instagram/conversation-links/{id}/link-contact`) are keyed by
chat-link id, which a `ConversationDto` does not expose, and WhatsApp has none.
- `POST /conversations/{id}/link-contact` body `{ contactId: string }` -> `ConversationDto` (all channels).
- `POST /conversations/{id}/create-contact` body `{ firstName, lastName?, phone?, email? }` -> `{ conversation, contact }`
  (optional: frontend can also create the contact with `POST /contacts` then call link-contact).

## 3. Presence / last seen
Chat header subtitle ("online" / "last seen at ...").
- `GET /conversations/{id}/presence` -> `{ isOnline: boolean, lastSeenAt: string | null }`
  or add `isOnline`, `lastSeenAt` to `ConversationDto`.
  (Telegram bots and Instagram/WhatsApp APIs do not expose presence; return `null` and the UI shows the channel name instead.)

## 4. Typing indicator
- SignalR event `TypingChanged` `{ conversationId, userId?, isTyping, expiresAt }` for CRM users typing in the same conversation.
- Client -> server hub method `SetTyping(conversationId, isTyping)`.

## 5. In-chat message search
The header "search in chat" currently filters only the messages already loaded in the browser.
- `GET /search/messages?q=&conversationId=` (add `conversationId`), response items need `id`, `conversationId`, `timestamp`,
  `content`, and the cursor to jump to the message (`GET /conversations/{id}/messages?around=<messageId>`).

## 6. GIF search
Composer picker has an Emoji / Stickers / GIFs layout; the GIFs tab is hidden.
- `GET /gifs/search?q=&limit=&pos=` and `GET /gifs/trending` -> `{ items: [{ id, previewUrl, url, width, height }], next }`
  (proxy to Tenor/Giphy so the API key stays server-side), and sending a GIF as an attachment by URL
  (`POST /conversations/{id}/messages { gifUrl }`) or an upload helper.

## 7. WhatsApp approved templates list
Outside the 24 h window the composer must send `whatsAppTemplate: { name, languageCode }`.
- `GET /whatsapp/templates?accountId=` -> `[{ name, languageCode, category, status, bodyText, variables: string[] }]` (approved only).
- Until it exists the composer offers a "template name + language code" form instead of a picker.

## 8. Internal calls (voice / video between CRM users)
Part 7 of the design (call button, incoming / outgoing / in-call screens). Nothing in swagger or SignalR covers it; all call UI is hidden.
- `POST /calls` `{ calleeUserId, withVideo }` -> `CallDto { id, status, callerId, calleeId, startedAt }`
- `POST /calls/{id}/answer`, `/reject`, `/end`
- WebRTC signalling over the existing hub: `CallIncoming`, `CallAnswered`, `CallEnded`, `IceCandidate`, `SessionDescription`
  and client methods `SendOffer`, `SendAnswer`, `SendIceCandidate`.
- `GET /calls/ice-servers` -> `{ iceServers: RTCIceServer[] }` (STUN/TURN).

## 9. Message context menu extras
- `GET /conversations/{id}/messages?around=<messageId>` to jump to a pinned / replied message that is not loaded yet.
  (The pinned bar and reply quotes currently scroll only to messages already in memory.)

## 10. Response typing in swagger
`swagger.json` leaves almost every response untyped (no `ConversationDto`, `MessageDto`, `ChannelCapabilitiesDto`, ...).
The frontend types are hand-written from `FRONTEND_HANDOFF.md`. Please add `[ProducesResponseType<T>]` so they can be generated.
