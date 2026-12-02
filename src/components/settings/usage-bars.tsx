"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetUsageQuery } from "@/lib/api/subscription.api";
import { cn } from "@/lib/utils";

const KNOWN = [
  "whatsapp_integration", "email_integration", "ai_features", "advanced_analytics",
  "custom_branding", "api_access", "max_users", "max_contacts", "max_deals",
  "storage_mb", "automation_workflows",
];

export function UsageBars({ className }: { className?: string }) {
  const t = useTranslations("pages.settingsPlan");
  const tFeature = useTranslations("pages.settingsPlan.featureKey");
  const { data: usage, isLoading } = useGetUsageQuery();

  if (isLoading || !usage) return <Skeleton className="h-48 w-full" />;

  return (
    <div className={cn("overflow-hidden rounded-[10px] border border-border-subtle bg-surface", className)}>
      {usage.map((m) => {
        const pct = m.isUnlimited || !m.limit ? 0 : Math.min(100, (m.currentValue / m.limit) * 100);
        const reached = !m.isUnlimited && !!m.limit && m.currentValue >= m.limit;
        const warn = pct >= 80;
        return (
          <div
            key={m.metricKey}
            className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border-subtle px-5 py-4 last:border-b-0 sm:grid-cols-[11rem_minmax(0,1fr)_9rem]"
          >
            <span className="text-sm font-medium text-text-primary">
              {KNOWN.includes(m.metricKey) ? tFeature(m.metricKey) : m.metricKey}
            </span>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
              <div
                className={cn("h-full rounded-full", warn ? "bg-warning" : "bg-accent-primary")}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="text-right text-sm text-text-primary">
              {m.currentValue.toLocaleString()} /{" "}
              {m.isUnlimited ? t("usage.unlimited") : (m.limit ?? 0).toLocaleString()}
              {reached && <p className="text-xs text-warning">{t("usage.limitReached")}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
