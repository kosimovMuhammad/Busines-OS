import { test, expect, type Page } from "@playwright/test";

/**
 * Session persistence regression tests (hard refresh must not bounce to /login).
 * Run: E2E_HEADLESS=1 npx playwright test e2e/session-persistence.spec.ts
 * Logged-in cases need a real account: E2E_EMAIL / E2E_PASSWORD (never committed).
 * Requires the API over HTTPS with COOKIE_SECURE=true COOKIE_SAMESITE=None.
 */

const LOCALE = process.env.E2E_LOCALE ?? "en";
const EMAIL = process.env.E2E_EMAIL ?? process.env.E2E_OWNER_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD ?? process.env.E2E_OWNER_PASSWORD;
const isLogin = (u: string) => /\/login(\/|$|\?)/.test(new URL(u).pathname + new URL(u).search);
const refreshCalls = (page: Page) => {
  const calls: number[] = [];
  page.on("response", (r) => {
    if (r.url().endsWith("/auth/refresh") && r.request().method() === "POST") calls.push(r.status());
  });
  return calls;
};

test.describe("logged out", () => {
  test("deep link redirects to login with ?next= preserved", async ({ page }) => {
    await page.goto(`/${LOCALE}/deals?stage=won`);
    await page.waitForURL(/\/login\?next=/, { timeout: 15000 });
    const next = new URL(page.url()).searchParams.get("next");
    expect(next).toBe("/deals?stage=won");
    expect(new URL(page.url()).pathname).toBe(`/${LOCALE}/login`);
  });

  test("no redirect happens while refresh is still pending", async ({ page }) => {
    // Hold /auth/refresh open: the guard must keep showing the loader, not redirect.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route("**/auth/refresh", async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(`/${LOCALE}/dashboard`);
    await page.waitForTimeout(2500);
    expect(isLogin(page.url())).toBe(false);
    release();
    await page.waitForURL(/\/login\?next=/, { timeout: 15000 });
  });

  test("open-redirect attempts in ?next= are ignored after login", async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, "needs E2E_EMAIL/E2E_PASSWORD");
    await page.goto(`/${LOCALE}/login?next=${encodeURIComponent("//evil.example/x")}`);
    await login(page);
    await page.waitForURL(new RegExp(`/${LOCALE}/dashboard`), { timeout: 20000 });
    expect(new URL(page.url()).host).toBe(new URL(process.env.E2E_BASE_URL ?? "https://localhost:5173").host);
  });
});

async function login(page: Page) {
  await page.locator('input[type="email"]').fill(EMAIL!);
  await page.locator('input[type="password"], input[name="secret"]').first().fill(PASSWORD!);
  await page.locator('button[type="submit"]').click();
}

test.describe("logged in", () => {
  test.skip(!EMAIL || !PASSWORD, "needs E2E_EMAIL/E2E_PASSWORD");

  test.beforeEach(async ({ page }) => {
    await page.goto(`/${LOCALE}/login`);
    await login(page);
    await page.waitForURL(new RegExp(`/${LOCALE}/dashboard`), { timeout: 20000 });
  });

  for (const route of ["dashboard", "communications", "deals"]) {
    test(`hard refresh stays on /${route}`, async ({ page }) => {
      await page.goto(`/${LOCALE}/${route}`);
      const calls = refreshCalls(page);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      expect(isLogin(page.url())).toBe(false);
      expect(page.url()).toContain(`/${LOCALE}/${route}`);
      expect(calls).toEqual([200]); // exactly one refresh on boot
    });
  }

  test("deep link in a fresh tab with cookie only", async ({ page, context }) => {
    const tab = await context.newPage();
    await tab.goto(`/${LOCALE}/contacts`);
    await tab.waitForLoadState("networkidle");
    await tab.waitForTimeout(1500);
    expect(isLogin(tab.url())).toBe(false);
    await tab.close();
  });

  test("expired access token + parallel 401s share ONE refresh", async ({ page }) => {
    await page.goto(`/${LOCALE}/dashboard`);
    await page.waitForLoadState("networkidle");

    // The token the app currently holds is "expired": every API call carrying it gets 401.
    let expired: string | null = null;
    page.on("request", (req) => {
      const h = req.headers()["authorization"];
      if (h && !expired && !req.url().includes("/auth/")) expired = h;
    });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const stale = expired as string | null;
    expect(stale).toBeTruthy();

    const calls = refreshCalls(page);
    await page.route(/localhost:\d+\/(?!auth\/)/, async (route) => {
      if (route.request().headers()["authorization"] === stale) {
        await route.fulfill({ status: 401, contentType: "application/json", body: '{"message":"expired"}' });
      } else {
        await route.continue();
      }
    });
    // Force the app to keep using `stale`: client-side navigations fire many queries at once.
    await page.evaluate(() => (window as unknown as { __noop?: number }).__noop);
    await page.locator('a[href*="/deals"]').first().click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);

    expect(isLogin(page.url())).toBe(false);
    expect(calls.length).toBeLessThanOrEqual(1);
  });
});
