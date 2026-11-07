import { test, expect, type Page, type Locator } from "@playwright/test";
import { allowListed, apiAs, closeSessions, LIVE, openAs, BASE, LOCALE } from "./helpers";

/**
 * Live tests against the running WebApi (https://localhost:7129) and the dev server.
 * Run: E2E_HEADLESS=1 npx playwright test e2e/chat-live.spec.ts
 * Messages sent here are tagged "[e2e]" and only those are edited / deleted.
 */

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
});

const RUN = Date.now().toString(36);
const tag = (s: string) => `[e2e ${RUN}] ${s}`;

const msg = (page: Page, text: string): Locator => page.locator('[data-testid="message"]', { hasText: text }).first();
const composer = (page: Page) => page.locator('[data-testid="composer"] textarea');

async function pickConversation(page: Page, channel: string, id: string) {
  await page.goto(`${BASE}/${LOCALE}/communications?channel=${channel}&c=${id}`);
  await page.waitForSelector('[data-testid="chat-panel"]', { timeout: 60000 });
  await page.waitForSelector('[data-testid="message"], [data-testid="composer"]', { timeout: 30000 });
}

async function send(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press("Enter");
  await expect(msg(page, text)).toBeVisible({ timeout: 20000 });
  // wait for the server's copy (the optimistic temp-* bubble is replaced)
  await expect(msg(page, text)).not.toHaveAttribute("data-message-id", /^temp-/, { timeout: 30000 });
}

async function openMenu(page: Page, text: string) {
  const m = msg(page, text);
  await expect(m).not.toHaveAttribute("data-message-id", /^temp-/, { timeout: 20000 });
  await m.scrollIntoViewIfNeeded();
  await m.locator("> div, > *").first().click({ button: "right", position: { x: 20, y: 10 } }).catch(async () => {
    await m.click({ button: "right" });
  });
  const menu = page.locator('[data-testid="message-context-menu"]');
  await expect(menu).toBeVisible();
  return menu;
}

async function chooseAction(page: Page, text: string, action: string) {
  const menu = await openMenu(page, text);
  await menu.locator(`[data-action="${action}"]`).click();
}

const CHANNELS = [
  { channel: "Telegram", forEveryone: true, name: /QOSIMOV|MUHAMMAD|𝑴/i },
  { channel: "Instagram", forEveryone: false, name: /.*/ },
] as const;

for (const ch of CHANNELS) {
  test.describe(`context menu — ${ch.channel}`, () => {
    let convId = "";
    let otherId = "";
    const T = {
      a: tag(`${ch.channel} base`),
      reply: tag(`${ch.channel} reply`),
      edited: tag(`${ch.channel} edited`),
    };

    // Live write tests: explicit flag + allow-listed test conversation only (see helpers.allowListed).
    test.beforeEach(() => {
      test.skip(!LIVE, "live write test: run with npm run e2e:live");
      test.skip(!allowListed(ch.channel), `set E2E_${ch.channel.toUpperCase()}_CONVERSATION_ID in e2e/.env.e2e`);
      convId = allowListed(ch.channel)!;
      otherId = convId; // forward into the same allow-listed chat, never into a real one
    });

    test("menu items + reaction bar", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await send(page, T.a);
      const menu = await openMenu(page, T.a);
      await expect(menu.locator('[data-testid="reaction-bar"] button')).toHaveCount(7); // 6 quick + "more"
      for (const a of ["reply", "pin", "copy", "forward", "edit", "delete", "select"]) {
        await expect(menu.locator(`[data-action="${a}"]`), a).toBeVisible();
      }
      await page.waitForTimeout(1500); // emoji images are lazy-loaded from the CDN
      await page.screenshot({ path: `e2e/report/shots/menu-${ch.channel}.png` });
      await page.keyboard.press("Escape");
      await page.close();
    });

    test("reaction add / remove", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      const menu = await openMenu(page, T.a);
      await menu.getByRole("button", { name: "👍" }).click();
      await expect(msg(page, T.a).locator('[data-testid="reactions"] button')).toHaveCount(1, { timeout: 15000 });
      // toggle off through the chip
      await msg(page, T.a).locator('[data-testid="reactions"] button').first().click();
      await expect(msg(page, T.a).locator('[data-testid="reactions"]')).toHaveCount(0, { timeout: 15000 });
      await page.close();
    });

    test("reply", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.a, "reply");
      await expect(page.locator('[data-testid="composer"]')).toContainText(T.a);
      await send(page, T.reply);
      await expect(msg(page, T.reply)).toContainText(T.a); // quoted preview
      await page.close();
    });

    test("edit", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.reply, "edit");
      await expect(composer(page)).toHaveValue(T.reply);
      await composer(page).fill(T.edited);
      const patched = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/messages/"));
      await composer(page).press("Enter");
      expect((await patched).status()).toBe(200);
      await expect(msg(page, T.edited)).toBeVisible({ timeout: 20000 });
      await expect(msg(page, T.edited)).toContainText(/edited/i);
      await page.close();
    });

    test("pin / unpin", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.a, "pin");
      await expect(page.locator('[data-testid="pinned-bar"]')).toContainText(T.a, { timeout: 15000 });
      await chooseAction(page, T.a, "unpin");
      await expect(page.locator('[data-testid="pinned-bar"]')).toHaveCount(0, { timeout: 15000 });
      await page.close();
    });

    test("copy text", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.a, "copy");
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      expect(clip).toBe(T.a);
      await page.close();
    });

    test("forward", async ({ browser }) => {
      const { page, token: tk } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.a, "forward");
      const dlg = page.getByRole("dialog");
      await expect(dlg).toBeVisible();
      const target = dlg.locator(`[data-testid="forward-row"][data-conversation-id="${otherId}"]`);
      await expect(target).toBeVisible({ timeout: 15000 });
      await target.click();
      await page.screenshot({ path: `e2e/report/shots/forward-${ch.channel}.png` });
      await dlg.locator('[data-testid="forward-send"]').click();
      await expect(dlg).toHaveCount(0, { timeout: 20000 });
      // The forwarded copy exists in the target conversation.
      const api = await apiAs(tk);
      await expect
        .poll(async () => {
          const r = await api.get(`/conversations/${otherId}/messages?limit=10`);
          return (r.body?.items ?? []).some((m: { content: string; forwardedFromMessageId: string | null }) => m.content.includes(T.a) && m.forwardedFromMessageId);
        }, { timeout: 20000 })
        .toBe(true);
      // clean up the forwarded copy (it is ours, tagged [e2e])
      const r = await api.get(`/conversations/${otherId}/messages?limit=10`);
      for (const m of r.body.items as { id: string; content: string }[]) {
        if (m.content.includes(T.a)) await api.del(`/messages/${m.id}?scope=${ch.forEveryone ? "everyone" : "local"}`);
      }
      await api.dispose();
      await page.close();
    });

    test("report (customer message, without blocking)", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      const inbound = page.locator('[data-testid="message"][data-direction="Inbound"]').last();
      test.skip((await inbound.count()) === 0, "no inbound message in this chat");
      await inbound.click({ button: "right" });
      await page.locator('[data-testid="message-context-menu"] [data-action="report"]').click();
      await page.getByRole("dialog").locator('[data-testid="report-submit"]').click();
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
      await page.close();
    });

    test("select mode", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      await chooseAction(page, T.a, "select");
      await expect(page.locator('[data-testid="selection-bar"]')).toContainText("1");
      await page.keyboard.press("Escape");
      await expect(page.locator('[data-testid="selection-bar"]')).toHaveCount(0);
      await page.close();
    });

    test("delete for me / everyone", async ({ browser }) => {
      const { page } = await openAs(browser, "owner");
      await pickConversation(page, ch.channel, convId);
      // 1) delete for me (the edited reply)
      await chooseAction(page, T.edited, "delete");
      const dlg = page.getByRole("dialog");
      await expect(dlg).toBeVisible();
      if (ch.forEveryone) await expect(dlg.locator('[data-testid="delete-everyone"]')).toBeVisible();
      else await expect(dlg.locator('[data-testid="delete-everyone"]')).toHaveCount(0);
      await dlg.locator('[data-testid="delete-local"]').click();
      await expect(msg(page, T.edited)).toHaveCount(0, { timeout: 15000 }).catch(async () => {
        await expect(msg(page, T.edited)).toContainText(/deleted/i);
      });
      // 2) delete the base message (for everyone when supported)
      await chooseAction(page, T.a, "delete");
      const dlg2 = page.getByRole("dialog");
      await dlg2.locator(ch.forEveryone ? '[data-testid="delete-everyone"]' : '[data-testid="delete-local"]').click();
      await expect(msg(page, T.a)).toHaveCount(0, { timeout: 15000 }).catch(async () => {
        await expect(msg(page, T.a)).toContainText(/deleted/i);
      });
      await page.close();
    });
  });
}
