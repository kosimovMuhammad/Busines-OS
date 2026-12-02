"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Building2, Loader2, Plus, Wand2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { PermissionGuard } from "@/components/guards/permission-guard";
import {
  useGetClientCompaniesQuery,
  useImportClientCompaniesMutation,
} from "@/lib/api/clientCompanies.api";
import { useGetCompanySettingsQuery } from "@/lib/api/company.api";
import { cn, formatCurrency } from "@/lib/utils";
import { CompanyFormSheet } from "./company-form-sheet";
import { PageHeader, SearchInput } from "@/components/layout/page-header";

const LIMIT = 20;

/** Two letters for the company chip; quotes and legal forms (ЧДММ, ООО) are skipped. */
export function companyInitials(name: string) {
  const words = name
    .replace(/[«»"']/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/^(ЧДММ|ООО|ЖДММ|ИП|LLC|Ltd)$/i.test(w));
  return (words.slice(0, 2).map((w) => Array.from(w)[0]).join("") || "?").toUpperCase();
}

/** Client companies with their people, open deals and debt; overdue debt stands out. */
export function CompaniesContent() {
  const t = useTranslations("pages.companies");
  const locale = useLocale();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [importCompanies, { isLoading: importing }] =
    useImportClientCompaniesMutation();

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const { data, isLoading, isFetching } = useGetClientCompaniesQuery({
    search: search || undefined,
    page,
    limit: LIMIT,
  });
  const companies = data?.data ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const { data: settings } = useGetCompanySettingsQuery();
  const money = (v: number) =>
    formatCurrency(v, settings?.currency || "TJS", locale);

  const runImport = async () => {
    try {
      const r = await importCompanies().unwrap();
      toast.success(
        r.created + r.linked > 0
          ? t("imported", { created: r.created, linked: r.linked })
          : t("importedNothing"),
      );
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const importButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={runImport}
      disabled={importing}
      title={t("importHint")}
    >
      {importing ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Wand2 className="size-3.5" />
      )}
      {t("import")}
    </Button>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        beside={data ? <span className="text-[13px] text-text-tertiary tabular-nums">{data.total}</span> : null}
        actions={
          <>
            <PermissionGuard module="contacts" action="create">
              <div className="flex flex-wrap gap-2">
                {importButton}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setFormOpen(true)}
                >
                  <Plus className="size-3.5" />
                  {t("create")}
                </Button>
              </div>
            </PermissionGuard>
          </>
        }
      />

      <SearchInput value={searchInput} onChange={setSearchInput} placeholder={t("search")} />

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[10px] border border-dashed border-border-subtle px-6 py-12 text-center">
          <Building2 className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">
            {search ? t("notFound") : t("empty")}
          </p>
          {!search && (
            <PermissionGuard module="contacts" action="create">
              {importButton}
            </PermissionGuard>
          )}
        </div>
      ) : (
        <div
          className={cn(
            "overflow-x-auto rounded-[10px] border border-border-subtle bg-surface",
            isFetching && "opacity-70",
          )}
        >
          <table className="w-full min-w-[720px] text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
                <th className="h-9 px-3 font-normal">{t("columns.name")}</th>
                <th className="h-9 px-3 font-normal">{t("columns.people")}</th>
                <th className="h-9 px-3 font-normal">
                  {t("columns.openDeals")}
                </th>
                <th className="h-9 px-3 text-right font-normal">
                  {t("columns.won")}
                </th>
                <th className="h-9 px-3 text-right font-normal">
                  {t("columns.debt")}
                </th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-border-soft last:border-0 hover:bg-fill"
                >
                  <td className="px-3 py-2">
                    <Link
                      href={`/companies/${c.id}`}
                      className="inline-flex items-center gap-2 font-medium text-text-primary hover:underline"
                    >
                      <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-[5px] border border-border-subtle bg-fill text-[9px] font-semibold text-text-secondary">
                        {companyInitials(c.name)}
                      </span>
                      {c.name}
                    </Link>
                    {(c.taxId || c.industry) && (
                      <p className="pl-8 text-[11px] text-text-tertiary">
                        {[
                          c.taxId && t("taxIdShort", { value: c.taxId }),
                          c.industry,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-text-secondary">
                    {c.contactCount}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-text-secondary">
                    {c.openDeals > 0
                      ? `${c.openDeals} · ${money(c.openDealsValue)}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-text-secondary">
                    {c.wonValue > 0 ? money(c.wonValue) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.debt > 0 ? (
                      <>
                        <span className="font-medium text-text-primary">
                          {money(c.debt)}
                        </span>
                        {c.overdue > 0 && (
                          <span className="block text-xs text-danger">
                            {t("overdueShort", { value: money(c.overdue) })}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-text-tertiary">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      )}

      <CompanyFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        company={null}
      />
    </div>
  );
}
