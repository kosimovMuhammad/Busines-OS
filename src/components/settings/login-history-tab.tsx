"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState } from "@/components/shared/empty-state";
import { useGetLoginHistoryQuery } from "@/lib/api/auditLog.api";
import { intlLocale } from "@/lib/chat/format";

const LIMIT = 20;

export function LoginHistoryTab() {
  const t = useTranslations("pages.settingsSecurity.loginHistory");
  const locale = useLocale();
  const formatter = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" });

  const [page, setPage] = useState(1);
  const { data, isLoading } = useGetLoginHistoryQuery({ page, limit: LIMIT });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : !data || data.data.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("empty")} />
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
                <th className="px-4 py-2 font-normal">{t("columnDate")}</th>
                <th className="px-4 py-2 font-normal">{t("columnDevice")}</th>
                <th className="px-4 py-2 font-normal">{t("columnIp")}</th>
                <th className="px-4 py-2 font-normal">{t("columnStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((entry) => (
                <tr key={entry.id} className={entry.success ? "border-b border-border-soft last:border-0" : "border-b border-border-soft bg-danger-bg/40 last:border-0"}>
                  <td className="px-4 py-2.5 text-text-primary tabular-nums">{formatter.format(new Date(entry.loginAt))}</td>
                  <td className="px-4 py-2.5 text-text-primary">
                    {entry.deviceInfo ?? "—"}
                    {entry.isNewDevice && <span className="ml-2 rounded-full bg-warning-bg px-1.5 py-0.5 text-[11px] text-warning">{t("newDevice")}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-text-secondary tabular-nums">{entry.ipAddress ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${entry.success ? "bg-success-bg text-success" : "bg-danger-bg text-danger"}`}>
                      <span className="size-1.5 rounded-full bg-current" />
                      {entry.success ? t("success") : (entry.failureReason ?? t("failed"))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
