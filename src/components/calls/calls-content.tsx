"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownLeft, ArrowUpRight, Phone, PhoneMissed, Video } from "lucide-react";
import { useGetCallHistoryQuery, type CallLogDto } from "@/lib/api/calls.api";
import { useCall } from "@/lib/calls/call-store";
import { intlLocale } from "@/lib/chat/format";
import { StatCard } from "@/components/shared/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Filter = "all" | "Incoming" | "Outgoing" | "missed";
const MISSED: CallLogDto["outcome"][] = ["Missed", "NoAnswer", "Rejected", "Busy"];

const OUTCOME_STYLE: Record<CallLogDto["outcome"], string> = {
  Answered: "bg-success-bg text-success",
  Missed: "bg-danger-bg text-danger",
  NoAnswer: "bg-fill text-text-secondary",
  Rejected: "bg-warning-bg text-warning",
  Busy: "bg-warning-bg text-warning",
};

function initials(name: string) {
  return (name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]).join("") || "?").toUpperCase();
}
const mmss = (sec: number | null) => (sec == null ? "0:00" : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`);

/** Design C12: history of in-app (WebRTC) calls between colleagues, with call-back. */
export function CallsContent() {
  const t = useTranslations("pages.calls");
  const locale = intlLocale(useLocale());
  const { data, isLoading } = useGetCallHistoryQuery({ limit: 100 });
  const call = useCall();
  const [filter, setFilter] = useState<Filter>("all");

  const items = useMemo(() => data?.items ?? [], [data]);
  const shown = items.filter((c) =>
    filter === "all" ? true : filter === "missed" ? MISSED.includes(c.outcome) : c.direction === filter
  );
  const answered = items.filter((c) => c.outcome === "Answered" && c.durationSec);
  const missed = items.filter((c) => MISSED.includes(c.outcome) && c.direction === "Incoming").length;
  const avg = answered.length ? Math.round(answered.reduce((s, c) => s + (c.durationSec ?? 0), 0) / answered.length) : null;
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const counts: Record<Filter, number> = {
    all: items.length,
    Incoming: items.filter((c) => c.direction === "Incoming").length,
    Outgoing: items.filter((c) => c.direction === "Outgoing").length,
    missed: items.filter((c) => MISSED.includes(c.outcome)).length,
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[72px] w-full rounded-[10px]" />
        <Skeleton className="h-72 w-full rounded-[10px]" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-[420px] items-center justify-center rounded-[10px] border border-border-subtle bg-surface">
        <div className="max-w-sm text-center">
          <span className="mx-auto flex size-10 items-center justify-center rounded-md border border-border-subtle bg-fill text-text-secondary">
            <Phone className="size-4" />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-text-primary">{t("emptyTitle")}</p>
          <p className="mt-1 text-[13px] text-text-secondary">{t("emptyText")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-3">
        <StatCard label={t("total")} value={String(items.length)} />
        <StatCard label={t("missed")} value={String(missed)} hint={items.length ? t("missedShare", { pct: Math.round((missed / items.length) * 100) }) : undefined} />
        <StatCard label={t("avgDuration")} value={avg == null ? "—" : mmss(avg)} />
      </div>

      <div className="flex flex-wrap items-center gap-1" role="tablist">
        {(["all", "Incoming", "Outgoing", "missed"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "h-7 rounded-md px-2.5 text-[12px] transition-colors",
              filter === f ? "bg-selected font-medium text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
            )}
          >
            {t(`filters.${f}`)} <span className="text-text-tertiary tabular-nums">· {counts[f]}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
        <table className="w-full min-w-[720px] text-[13px]">
          <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
            <tr>
              <th className="h-9 w-8 px-3" />
              <th className="h-9 px-3 font-medium">{t("colUser")}</th>
              <th className="h-9 px-3 font-medium">{t("colTime")}</th>
              <th className="h-9 px-3 text-right font-medium">{t("colDuration")}</th>
              <th className="h-9 px-3 font-medium">{t("colOutcome")}</th>
              <th className="h-9 px-3" />
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const isMissed = MISSED.includes(c.outcome) && c.direction === "Incoming";
              const Dir = isMissed ? PhoneMissed : c.direction === "Incoming" ? ArrowDownLeft : ArrowUpRight;
              return (
                <tr key={c.id} className={cn("border-b border-border-soft last:border-0", isMissed ? "bg-danger-bg/40" : "hover:bg-fill")}>
                  <td className="px-3">
                    <Dir className={cn("size-3.5", isMissed ? "text-danger" : "text-text-tertiary")} aria-label={t(`dir.${c.direction}`)} />
                  </td>
                  <td className="h-11 px-3">
                    <span className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-fill text-[9px] font-semibold text-text-secondary">
                        {initials(c.otherUserName)}
                      </span>
                      <span className="truncate font-medium text-text-primary">{c.otherUserName}</span>
                      {c.video && <Video className="size-3.5 text-text-tertiary" aria-label={t("video")} />}
                    </span>
                  </td>
                  <td className="px-3 text-text-secondary tabular-nums">{when(c.startedAt)}</td>
                  <td className="px-3 text-right text-text-primary tabular-nums">{mmss(c.durationSec)}</td>
                  <td className="px-3">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", OUTCOME_STYLE[c.outcome])}>
                      <span className="size-1.5 rounded-full bg-current" />
                      {t(`outcome.${c.outcome}`)}
                    </span>
                  </td>
                  <td className="px-3 text-right">
                    <button
                      type="button"
                      disabled={!call}
                      onClick={() => void call?.startCall(c.otherUserId, c.otherUserName, false)}
                      className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium transition-colors",
                        isMissed ? "border border-border-strong bg-surface text-text-primary hover:bg-fill" : "text-accent-text hover:bg-fill"
                      )}
                    >
                      <Phone className="size-3.5" />
                      {t(isMissed ? "callBack" : "call")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
