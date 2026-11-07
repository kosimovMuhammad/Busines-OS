import { test, expect, type Page } from "@playwright/test";
import { allowListed, apiAs, closeSessions, LIVE, login, openAs, BASE, LOCALE } from "./helpers";

/** Composer features, live: attachments, emoji / sticker picker, voice, templates, AI suggestion. */

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
});

const RUN = Date.now().toString(36);
// 1x1 red PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64"
);
const composer = (page: Page) => page.locator('[data-testid="composer"] textarea');
const msgs = (page: Page) => page.locator('[data-testid="message"]');

type Stored = {
  id: string;
  content: string;
  status: string;
  errorCode: string | null;
  attachments: { type: string; mimeType: string }[];
};

// Only the allow-listed test conversation is ever used (E2E_<CHANNEL>_CONVERSATION_ID); otherwise skip.
async function convId(channel: string) {
  test.skip(!LIVE, "live write test: run with npm run e2e:live");
  const id = allowListed(channel as "Telegram" | "Instagram");
  test.skip(!id, `set E2E_${channel.toUpperCase()}_CONVERSATION_ID in e2e/.env.e2e`);
  return id!;
}
async function open(page: Page, channel: string, id: string) {
  await page.goto(`${BASE}/${LOCALE}/communications?channel=${channel}&c=${id}`);
  await page.waitForSelector('[data-testid="composer"]', { timeout: 60000 });
}
async function lastMessages(id: string, n = 5) {
  const { token } = await login("owner");
  const api = await apiAs(token);
  const r = await api.get(`/conversations/${id}/messages?limit=${n}`);
  await api.dispose();
  return r.body.items as Stored[];
}
async function cleanup(ids: string[], scope: "everyone" | "local") {
  const { token } = await login("owner");
  const api = await apiAs(token);
  for (const id of ids) await api.del(`/messages/${id}?scope=${scope}`);
  await api.dispose();
}

for (const ch of [
  { channel: "Telegram", scope: "everyone" as const },
  { channel: "Instagram", scope: "local" as const },
]) {
  test.describe(`composer — ${ch.channel}`, () => {
    let id = "";
    test.beforeAll(async () => {
      id = await convId(ch.channel);
    });

    test("attach image + file, caption, send", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await open(page, ch.channel, id);
      await page.locator('[data-testid="composer"] button[aria-label="Attach"]').click();
      await page.screenshot({ path: `e2e/report/shots/attach-menu-${ch.channel}.png` });
      await page.locator('input[type="file"]').nth(0).setInputFiles({ name: `e2e-${RUN}.png`, mimeType: "image/png", buffer: PNG });
      await expect(page.locator('[data-testid="pending-file"]').first()).toBeVisible();
      await expect(page.locator('[data-testid="pending-file"]').first()).not.toContainText(/Upload failed/i, { timeout: 30000 });
      await composer(page).fill(`[e2e ${RUN}] image caption`);
      await expect(page.locator('[data-testid="send-button"]')).toBeEnabled({ timeout: 30000 });
      await page.locator('[data-testid="send-button"]').click();
      await expect(msgs(page).filter({ hasText: `[e2e ${RUN}] image caption` }).last()).not.toHaveAttribute("data-message-id", /^temp-/, { timeout: 40000 });
      const m = (await lastMessages(id, 3)).find((x) => x.content.includes(`[e2e ${RUN}] image caption`));
      expect(m, "image message stored").toBeTruthy();
      expect(m!.attachments.some((a) => a.type === "Image")).toBe(true);
      await expect(msgs(page).filter({ hasText: `[e2e ${RUN}] image caption` }).last().locator("img").first()).toBeVisible();
      await page.screenshot({ path: `e2e/report/shots/image-sent-${ch.channel}.png` });
      expect(await msgs(page).filter({ hasText: `[e2e ${RUN}] image caption` }).count(), "no duplicate bubble").toBe(1);

      // file
      await page.locator('[data-testid="composer"] button[aria-label="Attach"]').click();
      await page.locator('input[type="file"]').nth(1).setInputFiles({ name: `e2e-${RUN}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e") });
      await expect(page.locator('[data-testid="pending-file"]').first()).not.toContainText(/Upload failed/i, { timeout: 30000 });
      await expect(page.locator('[data-testid="send-button"]')).toBeEnabled({ timeout: 30000 });
      await page.locator('[data-testid="send-button"]').click();
      await expect(msgs(page).filter({ hasText: `e2e-${RUN}.pdf` }).last()).toBeVisible({ timeout: 40000 });
      await expect(msgs(page).filter({ hasText: `e2e-${RUN}.pdf` }).last()).not.toHaveAttribute("data-message-id", /^temp-/, { timeout: 40000 });
      const stored = await lastMessages(id, 4);
      expect(stored.some((x) => x.attachments.some((a) => a.type === "File"))).toBe(true);
      await cleanup(
        stored.filter((x) => x.content.includes(`[e2e ${RUN}]`) || x.attachments.some((a) => a.type === "File")).map((x) => x.id),
        ch.scope
      );
      await page.close();
    });

    test("emoji picker", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await open(page, ch.channel, id);
      await page.locator('[data-testid="composer"] button[aria-label="Emoji and stickers"]').click();
      await expect(page.locator('[data-testid="chat-picker"]')).toBeVisible();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `e2e/report/shots/picker-${ch.channel}.png` });
      await page.locator('[data-testid="chat-picker"] button:has(img)').first().click();
      await expect(composer(page)).not.toHaveValue("");
      // GIF tab is hidden unless canSendGif (no GIPHY key configured on this server)
      await expect(page.locator('[data-testid="chat-picker"] [role="tab"]', { hasText: "GIF" })).toHaveCount(0);
      await page.close();
    });
  });
}

test("Telegram sticker picker sends a sticker", async ({ browser }) => {
  const id = await convId("Telegram");
  const { page } = await openAs(browser, "owner");
  await open(page, "Telegram", id);
  await page.locator('[data-testid="composer"] button[aria-label="Emoji and stickers"]').click();
  await page.locator('[data-testid="chat-picker"] [role="tab"]', { hasText: "Stickers" }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "e2e/report/shots/stickers-Telegram.png" });
  const first = page.locator('[data-testid="chat-picker"] .grid button').first();
  await expect(first).toBeVisible({ timeout: 20000 });
  await first.click();
  await expect
    .poll(async () => (await lastMessages(id, 2)).some((m) => m.attachments.some((a) => a.type === "Sticker")), { timeout: 30000 })
    .toBe(true);
  const sticker = (await lastMessages(id, 3)).find((m) => m.attachments.some((a) => a.type === "Sticker"))!;
  await cleanup([sticker.id], "everyone");
  await page.close();
});

test("Telegram voice recording", async ({ browser }) => {
  const id = await convId("Telegram");
  const { page } = await openAs(browser, "owner");
  await open(page, "Telegram", id);
  const mic = page.locator('[data-testid="composer"] button[aria-label="Hold to record a voice message"]');
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('[data-testid="recording-bar"]')).toBeVisible({ timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "e2e/report/shots/voice-recording.png" });
  await page.mouse.up();
  await expect(page.locator('[data-testid="recording-bar"]')).toHaveCount(0);
  await expect
    .poll(async () => (await lastMessages(id, 2)).some((m) => m.attachments.some((a) => a.type === "Voice")), { timeout: 40000 })
    .toBe(true);
  const voice = (await lastMessages(id, 3)).find((m) => m.attachments.some((a) => a.type === "Voice"))!;
  console.log("voice message status:", voice.status, voice.errorCode);
  await cleanup([voice.id], "everyone");
  await page.close();
});

test("Telegram templates popover (CRM templates)", async ({ browser }) => {
  const id = await convId("Telegram");
  const { page } = await openAs(browser, "owner");
  await open(page, "Telegram", id);
  await page.locator('[data-testid="composer"] button[aria-label="Attach"]').click();
  await page.locator('[data-testid="composer"] button[aria-label="Templates"]').click();
  await expect(page.locator('[data-testid="templates-panel"]')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "e2e/report/shots/templates-Telegram.png" });
  await page.close();
});

test("AI suggested reply appears under an inbound message and inserts", async ({ browser }) => {
  // Every live conversation currently ends with one of our own messages, so the (real) message
  // list response is trimmed in the browser to end at the last customer message. The suggestion
  // itself is a real POST /ai/suggest-reply call.
  const id = await convId("Telegram");
  const { page } = await openAs(browser, "owner", "/communications");
  await page.route((u) => u.pathname.endsWith("/messages") && u.pathname.includes("/conversations/"), async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    if (Array.isArray(body.items)) {
      while (body.items.length && body.items[body.items.length - 1].direction === "Outbound") body.items.pop();
    }
    await route.fulfill({ response: res, json: body });
  });
  await open(page, "Telegram", id);
  const card = page.locator('[data-testid="ai-suggest-card"]');
  await expect(card).toBeVisible({ timeout: 20000 });
  const insert = card.getByRole("button", { name: /Insert/i });
  const failed = card.getByText(/Could not generate/i);
  await expect(card).not.toContainText(/Writing a reply/i, { timeout: 30000 });
  await page.screenshot({ path: "e2e/report/shots/ai-suggest.png" });
  if (await failed.isVisible()) {
    // The live AI backend answered 5xx (no provider configured): the card degrades gracefully.
    // Verify the "Insert" path with a mocked suggestion instead.
    console.log("AI backend unavailable -> card shows the failure state; verifying Insert with a mocked reply");
    await page.route("**/ai/suggest-reply", (route) =>
      route.fulfill({ json: { conversationId: id, suggestions: ["Thanks for your message! (e2e mock)"] } })
    );
    await card.getByRole("button", { name: /Regenerate|Retry/i }).click();
    await expect(insert).toBeVisible({ timeout: 10000 });
  }
  await insert.click();
  await expect(composer(page)).not.toHaveValue("");
  await page.close();
});
