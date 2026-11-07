// Programmatic login for the e2e users (dev-only accounts from e2e/.env.e2e).
// Logs in via POST /auth/login, saves a Playwright storage state per user:
//   e2e/.auth/owner.json, e2e/.auth/agent.json   (gitignored, values never printed)
// Run: npm run e2e:auth   (also invoked automatically by the Playwright globalSetup).
import { request } from "@playwright/test";
import { mkdirSync, readFileSync, existsSync } from "node:fs";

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

export async function loginAll() {
  const env: Record<string, string | undefined> = { ...loadEnv(), ...process.env };
  for (const [k, v] of Object.entries(env)) if (k.startsWith("E2E_") && process.env[k] === undefined) process.env[k] = v;
  mkdirSync("e2e/.auth", { recursive: true });
  for (const role of ["owner", "agent"]) {
    const email = env[`E2E_${role.toUpperCase()}_EMAIL`];
    const password = env[`E2E_${role.toUpperCase()}_PASSWORD`];
    if (!email || !password) throw new Error(`E2E_${role.toUpperCase()}_EMAIL/PASSWORD missing in e2e/.env.e2e`);
    const ctx = await request.newContext({ ignoreHTTPSErrors: true });
    const res = await ctx.post(`${API}/auth/login`, { data: { email, password } });
    if (!res.ok()) throw new Error(`${role} login failed: HTTP ${res.status()}`);
    await ctx.storageState({ path: `e2e/.auth/${role}.json` });
    const n = (await ctx.storageState()).cookies.length;
    console.log(`e2e auth: ${role} logged in, ${n} cookie(s) saved to e2e/.auth/${role}.json`);
    await ctx.dispose();
  }
}

