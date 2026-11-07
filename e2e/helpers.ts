import { loginRole, readTokenFile } from "./auth";
import { request, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

export const API = process.env.E2E_API_URL ?? "https://localhost:7129";
export const BASE = process.env.E2E_BASE_URL ?? "https://localhost:5173";
export const LOCALE = process.env.E2E_LOCALE ?? "en";

export function env(): Record<string, string> {
  const out: Record<string, string> = {};
  if (existsSync("e2e/.env.e2e")) {
    for (const l of readFileSync("e2e/.env.e2e", "utf8").split(/\r?\n/)) {
      const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return { ...out, ...(process.env as Record<string, string>) };
}

export type Role = "owner" | "agent";

/** Live tests that send / edit / delete messages only run with `npm run e2e:live` (E2E_LIVE=1). */
export const LIVE = process.env.E2E_LIVE === "1";

/**
 * The ONLY conversations live tests may write to: E2E_TELEGRAM_CONVERSATION_ID /
 * E2E_INSTAGRAM_CONVERSATION_ID in e2e/.env.e2e. Missing -> null -> the test skips.
 * Never fall back to "the first conversation of the list": those are real customer chats.
 */
export function allowListed(channel: "Telegram" | "Instagram"): string | null {
  const v = env()[`E2E_${channel.toUpperCase()}_CONVERSATION_ID`];
  return v && v.trim() ? v.trim() : null;
}

/** Access token + user for direct API calls (reuses the token saved by globalSetup while valid). */
export async function login(role: Role) {
  const f = readTokenFile(role) ?? (await loginRole(role, false));
  return { token: f.token, user: f.user };
}

const contexts = new Map<Role, BrowserContext>();

/**
 * One long-lived browser context per role (state from globalSetup, e2e/.auth/<role>.json): the
 * refresh cookie rotates, so a saved state must not seed several live contexts.
 */
export async function sessionFor(browser: Browser, role: Role): Promise<BrowserContext> {
  const existing = contexts.get(role);
  if (existing) return existing;
  const context = await browser.newContext({
    storageState: `e2e/.auth/${role}.json`,
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    permissions: ["microphone", "camera", "clipboard-read", "clipboard-write"],
  });
  contexts.set(role, context);
  return context;
}

export async function closeSessions() {
  for (const c of contexts.values()) await c.close().catch(() => undefined);
  contexts.clear();
}

export async function openAs(browser: Browser, role: Role, path = "/communications") {
  const context = await sessionFor(browser, role);
  const { token, user } = await login(role);
  const page: Page = await context.newPage();
  await page.goto(`${BASE}/${LOCALE}${path}`);
  return { context, page, token, user };
}

/** Authenticated API call as `role` (uses the access token from a programmatic login). */
export async function apiAs(token: string) {
  const ctx = await request.newContext({ ignoreHTTPSErrors: true, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
  return {
    get: async (u: string) => {
      const r = await ctx.get(API + u);
      return { status: r.status(), body: await r.json().catch(() => null) };
    },
    post: async (u: string, data?: unknown) => {
      const r = await ctx.post(API + u, { data });
      return { status: r.status(), body: await r.json().catch(() => null) };
    },
    patch: async (u: string, data?: unknown) => {
      const r = await ctx.patch(API + u, { data });
      return { status: r.status(), body: await r.json().catch(() => null) };
    },
    del: async (u: string) => {
      const r = await ctx.delete(API + u);
      return { status: r.status(), body: await r.json().catch(() => null) };
    },
    dispose: () => ctx.dispose(),
  };
}
