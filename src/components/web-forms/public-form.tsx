"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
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
    "h-9 w-full rounded-md border border-neutral-300 bg-white px-3 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-500 focus:outline-none";
  const label = "space-y-1.5 block";
  const caption = "block text-[12px] font-medium text-neutral-800";

  // Design A5: a white card with labels above the fields; the company colour only on the main button.
  return (
    <main className="flex min-h-svh items-start justify-center bg-transparent p-4 sm:items-center sm:p-6">
      <div className="w-full max-w-md rounded-[10px] border border-neutral-200 bg-white p-6">
        {state === "done" ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check className="size-5" />
            </span>
            <p className="text-[17px] font-semibold text-neutral-900">{t("doneTitle")}</p>
            <p className="max-w-xs text-[13px] text-neutral-600">{doneText}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3.5" noValidate>
            <div>
              <h1 className="text-[17px] font-semibold text-neutral-900">{form.title}</h1>
              {form.description && <p className="mt-1 text-[13px] text-neutral-600">{form.description}</p>}
            </div>
            <label className={label}>
              <span className={caption}>{t("name")}</span>
              <input value={values.name} onChange={set("name")} maxLength={100} autoComplete="name" className={input} />
            </label>
            {form.askCompany && (
              <label className={label}>
                <span className={caption}>{t("company")}</span>
                <input value={values.company} onChange={set("company")} maxLength={200} autoComplete="organization" className={input} />
              </label>
            )}
            {form.askPhone && (
              <label className={label}>
                <span className={caption}>{t("phone")}</span>
                <input value={values.phone} onChange={set("phone")} placeholder="+992 90 000 00 00" maxLength={30} type="tel" autoComplete="tel" className={input} />
              </label>
            )}
            {form.askEmail && (
              <label className={label}>
                <span className={caption}>{t("email")}</span>
                <input value={values.email} onChange={set("email")} maxLength={200} type="email" autoComplete="email" className={input} />
              </label>
            )}
            {form.askMessage && (
              <label className={label}>
                <span className={caption}>{t("message")}</span>
                <textarea value={values.message} onChange={set("message")} maxLength={2000} rows={4} className={input + " h-auto py-2"} />
              </label>
            )}
            {/* Honeypot: invisible to people, tempting for bots. */}
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={values.website} onChange={set("website")} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            {error && (
              <p role="alert" className="text-[12px] text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={state === "sending"}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-md px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: form.color }}
            >
              {state === "sending" && <Loader2 className="size-4 animate-spin" />}
              {form.buttonText}
            </button>
            <p className="text-center text-[11px] text-neutral-400">{t("privacy", { company: form.companyName })}</p>
          </form>
        )}
      </div>
    </main>
  );
}
