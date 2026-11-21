"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Activity,
  ArrowUpRight,
  CircleHelp,
  LayoutGrid,
  List,
  MoreHorizontal,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Webhook,
  Zap,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AiAvatar } from "@/components/ai/ai-ui";
import {
  useGetWorkflowsOverviewQuery,
  useGetWorkflowsQuery,
  useToggleWorkflowMutation,
} from "@/lib/api/workflows.api";
import { cn } from "@/lib/utils";
import type {
  WorkflowOverview,
  WorkflowOverviewItem,
  WorkflowSummary,
} from "@/types/api";
import { DeleteWorkflowDialog } from "./delete-workflow-dialog";
import { WorkflowHistoryDialog } from "./workflow-history-dialog";
import { TemplatesDialog } from "./templates-dialog";
import {
  WorkflowChips,
  formatWhen,
  statusDotClass,
  workflowIcon,
} from "./automation-ui";
import { PageHeader } from "@/components/layout/page-header";

type Filter = "all" | "active" | "off" | "errors";

/** An API without /workflows/overview (not restarted yet): the plain list, no run numbers. */
export function overviewFromList(list: WorkflowSummary[]): WorkflowOverview {
  return {
    stats: {
      active: list.filter((w) => w.isActive).length,
      total: list.length,
      runs7d: 0,
      runsPrev7d: 0,
      successRate: null,
      errors7d: 0,
      workflowsWithErrors: 0,
    },
    items: list.map((w) => ({
      ...w,
      createdByName: null,
      triggerType: null,
      entityType: null,
      cronExpression: null,
      nextRunAtUtc: null,
      conditionCount: 0,
      actionTypes: [],
      runCount: 0,
      runs7d: 0,
      failed7d: 0,
      lastRunAt: null,
      lastStatus: null,
    })),
  };
}
type View = "grid" | "list";

export function AutoToggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked
          ? "bg-accent-primary"
          : "bg-surface-elevated ring-1 ring-border-subtle",
      )}
    >
      <span
        className={cn(
          "absolute size-[18px] rounded-full transition-transform",
          checked
            ? "translate-x-[23px] bg-[#0b0b12]"
            : "translate-x-[3px] bg-text-tertiary/60",
        )}
      />
    </button>
  );
}

function Stat({
  icon: Icon,
  label,
  children,
  hint,
  aside,
}: {
  icon: typeof Zap;
  label: string;
  children: React.ReactNode;
  hint: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 lg:px-8 lg:first:pl-0 lg:last:pr-0">
      <div className="min-w-0 space-y-2">
        <p className="flex items-center gap-2 text-sm text-text-secondary">
          <Icon className="size-4" />
          {label}
        </p>
        <div className="flex items-baseline gap-2">{children}</div>
        <p className="text-xs text-text-secondary">{hint}</p>
      </div>
      {aside}
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const r = 18;
  const len = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-hidden>
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="var(--surface-elevated)"
        strokeWidth="3.5"
      />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="var(--ai-teal)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={`${(len * value) / 100} ${len}`}
      />
    </svg>
  );
}

function CardMenu({
  item,
  onHistory,
  onDelete,
}: {
  item: WorkflowOverviewItem;
  onHistory: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("pages.automation.list");
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("menu")}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex size-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
      >
        <MoreHorizontal className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => router.push(`/automation/${item.id}`)}>
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onHistory}>{t("history")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LastRun({ item }: { item: WorkflowOverviewItem }) {
  const t = useTranslations("pages.automation.list");
  const locale = useLocale();
  return (
    <span className="flex items-center gap-2 text-xs text-text-secondary">
      <span
        className={cn(
          "size-1.5 rounded-full",
          item.lastRunAt ? statusDotClass(item.lastStatus) : "bg-ai-teal",
        )}
      />
      {item.lastRunAt ? formatWhen(item.lastRunAt, locale) : t("neverRan")}
    </span>
  );
}

export function AutomationList() {
  const t = useTranslations("pages.automation.list");
  const tc = useTranslations("pages.automation");
  const locale = useLocale();
  const router = useRouter();
  const overviewQuery = useGetWorkflowsOverviewQuery();
  // 404/405 = an API build from before /workflows/overview; fall back to the plain list.
  const overviewMissing =
    overviewQuery.isError &&
    [404, 405].includes(
      Number((overviewQuery.error as { status?: unknown } | undefined)?.status),
    );
  const listQuery = useGetWorkflowsQuery(undefined, { skip: !overviewMissing });
  const data = overviewMissing
    ? listQuery.data
      ? overviewFromList(listQuery.data)
      : undefined
    : overviewQuery.data;
  const isLoading =
    overviewQuery.isLoading || (overviewMissing && listQuery.isLoading);
  const isError = overviewMissing ? listQuery.isError : overviewQuery.isError;
  const refetch = overviewMissing ? listQuery.refetch : overviewQuery.refetch;
  const [toggle] = useToggleWorkflowMutation();
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<View>("grid");
  const [search, setSearch] = useState("");
  const [historyFor, setHistoryFor] = useState<WorkflowOverviewItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState<WorkflowOverviewItem | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const items = useMemo(() => data?.items ?? [], [data]);
  const counts = {
    all: items.length,
    active: items.filter((i) => i.isActive).length,
    off: items.filter((i) => !i.isActive).length,
    errors: items.filter((i) => i.failed7d > 0).length,
  };
  const shown = items.filter((i) => {
    if (filter === "active" && !i.isActive) return false;
    if (filter === "off" && i.isActive) return false;
    if (filter === "errors" && i.failed7d === 0) return false;
    const q = search.trim().toLowerCase();
    return (
      !q ||
      i.name.toLowerCase().includes(q) ||
      (i.description ?? "").toLowerCase().includes(q)
    );
  });

  const onToggle = async (item: WorkflowOverviewItem) => {
    try {
      await toggle(item.id).unwrap();
      toast.success(item.isActive ? t("turnedOff") : t("turnedOn"));
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const stats = data?.stats;
  const change =
    stats && stats.runsPrev7d > 0
      ? ((stats.runs7d - stats.runsPrev7d) / stats.runsPrev7d) * 100
      : null;
  const number = (v: number, digits = 0) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v);

  return (
    <div className="space-y-8">
      <PageHeader
        title={tc("title")}
        subtitle={tc("subtitle")}
        actions={
          <>
            <Link
              href="/automation/webhooks"
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-border-subtle px-4 text-[15px] font-semibold text-text-primary hover:bg-surface-elevated"
            >
              <Webhook className="size-4" />
              {t("webhooks")}
            </Link>
            <button
              type="button"
              onClick={() => setTemplatesOpen(true)}
              className="inline-flex h-12 items-center gap-2 rounded-xl border border-border-subtle px-5 text-[15px] font-semibold text-text-primary hover:bg-surface-elevated"
            >
              <LayoutGrid className="size-4" />
              {t("templates")}
            </button>
            <Link
              href="/automation/new"
              className="ai-glow inline-flex h-12 items-center gap-2 rounded-xl bg-accent-primary px-5 text-[15px] font-semibold text-white hover:opacity-90"
            >
              <Plus className="size-4" />
              {t("create")}
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 border-y border-border-subtle py-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border-subtle">
        {isLoading || !stats ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 lg:mx-8" />)
        ) : (
          <>
            <Stat
              icon={Zap}
              label={t("stats.active")}
              hint={t("stats.activeHint")}
            >
              <span className="font-mono text-4xl font-bold text-text-primary">
                {stats.active}
              </span>
              <span className="font-mono text-lg text-text-tertiary">
                / {stats.total}
              </span>
            </Stat>
            <Stat
              icon={Activity}
              label={t("stats.runs")}
              hint={t("stats.runsHint")}
            >
              <span className="font-mono text-4xl font-bold text-text-primary">
                {number(stats.runs7d)}
              </span>
              {change !== null && (
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 font-mono text-xs",
                    change >= 0
                      ? "bg-ai-teal/15 text-ai-teal"
                      : "bg-danger/15 text-danger",
                  )}
                >
                  {change >= 0 ? "↗" : "↘"} {number(Math.abs(change), 1)}%
                </span>
              )}
            </Stat>
            <Stat
              icon={ShieldCheck}
              label={t("stats.success")}
              hint={
                stats.successRate === null
                  ? t("stats.noRuns")
                  : stats.successRate >= 95
                    ? t("stats.stable")
                    : t("stats.unstable")
              }
              aside={
                stats.successRate !== null ? (
                  <Ring value={stats.successRate} />
                ) : undefined
              }
            >
              <span className="font-mono text-4xl font-bold text-text-primary">
                {stats.successRate === null
                  ? "—"
                  : number(stats.successRate, 1)}
              </span>
              {stats.successRate !== null && (
                <span className="font-mono text-lg text-text-tertiary">%</span>
              )}
            </Stat>
            <Stat
              icon={CircleHelp}
              label={t("stats.errors")}
              hint={
                stats.workflowsWithErrors > 0
                  ? t("stats.needAttention", {
                      count: stats.workflowsWithErrors,
                    })
                  : t("stats.noErrors")
              }
            >
              <span
                className={cn(
                  "font-mono text-4xl font-bold",
                  stats.errors7d > 0 ? "text-danger" : "text-text-primary",
                )}
              >
                {number(stats.errors7d)}
              </span>
              {stats.errors7d > 0 && (
                <ArrowUpRight className="size-5 text-danger" />
              )}
            </Stat>
          </>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label={t("filterLabel")}
          className="flex flex-wrap gap-6"
        >
          {(["all", "active", "off", "errors"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn(
                "flex items-center gap-2 border-b-2 pb-3 text-[15px] font-medium transition-colors",
                filter === f
                  ? "border-accent-primary text-text-primary"
                  : "border-transparent text-text-secondary hover:text-text-primary",
              )}
            >
              {t(`filters.${f}`)}
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono text-xs",
                  filter === f
                    ? "bg-accent-primary/25 text-accent-text"
                    : "bg-surface-elevated text-text-secondary",
                )}
              >
                {counts[f]}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-text-tertiary" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className="h-11 w-full rounded-xl border border-border-subtle bg-surface pr-3 pl-10 text-sm text-text-primary placeholder:text-text-tertiary focus:ring-2 focus:ring-border-glow focus:outline-none sm:w-72"
            />
          </label>
          <div className="flex rounded-xl border border-border-subtle bg-surface p-1">
            {(["grid", "list"] as View[]).map((v) => {
              const Icon = v === "grid" ? LayoutGrid : List;
              return (
                <button
                  key={v}
                  type="button"
                  aria-label={t(`view.${v}`)}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    "flex size-9 items-center justify-center rounded-lg",
                    view === v
                      ? "bg-surface-elevated text-text-primary"
                      : "text-text-tertiary hover:text-text-primary",
                  )}
                >
                  <Icon className="size-4" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isError ? (
        <div className="flex items-center justify-between rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {t("loadFailed")}
          <button
            type="button"
            className="font-medium underline"
            onClick={() => refetch()}
          >
            {t("retry")}
          </button>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="ai-stars flex min-h-[18rem] flex-col items-center justify-center gap-4 rounded-2xl border border-border-subtle px-6 text-center">
          <Zap className="size-8 text-accent-primary" />
          <p className="text-lg font-semibold text-text-primary">
            {items.length === 0 ? t("emptyTitle") : t("nothingFound")}
          </p>
          {items.length === 0 && (
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setTemplatesOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-subtle px-4 text-sm font-semibold text-text-primary hover:bg-surface-elevated"
              >
                {t("templates")}
              </button>
              <Link
                href="/automation/new"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-primary px-4 text-sm font-semibold text-white"
              >
                <Plus className="size-4" />
                {t("create")}
              </Link>
            </div>
          )}
        </div>
      ) : view === "grid" ? (
        <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {shown.map((item) => {
            const Icon = workflowIcon(item.triggerType, item.conditionCount);
            return (
              <li
                key={item.id}
                onClick={() => router.push(`/automation/${item.id}`)}
                className={cn(
                  "group cursor-pointer rounded-2xl border border-border-subtle bg-surface p-7 transition-colors hover:border-border-glow",
                  !item.isActive && "opacity-60",
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="flex size-11 items-center justify-center rounded-xl border border-border-subtle bg-accent-primary/10 text-accent-primary">
                    <Icon className="size-5" />
                  </span>
                  <div className="flex items-center gap-3">
                    <AutoToggle
                      checked={item.isActive}
                      onChange={() => onToggle(item)}
                      label={t("toggle", { name: item.name })}
                    />
                    <CardMenu
                      item={item}
                      onHistory={() => setHistoryFor(item)}
                      onDelete={() => setDeleting(item)}
                    />
                  </div>
                </div>
                <h3 className="mt-6 text-lg font-bold text-text-primary">
                  {item.name}
                </h3>
                {item.description && (
                  <p className="mt-2 text-sm text-text-secondary">
                    {item.description}
                  </p>
                )}
                <WorkflowChips
                  className="mt-6"
                  triggerType={item.triggerType}
                  entityType={item.entityType}
                  conditionCount={item.conditionCount}
                  actionTypes={item.actionTypes}
                />
                <div className="mt-6 flex items-center justify-between border-t border-border-subtle pt-5">
                  <LastRun item={item} />
                  <span className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHistoryFor(item);
                      }}
                      className="flex items-center gap-1.5 font-mono text-xs text-text-secondary hover:text-text-primary"
                    >
                      <Activity className="size-3.5" />
                      {t("runs", { count: item.runCount })}
                    </button>
                    <span className="h-5 w-px bg-border-subtle" />
                    <span
                      title={item.createdByName ?? undefined}
                      className="scale-75"
                    >
                      <AiAvatar name={item.createdByName ?? "?"} />
                    </span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="space-y-4">
          {shown.map((item) => (
            <li
              key={item.id}
              onClick={() => router.push(`/automation/${item.id}`)}
              className={cn(
                "grid cursor-pointer grid-cols-1 items-center gap-4 rounded-2xl border border-border-subtle bg-surface px-6 py-6 transition-colors hover:border-border-glow md:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1.3fr)_10rem_auto]",
                !item.isActive && "opacity-60",
              )}
            >
              <AutoToggle
                checked={item.isActive}
                onChange={() => onToggle(item)}
                label={t("toggle", { name: item.name })}
              />
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-text-primary">
                  {item.name}
                </h3>
                {item.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-text-secondary">
                    {item.description}
                  </p>
                )}
              </div>
              <WorkflowChips
                triggerType={item.triggerType}
                entityType={item.entityType}
                conditionCount={item.conditionCount}
                actionTypes={item.actionTypes}
              />
              <LastRun item={item} />
              <span className="flex items-center gap-2">
                <span className="scale-75">
                  <AiAvatar name={item.createdByName ?? "?"} />
                </span>
                <CardMenu
                  item={item}
                  onHistory={() => setHistoryFor(item)}
                  onDelete={() => setDeleting(item)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <p className="flex items-center justify-center gap-2 text-sm text-text-secondary">
          <ShieldCheck className="size-4 text-ai-teal" />
          {t("background")}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-8">
        <div className="flex items-center gap-5">
          <span className="flex size-14 items-center justify-center rounded-2xl border border-border-subtle bg-warning/10 text-warning">
            <Sparkles className="size-6" />
          </span>
          <div>
            <p className="text-lg font-bold text-text-primary">
              {t("banner.title")}
            </p>
            <p className="text-sm text-text-secondary">{t("banner.text")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTemplatesOpen(true)}
          className="flex items-center gap-2 text-[15px] font-medium text-warning hover:underline"
        >
          {t("banner.cta")}
          <ArrowUpRight className="size-4" />
        </button>
      </div>

      <WorkflowHistoryDialog
        workflow={historyFor}
        onOpenChange={(open) => !open && setHistoryFor(null)}
      />
      <DeleteWorkflowDialog
        workflow={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      />
      <TemplatesDialog open={templatesOpen} onOpenChange={setTemplatesOpen} />
    </div>
  );
}
