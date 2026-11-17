import {
  BadgeDollarSign,
  Database,
  FileText,
  Gauge,
  House,
  Mail,
  MessageSquare,
  Reply,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const AI_TOOLS = [
  "overview",
  "assistant",
  "query",
  "reply",
  "summary",
  "email",
  "quotation",
  "forecast",
  "usage",
] as const;

export type AiTool = (typeof AI_TOOLS)[number];

export const AI_TOOL_ICONS: Record<AiTool, LucideIcon> = {
  overview: House,
  assistant: MessageSquare,
  query: Database,
  reply: Reply,
  summary: FileText,
  email: Mail,
  quotation: BadgeDollarSign,
  forecast: TrendingUp,
  usage: Gauge,
};

export function isAiTool(v: string | null): v is AiTool {
  return !!v && (AI_TOOLS as readonly string[]).includes(v);
}

/** The hub's eight-point-star mark (same shape as the background pattern). */
export function AiMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-4", className)}>
      <defs>
        <linearGradient id="ai-mark-g" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--accent-primary)" />
          <stop offset="1" stopColor="var(--ai-teal)" />
        </linearGradient>
      </defs>
      <g stroke="url(#ai-mark-g)" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M5.6 5.6h12.8v12.8H5.6z" />
        <path d="M12 2.9 21.1 12 12 21.1 2.9 12z" />
      </g>
      <circle cx="12" cy="12" r="2" fill="url(#ai-mark-g)" />
    </svg>
  );
}
