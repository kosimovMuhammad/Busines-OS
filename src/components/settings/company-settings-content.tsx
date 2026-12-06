"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { baseApi } from "@/lib/api/baseApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { signOut } from "@/store/authSlice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRole } from "@/lib/hooks/useRole";
import { Switch } from "@/components/ui/switch";
import {
  useGetCompanyQuery,
  useGetCompanySettingsQuery,
  useDeleteCompanyMutation,
  useUpdateCompanyMutation,
  useUpdateCompanySettingsMutation,
} from "@/lib/api/company.api";
import { SettingsRow } from "./settings-row";

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none disabled:opacity-60";

export function CompanySettingsContent() {
  const t = useTranslations("pages.settings");
  const { hasRole } = useRole();
  const canEdit = hasRole(["Owner", "Admin"]);
  const isOwner = hasRole(["Owner"]);

  const { data: company, isLoading } = useGetCompanyQuery();
  const [updateCompany, { isLoading: isSaving }] = useUpdateCompanyMutation();
  const { data: settings } = useGetCompanySettingsQuery();
  const [updateSettings, { isLoading: isTogglingLeads }] =
    useUpdateCompanySettingsMutation();

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [timezone, setTimezone] = useState("");

  const [loadedId, setLoadedId] = useState<string | null>(null);
  if (company && company.id !== loadedId) {
    setLoadedId(company.id);
    setName(company.name);
    setIndustry(company.industry ?? "");
    setTimezone(company.timezone);
  }

  if (isLoading || !company) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full max-w-lg" />
      </div>
    );
  }

  const handleSave = async () => {
    try {
      await updateCompany({
        name,
        industry: industry || undefined,
        timezone: timezone || undefined,
      }).unwrap();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    // design I44: sections as rows (details, then how leads are handled)
    <div className="max-w-5xl">
      <SettingsRow title={t("rows.details")} hint={t("rows.detailsHint")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="settings-name"
              className="text-[12px] font-medium text-text-secondary"
            >
              {t("name")}
            </label>
            <input
              id="settings-name"
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-industry"
              className="text-[12px] font-medium text-text-secondary"
            >
              {t("industry")}
            </label>
            <input
              id="settings-industry"
              className={inputClass}
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              disabled={!canEdit}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-timezone"
              className="text-[12px] font-medium text-text-secondary"
            >
              {t("timezone")}
            </label>
            <input
              id="settings-timezone"
              className={inputClass}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={!canEdit}
              placeholder="Asia/Dushanbe"
            />
          </div>
        </div>
        {canEdit && (
          <Button
            type="button"
            className="mt-4"
            onClick={handleSave}
            disabled={isSaving || !name.trim()}
          >
            {isSaving && <Loader2 className="size-4 animate-spin" />}
            {t("save")}
          </Button>
        )}
      </SettingsRow>
      <SettingsRow title={t("rows.leads")} hint={t("rows.leadsHint")}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <label
              htmlFor="settings-auto-lead"
              className="text-[13px] font-medium text-text-primary"
            >
              {t("autoLead.title")}
            </label>
            <p className="text-[12px] text-text-secondary">
              {t("autoLead.description")}
            </p>
          </div>
          <Switch
            id="settings-auto-lead"
            checked={settings?.autoCreateLeadDeals ?? false}
            disabled={!canEdit || !settings || isTogglingLeads}
            onCheckedChange={(checked) => {
              void updateSettings({ autoCreateLeadDeals: checked });
            }}
          />
        </div>
      </SettingsRow>
      <SettingsRow title={t("rows.danger")} hint={t("rows.dangerHint")}>
        {isOwner ? (
          <DeleteCompanyDialog companyName={company.name} />
        ) : (
          <p className="text-[12px] text-text-secondary">{t("deleteCompany.ownerOnly")}</p>
        )}
      </SettingsRow>
    </div>
  );
}

// Permanent delete of the whole company. The owner types the exact company name and their password;
// the server checks both again.
function DeleteCompanyDialog({ companyName }: { companyName: string }) {
  const t = useTranslations("pages.settings.deleteCompany");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteCompany, { isLoading }] = useDeleteCompanyMutation();
  const email = useAppSelector((s) => s.auth.user?.email ?? "");

  const nameMatches = typedName.trim() === companyName.trim();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setTypedName("");
      setPassword("");
      setError(null);
    }
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await deleteCompany({ currentPassword: password, companyName: typedName }).unwrap();
      toast.success(t("done"));
      dispatch(signOut());
      dispatch(baseApi.util.resetApiState());
      router.push("/login");
    } catch (e) {
      const message = (e as { data?: { message?: string } })?.data?.message ?? "";
      const status = (e as { status?: number })?.status;
      if (status === 400 && /password/i.test(message)) setError(t("wrongPassword"));
      else if (status === 400 && /name/i.test(message)) setError(t("wrongName"));
      else setError(tCommon("error.generic"));
    }
  };

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        {t("button")}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameMatches && password && !isLoading) void handleDelete();
            }}
          >
            {/* Password managers fill the text field before a password field with the login email;
                this hidden username field takes that role so the company-name field stays empty. */}
            <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
            <div className="space-y-1.5">
              <label htmlFor="delete-company-name" className="text-[12px] font-medium text-text-secondary">
                {t("typeName", { name: companyName })}
              </label>
              <input
                id="delete-company-name"
                className={inputClass}
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                name="confirm-company-name"
                autoComplete="off"
                data-1p-ignore
                data-lpignore="true"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="delete-company-password" className="text-[12px] font-medium text-text-secondary">
                {t("password")}
              </label>
              <input
                id="delete-company-password"
                type="password"
                className={inputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {error && <p className="text-[12px] text-danger">{error}</p>}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>{t("cancel")}</DialogClose>
              <Button type="submit" variant="destructive" disabled={!nameMatches || !password || isLoading}>
                {isLoading && <Loader2 className="size-4 animate-spin" />}
                {t("confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
