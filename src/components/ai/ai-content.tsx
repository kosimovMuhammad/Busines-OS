"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetFeaturesQuery } from "@/lib/api/company.api";
import { cn } from "@/lib/utils";
import { AiUpgradeBanner } from "./ai-upgrade-banner";
import { AiOverview } from "./ai-overview";
import { AiAssistantPanel } from "./ai-assistant-panel";
import { AiQueryPanel } from "./ai-query-panel";
import { AiSmartReplyPanel } from "./ai-smart-reply-panel";
import { AiChatSummaryPanel } from "./ai-chat-summary-panel";
import { AiDraftEmailPanel } from "./ai-draft-email-panel";
import { AiQuotationPanel } from "./ai-quotation-panel";
import { AiForecastPanel } from "./ai-forecast-panel";
import { AiUsagePanel } from "@/components/settings/ai-usage-content";
import { AiToolFrame } from "./ai-tool-frame";
import { AI_TOOLS, AI_TOOL_ICONS, isAiTool, type AiTool } from "./ai-tools";

// AI Hub: one page, a tool list on the left (a scrollable strip on phones), the tool picked via ?tool=.
// Plan without ai_features -> the upgrade card instead of the tools; each tool shows its own
// empty / loading / result / error states from the real API.
export function AiContent() {
  const t = useTranslations("pages.ai.hub");
  const { data: features, isLoading } = useGetFeaturesQuery();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const param = searchParams.get("tool");
  const tool: AiTool = isAiTool(param) ? param : "overview";

  const open = useCallback(
    (next: AiTool) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === "overview") params.delete("tool");
      else params.set("tool", next);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  if (isLoading) return <Skeleton className="h-96 w-full rounded-2xl" />;
  if (!features?.ai_features) return <AiUpgradeBanner />;

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <nav
        aria-label={t("navLabel")}
        className="-mx-1 flex shrink-0 gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-4 lg:mx-0 lg:w-60 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:border lg:border-border-subtle lg:bg-surface lg:p-2"
      >
        {AI_TOOLS.map((key) => {
          const Icon = AI_TOOL_ICONS[key];
          const active = key === tool;
          return (
            <button
              key={key}
              type="button"
              onClick={() => open(key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm whitespace-nowrap transition-colors",
                active
                  ? "bg-accent-primary/10 font-medium text-accent-primary"
                  : "text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
              )}
            >
              <Icon className="size-4 shrink-0" />
              {t(`tools.${key}.title`)}
            </button>
          );
        })}
      </nav>

      <section className="min-w-0 flex-1">
        {tool === "overview" ? (
          <AiOverview onOpen={open} />
        ) : (
          <AiToolFrame tool={tool}>
            {tool === "assistant" && <AiAssistantPanel />}
            {tool === "query" && <AiQueryPanel />}
            {tool === "reply" && <AiSmartReplyPanel />}
            {tool === "summary" && <AiChatSummaryPanel />}
            {tool === "email" && <AiDraftEmailPanel />}
            {tool === "quotation" && <AiQuotationPanel />}
            {tool === "forecast" && <AiForecastPanel />}
            {tool === "usage" && <AiUsagePanel />}
          </AiToolFrame>
        )}
      </section>
    </div>
  );
}
