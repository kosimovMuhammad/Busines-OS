"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { useAppSelector } from "@/store/hooks";
import {
  useGetAiForecastQuery,
  useGetAiUsageQuery,
  useGetAssistantConversationsQuery,
} from "@/lib/api/ai.api";
import { cn } from "@/lib/utils";
import { AI_TOOL_ICONS, AiMark, type AiTool } from "./ai-tools";
import { groupNumber } from "./ai-ui";

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${36 - ((v - min) / span) * 32}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
      <polyline points={points} fill="none" stroke="var(--accent-primary)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function ToolCard({
  tool,
  onOpen,
  className,
  children,
}: {
  tool: AiTool;
  onOpen: (tool: AiTool) => void;
  className?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("pages.ai.hub.tools");
  const Icon = AI_TOOL_ICONS[tool];
  return (
    <button
      type="button"
      onClick={() => onOpen(tool)}
      className={cn(
        "group relative flex min-h-[13rem] flex-col rounded-2xl border border-border-subtle bg-surface p-5 text-left transition-colors hover:border-border-glow hover:bg-surface-elevated/50",
        className
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-xl bg-surface-elevated text-text-primary">
        <Icon className="size-5" />
      </span>
      <ArrowUpRight className="absolute top-5 right-5 size-4 text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100" />
      <span className="mt-auto pt-6">
        <span className="block text-lg font-bold text-text-primary">{t(`${tool}.title`)}</span>
        <span className="block text-sm text-text-tertiary">{t(`${tool}.hint`)}</span>
      </span>
      {children}
    </button>
  );
}

export function AiOverview({ onOpen }: { onOpen: (tool: AiTool, extra?: Record<string, string>) => void }) {
  const t = useTranslations("pages.ai.hub");
  const locale = useLocale();
  const userName = useAppSelector((s) => s.auth.user?.name ?? "");
  const firstName = userName.split(/\s+/)[0] ?? "";
  const [question, setQuestion] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // Rendered only after the features request (never in the server HTML), so navigator is safe here.
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  const { data: chats } = useGetAssistantConversationsQuery(4);
  const { data: forecast } = useGetAiForecastQuery({ period: "month" });
  const { data: usage } = useGetAiUsageQuery();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ask = () => {
    const q = question.trim();
    if (q) onOpen("assistant", { q });
  };

  const money = (v: number) => groupNumber(v, locale);

  return (
    <div className="space-y-6">
      <div className="ai-stars overflow-hidden rounded-3xl border border-border-subtle bg-surface/60 px-6 py-10 sm:px-14 sm:py-14">
        <p className="flex items-center gap-1.5 text-sm text-text-secondary">
          <AiMark />
          AI Hub
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl leading-[1.05] font-bold tracking-tight text-text-primary sm:text-6xl">
          {firstName ? t("overview.greeting", { name: firstName }) : t("overview.greetingNoName")}
        </h1>
        <form
          className="ai-gradient-border mt-8 flex max-w-4xl items-center gap-3 rounded-2xl px-5"
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <AiMark className="size-5 shrink-0" />
          <input
            ref={inputRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("overview.askPlaceholder")}
            aria-label={t("overview.askPlaceholder")}
            className="h-16 min-w-0 flex-1 bg-transparent text-base text-text-primary placeholder:text-text-tertiary focus:outline-none sm:text-lg"
          />
          <kbd className="hidden rounded-lg bg-surface-elevated px-2 py-1 font-mono text-xs text-text-tertiary sm:block">
            {isMac ? "⌘K" : "Ctrl K"}
          </kbd>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ToolCard tool="assistant" onOpen={onOpen} className="sm:col-span-2 xl:row-span-2">
          <span className="mt-5 block space-y-1 border-t border-border-subtle pt-4">
            <span className="block text-xs font-medium tracking-[0.12em] text-text-tertiary uppercase">
              {t("overview.recentChats")}
            </span>
            {(chats ?? []).length === 0 ? (
              <span className="block py-1 text-sm text-text-tertiary">{t("overview.noChats")}</span>
            ) : (
              chats!.map((c) => (
                <span key={c.id} className="block truncate py-1 text-sm text-text-secondary">
                  {c.title || t("assistant.untitled")}
                </span>
              ))
            )}
          </span>
        </ToolCard>
        <ToolCard tool="query" onOpen={onOpen}>
          <span className="mt-3 block">
            <Sparkline values={(forecast?.history ?? []).map((p) => p.amount)} />
          </span>
        </ToolCard>
        <ToolCard tool="reply" onOpen={onOpen} />
        <ToolCard tool="summary" onOpen={onOpen} />
        <ToolCard tool="email" onOpen={onOpen} />
        <ToolCard tool="quotation" onOpen={onOpen} />
        <ToolCard tool="forecast" onOpen={onOpen} className="sm:col-span-2 xl:col-span-2">
          {forecast && (
            <span className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-2xl font-bold text-text-primary">
                {money(forecast.estimatedAmount)} <span className="text-sm text-text-tertiary">{forecast.currency}</span>
              </span>
              {forecast.changePercent != null && (
                <span className={cn("font-mono text-sm", forecast.changePercent >= 0 ? "text-ai-teal" : "text-danger")}>
                  {forecast.changePercent >= 0 ? "+" : ""}
                  {forecast.changePercent.toFixed(1)}%
                </span>
              )}
            </span>
          )}
        </ToolCard>
        <ToolCard tool="usage" onOpen={onOpen}>
          {usage && (
            <span className="mt-3 block font-mono text-2xl font-bold text-text-primary">
              {groupNumber(usage.totalRequests, locale)}{" "}
              <span className="text-sm font-normal text-text-tertiary">{t("overview.requests")}</span>
            </span>
          )}
        </ToolCard>
      </div>
    </div>
  );
}
