"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Receipt } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/layout/page-header";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { useGetInvoicesQuery } from "@/lib/api/invoices.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { cn } from "@/lib/utils";
import type { InvoiceSummary } from "@/types/api";
import type { InvoiceStatus } from "@/types/enums";
import { RangeLabel, cardClass, useMoney } from "./finance-ui";
import { INVOICE_STATUSES, InvoiceMenu, type InvoiceActions } from "./invoice-menu";
import { intlLocale } from "@/lib/chat/format";

const LIMIT = 10;

/** The invoices tab: status pills with counts, a search, the table and its pages. */
export function InvoicesPanel({ summary, actions }: { summary?: InvoiceSummary; actions: InvoiceActions }) {
  const t = useTranslations("pages.finance.invoices");
  const tStatus = useTranslations("enums.invoiceStatus");
  const locale = useLocale();
  const money = useMoney(locale);
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "2-digit", year: "numeric" });

  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching } = useGetInvoicesQuery({
    status: status || undefined,
    search: search.trim() || undefined,
    page,
    limit: LIMIT,
  });
  const rows = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const today = new Date().toISOString().slice(0, 10);

  const pills: { value: InvoiceStatus | ""; label: string; count?: number }[] = [
    { value: "", label: t("all"), count: summary?.totalCount },
    ...INVOICE_STATUSES.map((s) => ({ value: s, label: tStatus(s), count: summary?.countByStatus[s] })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-0.5 rounded-md bg-fill p-0.5" role="tablist" aria-label={t("statusFilter")}>
          {pills.map((p) => {
            const active = status === p.value;
            return (
              <button
                key={p.value || "all"}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatus(p.value);
                  setPage(1);
                }}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] transition-colors",
                  active ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
                )}
              >
                {p.label}
                {p.count != null && (
                  <span className="text-[12px] text-text-tertiary tabular-nums">{p.count}</span>
                )}
              </button>
            );
          })}
        </div>
        <SearchInput
          value={searchInput}
          onChange={(v) => {
            setSearchInput(v);
            setPage(1);
          }}
          placeholder={t("search")}
          className="ml-auto max-w-64"
        />
      </div>

      <div className={cn(cardClass, "overflow-x-auto")}>
        <table className="w-full min-w-[760px] text-[13px]">
          <thead>
            <tr className="border-b border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
              <th className="px-4 py-2.5 font-normal">{t("number")}</th>
              <th className="px-4 py-2.5 font-normal">{t("client")}</th>
              <th className="px-4 py-2.5 text-right font-normal">{t("amount")}</th>
              <th className="px-4 py-2.5 font-normal">{t("status")}</th>
              <th className="px-4 py-2.5 font-normal">{t("date")}</th>
              <th className="px-4 py-2.5 font-normal">{t("due")}</th>
              <th className="w-12 px-4 py-2.5" aria-label={t("actions")} />
            </tr>
          </thead>
          <tbody>
            {isLoading || (isFetching && rows.length === 0)
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border-subtle last:border-0">
                    <td colSpan={7} className="px-5 py-4">
                      <Skeleton className="h-9 w-full" />
                    </td>
                  </tr>
                ))
              : rows.map((inv) => {
                  const late = (inv.status === "Overdue" || inv.status === "Sent") && inv.dueDate.slice(0, 10) < today;
                  const name = inv.contactName?.trim() || "—";
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => actions.open(inv)}
                      className={cn(
                        "cursor-pointer border-b border-border-soft transition-colors last:border-0 hover:bg-fill/60",
                        isFetching && "opacity-60"
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            actions.open(inv);
                          }}
                          className="font-medium text-text-primary tabular-nums hover:underline"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="truncate text-text-primary">{name}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap text-text-primary tabular-nums">
                        {money(inv.amount)} {inv.currency}
                      </td>
                      <td className="px-4 py-2.5">
                        <InvoiceStatusBadge status={inv.status} />
                      </td>
                      <td className="px-4 py-2.5 text-text-tertiary tabular-nums">{date.format(new Date(inv.issueDate))}</td>
                      <td className={cn("px-4 py-2.5 tabular-nums", late ? "text-danger" : "text-text-tertiary")}>
                        {date.format(new Date(inv.dueDate))}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <InvoiceMenu invoice={inv} actions={actions} />
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
        {!isLoading && !isFetching && rows.length === 0 && (
          <EmptyState icon={Receipt} title={search || status ? t("nothingFound") : t("empty")} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RangeLabel page={page} limit={LIMIT} total={total}>
          {(from, to) => t("range", { from, to, total })}
        </RangeLabel>
        <div className="ml-auto">
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      </div>
    </div>
  );
}
