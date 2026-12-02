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
import { AiUsageTool } from "./ai-usage-tool";
import { AI_TOOLS, AI_TOOL_ICONS, isAiTool, type AiTool } from "./ai-tools";

// AI Hub: a tool list on the left (a scrollable strip on phones), the tool picked via ?tool=.
// A plan without ai_features shows the upgrade card; each tool shows its own
// empty / loading / result / error state from the real API.
export function AiContent() {
  const t = useTranslations("pages.ai.hub");
  const { data: features, isLoading } = useGetFeaturesQuery();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const param = searchParams.get("tool");
  const tool: AiTool = isAiTool(param) ? param : "overview";
  const question = searchParams.get("q");

  const open = useCallback(
    (next: AiTool, extra?: Record<string, string>) => {
      const params = new URLSearchParams();
      if (next !== "overview") params.set("tool", next);
      Object.entries(extra ?? {}).forEach(([k, v]) => params.set(k, v));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router]
  );

  if (isLoading) return <Skeleton className="h-[32rem] w-full rounded-[10px]" />;
  if (!features?.ai_features) return <AiUpgradeBanner />;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
      <nav
        aria-label={t("navLabel")}
        className="-mx-1 flex shrink-0 gap-0.5 overflow-x-auto px-1 pb-1 lg:mx-0 lg:w-56 lg:flex-col lg:overflow-visible lg:border-r lg:border-border-subtle lg:pr-3 lg:pb-0"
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
                "flex shrink-0 items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors",
                active ? "bg-selected text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="min-w-0">
                <span
                  className={cn(
                    "block truncate text-[13px] whitespace-nowrap",
                    active ? "font-medium" : ""
                  )}
                >
                  {t(`tools.${key}.title`)}
                </span>
                <span className="hidden truncate text-[11px] text-text-tertiary lg:block">{t(`tools.${key}.hint`)}</span>
              </span>
            </button>
          );
        })}
      </nav>

      <section className="min-w-0 flex-1">
        {tool === "overview" ? (
          <AiOverview onOpen={open} />
        ) : (
          <div className="space-y-4">
            <header>
              <h1 className="text-[22px] font-semibold text-text-primary">
                {t(`tools.${tool}.title`)}
              </h1>
            </header>
            {tool === "assistant" && (
              <AiAssistantPanel initialQuestion={question} onQuestionConsumed={() => open("assistant")} />
            )}
            {tool === "query" && <AiQueryPanel />}
            {tool === "reply" && <AiSmartReplyPanel />}
            {tool === "summary" && <AiChatSummaryPanel />}
            {tool === "email" && <AiDraftEmailPanel />}
            {tool === "quotation" && <AiQuotationPanel />}
            {tool === "forecast" && <AiForecastPanel />}
            {tool === "usage" && <AiUsageTool />}
          </div>
        )}
      </section>
    </div>
  );
}
