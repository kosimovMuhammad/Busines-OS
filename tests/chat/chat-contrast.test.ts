import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// WCAG 2.x contrast of the chat colour tokens in src/app/globals.css, light AND dark, per channel.
const css = readFileSync("src/app/globals.css", "utf8");

function block(selector: string): Record<string, string> {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const out: Record<string, string> = {};
  // a selector can appear in several rules (e.g. :root twice): merge them in order
  for (const m of css.matchAll(new RegExp("(?:^|\\n)" + esc + "\\s*\\{([^}]*)\\}", "g")))
    for (const [, k, v] of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[k] = v.trim();
  return out;
}

type RGB = [number, number, number];
function parse(c: string): RGB {
  const hex = c.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as RGB;
  throw new Error("unsupported colour " + c);
}
const lum = ([r, g, b]: RGB) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// translucent white over a background, e.g. rgba(255,255,255,.85)
const over = (fg: RGB, alpha: number, bg: RGB): RGB => fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha))) as RGB;

const themes = {
  light: { base: block(":root"), surface: "#ffffff", page: "#fafaf8", text: "#1a1a19", textSecondary: "#62615c", textTertiary: block(":root")["--text-tertiary"] },
  dark: { base: block(".dark"), surface: "#1c1c1b", page: "#161615", text: "#ecebe7", textSecondary: "#a3a19b", textTertiary: "#8d8b86" },
};
// tertiary text is a global token; the dark value comes from .dark
themes.dark.textTertiary = themes.dark.base["--text-tertiary"] ?? themes.dark.textTertiary;
themes.light.textTertiary = themes.light.base["--text-tertiary"] ?? themes.light.textTertiary;

for (const [name, th] of Object.entries(themes)) {
  for (const channel of ["Instagram", "Telegram", "Whatsapp", "Email", "Sms", "none"]) {
    test(`${name} / ${channel}: chat tokens meet WCAG AA (4.5:1)`, () => {
      const ov = channel === "none" ? {} : block(`${name === "dark" ? ".dark " : ""}[data-channel="${channel}"]`);
      const v = { ...th.base, ...ov };
      const need = (a: RGB, b: RGB, what: string) => {
        const r = ratio(a, b);
        assert.ok(r >= 4.5, `${what}: ${r.toFixed(2)}:1`);
      };
      const inBg = parse(v["--chat-in-bg"]);
      const outBg = parse(v["--chat-out-bg"]);
      const white: RGB = [255, 255, 255];
      need(parse(v["--chat-in-fg"]), inBg, "incoming text on incoming bubble");
      need(parse(v["--chat-muted"]), inBg, "muted text on incoming bubble");
      need(parse(v["--chat-out-fg"]), outBg, "outgoing text on outgoing bubble");
      need(parse(v["--chat-out-muted"]), outBg, "outgoing secondary text on outgoing bubble");
      need(white, parse(v["--chat-send"]), "send button label");
      need(parse(v["--chat-accent"]), parse(th.surface), "accent text on panel");
      need(parse(v["--chat-accent"]), parse(th.page), "accent text on chat background");
      need(parse(th.text), parse(th.page), "primary text on chat background");
      need(parse(th.textSecondary), parse(th.surface), "secondary text on panel");
      need(parse(th.textTertiary), parse(th.surface), "tertiary text on panel");
      need(parse(th.textTertiary), parse(th.page), "tertiary text on chat background");
    });
  }
}
