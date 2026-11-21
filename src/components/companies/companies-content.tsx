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
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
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
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-subtle px-6 py-12 text-center">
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
            "overflow-x-auto rounded-2xl border border-border-subtle bg-surface",
            isFetching && "opacity-70",
          )}
        >
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border-subtle text-left text-xs text-text-tertiary">
                <th className="px-4 py-3 font-normal">{t("columns.name")}</th>
                <th className="px-4 py-3 font-normal">{t("columns.people")}</th>
                <th className="px-4 py-3 font-normal">
                  {t("columns.openDeals")}
                </th>
                <th className="px-4 py-3 text-right font-normal">
                  {t("columns.won")}
                </th>
                <th className="px-4 py-3 text-right font-normal">
                  {t("columns.debt")}
                </th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-border-subtle last:border-0 hover:bg-surface-elevated/50"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/companies/${c.id}`}
                      className="font-medium text-text-primary hover:underline"
                    >
                      {c.name}
                    </Link>
                    {(c.taxId || c.industry) && (
                      <p className="text-xs text-text-tertiary">
                        {[
                          c.taxId && t("taxIdShort", { value: c.taxId }),
                          c.industry,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-text-secondary">
                    {c.contactCount}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-text-secondary">
                    {c.openDeals > 0
                      ? `${c.openDeals} · ${money(c.openDealsValue)}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-text-secondary">
                    {c.wonValue > 0 ? money(c.wonValue) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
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
