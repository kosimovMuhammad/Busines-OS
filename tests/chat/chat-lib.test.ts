import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveDisplayName, initialsOf } from "../../src/lib/chat/channels.ts";
import { chatErrorInfo, providerSyncKey } from "../../src/lib/chat/errors.ts";
import { decodeWaveform, formatDuration, formatFileSize, intlLocale } from "../../src/lib/chat/format.ts";

test("display name never shows a raw provider placeholder", () => {
  assert.equal(resolveDisplayName({ displayName: "Instagram 15466123456", username: "farrukh.r" }, "Unknown"), "@farrukh.r");
  assert.equal(resolveDisplayName({ displayName: "Telegram 123456789", username: null }, "Unknown"), "Unknown");
  assert.equal(resolveDisplayName({ displayName: "Farrukh Rahimov", username: "x" }, "Unknown"), "Farrukh Rahimov");
  assert.equal(resolveDisplayName({ displayName: "+992 90 123 45 67", username: null }, "Unknown"), "+992 90 123 45 67");
});

test("initials", () => {
  assert.equal(initialsOf("Farrukh Rahimov"), "FR");
  assert.equal(initialsOf("@somortrade.tj"), "S");
});

test("coded API errors map to translation keys", () => {
  const coded = (status: number, code: string) => ({ status, data: { message: { code, message: "x" } } });
  assert.equal(chatErrorInfo(coded(422, "channel_feature_not_supported")).key, "channel_feature_not_supported");
  assert.equal(chatErrorInfo(coded(422, "whatsapp_window_expired")).key, "whatsapp_window_expired");
  assert.equal(chatErrorInfo({ status: 403, data: {} }).key, "forbidden");
  assert.equal(chatErrorInfo({ status: 429, data: {} }).key, "rateLimited");
  assert.equal(chatErrorInfo({ status: 503 }).key, "unavailable");
  assert.equal(chatErrorInfo({ status: 422, data: { message: ["a"] } }).key, "rejected");
  assert.equal(providerSyncKey("telegram_delete_window_expired"), "telegram_delete_window_expired");
  assert.equal(providerSyncKey("weird"), "providerFailed");
});

test("formatting helpers", () => {
  assert.equal(formatDuration(65), "1:05");
  assert.equal(formatFileSize(1536), "1.5 KB");
  assert.equal(intlLocale("tj"), "tg");
  assert.equal(decodeWaveform(null, 8).length, 8);
  assert.equal(decodeWaveform(Buffer.from([0, 255, 128, 64]).toString("base64"), 4).length, 4);
});
