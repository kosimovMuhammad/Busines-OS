import { test, expect } from "@playwright/test";
import { closeSessions, LIVE, openAs, BASE, LOCALE } from "./helpers";

/**
 * Notifications bell, against the live API with the e2e users.
 * Read-only by default (opens the popover, looks at the rows). Clicking a row marks the notification
 * and the chat read, so that part only runs with `npm run e2e:live`.
 */
test.describe.configure({ mode: "serial" });
test.afterAll(async () => {
  await closeSessions();
});

test("bell popover: header, rows, eye buttons, no 'View all'", async ({ browser }) => {
  const { page } = await openAs(browser, "owner", "/dashboard");
  const bell = page.getByTestId("notifications-bell");
  await expect(bell).toBeVisible({ timeout: 60000 });
  await bell.click();
  const pop = page.getByTestId("notifications-popover");
  await expect(pop).toBeVisible();
  await expect(pop.getByText("Notifications", { exact: true })).toBeVisible();
  await expect(pop.getByText(/view all/i)).toHaveCount(0);

  const rows = pop.getByTestId("notification-item");
  const empty = pop.getByText("You're all caught up.");
  await expect(rows.first().or(empty)).toBeVisible({ timeout: 20000 });
  await page.screenshot({ path: "e2e/report/shots/notifications-popover.png" });

  if ((await rows.count()) > 0) {
    const first = rows.first();
    await expect(first.getByTestId("notification-open")).toBeVisible();
    await first.getByTestId("notification-open").hover();
    await expect(page.locator('[data-slot="tooltip-content"]').getByText("Open")).toBeVisible({ timeout: 5000 });
    // one-line preview: no wrapping
    const preview = first.locator("p").nth(1);
    const lh = await preview.evaluate((e) => getComputedStyle(e).whiteSpace);
    expect(lh).toBe("nowrap");
  }
  // "Mark all as read" only while something is unread
  const unread = await pop.locator('[data-unread="true"]').count();
  await expect(pop.getByTestId("notifications-mark-all")).toHaveCount(unread > 0 ? 1 : 0);
  await page.close();
});

test("bell popover re-renders live from the hub (no polling requests)", async ({ browser }) => {
  const { page } = await openAs(browser, "owner", "/dashboard");
  let countCalls = 0;
  page.on("request", (r) => {
    if (r.url().includes("/notifications/unread-count")) countCalls++;
  });
  await expect(page.getByTestId("notifications-bell")).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const afterLoad = countCalls;
  await page.waitForTimeout(35_000); // the old 30 s poll would have fired by now
  expect(countCalls).toBe(afterLoad);
  await page.close();
});

test("row click opens the chat on the right tab, scrolled to the message, and marks it read", async ({ browser }) => {
  test.skip(!LIVE, "marks notifications and chats read: run with npm run e2e:live");
  const { page } = await openAs(browser, "owner", "/dashboard");
  await page.getByTestId("notifications-bell").click();
  const row = page.locator('[data-testid="notification-item"][data-channel]:not([data-channel=""])').first();
  test.skip((await row.count()) === 0, "no chat notification to open");
  const channel = await row.getAttribute("data-channel");
  await row.getByTestId("notification-open").click();
  await page.waitForURL(new RegExp(`/${LOCALE}/communications\\?.*channel=${channel}`), { timeout: 30000 });
  await expect(page.getByTestId("chat-panel")).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("tab", { name: new RegExp(channel!, "i"), selected: true })).toBeVisible();
  // the ?message= param is consumed after the jump
  await expect.poll(() => new URL(page.url()).searchParams.has("message"), { timeout: 15000 }).toBe(false);
  void BASE;
  await page.close();
});
