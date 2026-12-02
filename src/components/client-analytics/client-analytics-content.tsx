"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ListTodo, Loader2, Megaphone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatCurrency } from "@/lib/utils";
import { useCan } from "@/lib/hooks/usePermissions";
import { useRole } from "@/lib/hooks/useRole";
import {
  useCreateFollowUpTasksMutation,
  useGetAbcClientsQuery,
  useGetAbcProductsQuery,
  useGetLostClientsQuery,
  type Period,
} from "@/lib/api/clientAnalytics.api";
import type { AbcClass, AbcReport, LostClient } from "@/types/api";
import { CampaignSheet } from "@/components/campaigns/campaign-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { intlLocale } from "@/lib/chat/format";

export const CLASS_TONE: Record<AbcClass, { bar: string; badge: string }> = {
  A: { bar: "bg-success", badge: "bg-success-bg text-success" },
  B: { bar: "bg-warning", badge: "bg-warning-bg text-warning" },
  C: {
    bar: "bg-text-tertiary/50",
    badge: "bg-surface-elevated text-text-secondary",
  },
};

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "3" / "6" / "12" months back from today, or "year": since 1 January. */
export function periodOf(preset: string, today = new Date()): Period {
  if (preset === "year")
    return { from: `${today.getFullYear()}-01-01`, to: iso(today) };
  const from = new Date(
    today.getFullYear(),
    today.getMonth() - Number(preset),
    today.getDate() + 1,
  );
  return { from: iso(from), to: iso(today) };
}

function PeriodPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useTranslations("clientAnalytics.period");
  return (
    <div
      className="inline-flex rounded-lg border border-border-subtle bg-surface p-0.5"
      role="radiogroup"
      aria-label={t("label")}
    >
      {["3", "6", "12", "year"].map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={value === p}
          onClick={() => onChange(p)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs",
            value === p
              ? "bg-accent-primary text-primary-foreground"
              : "text-text-secondary hover:bg-surface-elevated",
          )}
        >
          {t(p)}
        </button>
      ))}
    </div>
  );
}

function AbcView({
  data,
  isLoading,
  isError,
  kind,
}: {
  data?: AbcReport;
  isLoading: boolean;
  isError: boolean;
  kind: "clients" | "products";
}) {
  const t = useTranslations("clientAnalytics.abc");
  const locale = useLocale();
  const [only, setOnly] = useState<AbcClass | null>(null);
  if (isLoading) return <Skeleton className="h-64 w-full rounded-[10px]" />;
  if (isError || !data)
    return <p className="text-sm text-text-secondary">{t("loadError")}</p>;
  if (data.rows.length === 0)
    return (
      <p className="rounded-[10px] border border-dashed border-border-subtle px-4 py-10 text-center text-sm text-text-secondary">
        {t(`empty.${kind}`)}
      </p>
    );

  const money = (v: number) => formatCurrency(v, data.currency, locale);
  const date = (v: string | null) =>
    v
      ? new Intl.DateTimeFormat(intlLocale(locale), {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(new Date(v))
      : "—";
  const rows = only ? data.rows.filter((r) => r.class === only) : data.rows;
  const href = (r: AbcReport["rows"][number]) =>
    r.kind === "company" && r.id
      ? `/companies/${r.id}`
      : r.kind === "contact" && r.id
        ? `/contacts/${r.id}`
        : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {data.classes.map((c) => (
          <button
            key={c.class}
            type="button"
            aria-pressed={only === c.class}
            onClick={() => setOnly(only === c.class ? null : c.class)}
            className={cn(
              "rounded-[10px] border bg-surface p-4 text-left transition-colors",
              only === c.class
                ? "border-accent-primary"
                : "border-border-subtle hover:bg-surface-elevated/50",
            )}
          >
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs font-semibold",
                  CLASS_TONE[c.class].badge,
                )}
              >
                {c.class}
              </span>
              <span className="text-xs text-text-tertiary">
                {t(`classHint.${c.class}`)}
              </span>
            </span>
            <span className="mt-2 block text-lg font-bold text-text-primary tabular-nums">
              {money(c.revenue)}
            </span>
            <span className="block text-xs text-text-secondary">
              {t(`count.${kind}`, { count: c.count, share: c.sharePercent })}
            </span>
          </button>
        ))}
      </div>

      {/* Share of revenue per class, as one bar */}
      <div
        className="flex h-2 w-full overflow-hidden rounded-full bg-surface-elevated"
        aria-hidden
      >
        {data.classes.map((c) => (
          <span
            key={c.class}
            className={CLASS_TONE[c.class].bar}
            style={{ width: `${c.sharePercent}%` }}
          />
        ))}
      </div>

      <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-left text-xs text-text-tertiary">
              <th className="px-3 py-3 font-normal">#</th>
              <th className="px-3 py-3 font-normal">
                {t(`columns.name.${kind}`)}
              </th>
              <th className="px-3 py-3 font-normal">{t("columns.class")}</th>
              <th className="px-3 py-3 text-right font-normal">
                {t("columns.revenue")}
              </th>
              <th className="px-3 py-3 text-right font-normal">
                {t("columns.share")}
              </th>
              <th className="px-3 py-3 text-right font-normal">
                {t("columns.cumulative")}
              </th>
              <th className="px-3 py-3 text-right font-normal">
                {kind === "products"
                  ? t("columns.quantity")
                  : t("columns.purchases")}
              </th>
              <th className="px-3 py-3 font-normal">{t("columns.last")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const link = href(r);
              return (
                <tr
                  key={`${r.kind}-${r.id ?? r.name}`}
                  className="border-b border-border-subtle last:border-0"
                >
                  <td className="px-3 py-2.5 text-text-tertiary tabular-nums">
                    {r.rank}
                  </td>
                  <td className="px-3 py-2.5">
                    {link ? (
                      <Link
                        href={link}
                        className="font-medium text-text-primary hover:underline"
                      >
                        {r.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-text-primary">
                        {r.name}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-xs font-semibold",
                        CLASS_TONE[r.class].badge,
                      )}
                    >
                      {r.class}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-text-primary tabular-nums">
                    {money(r.revenue)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-text-secondary tabular-nums">
                    {r.sharePercent}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-text-tertiary tabular-nums">
                    {r.cumulativePercent}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-text-secondary tabular-nums">
                    {kind === "products"
                      ? new Intl.NumberFormat(intlLocale(locale)).format(r.quantity ?? 0)
                      : r.purchases}
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    {date(r.lastPurchaseAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-tertiary">{t(`hint.${kind}`)}</p>
    </div>
  );
}

function LostView() {
  const t = useTranslations("clientAnalytics.lost");
  const locale = useLocale();
  const { role } = useRole();
  const canTask = useCan("tasks", "create");
  const canCampaign =
    role === "Owner" || role === "Admin" || role === "Manager";
  const [minDays, setMinDays] = useState(90);
  const { data, isLoading, isError } = useGetLostClientsQuery({ minDays });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [taskOpen, setTaskOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [days, setDays] = useState("1");
  const [createTasks, { isLoading: creating }] =
    useCreateFollowUpTasksMutation();

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const contactIds = rows
    .filter((r) => selected.has(r.id))
    .map((r) => r.contactId);
  if (isLoading) return <Skeleton className="h-64 w-full rounded-[10px]" />;
  if (isError || !data)
    return <p className="text-sm text-text-secondary">{t("loadError")}</p>;

  const money = (v: number) => formatCurrency(v, data.currency, locale);
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const href = (r: LostClient) =>
    r.kind === "company" ? `/companies/${r.id}` : `/contacts/${r.id}`;

  const submitTasks = async () => {
    try {
      const r = await createTasks({
        contactIds,
        title: title.trim() || t("taskDefault"),
        dueInDays: Number(days) || 0,
      }).unwrap();
      toast.success(t("tasksCreated", { count: r.created }));
      setTaskOpen(false);
      setSelected(new Set());
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        actions={
          <>
            <p className="text-sm text-text-secondary">
              {rows.length === 0
                ? t("none")
                : t("summary", {
                    count: rows.length,
                    money: money(data.revenueAtRisk),
                  })}
            </p>
            <label className="flex items-center gap-2 text-xs text-text-secondary">
              {t("threshold")}
              <select
                aria-label={t("threshold")}
                value={minDays}
                onChange={(e) => setMinDays(Number(e.target.value))}
                className="rounded-lg border border-border-subtle bg-surface px-2 py-1 text-sm text-text-primary"
              >
                {[60, 90, 180, 365].map((d) => (
                  <option key={d} value={d}>
                    {t("days", { count: d })}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      />

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent-primary/40 bg-accent-primary/5 px-3 py-2 text-sm">
          <span className="text-text-primary">
            {t("selected", { count: selected.size })}
          </span>
          {canTask && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setTitle(t("taskDefault"));
                setTaskOpen(true);
              }}
            >
              <ListTodo className="size-3.5" />
              {t("createTasks")}
            </Button>
          )}
          {canCampaign && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCampaignOpen(true)}
            >
              <Megaphone className="size-3.5" />
              {t("sendCampaign")}
            </Button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border-subtle text-left text-xs text-text-tertiary">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label={t("selectAll")}
                    checked={allOn}
                    onChange={() =>
                      setSelected(
                        allOn ? new Set() : new Set(rows.map((r) => r.id)),
                      )
                    }
                    className="size-4 accent-[var(--accent-primary)]"
                  />
                </th>
                <th className="px-3 py-3 font-normal">{t("columns.client")}</th>
                <th className="px-3 py-3 font-normal">
                  {t("columns.contact")}
                </th>
                <th className="px-3 py-3 font-normal">{t("columns.last")}</th>
                <th className="px-3 py-3 font-normal">{t("columns.rhythm")}</th>
                <th className="px-3 py-3 text-right font-normal">
                  {t("columns.lifetime")}
                </th>
                <th className="px-3 py-3 font-normal">{t("columns.owner")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-border-subtle last:border-0"
                >
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      aria-label={t("select", { name: r.name })}
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      className="size-4 accent-[var(--accent-primary)]"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <Link
                      href={href(r)}
                      className="font-medium text-text-primary hover:underline"
                    >
                      {r.name}
                    </Link>
                    <span className="mt-0.5 flex flex-wrap gap-1">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[11px]",
                          r.status === "lost"
                            ? "bg-danger-bg text-danger"
                            : "bg-warning-bg text-warning",
                        )}
                      >
                        {t(`status.${r.status}`)}
                      </span>
                      {r.hasOpenTask && (
                        <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[11px] text-text-secondary">
                          {t("hasTask")}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    <span className="block">{r.contactName}</span>
                    {r.phone && (
                      <a
                        href={`tel:${r.phone}`}
                        className="text-xs text-accent-text hover:underline"
                      >
                        {r.phone}
                      </a>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    <span className="block text-text-primary">
                      {t("daysAgo", { count: r.daysSince })}
                    </span>
                    <span className="text-xs text-text-tertiary">
                      {new Intl.DateTimeFormat(intlLocale(locale), {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }).format(new Date(r.lastPurchaseAt))}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    {t("purchases", { count: r.purchases })}
                    {r.averageIntervalDays != null && (
                      <span className="block text-xs text-text-tertiary">
                        {t("every", { count: r.averageIntervalDays })}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-text-primary tabular-nums">
                    {money(r.lifetimeRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    {r.ownerName ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-text-tertiary">
        {t("hint", { days: data.minDays })}
      </p>

      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("tasksTitle", { count: contactIds.length })}
            </DialogTitle>
            <DialogDescription>{t("tasksText")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">
                {t("taskTitle")}
              </span>
              <input
                aria-label={t("taskTitle")}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-text-secondary">
                {t("dueIn")}
              </span>
              <input
                aria-label={t("dueIn")}
                inputMode="numeric"
                value={days}
                onChange={(e) =>
                  setDays(e.target.value.replace(/\D/g, "").slice(0, 3))
                }
                className="w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
              />
            </label>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTaskOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              onClick={submitTasks}
              disabled={creating || !title.trim()}
            >
              {creating && <Loader2 className="size-3.5 animate-spin" />}
              {t("create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mounted only while open, so its debounced audience preview starts from the picked clients. */}
      {campaignOpen && (
        <CampaignSheet
          open
          onOpenChange={setCampaignOpen}
          onCreated={() => setSelected(new Set())}
          presetContactIds={contactIds}
        />
      )}
    </div>
  );
}

/** ABC analysis of clients and products, and the clients who stopped buying - with what to do about them. */
export function ClientAnalyticsContent() {
  const t = useTranslations("clientAnalytics");
  const [preset, setPreset] = useState("12");
  const period = periodOf(preset);
  const clients = useGetAbcClientsQuery(period);
  const products = useGetAbcProductsQuery(period);
  // the Analytics summary links straight to a tab (?tab=lost)
  const initialTab = useSearchParams()?.get("tab");
  const [tab, setTab] = useState(
    initialTab === "products" || initialTab === "lost" ? initialTab : "clients",
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">
            {t("title")}
          </h1>
          <p className="text-sm text-text-secondary">{t("subtitle")}</p>
        </div>
        {tab !== "lost" && <PeriodPicker value={preset} onChange={setPreset} />}
      </div>
      <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
        <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
          <TabsTrigger value="clients">{t("tabs.clients")}</TabsTrigger>
          <TabsTrigger value="products">{t("tabs.products")}</TabsTrigger>
          <TabsTrigger value="lost">{t("tabs.lost")}</TabsTrigger>
        </TabsList>
        <TabsContent value="clients" className="mt-4">
          <AbcView
            data={clients.data}
            isLoading={clients.isLoading}
            isError={clients.isError}
            kind="clients"
          />
        </TabsContent>
        <TabsContent value="products" className="mt-4">
          <AbcView
            data={products.data}
            isLoading={products.isLoading}
            isError={products.isError}
            kind="products"
          />
        </TabsContent>
        <TabsContent value="lost" className="mt-4">
          <LostView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
