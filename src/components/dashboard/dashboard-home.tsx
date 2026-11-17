"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Clock3, Plus, RefreshCw, SlidersHorizontal, Users, CircleCheckBig } from "lucide-react";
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
  FunnelWidget,
  KpiCards,
  MeetingsWidget,
  RevenueWidget,
  TasksWidget,
} from "./home-widgets";
import { ForecastAiDialog, MeetingDialog } from "./home-dialogs";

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
    const raw = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]");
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-52 rounded-[28px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[2fr_1fr]">
        <Skeleton className="h-[460px] rounded-[28px]" />
        <Skeleton className="h-[460px] rounded-[28px]" />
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
  const dateText = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: zone }).format(new Date(now));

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
  const hours = Math.floor((data?.footer.timeTodaySec ?? 0) / 3600);
  const minutes = Math.floor(((data?.footer.timeTodaySec ?? 0) % 3600) / 60);

  const rowTop = useMemo(() => (["revenue", "forecast"] as WidgetId[]).filter((id) => !hidden.includes(id)), [hidden]);
  const rowMid = useMemo(() => (["funnel", "meetings"] as WidgetId[]).filter((id) => !hidden.includes(id)), [hidden]);
  const rowBottom = useMemo(() => (["tasks", "finance", "activity"] as WidgetId[]).filter((id) => !hidden.includes(id)), [hidden]);

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <header className="ai-stars -mx-1 flex flex-col gap-6 rounded-[28px] px-1 py-2 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm text-text-secondary">
            <span className="size-1.5 rounded-full bg-dash-money" />
            {dateText}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text-primary sm:text-[40px]">
            {firstName ? t(`greeting.${greeting}`, { name: firstName }) : t(`greeting.${greeting}Anon`)}
            <span className="text-dash-brown">.</span>
          </h1>
          {data && (
            <p className="mt-4 flex flex-wrap items-center gap-x-2 text-[15px] text-text-secondary">
              <span className="text-dash-brown">✸</span>
              {t("summary", {
                meetings: data.greeting.meetingsToday,
                overdue: data.greeting.overdueInvoices,
              })}
              <span className="font-mono text-text-primary">
                {new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(data.greeting.forecast)} {data.currency}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(["deal", "task", "invoice"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setSheet(k)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border-subtle bg-surface px-4 text-[15px] text-text-primary shadow-sm transition-colors hover:bg-surface-elevated"
            >
              <Plus className="size-4" />
              {t(`actions.${k}`)}
            </button>
          ))}
          {aiEnabled && (
            <Link
              href="/ai"
              className="ai-glow inline-flex h-11 items-center gap-2 rounded-full bg-accent-primary px-4 text-[15px] font-semibold text-white hover:opacity-90"
            >
              <span aria-hidden>✸</span>
              {t("actions.askAi")}
            </Link>
          )}
        </div>
      </header>

      {/* Breadcrumb, branch, customise */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] text-text-secondary">
          <span className="size-1.5 rounded-full bg-dash-money" />
          {t("overview")}
          <span className="text-text-tertiary">/</span>
          {branchLabel}
        </p>
        <div className="flex items-center gap-3">
          {(branches?.length ?? 0) > 0 && (
            <label className="relative">
              <span className="sr-only">{t("branch")}</span>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="h-12 min-w-52 appearance-none rounded-2xl border border-border-subtle bg-surface pr-10 pl-4 text-[16px] text-text-primary focus:ring-2 focus:ring-border-glow focus:outline-none"
              >
                <option value="">{t("allBranches")}</option>
                {branches!.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-text-secondary" />
            </label>
          )}
          <Popover>
            <PopoverTrigger className="inline-flex h-12 items-center gap-2 rounded-2xl px-3 text-[15px] text-text-secondary hover:bg-surface-elevated hover:text-text-primary">
              <SlidersHorizontal className="size-4" />
              {t("customize")}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-2">
              <p className="px-2 py-1.5 text-xs text-text-tertiary">{t("customizeHint")}</p>
              {WIDGETS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => saveHidden(visible(id) ? [...hidden, id] : hidden.filter((h) => h !== id))}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-text-primary hover:bg-surface-elevated"
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded border",
                      visible(id) ? "border-accent-primary bg-accent-primary text-white" : "border-border-subtle"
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
      </div>

      {query.isLoading ? (
        <HomeSkeleton />
      ) : !data ? (
        <div className="rounded-[28px] border border-border-subtle bg-surface p-10 text-center">
          <p className="text-lg font-medium text-text-primary">{t("error.title")}</p>
          <p className="mt-2 text-sm text-text-secondary">{oldApi ? t("error.oldApi") : t("error.body")}</p>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm hover:bg-surface-elevated"
          >
            <RefreshCw className="size-4" />
            {t("error.retry")}
          </button>
        </div>
      ) : (
        <>
          <KpiCards data={data} />

          {rowTop.length > 0 && (
            <div className={cn("grid grid-cols-1 gap-5", rowTop.length === 2 && "lg:grid-cols-[2fr_1fr]")}>
              {visible("revenue") && <RevenueWidget data={data} menu={menu("revenue")} branchLabel={branchLabel} />}
              {visible("forecast") && (
                <ForecastWidget data={data} menu={menu("forecast")} aiEnabled={aiEnabled} onMore={() => setAiOpen(true)} />
              )}
            </div>
          )}

          {rowMid.length > 0 && (
            <div className={cn("grid grid-cols-1 gap-5", rowMid.length === 2 && "lg:grid-cols-[2fr_1fr]")}>
              {visible("funnel") && <FunnelWidget data={data} menu={menu("funnel")} />}
              {visible("meetings") && <MeetingsWidget data={data} menu={menu("meetings")} now={now} onOpen={setMeeting} />}
            </div>
          )}

          {rowBottom.length > 0 && (
            <div
              className={cn(
                "grid grid-cols-1 gap-5",
                rowBottom.length === 2 && "lg:grid-cols-2",
                rowBottom.length === 3 && "lg:grid-cols-3"
              )}
            >
              {visible("tasks") && <TasksWidget data={data} menu={menu("tasks")} />}
              {visible("finance") && <FinanceWidget data={data} menu={menu("finance")} now={now} />}
              {visible("activity") && <ActivityWidget data={data} menu={menu("activity")} now={now} />}
            </div>
          )}

          {/* Footer strip */}
          <footer className="border-t border-border-subtle pt-6">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex flex-wrap gap-8">
                <FooterStat icon={<Users className="size-5" />} label={t("footer.contacts")} value={new Intl.NumberFormat(locale).format(data.footer.contacts)} />
                <FooterStat icon={<CircleCheckBig className="size-5" />} label={t("footer.openTasks")} value={String(data.footer.openTasks)} />
                <FooterStat icon={<Clock3 className="size-5" />} label={t("footer.timeToday")} value={t("footer.duration", { hours, minutes })} />
              </div>
              <Link href="/communications" className="flex items-center gap-4 text-sm text-text-secondary hover:text-text-primary">
                {t("footer.unread")}
                <ChannelCount channel="Whatsapp" count={unreadBy("Whatsapp")} />
                <ChannelCount channel="Telegram" count={unreadBy("Telegram")} />
                <ChannelCount channel="Instagram" count={unreadBy("Instagram")} />
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-5 text-sm text-text-secondary">
              <span>Business OS / {company?.name ?? ""}</span>
              <span>
                {branchLabel} · {data.currency}
              </span>
            </div>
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

function FooterStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-text-secondary">{icon}</span>
      <div>
        <p className="text-xs text-text-secondary">{label}</p>
        <p className="font-mono text-lg text-text-primary">{value}</p>
      </div>
    </div>
  );
}

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  Whatsapp: (
    <svg viewBox="0 0 24 24" className="size-5 text-[#16a34a]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.6z" strokeLinejoin="round" />
    </svg>
  ),
  Telegram: (
    <svg viewBox="0 0 24 24" className="size-5 text-accent-primary" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M21 4 3 11l6 2 2 6 3-4 5 4z" strokeLinejoin="round" />
    </svg>
  ),
  Instagram: (
    <svg viewBox="0 0 24 24" className="size-5 text-dash-brown" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="5" />
      <circle cx="12" cy="12" r="3.6" />
      <circle cx="17" cy="7" r="0.6" fill="currentColor" />
    </svg>
  ),
};

function ChannelCount({ channel, count }: { channel: string; count: number }) {
  return (
    <span className="flex items-center gap-1.5" title={channel}>
      {CHANNEL_ICON[channel]}
      <span className="font-mono text-base text-text-primary">{count}</span>
    </span>
  );
}
