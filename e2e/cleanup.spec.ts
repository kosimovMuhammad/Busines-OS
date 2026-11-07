import { test } from "@playwright/test";
import { allowListed, apiAs, LIVE, login } from "./helpers";

// Removes leftovers of aborted live runs: every message that starts with "[e2e" or carries an
// "e2e-*" attachment (own messages only; Telegram for everyone, the rest for me).
// Run: E2E_HEADLESS=1 npx playwright test e2e/cleanup.spec.ts
test("cleanup leftover e2e messages", async () => {
  const { token } = await login("owner");
  const api = await apiAs(token);
  test.skip(!LIVE, "run with npm run e2e:live");
  for (const [channel, scope] of [["Telegram", "everyone"], ["Instagram", "local"]] as const) {
    const allowed = allowListed(channel);
    if (!allowed) continue; // allow-listed chats only
    {
      const c = { id: allowed };
      const r = await api.get(`/conversations/${c.id}/messages?limit=50`);
      for (const m of r.body.items as { id: string; content: string; direction: string; isDeleted: boolean; attachments: { fileName: string | null }[] }[]) {
        const mine = m.direction === "Outbound" && (m.content.startsWith("[e2e") || m.attachments.some((a) => /^e2e-/.test(a.fileName ?? "")));
        if (mine && !m.isDeleted) {
          const d = await api.del(`/messages/${m.id}?scope=${scope}`);
          console.log("deleted", channel, m.content.slice(0, 30), d.status);
        }
      }
    }
  }
  await api.dispose();
});
