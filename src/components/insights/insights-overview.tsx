"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowUpRight,
  CircleCheck,
  Clock,
  Gem,
  PieChart,
  TrendingDown,
  TrendingUp,
  Trophy,
  UserMinus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn, formatCurrency } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useVisibleNav } from "@/components/layout/use-visible-nav";
import { Sparkline } from "@/components/deals/deal-visuals";
import { monthRange } from "@/components/attendance/attendance-content";
import {
  useGetCustomersReportQuery,
  useGetRevenueReportQuery,
  useGetSalesReportQuery,
  useGetTasksReportQuery,
} from "@/lib/api/reports.api";
import { useGetAbcClientsQuery, useGetLostClientsQuery } from "@/lib/api/clientAnalytics.api";
import { useGetAttendanceQuery, useGetSalesRatingQuery } from "@/lib/api/attendance.api";
import { intlLocale } from "@/lib/chat/format";

const CURRENCY = "TJS";

/** One summary tile; the whole tile opens the page (and tab) it summarises. */
function InsightCard({
  href,
  icon: Icon,
  label,
  value,
  loading,
  children,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-28 flex-col gap-1 bg-surface px-4 py-3 transition-colors hover:bg-fill"
    >
      <span className="flex items-center gap-1.5 text-[11px] text-text-tertiary">
        <Icon className="size-3.5" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      {loading ? (
        <Skeleton className="h-12 w-full" />
      ) : (
        <>
          <span className="truncate text-[18px] font-semibold text-text-primary tabular-nums">{value}</span>
          <span className="mt-auto space-y-0.5 text-[11px] text-text-secondary">{children}</span>
        </>
      )}
    </Link>
  );
}

function Trend({ value }: { value: number | null }) {
  if (value == null) return null;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium", up ? "text-success" : "text-danger")}>
      <Icon className="size-3.5" />
      {up ? "+" : ""}
      {Math.round(value)}%
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[13px] font-semibold text-text-primary">{title}</h2>
      <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
        <div className="-mr-px -mb-px grid sm:grid-cols-2 xl:grid-cols-4 [&>*]:border-r [&>*]:border-b [&>*]:border-border-subtle">{children}</div>
      </div>
    </section>
  );
}

/**
 * The "Analytics" landing page: this month's key numbers from Reports, Client analytics and Attendance,
 * each tile leading to the page with the details. Only the pages the user may open are summarised.
 */
export function InsightsOverview() {
  const t = useTranslations("insights");
  const locale = useLocale();
  const entries = useVisibleNav();
  const allowed = new Set(
    entries.flatMap((e) => (e.kind === "group" && (e.group.key === "insights" || e.group.key === "team") ? e.group.items.map((i) => i.href) : []))
  );
  const reports = allowed.has("/reports");
  const clients = allowed.has("/client-analytics");
  const team = allowed.has("/attendance");

  const { from, to, first } = monthRange(0);
  const period = { from, to };
  const money = (v: number, currency = CURRENCY) => formatCurrency(Math.round(v), currency, locale);
  const num = (v: number) => new Intl.NumberFormat(intlLocale(locale)).format(v);
  const month = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).format(first);

  const sales = useGetSalesReportQuery(period, { skip: !reports });
  const revenue = useGetRevenueReportQuery({ ...period, groupBy: "day" }, { skip: !reports });
  const tasks = useGetTasksReportQuery(period, { skip: !reports });
  const customers = useGetCustomersReportQuery(period, { skip: !reports });
  const abc = useGetAbcClientsQuery(period, { skip: !clients });
  const lost = useGetLostClientsQuery({ minDays: 90 }, { skip: !clients });
  const attendance = useGetAttendanceQuery(period, { skip: !team });
  const rating = useGetSalesRatingQuery(period, { skip: !team });

  const people = attendance.data?.people ?? [];
  const lostRows = lost.data?.rows ?? [];
  const classA = abc.data?.classes.find((c) => c.class === "A");

  return (
    <div className="space-y-5">
      <p className="text-sm text-text-secondary first-letter:uppercase">{t("period", { month })}</p>

      {!reports && !clients && !team && <p className="text-sm text-text-secondary">{t("nothing")}</p>}

      {reports && (
        <Section title={t("sections.sales")}>
          <InsightCard
            href="/reports?tab=revenue"
            icon={Wallet}
            label={t("cards.revenue")}
            loading={revenue.isLoading}
            value={money(revenue.data?.totalRevenue ?? 0)}
          >
            <span className="flex items-center justify-between gap-2">
              <span>
                <Trend value={revenue.data?.percentChange ?? null} /> {t("vsPrevious")}
              </span>
              <Sparkline values={(revenue.data?.byPeriod ?? []).map((p) => p.revenue)} className="h-7 w-20" />
            </span>
          </InsightCard>
          <InsightCard
            href="/reports?tab=sales"
            icon={Trophy}
            label={t("cards.won")}
            loading={sales.isLoading}
            value={money(sales.data?.wonValue ?? 0)}
          >
            <span className="block">{t("wonLine", { count: sales.data?.wonCount ?? 0 })}</span>
            {sales.data?.winRatePercent != null && (
              <span className="block">{t("winRate", { value: Math.round(sales.data.winRatePercent) })}</span>
            )}
          </InsightCard>
          <InsightCard
            href="/reports?tab=sales"
            icon={Gem}
            label={t("cards.pipeline")}
            loading={sales.isLoading}
            value={money(sales.data?.openValue ?? 0)}
          >
            <span className="block">{t("openLine", { count: sales.data?.openCount ?? 0 })}</span>
            <span className="block">{t("forecast", { value: money(revenue.data?.forecastedRevenue ?? 0) })}</span>
          </InsightCard>
          <InsightCard
            href="/reports?tab=tasks"
            icon={CircleCheck}
            label={t("cards.tasks")}
            loading={tasks.isLoading}
            value={`${Math.round(tasks.data?.completionRatePercent ?? 0)}%`}
          >
            <span className="block">
              {t("tasksLine", { done: tasks.data?.completedCount ?? 0, total: tasks.data?.totalTasks ?? 0 })}
            </span>
            {(tasks.data?.overdueCount ?? 0) > 0 && (
              <span className="block text-danger">{t("overdue", { count: tasks.data!.overdueCount })}</span>
            )}
          </InsightCard>
        </Section>
      )}

      {(reports || clients) && (
        <Section title={t("sections.clients")}>
          {reports && (
            <InsightCard
              href="/reports?tab=customers"
              icon={Users}
              label={t("cards.newClients")}
              loading={customers.isLoading}
              value={`+${num(customers.data?.newContactsInRange ?? 0)}`}
            >
              <span className="block">{t("totalClients", { count: customers.data?.totalContacts ?? 0 })}</span>
              {customers.data?.topCustomers[0] && (
                <span className="block truncate">
                  {t("topClient", { name: customers.data.topCustomers[0].contactName })}
                </span>
              )}
            </InsightCard>
          )}
          {clients && (
            <InsightCard
              href="/client-analytics"
              icon={PieChart}
              label={t("cards.abc")}
              loading={abc.isLoading}
              value={t("abcValue", { count: classA?.count ?? 0 })}
            >
              <span className="flex h-2 w-full overflow-hidden rounded-full bg-surface-elevated" aria-hidden>
                {(abc.data?.classes ?? []).map((c) => (
                  <span
                    key={c.class}
                    style={{ width: `${c.sharePercent}%` }}
                    className={
                      c.class === "A" ? "bg-accent-primary" : c.class === "B" ? "bg-acc-300" : "bg-text-tertiary/40"
                    }
                  />
                ))}
              </span>
              <span className="block">{t("abcLine", { share: Math.round(classA?.sharePercent ?? 0) })}</span>
            </InsightCard>
          )}
          {clients && (
            <InsightCard
              href="/client-analytics?tab=lost"
              icon={UserMinus}
              label={t("cards.lost")}
              loading={lost.isLoading}
              value={num(lostRows.length)}
            >
              <span className="block">
                {t("lostLine", {
                  lost: lostRows.filter((r) => r.status === "lost").length,
                  sleeping: lostRows.filter((r) => r.status === "sleeping").length,
                })}
              </span>
              <span className="block text-danger">
                {t("atRisk", { value: money(lost.data?.revenueAtRisk ?? 0, lost.data?.currency) })}
              </span>
            </InsightCard>
          )}
        </Section>
      )}

      {team && (
        <Section title={t("sections.team")}>
          <InsightCard
            href="/attendance"
            icon={Clock}
            label={t("cards.workingNow")}
            loading={attendance.isLoading}
            value={`${people.filter((p) => p.workingNow).length} / ${people.length}`}
          >
            <span className="block">{t("lateLine", { count: people.reduce((s, p) => s + p.lateDays, 0) })}</span>
            <span className="block">{t("missedLine", { count: people.reduce((s, p) => s + p.missedDays, 0) })}</span>
          </InsightCard>
          <InsightCard
            href="/attendance?tab=rating"
            icon={Trophy}
            label={t("cards.rating")}
            loading={rating.isLoading}
            value={rating.data?.rows[0]?.userName ?? "—"}
          >
            {(rating.data?.rows ?? []).slice(0, 3).map((r) => (
              <span key={r.userId} className="flex justify-between gap-2">
                <span className="truncate">
                  {r.rank}. {r.userName}
                </span>
                <span className="tabular-nums">{money(r.wonValue, rating.data?.currency)}</span>
              </span>
            ))}
          </InsightCard>
        </Section>
      )}
    </div>
  );
}
