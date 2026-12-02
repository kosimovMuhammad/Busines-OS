"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { useGetFeaturesQuery } from "@/lib/api/company.api";
import { cn } from "@/lib/utils";
import { AiUpgradeBanner } from "./ai-upgrade-banner";
import { AiAssistantPanel } from "./ai-assistant-panel";
import { AiQueryPanel } from "./ai-query-panel";
import { AiSmartReplyPanel } from "./ai-smart-reply-panel";
import { AiChatSummaryPanel } from "./ai-chat-summary-panel";
import { AiDraftEmailPanel } from "./ai-draft-email-panel";
import { AiQuotationPanel } from "./ai-quotation-panel";
import { AiForecastPanel } from "./ai-forecast-panel";
import { AI_TOOL_ICONS } from "./ai-tools";

const DRAFTS = ["email", "quotation", "forecast", "reply", "summary"] as const;
type Draft = (typeof DRAFTS)[number];

/**
 * Design F25–F27: the AI pages the sidebar opens directly (no inner tool list):
 * the assistant, "ask your data", and the drafts (letter, quotation, forecast, reply, summary).
 */
export function AiSection({ section }: { section: "assistant" | "query" | "drafts" }) {
  const t = useTranslations("pages.ai.hub");
  const { data: features, isLoading } = useGetFeaturesQuery();
  const params = useSearchParams();
  const [draft, setDraft] = useState<Draft>(() => {
    const p = params.get("tool");
    return (DRAFTS as readonly string[]).includes(p ?? "") ? (p as Draft) : "email";
  });

  if (isLoading) return <Skeleton className="h-[32rem] w-full rounded-[10px]" />;
  if (!features?.ai_features) return <AiUpgradeBanner />;

  if (section === "assistant") {
    return <AiAssistantPanel initialQuestion={params.get("q")} onQuestionConsumed={() => undefined} />;
  }

  if (section === "query") {
    return (
      <div className="space-y-4">
        <PageHeader title={t("tools.query.title")} subtitle={t("tools.query.hint")} />
        <AiQueryPanel />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("draftsTitle")}
        actions={
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t("draftsTitle")}>
            {DRAFTS.map((d) => {
              const Icon = AI_TOOL_ICONS[d];
              return (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={draft === d}
                  onClick={() => setDraft(d)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[13px] transition-colors",
                    draft === d ? "border-acc-300 bg-selected font-medium text-selected-ink" : "border-border-strong bg-surface text-text-primary hover:bg-fill"
                  )}
                >
                  <Icon className="size-3.5" />
                  {t(`tools.${d}.title`)}
                </button>
              );
            })}
          </div>
        }
      />
      {draft === "email" && <AiDraftEmailPanel />}
      {draft === "quotation" && <AiQuotationPanel />}
      {draft === "forecast" && <AiForecastPanel />}
      {draft === "reply" && <AiSmartReplyPanel />}
      {draft === "summary" && <AiChatSummaryPanel />}
    </div>
  );
}
