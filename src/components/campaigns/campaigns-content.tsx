"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Megaphone, Plus, Square } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/hooks/useRole";
import {
  useCancelCampaignMutation,
  useGetCampaignQuery,
  useGetCampaignsQuery,
} from "@/lib/api/marketing.api";
import type { Campaign, CampaignRecipientStatus } from "@/types/api";
import { CampaignSheet, CHANNELS } from "./campaign-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { intlLocale } from "@/lib/chat/format";
import { StatCard } from "@/components/shared/stat-card";

function Progress({ c }: { c: Campaign }) {
  const pct = (n: number) => (c.total > 0 ? (n / c.total) * 100 : 0);
  return (
    <div
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated"
      aria-hidden
    >
      <span className="bg-success" style={{ width: `${pct(c.sent)}%` }} />
      <span className="bg-danger" style={{ width: `${pct(c.failed)}%` }} />
      <span
        className="bg-text-tertiary/40"
        style={{ width: `${pct(c.skipped)}%` }}
      />
    </div>
  );
}

const STATUS_TONE: Record<CampaignRecipientStatus, string> = {
  Sent: "bg-success-bg text-success",
  Failed: "bg-danger-bg text-danger",
  Pending: "bg-warning-bg text-warning",
  Skipped: "bg-fill text-text-secondary",
};
const RECIPIENT_FILTERS = ["all", "Sent", "Failed", "Skipped", "Pending"] as const;

function CampaignDetail({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("campaigns");
  const { role } = useRole();
  const canStop = role === "Owner" || role === "Admin" || role === "Manager";
  const [sending, setSending] = useState(true);
  const [filter, setFilter] = useState<(typeof RECIPIENT_FILTERS)[number]>("all");
  // Poll while it is still going out, then stop.
  const { data } = useGetCampaignQuery(id ?? "", {
    skip: !id,
    pollingInterval: sending ? 3000 : 0,
  });
  const isSending = data?.campaign.status === "Sending";
  if (data && sending !== isSending) setSending(isSending);
  const [cancel, { isLoading }] = useCancelCampaignMutation();
  const c = data?.campaign;

  const stop = async () => {
    if (!c) return;
    try {
      await cancel(c.id).unwrap();
      toast.success(t("stopped"));
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b border-border-subtle">
          <SheetTitle>{c?.name ?? "…"}</SheetTitle>
          {c && (
            <SheetDescription>
              {t(`channels.${c.channel}`)} · {t(`status.${c.status}`)}
            </SheetDescription>
          )}
        </SheetHeader>
        {!c ? (
          <div className="p-4">
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            {/* design E21c: one strip of counts, the failures in red */}
            <div className="grid grid-cols-4 overflow-hidden rounded-[10px] border border-border-subtle divide-x divide-border-subtle">
              {(
                [
                  ["sent", c.sent, "text-text-primary"],
                  ["failed", c.failed, c.failed > 0 ? "text-danger" : "text-text-primary"],
                  ["skipped", c.skipped, "text-text-primary"],
                  ["pending", c.pending, "text-text-primary"],
                ] as const
              ).map(([k, n, tone]) => (
                <div key={k} className="px-3 py-2.5">
                  <p className="text-[11px] text-text-tertiary">{t(`counts.${k}`)}</p>
                  <p className={cn("mt-0.5 text-[15px] font-semibold tabular-nums", tone)}>{n}</p>
                </div>
              ))}
            </div>
            <Progress c={c} />
            {c.subject && (
              <p className="text-sm font-medium text-text-primary">
                {c.subject}
              </p>
            )}
            <p className="rounded-md border border-border-subtle bg-fill/60 px-3 py-2 text-[13px] whitespace-pre-wrap text-text-secondary">
              {c.text}
            </p>
            {isSending && canStop && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={stop}
                disabled={isLoading}
                className="self-start"
              >
                {isLoading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Square className="size-3" fill="currentColor" />
                )}
                {t("stop")}
              </Button>
            )}
            <div className="flex flex-wrap gap-1" role="tablist">
              {RECIPIENT_FILTERS.map((k) => {
                const n = k === "all" ? data.recipients.length : data.recipients.filter((r) => r.status === k).length;
                return (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={filter === k}
                    onClick={() => setFilter(k)}
                    className={cn(
                      "h-7 rounded-md px-2 text-[12px]",
                      filter === k ? "bg-selected font-medium text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
                    )}
                  >
                    {k === "all" ? t("filterAll") : t(`recipient.${k}`)} <span className="text-text-tertiary tabular-nums">{n}</span>
                  </button>
                );
              })}
            </div>
            <ul className="divide-y divide-border-soft overflow-hidden rounded-[10px] border border-border-subtle">
              {data.recipients
                .filter((r) => filter === "all" || r.status === filter)
                .map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate text-text-primary">{r.contactName}</span>
                    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[r.status])}>
                      <span className="size-1.5 rounded-full bg-current" />
                      {t(`recipient.${r.status}`)}
                    </span>
                    {r.error && (
                      <span className="max-w-[45%] truncate text-[12px] text-danger">
                        {t.has(`errors.${r.error}`) ? t(`errors.${r.error}`) : r.error}
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Mass mailings: one text to many contacts over SMS, WhatsApp, Telegram or email, with per-person results. */
export function CampaignsContent() {
  const t = useTranslations("campaigns");
  const locale = useLocale();
  const { role } = useRole();
  const canSend = role === "Owner" || role === "Admin" || role === "Manager";
  const { data: campaigns, isLoading } = useGetCampaignsQuery(undefined, {
    pollingInterval: 10000,
  });
  const [newOpen, setNewOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const date = (v: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(v));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            {canSend && (
              <Button type="button" size="sm" onClick={() => setNewOpen(true)}>
                <Plus className="size-3.5" />
                {t("create")}
              </Button>
            )}
          </>
        }
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-[10px]" />
      ) : !campaigns || campaigns.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[10px] border border-dashed border-border-subtle px-6 py-12 text-center">
          <Megaphone className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : (
        <>
          {/* design E21a: totals across the campaigns, then one table row per campaign */}
          {(() => {
            const sent = campaigns.reduce((x, c) => x + c.sent, 0);
            const failed = campaigns.reduce((x, c) => x + c.failed, 0);
            const total = campaigns.reduce((x, c) => x + c.total, 0);
            return (
              <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-3">
                <StatCard label={t("kpiSent")} value={new Intl.NumberFormat(intlLocale(locale)).format(sent)} hint={t("kpiOf", { total })} />
                <StatCard label={t("kpiDelivered")} value={total ? `${Math.round((sent / total) * 1000) / 10} %` : "—"} />
                <StatCard label={t("kpiFailed")} value={new Intl.NumberFormat(intlLocale(locale)).format(failed)} />
              </div>
            );
          })()}
          <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
                <tr>
                  <th className="h-9 px-3 font-medium">{t("colName")}</th>
                  <th className="h-9 px-3 font-medium">{t("colChannel")}</th>
                  <th className="h-9 px-3 text-right font-medium">{t("colRecipients")}</th>
                  <th className="h-9 w-44 px-3 font-medium">{t("colProgress")}</th>
                  <th className="h-9 px-3 font-medium">{t("colStatus")}</th>
                  <th className="h-9 px-3 font-medium">{t("colStart")}</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const Icon = CHANNELS.find((x) => x.id === c.channel)?.icon ?? Megaphone;
                  const done = c.total ? Math.round(((c.sent + c.failed + c.skipped) / c.total) * 100) : 0;
                  return (
                    <tr key={c.id} onClick={() => setOpenId(c.id)} className="cursor-pointer border-b border-border-soft last:border-0 hover:bg-fill">
                      <td className="h-12 max-w-[260px] px-3">
                        <button type="button" onClick={() => setOpenId(c.id)} className="max-w-full truncate text-left font-medium text-text-primary hover:underline">
                          {c.name}
                        </button>
                      </td>
                      <td className="px-3">
                        <span className="inline-flex items-center gap-1.5 text-text-secondary">
                          <Icon className="size-3.5" />
                          {t(`channels.${c.channel}`)}
                        </span>
                      </td>
                      <td className="px-3 text-right text-text-primary tabular-nums">{c.total}</td>
                      <td className="px-3">
                        <span className="flex items-center gap-2">
                          <span className="min-w-0 flex-1"><Progress c={c} /></span>
                          <span className="w-9 text-right text-[11px] text-text-tertiary tabular-nums">{done} %</span>
                        </span>
                        <span className="mt-1 block text-[11px] text-text-secondary">
                          {t("summary", { sent: c.sent, total: c.total })}
                          {c.failed > 0 && <span className="text-danger"> · {t("failedCount", { count: c.failed })}</span>}
                        </span>
                      </td>
                      <td className="px-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                            c.status === "Sending" ? "bg-info-bg text-info" : c.status === "Completed" ? "bg-success-bg text-success" : "bg-fill text-text-secondary"
                          )}
                        >
                          {c.status === "Sending" ? <Loader2 className="size-3 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />}
                          {t(`status.${c.status}`)}
                        </span>
                      </td>
                      <td className="px-3 whitespace-nowrap text-text-secondary tabular-nums">{date(c.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <CampaignSheet
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={setOpenId}
      />
      <CampaignDetail id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
