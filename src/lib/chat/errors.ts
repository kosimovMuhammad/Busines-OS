import type { ApiErrorBody } from "./types";

// Codes with a dedicated translation under pages.communications.errors.<code>.
export const KNOWN_ERROR_CODES = new Set([
  "channel_feature_not_supported",
  "whatsapp_window_expired",
  "conversation_blocked",
  "conversation_read_only",
  "message_not_editable",
  "message_deleted",
  "message_not_delivered",
  "only_customer_messages_can_be_reported",
  "nothing_to_reply_to",
  "attachment_too_large",
  "attachment_type_not_allowed",
  "too_many_attachments",
  "attachment_expired",
  "upload_not_found",
  "caption_too_long",
  "voice_transcoder_unavailable",
  "sticker_not_available",
  "provider_unavailable",
  "provider_unauthorized",
  "provider_rate_limited",
  "provider_rejected",
  "telegram_delete_window_expired",
  "whatsapp_react_inbound_only",
  "instagram_account_already_connected",
  "customer_must_message_first",
  "no_whatsapp_account",
  "no_email_account",
  "no_sms_account",
]);

export type ChatErrorInfo = { key: string; code: string | null; status: number | null };

type RtkErrorLike = { status?: number | string; data?: unknown };

/** Maps an RTK Query error (or a providerSync code) to a translation key. */
export function chatErrorInfo(err: unknown): ChatErrorInfo {
  const e = (err ?? {}) as RtkErrorLike;
  const status = typeof e.status === "number" ? e.status : null;
  const body = (e.data ?? {}) as ApiErrorBody;
  const msg = body.message;
  const code = msg && typeof msg === "object" && !Array.isArray(msg) ? (msg.code ?? null) : null;

  if (code && KNOWN_ERROR_CODES.has(code)) return { key: code, code, status };
  if (status === 403) return { key: "forbidden", code, status };
  if (status === 429) return { key: "rateLimited", code, status };
  if (status === 401) return { key: "reconnect", code, status };
  if (status === 503 || status === 502 || status === 504) return { key: "unavailable", code, status };
  if (status === 422) return { key: "rejected", code, status };
  if (status === 404) return { key: "notFound", code, status };
  return { key: "generic", code, status };
}

/** Seconds to wait after a 429 (body.retryAfter), or null when absent. */
export function retryAfterSeconds(err: unknown): number | null {
  const body = ((err ?? {}) as RtkErrorLike).data as ApiErrorBody | undefined;
  const n = Number(body?.retryAfter);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : null;
}

export function providerSyncKey(code: string | null | undefined): string {
  return code && KNOWN_ERROR_CODES.has(code) ? code : "providerFailed";
}
