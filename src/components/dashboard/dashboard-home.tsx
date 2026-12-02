"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { useGetDashboardHomeQuery } from "@/lib/api/analytics.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { useGetCompanyQuery } from "@/lib/api/company.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { DealFormSheet } from "@/components/deals/deal-form-sheet";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { InvoiceFormSheet } from "@/components/invoices/invoice-form-sheet";
import type { DashboardHome as HomeData, DashboardMeeting } from "@/types/api";
import { WIDGETS, WidgetMenu, downloadCsv, type WidgetId } from "./home-ui";
import {
  ActivityWidget,
  FinanceWidget,
  ForecastWidget,
  BranchesWidget,
  FunnelWidget,
  KpiCards,
  MeetingsWidget,
  RevenueWidget,
  TasksWidget,
} from "./home-widgets";
import { ForecastAiDialog, MeetingDialog } from "./home-dialogs";
import { intlLocale } from "@/lib/chat/format";
import { useGetMyWorkDayQuery } from "@/lib/api/attendance.api";
import { HomeSetup, isNewCompany } from "./home-setup";

const HIDDEN_KEY = "dashboard.hiddenWidgets";

const REPORT_HREF: Record<WidgetId, string> = {
  revenue: "/reports",
  forecast: "/deals",
  funnel: "/deals",
  meetings: "/calendar",
  tasks: "/tasks",
  finance: "/invoices",
  activity: "/reports",
};

function readHidden(): WidgetId[] {
  try {
    const saved = localStorage.getItem(HIDDEN_KEY);
    if (saved === null) return ["activity"];
    const raw = JSON.parse(saved);
    return Array.isArray(raw) ? raw.filter((x): x is WidgetId => (WIDGETS as readonly string[]).includes(x)) : [];
  } catch {
    return [];
  }
}

function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** The CSV behind each widget's "Экспорт". */
function exportRows(id: WidgetId, d: HomeData): (string | number | null)[][] {
  switch (id) {
    case "revenue":
      return [["period", "revenue", "paid"], ...d.revenue.months.map((m) => [m.period, m.revenue, m.paid])];
    case "forecast":
      return [
        ["amount", "growthPercent", "confidencePercent", "deals", "finalStageDeals", "repeatClients", "topClient"],
        [d.forecast.amount, d.forecast.growthPercent, d.forecast.confidencePercent, d.forecast.dealsCount, d.forecast.finalStageDeals, d.forecast.repeatClients, d.forecast.topClient],
      ];
    case "funnel":
      return [
        ["stage", "value", "deals"],
        ...d.funnel.stages.map((s) => [s.stage, s.value, s.count]),
        [],
        ["branch", "received", "target", "percent"],
        ...d.branches.map((b) => [b.name, b.revenue, b.target, b.percent]),
      ];
    case "meetings":
      return [["start", "end", "title", "client", "owner", "location"], ...d.meetings.map((m) => [m.startAt, m.endAt, m.title, m.client, m.ownerName, m.location])];
    case "tasks":
      return [
        ["status", "count"],
        ...Object.entries(d.tasks.byStatus),
        ["overdue", d.tasks.overdue],
        [],
        ["priority", "count"],
        ...Object.entries(d.tasks.byPriority),
        [],
        ["myToday", "due", "priority"],
        ...d.tasks.myToday.map((t) => [t.title, t.dueDate, t.priority]),
      ];
    case "finance":
      return [
        ["paid", "outstanding", "overdue"],
        [d.finance.paid, d.finance.outstanding, d.finance.overdue],
        [],
        ["invoice", "client", "amount", "daysOverdue", "lastRemindedAt"],
        ...d.finance.overdueInvoices.map((i) => [i.number, i.client, i.amount, i.daysOverdue, i.lastRemindedAt]),
      ];
    case "activity":
      return [["at", "kind", "title", "subtitle", "amount", "channel"], ...d.activity.map((a) => [a.at, a.kind, a.title, a.subtitle, a.amount, a.channel])];
  }
}

function HomeSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 rounded-[10px]" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
        <Skeleton className="h-[320px] rounded-[10px]" />
        <Skeleton className="h-[320px] rounded-[10px]" />
      </div>
    </div>
  );
}

export function DashboardHome() {
  const t = useTranslations("pages.dashboard.home");
  const locale = useLocale();
  const now = useNow();
  const user = useAppSelector((s) => s.auth.user);
  const aiEnabled = useAiFeatureEnabled();
  const [branchId, setBranchId] = useState<string>("");
  // Widgets render only after the data loads on the client, so reading storage here cannot cause a hydration mismatch.
  const [hidden, setHidden] = useState<WidgetId[]>(() => (typeof window === "undefined" ? [] : readHidden()));
  const [meeting, setMeeting] = useState<DashboardMeeting | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [sheet, setSheet] = useState<"deal" | "task" | "invoice" | null>(null);

  const saveHidden = (next: WidgetId[]) => {
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      // private mode: the choice lasts for this visit only
    }
  };

  const query = useGetDashboardHomeQuery(branchId ? { branchId } : undefined, { pollingInterval: 5 * 60_000 });
  const { data: branches } = useGetBranchesQuery();
  const { data: unread } = useGetUnreadCountsQuery();
  const { data: company } = useGetCompanyQuery();
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 }, { skip: sheet !== "deal" });
  const data = query.data;

  const branchLabel = branches?.find((b) => b.id === branchId)?.name ?? t("allBranches");
  const firstName = (user?.name ?? "").split(/\s+/)[0];
  const zone = data?.timeZone ?? company?.timezone ?? undefined;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: zone }).format(new Date(now)));
  const greeting = hour < 5 ? "night" : hour < 12 ? "morning" : hour < 18 ? "day" : "evening";
  const dateText = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(new Date(now));

  const visible = (id: WidgetId) => !hidden.includes(id);
  const menu = (id: WidgetId) =>
    data ? (
      <WidgetMenu
        href={REPORT_HREF[id]}
        onExport={() => downloadCsv(`dashboard-${id}.csv`, exportRows(id, data))}
        onHide={() => saveHidden([...hidden, id])}
      />
    ) : null;

  const oldApi = query.isError && [404, 405].includes(Number((query.error as { status?: unknown } | undefined)?.status));
  const unreadBy = (channel: string) => unread?.channels.find((c) => c.channel === channel)?.unreadCount ?? 0;

  const rowTop = useMemo(() => (["revenue", "forecast"] as WidgetId[]).filter((id) => !hidden.includes(id)), [hidden]);

  return (
    <div className="space-y-4">
      {/* Greeting: date, name and today's summary; branch, customise and quick actions on the right */}
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-1">
        <div className="min-w-0">
          <p className="text-[12px] text-text-secondary first-letter:uppercase">{dateText}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] leading-8 font-semibold tracking-[-0.02em] text-text-primary">
              {firstName ? t(`greeting.${greeting}`, { name: firstName }) : t(`greeting.${greeting}Anon`)}
            </h1>
            <WorkStatusPill zone={zone} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(branches?.length ?? 0) > 0 && (
            <label className="relative">
              <span className="sr-only">{t("branch")}</span>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="h-8 min-w-40 appearance-none rounded-md border border-border-strong bg-surface pr-8 pl-2.5 text-[13px] font-medium text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
              >
                <option value="">{t("allBranches")}</option>
                {branches!.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-text-secondary" />
            </label>
          )}
          <Popover>
            <PopoverTrigger className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-text-secondary hover:bg-fill hover:text-text-primary">
              <SlidersHorizontal className="size-3.5" />
              {t("customize")}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-1.5">
              <p className="px-2 py-1.5 text-xs text-text-secondary">{t("customizeHint")}</p>
              {WIDGETS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => saveHidden(visible(id) ? [...hidden, id] : hidden.filter((h) => h !== id))}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-text-primary hover:bg-fill"
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded border",
                      visible(id) ? "border-accent-primary bg-accent-primary text-primary-foreground" : "border-border-strong"
                    )}
                  >
                    {visible(id) && <Check className="size-3" />}
                  </span>
                  {t(`widgets.${id}`)}
                </button>
              ))}
            </PopoverContent>
          </Popover>
        </div>
      </header>

      {query.isLoading ? (
        <HomeSkeleton />
      ) : !data ? (
        <div className="rounded-[10px] border border-border-subtle bg-surface p-10 text-center">
          <p className="text-[13px] font-semibold text-text-primary">{t("error.title")}</p>
          <p className="mt-1 text-[13px] text-text-secondary">{oldApi ? t("error.oldApi") : t("error.body")}</p>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-medium hover:bg-fill"
          >
            <RefreshCw className="size-3.5" />
            {t("error.retry")}
          </button>
        </div>
      ) : (
        <>
          {/* Asymmetric: a wide analytics column and a narrow "what to do today" column */}
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4">
              {isNewCompany(data) && <HomeSetup data={data} />}
              <KpiCards data={data} />
              {rowTop.length > 0 && (
                <div className={cn("grid grid-cols-1 gap-4", rowTop.length === 2 && "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")}>
                  {visible("revenue") && <RevenueWidget data={data} menu={menu("revenue")} branchLabel={branchLabel} />}
                  {visible("forecast") && (
                    <ForecastWidget data={data} menu={menu("forecast")} aiEnabled={aiEnabled} onMore={() => setAiOpen(true)} />
                  )}
                </div>
              )}
              {visible("funnel") && (
                <div className={cn("grid grid-cols-1 gap-4", data.branches.length > 0 && "lg:grid-cols-2")}>
                  <FunnelWidget data={data} menu={menu("funnel")} />
                  {data.branches.length > 0 && <BranchesWidget data={data} menu={null} />}
                </div>
              )}
              {visible("activity") && <ActivityWidget data={data} menu={menu("activity")} now={now} />}
            </div>
            <div className="min-w-0 space-y-4">
              {visible("meetings") && <MeetingsWidget data={data} menu={menu("meetings")} now={now} onOpen={setMeeting} />}
              {visible("tasks") && <TasksWidget data={data} menu={menu("tasks")} />}
              {visible("finance") && <FinanceWidget data={data} menu={menu("finance")} now={now} />}
            </div>
          </div>

          {/* Footer summary: a quiet line pinned to the bottom of the page (design B6) */}
          <footer className="sticky bottom-0 z-10 -mx-4 -mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border-subtle bg-background/95 px-4 py-2.5 text-[12px] text-text-secondary backdrop-blur md:-mx-6 md:px-6">
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              <span>
                {t("footer.month", {
                  month: new Intl.DateTimeFormat(intlLocale(locale), { month: "long", timeZone: zone }).format(new Date(now)),
                  won: data.funnel.stages.find((s) => s.stage === "Won")?.count ?? 0,
                })}{" "}
                · <span className="tabular-nums">{new Intl.NumberFormat(intlLocale(locale), { notation: "compact", maximumFractionDigits: 1 }).format(data.finance.paid)} {data.currency}</span>{" "}
                {t("footer.paid")}
              </span>
            </div>
            <Link href="/communications" className="flex items-center gap-3 hover:text-text-primary">
              {t("footer.unread")}
              <ChannelCount channel="Whatsapp" count={unreadBy("Whatsapp")} />
              <ChannelCount channel="Telegram" count={unreadBy("Telegram")} />
              <ChannelCount channel="Instagram" count={unreadBy("Instagram")} />
            </Link>
            {query.fulfilledTimeStamp && (
              <span className="tabular-nums">
                {t("footer.updated", {
                  time: new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(query.fulfilledTimeStamp)),
                })}
              </span>
            )}
          </footer>

          <MeetingDialog meeting={meeting} timeZone={data.timeZone} onClose={() => setMeeting(null)} />
          {aiEnabled && <ForecastAiDialog open={aiOpen} onClose={() => setAiOpen(false)} data={data} branchLabel={branchLabel} />}
        </>
      )}

      <DealFormSheet open={sheet === "deal"} onOpenChange={(o) => !o && setSheet(null)} deal={null} contacts={contactsPage?.data ?? []} />
      <TaskFormSheet open={sheet === "task"} onOpenChange={(o) => !o && setSheet(null)} task={null} />
      <InvoiceFormSheet open={sheet === "invoice"} onOpenChange={(o) => !o && setSheet(null)} invoice={null} />
    </div>
  );
}


const CHANNEL_ICON: Record<string, React.ReactNode> = {
  Whatsapp: (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.6z" strokeLinejoin="round" />
    </svg>
  ),
  Telegram: (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M21 4 3 11l6 2 2 6 3-4 5 4z" strokeLinejoin="round" />
    </svg>
  ),
  Instagram: (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="5" />
      <circle cx="12" cy="12" r="3.6" />
      <circle cx="17" cy="7" r="0.6" fill="currentColor" />
    </svg>
  ),
};

function ChannelCount({ channel, count }: { channel: string; count: number }) {
  return (
    <span className="flex items-center gap-1" title={channel}>
      {CHANNEL_ICON[channel]}
      <span className="font-medium text-text-primary tabular-nums">{count}</span>
    </span>
  );
}

/** Design B6: "At work since 08:52 · 04:12" next to the greeting (nothing before the day starts). */
function WorkStatusPill({ zone }: { zone?: string }) {
  const t = useTranslations("pages.dashboard.home");
  const locale = useLocale();
  const { data } = useGetMyWorkDayQuery(undefined, { pollingInterval: 5 * 60_000 });
  const day = data?.today;
  if (!day || !day.startedAt) return null;
  const since = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(new Date(day.startedAt));
  const worked = `${String(Math.floor(day.workedMinutes / 60)).padStart(2, "0")}:${String(day.workedMinutes % 60).padStart(2, "0")}`;
  const dot = day.status === "working" ? "bg-success" : day.status === "paused" ? "bg-warning" : "bg-text-faint";
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 text-[12px] text-text-secondary">
      <span className={cn("size-1.5 rounded-full", dot)} />
      {t(`work.${day.status}`, { since })} · <span className="text-text-primary tabular-nums">{worked}</span>
    </span>
  );
}
