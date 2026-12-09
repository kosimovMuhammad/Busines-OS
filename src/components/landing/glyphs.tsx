import type { CSSProperties } from "react";

/* Logo, emblem and channel glyphs of the landing page, drawn inline (from the
   handoff's assets/*.svg) so nothing loads from a third-party icon CDN. */

type P = { size?: number; className?: string; style?: CSSProperties };
const B = "M10.75 8.75v14.5h6.5a4 4 0 0 0 0-8h-6.5m0 0h5.5a3.25 3.25 0 0 0 0-6.5h-5.5";

/** Square logo mark, one per theme (shown by the .dk / .lt classes). */
export function LogoMark({ size = 28 }: P) {
  return (
    <>
      <svg className="dk" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8.5" fill="#F2F2F5" />
        <path d={B} fill="none" stroke="#0A0A0D" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="24.6" cy="7.4" r="2.4" fill="#5E5CE6" />
      </svg>
      <svg className="lt" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8.5" fill="#141418" />
        <path d={B} fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="24.6" cy="7.4" r="2.4" fill="#5E5CE6" />
      </svg>
    </>
  );
}

/** The bare "B" emblem drawn on the 3D core. */
export function Emblem({ size = 50, className = "" }: P) {
  return (
    <>
      <svg className={`dk em-dk ${className}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path d={B} fill="none" stroke="#F4F3FF" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="24.6" cy="7.4" r="2.2" fill="#8F8DFF" />
      </svg>
      <svg className={`lt em-lt ${className}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path d={B} fill="none" stroke="#3B33C4" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="24.6" cy="7.4" r="2.2" fill="#8F8DFF" />
      </svg>
    </>
  );
}

export function GmailGlyph({ size = 28, style }: P) {
  return (
    <svg width={size} height={(size * 66) / 88} viewBox="52 42 88 66" aria-hidden="true" style={style}>
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </svg>
  );
}

export function SmsGlyph({ size = 28 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" fill="#fff" />
      <circle cx="8" cy="11" r="1.4" fill="#22B8A7" />
      <circle cx="12" cy="11" r="1.4" fill="#22B8A7" />
      <circle cx="16" cy="11" r="1.4" fill="#22B8A7" />
    </svg>
  );
}

export function WhatsAppGlyph({ size = 28, style }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={style}>
      <path d="M12.04 2a9.9 9.9 0 0 0-8.47 15.03L2 22l5.1-1.34A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.24 15l-.3-.18-3.02.8.8-2.94-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3 3.9c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.48 2.5 1.07 3.01.86 3.55.8.55-.05 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35s-1.76-.87-2.03-.97c-.28-.1-.48-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.18-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52s-.67-1.62-.92-2.22c-.24-.58-.49-.5-.67-.5Z" />
    </svg>
  );
}

/** Telegram's paper plane on its own (for the white-on-blue badge). */
export function TelegramGlyph({ size = 26, style }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={style}>
      <path d="M21.5 3.5 2.8 10.7c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.5ZM9.5 14.3l8.6-5.4c.4-.3.8-.1.5.2l-7.1 6.4-.3 3.2-1.7-4.4Z" />
    </svg>
  );
}

export function InstagramGlyph({ size = 26, style }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={style}>
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CalendarGlyph({ size = 34 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="3.5" width="19" height="18" rx="3" fill="#fff" stroke="#4285F4" strokeWidth="1.5" />
      <path d="M2.5 6.5a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v2h-19z" fill="#4285F4" />
      <text x="12" y="18.6" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#4285F4" fontFamily="system-ui, sans-serif">31</text>
    </svg>
  );
}

/** The five orbiting channels of the hero and final CTA (colour, glyph). */
export const ORBIT_CHANNELS = [
  { name: "WhatsApp", bg: "#25D366", glyph: (s: number) => <WhatsAppGlyph size={s} /> },
  { name: "Telegram", bg: "#2AABEE", glyph: (s: number) => <TelegramGlyph size={s - 2} style={{ marginLeft: -2 }} /> },
  {
    name: "Instagram",
    bg: "radial-gradient(circle at 30% 107%,#fdf497 0%,#fd5949 45%,#d6249f 60%,#285AEB 90%)",
    glyph: (s: number) => <InstagramGlyph size={s - 2} />,
  },
  { name: "Gmail", bg: "#FFFFFF", glyph: (s: number) => <GmailGlyph size={s} /> },
  { name: "SMS", bg: "#22B8A7", glyph: (s: number) => <SmsGlyph size={s} /> },
] as const;
