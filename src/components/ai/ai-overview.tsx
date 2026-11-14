"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Bot, Coins, Database, Sparkles, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/shared/stat-card";
import {
  useGetAiQueryHistoryQuery,
  useGetAiUsageQuery,
  useGetAssistantConversationsQuery,
} from "@/lib/api/ai.api";
import { formatCompactNumber } from "@/lib/utils";
import { AI_TOOLS, AI_TOOL_ICONS, type AiTool } from "./ai-tools";

function formatWhen(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso)
  );
}

export function AiOverview({ onOpen }: { onOpen: (tool: AiTool) => void }) {
  const t = useTranslations("pages.ai.hub");
  const locale = useLocale();
  const { data: usage, isLoading: usageLoading } = useGetAiUsageQuery();
  const { data: chats, isLoading: chatsLoading } = useGetAssistantConversationsQuery(5);
  const { data: questions, isLoading: questionsLoading } = useGetAiQueryHistoryQuery(5);

  return (
    <div className="space-y-5">
      <div className="bg-accent-gradient relative overflow-hidden rounded-2xl p-6 text-white">
        <div className="flex items-center gap-2 text-sm font-medium opacity-90">
          <Sparkles className="size-4" />
          {t("overview.badge")}
        </div>
        <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{t("overview.title")}</h2>
        <p className="mt-1 max-w-xl text-sm opacity-90">{t("overview.subtitle")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpen("assistant")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-accent-primary transition-opacity hover:opacity-90"
          >
            <Bot className="size-4" />
            {t("overview.askAssistant")}
          </button>
          <button
            type="button"
            onClick={() => onOpen("query")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-sm font-medium transition-colors hover:bg-white/25"
          >
            <Database className="size-4" />
            {t("overview.askData")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {usageLoading ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)
        ) : (
          <>
            <StatCard
              icon={Zap}
              label={t("overview.requests")}
              value={formatCompactNumber(usage?.totalRequests ?? 0, locale)}
              hint={t("overview.thisMonth")}
            />
            <StatCard
              icon={Sparkles}
              label={t("overview.tokens")}
              value={formatCompactNumber(usage?.totalTokensUsed ?? 0, locale)}
              hint={t("overview.thisMonth")}
              accent="secondary"
            />
            <StatCard
              icon={Coins}
              label={t("overview.cost")}
              value={`$${(usage?.estimatedCost ?? 0).toFixed(2)}`}
              hint={t("overview.thisMonth")}
              accent="success"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {AI_TOOLS.filter((k) => k !== "overview").map((key) => {
          const Icon = AI_TOOL_ICONS[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => onOpen(key)}
              className="group flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-border-glow/50 hover:bg-surface-elevated"
            >
              <div className="flex items-center justify-between">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent-primary/10 text-accent-primary">
                  <Icon className="size-4" />
                </span>
                <ArrowRight className="size-4 text-text-tertiary transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-sm font-medium text-text-primary">{t(`tools.${key}.title`)}</p>
              <p className="line-clamp-2 text-xs text-text-secondary">{t(`tools.${key}.description`)}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RecentList
          title={t("overview.recentChats")}
          empty={t("overview.noChats")}
          loading={chatsLoading}
          items={(chats ?? []).map((c) => ({
            id: c.id,
            text: c.title || t("assistant.untitled"),
            when: formatWhen(c.updatedAt, locale),
          }))}
          onOpen={() => onOpen("assistant")}
        />
        <RecentList
          title={t("overview.recentQuestions")}
          empty={t("overview.noQuestions")}
          loading={questionsLoading}
          items={(questions ?? []).map((q) => ({ id: q.id, text: q.question, when: formatWhen(q.createdAt, locale) }))}
          onOpen={() => onOpen("query")}
        />
      </div>
    </div>
  );
}

function RecentList({
  title,
  empty,
  loading,
  items,
  onOpen,
}: {
  title: string;
  empty: string;
  loading: boolean;
  items: { id: string; text: string; when: string }[];
  onOpen: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
      <p className="mb-2 text-xs font-medium text-text-tertiary uppercase">{title}</p>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="py-4 text-sm text-text-tertiary">{empty}</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={onOpen}
                className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-accent-primary"
              >
                <span className="truncate text-text-primary">{item.text}</span>
                <span className="shrink-0 text-xs text-text-tertiary">{item.when}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
