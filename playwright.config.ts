import { defineConfig } from "@playwright/test";

// Headed Chromium by default (set E2E_HEADLESS=1 for CI-style runs). The dev server runs on a
// self-signed certificate, hence ignoreHTTPSErrors. Auth: globalSetup logs the dev-only e2e users
// from e2e/.env.e2e in programmatically and writes e2e/.auth/owner.json + agent.json (gitignored).
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts/,
  globalSetup: "./e2e/global-setup.ts",
  timeout: 30 * 60 * 1000,
  workers: 1,
  reporter: [["list"]],
  outputDir: "e2e/report/pw-artifacts",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://localhost:5173",
    ignoreHTTPSErrors: true,
    headless: process.env.E2E_HEADLESS === "1",
  },
});
