"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { useCreateContactMutation } from "@/lib/api/contacts.api";
import { useAppSelector } from "@/store/hooks";

const EMAIL = /[^\s@,]+@[^\s@,]+\.[^\s@,]+/;
const PHONE = /\+?\d[\d\s()-]{6,}\d/;

// "Shahrom Nazarov +992 90 123 45 67 shahrom@mail.tj" -> name, phone and email picked out by pattern.
export function parseQuickContact(input: string) {
  let text = input;
  const email = EMAIL.exec(text)?.[0];
  if (email) text = text.replace(email, " ");
  const rawPhone = PHONE.exec(text)?.[0]?.trim();
  if (rawPhone) text = text.replace(rawPhone, " ");
  // The API rejects spaces/dashes/brackets in phone numbers - keep digits and a leading +.
  const phone = rawPhone ? rawPhone.replace(/[^\d+]/g, "") : undefined;
  const [firstName, ...rest] = text.replace(/[,]+/g, " ").trim().split(/\s+/).filter(Boolean);
  return { firstName: firstName ?? "", lastName: rest.join(" ") || undefined, phone, email };
}

const chip = "rounded-md bg-surface-elevated px-2 py-0.5 text-xs text-text-primary";

export function ContactQuickAdd() {
  const t = useTranslations("pages.contacts.quickAdd");
  const userId = useAppSelector((s) => s.auth.user?.id);
  const [createContact, { isLoading }] = useCreateContactMutation();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const parsed = useMemo(() => parseQuickContact(value), [value]);

  const submit = async () => {
    if (!parsed.firstName || isLoading) return;
    try {
      await createContact({
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        phone: parsed.phone,
        email: parsed.email,
        ownerId: userId,
      }).unwrap();
      setValue("");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div className="rounded-md border border-dashed border-border-strong/60 px-3 py-2 focus-within:border-accent-primary/60">
      <div className="flex items-center gap-3">
        <Plus className="size-4 shrink-0 text-text-tertiary" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={t("placeholder")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-tertiary"
        />
        {(focused || value) && <span className="text-xs text-text-tertiary">{t("enter")}</span>}
      </div>
      {parsed.firstName && (
        <div className="mt-2 flex flex-wrap gap-2 pl-7">
          <span className={chip}>{t("name", { value: [parsed.firstName, parsed.lastName].filter(Boolean).join(" ") })}</span>
          {parsed.phone && <span className={chip}>{t("phone", { value: parsed.phone })}</span>}
          {parsed.email && <span className={chip}>{t("email", { value: parsed.email })}</span>}
          <span className={chip}>{t("owner")}</span>
        </div>
      )}
    </div>
  );
}
