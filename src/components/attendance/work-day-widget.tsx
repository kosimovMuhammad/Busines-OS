"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Coffee, Loader2, Play, Square, Pause } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  currentPosition,
  hoursMinutes,
  useEndWorkDayMutation,
  useGetMyWorkDayQuery,
  usePauseWorkDayMutation,
  useResumeWorkDayMutation,
  useStartWorkDayMutation,
} from "@/lib/api/attendance.api";
import type { WorkDay } from "@/types/api";
import { useDuration } from "./use-duration";
import { intlLocale } from "@/lib/chat/format";

/** Worked minutes right now: the server value plus the time since it was fetched, while working. */
function useLiveMinutes(day: WorkDay | null | undefined, fetchedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  const ticking = day?.status === "working";
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [ticking]);
  if (!day) return 0;
  return ticking ? day.workedMinutes + Math.max(0, Math.floor((now - fetchedAt) / 60000)) : day.workedMinutes;
}

/**
 * "Start the working day" in the top bar: one click checks in (with the location when the browser allows it),
 * then it shows the worked time and offers a break or finishing the day with a short report.
 */
export function WorkDayWidget({ compact = false }: { compact?: boolean } = {}) {
  const t = useTranslations("attendance.widget");
  const locale = useLocale();
  const duration = useDuration();
  const { data, fulfilledTimeStamp, isLoading } = useGetMyWorkDayQuery(undefined, { pollingInterval: 5 * 60_000 });
  const [start, { isLoading: starting }] = useStartWorkDayMutation();
  const [pause, { isLoading: pausing }] = usePauseWorkDayMutation();
  const [resume, { isLoading: resuming }] = useResumeWorkDayMutation();
  const [end, { isLoading: ending }] = useEndWorkDayMutation();
  const [open, setOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [report, setReport] = useState("");
  const day = data?.today ?? null;
  const minutes = useLiveMinutes(day, fulfilledTimeStamp ?? 0);
  const busy = starting || pausing || resuming || ending;

  if (isLoading || !data) return null;

  const time = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—";

  const doStart = async () => {
    try {
      const pos = await currentPosition();
      const r = await start(pos ?? {}).unwrap();
      const late = r.today?.lateMinutes ?? 0;
      if (late > 0) toast.warning(t("startedLate", { time: duration(late) }));
      else toast.success(t("started"));
      setOpen(false);
    } catch {
      // errorToastMiddleware shows the reason
    }
  };
  const doEnd = async () => {
    try {
      const pos = await currentPosition(3000);
      await end({ report: report.trim() || undefined, ...(pos ? { latitude: pos.latitude, longitude: pos.longitude } : {}) }).unwrap();
      toast.success(t("ended"));
      setFinishing(false);
      setReport("");
      setOpen(false);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };
  const run = (fn: () => Promise<unknown>) => async () => {
    try {
      await fn();
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  // Not started today: a single call-to-action, no popover.
  if (!day) {
    return (
      <button
        type="button"
        onClick={doStart}
        disabled={busy}
        title={t("start")}
        aria-label={t("start")}
        className={cn(
          "flex items-center gap-1.5 rounded-md text-[13px] font-medium text-text-primary transition-colors hover:bg-fill disabled:opacity-60",
          compact ? "size-7 justify-center" : "h-8 border border-border-strong bg-surface px-2.5"
        )}
      >
        {starting ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3 text-success" fill="currentColor" />}
        {!compact && <span className="hidden sm:inline">{t("start")}</span>}
      </button>
    );
  }

  const dot = day.status === "working" ? "bg-success" : day.status === "paused" ? "bg-warning" : "bg-text-tertiary";
  const label = day.status === "paused" ? t("onBreak") : hoursMinutes(minutes);

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setFinishing(false); }}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={t("aria", { status: t(`status.${day.status}`) })}
            className={cn(
              "flex items-center gap-2 rounded-md text-[13px] text-text-primary transition-colors hover:bg-fill",
              compact ? "size-7 justify-center text-text-secondary" : "h-8 border border-border-subtle bg-surface pr-2.5 pl-2"
            )}
          />
        }
      >
        {compact ? (
          day.status === "working" ? <Pause className="size-3.5" /> : <Play className="size-3.5" />
        ) : (
          <>
            <span className={cn("size-2 rounded-full", dot, day.status === "working" && "animate-pulse")} />
            <span className="font-medium tabular-nums">{label}</span>
          </>
        )}
      </PopoverTrigger>
      <PopoverContent align={compact ? "start" : "end"} side={compact ? "top" : "bottom"} className="w-80 gap-3 p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-text-primary">{t(`status.${day.status}`)}</p>
          <span className="text-xs text-text-tertiary">
            {t("schedule", { from: data.schedule.workStart, to: data.schedule.workEnd })}
          </span>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            [t("startedAt"), time(day.startedAt)],
            [t("worked"), hoursMinutes(minutes)],
            [t("breaks"), hoursMinutes(day.breakMinutes)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-surface-elevated px-2 py-1.5">
              <dt className="text-[11px] text-text-tertiary">{k}</dt>
              <dd className="text-sm font-medium text-text-primary tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {day.lateMinutes > 0 && <p className="text-xs text-danger">{t("late", { time: duration(day.lateMinutes) })}</p>}
        {day.status === "finished" && day.endedAt && (
          <p className="text-xs text-text-secondary">{t("endedAt", { time: time(day.endedAt) })}</p>
        )}

        {finishing ? (
          <div className="space-y-2">
            <textarea
              aria-label={t("report")}
              placeholder={t("reportPlaceholder")}
              value={report}
              onChange={(e) => setReport(e.target.value)}
              rows={3}
              maxLength={2000}
              className="w-full rounded-md border border-border-strong bg-surface px-3 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFinishing(false)}>
                {t("cancel")}
              </Button>
              <Button type="button" size="sm" onClick={doEnd} disabled={busy}>
                {ending && <Loader2 className="size-3.5 animate-spin" />}
                {t("confirmEnd")}
              </Button>
            </div>
          </div>
        ) : day.status === "finished" ? (
          <Button type="button" variant="outline" size="sm" onClick={doStart} disabled={busy}>
            <Play className="size-3.5" />
            {t("continue")}
          </Button>
        ) : (
          <div className="flex gap-2">
            {day.status === "working" ? (
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={run(() => pause().unwrap())} disabled={busy}>
                <Coffee className="size-3.5" />
                {t("pause")}
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" className="flex-1" onClick={run(() => resume().unwrap())} disabled={busy}>
                <Play className="size-3.5" />
                {t("resume")}
              </Button>
            )}
            <Button type="button" variant="destructive" size="sm" className="flex-1" onClick={() => setFinishing(true)} disabled={busy}>
              <Square className="size-3" fill="currentColor" />
              {t("end")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
