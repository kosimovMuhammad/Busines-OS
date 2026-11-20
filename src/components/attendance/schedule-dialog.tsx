"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUpdateWorkScheduleMutation } from "@/lib/api/attendance.api";
import type { WorkSchedule } from "@/types/api";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

/** Owner/Admin: working hours, working weekdays and the grace period before someone counts as late. */
export function ScheduleDialog({
  open,
  onOpenChange,
  schedule,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: WorkSchedule;
}) {
  const t = useTranslations("attendance.schedule");
  const [form, setForm] = useState(schedule);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setForm(schedule);
  }
  const [save, { isLoading }] = useUpdateWorkScheduleMutation();
  const valid = form.workStart < form.workEnd && form.workDays.length > 0 && form.lateGraceMinutes >= 0 && form.lateGraceMinutes <= 240;

  const toggleDay = (d: number) =>
    setForm((f) => ({ ...f, workDays: f.workDays.includes(d) ? f.workDays.filter((x) => x !== d) : [...f.workDays, d].sort() }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    try {
      await save({ workStart: form.workStart, workEnd: form.workEnd, workDays: form.workDays, lateGraceMinutes: form.lateGraceMinutes }).unwrap();
      toast.success(t("saved"));
      onOpenChange(false);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("subtitle", { tz: schedule.timezone })}</DialogDescription>
        </DialogHeader>
        <form id="schedule-form" onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">{t("start")}</span>
              <input type="time" aria-label={t("start")} value={form.workStart} onChange={(e) => setForm({ ...form, workStart: e.target.value })} className={inputClass} />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">{t("end")}</span>
              <input type="time" aria-label={t("end")} value={form.workEnd} onChange={(e) => setForm({ ...form, workEnd: e.target.value })} className={inputClass} />
            </label>
          </div>
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">{t("days")}</span>
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                const on = form.workDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(d)}
                    className={cn(
                      "h-9 w-11 rounded-lg border text-xs font-medium transition-colors",
                      on ? "border-accent-primary bg-accent-primary text-white" : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-elevated"
                    )}
                  >
                    {t(`weekdays.${d}`)}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">{t("grace")}</span>
            <input
              inputMode="numeric"
              aria-label={t("grace")}
              value={String(form.lateGraceMinutes)}
              onChange={(e) => setForm({ ...form, lateGraceMinutes: Number(e.target.value.replace(/\D/g, "") || 0) })}
              className={inputClass}
            />
            <span className="block text-xs text-text-tertiary">{t("graceHint")}</span>
          </label>
          {!valid && <p className="text-xs text-danger">{t("invalid")}</p>}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="schedule-form" disabled={!valid || isLoading}>
            {isLoading && <Loader2 className="size-3.5 animate-spin" />}
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
