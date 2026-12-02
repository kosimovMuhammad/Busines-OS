"use client";

import { useSearchParams } from "next/navigation";
import { Fragment, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Medal,
  TriangleAlert,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency, initials } from "@/lib/utils";
import { useRole } from "@/lib/hooks/useRole";
import {
  hoursMinutes,
  useGetAttendanceQuery,
  useGetSalesRatingQuery,
  useGetWorkScheduleQuery,
} from "@/lib/api/attendance.api";
import type { AttendanceSummary, SalesRatingRow, WorkDay } from "@/types/api";
import { useDuration } from "./use-duration";
import { PageHeader } from "@/components/layout/page-header";
import { intlLocale } from "@/lib/chat/format";
import { MyDayTab } from "./my-day-tab";
import { ScheduleTab } from "./schedule-tab";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** First and last day of the month `offset` months from now, as yyyy-MM-dd. */
export function monthRange(offset: number, today = new Date()) {
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const last = new Date(today.getFullYear(), today.getMonth() + offset + 1, 0);
  return { from: iso(first), to: iso(last), first };
}

function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-primary/10 text-xs font-semibold text-accent-text",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

function DaysList({ days }: { days: WorkDay[] }) {
  const t = useTranslations("attendance.team");
  const locale = useLocale();
  const duration = useDuration();
  const time = (v: string | null) =>
    v
      ? new Intl.DateTimeFormat(intlLocale(locale), {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(v))
      : "…";
  const date = (d: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(new Date(`${d}T12:00:00`));
  if (days.length === 0)
    return (
      <p className="px-4 py-3 text-xs text-text-tertiary">{t("noDays")}</p>
    );
  return (
    <ul className="divide-y divide-border-subtle">
      {days.map((d) => (
        <li
          key={d.id}
          className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1 px-4 py-2.5 text-xs sm:grid-cols-[8rem_8rem_5rem_1fr]"
        >
          <span className="font-medium text-text-primary">{date(d.date)}</span>
          <span className="text-text-secondary tabular-nums">
            {time(d.startedAt)} –{" "}
            {d.status === "finished"
              ? time(d.endedAt)
              : t(`status.${d.status}`)}
          </span>
          <span className="text-text-secondary tabular-nums">
            {hoursMinutes(d.workedMinutes)}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {d.lateMinutes > 0 && (
              <span className="rounded-md bg-danger-bg px-1.5 py-0.5 text-danger">
                {t("lateBy", { time: duration(d.lateMinutes) })}
              </span>
            )}
            {d.breakMinutes > 0 && (
              <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-text-secondary">
                {t("breakOf", { time: hoursMinutes(d.breakMinutes) })}
              </span>
            )}
            {d.autoClosed && (
              <span className="rounded-md bg-warning-bg px-1.5 py-0.5 text-warning">
                {t("autoClosed")}
              </span>
            )}
            {d.startLatitude != null && d.startLongitude != null && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${d.startLatitude}&mlon=${d.startLongitude}#map=17/${d.startLatitude}/${d.startLongitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-accent-text hover:underline"
              >
                <MapPin className="size-3" />
                {t("location")}
              </a>
            )}
            {d.report && (
              <span className="basis-full text-text-secondary">
                «{d.report}»
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TeamTab({ from, to }: { from: string; to: string }) {
  const t = useTranslations("attendance.team");
  const { data, isLoading, isError, refetch } = useGetAttendanceQuery({
    from,
    to,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const duration = useDuration();
  const daysByUser = useMemo(() => {
    const m = new Map<string, WorkDay[]>();
    for (const d of data?.days ?? [])
      m.set(d.userId, [...(m.get(d.userId) ?? []), d]);
    return m;
  }, [data]);

  if (isLoading) return <Skeleton className="h-64 w-full rounded-[10px]" />;
  if (isError || !data)
    return (
      <p className="text-sm text-text-secondary">
        {t("loadError")}{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="text-accent-text hover:underline"
        >
          {t("retry")}
        </button>
      </p>
    );

  const row = (p: AttendanceSummary) => {
    const open = openId === p.userId;
    return (
      <Fragment key={p.userId}>
        <tr
          className="cursor-pointer border-b border-border-subtle hover:bg-surface-elevated/50"
          onClick={() => setOpenId(open ? null : p.userId)}
          aria-expanded={open}
        >
          <td className="px-4 py-3">
            <span className="flex items-center gap-2.5">
              <ChevronDown
                className={cn(
                  "size-3.5 text-text-tertiary transition-transform",
                  !open && "-rotate-90",
                )}
              />
              <Avatar name={p.userName} />
              <span className="font-medium text-text-primary">
                {p.userName}
              </span>
              {p.workingNow && (
                <span
                  className="size-2 rounded-full bg-success"
                  title={t("workingNow")}
                />
              )}
            </span>
          </td>
          <td className="px-4 py-3 tabular-nums text-text-secondary">
            {t("daysOf", { worked: p.daysWorked, expected: p.expectedDays })}
          </td>
          <td
            className={cn(
              "px-4 py-3 tabular-nums",
              p.missedDays > 0 ? "text-danger" : "text-text-tertiary",
            )}
          >
            {p.missedDays || "—"}
          </td>
          <td className="px-4 py-3 tabular-nums text-text-primary">
            {hoursMinutes(p.workedMinutes)}
          </td>
          <td
            className={cn(
              "px-4 py-3 tabular-nums",
              p.lateDays > 0 ? "text-danger" : "text-text-tertiary",
            )}
          >
            {p.lateDays > 0
              ? t("lateSummary", {
                  days: p.lateDays,
                  time: duration(p.lateMinutes),
                })
              : "—"}
          </td>
          <td className="px-4 py-3 tabular-nums text-text-secondary">
            {p.averageStart ?? "—"}
          </td>
        </tr>
        {open && (
          <tr className="border-b border-border-subtle bg-surface-elevated/30">
            <td colSpan={6}>
              {p.autoClosedDays > 0 && (
                <p className="flex items-center gap-1.5 px-4 pt-3 text-xs text-warning">
                  <TriangleAlert className="size-3.5" />
                  {t("forgotHint", { count: p.autoClosedDays })}
                </p>
              )}
              <DaysList days={daysByUser.get(p.userId) ?? []} />
            </td>
          </tr>
        )}
      </Fragment>
    );
  };

  return (
    <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-left text-xs text-text-tertiary">
            <th className="px-4 py-3 font-normal">{t("columns.person")}</th>
            <th className="px-4 py-3 font-normal">{t("columns.days")}</th>
            <th className="px-4 py-3 font-normal">{t("columns.missed")}</th>
            <th className="px-4 py-3 font-normal">{t("columns.hours")}</th>
            <th className="px-4 py-3 font-normal">{t("columns.late")}</th>
            <th className="px-4 py-3 font-normal">{t("columns.avgStart")}</th>
          </tr>
        </thead>
        <tbody>{data.people.map(row)}</tbody>
      </table>
    </div>
  );
}

const MEDALS = ["text-[#d4a017]", "text-[#9ca3af]", "text-[#b87333]"];

function RatingTab({ from, to }: { from: string; to: string }) {
  const t = useTranslations("attendance.rating");
  const locale = useLocale();
  const { data, isLoading, isError, refetch } = useGetSalesRatingQuery({
    from,
    to,
  });

  if (isLoading) return <Skeleton className="h-64 w-full rounded-[10px]" />;
  if (isError || !data)
    return (
      <p className="text-sm text-text-secondary">
        {t("loadError")}{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="text-accent-text hover:underline"
        >
          {t("retry")}
        </button>
      </p>
    );

  const money = (v: number) => formatCurrency(v, data.currency, locale);
  const podium = data.rows.filter((r) => r.wonValue > 0).slice(0, 3);
  const cell = "px-3 py-3 tabular-nums";

  return (
    <div className="space-y-4">
      {podium.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {podium.map((r: SalesRatingRow) => (
            <div
              key={r.userId}
              className="flex items-center gap-3 rounded-[10px] border border-border-subtle bg-surface p-4"
            >
              <Medal className={cn("size-7 shrink-0", MEDALS[r.rank - 1])} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text-primary">
                  {r.userName}
                </p>
                <p className="text-lg font-bold text-text-primary tabular-nums">
                  {money(r.wonValue)}
                </p>
                <p className="text-xs text-text-tertiary">
                  {t("wonDeals", { count: r.wonCount })}
                  {r.conversionPercent != null &&
                    ` · ${t("conversionShort", { value: r.conversionPercent })}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-[10px] border border-dashed border-border-subtle px-4 py-6 text-center text-sm text-text-secondary">
          {t("noWins")}
        </p>
      )}

      <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-left text-xs text-text-tertiary">
              <th className="px-3 py-3 font-normal">#</th>
              <th className="px-3 py-3 font-normal">{t("columns.person")}</th>
              <th className="px-3 py-3 text-right font-normal">
                {t("columns.wonValue")}
              </th>
              <th className="px-3 py-3 font-normal">{t("columns.won")}</th>
              <th className="px-3 py-3 font-normal">
                {t("columns.conversion")}
              </th>
              <th className="px-3 py-3 font-normal">{t("columns.newDeals")}</th>
              <th className="px-3 py-3 font-normal">{t("columns.tasks")}</th>
              <th className="px-3 py-3 font-normal">{t("columns.messages")}</th>
              <th className="px-3 py-3 font-normal">{t("columns.hours")}</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr
                key={r.userId}
                className="border-b border-border-subtle last:border-0"
              >
                <td className={cn(cell, "text-text-tertiary")}>{r.rank}</td>
                <td className="px-3 py-3">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={r.userName} className="size-7" />
                    <span className="font-medium text-text-primary">
                      {r.userName}
                    </span>
                  </span>
                </td>
                <td
                  className={cn(
                    cell,
                    "text-right font-medium text-text-primary",
                  )}
                >
                  {r.wonValue > 0 ? money(r.wonValue) : "—"}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.wonCount}
                  {r.lostCount > 0 && (
                    <span className="text-text-tertiary">
                      {" "}
                      / {t("lost", { count: r.lostCount })}
                    </span>
                  )}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.conversionPercent != null
                    ? `${r.conversionPercent}%`
                    : "—"}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.newDeals}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.tasksDone}
                  {r.tasksOverdue > 0 && (
                    <span className="text-danger">
                      {" "}
                      · {t("overdue", { count: r.tasksOverdue })}
                    </span>
                  )}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.messagesSent}
                </td>
                <td className={cn(cell, "text-text-secondary")}>
                  {r.workedMinutes > 0 || r.lateDays > 0
                    ? hoursMinutes(r.workedMinutes)
                    : "—"}
                  {r.lateDays > 0 && (
                    <span className="text-danger">
                      {" "}
                      · {t("late", { count: r.lateDays })}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-tertiary">{t("hint")}</p>
    </div>
  );
}

/** Attendance of the team (who came when, hours, lateness) and the sales leaderboard, for one month. */
export function AttendanceContent() {
  const t = useTranslations("attendance");
  const locale = useLocale();
  const { role } = useRole();
  const [offset, setOffset] = useState(0);
  // the Analytics summary links straight to the rating (?tab=rating)
  const initialTab = useSearchParams()?.get("tab");
  const { from, to, first } = monthRange(offset);
  const { data: schedule } = useGetWorkScheduleQuery();
  const canEditSchedule = role === "Owner" || role === "Admin";
  const month = new Intl.DateTimeFormat(intlLocale(locale), {
    month: "long",
    year: "numeric",
  }).format(first);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        subtitle={
          schedule
            ? t("scheduleLine", {
                from: schedule.workStart,
                to: schedule.workEnd,
                days: schedule.workDays
                  .map((d) => t(`schedule.weekdays.${d}`))
                  .join(", "),
              })
            : undefined
        }
        actions={
          <>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface p-0.5">
                <button
                  type="button"
                  aria-label={t("prevMonth")}
                  onClick={() => setOffset((o) => o - 1)}
                  className="rounded-md p-1.5 text-text-secondary hover:bg-surface-elevated"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="min-w-32 text-center text-sm font-medium text-text-primary first-letter:uppercase">
                  {month}
                </span>
                <button
                  type="button"
                  aria-label={t("nextMonth")}
                  onClick={() => setOffset((o) => Math.min(0, o + 1))}
                  disabled={offset >= 0}
                  className="rounded-md p-1.5 text-text-secondary hover:bg-surface-elevated disabled:opacity-40"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          </>
        }
      />

      <Tabs defaultValue={initialTab === "rating" ? "rating" : initialTab === "team" ? "team" : "my"}>
        <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
          {/* design H39a: "My day" first */}
          <TabsTrigger value="my">{t("tabs.my")}</TabsTrigger>
          <TabsTrigger value="team">{t("tabs.team")}</TabsTrigger>
          {schedule && <TabsTrigger value="schedule">{t("tabs.schedule")}</TabsTrigger>}
          <TabsTrigger value="rating">{t("tabs.rating")}</TabsTrigger>
        </TabsList>
        <TabsContent value="my" className="mt-4">
          <MyDayTab />
        </TabsContent>
        <TabsContent value="team" className="mt-4">
          <TeamTab from={from} to={to} />
        </TabsContent>
        {schedule && (
          <TabsContent value="schedule" className="mt-4">
            <ScheduleTab schedule={schedule} canEdit={canEditSchedule} />
          </TabsContent>
        )}
        <TabsContent value="rating" className="mt-4">
          <RatingTab from={from} to={to} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
