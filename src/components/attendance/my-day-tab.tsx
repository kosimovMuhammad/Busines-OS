"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  currentPosition,
  useEndWorkDayMutation,
  useGetMyWorkDayQuery,
  usePauseWorkDayMutation,
  useResumeWorkDayMutation,
  useStartWorkDayMutation,
} from "@/lib/api/attendance.api";
import { intlLocale } from "@/lib/chat/format";

const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Design H39a, "My day": the worked time ticking in large digits with pause / finish on the left,
 * today's line against the schedule and what happened on the right.
 */
export function MyDayTab() {
  const t = useTranslations("attendance.myDay");
  const tw = useTranslations("attendance.widget");
  const locale = useLocale();
  const { data, fulfilledTimeStamp, isLoading } = useGetMyWorkDayQuery(undefined, { pollingInterval: 60_000 });
  const [start, { isLoading: starting }] = useStartWorkDayMutation();
  const [pause, { isLoading: pausing }] = usePauseWorkDayMutation();
  const [resume, { isLoading: resuming }] = useResumeWorkDayMutation();
  const [end, { isLoading: ending }] = useEndWorkDayMutation();
  const busy = starting || pausing || resuming || ending;

  const day = data?.today ?? null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (day?.status !== "working") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [day?.status]);

  if (isLoading || !data) return <Skeleton className="h-56 w-full rounded-[10px]" />;

  const time = (iso: string) => new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const seconds = day ? day.workedMinutes * 60 + (day.status === "working" ? Math.max(0, (now - (fulfilledTimeStamp ?? now)) / 1000) : 0) : 0;
  const clock = `${pad(seconds / 3600)}:${pad((seconds % 3600) / 60)}:${pad(seconds % 60)}`;

  // the day line: two hours either side of the schedule
  const schedFrom = toMinutes(data.schedule.workStart);
  const schedTo = toMinutes(data.schedule.workEnd);
  const lineFrom = Math.max(0, schedFrom - 60);
  const lineTo = Math.min(24 * 60, schedTo + 60);
  const span = Math.max(60, lineTo - lineFrom);
  const minuteOf = (iso: string) => {
    const d = new Date(iso);
    return d.getHours() * 60 + d.getMinutes();
  };
  const pct = (m: number) => `${Math.min(100, Math.max(0, ((m - lineFrom) / span) * 100))}%`;
  const ticks: number[] = [];
  for (let m = Math.ceil(lineFrom / 120) * 120; m <= lineTo; m += 120) ticks.push(m);
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const segEnd = day ? (day.endedAt ? minuteOf(day.endedAt) : day.pausedAt ? minuteOf(day.pausedAt) : nowMin) : 0;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast.success(done);
    } catch {
      // errorToastMiddleware shows the reason
    }
  };

  const events: { at: string; label: string; note?: string }[] = [];
  if (day) {
    events.push({ at: day.startedAt, label: t("events.start"), note: day.lateMinutes > 0 ? t("late", { minutes: day.lateMinutes }) : undefined });
    if (day.pausedAt) events.push({ at: day.pausedAt, label: t("events.pause") });
    if (day.endedAt) events.push({ at: day.endedAt, label: t("events.end"), note: day.report ?? undefined });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="rounded-[10px] border border-border-subtle bg-surface p-5">
        <p className="flex items-center gap-1.5 text-[12px] text-text-secondary">
          <span className={cn("size-2 rounded-full", day?.status === "working" ? "bg-success" : day?.status === "paused" ? "bg-warning" : "bg-text-faint")} />
          {day ? tw(`status.${day.status}`) : t("notStarted")}
        </p>
        <p className="mt-2 text-[44px] leading-none font-semibold tracking-[-0.02em] text-text-primary tabular-nums">{clock}</p>
        <p className="mt-2 text-[12px] text-text-secondary">
          {day
            ? t("line", { start: time(day.startedAt), from: data.schedule.workStart, to: data.schedule.workEnd, pause: day.breakMinutes })
            : t("schedule", { from: data.schedule.workStart, to: data.schedule.workEnd })}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!day ? (
            <Button type="button" disabled={busy} onClick={() => run(async () => start((await currentPosition()) ?? {}).unwrap(), tw("started"))}>
              {starting ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {tw("start")}
            </Button>
          ) : day.status === "finished" ? (
            <p className="text-[13px] text-text-secondary">{t("finished")}</p>
          ) : (
            <>
              {day.status === "working" ? (
                <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => pause().unwrap(), t("paused"))}>
                  <Pause className="size-4" />
                  {t("pause")}
                </Button>
              ) : (
                <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => resume().unwrap(), t("resumed"))}>
                  <Play className="size-4" />
                  {t("resume")}
                </Button>
              )}
              <Button type="button" variant="outline" className="text-danger" disabled={busy} onClick={() => run(() => end({}).unwrap(), tw("ended"))}>
                <Square className="size-3.5" />
                {t("finish")}
              </Button>
            </>
          )}
        </div>
      </section>

      <section className="rounded-[10px] border border-border-subtle bg-surface p-5">
        <h3 className="text-[13px] font-semibold text-text-primary">{t("today")}</h3>
        <div className="relative mt-4 h-7 rounded-md bg-fill">
          {/* the schedule, then the worked stretch over it */}
          <span className="absolute inset-y-0 rounded-md bg-border-subtle/60" style={{ left: pct(schedFrom), right: `calc(100% - ${pct(schedTo)})` }} />
          {day && (
            <span
              className="absolute inset-y-1 rounded-[4px] bg-accent-primary"
              style={{ left: pct(minuteOf(day.startedAt)), width: `calc(${pct(segEnd)} - ${pct(minuteOf(day.startedAt))})` }}
            />
          )}
        </div>
        <div className="relative mt-1 h-4 text-[11px] text-text-tertiary tabular-nums">
          {ticks.map((m) => (
            <span key={m} className="absolute -translate-x-1/2" style={{ left: pct(m) }}>
              {pad(m / 60)}:00
            </span>
          ))}
        </div>
        {events.length === 0 ? (
          <p className="mt-4 text-[13px] text-text-tertiary">{t("noEvents")}</p>
        ) : (
          <ul className="mt-4 divide-y divide-border-soft">
            {events.map((e) => (
              <li key={e.label} className="flex items-baseline gap-4 py-2 text-[13px]">
                <span className="w-12 shrink-0 font-medium text-text-primary tabular-nums">{time(e.at)}</span>
                <span className="text-text-primary">{e.label}</span>
                {e.note && <span className="ml-auto truncate text-[12px] text-text-secondary">{e.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
