"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCreateClientCompanyMutation, useUpdateClientCompanyMutation } from "@/lib/api/clientCompanies.api";
import type { ClientCompany, ClientCompanyInput } from "@/types/api";

const FIELDS = ["name", "taxId", "phone", "email", "address", "industry", "notes"] as const;
type Field = (typeof FIELDS)[number];

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

const empty = (c: ClientCompany | null): Record<Field, string> => ({
  name: c?.name ?? "",
  taxId: c?.taxId ?? "",
  phone: c?.phone ?? "",
  email: c?.email ?? "",
  address: c?.address ?? "",
  industry: c?.industry ?? "",
  notes: c?.notes ?? "",
});

/** Create or edit a client company. People join it by company name, so a new one may already have contacts. */
export function CompanyFormSheet({
  open,
  onOpenChange,
  company,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company: ClientCompany | null;
  onCreated?: (c: ClientCompany) => void;
}) {
  const t = useTranslations("pages.companies.form");
  const [values, setValues] = useState(() => empty(company));
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setValues(empty(company));
  }
  const [create, { isLoading: creating }] = useCreateClientCompanyMutation();
  const [update, { isLoading: updating }] = useUpdateClientCompanyMutation();
  const busy = creating || updating;
  const emailOk = !values.email.trim() || /^\S+@\S+\.\S+$/.test(values.email.trim());
  const canSave = values.name.trim().length > 0 && emailOk;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    const body: ClientCompanyInput = { name: values.name.trim() };
    for (const f of FIELDS) if (f !== "name") body[f] = values[f].trim();
    try {
      if (company) {
        await update({ id: company.id, body }).unwrap();
        toast.success(t("saved"));
      } else {
        const created = await create(body).unwrap();
        toast.success(created.contactCount > 0 ? t("createdWithPeople", { count: created.contactCount }) : t("created"));
        onCreated?.(created);
      }
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already surfaces this via a toast (e.g. the name is taken)
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="center" className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{company ? t("editTitle") : t("createTitle")}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {FIELDS.map((f) => (
            <div key={f} className="space-y-1.5">
              <label htmlFor={`company-${f}`} className="text-[12px] font-medium text-text-secondary">
                {t(f)}
                {f === "name" && " *"}
              </label>
              {f === "notes" || f === "address" ? (
                <textarea
                  id={`company-${f}`}
                  className={`${inputClass} min-h-20 resize-none`}
                  value={values[f]}
                  onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                />
              ) : (
                <input
                  id={`company-${f}`}
                  className={inputClass}
                  value={values[f]}
                  placeholder={f === "name" ? t("namePlaceholder") : f === "taxId" ? t("taxIdPlaceholder") : undefined}
                  inputMode={f === "phone" || f === "taxId" ? "tel" : f === "email" ? "email" : undefined}
                  onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                />
              )}
              {f === "email" && !emailOk && <p className="text-xs text-danger">{t("badEmail")}</p>}
            </div>
          ))}
          <div className="mt-auto flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || !canSave}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {company ? t("save") : t("create")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
