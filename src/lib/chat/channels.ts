import type { ChatChannel, ConversationDto } from "./types";

// Bubble / accent values are CSS tokens (src/app/globals.css, "Chat colours"): they switch with the
// light / dark theme and with the nearest [data-channel] ancestor.
export type ChannelTheme = {
  /** Brand colour (icons, accents, send button). */
  color: string;
  /** Tab underline: solid colour or gradient. */
  underline: string;
  /** Outbound bubble background. */
  outBg: string;
  /** Inbound bubble background. */
  inBg: string;
  /** Text colour on outbound bubbles. */
  outText: string;
  /** Subtle accent used for links / quote bars on this channel. */
  accent: string;
  /** Send button background. */
  sendBg: string;
};

const INSTAGRAM_GRADIENT = "linear-gradient(90deg,#f58529 0%,#dd2a7b 55%,#8134af 100%)";

export const CHANNEL_THEME: Record<ChatChannel, ChannelTheme> = {
  Instagram: {
    color: "#e1306c",
    underline: INSTAGRAM_GRADIENT,
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  Whatsapp: {
    color: "#25d366",
    underline: "#25d366",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  Telegram: {
    color: "#2aabee",
    underline: "#2aabee",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  Email: {
    color: "#818cf8",
    underline: "#6366f1",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  Sms: {
    color: "#2dd4bf",
    underline: "#14b8a6",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  ManualNote: {
    color: "#a1a1b5",
    underline: "#a1a1b5",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
  PhoneCall: {
    color: "#a1a1b5",
    underline: "#a1a1b5",
    outBg: "var(--chat-out-bg)",
    inBg: "var(--chat-in-bg)",
    outText: "var(--chat-out-fg)",
    accent: "var(--chat-accent)",
    sendBg: "var(--chat-send)",
  },
};

/** Tabs shown in the page header, in the order of the design. SMS only when it has data. */
export const TAB_CHANNELS: ChatChannel[] = ["Instagram", "Whatsapp", "Telegram", "Email"];

export const CHANNEL_LABEL_KEY: Record<ChatChannel, string> = {
  Instagram: "instagram",
  Whatsapp: "whatsapp",
  Telegram: "telegram",
  Email: "email",
  Sms: "sms",
  ManualNote: "note",
  PhoneCall: "call",
};

const PLACEHOLDER_NAME = /^(instagram|telegram|whatsapp|sms|email)\s*[#:]?\s*[\w.-]*\d{4,}[\w.-]*$/i;

/**
 * Never show raw provider placeholders ("Instagram 15466…"): prefer a real name,
 * then @username, then the translated fallback.
 */
export function resolveDisplayName(
  c: Pick<ConversationDto, "displayName" | "username">,
  fallback: string
): string {
  const name = c.displayName?.trim();
  if (name && !PLACEHOLDER_NAME.test(name)) return name;
  if (c.username) return `@${c.username.replace(/^@/, "")}`;
  if (name && /^\+?[\d\s()-]{6,}$/.test(name)) return name; // a bare phone number is fine
  return fallback;
}

export function initialsOf(name: string): string {
  const parts = name.replace(/^@/, "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  // Array.from keeps emoji / surrogate pairs whole (parts[0][0] would cut one in half and render a "?" box).
  const first = Array.from(parts[0])[0] ?? "";
  const second = parts.length > 1 ? (Array.from(parts[1])[0] ?? "") : "";
  return (first + second).toUpperCase();
}

// White initials on these: every pair is >= 4.5:1 (WCAG AA).
const AVATAR_COLORS = [
  "#b45309",
  "#be185d",
  "#1d4ed8",
  "#047857",
  "#6d28d9",
  "#b91c1c",
  "#0f766e",
  "#4338ca",
];

export function avatarColorFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
