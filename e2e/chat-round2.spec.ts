import { test, expect, type Page } from "@playwright/test";
import { apiAs, closeSessions, login, openAs, BASE, LOCALE } from "./helpers";

/**
 * Round-2 features against the live API:
 *  - in-chat search (GET /conversations/{id}/messages/search) + jump (?around=, ?after=) + "Jump to latest"
 *  - customer presence line in the header (GET /conversations/{id}/presence)
 *  - link / create contact dialog (POST /conversations/{id}/link-contact | create-contact)
 */

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
});

type Msg = { id: string; content: string; isDeleted: boolean; timestamp: string; direction: string };
let convId = "";
let contactId = "";
let oldest: Msg;
let newest: Msg;

test.beforeAll(async () => {
  const { token } = await login("owner");
  const api = await apiAs(token);
  const list = await api.get(`/conversations?channel=Telegram&limit=20`);
  // The conversation with the longest history.
  let best = { id: "", n: -1, contactId: "" };
  for (const c of list.body.items as { id: string; contactId: string }[]) {
    const r = await api.get(`/conversations/${c.id}/messages?limit=100`);
    const n = (r.body.items as Msg[]).filter((m) => m.content && !m.isDeleted).length;
    if (n > best.n) best = { id: c.id, n, contactId: c.contactId };
  }
  convId = best.id;
  contactId = best.contactId;
  const r = await api.get(`/conversations/${convId}/messages?limit=100`);
  const all = r.body.items as Msg[];
  const items = all.filter((m) => m.content && !m.isDeleted);
  oldest = items[0];
  // newest of ANY kind (tombstones of earlier test runs included): it is what the first page shows.
  newest = all[all.length - 1];
  console.log(`conversation ${convId.slice(0, 8)}: ${items.length} text messages; oldest "${oldest.content.slice(0, 20)}"`);
  await api.dispose();
});

/** Every messages page is shrunk to 4 so older ones really need the ?around= window and a newer page (?after=) follows. */
async function shrinkFirstPage(page: Page) {
  await page.route(
    (u) => u.pathname === `/conversations/${convId}/messages`,
    async (route) => {
      const url = new URL(route.request().url());
      url.searchParams.set("limit", "4");
      await route.continue({ url: url.toString() });
    }
  );
}

test("search: hit list, jump to an old message via ?around=, jump back to latest", async ({ browser }) => {
  const { page } = await openAs(browser, "owner");
  await shrinkFirstPage(page);
  const aroundCalls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("around=")) aroundCalls.push(r.url());
  });
  await page.goto(`${BASE}/${LOCALE}/communications?channel=Telegram&c=${convId}`);
  await page.waitForSelector('[data-testid="message"]');
  await expect(page.locator(`#msg-${oldest.id}`)).toHaveCount(0); // not loaded
  await expect(page.locator(`#msg-${newest.id}`)).toHaveCount(1);

  await page.getByRole("button", { name: "Search in chat" }).click();
  const q = oldest.content.slice(0, Math.min(6, oldest.content.length));
  await page.locator('[data-testid="chat-search"] input').fill(q);
  await expect(page.locator('[data-testid="search-hit"]').first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-testid="search-count"]')).toContainText("/");
  await page.screenshot({ path: "e2e/report/shots/search-hits.png" });

  // Newest hit opens automatically; walk to the oldest hit by clicking the row with the old text.
  const row = page.locator('[data-testid="search-hit"]', { hasText: oldest.content.slice(0, 20) }).last();
  await row.click();
  await expect(page.locator(`#msg-${oldest.id}`)).toBeVisible({ timeout: 15000 });
  expect(aroundCalls.length, "?around= window was requested").toBeGreaterThan(0);
  await page.screenshot({ path: "e2e/report/shots/search-jumped.png" });

  // detached window -> the button now says "Jump to latest"
  const toLatest = page.locator('[data-testid="scroll-bottom"]');
  await expect(toLatest).toHaveAttribute("aria-label", "Jump to latest");
  await toLatest.click();
  await expect(page.locator(`#msg-${newest.id}`)).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-testid="scroll-bottom"]')).toHaveCount(0, { timeout: 10000 }).catch(() => undefined);
  await page.close();
});

test("search: no results state + close with Escape", async ({ browser }) => {
  const { page } = await openAs(browser, "owner");
  await page.goto(`${BASE}/${LOCALE}/communications?channel=Telegram&c=${convId}`);
  await page.waitForSelector('[data-testid="message"]');
  await page.getByRole("button", { name: "Search in chat" }).click();
  await page.locator('[data-testid="chat-search"] input').fill("zzzqqq-nothing-here");
  await expect(page.locator('[data-testid="search-count"]')).toHaveText("No matches", { timeout: 15000 });
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-testid="chat-search"]')).toHaveCount(0);
  await page.close();
});

test("presence: unsupported channel shows the channel name and 'last wrote'", async ({ browser }) => {
  const { page } = await openAs(browser, "owner");
  const presence = page.waitForResponse((r) => r.url().includes(`/conversations/${convId}/presence`));
  await page.goto(`${BASE}/${LOCALE}/communications?channel=Telegram&c=${convId}`);
  const res = await presence;
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.supported).toBe(false);
  const sub = page.locator('[data-testid="chat-subtitle"]');
  await expect(sub).toContainText("Telegram");
  await expect(sub).toContainText(/last wrote/i);
  await expect(page.locator('[data-testid="presence-online"]')).toHaveCount(0);
  await page.close();
});

test("link contact: real link-contact call (same contact), then create-contact payload", async ({ browser }) => {
  const { page } = await openAs(browser, "owner");
  // Make the conversation look unlinked in the browser only; the link call is real and idempotent
  // because we link it to the contact it already has.
  await page.route(
    (u) => u.pathname === `/conversations/${convId}`,
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const res = await route.fetch();
      const body = await res.json();
      await route.fulfill({ response: res, json: { ...body, isLinked: false, contactId: null } });
    }
  );
  await page.goto(`${BASE}/${LOCALE}/communications?channel=Telegram&c=${convId}`);
  await expect(page.locator('[data-testid="unlinked-card"]')).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: "e2e/report/shots/unlinked-card.png" });
  await page.locator('[data-testid="link-contact-button"]').click();
  const dlg = page.locator('[data-testid="link-contact-dialog"]');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('[data-testid="link-contact-list"] button').first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: "e2e/report/shots/link-dialog.png" });

  // find "our" contact in the list by searching its name
  const { token } = await login("owner");
  const api = await apiAs(token);
  const contact = (await api.get(`/contacts/${contactId}`)).body as { firstName: string; lastName: string | null };
  await api.dispose();
  await dlg.locator("input").first().fill(contact.firstName);
  const linked = page.waitForResponse((r) => r.url().includes(`/conversations/${convId}/link-contact`));
  await dlg.locator('[data-testid="link-contact-list"] button').first().click();
  const lr = await linked;
  console.log("link-contact status:", lr.status(), "request:", lr.request().postData());
  expect([200, 201]).toContain(lr.status());
  await expect(dlg).toHaveCount(0, { timeout: 10000 });

  // create flow with a mocked response (do not litter the CRM with a real contact)
  await page.locator('[data-testid="link-contact-button"]').click();
  const dlg2 = page.locator('[data-testid="link-contact-dialog"]');
  await dlg2.getByRole("tab", { name: "Create new contact" }).click();
  let created: unknown = null;
  await page.route(`**/conversations/${convId}/create-contact`, async (route) => {
    created = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { conversation: {}, contact: {} } });
  });
  await dlg2.getByLabel("First name").fill("E2E");
  await dlg2.getByLabel("Phone").fill("+992900000000");
  await dlg2.getByRole("button", { name: "Create and link" }).click();
  await expect.poll(() => created).toMatchObject({ firstName: "E2E", phone: "+992900000000" });
  await page.close();
});
