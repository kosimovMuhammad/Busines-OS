"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, UserMinus } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import {
  useGetClientCompanyQuery,
  useLinkClientCompanyContactMutation,
  useRemoveClientCompanyMutation,
  useUnlinkClientCompanyContactMutation,
} from "@/lib/api/clientCompanies.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetCompanySettingsQuery } from "@/lib/api/company.api";
import { cn, formatCurrency } from "@/lib/utils";
import { companyInitials } from "./companies-content";
import { CompanyFormSheet } from "./company-form-sheet";
import { intlLocale } from "@/lib/chat/format";

const card = "rounded-[10px] border border-border-subtle bg-surface p-4";

/** One client company: who works there, what is being sold to it and what it owes. */
export function CompanyDetailContent({ id }: { id: string }) {
  const t = useTranslations("pages.companies");
  const tInvoice = useTranslations("enums.invoiceStatus");
  const locale = useLocale();
  const router = useRouter();
  const canEdit = useCanMutate("contacts", "update");
  const { data, isLoading, isError } = useGetClientCompanyQuery(id);
  const { data: settings } = useGetCompanySettingsQuery();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [unlink] = useUnlinkClientCompanyContactMutation();
  const [remove, { isLoading: removing }] = useRemoveClientCompanyMutation();
  const currency = settings?.currency || "TJS";
  const money = (v: number, cur = currency) => formatCurrency(v, cur, locale);
  const date = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });

  const personName = useMemo(() => {
    const m = new Map<string, string>();
    data?.contacts.forEach((c) => m.set(c.id, [c.firstName, c.lastName].filter(Boolean).join(" ")));
    return m;
  }, [data]);

  if (isError) return <p className="py-10 text-center text-sm text-text-tertiary">{t("detail.notFound")}</p>;
  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const c = data.company;
  const openDeals = data.deals.filter((d) => !d.stageType || d.stageType === "Open");
  const unpaid = data.invoices.filter((i) => i.status !== "Paid" && i.status !== "Cancelled");

  const confirmDelete = async () => {
    try {
      await remove(c.id).unwrap();
      toast.success(t("detail.deleted"));
      router.push("/companies");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div className="space-y-4">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[8px] bg-text-primary text-[13px] font-semibold text-background">
            {companyInitials(c.name)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[22px] leading-7 font-semibold text-text-primary">{c.name}</h1>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              {[c.taxId && t("taxIdShort", { value: c.taxId }), c.industry, c.ownerName && t("detail.owner", { name: c.ownerName })]
                .filter(Boolean)
                .join(" · ") || t("detail.noDetails")}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-secondary">
              {c.phone && (
                <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 hover:text-text-primary">
                  <Phone className="size-3.5" />
                  {c.phone}
                </a>
              )}
              {c.email && (
                <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 hover:text-text-primary">
                  <Mail className="size-3.5" />
                  {c.email}
                </a>
              )}
              {c.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5" />
                  {c.address}
                </span>
              )}
            </div>
          </div>
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="size-3.5" />
                {t("detail.edit")}
              </Button>
              <PermissionGuard module="contacts" action="delete">
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteOpen(true)} aria-label={t("detail.delete")}>
                  <Trash2 className="size-3.5" />
                </Button>
              </PermissionGuard>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-2 rounded-[10px] border border-border-subtle bg-surface sm:grid-cols-4 sm:divide-x sm:divide-border-subtle">
          <Stat label={t("detail.debt")} value={money(c.debt)} sub={c.overdue > 0 ? t("overdueShort", { value: money(c.overdue) }) : undefined} danger={c.overdue > 0} />
          <Stat label={t("detail.openDeals")} value={money(c.openDealsValue)} sub={t("detail.dealsCount", { count: c.openDeals })} />
          <Stat label={t("detail.won")} value={money(c.wonValue)} />
          <Stat label={t("detail.people")} value={String(c.contactCount)} />
        </dl>
        {c.notes && <p className="text-[13px] whitespace-pre-wrap text-text-secondary">{c.notes}</p>}
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text-primary">{t("detail.peopleTitle")}</h2>
            {canEdit && <AddPerson companyId={c.id} existing={new Set(data.contacts.map((p) => p.id))} />}
          </div>
          {data.contacts.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-tertiary">{t("detail.noPeople")}</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {data.contacts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/contacts/${p.id}`} className="truncate text-sm font-medium text-text-primary hover:underline">
                      {personName.get(p.id)}
                    </Link>
                    <p className="truncate text-xs text-text-tertiary">{[p.position, p.phone, p.email].filter(Boolean).join(" · ")}</p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void unlink({ id: c.id, contactId: p.id })}
                      aria-label={t("detail.unlink")}
                      title={t("detail.unlink")}
                      className="rounded-md p-1.5 text-text-tertiary hover:bg-surface-elevated hover:text-text-primary"
                    >
                      <UserMinus className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="mb-3 text-sm font-semibold text-text-primary">{t("detail.dealsTitle")}</h2>
          {data.deals.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-tertiary">{t("detail.noDeals")}</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {[...openDeals, ...data.deals.filter((d) => !openDeals.includes(d))].map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/deals/${d.id}`} className="truncate text-sm font-medium text-text-primary hover:underline">
                      {d.title}
                    </Link>
                    <p className="truncate text-xs text-text-tertiary">{[d.stageName, personName.get(d.contactId)].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className={cn("shrink-0 text-sm tabular-nums", d.stageType === "Lost" ? "text-text-tertiary line-through" : "text-text-secondary")}>
                    {money(d.value, d.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className="mb-3 text-sm font-semibold text-text-primary">
          {t("detail.invoicesTitle")}
          {unpaid.length > 0 && <span className="ml-2 font-normal text-text-tertiary">{t("detail.unpaidCount", { count: unpaid.length })}</span>}
        </h2>
        {data.invoices.length === 0 ? (
          <p className="py-6 text-center text-sm text-text-tertiary">{t("detail.noInvoices")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-text-tertiary">
                  <th className="pb-2 font-normal">№</th>
                  <th className="pb-2 font-normal">{t("detail.invoiceStatus")}</th>
                  <th className="pb-2 font-normal">{t("detail.due")}</th>
                  <th className="pb-2 text-right font-normal">{t("detail.amount")}</th>
                  <th className="pb-2 text-right font-normal">{t("detail.left")}</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((i) => {
                  const left = Math.max(0, i.amount - i.paid);
                  const late = left > 0 && i.status !== "Cancelled" && i.status !== "Paid" && new Date(i.dueDate) < new Date();
                  return (
                    <tr key={i.id} className="border-t border-border-subtle">
                      <td className="py-2">
                        <Link href={`/invoices/${i.id}`} className="font-medium text-text-primary hover:underline">
                          {i.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-2 text-text-secondary">{tInvoice(i.status)}</td>
                      <td className={cn("py-2", late ? "text-danger" : "text-text-secondary")}>{date.format(new Date(i.dueDate))}</td>
                      <td className="py-2 text-right tabular-nums text-text-secondary">{money(i.amount, i.currency)}</td>
                      <td className={cn("py-2 text-right font-medium tabular-nums", late ? "text-danger" : left > 0 ? "text-text-primary" : "text-text-tertiary")}>
                        {i.status === "Cancelled" ? "—" : money(left, i.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CompanyFormSheet open={editOpen} onOpenChange={setEditOpen} company={c} />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("detail.deleteTitle", { name: c.name })}</DialogTitle>
            <DialogDescription>{t("detail.deleteText")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>
              {t("form.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={removing}>
              {t("detail.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, sub, danger }: { label: string; value: string; sub?: string; danger?: boolean }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <dt className="text-[11px] text-text-tertiary">{label}</dt>
      <dd className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-text-primary">{value}</dd>
      {sub && <dd className={cn("text-[11px]", danger ? "text-danger" : "text-text-tertiary")}>{sub}</dd>}
    </div>
  );
}

/** Attach an existing contact to this company (search by name or phone). */
function AddPerson({ companyId, existing }: { companyId: string; existing: Set<string> }) {
  const t = useTranslations("pages.companies.detail");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data } = useGetContactsQuery({ search: search.trim() || undefined, limit: 8 }, { skip: !open });
  const [link] = useLinkClientCompanyContactMutation();
  const people = (data?.data ?? []).filter((c) => !existing.has(c.id));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button type="button" variant="outline" size="sm" />}>
        <Plus className="size-3.5" />
        {t("addPerson")}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <label className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background px-2.5">
          <Search className="size-4 text-text-tertiary" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPerson")}
            aria-label={t("searchPerson")}
            className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-tertiary"
          />
        </label>
        <ul className="max-h-72 overflow-y-auto">
          {people.length === 0 && <li className="px-2 py-3 text-center text-xs text-text-tertiary">{t("noMatch")}</li>}
          {people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await link({ id: companyId, contactId: p.id }).unwrap();
                    setOpen(false);
                    setSearch("");
                  } catch {
                    // errorToastMiddleware already surfaces this via a toast
                  }
                }}
                className="flex w-full flex-col rounded-md px-2 py-2 text-left hover:bg-surface-elevated"
              >
                <span className="truncate text-sm text-text-primary">{[p.firstName, p.lastName].filter(Boolean).join(" ")}</span>
                <span className="truncate text-xs text-text-tertiary">{[p.companyName, p.phone].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
