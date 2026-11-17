"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  FileSignature,
  Handshake,
  MessageCircle,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useRemindInvoiceMutation } from "@/lib/api/analytics.api";
import { useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import type {
  DashboardActivity,
  DashboardActivityKind,
  DashboardHome,
  DashboardKpi,
  DashboardMeeting,
} from "@/types/api";
import {
  CountBadge,
  DeltaChip,
  DeltaInline,
  Initials,
  Money,
  Sparkline,
  WidgetCard,
  formatMoney,
  relativeTime,
} from "./home-ui";

type Common = { data: DashboardHome; menu: ReactNode };

const KPI_HREF: Record<DashboardKpi["key"], string> = {
  revenue: "/deals",
  received: "/invoices",
  outstanding: "/invoices",
  overdue: "/invoices",
};

// ---------------------------------------------------------------- KPI cards

export function KpiCards({ data }: { data: DashboardHome }) {
  const t = useTranslations("pages.dashboard.home.kpi");
  const locale = useLocale();
  const color: Record<DashboardKpi["key"], string> = {
    revenue: "var(--dash-money)",
    received: "var(--dash-money)",
    outstanding: "var(--accent-primary)",
    overdue: "var(--dash-red)",
  };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {data.kpis.map((kpi) => (
        <Link
          key={kpi.key}
          href={KPI_HREF[kpi.key]}
          className="group rounded-[28px] border border-border-subtle bg-surface p-6 transition-colors hover:border-border-glow"
        >
          <div className="flex items-start justify-between text-[15px] text-text-secondary">
            {t(`${kpi.key}.title`)}
            {kpi.key === "overdue" ? (
              <span className="mt-1.5 size-2 rounded-full bg-dash-red" aria-hidden />
            ) : (
              <ArrowUpRight className="size-4 text-text-tertiary group-hover:text-text-primary" />
            )}
          </div>
          <p
            className={cn(
              "mt-5 inline-block border-b border-border-subtle pb-1 font-mono text-[28px] leading-tight tabular-nums sm:text-[32px]",
              kpi.key === "overdue" ? "text-dash-red" : kpi.key === "outstanding" ? "text-text-primary" : "text-dash-money"
            )}
          >
            {formatMoney(kpi.value, data.currency, locale)}
          </p>
          <div className="mt-5 flex items-end justify-between gap-2">
            <div className="space-y-3">
              <DeltaChip value={kpi.changePercent} locale={locale} goodWhenDown={kpi.key === "overdue"} />
              <p className="text-xs text-text-secondary">{t(`${kpi.key}.caption`, { count: kpi.count })}</p>
            </div>
            <Sparkline values={kpi.trend} color={color[kpi.key]} className="shrink-0" />
          </div>
        </Link>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Revenue chart

function monthShort(period: string, locale: string) {
  const [y, m] = period.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(y, (m ?? 1) - 1, 1)).replace(".", "");
}

function compact(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 0 }).format(value);
}

export function RevenueWidget({ data, menu, branchLabel }: Common & { branchLabel: string }) {
  const t = useTranslations("pages.dashboard.home.revenue");
  const locale = useLocale();
  const [series, setSeries] = useState<"revenue" | "paid">("revenue");
  const kpi = data.kpis.find((k) => k.key === (series === "revenue" ? "revenue" : "received"));
  const points = data.revenue.months.map((m) => ({ ...m, label: monthShort(m.period, locale) }));
  const lastLabel = points.at(-1)?.label;
  const years = [...new Set(data.revenue.months.map((m) => m.period.slice(0, 4)))];
  const hasData = points.some((p) => p[series] > 0);

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle", { branch: branchLabel })} menu={menu}>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <Money
            value={kpi?.value ?? 0}
            currency={data.currency}
            locale={locale}
            className="border-b border-border-subtle pb-1 text-2xl text-dash-money"
          />
          <DeltaInline value={kpi?.changePercent ?? null} locale={locale} />
        </div>
        <div className="inline-flex rounded-full bg-surface-elevated p-1" role="tablist">
          {(["revenue", "paid"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={series === s}
              onClick={() => setSeries(s)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm transition-colors",
                series === s ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {t(s)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 h-64">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="dashRevenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--dash-money)" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="var(--dash-money)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="4 4" />
              <YAxis
                width={44}
                tickLine={false}
                axisLine={false}
                tickCount={4}
                tickFormatter={(v: number) => compact(v, locale)}
                tick={{ fill: "var(--text-tertiary)", fontSize: 12, fontFamily: "var(--font-mono)" }}
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval={0}
                tick={({ x, y, payload }: { x: string | number; y: string | number; payload: { value: string } }) => {
                  const last = payload.value === lastLabel;
                  return (
                    <g transform={`translate(${x},${Number(y) + 14})`}>
                      {last && <rect x={-18} y={-12} width={36} height={18} rx={5} fill="var(--dash-money-soft)" />}
                      <text textAnchor="middle" fontSize={12} fill={last ? "var(--dash-money)" : "var(--text-tertiary)"}>
                        {payload.value}
                      </text>
                    </g>
                  );
                }}
              />
              <Tooltip
                cursor={{ stroke: "var(--border-subtle)" }}
                contentStyle={{
                  background: "var(--surface-elevated)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 12,
                  fontSize: 12,
                  color: "var(--text-primary)",
                }}
                formatter={(value) => [formatMoney(Number(value), data.currency, locale), t(series)]}
              />
              <Area
                type="linear"
                dataKey={series}
                stroke="var(--dash-money)"
                strokeWidth={2}
                fill="url(#dashRevenueFill)"
                dot={false}
                activeDot={{ r: 4, fill: "var(--dash-money)" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-text-tertiary">{t("empty")}</div>
        )}
      </div>

      <footer className="mt-6 flex items-center justify-between border-t border-border-subtle pt-5 text-[15px] text-text-secondary">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-dash-money" />
          {t(series)}
        </span>
        <span className="font-mono">{years.join(" — ")}</span>
      </footer>
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Forecast

function Ring({ percent }: { percent: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0" aria-hidden>
      <circle cx="48" cy="48" r={r} fill="none" stroke="var(--border-subtle)" strokeWidth="5" />
      <circle
        cx="48"
        cy="48"
        r={r}
        fill="none"
        stroke="var(--accent-primary)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${(c * Math.min(100, percent)) / 100} ${c}`}
        transform="rotate(-90 48 48)"
      />
      <text x="48" y="55" textAnchor="middle" fontSize="20" fill="var(--text-primary)" fontFamily="var(--font-mono)">
        {percent}%
      </text>
    </svg>
  );
}

export function useForecastStory(data: DashboardHome) {
  const t = useTranslations("pages.dashboard.home.forecast");
  const locale = useLocale();
  const f = data.forecast;
  const parts: string[] = [];
  if (f.growthPercent !== null && f.growthPercent !== 0) {
    parts.push(t(f.growthPercent > 0 ? "growth" : "decline", { percent: Math.abs(Math.round(f.growthPercent)) }));
  }
  const drivers: string[] = [];
  if (f.finalStageDeals > 0) drivers.push(t("finalStage", { count: f.finalStageDeals }));
  if (f.topClient) drivers.push(t("repeatClient", { client: f.topClient }));
  if (drivers.length > 0) {
    const text = t("drivers", { list: new Intl.ListFormat(locale, { type: "conjunction" }).format(drivers) });
    parts.push(text.charAt(0).toLocaleUpperCase(locale) + text.slice(1));
  }
  return parts.join(" ") || t("noStory");
}

export function ForecastWidget({ data, menu, aiEnabled, onMore }: Common & { aiEnabled: boolean; onMore: () => void }) {
  const t = useTranslations("pages.dashboard.home.forecast");
  const locale = useLocale();
  const f = data.forecast;
  const story = useForecastStory(data);
  return (
    <section
      className={cn(
        "flex flex-col rounded-[28px] p-7",
        aiEnabled ? "ai-gradient-border" : "border border-border-subtle bg-surface"
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[17px] font-medium text-text-primary">
            {aiEnabled && <span className="text-accent-primary">✸</span>}
            {t("title")}
          </h2>
          <p className="mt-1 text-[15px] text-text-secondary">{aiEnabled ? t("subtitleAi") : t("subtitle")}</p>
        </div>
        {menu}
      </header>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Money value={f.amount} currency={data.currency} locale={locale} className="border-b border-border-subtle pb-1 text-[32px] text-text-primary" />
        {f.growthPercent !== null && (
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-mono text-sm",
              f.growthPercent >= 0 ? "bg-[var(--dash-money-soft)] text-dash-money" : "bg-[var(--dash-red-soft)] text-dash-red"
            )}
          >
            {f.growthPercent >= 0 ? "↗" : "↘"} {Math.abs(Math.round(f.growthPercent))}%
          </span>
        )}
      </div>
      <div className="mt-8 flex items-center gap-6">
        <Ring percent={f.confidencePercent} />
        <div>
          <p className="text-[15px] font-medium text-text-primary">{t("confidence")}</p>
          <p className="mt-1 text-sm text-text-secondary">
            {t("basis", { deals: f.dealsCount, clients: f.repeatClients })}
          </p>
        </div>
      </div>
      <p className="mt-8 text-[15px] leading-7 text-text-secondary">{story}</p>
      {aiEnabled && (
        <button
          type="button"
          onClick={onMore}
          className="mt-6 inline-flex items-center gap-2 self-start text-[15px] font-medium text-accent-primary hover:underline"
        >
          {t("more")}
          <ArrowUpRight className="size-4" />
        </button>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Funnel + branches

const STAGE_COLOR: Record<string, string> = {
  Lead: "color-mix(in oklab, var(--accent-primary) 22%, var(--surface))",
  Qualified: "color-mix(in oklab, var(--accent-primary) 38%, var(--surface))",
  Proposal: "color-mix(in oklab, var(--accent-primary) 58%, var(--surface))",
  Negotiation: "var(--accent-primary)",
  Won: "var(--dash-money)",
  Lost: "var(--dash-lost)",
};

export function FunnelWidget({ data, menu }: Common) {
  const t = useTranslations("pages.dashboard.home.funnel");
  const locale = useLocale();
  const [hover, setHover] = useState<string | null>(null);
  const stages = data.funnel.stages;
  const total = stages.reduce((s, x) => s + x.value, 0);
  const planned = data.branches.filter((b) => b.percent !== null);
  const lagging = [...planned].sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0)).find((b) => (b.percent ?? 100) < 80);

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle")} menu={menu}>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <p className="text-[15px] text-text-secondary">
          {t("inWork")}{" "}
          <Money value={data.funnel.openValue} currency={data.currency} locale={locale} className="ml-1 text-text-primary" />
        </p>
        <p className="flex items-baseline gap-2 text-[15px] text-text-secondary">
          {t("conversion")}
          <span className="text-4xl font-light text-text-primary">{data.funnel.conversionPercent}</span>
          <span className="-ml-1 text-sm">%</span>
        </p>
      </div>

      {total === 0 ? (
        <p className="mt-8 rounded-2xl bg-surface-elevated p-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <>
          <div className="relative mt-6 flex h-[50px] gap-1.5">
            {stages.map((s) => (
              <div
                key={s.stage}
                className="relative h-full rounded-2xl transition-opacity"
                style={{
                  flexGrow: Math.max(s.value / total, 0.06),
                  flexBasis: 0,
                  background: STAGE_COLOR[s.stage] ?? "var(--surface-elevated)",
                  opacity: hover && hover !== s.stage ? 0.55 : 1,
                }}
                onMouseEnter={() => setHover(s.stage)}
                onMouseLeave={() => setHover(null)}
                aria-label={`${t(`stages.${s.stage}`)}: ${formatMoney(s.value, data.currency, locale)}`}
                role="img"
              >
                {hover === s.stage && s.topDeals.length > 0 && (
                  <div className="absolute top-full left-0 z-20 mt-2 min-w-64 rounded-2xl bg-[#1c1b26] p-4 text-white shadow-xl">
                    <p className="text-sm text-white/60">{t(`stages.${s.stage}`)}</p>
                    <ul className="mt-2 space-y-2">
                      {s.topDeals.map((d) => (
                        <li key={d.id} className="flex justify-between gap-6 text-[15px]">
                          <span className="truncate font-medium">{d.client ?? d.title}</span>
                          <span className="shrink-0 font-mono">{formatMoney(d.value, data.currency, locale)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
            {stages.map((s) => (
              <div key={s.stage} className="min-w-0">
                <p className="truncate text-[13px] text-text-secondary">{t(`stages.${s.stage}`)}</p>
                <Money value={s.value} currency={data.currency} locale={locale} className="mt-1.5 block text-[15px] text-text-primary" />
                <p className="mt-1.5 text-xs text-text-secondary">{t("deals", { count: s.count })}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {data.branches.length > 0 && (
        <div className="mt-8 border-t border-border-subtle pt-6">
          <div className="flex justify-between text-[15px] text-text-secondary">
            <span>{t("branches")}</span>
            <span>{t("toPlan")}</span>
          </div>
          {planned.length === 0 ? (
            <Link href="/settings/branches" className="mt-4 inline-flex items-center gap-1 text-sm text-accent-primary hover:underline">
              {t("setPlan")}
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {planned.slice(0, 6).map((b) => {
                const good = (b.percent ?? 0) >= 90;
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-[15px]">
                      <span className="truncate font-medium text-text-primary">{b.name}</span>
                      <span className={cn("font-mono", good ? "text-dash-money" : "text-dash-brown")}>{b.percent}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className={cn("h-full rounded-full", good ? "bg-dash-money opacity-70" : "bg-dash-brown")}
                        style={{ width: `${Math.min(100, b.percent ?? 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {lagging && (
            <p className="mt-4 flex items-center gap-2 text-sm text-dash-brown">
              <CircleAlert className="size-4" />
              {t("lagging", { name: lagging.name, percent: lagging.percent ?? 0 })}
            </p>
          )}
        </div>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Meetings

function isUrl(text: string | null) {
  return !!text && /^https?:\/\//i.test(text.trim());
}

export function MeetingsWidget({ data, menu, now, onOpen }: Common & { now: number; onOpen: (m: DashboardMeeting) => void }) {
  const t = useTranslations("pages.dashboard.home.meetings");
  const locale = useLocale();
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: data.timeZone });
  const next = data.meetings.find((m) => new Date(m.endAt).getTime() > now);

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle")} menu={menu}>
      {data.meetings.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-surface-elevated p-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {data.meetings.map((m) => {
            const highlighted = m.id === next?.id;
            const past = new Date(m.endAt).getTime() <= now;
            const startsIn = Math.round((new Date(m.startAt).getTime() - now) / 60000);
            return (
              <li
                key={m.id}
                className={cn(
                  "rounded-3xl p-4",
                  highlighted && "border border-accent-primary/25 bg-accent-primary/[0.06]",
                  past && "opacity-60"
                )}
              >
                <div className="flex gap-4">
                  <span className="w-12 shrink-0 font-mono text-[15px] text-text-secondary">{time.format(new Date(m.startAt))}</span>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => onOpen(m)} className="block max-w-full truncate text-left text-[16px] font-medium text-text-primary hover:underline">
                      {m.title}
                    </button>
                    {m.client && <p className="mt-1 truncate text-[15px] text-text-secondary">{m.client}</p>}
                    {m.ownerName && (
                      <p className="mt-3 flex items-center gap-2 text-sm text-text-secondary">
                        <Initials name={m.ownerName} />
                        <span className="truncate">{m.ownerName}</span>
                      </p>
                    )}
                    {highlighted ? (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-accent-primary">
                          {startsIn > 0 ? t("inMinutes", { minutes: startsIn }) : t("now")}
                        </span>
                        {isUrl(m.location) ? (
                          <a
                            href={m.location!.trim()}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                          >
                            {t("join")}
                            <ArrowUpRight className="size-4" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpen(m)}
                            className="inline-flex items-center gap-2 rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                          >
                            {t("open")}
                            <ArrowUpRight className="size-4" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpen(m)}
                        className="mt-3 inline-flex items-center gap-1 text-[15px] text-text-secondary hover:text-text-primary"
                      >
                        {t("open")}
                        <ChevronRight className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Tasks

const TASK_STATUS = [
  { key: "Todo", color: "var(--accent-primary)" },
  { key: "InProgress", color: "var(--dash-brown)" },
  { key: "Completed", color: "var(--dash-money)" },
] as const;

const PRIORITY = [
  { key: "Low", color: "var(--border-glow, #c9c9d3)" },
  { key: "Medium", color: "var(--accent-primary)" },
  { key: "High", color: "var(--dash-brown)" },
  { key: "Urgent", color: "var(--dash-red)" },
] as const;

function Donut({ parts, total }: { parts: { value: number; color: string }[]; total: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const sum = parts.reduce((s, p) => s + p.value, 0) || 1;
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 6 : 0;
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((acc, q) => acc + (q.value / sum) * c, 0));
  return (
    <svg width="104" height="104" viewBox="0 0 104 104" className="shrink-0" aria-hidden>
      <circle cx="52" cy="52" r={r} fill="none" stroke="var(--surface-elevated)" strokeWidth="8" />
      {parts.map((p, i) => {
        const len = (p.value / sum) * c;
        return (
          p.value > 0 ? (
            <circle
              key={i}
              cx="52"
              cy="52"
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${Math.max(len - gap, 0.1)} ${c}`}
              strokeDashoffset={-starts[i]}
              transform="rotate(-90 52 52)"
            />
          ) : null
        );
      })}
      <text x="52" y="60" textAnchor="middle" fontSize="24" fill="var(--text-primary)">
        {total}
      </text>
    </svg>
  );
}

export function TasksWidget({ data, menu }: Common) {
  const t = useTranslations("pages.dashboard.home.tasks");
  const locale = useLocale();
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [done, setDone] = useState<Set<string>>(new Set());
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: data.timeZone });
  const priorityTotal = PRIORITY.reduce((s, p) => s + (data.tasks.byPriority[p.key] ?? 0), 0);

  const complete = async (id: string) => {
    setDone((prev) => new Set(prev).add(id));
    try {
      await updateStatus({ id, status: "Completed" }).unwrap();
      toast.success(t("completed"));
    } catch {
      setDone((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle")} badge={<CountBadge count={data.tasks.overdue} />} menu={menu}>
      <div className="mt-6 flex items-center gap-6">
        <Donut
          total={data.tasks.total}
          parts={TASK_STATUS.map((s) => ({ value: data.tasks.byStatus[s.key] ?? 0, color: s.color }))}
        />
        <ul className="flex-1 space-y-2">
          {TASK_STATUS.map((s) => (
            <li key={s.key} className="flex items-center gap-2 text-[15px] text-text-secondary">
              <span className="size-2 rounded-full" style={{ background: s.color }} />
              <span className="flex-1">{t(`status.${s.key}`)}</span>
              <span className="font-mono text-text-primary">{data.tasks.byStatus[s.key] ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex gap-1.5">
        {PRIORITY.map((p) => (
          <div key={p.key} className="min-w-0" style={{ flexGrow: Math.max((data.tasks.byPriority[p.key] ?? 0) / (priorityTotal || 1), 0.12), flexBasis: 0 }}>
            <div className="h-1.5 rounded-full" style={{ background: p.color }} title={String(data.tasks.byPriority[p.key] ?? 0)} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-text-secondary">
        {PRIORITY.map((p) => (
          <span key={p.key}>{t(`priority.${p.key}`)}</span>
        ))}
      </div>

      <p className="mt-7 text-[15px] text-text-secondary">{t("myToday")}</p>
      {data.tasks.myToday.length === 0 ? (
        <p className="mt-3 text-sm text-text-tertiary">{t("emptyMine")}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {data.tasks.myToday.map((task) => {
            const checked = done.has(task.id);
            return (
              <li key={task.id} className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label={t("markDone", { title: task.title })}
                  disabled={checked}
                  onClick={() => complete(task.id)}
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                    checked ? "border-dash-money bg-dash-money text-white" : "border-border-subtle hover:border-dash-money"
                  )}
                >
                  {checked && <Check className="size-3" />}
                </button>
                <Link href="/tasks" className={cn("flex-1 truncate text-[15px] text-text-primary hover:underline", checked && "text-text-tertiary line-through")}>
                  {task.title}
                </Link>
                {task.dueDate && (
                  <span className={cn("font-mono text-sm", task.overdue && !checked ? "text-dash-red" : "text-text-secondary")}>
                    {time.format(new Date(task.dueDate))}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Finance

const REMINDED_FOR_MS = 3 * 24 * 3600 * 1000;

export function FinanceWidget({ data, menu, now }: Common & { now: number }) {
  const t = useTranslations("pages.dashboard.home.finance");
  const locale = useLocale();
  const [remind] = useRemindInvoiceMutation();
  const [busy, setBusy] = useState<string | null>(null);
  const [reminded, setReminded] = useState<Set<string>>(new Set());
  const f = data.finance;
  const sum = f.paid + f.outstanding + f.overdue || 1;

  const send = async (id: string) => {
    setBusy(id);
    try {
      const result = await remind(id).unwrap();
      setReminded((prev) => new Set(prev).add(id));
      toast.success(t("sent", { channel: result.channel === "email" ? "E-mail" : "WhatsApp" }));
    } catch (e) {
      const status = (e as { status?: unknown })?.status;
      if (status === 422) toast.error(t("noChannel"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle")} menu={menu}>
      <div className="mt-6 flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-elevated">
        {[
          { v: f.paid, c: "bg-dash-money" },
          { v: f.outstanding, c: "bg-accent-primary" },
          { v: f.overdue, c: "bg-dash-red" },
        ].map((p, i) => (p.v > 0 ? <div key={i} className={p.c} style={{ width: `${(p.v / sum) * 100}%` }} /> : null))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-dash-money" />{t("paid")}</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-accent-primary" />{t("outstanding")}</span>
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-dash-red" />{t("overdue")}</span>
      </div>

      {f.overdueInvoices.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-surface-elevated p-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-border-subtle">
          {f.overdueInvoices.slice(0, 3).map((inv) => {
            const isReminded =
              reminded.has(inv.id) || (inv.lastRemindedAt !== null && now - new Date(inv.lastRemindedAt).getTime() < REMINDED_FOR_MS);
            return (
              <li key={inv.id} className="py-5">
                <div className="flex justify-between gap-3 text-[16px]">
                  <Link href={`/invoices/${inv.id}`} className="truncate font-medium text-text-primary hover:underline">
                    {inv.client}
                  </Link>
                  <Money value={inv.amount} currency={data.currency} locale={locale} className="shrink-0 text-text-primary" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-text-secondary">
                    № {inv.number} <span className="ml-1 text-dash-red">{t("daysOverdue", { days: inv.daysOverdue })}</span>
                  </span>
                  {isReminded ? (
                    <span className="inline-flex items-center gap-1.5 text-dash-money opacity-80">
                      <Check className="size-4" />
                      {t("reminded")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === inv.id}
                      onClick={() => send(inv.id)}
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-text-primary hover:bg-surface-elevated disabled:opacity-50"
                    >
                      <MessageCircle className="size-4" />
                      {t("remind")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Activity

const ACTIVITY: Record<DashboardActivityKind, { icon: LucideIcon; tone: string; href: (a: DashboardActivity) => string }> = {
  payment: { icon: Wallet, tone: "bg-[var(--dash-money-soft)] text-dash-money", href: (a) => `/invoices/${a.entityId}` },
  deal: { icon: Handshake, tone: "bg-accent-primary/10 text-accent-primary", href: (a) => `/deals/${a.entityId}` },
  task: { icon: CircleCheck, tone: "bg-[var(--dash-money-soft)] text-dash-money", href: () => "/tasks" },
  message: { icon: MessageCircle, tone: "bg-[color-mix(in_oklab,var(--dash-brown)_12%,transparent)] text-dash-brown", href: (a) => `/communications?c=${a.entityId}` },
  contract: { icon: FileSignature, tone: "bg-accent-primary/10 text-accent-primary", href: () => "/contracts" },
};

const ACTIVITY_TABS = ["all", "money", "deals", "team"] as const;

export function ActivityWidget({ data, menu, now }: Common & { now: number }) {
  const t = useTranslations("pages.dashboard.home.activity");
  const locale = useLocale();
  const [tab, setTab] = useState<(typeof ACTIVITY_TABS)[number]>("all");
  const items = useMemo(
    () => data.activity.filter((a) => tab === "all" || a.group === tab).slice(0, 6),
    [data.activity, tab]
  );

  const subtitle = (a: DashboardActivity) => {
    const bits = [a.kind === "message" ? a.channel : null, a.subtitle, a.amount !== null ? formatMoney(a.amount, data.currency, locale) : null];
    return bits.filter(Boolean).join(" · ");
  };

  return (
    <WidgetCard title={t("title")} subtitle={t("subtitle")} menu={menu}>
      <div className="mt-5 flex flex-wrap gap-1" role="tablist">
        {ACTIVITY_TABS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm transition-colors",
              tab === k ? "bg-surface-elevated font-medium text-text-primary" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {t(`tabs.${k}`)}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-surface-elevated p-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {items.map((a) => {
            const meta = ACTIVITY[a.kind];
            const Icon = meta.icon;
            return (
              <li key={`${a.kind}-${a.entityId}-${a.at}`}>
                <Link href={meta.href(a)} className="group flex gap-4">
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", meta.tone)}>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] text-text-primary group-hover:underline">{t(`kinds.${a.kind}`)}</span>
                    <span className="mt-1 block truncate text-[13px] text-text-secondary">{subtitle(a) || a.title}</span>
                    <span className="mt-1 block text-xs text-text-secondary">{relativeTime(a.at, now, locale)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}
