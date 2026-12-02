"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleCheck,
  FileSignature,
  Handshake,
  MessageCircle,
  Send,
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
  DashboardMeeting,
} from "@/types/api";
import { Money, WidgetCard, formatMoney, relativeTime } from "./home-ui";
import { intlLocale } from "@/lib/chat/format";

type Common = { data: DashboardHome; menu: ReactNode };

// ---------------------------------------------------------------- KPI cards

/** Design B6: revenue this month, open deals, lead → deal conversion and what is still to be paid. */
export function KpiCards({ data }: { data: DashboardHome }) {
  const t = useTranslations("pages.dashboard.home.kpi");
  const locale = useLocale();
  const num = (v: number, digits = 1) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(v);
  const monthName = (offset: number) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
    return new Intl.DateTimeFormat(intlLocale(locale), { month: "long" }).format(d);
  };
  const revenue = data.kpis.find((k) => k.key === "revenue");
  const stages = data.funnel.stages;
  const open = stages.filter((s) => s.stage !== "Won" && s.stage !== "Lost");
  const openCount = open.reduce((n, s) => n + s.count, 0);
  const total = stages.reduce((n, s) => n + s.count, 0);
  const won = stages.find((s) => s.stage === "Won")?.count ?? 0;
  const change = revenue?.changePercent;

  const tiles: { key: string; href: string; title: string; value: ReactNode; caption: ReactNode; danger?: boolean }[] = [
    {
      key: "revenue",
      href: "/deals",
      title: t("month.title", { month: monthName(0) }),
      value: <Money value={revenue?.value ?? 0} currency={data.currency} locale={locale} />,
      caption:
        change != null ? (
          <>
            {t("month.vs", { month: monthName(-1) })}{" "}
            <span className={cn("tabular-nums", change < 0 && "text-danger")}>
              {change > 0 ? "+" : ""}
              {num(change)} %
            </span>
          </>
        ) : (
          t("revenue.caption", { count: revenue?.count ?? 0 })
        ),
    },
    {
      key: "deals",
      href: "/deals",
      title: t("openDeals.title"),
      value: (
        <>
          {openCount} · {new Intl.NumberFormat(intlLocale(locale), { notation: "compact", maximumFractionDigits: 2 }).format(data.funnel.openValue)}
        </>
      ),
      caption: t("openDeals.caption", { currency: data.currency }),
    },
    {
      key: "conversion",
      href: "/reports",
      title: t("conversion.title"),
      value: <>{num(data.funnel.conversionPercent)} %</>,
      caption: t("conversion.caption", { won, total }),
    },
    {
      key: "outstanding",
      href: "/invoices",
      title: t("outstanding.title"),
      value: <Money value={data.finance.outstanding + data.finance.overdue} currency={data.currency} locale={locale} />,
      caption: t("toPay.caption", { count: data.greeting.overdueInvoices }),
      danger: data.greeting.overdueInvoices > 0,
    },
  ];

  // One strip split by 1px lines; revenue is the main tile, the rest support it.
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-border-subtle bg-surface xl:grid-cols-[1.45fr_1fr_1fr_1fr]">
      {tiles.map((tile, i) => (
        <Link
          key={tile.key}
          href={tile.href}
          className={cn(
            "group min-w-0 p-4 transition-colors hover:bg-fill/60",
            i > 0 && "border-l border-border-subtle",
            i === 2 && "max-xl:border-t max-xl:border-l-0",
            i === 3 && "max-xl:border-t"
          )}
        >
          <p className="text-[12px] leading-4 text-text-secondary first-letter:uppercase">{tile.title}</p>
          <p
            className={cn(
              "mt-1.5 truncate leading-tight font-semibold tracking-[-0.01em] text-text-primary tabular-nums",
              i === 0 ? "text-[24px]" : "text-[20px]"
            )}
          >
            {tile.value}
          </p>
          <p className={cn("mt-1.5 text-[12px] leading-4", tile.danger ? "text-danger" : "text-text-secondary")}>{tile.caption}</p>
        </Link>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Revenue chart

function monthShort(period: string, locale: string) {
  const [y, m] = period.split("-").map(Number);
  return new Intl.DateTimeFormat(intlLocale(locale), { month: "short" }).format(new Date(y, (m ?? 1) - 1, 1)).replace(".", "");
}

function compact(value: number, locale: string) {
  return new Intl.NumberFormat(intlLocale(locale), { notation: "compact", maximumFractionDigits: 0 }).format(value);
}

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--border-subtle)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--text-primary)",
};

/** Design B6: monthly bars (the current month in full indigo), the paid amount as an ink tick on each bar. */
export function RevenueWidget({ data, menu, branchLabel }: Common & { branchLabel: string }) {
  const t = useTranslations("pages.dashboard.home.revenue");
  const locale = useLocale();
  const points = data.revenue.months.map((m) => ({ ...m, label: monthShort(m.period, locale) }));
  const hasData = points.some((p) => p.revenue > 0 || p.paid > 0);
  const last = points.length - 1;

  return (
    <WidgetCard
      title={t("title")}
      subtitle={t("subtitle", { branch: branchLabel })}
      menu={
        <span className="flex items-center gap-3">
          <span className="hidden items-center gap-3 text-[11px] text-text-secondary sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px] bg-acc-300" />
              {t("revenue")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-text-primary" />
              {t("paid")}
            </span>
          </span>
          {menu}
        </span>
      }
    >
      <div className="mt-4 h-56">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 16, right: 0, left: 0, bottom: 0 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="var(--border-soft)" />
              <YAxis
                width={52}
                tickLine={false}
                axisLine={false}
                tickCount={4}
                tickFormatter={(v: number) => compact(v, locale)}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval={0}
                tick={({ x, y, payload, index }: { x: string | number; y: string | number; payload: { value: string }; index: number }) => (
                  <text x={x} y={Number(y) + 12} textAnchor="middle" fontSize={11} fontWeight={index === last ? 600 : 400} fill={index === last ? "var(--text-primary)" : "var(--text-tertiary)"}>
                    {payload.value}
                  </text>
                )}
              />
              <Tooltip
                cursor={{ fill: "var(--fill)" }}
                contentStyle={tooltipStyle}
                formatter={(value, name) => [formatMoney(Number(value), data.currency, locale), t(name === "paid" ? "paid" : "revenue")]}
              />
              <Bar dataKey="revenue" radius={[3, 3, 0, 0]} maxBarSize={34}>
                {points.map((_, i) => (
                  <Cell key={i} fill={i === last ? "var(--accent-primary)" : "var(--acc-300)"} />
                ))}
              </Bar>
              <Line
                dataKey="paid"
                stroke="none"
                isAnimationActive={false}
                activeDot={false}
                dot={(props: { cx?: number; cy?: number; index?: number }) => (
                  <line key={props.index} x1={(props.cx ?? 0) - 11} x2={(props.cx ?? 0) + 11} y1={props.cy} y2={props.cy} stroke="var(--text-primary)" strokeWidth={1.5} />
                )}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-[13px] text-text-tertiary">{t("empty")}</div>
        )}
      </div>
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Forecast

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
    const text = t("drivers", { list: new Intl.ListFormat(intlLocale(locale), { type: "conjunction" }).format(drivers) });
    parts.push(text.charAt(0).toLocaleUpperCase(locale) + text.slice(1));
  }
  return parts.join(" ") || t("noStory");
}

/** Design B6: the last months as a solid line, the next 30 days as a dashed continuation. */
export function ForecastWidget({ data, menu, aiEnabled, onMore }: Common & { aiEnabled: boolean; onMore: () => void }) {
  const t = useTranslations("pages.dashboard.home.forecast");
  const locale = useLocale();
  const f = data.forecast;
  const story = useForecastStory(data);
  const history = data.revenue.months.slice(-6).map((m) => ({ label: monthShort(m.period, locale), fact: m.revenue as number | null, plan: null as number | null }));
  if (history.length) history[history.length - 1].plan = history[history.length - 1].fact;
  const lastPeriod = data.revenue.months.at(-1)?.period;
  let nextLabel = t("next");
  if (lastPeriod) {
    const [y, m] = lastPeriod.split("-").map(Number);
    nextLabel = monthShort(`${m === 12 ? y + 1 : y}-${String((m % 12) + 1).padStart(2, "0")}`, locale);
  }
  const points = [...history, { label: nextLabel, fact: null, plan: f.amount }];

  return (
    <WidgetCard
      title={t("title")}
      subtitle={t("confidenceShort", { percent: f.confidencePercent })}
      menu={menu}
    >
      <div className="mt-4 h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border-soft)" />
            <YAxis width={52} tickLine={false} axisLine={false} tickCount={3} tickFormatter={(v: number) => compact(v, locale)} tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} formatter={(value) => [formatMoney(Number(value), data.currency, locale), ""]} />
            <Line dataKey="fact" stroke="var(--accent-primary)" strokeWidth={1.75} dot={false} connectNulls={false} isAnimationActive={false} />
            <Line dataKey="plan" stroke="var(--accent-primary)" strokeWidth={1.75} strokeDasharray="4 3" dot={{ r: 2.5, fill: "var(--accent-primary)" }} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-text-secondary">
        <span className="font-medium text-text-primary tabular-nums">{formatMoney(f.amount, data.currency, locale)}</span> — <span>{story}</span>
      </p>
      {aiEnabled && (
        <button type="button" onClick={onMore} className="mt-2 inline-flex items-center gap-1 self-start text-[12px] font-medium text-accent-text hover:underline">
          {t("more")}
          <ArrowUpRight className="size-3.5" />
        </button>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Funnel

export function FunnelWidget({ data, menu }: Common) {
  const t = useTranslations("pages.dashboard.home.funnel");
  const stages = data.funnel.stages;
  const max = Math.max(1, ...stages.map((s) => s.count));

  return (
    <WidgetCard
      title={t("title")}
      subtitle={`${t("conversion")} ${data.funnel.conversionPercent} %`}
      menu={
        <span className="flex items-center gap-2">
          <Link href="/deals" className="text-[12px] font-medium text-accent-text hover:underline">
            {t("open")}
          </Link>
          {menu}
        </span>
      }
    >
      {stages.every((s) => s.count === 0) ? (
        <p className="mt-6 text-center text-[13px] text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {stages.map((s, i) => {
            const prev = stages[i - 1]?.count ?? 0;
            const conv = i > 0 && prev > 0 && s.stage !== "Lost" ? Math.round((s.count / prev) * 100) : null;
            return (
              <li key={s.stage} className="grid grid-cols-[minmax(0,110px)_minmax(0,1fr)_32px_48px] items-center gap-3 text-[12px]" title={s.topDeals.map((d) => d.client ?? d.title).join(", ")}>
                <span className="truncate text-text-primary">{t(`stages.${s.stage}`)}</span>
                <span className="h-3.5 overflow-hidden rounded-[3px] bg-fill">
                  <span
                    className={cn("block h-full rounded-[3px]", s.stage === "Won" ? "bg-success" : s.stage === "Lost" ? "bg-fill-2" : "bg-accent-primary")}
                    style={{ width: `${(s.count / max) * 100}%`, opacity: s.stage === "Won" || s.stage === "Lost" ? 1 : 1 - i * 0.12 }}
                  />
                </span>
                <span className="text-right font-semibold text-text-primary tabular-nums">{s.count}</span>
                <span className="text-right whitespace-nowrap text-text-tertiary tabular-nums">{conv !== null ? `${conv} %` : ""}</span>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}

// ---------------------------------------------------------------- Branches

/** Design B6: received money per branch against its monthly plan (the tick is 100 %). */
export function BranchesWidget({ data, menu }: Common) {
  const t = useTranslations("pages.dashboard.home.funnel");
  const locale = useLocale();
  const planned = data.branches.filter((b) => b.percent !== null);
  const lagging = [...planned].sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0)).find((b) => (b.percent ?? 100) < 90);
  return (
    <WidgetCard title={t("branchesTitle")} menu={<span className="flex items-center gap-2 text-[11px] text-text-tertiary">{t("tickIsPlan")}{menu}</span>}>
      {planned.length === 0 ? (
        <Link href="/settings/branches" className="mt-4 inline-flex items-center gap-1 text-[13px] text-accent-text hover:underline">
          {t("setPlan")}
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {planned.slice(0, 6).map((b) => {
            const pct = b.percent ?? 0;
            const behind = pct < 90;
            return (
              <li key={b.id} className="grid grid-cols-[minmax(0,90px)_minmax(0,1fr)_auto] items-center gap-3 text-[12px]">
                <span className="truncate text-text-primary">{b.name}</span>
                <span className="relative h-1.5 rounded-full bg-fill">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-accent-primary" style={{ width: `${Math.min(100, pct) * 0.8}%` }} />
                  <span className="absolute -top-1 h-3.5 w-0.5 bg-text-primary" style={{ left: "80%" }} />
                </span>
                <span className="text-right text-text-secondary tabular-nums">
                  {compact(b.revenue, locale)} · <span className={cn(behind ? "text-warning" : "text-text-primary")}>{pct} %</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {lagging && <p className="mt-3 text-[12px] text-text-secondary">{t("lagging", { name: lagging.name, percent: lagging.percent ?? 0 })}</p>}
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
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone: data.timeZone });
  const minutes = (m: DashboardMeeting) => Math.max(0, Math.round((new Date(m.endAt).getTime() - new Date(m.startAt).getTime()) / 60000));

  return (
    <WidgetCard
      title={t("todayCount", { count: data.meetings.length })}
      menu={
        <span className="flex items-center gap-2">
          <Link href="/calendar" className="text-[12px] font-medium text-accent-text hover:underline">
            {t("calendar")}
          </Link>
          {menu}
        </span>
      }
    >
      {data.meetings.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {data.meetings.map((m) => {
            const past = new Date(m.endAt).getTime() <= now;
            return (
              <li key={m.id} className={cn("flex gap-3", past && "opacity-55")}>
                <span className="w-11 shrink-0 text-[12px] leading-tight">
                  <span className="block font-medium text-text-primary tabular-nums">{time.format(new Date(m.startAt))}</span>
                  <span className="text-[11px] text-text-tertiary">{t("duration", { minutes: minutes(m) })}</span>
                </span>
                <div className="min-w-0 flex-1 border-l-2 border-accent-primary pl-2.5">
                  <button type="button" onClick={() => onOpen(m)} className="block max-w-full truncate text-left text-[13px] font-medium text-text-primary hover:underline">
                    {m.title}
                  </button>
                  <span className="block truncate text-[11px] text-text-secondary">
                    {[m.contactName ?? m.client, isUrl(m.location) ? null : m.location].filter(Boolean).join(" · ")}
                    {isUrl(m.location) && !past && (
                      <a href={m.location!.trim()} target="_blank" rel="noreferrer" className="ml-1 font-medium text-accent-text hover:underline">
                        {t("join")}
                      </a>
                    )}
                  </span>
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

export function TasksWidget({ data, menu }: Common) {
  const t = useTranslations("pages.dashboard.home.tasks");
  const locale = useLocale();
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [done, setDone] = useState<Set<string>>(new Set());
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone: data.timeZone });
  const day = new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "2-digit", timeZone: data.timeZone });
  const isToday = (iso: string) => day.format(new Date(iso)) === day.format(new Date());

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
    <WidgetCard
      title={t("mine")}
      menu={
        <span className="flex items-center gap-2 text-[11px] text-text-tertiary tabular-nums">
          {data.tasks.myToday.length}
          {data.tasks.overdue > 0 && <span className="text-danger">· {t("overdueCount", { count: data.tasks.overdue })}</span>}
          {menu}
        </span>
      }
    >
      {data.tasks.myToday.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-tertiary">{t("emptyMine")}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {data.tasks.myToday.map((task) => {
            const checked = done.has(task.id);
            return (
              <li key={task.id} className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label={t("markDone", { title: task.title })}
                  disabled={checked}
                  onClick={() => complete(task.id)}
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                    checked ? "border-success bg-success text-white" : "border-border-strong hover:border-success"
                  )}
                >
                  {checked && <Check className="size-2.5" />}
                </button>
                <Link href="/tasks" className={cn("min-w-0 flex-1 truncate text-[13px] text-text-primary hover:underline", checked && "text-text-tertiary line-through")}>
                  {task.title}
                </Link>
                {task.dueDate && (
                  <span className={cn("shrink-0 text-[11px] tabular-nums", task.overdue && !checked ? "text-danger" : "text-text-tertiary")}>
                    {isToday(task.dueDate) ? time.format(new Date(task.dueDate)) : day.format(new Date(task.dueDate))}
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
  const isReminded = (inv: (typeof f.overdueInvoices)[number]) =>
    reminded.has(inv.id) || (inv.lastRemindedAt !== null && now - new Date(inv.lastRemindedAt).getTime() < REMINDED_FOR_MS);
  const pending = f.overdueInvoices.filter((i) => !isReminded(i));

  const send = async (id: string, quiet = false) => {
    setBusy(id);
    try {
      const result = await remind(id).unwrap();
      setReminded((prev) => new Set(prev).add(id));
      if (!quiet) toast.success(t("sent", { channel: result.channel === "email" ? "E-mail" : "WhatsApp" }));
      return true;
    } catch (e) {
      const status = (e as { status?: unknown })?.status;
      if (status === 422 && !quiet) toast.error(t("noChannel"));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const sendAll = async () => {
    let ok = 0;
    for (const inv of pending) if (await send(inv.id, true)) ok++;
    toast.success(t("sentAll", { count: ok }));
  };

  return (
    <WidgetCard
      title={t("overdueTitle")}
      menu={
        <span className="flex items-center gap-1.5">
          {pending.length > 0 && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={sendAll}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 text-[12px] font-medium whitespace-nowrap text-text-primary hover:bg-fill disabled:opacity-50"
            >
              <Send className="size-3.5" />
              {t("remindAll")}
            </button>
          )}
          {menu}
        </span>
      }
    >
      {f.overdueInvoices.length === 0 ? (
        <p className="mt-4 text-[13px] text-text-tertiary">{t("empty")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-border-soft">
          {f.overdueInvoices.slice(0, 5).map((inv) => {
            const done = isReminded(inv);
            return (
              <li key={inv.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <Link href={`/invoices/${inv.id}`} className="block truncate text-[13px] font-medium text-text-primary hover:underline">
                    {inv.client}
                  </Link>
                  <p className="text-[11px] text-text-secondary">
                    {inv.number} · <span className="text-danger">+{t("days", { days: inv.daysOverdue })}</span>
                  </p>
                </div>
                <Money value={inv.amount} currency={data.currency} locale={locale} className="shrink-0 text-[13px] font-semibold text-text-primary" />
                {done ? (
                  <span title={t("reminded")} className="flex size-7 items-center justify-center text-success">
                    <Check className="size-3.5" />
                    <span className="sr-only">{t("reminded")}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={t("remind")}
                    title={t("remind")}
                    disabled={busy === inv.id}
                    onClick={() => send(inv.id)}
                    className="flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary disabled:opacity-50"
                  >
                    <Send className="size-3.5" />
                  </button>
                )}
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
  payment: { icon: Wallet, tone: "bg-[var(--dash-money-soft)] text-text-primary", href: (a) => `/invoices/${a.entityId}` },
  deal: { icon: Handshake, tone: "bg-accent-primary/10 text-accent-primary", href: (a) => `/deals/${a.entityId}` },
  task: { icon: CircleCheck, tone: "bg-[var(--dash-money-soft)] text-text-primary", href: () => "/tasks" },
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
        <p className="mt-6 rounded-[10px] bg-surface-elevated p-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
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
                    <span className="block text-[13px] text-text-primary group-hover:underline">{t(`kinds.${a.kind}`)}</span>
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
