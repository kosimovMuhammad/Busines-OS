"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Square } from "lucide-react";
import { useGetActiveTimeEntryQuery, useStopTimerMutation } from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";

export function formatElapsed(startedAt: string, now: number) {
  const totalSec = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/** Design D18c: the running timer as a box on the task card (hh:mm:ss, ticking). */
export function RunningTimerBox({ onStop, disabled }: { onStop: () => void; disabled?: boolean }) {
  const t = useTranslations("pages.tasks.detail");
  const { data: activeEntry } = useGetActiveTimeEntryQuery(undefined, { pollingInterval: 30000 });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!activeEntry) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [activeEntry]);
  if (!activeEntry) return null;
  const since = new Date(activeEntry.startedAt);
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-acc-300 bg-selected px-4 py-3">
      <span className="size-2 shrink-0 animate-pulse rounded-full bg-danger" />
      <div className="min-w-0 flex-1">
        <p className="text-[24px] leading-none font-semibold text-selected-ink tabular-nums">{formatElapsed(activeEntry.startedAt, now)}</p>
        <p className="mt-1 text-[11px] text-selected-ink/80">
          {t("runningSince", { time: `${String(since.getHours()).padStart(2, "0")}:${String(since.getMinutes()).padStart(2, "0")}` })}
        </p>
      </div>
      <button
        type="button"
        onClick={onStop}
        disabled={disabled}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-acc-300 bg-surface px-2.5 text-[13px] font-medium text-text-primary hover:bg-fill disabled:opacity-50"
      >
        <Square className="size-3" fill="currentColor" />
        {t("stopTimer")}
      </button>
    </div>
  );
}

export function ActiveTimerWidget() {
  const t = useTranslations("pages.tasks.detail");
  const { data: activeEntry } = useGetActiveTimeEntryQuery(undefined, {
    pollingInterval: 30000,
  });
  const [stopTimer, { isLoading }] = useStopTimerMutation();
  const canMutate = useCanMutate("tasks", "update");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!activeEntry) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [activeEntry]);

  if (!activeEntry) return null;

  return (
    <div className="flex h-8 items-center gap-2 rounded-md bg-selected pr-1.5 pl-2.5 text-[13px] text-selected-ink">
      <span className="size-1.5 rounded-full bg-danger" />
      <span className="max-w-40 truncate">
        {activeEntry.taskTitle}
      </span>
      <span className="font-medium tabular-nums">
        {formatElapsed(activeEntry.startedAt, now)}
      </span>
      <button
        type="button"
        onClick={() => stopTimer(activeEntry.taskId)}
        disabled={isLoading || !canMutate}
        className="flex size-5 items-center justify-center rounded text-selected-ink transition-colors hover:bg-acc-200 disabled:opacity-50"
        aria-label={t("stopTimer")}
      >
        <Square className="size-2.5" fill="currentColor" />
      </button>
    </div>
  );
}
