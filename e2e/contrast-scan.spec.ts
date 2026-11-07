import { test, expect, type Page } from "@playwright/test";
import { apiAs, closeSessions, login, openAs, BASE, LOCALE } from "./helpers";

/**
 * Read-only: scans the visible text of the Communications screens in light AND dark for WCAG AA
 * (4.5:1, 3:1 for large text) using computed colours and the nearest opaque background.
 */
test.afterAll(async () => {
  await closeSessions();
});

async function scan(page: Page, root = "body") {
  return page.evaluate((rootSel) => {
    // any CSS colour (rgb, color-mix, oklab ...) -> rgba via a 1x1 canvas
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const cx = cv.getContext("2d", { willReadFrequently: true })!;
    const parse = (c: string) => {
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = "#000";
      cx.fillStyle = c;
      cx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    };
    const lum = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const blend = (fg: { r: number; g: number; b: number; a: number }, bg: { r: number; g: number; b: number }) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
    });
    const bgOf = (el: Element) => {
      const stack: { r: number; g: number; b: number; a: number }[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c && c.a > 0) {
          stack.push(c);
          if (c.a >= 1) break;
        }
      }
      let base = { r: 255, g: 255, b: 255 };
      for (const c of stack.reverse()) base = blend(c, base);
      return base;
    };
    const out: { text: string; ratio: number; sel: string }[] = [];
    const rootEl = document.querySelector(rootSel)!;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim()) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.visibility === "hidden" || cs.display === "none" || r.width === 0 || r.height === 0) continue;
      if (Number(cs.opacity) < 1 && Number(cs.opacity) === 0) continue;
      if ((el as HTMLButtonElement).disabled || el.closest("[disabled]")) continue;
      const fgc = parse(cs.color);
      if (!fgc) continue;
      const bg = bgOf(el);
      const fg = blend(fgc, bg);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const px = parseFloat(cs.fontSize);
      const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) out.push({ text: n.textContent!.trim().slice(0, 40), ratio: Math.round(ratio * 100) / 100, sel: el.tagName.toLowerCase() + "." + (el.className?.toString() ?? "").slice(0, 50) });
    }
    return out;
  }, root);
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: chat screens pass AA contrast`, async ({ browser }) => {
    const { token } = await login("owner");
    const api = await apiAs(token);
    const { context, page } = await openAs(browser, "owner", "/dashboard");
    await context.addInitScript((t) => {
      try {
        localStorage.setItem("theme", t);
      } catch {
        /* ignore */
      }
    }, theme);
    const failures: string[] = [];
    for (const ch of ["Instagram", "Telegram"]) {
      const list = await api.get(`/conversations?channel=${ch}&limit=5`);
      const id = list.body.items[ch === "Instagram" ? 0 : 1].id;
      await page.goto(`${BASE}/${LOCALE}/communications?channel=${ch}&c=${id}`);
      await page.waitForSelector('[data-testid="message"]', { timeout: 60000 });
      await page.waitForTimeout(1500);
      for (const f of await scan(page, '[data-testid="chat-panel"]')) failures.push(`${ch} chat: ${JSON.stringify(f)}`);
      for (const f of await scan(page, '[data-testid="conversation-list"]')) failures.push(`${ch} list: ${JSON.stringify(f)}`);
      // hover actions + context menu + emoji picker + attach menu
      await page.locator('[data-testid="message"]').last().hover();
      for (const f of await scan(page, '[data-testid="chat-panel"]')) failures.push(`${ch} hover: ${JSON.stringify(f)}`);
      await page.locator('[data-testid="composer"] button[aria-label="Emoji and stickers"]').click();
      await page.waitForTimeout(1200);
      for (const f of await scan(page, '[data-testid="chat-picker"]')) failures.push(`${ch} picker: ${JSON.stringify(f)}`);
      await page.keyboard.press("Escape");
      for (const f of await scan(page, "aside")) failures.push(`${ch} details: ${JSON.stringify(f)}`);
      await page.locator('[data-testid="message"]').last().click({ button: "right" });
      await page.waitForSelector('[data-testid="message-context-menu"]');
      for (const f of await scan(page, '[data-testid="message-context-menu"]')) failures.push(`${ch} menu: ${JSON.stringify(f)}`);
      await page.keyboard.press("Escape");
      await page.screenshot({ path: `e2e/report/shots/contrast-${ch}-${theme}.png` });
    }
    await api.dispose();
    console.log(`${theme}: ${failures.length} contrast failures`);
    failures.slice(0, 25).forEach((f) => console.log("  " + f));
    expect(failures).toEqual([]);
    await page.close();
  });
}
