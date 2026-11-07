// Programmatic login for the e2e users (dev-only accounts from e2e/.env.e2e).
// Logs in via POST /auth/login, saves a Playwright storage state per user:
//   e2e/.auth/owner.json, e2e/.auth/agent.json   (gitignored, values never printed)
// plus the access token in e2e/.auth/<role>.token.json for direct API calls in tests.
// Run: npm run e2e:auth   (also invoked automatically by the Playwright globalSetup).
import { request } from "@playwright/test";
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";

const API = process.env.E2E_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "https://localhost:7129";

function loadEnv(file = "e2e/.env.e2e"): Record<string, string> {
  const out: Record<string, string> = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

export type TokenFile = { token: string; user: { id: string; name: string }; exp: number };

function jwtExp(token: string): number {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).exp * 1000;
  } catch {
    return Date.now() + 10 * 60_000;
  }
}

/** The login endpoint is rate limited (HTTP 429): wait and retry instead of failing the run. */
async function postLogin(email: string, password: string, role: string) {
  const ctx = await request.newContext({ ignoreHTTPSErrors: true });
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await ctx.post(`${API}/auth/login`, { data: { email, password } });
    if (res.status() === 429) {
      const wait = Number(res.headers()["retry-after"]) || 20;
      console.log(`e2e auth: ${role} rate limited (429), waiting ${wait}s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok()) throw new Error(`${role} login failed: HTTP ${res.status()}`);
    const auth = (await res.json()) as { accessToken: string; user: { id: string; name: string } };
    return { ctx, auth };
  }
  throw new Error(`${role} login kept getting rate limited`);
}

export function readTokenFile(role: string): TokenFile | null {
  try {
    const f = JSON.parse(readFileSync(`e2e/.auth/${role}.token.json`, "utf8")) as TokenFile;
    return f.exp > Date.now() + 60_000 ? f : null;
  } catch {
    return null;
  }
}

export async function loginRole(role: "owner" | "agent", saveState = true): Promise<TokenFile> {
  const env: Record<string, string | undefined> = { ...loadEnv(), ...process.env };
  const email = env[`E2E_${role.toUpperCase()}_EMAIL`];
  const password = env[`E2E_${role.toUpperCase()}_PASSWORD`];
  if (!email || !password) throw new Error(`E2E_${role.toUpperCase()}_EMAIL/PASSWORD missing in e2e/.env.e2e`);
  mkdirSync("e2e/.auth", { recursive: true });
  const { ctx, auth } = await postLogin(email, password, role);
  if (saveState) await ctx.storageState({ path: `e2e/.auth/${role}.json` });
  const file: TokenFile = { token: auth.accessToken, user: auth.user, exp: jwtExp(auth.accessToken) };
  writeFileSync(`e2e/.auth/${role}.token.json`, JSON.stringify(file));
  await ctx.dispose();
  return file;
}

export async function loginAll() {
  const env: Record<string, string | undefined> = { ...loadEnv(), ...process.env };
  for (const [k, v] of Object.entries(env)) if (k.startsWith("E2E_") && process.env[k] === undefined) process.env[k] = v;
  for (const role of ["owner", "agent"] as const) {
    await loginRole(role);
    console.log(`e2e auth: ${role} logged in, state saved to e2e/.auth/${role}.json`);
  }
}
