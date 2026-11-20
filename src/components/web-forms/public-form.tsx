"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getPublicForm, PublicFormError, submitPublicForm } from "@/lib/api/marketing.api";
import type { PublicWebForm } from "@/types/api";

type Values = { name: string; phone: string; email: string; company: string; message: string; website: string };
const EMPTY: Values = { name: "", phone: "", email: "", company: "", message: "", website: "" };

/**
 * The website form a visitor sees (on its own page or inside an iframe on the client's site). It sends the page
 * address and utm_* tags with the answer, so the manager knows which ad brought the lead.
 */
export function PublicForm({ formKey }: { formKey: string }) {
  const t = useTranslations("publicForm");
  const [form, setForm] = useState<PublicWebForm | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "ready" | "sending" | "done">("loading");
  const [values, setValues] = useState<Values>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [doneText, setDoneText] = useState("");

  useEffect(() => {
    let alive = true;
    getPublicForm(formKey)
      .then((f) => {
        if (!alive) return;
        setForm(f);
        setState("ready");
      })
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [formKey]);

  if (state === "loading") {
    return (
      <div className="flex min-h-svh items-center justify-center bg-white">
        <Loader2 className="size-6 animate-spin text-neutral-400" />
      </div>
    );
  }
  if (state === "missing" || !form) {
    return <div className="flex min-h-svh items-center justify-center bg-white p-6 text-sm text-neutral-500">{t("notFound")}</div>;
  }

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!values.name.trim()) return setError(t("errors.name"));
    if (!values.phone.trim() && !values.email.trim()) return setError(form.askPhone && form.askEmail ? t("errors.phoneOrEmail") : form.askPhone ? t("errors.phone") : t("errors.email"));
    const params = new URLSearchParams(window.location.search);
    // Inside an iframe the referrer is the client's page; opened directly it is wherever the link was.
    const page = params.get("page") ?? (window.parent !== window ? document.referrer : window.location.href);
    setState("sending");
    try {
      const r = await submitPublicForm(formKey, {
        name: values.name.trim(),
        phone: values.phone.trim() || undefined,
        email: values.email.trim() || undefined,
        company: values.company.trim() || undefined,
        message: values.message.trim() || undefined,
        website: values.website || undefined,
        pageUrl: page ? page.slice(0, 500) : undefined,
        utmSource: params.get("utm_source") ?? undefined,
        utmMedium: params.get("utm_medium") ?? undefined,
        utmCampaign: params.get("utm_campaign") ?? undefined,
      });
      setDoneText(r.message);
      setState("done");
    } catch (err) {
      setState("ready");
      setError(err instanceof PublicFormError && err.status === 429 ? t("errors.tooMany") : err instanceof PublicFormError && err.status === 422 ? t("errors.invalid") : t("errors.failed"));
    }
  };

  const input =
    "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-transparent focus:ring-2 focus:outline-none";
  const ring = { "--tw-ring-color": form.color } as React.CSSProperties;

  return (
    <main className="flex min-h-svh items-start justify-center bg-white p-4 sm:items-center sm:p-6">
      <div className="w-full max-w-md">
        {state === "done" ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <CheckCircle2 className="size-10" style={{ color: form.color }} />
            <p className="text-base font-medium text-neutral-900">{doneText}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div className="mb-2">
              <h1 className="text-xl font-semibold text-neutral-900">{form.title}</h1>
              {form.description && <p className="mt-1 text-sm text-neutral-600">{form.description}</p>}
            </div>
            <input aria-label={t("name")} placeholder={t("name")} value={values.name} onChange={set("name")} maxLength={100} autoComplete="name" className={input} style={ring} />
            {form.askPhone && (
              <input aria-label={t("phone")} placeholder={t("phonePlaceholder")} value={values.phone} onChange={set("phone")} maxLength={30} type="tel" autoComplete="tel" className={input} style={ring} />
            )}
            {form.askEmail && (
              <input aria-label={t("email")} placeholder={t("email")} value={values.email} onChange={set("email")} maxLength={200} type="email" autoComplete="email" className={input} style={ring} />
            )}
            {form.askCompany && (
              <input aria-label={t("company")} placeholder={t("company")} value={values.company} onChange={set("company")} maxLength={200} autoComplete="organization" className={input} style={ring} />
            )}
            {form.askMessage && (
              <textarea aria-label={t("message")} placeholder={t("message")} value={values.message} onChange={set("message")} maxLength={2000} rows={4} className={input} style={ring} />
            )}
            {/* Honeypot: invisible to people, tempting for bots. */}
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={values.website} onChange={set("website")} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={state === "sending"}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: form.color }}
            >
              {state === "sending" && <Loader2 className="size-4 animate-spin" />}
              {form.buttonText}
            </button>
            <p className="pt-1 text-center text-[11px] text-neutral-400">{t("privacy", { company: form.companyName })}</p>
          </form>
        )}
      </div>
    </main>
  );
}
