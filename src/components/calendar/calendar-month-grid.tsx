"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
  format,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Meeting } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

export function CalendarMonthGrid({
  month,
  onMonthChange,
  meetings,
  onDayClick,
  onMeetingClick,
  viewSwitch,
}: {
  month: Date;
  onMonthChange: (date: Date) => void;
  meetings: Meeting[];
  onDayClick: (date: Date) => void;
  onMeetingClick: (meeting: Meeting) => void;
  viewSwitch?: React.ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("pages.calendar");

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const monthFormatter = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
  });
  const weekdayFormatter = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
  });
  const weekdayLabels = Array.from({ length: 7 }, (_, i) =>
    weekdayFormatter.format(new Date(2024, 0, 1 + i)),
  );

  const meetingsByDay = (day: Date) =>
    meetings.filter((m) => isSameDay(new Date(m.startAt), day));

  return (
    <div className="space-y-3">
      {/* design D19a: toolbar above the card */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 className="mr-2 text-[20px] font-semibold tracking-[-0.01em] text-text-primary capitalize">
            {monthFormatter.format(month)}
          </h2>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t("previousMonth")}
              onClick={() => onMonthChange(subMonths(month, 1))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onMonthChange(new Date())}
            >
              {t("today")}
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t("nextMonth")}
              onClick={() => onMonthChange(addMonths(month, 1))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
        {viewSwitch}
      </div>
      <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
        <div className="grid grid-cols-7 gap-px bg-border-subtle">
          {weekdayLabels.map((label) => (
            <div
              key={label}
              className="bg-surface px-2 py-1.5 text-left text-[11px] font-medium text-text-tertiary capitalize"
            >
              {label}
            </div>
          ))}
          {days.map((day) => {
            const dayMeetings = meetingsByDay(day);
            const inMonth = isSameMonth(day, month);
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={day.toISOString()}
                role="button"
                tabIndex={0}
                onClick={() => onDayClick(day)}
                onKeyDown={(e) => e.key === "Enter" && onDayClick(day)}
                className={cn(
                  "flex min-h-28 cursor-pointer flex-col items-start gap-1 bg-surface p-1.5 text-left transition-colors hover:bg-fill",
                  !inMonth && "bg-background [&>span]:text-text-faint",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-[4px] px-1 text-[11px] tabular-nums",
                    isToday
                      ? "bg-accent-primary text-primary-foreground"
                      : "text-text-secondary",
                  )}
                >
                  {day.getDate()}
                </span>
                <div className="flex w-full flex-col gap-0.5">
                  {dayMeetings.slice(0, 3).map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMeetingClick(m);
                      }}
                      className={cn(
                        "w-full truncate rounded-[4px] border-l-2 px-1.5 py-0.5 text-left text-[11px] font-medium transition-colors",
                        m.status === "Cancelled"
                          ? "border-border-strong bg-fill text-text-tertiary line-through"
                          : m.status === "Completed"
                            ? "border-border-strong bg-fill text-text-secondary"
                            : "border-accent-primary bg-selected text-selected-ink hover:bg-acc-200",
                      )}
                    >
                      {format(new Date(m.startAt), "HH:mm")} {m.title}
                    </button>
                  ))}
                  {dayMeetings.length > 3 && (
                    <span className="text-[11px] text-text-tertiary">
                      +{dayMeetings.length - 3}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
