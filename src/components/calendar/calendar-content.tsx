"use client";

import { useOpenOnNew } from "@/lib/hooks/useOpenOnNew";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek } from "date-fns";
import { cn } from "@/lib/utils";
import { CalendarWeekGrid } from "./calendar-week-grid";
import { useGetMeetingsQuery } from "@/lib/api/calendar.api";
import { CalendarFilters } from "./calendar-filters";
import { CalendarMonthGrid } from "./calendar-month-grid";
import { MeetingFormSheet } from "./meeting-form-sheet";
import { DeleteMeetingDialog } from "./delete-meeting-dialog";
import { GoogleCalendarCard } from "./google-calendar-card";
import type { Meeting } from "@/types/api";

export function CalendarContent() {
  const t = useTranslations("pages.calendar");
  const [month, setMonth] = useState(() => new Date());
  const [view, setView] = useState<"week" | "month">("week");
  const [organizerId, setOrganizerId] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  useOpenOnNew(() => setSheetOpen(true));
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [defaultStartAt, setDefaultStartAt] = useState<Date | undefined>();
  const [deletingMeeting, setDeletingMeeting] = useState<Meeting | null>(null);

  const gridStart = startOfWeek(view === "week" ? month : startOfMonth(month), {
    weekStartsOn: 1,
  });
  const gridEnd = endOfWeek(view === "week" ? month : endOfMonth(month), {
    weekStartsOn: 1,
  });

  const viewSwitch = (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="flex rounded-md bg-fill p-0.5"
        role="tablist"
        aria-label={t("view")}
      >
        {(["week", "month"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn(
              "h-6 rounded-[5px] px-2.5 text-[12px] transition-colors",
              view === v
                ? "bg-surface font-medium text-text-primary shadow-sm"
                : "text-text-secondary hover:text-text-primary",
            )}
          >
            {t(v)}
          </button>
        ))}
      </div>
      <CalendarFilters
        organizerId={organizerId}
        onOrganizerIdChange={setOrganizerId}
        onCreate={() => {
          setEditingMeeting(null);
          setDefaultStartAt(undefined);
          setSheetOpen(true);
        }}
      />
    </div>
  );

  const { data: meetings } = useGetMeetingsQuery({
    from: gridStart.toISOString(),
    to: gridEnd.toISOString(),
    organizerId: organizerId || undefined,
  });

  return (
    <div className="space-y-4">
      <GoogleCalendarCard />

      {view === "week" ? (
        <CalendarWeekGrid
          date={month}
          onDateChange={setMonth}
          meetings={meetings ?? []}
          viewSwitch={viewSwitch}
          onSlotClick={(slot) => {
            setEditingMeeting(null);
            setDefaultStartAt(slot);
            setSheetOpen(true);
          }}
          onMeetingClick={(meeting) => {
            setEditingMeeting(meeting);
            setSheetOpen(true);
          }}
        />
      ) : (
        <CalendarMonthGrid
          month={month}
          onMonthChange={setMonth}
          viewSwitch={viewSwitch}
          meetings={meetings ?? []}
          onDayClick={(day) => {
            setEditingMeeting(null);
            setDefaultStartAt(day);
            setSheetOpen(true);
          }}
          onMeetingClick={(meeting) => {
            setEditingMeeting(meeting);
            setSheetOpen(true);
          }}
        />
      )}

      <MeetingFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        meeting={editingMeeting}
        defaultStartAt={defaultStartAt}
        onDelete={
          editingMeeting
            ? () => {
                setDeletingMeeting(editingMeeting);
                setSheetOpen(false);
              }
            : undefined
        }
      />

      <DeleteMeetingDialog
        meeting={deletingMeeting}
        onOpenChange={(open) => !open && setDeletingMeeting(null)}
      />
    </div>
  );
}
