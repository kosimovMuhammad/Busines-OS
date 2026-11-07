import { test, expect, type Page } from "@playwright/test";
import { allowListed, apiAs, closeSessions, LIVE, login, openAs, BASE, LOCALE } from "./helpers";

/**
 * Two live browser sessions (owner + agent) on the same Telegram conversation:
 * new message, edit, delete, reaction, typing, presence, and an internal call.
 */

test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
  // The conversation was unassigned before this suite assigned it to the owner: restore that.
  if (convId) {
    const api = await apiAs(ownerToken);
    await api.patch(`/conversations/${convId}`, { clearAssignee: true });
    await api.dispose();
  }
});

const RUN = Date.now().toString(36);
const T = `[e2e ${RUN}] realtime`;
const composer = (page: Page) => page.locator('[data-testid="composer"] textarea');
const msg = (page: Page, text: string) => page.locator('[data-testid="message"]', { hasText: text }).first();

let convId = "";
let ownerId = "";
let agentId = "";
let ownerToken = "";

async function openChat(page: Page) {
  await page.goto(`${BASE}/${LOCALE}/communications?channel=Telegram&c=${convId}`);
  await page.waitForSelector('[data-testid="composer"]', { timeout: 60000 });
}

test.beforeAll(async () => {
  test.skip(!LIVE, "live write test: run with npm run e2e:live");
  test.skip(!allowListed("Telegram"), "set E2E_TELEGRAM_CONVERSATION_ID in e2e/.env.e2e");
  const owner = await login("owner");
  const agent = await login("agent");
  ownerToken = owner.token;
  ownerId = owner.user.id;
  agentId = agent.user.id;
  const api = await apiAs(owner.token);
  convId = allowListed("Telegram")!;
  // The agent must be able to see the conversation: assign it to the owner (details panel shows the assignee).
  const r = await api.patch(`/conversations/${convId}`, { assignedUserId: ownerId });
  console.log("assign owner:", r.status);
  await api.dispose();
  const aapi = await apiAs(agent.token);
  const visible = await aapi.get(`/conversations/${convId}`);
  console.log("agent can read conversation:", visible.status);
  await aapi.dispose();
});

test("realtime: message, edit, reaction, delete, typing", async ({ browser }) => {
  const { page: owner } = await openAs(browser, "owner");
  const { page: agent } = await openAs(browser, "agent");
  await openChat(owner);
  await openChat(agent);

  // --- new message ---
  await composer(owner).fill(T);
  await composer(owner).press("Enter");
  await expect(msg(owner, T)).not.toHaveAttribute("data-message-id", /^temp-/, { timeout: 30000 });
  await expect(msg(agent, T)).toBeVisible({ timeout: 15000 });

  // --- edit ---
  await msg(owner, T).click({ button: "right" });
  await owner.locator('[data-action="edit"]').click();
  const T2 = `${T} edited`;
  await composer(owner).fill(T2);
  await composer(owner).press("Enter");
  await expect(msg(agent, T2)).toBeVisible({ timeout: 15000 });

  // --- reaction (owner reacts, agent sees the chip) ---
  await msg(owner, T2).click({ button: "right" });
  await owner.getByRole("button", { name: "🔥" }).click();
  await expect(msg(agent, T2).locator('[data-testid="reactions"] button')).toHaveCount(1, { timeout: 15000 });

  // --- typing indicator ---
  await composer(owner).click();
  await composer(owner).pressSequentially("typing…", { delay: 60 });
  await expect(agent.locator('[data-testid="typing-indicator"]')).toBeVisible({ timeout: 10000 });
  await composer(owner).fill("");

  // --- delete (for everyone) ---
  await msg(owner, T2).click({ button: "right" });
  await owner.locator('[data-action="delete"]').click();
  await owner.locator('[data-testid="delete-everyone"]').click();
  await expect(msg(agent, T2)).toHaveCount(0, { timeout: 15000 }).catch(async () => {
    await expect(msg(agent, T2)).toContainText(/deleted/i, { timeout: 15000 });
  });
  await owner.close();
  await agent.close();
});

test("realtime: presence of the assignee (PresenceChanged)", async ({ browser }) => {
  const { page: agent } = await openAs(browser, "agent");
  await openChat(agent);
  const row = agent.locator('[data-testid="assignee-presence"]');
  await expect(row).toBeVisible({ timeout: 20000 });
  // owner is offline (no page open): dot is grey
  await expect(row).toHaveAttribute("data-online", "false", { timeout: 15000 });
  // owner connects -> PresenceChanged(isOnline:true)
  const { page: owner } = await openAs(browser, "owner");
  await openChat(owner);
  await expect(row).toHaveAttribute("data-online", "true", { timeout: 20000 });
  await agent.screenshot({ path: "e2e/report/shots/presence-online.png" });
  // owner leaves -> PresenceChanged(isOnline:false)
  await owner.close();
  await expect(row).toHaveAttribute("data-online", "false", { timeout: 30000 });
  await agent.close();
});

test("internal call owner -> agent", async ({ browser }) => {
  const { page: owner } = await openAs(browser, "owner");
  const { page: agent } = await openAs(browser, "agent");
  await openChat(owner);
  await openChat(agent);
  await owner.locator('[data-testid="call-button"]').click();
  await owner.locator(`[data-testid="call-voice-${agentId}"]`).click();
  await expect(owner.locator('[data-testid="call-overlay"]')).toBeVisible({ timeout: 10000 });
  await expect(agent.locator('[data-testid="call-overlay"]')).toBeVisible({ timeout: 15000 });
  await expect(agent.locator('[data-testid="call-accept"]')).toBeVisible();
  await agent.screenshot({ path: "e2e/report/shots/call-incoming.png" });
  await agent.locator('[data-testid="call-accept"]').click();
  // both sides reach the in-call state (a timer instead of "Calling…")
  await expect(owner.locator('[data-testid="call-status"]')).toHaveText(/\d+:\d\d/, { timeout: 30000 });
  await expect(agent.locator('[data-testid="call-status"]')).toHaveText(/\d+:\d\d/, { timeout: 30000 });
  await owner.screenshot({ path: "e2e/report/shots/call-active.png" });
  await owner.locator('[data-testid="call-mute"]').click();
  await expect(owner.locator('[data-testid="call-mute"]')).toHaveAttribute("aria-pressed", "true");
  await owner.locator('[data-testid="call-end"]').click();
  await expect(owner.locator('[data-testid="call-overlay"]')).toHaveCount(0, { timeout: 15000 });
  await expect(agent.locator('[data-testid="call-overlay"]')).toHaveCount(0, { timeout: 15000 });
  await owner.close();
  await agent.close();
  void ownerToken;
});
