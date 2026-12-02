"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { AuthBrand } from "@/components/layout/auth-brand";
import { useRouter } from "@/i18n/navigation";
import { useAppSelector } from "@/store/hooks";
import { useCompleteProfileMutation } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { cn } from "@/lib/utils";
import { ageOn } from "@/lib/auth/age";
import type { UserRole } from "@/types/enums";

const inputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none";
const labelClass = "text-[12px] font-medium text-text-primary";

const MIN_AGE = 14;
const MAX_AGE = 100;

const phoneDigits = (p: string) => p.replace(/\D/g, "").length;

// First sign-in after an invite: the person fills in who they are once. Email, role and branch were set by
// the inviter and are only shown. Saving sets their password too, then they land in the dashboard of that
// branch. SessionProvider keeps them on this page until it is done.
export default function WelcomePage() {
  const t = useTranslations("auth.welcome");
  const tRole = useTranslations("enums.userRole");
  const router = useRouter();
  const user = useAppSelector((s) => s.auth.user);
  const { data: branches } = useGetBranchesQuery();
  const [completeProfile, { isLoading }] = useCompleteProfileMutation();

  // The invite stored the email's local part as a placeholder name; do not offer it as their real name.
  const placeholderName = user?.email.split("@")[0];
  const [name, setName] = useState(user && user.name !== placeholderName ? user.name : "");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (!user) return null;

  const branchName = user.branchId ? branches?.find((b) => b.id === user.branchId)?.name : null;
  const age = birthDate ? ageOn(birthDate) : null;

  const errors = {
    name: !name.trim() ? t("required") : null,
    phone: !phone.trim()
      ? t("required")
      : !/^\+?[0-9\s\-()]{9,20}$/.test(phone.trim()) || phoneDigits(phone) < 9 || phoneDigits(phone) > 15
        ? t("phoneInvalid")
        : null,
    birthDate: !birthDate ? t("required") : age === null || age < MIN_AGE || age > MAX_AGE ? t("ageInvalid") : null,
    address: !address.trim() ? t("required") : null,
    password: password.length < 8 ? t("passwordHint") : null,
    confirm: confirm !== password ? t("mismatch") : null,
  };
  const valid = Object.values(errors).every((e) => e === null);
  const show = (key: keyof typeof errors) => (submitted ? errors[key] : null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return;
    try {
      await completeProfile({
        name: name.trim(),
        phone: phone.trim(),
        birthDate,
        address: address.trim(),
        password,
      }).unwrap();
      router.replace("/dashboard");
    } catch {
      // errorToastMiddleware already shows the server's message
    }
  };

  const field = (key: keyof typeof errors, label: string, input: React.ReactNode, hint?: string) => (
    <div className="space-y-1.5">
      <label htmlFor={`welcome-${key}`} className={labelClass}>
        {label}
      </label>
      {input}
      {show(key) ? (
        <p className="text-[11px] text-danger">{show(key)}</p>
      ) : (
        hint && <p className="text-[11px] text-text-tertiary">{hint}</p>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <AuthBrand />

      <div className="rounded-[10px] border border-border-subtle bg-surface p-6">
        <h1 className="text-[20px] font-semibold text-text-primary">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>

        {/* Set by the inviter: shown, not editable. */}
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-md border border-border-subtle bg-fill/60 px-3 py-2.5 text-[13px] sm:grid-cols-3">
          <div className="min-w-0">
            <dt className={labelClass}>{t("email")}</dt>
            <dd className="mt-1 truncate text-text-primary" title={user.email}>
              {user.email}
            </dd>
          </div>
          <div>
            <dt className={labelClass}>{t("role")}</dt>
            <dd className="mt-1 text-text-primary">{tRole(user.role as UserRole)}</dd>
          </div>
          <div className="min-w-0">
            <dt className={labelClass}>{t("branch")}</dt>
            <dd className="mt-1 truncate text-text-primary">{branchName ?? t("noBranch")}</dd>
          </div>
        </dl>

        <form className="mt-5 space-y-3.5" onSubmit={onSubmit} noValidate>
          {field(
            "name",
            t("name"),
            <input id="welcome-name" autoComplete="name" className={cn(inputClass, show("name") && "border-danger/60")} value={name} onChange={(e) => setName(e.target.value)} />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field(
              "phone",
              t("phone"),
              <input
                id="welcome-phone"
                type="tel"
                autoComplete="tel"
                placeholder={t("phonePlaceholder")}
                className={cn(inputClass, show("phone") && "border-danger/60")}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
            {field(
              "birthDate",
              t("birthDate"),
              <input
                id="welcome-birthDate"
                type="date"
                autoComplete="bday"
                className={cn(inputClass, show("birthDate") && "border-danger/60")}
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            )}
          </div>
          {field(
            "address",
            t("address"),
            <input
              id="welcome-address"
              autoComplete="street-address"
              placeholder={t("addressPlaceholder")}
              className={cn(inputClass, show("address") && "border-danger/60")}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field(
              "password",
              t("password"),
              <input
                id="welcome-password"
                type="password"
                autoComplete="new-password"
                className={cn(inputClass, show("password") && "border-danger/60")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />,
              t("passwordHint")
            )}
            {field(
              "confirm",
              t("confirm"),
              <input
                id="welcome-confirm"
                type="password"
                autoComplete="new-password"
                className={cn(inputClass, show("confirm") && "border-danger/60")}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {isLoading && <Loader2 className="size-4 animate-spin" />}
            {t("save")}
          </button>
        </form>
      </div>
    </div>
  );
}
