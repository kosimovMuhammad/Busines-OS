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
  Sent: "text-success",
  Failed: "text-danger",
  Pending: "text-text-secondary",
  Skipped: "text-text-tertiary",
};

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
      <SheetContent className="flex flex-col gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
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
            <div className="grid grid-cols-4 gap-2 text-center">
              {(
                [
                  ["sent", c.sent, "text-success"],
                  ["failed", c.failed, "text-danger"],
                  ["skipped", c.skipped, "text-text-tertiary"],
                  ["pending", c.pending, "text-text-primary"],
                ] as const
              ).map(([k, n, tone]) => (
                <div
                  key={k}
                  className="rounded-lg bg-surface-elevated px-2 py-2"
                >
                  <p className={cn("text-lg font-semibold tabular-nums", tone)}>
                    {n}
                  </p>
                  <p className="text-[11px] text-text-tertiary">
                    {t(`counts.${k}`)}
                  </p>
                </div>
              ))}
            </div>
            <Progress c={c} />
            {c.subject && (
              <p className="text-sm font-medium text-text-primary">
                {c.subject}
              </p>
            )}
            <p className="rounded-lg bg-surface-elevated px-3 py-2 text-sm whitespace-pre-wrap text-text-secondary">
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
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {data.recipients.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <span className="truncate text-text-primary">
                    {r.contactName}
                  </span>
                  <span
                    className={cn("shrink-0 text-xs", STATUS_TONE[r.status])}
                  >
                    {t(`recipient.${r.status}`)}
                    {r.error &&
                      ` · ${t.has(`errors.${r.error}`) ? t(`errors.${r.error}`) : r.error}`}
                  </span>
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
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(v));

  return (
    <div className="space-y-6">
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
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : !campaigns || campaigns.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-subtle px-6 py-12 text-center">
          <Megaphone className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {campaigns.map((c) => {
            const Icon =
              CHANNELS.find((x) => x.id === c.channel)?.icon ?? Megaphone;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(c.id)}
                  className="flex w-full flex-col gap-2 rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:bg-surface-elevated/50"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-primary/10 text-accent-text">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-text-primary">
                        {c.name}
                      </span>
                      <span className="block text-xs text-text-tertiary">
                        {date(c.createdAt)}
                        {c.createdByName && ` · ${c.createdByName}`}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "flex items-center gap-1 rounded-md px-2 py-0.5 text-xs",
                        c.status === "Sending"
                          ? "bg-warning/10 text-warning"
                          : c.status === "Completed"
                            ? "bg-success/10 text-success"
                            : "bg-surface-elevated text-text-secondary",
                      )}
                    >
                      {c.status === "Sending" && (
                        <Loader2 className="size-3 animate-spin" />
                      )}
                      {t(`status.${c.status}`)}
                    </span>
                  </span>
                  <Progress c={c} />
                  <span className="text-xs text-text-secondary">
                    {t("summary", { sent: c.sent, total: c.total })}
                    {c.failed > 0 && (
                      <span className="text-danger">
                        {" "}
                        · {t("failedCount", { count: c.failed })}
                      </span>
                    )}
                    {c.skipped > 0 && (
                      <span className="text-text-tertiary">
                        {" "}
                        · {t("skippedCount", { count: c.skipped })}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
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
