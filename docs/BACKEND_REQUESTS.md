# Backend requests (from the frontend Communications page)

Source of truth reviewed: `docs/api/swagger.json` + `docs/api/FRONTEND_HANDOFF.md` (Round 2, 2026-11-07).
Live-tested on 2026-11-07 against `https://localhost:7129` with the dev-only e2e users (owner + agent).

## Closed by Round 2 (implemented in the frontend and verified)
- #2 link / create contact (`POST /conversations/{id}/link-contact`, `create-contact`) - live: link call returns 200.
- #3 presence: `GET /conversations/{id}/presence` (live: `supported:false`, header shows channel + "last wrote"),
  `GET /presence/users` + `PresenceChanged` (live: assignee dot flips online/offline between two sessions).
- #5 in-chat search `GET /conversations/{id}/messages/search` and #9 `?around=` / `?after=` windows (live).
- #7 WhatsApp templates `GET /whatsapp/templates` + send with variables (component tests only: no WhatsApp account).
- #6 GIFs `GET /gifs/search|trending` + `canSendGif` (tab hidden: the server answers `gifs_not_configured`).
- #10 swagger response types (frontend types aligned in `src/lib/chat/types.ts`).
- #1 Instagram folders: **not available** per the backend; the sub-tabs were removed from the UI.

## Still open / found during the live run

### A. `GET /calls/ice-servers` and `GET /calls/history` answer 403 "Route has no declared module permission"
Reproduced with the Owner (and the Agent): every `/calls/*` REST route is refused, the hub signalling works.
The frontend now falls back to public STUN (`stun:stun.l.google.com:19302`) so same-network calls connect, but
TURN credentials (calls across NATs) and the call history list need the route to be mapped to a module permission.

### B. `POST /ai/suggest-reply` returns 500 "An unexpected error occurred" (and 503 "The AI returned no usable reply")
Telegram, Instagram: 500 for every conversation; Email: correct 422 `nothing_to_reply_to`. The composer card shows
"Could not generate a reply." Please check the AI provider configuration / the server log for this endpoint.
(`GET /ai/status` is 404, so the frontend cannot tell "AI not configured" from a transient failure.)

### C. Voice notes on Telegram: `voice_transcoder_unavailable`
Recording and upload work, the message is stored as `Failed` with `errorCode: voice_transcoder_unavailable`
(ffmpeg missing on the dev machine?). Needed for any voice message to reach the customer.

### D. Instagram: sends fail with `bad_request`
Text and image messages to the connected Instagram test chats end as "Not delivered (bad_request)"; the last customer
message was days ago, so this is most likely the messaging window (24 h) - but the API reports `hasMessagingWindow: true`
with `windowExpiresAt: null` for Instagram. Please fill `windowExpiresAt` for Instagram (and return a coded error such as
`instagram_window_expired` instead of `bad_request`) so the composer can show the same banner as WhatsApp.
Media on a localhost `PublicBaseUrl` also cannot be fetched by Meta; worth documenting for local dev.

### E. GIPHY key not configured on the dev server
`GET /gifs/trending` -> 422 `gifs_not_configured`, `canSendGif:false` for every channel, so the GIF tab and the
`gifUrl` send path could not be exercised live (covered by component tests with a mocked API).

### F. WhatsApp: no account / conversations in the e2e company
`GET /whatsapp/templates` -> 422 `no_whatsapp_account`. A sandbox WhatsApp Cloud API number (or a seeded fake
conversation + approved template) in the e2e company would allow a live pass over the WhatsApp tab.

### G. Delete "for everyone" leaves a tombstone per message on Telegram
Each deleted message stays in the chat as "This message was deleted". Fine as a product decision; it just means live
tests leave visible traces in the customer-facing Telegram chat. A way to hard-delete test data (dev only) would help.

### H. Conversation preview after "delete for me"
`lastMessagePreview` still shows a message that was deleted locally (Instagram "mm": preview keeps the deleted text).
Please recompute the preview from the latest non-deleted message (or emit `ConversationUpdated`).

### I. Login rate limit
`POST /auth/login` answered 429 after a handful of logins within a short time from one IP (exact limit not measured), which broke repeated e2e runs. A higher
limit (or none) for `Development` would help; the e2e harness now waits and retries.

### J. Calls to offline users: reply `CallUnavailable`
The frontend no longer lets you start a call to a colleague who is offline (buttons disabled, tooltip
"Offline · last seen ..." from `PresenceChanged` / `GET /presence/users`). Please also enforce it server side:
`CallInvite` to a user with no connected tab must not ring anyone and must answer `{ ok:false, reason:"offline" }`
and emit a `CallUnavailable { callId?, userId, reason:"offline" }` event to the caller (the UI handles both and
shows "That colleague is offline."). Also for `busy` / `already_in_call`.

### K. Dev: `NEXT_PUBLIC_SHOW_E2E_USERS`
Frontend-only switch: `@e2e.test` users are removed from `GET /users` based lists unless
`NEXT_PUBLIC_SHOW_E2E_USERS=true` (the e2e runs start the dev server with it). Other endpoints that return users
(org chart, audit log, presence) are not filtered; a server-side `isE2e` flag or a dev-only exclusion would be cleaner.

### L. `GET /conversations` has no `contactId` filter (2026-11-09)
The deal page (`/deals/[id]`) lists the conversations of the deal's contact, and the chat panel lists a contact's threads.
Today the frontend fetches `linked=true` (limit 100) and filters by `contactId` on the client, which misses threads beyond the first page.
Please add `contactId` to `QueryConversationsRequest` (tenant + branch scoping unchanged).

### M. No deal-level notes (2026-11-09)
The deal Activity tab writes notes with `POST /communications/notes` on the deal's **contact** (the deal timeline already merges the contact's
communications). A note that belongs to the deal itself (e.g. `dealId` on the note, shown only in that deal's timeline) would need a backend field; not requested for the MVP, noted here so the behaviour is not a surprise.

