import { routing } from "@/i18n/routing";

// `next` comes from the URL, so it is attacker-controlled. Only same-origin,
// locale-less app paths are allowed (the next-intl router re-adds the locale);
// anything else - absolute URLs, protocol-relative `//host`, backslash tricks,
// control characters, the auth pages themselves - falls back to `fallback`.
export function safeNextPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw) return fallback;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  for (const ch of value) {
    const c = ch.charCodeAt(0);
    if (ch === "\\" || c < 0x20 || c === 0x7f) return fallback;
  }

  // Strip a leading locale segment so the router doesn't produce /ru/ru/....
  for (const locale of routing.locales) {
    if (value === `/${locale}` || value.startsWith(`/${locale}/`) || value.startsWith(`/${locale}?`)) {
      value = value.slice(locale.length + 1) || "/";
      break;
    }
  }
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;

  const path = value.split(/[?#]/)[0];
  if (/^\/(login|register|accept-invite|forgot-password)(\/|$)/.test(path) || path === "/") return fallback;
  return value;
}
