"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useUpdateWorkScheduleMutation } from "@/lib/api/attendance.api";
import type { WorkSchedule } from "@/types/api";

const input =
  "h-8 rounded-md border border-border-strong bg-surface px-2 text-[13px] text-text-primary tabular-nums focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none disabled:opacity-50";

/**
 * Design H39c, "Schedule": each weekday on or off with the working hours, the lateness rule on the right.
 * The company has one start and end time, so the hours are edited once and shown on every working day.
 */
export function ScheduleTab({ schedule, canEdit }: { schedule: WorkSchedule; canEdit: boolean }) {
  const t = useTranslations("attendance.schedule");
  const [form, setForm] = useState(schedule);
  const [save, { isLoading }] = useUpdateWorkScheduleMutation();
  const valid = form.workStart < form.workEnd && form.workDays.length > 0 && form.lateGraceMinutes >= 0 && form.lateGraceMinutes <= 240;
  const dirty = JSON.stringify(form) !== JSON.stringify(schedule);

  const toggleDay = (d: number) =>
    setForm((f) => ({ ...f, workDays: f.workDays.includes(d) ? f.workDays.filter((x) => x !== d) : [...f.workDays, d].sort() }));

  const submit = async () => {
    if (!valid) return;
    try {
      await save({ workStart: form.workStart, workEnd: form.workEnd, workDays: form.workDays, lateGraceMinutes: form.lateGraceMinutes }).unwrap();
      toast.success(t("saved"));
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-[10px] border border-border-subtle bg-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-[13px] font-semibold text-text-primary">{t("title")}</h3>
            <span className="text-[12px] text-text-tertiary">{t("subtitle", { tz: schedule.timezone })}</span>
          </div>
          <ul className="space-y-2">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const on = form.workDays.includes(d);
              return (
                <li key={d} className="grid grid-cols-[7rem_auto_1fr] items-center gap-3 text-[13px]">
                  <span className="text-text-primary">{t(`weekdaysLong.${d}`)}</span>
                  <Switch checked={on} disabled={!canEdit} onCheckedChange={() => toggleDay(d)} aria-label={t(`weekdaysLong.${d}`)} />
                  {on ? (
                    <span className="flex items-center gap-2">
                      <input type="time" aria-label={t("start")} value={form.workStart} disabled={!canEdit} onChange={(e) => setForm({ ...form, workStart: e.target.value })} className={input} />
                      <span className="text-text-tertiary">—</span>
                      <input type="time" aria-label={t("end")} value={form.workEnd} disabled={!canEdit} onChange={(e) => setForm({ ...form, workEnd: e.target.value })} className={input} />
                    </span>
                  ) : (
                    <span className="text-text-tertiary">{t("dayOff")}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-[10px] border border-border-subtle bg-surface p-5">
          <h3 className="mb-3 text-[13px] font-semibold text-text-primary">{t("rules")}</h3>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-text-secondary">{t("grace")}</span>
            <input
              inputMode="numeric"
              aria-label={t("grace")}
              value={String(form.lateGraceMinutes)}
              disabled={!canEdit}
              onChange={(e) => setForm({ ...form, lateGraceMinutes: Number(e.target.value.replace(/\D/g, "") || 0) })}
              className={`${input} w-full`}
            />
            <span className="block text-[12px] text-text-tertiary">{t("graceHint")}</span>
          </label>
          {!valid && <p className="mt-3 text-[12px] text-danger">{t("invalid")}</p>}
        </section>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <Button type="button" onClick={submit} disabled={!valid || !dirty || isLoading}>
            {isLoading && <Loader2 className="size-3.5 animate-spin" />}
            {t("saveSchedule")}
          </Button>
        </div>
      )}
    </div>
  );
}
