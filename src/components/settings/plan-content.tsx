"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRole } from "@/lib/hooks/useRole";
import {
  useGetSubscriptionQuery,
} from "@/lib/api/subscription.api";
import { SubscriptionStatusBadge } from "./subscription-status-badge";
import { PlanUpgradeDialog } from "./plan-upgrade-dialog";
import { CancelSubscriptionDialog } from "./cancel-subscription-dialog";
import { UsageBars } from "./usage-bars";
import { InvoiceHistoryTable } from "./invoice-history-table";
import { NoActivePlanCard } from "./no-active-plan-card";
import { intlLocale } from "@/lib/chat/format";
import { PlansGrid } from "./plans-grid";

export function PlanContent() {
  const t = useTranslations("pages.settingsPlan");
  const tCycle = useTranslations("enums.billingCycle");
  const locale = useLocale();
  const { hasRole } = useRole();
  const isOwner = hasRole(["Owner"]);

  const { data: subscription, isLoading: isSubLoading } = useGetSubscriptionQuery();

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (isSubLoading || !subscription) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full max-w-2xl" />
        <Skeleton className="h-40 w-full max-w-2xl" />
      </div>
    );
  }

  const formatter = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  // Status flips straight to "Canceled" for both immediate cancels and a
  // scheduled cancel that reached its period end - cancelAtPeriodEnd (still
  // Active/Trialing until then) is the "still has access, will lapse" case,
  // already handled by canceledBanner below. Once status is actually
  // Canceled the company has no paid access, so the plan card and
  // Pro-tier usage limits shouldn't linger as if still active.
  const isCanceled = subscription.status === "Canceled";

  // design I45: current plan and usage side by side, then the plans, the invoices and the danger zone
  return (
    <div className="max-w-5xl space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {isCanceled ? (
          <NoActivePlanCard isOwner={isOwner} onChoosePlan={() => setUpgradeOpen(true)} />
        ) : (
          <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] text-text-secondary">{t("currentPlan")}</p>
                <p className="mt-1 text-[20px] font-semibold tracking-[-0.01em] text-text-primary">
                  {subscription.planName} · <span className="text-text-secondary">{tCycle(subscription.billingCycle)}</span>
                </p>
              </div>
              <SubscriptionStatusBadge status={subscription.status} />
            </div>
            <p className="mt-2 text-[12px] text-text-secondary">
              {subscription.trialEndsAt ? t("trialEndsOn") : t("renewsOn")}{" "}
              <span className="text-text-primary tabular-nums">{formatter.format(new Date(subscription.trialEndsAt ?? subscription.currentPeriodEnd))}</span>
            </p>
            {subscription.cancelAtPeriodEnd && (
              <p className="mt-3 rounded-md bg-warning-bg px-3 py-2 text-[12px] text-warning">{t("canceledBanner")}</p>
            )}
            {isOwner ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" onClick={() => setUpgradeOpen(true)}>
                  {t("changePlan")}
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-[12px] text-text-tertiary">{t("adminReadOnly")}</p>
            )}
          </div>
        )}
        {!isCanceled && (
          <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
            <p className="mb-3 text-[13px] font-semibold text-text-primary">{t("usage.title")}</p>
            <UsageBars />
          </div>
        )}
      </div>

      <PlansGrid currentPlanId={isCanceled ? null : subscription.planId} canChange={isOwner} onChoose={() => setUpgradeOpen(true)} />

      <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
        <InvoiceHistoryTable />
      </div>

      {isOwner && !isCanceled && !subscription.cancelAtPeriodEnd && (
        <section className="overflow-hidden rounded-[10px] border border-danger/30 bg-surface">
          <p className="border-b border-danger/20 bg-danger-bg/60 px-5 py-2.5 text-[13px] font-semibold text-danger">{t("danger.title")}</p>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="text-[13px] font-medium text-text-primary">{t("cancelSubscription")}</p>
              <p className="text-[12px] text-text-secondary">{t("danger.cancelHint")}</p>
            </div>
            <Button type="button" variant="outline" className="border-danger/30 text-danger hover:bg-danger-bg" onClick={() => setCancelOpen(true)}>
              {t("danger.cancel")}
            </Button>
          </div>
        </section>
      )}

      <PlanUpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        currentPlanId={subscription.planId}
      />
      <CancelSubscriptionDialog open={cancelOpen} onOpenChange={setCancelOpen} />
    </div>
  );
}
