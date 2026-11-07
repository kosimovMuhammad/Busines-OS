import { test, expect, type Page } from "@playwright/test";
import { apiAs, closeSessions, login, openAs } from "./helpers";

/**
 * Calls between the two e2e users (no customer chat is touched). The dev server must run with
 * NEXT_PUBLIC_SHOW_E2E_USERS=true, otherwise the @e2e.test users are hidden from the team list.
 * Per-colleague call buttons live on Settings > Team; presence decides whether they are enabled.
 */
test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
});

let agentId = "";
test.beforeAll(async () => {
  agentId = (await login("agent")).user.id;
});

const full = (p: Page) => p.locator('[data-testid="call-overlay"][data-mode="full"]');
const mini = (p: Page) => p.locator('[data-testid="call-overlay"][data-mode="mini"]');
const timer = /\d+:\d\d/;

async function bothOnline(browser: Parameters<typeof openAs>[0]) {
  const { page: agent } = await openAs(browser, "agent", "/dashboard");
  const { page: owner } = await openAs(browser, "owner", "/settings/team");
  await expect(owner.getByTestId(`call-buttons-${agentId}`)).toHaveAttribute("data-online", "true", { timeout: 40000 });
  return { owner, agent };
}

test("offline colleague: call buttons disabled with 'Offline' tooltip, no call starts; no self-call", async ({ browser }) => {
  // Any colleague that is really offline right now (the agent may be online in someone's own browser).
  const owner0 = await login("owner");
  const api = await apiAs(owner0.token);
  const presence = (await api.get("/presence/users")).body as { userId: string; name: string; isOnline: boolean }[];
  await api.dispose();
  const offline = presence.find((u) => !u.isOnline && u.userId !== owner0.user.id);
  test.skip(!offline, "every colleague is online right now");
  const { page: owner } = await openAs(browser, "owner", "/settings/team");
  const buttons = owner.getByTestId(`call-buttons-${offline!.userId}`);
  await expect(buttons).toBeVisible({ timeout: 60000 });
  await expect(buttons).toHaveAttribute("data-online", "false");
  await expect(owner.getByTestId(`call-voice-${offline!.userId}`)).toBeDisabled();
  await expect(owner.getByTestId(`call-video-${offline!.userId}`)).toBeDisabled();
  await buttons.getByTestId("call-offline-hint").first().hover();
  await expect(owner.locator('[data-slot="tooltip-content"]').getByText(/^Offline/)).toBeVisible({ timeout: 5000 });
  await owner.screenshot({ path: "e2e/report/shots/call-offline-disabled.png" });
  await expect(full(owner)).toHaveCount(0);
  // own row has no call buttons
  await expect(owner.getByTestId(`call-buttons-${owner0.user.id}`)).toHaveCount(0);
  await owner.close();
});

test("audio call: ringing -> accept -> timer -> mute -> minimize (mini window) -> navigate -> expand -> hang up", async ({ browser }) => {
  const { owner, agent } = await bothOnline(browser);
  await owner.getByTestId(`call-voice-${agentId}`).click();
  await expect(full(owner)).toBeVisible({ timeout: 10000 });
  await expect(owner.getByTestId("call-status")).toHaveText(/Ringing|Calling/, { timeout: 10000 });
  await expect(agent.getByTestId("call-accept")).toBeVisible({ timeout: 15000 });
  await owner.screenshot({ path: "e2e/report/shots/call-full-ringing.png" });
  await agent.screenshot({ path: "e2e/report/shots/call-incoming.png" });
  await agent.getByTestId("call-accept").click();
  await expect(owner.getByTestId("call-status")).toHaveText(timer, { timeout: 30000 });
  await expect(agent.getByTestId("call-status")).toHaveText(timer, { timeout: 30000 });
  await expect(owner.getByTestId("call-notice")).toContainText("Connected microphone and speaker");
  await owner.screenshot({ path: "e2e/report/shots/call-full-active.png" });

  // mute
  await owner.getByTestId("call-mute").click();
  await expect(owner.getByTestId("call-mute")).toHaveAttribute("aria-pressed", "true");
  await owner.getByTestId("call-mute").click();

  // settings panel lists devices
  await owner.getByTestId("call-settings").click();
  await expect(owner.getByTestId("call-settings-panel")).toBeVisible();
  await owner.screenshot({ path: "e2e/report/shots/call-settings.png" });
  await owner.getByTestId("call-settings").click();

  // minimize -> floating mini window that survives client-side navigation
  await owner.getByTestId("call-minimize").click();
  await expect(mini(owner)).toBeVisible();
  await owner.screenshot({ path: "e2e/report/shots/call-mini.png" });
  await owner.getByRole("link", { name: "Dashboard" }).first().click();
  await owner.waitForURL(/\/dashboard/);
  await expect(mini(owner)).toBeVisible();
  await expect(owner.getByTestId("call-status")).toHaveText(timer);
  // drag it
  const box = (await mini(owner).boundingBox())!;
  await owner.mouse.move(box.x + box.width / 2, box.y + 20);
  await owner.mouse.down();
  await owner.mouse.move(box.x + box.width / 2 - 300, box.y - 150, { steps: 8 });
  await owner.mouse.up();
  const moved = (await mini(owner).boundingBox())!;
  expect(Math.abs(moved.x - box.x)).toBeGreaterThan(100);
  await expect(mini(owner)).toBeVisible(); // a drag must not expand it
  // expand through the icon
  await owner.getByTestId("call-expand").click();
  await expect(full(owner)).toBeVisible();

  await owner.getByTestId("call-end").click();
  await expect(full(owner)).toHaveCount(0, { timeout: 10000 });
  await expect(agent.getByTestId("call-overlay")).toHaveCount(0, { timeout: 15000 });
  await owner.close();
  await agent.close();
});

test("video call: camera on/off, picture-in-picture, remote video fills the screen, screen share", async ({ browser }) => {
  const { owner, agent } = await bothOnline(browser);
  await owner.getByTestId(`call-video-${agentId}`).click();
  await agent.getByTestId("call-accept").click({ timeout: 20000 });
  await expect(owner.getByTestId("call-status")).toHaveText(timer, { timeout: 30000 });
  await expect(agent.getByTestId("call-status")).toHaveText(timer, { timeout: 30000 });

  // my camera is on: PiP bottom-right with a collapse arrow
  await expect(owner.getByTestId("call-pip")).toBeVisible();
  await owner.screenshot({ path: "e2e/report/shots/call-video-pip.png" });
  await owner.getByTestId("call-pip-toggle").click();
  await expect(owner.getByTestId("call-pip")).toHaveAttribute("data-open", "false");
  await owner.getByTestId("call-pip-toggle").click();
  await expect(owner.getByTestId("call-pip")).toHaveAttribute("data-open", "true");

  // the other side's video fills the screen
  await expect
    .poll(() => agent.locator('[data-testid="call-overlay"] video').first().evaluate((v: HTMLVideoElement) => v.videoWidth > 0 && getComputedStyle(v).display !== "none"), { timeout: 20000 })
    .toBe(true);
  await agent.screenshot({ path: "e2e/report/shots/call-video-remote.png" });

  // camera off -> PiP goes, remote video leaves the agent's screen
  await owner.getByTestId("call-camera").click();
  await expect(owner.getByTestId("call-pip")).toHaveCount(0);
  await expect
    .poll(() => agent.locator('[data-testid="call-overlay"] video').first().evaluate((v: HTMLVideoElement) => getComputedStyle(v).display === "none"), { timeout: 15000 })
    .toBe(true);
  // camera on again
  await owner.getByTestId("call-camera").click();
  await expect(owner.getByTestId("call-pip")).toBeVisible();

  // screen share (auto-selected in the test browser)
  await owner.getByTestId("call-share").click();
  await expect(owner.getByTestId("call-share")).toHaveAttribute("aria-pressed", "true", { timeout: 10000 });
  await owner.getByTestId("call-share").click();
  await expect(owner.getByTestId("call-share")).toHaveAttribute("aria-pressed", "false");

  await owner.getByTestId("call-end").click();
  await expect(agent.getByTestId("call-overlay")).toHaveCount(0, { timeout: 15000 });
  await owner.close();
  await agent.close();
});

test("agent goes offline -> owner's buttons become disabled again (PresenceChanged)", async ({ browser }) => {
  const { owner, agent } = await bothOnline(browser);
  await agent.close();
  // If the agent stays online, another agent session exists (e.g. someone's own browser): nothing to assert.
  const still = await owner
    .getByTestId(`call-buttons-${agentId}`)
    .getAttribute("data-online", { timeout: 1000 })
    .catch(() => null);
  await owner.waitForTimeout(15000);
  test.skip((await owner.getByTestId(`call-buttons-${agentId}`).getAttribute("data-online")) === "true", "agent has another open session");
  void still;
  await expect(owner.getByTestId(`call-buttons-${agentId}`)).toHaveAttribute("data-online", "false", { timeout: 40000 });
  await expect(owner.getByTestId(`call-voice-${agentId}`)).toBeDisabled();
  await owner.close();
});
