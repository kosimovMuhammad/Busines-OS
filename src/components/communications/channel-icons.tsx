import type { SVGProps } from "react";
import { Mail, MessageSquareText } from "lucide-react";
import type { ChatChannel } from "@/lib/chat/types";

// lucide v1 ships no brand glyphs, so the four brand icons are drawn here.
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

export function InstagramIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" />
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

export function TelegramIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M21.9 4.1a1.3 1.3 0 0 0-1.35-.2L2.8 10.9c-.9.35-.88 1.64.03 1.95l4.4 1.5 1.7 5.3c.25.77 1.22 1 1.8.43l2.45-2.4 4.5 3.3c.68.5 1.65.12 1.83-.7l3.1-14.6a1.3 1.3 0 0 0-.7-1.5ZM9.2 13.6l8.2-5.2c.15-.1.3.1.17.22l-6.2 5.8c-.2.2-.34.46-.37.74l-.2 1.9c-.02.2-.3.23-.36.04l-1.1-3.3a.7.7 0 0 1-.14-.2Z" />
    </svg>
  );
}

export function ChannelIcon({
  channel,
  size = 16,
  className,
}: {
  channel: ChatChannel;
  size?: number;
  className?: string;
}) {
  switch (channel) {
    case "Instagram":
      return <InstagramIcon size={size} className={className} />;
    case "Whatsapp":
      return <WhatsAppIcon size={size} className={className} />;
    case "Telegram":
      return <TelegramIcon size={size} className={className} />;
    case "Email":
      return <Mail width={size} height={size} className={className} />;
    default:
      return <MessageSquareText width={size} height={size} className={className} />;
  }
}
