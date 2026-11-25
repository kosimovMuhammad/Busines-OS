import { test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { apiAs, closeSessions, openAs, BASE } from "./helpers";

// Temporary: full-page screenshots of every page (read-only navigation) for the redesign.
const OUT = process.env.SHOTS_DIR ?? "C:/Users/msi/Desktop/Business OS Screenshots";
const L = "tj";

const STATIC = [
  "dashboard", "communications", "contacts", "companies", "deals", "tasks", "calendar", "booking",
  "invoices", "contracts", "inventory", "files", "email", "instagram", "telegram", "whatsapp",
  "campaigns", "web-forms", "client-analytics", "insights", "reports", "ai", "attendance",
  "automation", "automation/new", "automation/webhooks", "search", "profile",
  "settings", "settings/account-security", "settings/ai-usage", "settings/audit-log", "settings/branches",
  "settings/departments", "settings/integrations", "settings/notifications", "settings/organization",
  "settings/pipelines", "settings/plan", "settings/platform", "settings/preferences", "settings/profile",
  "settings/roles", "settings/security", "settings/team", "welcome", "403",
];

const GUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

let n = Number(process.env.SHOTS_START ?? 0);
async function shot(page: Page, name: string) {
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  n++;
  const file = `${OUT}/${String(n).padStart(2, "0")}-${name.replace(/[\/\[\]]/g, "_")}.png`;
  await page.screenshot({ path: file, fullPage: true });
  console.log("shot", file);
}

async function firstId(page: Page, path: string): Promise<string | null> {
  await page.goto(`${BASE}/${L}/${path}`);
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const html = await page.content();
  const m = html.match(new RegExp(`/${L}/${path}/(${GUID})`, "i"));
  return m ? m[1] : null;
}

test.setTimeout(30 * 60_000);

test.afterAll(async () => {
  await closeSessions();
});

test("page screenshots", async ({ browser }) => {
  mkdirSync(OUT, { recursive: true });

  // Public pages first, without a session.
  if (!process.env.DETAILS_ONLY) {
  const anon = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } });
  const p0 = await anon.newPage();
  for (const path of ["", "login", "register"]) {
    await p0.goto(`${BASE}/${L}/${path}`);
    await shot(p0, path || "marketing");
  }
  await anon.close();

  }
  const { page, token } = await openAs(browser, "owner", "/dashboard");
  const api = await apiAs(token);
  if (!process.env.DETAILS_ONLY) for (const path of STATIC) {
    try {
      await page.goto(`${BASE}/${L}/${path}`);
      await shot(page, path);
    } catch (e) {
      console.log("skip", path, (e as Error).message.split("\n")[0]);
    }
  }

  // Detail pages: first record of each list.
  const details: [string, string[]][] = [
    ["contacts", [""]], ["deals", ["", "/quote"]], ["contracts", [""]],
    ["invoices", ["", "/print"]], ["automation", [""]],
  ];
  const endpoint: Record<string, string> = { automation: "/workflows" };
  for (const [list, suffixes] of details) {
    const res = await api.get(endpoint[list] ?? "/" + list);
    const id = JSON.stringify(res.body ?? "").match(new RegExp(GUID, "i"))?.[0] ?? null;
    if (!id) {
      console.log("no record for", list);
      continue;
    }
    for (const s of suffixes) {
      await page.goto(`${BASE}/${L}/${list}/${id}${s}`);
      await shot(page, `${list}-detail${s}`);
    }
  }
  await page.close();
});
