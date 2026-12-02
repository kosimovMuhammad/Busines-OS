"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  addDays,
  addWeeks,
  format,
  isSameDay,
  isWeekend,
  startOfWeek,
  subWeeks,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { intlLocale } from "@/lib/chat/format";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/types/api";

// Working hours by default; the range grows to show any meeting outside them.
const DAY_START = 8;
const DAY_END = 20;
const HOUR_PX = 48;

/** Nexus OS week view: hours down the left, one column per day, meetings as blocks sized by duration. */
export function CalendarWeekGrid({
  date,
  onDateChange,
  meetings,
  onSlotClick,
  onMeetingClick,
  viewSwitch,
}: {
  date: Date;
  onDateChange: (date: Date) => void;
  meetings: Meeting[];
  onSlotClick: (date: Date) => void;
  onMeetingClick: (meeting: Meeting) => void;
  viewSwitch?: React.ReactNode;
}) {
  const locale = intlLocale(useLocale());
  const t = useTranslations("pages.calendar");
  const weekStart = startOfWeek(date, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd = addDays(weekStart, 7);
  const inWeek = meetings.filter((m) => {
    const d = new Date(m.startAt);
    return d >= weekStart && d < weekEnd;
  });
  const FIRST_HOUR = Math.min(
    DAY_START,
    ...inWeek.map((m) => new Date(m.startAt).getHours()),
  );
  const LAST_HOUR = Math.max(
    DAY_END,
    ...inWeek.map((m) => {
      const e = new Date(m.endAt);
      return Math.min(24, e.getHours() + (e.getMinutes() ? 1 : 0) || 24);
    }),
  );
  const hours = Array.from(
    { length: LAST_HOUR - FIRST_HOUR },
    (_, i) => FIRST_HOUR + i,
  );
  const today = new Date();

  const dayFmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
  });
  const rangeFmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const title = `${days[0].getDate()} – ${rangeFmt.format(days[6])}`;

  const place = (m: Meeting) => {
    const start = new Date(m.startAt);
    const end = new Date(m.endAt);
    const from = Math.max(
      start.getHours() * 60 + start.getMinutes(),
      FIRST_HOUR * 60,
    );
    const to = Math.min(
      end.getHours() * 60 + end.getMinutes() || 24 * 60,
      LAST_HOUR * 60,
    );
    const top = ((from - FIRST_HOUR * 60) / 60) * HOUR_PX;
    const height = Math.max(22, ((to - from) / 60) * HOUR_PX - 2);
    return {
      top,
      height,
      outside: to <= FIRST_HOUR * 60 || from >= LAST_HOUR * 60,
    };
  };

  return (
    <div className="space-y-3">
      {/* design D19a: toolbar above the card */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 className="mr-2 text-[20px] font-semibold tracking-[-0.01em] text-text-primary">
            {title}
          </h2>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("previousWeek")}
            onClick={() => onDateChange(subWeeks(date, 1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onDateChange(new Date())}
          >
            {t("today")}
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("nextWeek")}
            onClick={() => onDateChange(addWeeks(date, 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        {viewSwitch}
      </div>
      <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            {/* day headers */}
            <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-border-subtle">
              <div />
              {days.map((d) => {
                const isToday = isSameDay(d, today);
                return (
                  <div
                    key={d.toISOString()}
                    className={cn(
                      "flex h-9 items-center justify-center border-l border-border-subtle",
                      isWeekend(d) && "bg-fill/50",
                    )}
                  >
                    <span
                      className={cn(
                        "rounded-[5px] px-1.5 py-0.5 text-[12px] capitalize tabular-nums",
                        isToday
                          ? "bg-accent-primary font-semibold text-primary-foreground"
                          : "text-text-secondary",
                      )}
                    >
                      {dayFmt.format(d)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* hour rows + meetings */}
            <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))]">
              <div>
                {hours.map((h) => (
                  <div
                    key={h}
                    className="relative text-right"
                    style={{ height: HOUR_PX }}
                  >
                    <span className="absolute -top-2 right-2 text-[11px] text-text-tertiary tabular-nums">
                      {h > FIRST_HOUR && `${String(h).padStart(2, "0")}:00`}
                    </span>
                  </div>
                ))}
              </div>
              {days.map((d) => {
                const dayMeetings = meetings.filter((m) =>
                  isSameDay(new Date(m.startAt), d),
                );
                return (
                  <div
                    key={d.toISOString()}
                    className={cn(
                      "relative border-l border-border-subtle",
                      isWeekend(d) && "bg-fill/50",
                    )}
                  >
                    {hours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        aria-label={`${format(d, "dd.MM")} ${String(h).padStart(2, "0")}:00`}
                        onClick={() => {
                          const slot = new Date(d);
                          slot.setHours(h, 0, 0, 0);
                          onSlotClick(slot);
                        }}
                        className="block w-full border-b border-border-soft transition-colors hover:bg-fill"
                        style={{ height: HOUR_PX }}
                      />
                    ))}
                    {dayMeetings.map((m) => {
                      const { top, height, outside } = place(m);
                      if (outside) return null;
                      const cancelled = m.status === "Cancelled";
                      const done = m.status === "Completed";
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onMeetingClick(m)}
                          className={cn(
                            "absolute inset-x-1 overflow-hidden rounded-[5px] border-l-2 px-1.5 py-1 text-left text-[11px] leading-tight transition-colors",
                            cancelled
                              ? "border-border-strong bg-fill text-text-tertiary line-through"
                              : done
                                ? "border-border-strong bg-fill text-text-secondary"
                                : "border-accent-primary bg-selected text-selected-ink hover:bg-acc-200",
                          )}
                          style={{ top, height }}
                        >
                          <span className="block truncate font-semibold">
                            {m.title}
                          </span>
                          <span className="block truncate opacity-80">
                            {format(new Date(m.startAt), "HH:mm")}–
                            {format(new Date(m.endAt), "HH:mm")}
                            {m.location ? ` · ${m.location}` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
