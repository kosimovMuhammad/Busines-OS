import { test } from "@playwright/test";
import { allowListed, closeSessions, openAs, BASE, LOCALE } from "./helpers";

// Captures the four channel tabs (+ tab bar at 2x) for the side-by-side check against docs/design/.
test.afterAll(async () => {
  await closeSessions();
});

test("design screenshots", async ({ browser }) => {
  const { page } = await openAs(browser, "owner");
  for (const ch of ["Instagram", "Whatsapp", "Telegram", "Email"]) {
    // Read-only: a chat is only opened when it is the allow-listed test chat.
    const id = ch === "Telegram" || ch === "Instagram" ? allowListed(ch) : null;
    await page.goto(`${BASE}/${LOCALE}/communications?channel=${ch}${id ? `&c=${id}` : ""}`);
    await page.waitForSelector('[role="tablist"]', { timeout: 60000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `e2e/report/shots/compare-${ch}.png` });
    const tabs = page.locator('[role="tablist"]').first();
    const box = await tabs.boundingBox();
    if (box) await page.screenshot({ path: `e2e/report/shots/compare-tabs-${ch}.png`, clip: { x: box.x, y: box.y - 2, width: 520, height: box.height + 4 } });
  }
  await page.close();
});
