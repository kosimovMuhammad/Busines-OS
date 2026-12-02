"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useGetSubscriptionPlansQuery } from "@/lib/api/subscription.api";
import { Skeleton } from "@/components/ui/skeleton";
import { intlLocale } from "@/lib/chat/format";
import { cn } from "@/lib/utils";
import type { BillingCycle } from "@/types/enums";

const LIMIT_KEYS = ["max_users", "max_contacts", "storage_mb"];

/** Design I45a: the plans side by side, month / year switch, the current one marked. */
export function PlansGrid({
  currentPlanId,
  canChange,
  onChoose,
}: {
  currentPlanId: string | null;
  canChange: boolean;
  onChoose: () => void;
}) {
  const t = useTranslations("pages.settingsPlan");
  const tCycle = useTranslations("enums.billingCycle");
  const locale = intlLocale(useLocale());
  const { data: plans, isLoading } = useGetSubscriptionPlansQuery();
  const [cycle, setCycle] = useState<BillingCycle>("Monthly");

  if (isLoading) return <Skeleton className="h-40 w-full rounded-[10px]" />;
  const list = [...(plans ?? [])].filter((p) => p.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  if (list.length === 0) return null;

  const yearlySaving = (() => {
    const p = list.find((x) => x.priceMonthly > 0 && x.priceYearly > 0);
    return p ? Math.round((1 - p.priceYearly / (p.priceMonthly * 12)) * 100) : 0;
  })();
  const money = (v: number, cur: string) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v)} ${cur}`;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <h3 className="text-[13px] font-semibold text-text-primary">{t("plansTitle")}</h3>
        <div className="flex rounded-md bg-fill p-0.5" role="radiogroup" aria-label={t("billingCycle")}>
          {(["Monthly", "Yearly"] as BillingCycle[]).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={cn(
                "h-6 rounded-[5px] px-2.5 text-[12px]",
                cycle === c ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {tCycle(c)}
              {c === "Yearly" && yearlySaving > 0 && <span className="ml-1 text-success">−{yearlySaving} %</span>}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("grid gap-3 md:grid-cols-2", list.length >= 4 ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
        {list.map((p) => {
          const current = p.id === currentPlanId;
          const price = cycle === "Monthly" ? p.priceMonthly : p.priceYearly;
          const limits = p.features.filter((f) => LIMIT_KEYS.includes(f.featureKey) && f.limit != null);
          return (
            <div
              key={p.id}
              className={cn("flex flex-col rounded-[10px] border bg-surface p-4", current ? "border-accent-primary ring-1 ring-accent-primary" : "border-border-subtle")}
            >
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-semibold text-text-primary">{p.name}</p>
                {current && <span className="rounded-full bg-selected px-1.5 py-0.5 text-[10px] font-medium text-selected-ink">{t("current")}</span>}
              </div>
              <p className="mt-2 text-[20px] font-semibold text-text-primary tabular-nums">
                {price > 0 ? money(price, p.currency) : t("free")}
                {price > 0 && <span className="ml-1 text-[12px] font-normal text-text-tertiary">/ {t(cycle === "Monthly" ? "perMonth" : "perYear")}</span>}
              </p>
              <p className="mt-1 min-h-8 text-[12px] text-text-secondary">
                {limits.length
                  ? limits.map((f) => `${t(`featureKey.${f.featureKey}`)}: ${f.limit}`).join(" · ")
                  : (p.description ?? "")}
              </p>
              <button
                type="button"
                disabled={current || !canChange}
                onClick={onChoose}
                className="mt-3 h-8 rounded-md border border-border-strong bg-surface text-[13px] font-medium text-text-primary hover:bg-fill disabled:cursor-default disabled:text-text-tertiary disabled:hover:bg-surface"
              >
                {current ? t("current") : t("switchTo")}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
