import type { SVGProps } from "react";
import { MessageSquareText, Phone } from "lucide-react";
import type { ChatChannel } from "@/lib/chat/types";

// lucide v1 ships no brand glyphs, so the four brand icons are drawn here.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

// Design reference: Instagram is an outlined glyph with the brand gradient (amber -> magenta).
export function InstagramIcon({ size = 16, mono, ...props }: IconProps & { mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={mono ? "currentColor" : "url(#ig-icon-gradient)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <defs>
        <linearGradient id="ig-icon-gradient" x1="3" y1="21" x2="21" y2="3" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fdb52a" />
          <stop offset="0.55" stopColor="#f56040" />
          <stop offset="1" stopColor="#e1306c" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill={mono ? "currentColor" : "#e1306c"} stroke="none" />
    </svg>
  );
}

export function WhatsAppIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M12.04 2a9.9 9.9 0 0 0-8.47 15.03L2 22l5.1-1.34A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.24 15l-.3-.18-3.02.8.8-2.94-.2-.31A8.1 8.1 0 0 1 12.04 3.8Zm-3 3.9c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.48 2.5 1.07 3.01.86 3.55.8.55-.05 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35s-1.76-.87-2.03-.97c-.28-.1-.48-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.18-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52s-.67-1.62-.92-2.22c-.24-.58-.49-.5-.67-.5Z" />
    </svg>
  );
}

// Filled blue disc with the white paper plane, as in the design.
export function TelegramIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <circle cx="12" cy="12" r="11" />
      <path
        fill="#fff"
        d="M5.4 11.9c3.2-1.4 5.3-2.3 6.4-2.8 3.1-1.3 3.7-1.5 4.1-1.5.1 0 .3 0 .4.1.1.1.2.2.2.4v.5c-.2 2.4-1.2 8-1.7 10.6-.2 1.1-.6 1.5-1 1.5-.9.1-1.6-.6-2.5-1.2-1.4-.9-2.1-1.5-3.4-2.4-1.5-1-.5-1.5.3-2.4.2-.2 4-3.7 4-3.9 0-.1 0-.1-.1-.2h-.2c-.1 0-2.2 1.4-6.1 4-.6.4-1.1.6-1.6.6-.5 0-1.5-.3-2.2-.5-.9-.3-1.6-.4-1.5-.9 0-.3.4-.5 1.1-.8Z"
      />
    </svg>
  );
}

// Filled envelope (design) instead of lucide's outline.
export function EmailIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <rect x="2" y="4.5" width="20" height="15" rx="3" />
      <path d="m3.5 7.5 8.5 6 8.5-6" fill="none" stroke="var(--surface, #0b0b14)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChannelIcon({
  channel,
  size = 16,
  className,
  mono,
}: {
  channel: ChatChannel;
  size?: number;
  className?: string;
  /** one ink colour (currentColor) instead of the brand colours */
  mono?: boolean;
}) {
  switch (channel) {
    case "Instagram":
      return <InstagramIcon size={size} className={className} mono={mono} />;
    case "Whatsapp":
      return <WhatsAppIcon size={size} className={className} />;
    case "Telegram":
      return <TelegramIcon size={size} className={className} />;
    case "Email":
      return <EmailIcon size={size} className={className} />;
    case "PhoneCall":
      return <Phone width={size} height={size} className={className} />;
    default:
      return <MessageSquareText width={size} height={size} className={className} />;
  }
}
