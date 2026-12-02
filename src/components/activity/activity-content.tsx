"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useGetActivityLogQuery } from "@/lib/api/activityLog.api";
import { intlLocale } from "@/lib/chat/format";
import { useRole } from "@/lib/hooks/useRole";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { AuditLogTab } from "@/components/settings/audit-log-tab";
import { cn } from "@/lib/utils";
import type { ActivityLogEntry } from "@/types/api";

type Scope = "all" | "Contact" | "Deal" | "Task" | "Invoice";
const LIMIT = 25;
const HREF: Record<string, string> = { Contact: "/contacts", Deal: "/deals", Invoice: "/invoices", Contract: "/contracts" };

function initials(name: string | null | undefined) {
  return ((name ?? "").split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]).join("") || "?").toUpperCase();
}

// Bookkeeping fields that change on every save: not worth a line in the log.
const NOISE = /^(UpdatedAt|CreatedAt|RowVersion|Last\w*NotifiedAt|Id|CompanyId)$/i;
const short = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 32 ? s.slice(0, 31) + "…" : s;
};

/** "Stage: 1 → 2" out of the stored change set ({ field: { before, after } }). */
function changes(json: string | null): string {
  if (!json) return "";
  try {
    const v = JSON.parse(json) as Record<string, unknown>;
    return Object.entries(v)
      .filter(([k]) => !NOISE.test(k))
      .slice(0, 2)
      .map(([k, x]) => {
        if (x && typeof x === "object" && ("after" in x || "before" in x)) {
          const o = x as { before?: unknown; after?: unknown };
          return `${k}: ${short(o.before)} → ${short(o.after)}`;
        }
        return `${k}: ${short(x)}`;
      })
      .join(" · ");
  } catch {
    return "";
  }
}
const entityOf = (type: string) => (type === "TaskItem" ? "Task" : type);

/** Design H40: who did what (activity) and, for Owner/Admin, the security audit. */
export function ActivityContent() {
  const t = useTranslations("pages.activity");
  const locale = intlLocale(useLocale());
  const { hasRole } = useRole();
  const canAudit = hasRole(["Owner", "Admin"]);
  const [tab, setTab] = useState<"activity" | "audit">("activity");
  const [scope, setScope] = useState<Scope>("all");
  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetActivityLogQuery({ page, limit: LIMIT });
  const rows = (data?.data ?? []).filter((r) => scope === "all" || entityOf(r.entityType) === scope);
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

  const object = (r: ActivityLogEntry) => {
    const type = entityOf(r.entityType);
    const label = t.has(`entity.${type}`) ? t(`entity.${type}`) : type;
    const base = HREF[type];
    return base ? (
      <Link href={`${base}/${r.entityId}`} className="text-accent-text hover:underline">
        {label}
      </Link>
    ) : (
      <span className="text-text-secondary">{label}</span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-4 border-b border-border-subtle" role="tablist">
        {(["activity", "audit"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px h-9 border-b-2 text-[13px]",
              tab === k ? "border-accent-primary font-medium text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            {t(`tabs.${k}`)}
          </button>
        ))}
      </div>

      {tab === "audit" ? (
        canAudit ? (
          <AuditLogTab />
        ) : (
          <div className="flex min-h-[320px] items-center justify-center rounded-[10px] border border-border-subtle bg-surface">
            <div className="max-w-sm text-center">
              <p className="text-[14px] font-semibold text-text-primary">{t("auditLockedTitle")}</p>
              <p className="mt-1 text-[13px] text-text-secondary">{t("auditLockedText")}</p>
            </div>
          </div>
        )
      ) : (
        <>
          <div className="flex w-fit rounded-md bg-fill p-0.5" role="tablist">
            {(["all", "Contact", "Deal", "Task", "Invoice"] as Scope[]).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={scope === s}
                onClick={() => setScope(s)}
                className={cn(
                  "h-7 rounded-[5px] px-2.5 text-[12px]",
                  scope === s ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
                )}
              >
                {t(`scope.${s}`)}
              </button>
            ))}
          </div>

          {isLoading ? (
            <Skeleton className="h-72 w-full rounded-[10px]" />
          ) : rows.length === 0 ? (
            <p className="rounded-[10px] border border-border-subtle bg-surface py-14 text-center text-[13px] text-text-tertiary">{t("empty")}</p>
          ) : (
            <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
              <table className="w-full min-w-[760px] text-[13px]">
                <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
                  <tr>
                    <th className="h-9 px-3 font-medium">{t("col.time")}</th>
                    <th className="h-9 px-3 font-medium">{t("col.who")}</th>
                    <th className="h-9 px-3 font-medium">{t("col.action")}</th>
                    <th className="h-9 px-3 font-medium">{t("col.object")}</th>
                    <th className="h-9 px-3 font-medium">{t("col.details")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-border-soft last:border-0 hover:bg-fill">
                      <td className="h-10 px-3 whitespace-nowrap text-text-secondary tabular-nums">{time(r.createdAt)}</td>
                      <td className="px-3">
                        <span className="flex items-center gap-2">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-fill text-[9px] font-semibold text-text-secondary">
                            {initials(r.userName ?? t("system"))}
                          </span>
                          <span className="truncate text-text-primary">{r.userName ?? t("system")}</span>
                        </span>
                      </td>
                      <td className="px-3 text-text-secondary">{t.has(`action.${r.action.toLowerCase()}`) ? t(`action.${r.action.toLowerCase()}`) : r.action}</td>
                      <td className="px-3">{object(r)}</td>
                      <td className="max-w-[320px] truncate px-3 text-[12px] text-text-tertiary">{changes(r.changesJson)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && data.total > LIMIT && <Pagination page={page} totalPages={Math.ceil(data.total / LIMIT)} onPageChange={setPage} />}
        </>
      )}
    </div>
  );
}
