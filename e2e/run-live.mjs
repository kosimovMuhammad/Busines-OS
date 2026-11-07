// Live write tests (send / edit / delete / link) - explicit opt-in only: `npm run e2e:live`.
// They only touch the allow-listed chats from e2e/.env.e2e (E2E_TELEGRAM_CONVERSATION_ID,
// E2E_INSTAGRAM_CONVERSATION_ID); without those variables the tests skip. Extra args go to playwright.
import { spawnSync } from "node:child_process";

const r = spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, E2E_LIVE: "1" },
});
process.exit(r.status ?? 1);
