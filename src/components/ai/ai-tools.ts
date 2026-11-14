import {
  BarChart3,
  Bot,
  Database,
  FileText,
  LayoutGrid,
  Mail,
  MessageSquareQuote,
  ScrollText,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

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
  overview: LayoutGrid,
  assistant: Bot,
  query: Database,
  reply: MessageSquareQuote,
  summary: ScrollText,
  email: Mail,
  quotation: FileText,
  forecast: TrendingUp,
  usage: BarChart3,
};

export function isAiTool(v: string | null): v is AiTool {
  return !!v && (AI_TOOLS as readonly string[]).includes(v);
}
