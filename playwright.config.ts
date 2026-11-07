import { defineConfig } from "@playwright/test";

// Headed Chromium by default (set E2E_HEADLESS=1 for CI-style runs). The dev server runs on a
// self-signed certificate, hence ignoreHTTPSErrors. Auth: globalSetup logs the dev-only e2e users
// from e2e/.env.e2e in programmatically and writes e2e/.auth/owner.json + agent.json (gitignored).
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts/,
  globalSetup: "./e2e/global-setup.ts",
  timeout: Number(process.env.E2E_TEST_TIMEOUT_MS ?? 120_000),
  workers: 1,
  reporter: [["list"]],
  outputDir: "e2e/report/pw-artifacts",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://localhost:5173",
    ignoreHTTPSErrors: true,
    headless: process.env.E2E_HEADLESS === "1",
    // Fake microphone / camera so voice recording and calls work without hardware.
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--auto-select-desktop-capture-source=Entire screen",
      ],
    },
  },
});
