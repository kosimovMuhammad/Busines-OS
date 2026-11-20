"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, Clock, Loader2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { PublicFormError } from "@/lib/api/marketing.api";
import { bookSlot, getBookingSlots, getPublicBooking } from "@/lib/api/booking.api";
import type { BookingConfirmation, BookingSlot, PublicBookingPage } from "@/types/api";

type Values = { name: string; phone: string; email: string; comment: string; website: string };
const EMPTY: Values = { name: "", phone: "", email: "", comment: "", website: "" };

/**
 * What a client sees: pick a service, (optionally) a person, a day and a free time, leave a name and phone, done.
 * Times are shown in the company's time zone, wherever the client is.
 */
export function PublicBooking({ bookingKey }: { bookingKey: string }) {
  const t = useTranslations("publicBooking");
  const locale = useLocale();
  const [page, setPage] = useState<PublicBookingPage | null>(null);
  const [missing, setMissing] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<BookingSlot[] | null>(null);
  const [slot, setSlot] = useState<BookingSlot | null>(null);
  const [values, setValues] = useState<Values>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<BookingConfirmation | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    getPublicBooking(bookingKey)
      .then((p) => {
        if (!alive) return;
        setPage(p);
        setServiceId(p.services[0]?.id ?? "");
        setDate(p.days[0] ?? "");
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [bookingKey]);

  useEffect(() => {
    if (!page || !serviceId || !date) return;
    let alive = true;
    getBookingSlots(bookingKey, serviceId, date, staffId || undefined)
      .then((s) => alive && setSlots(s))
      .catch(() => alive && setSlots([]));
    return () => {
      alive = false;
    };
  }, [bookingKey, page, serviceId, date, staffId, reload]);

  const choose = (fn: () => void) => {
    fn();
    setSlots(null);
    setSlot(null);
    setError(null);
  };

  if (missing) return <div className="flex min-h-svh items-center justify-center bg-white p-6 text-sm text-neutral-500">{t("notFound")}</div>;
  if (!page)
    return (
      <div className="flex min-h-svh items-center justify-center bg-white">
        <Loader2 className="size-6 animate-spin text-neutral-400" />
      </div>
    );

  const tz = page.timezone;
  const service = page.services.find((s) => s.id === serviceId);
  const fmtDay = (d: string) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const fmtWhen = (iso: string) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));
  const money = (v: number) => `${new Intl.NumberFormat(locale).format(v)} TJS`;
  const accent = { backgroundColor: page.color } as React.CSSProperties;
  const input = "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-transparent focus:ring-2 focus:outline-none";
  const ring = { "--tw-ring-color": page.color } as React.CSSProperties;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slot || !service) return;
    if (!values.name.trim()) return setError(t("errors.name"));
    if (!values.phone.trim()) return setError(t("errors.phone"));
    setSending(true);
    setError(null);
    try {
      const r = await bookSlot(bookingKey, {
        serviceId: service.id,
        staffId: staffId || undefined,
        start: slot.start,
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim() || undefined,
        comment: values.comment.trim() || undefined,
        website: values.website || undefined,
      });
      setDone(r);
    } catch (err) {
      if (err instanceof PublicFormError && err.code === "slot_taken") {
        setError(t("errors.taken"));
        setSlot(null);
        setSlots(null);
        setReload((n) => n + 1);
      } else if (err instanceof PublicFormError && err.status === 429) setError(t("errors.tooMany"));
      else if (err instanceof PublicFormError && err.status === 422) setError(t("errors.invalid"));
      else setError(t("errors.failed"));
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-white p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <CalendarCheck className="size-10" style={{ color: page.color }} />
          <h1 className="text-lg font-semibold text-neutral-900">{t("done.title")}</h1>
          <p className="text-sm text-neutral-700">
            {done.service}
            <br />
            <span className="font-medium first-letter:uppercase">{fmtWhen(done.start)}</span>
            {done.staff && (
              <>
                <br />
                {t("done.with", { name: done.staff })}
              </>
            )}
          </p>
          {done.location && (
            <p className="flex items-center gap-1 text-sm text-neutral-500">
              <MapPin className="size-3.5" />
              {done.location}
            </p>
          )}
          <p className="text-xs text-neutral-400">{t("done.hint", { company: page.companyName })}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-svh bg-white p-4 sm:p-6">
      <div className="mx-auto max-w-lg space-y-5">
        <header>
          <h1 className="text-xl font-semibold text-neutral-900">{page.title}</h1>
          {page.description && <p className="mt-1 text-sm text-neutral-600">{page.description}</p>}
          {page.location && (
            <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
              <MapPin className="size-3.5" />
              {page.location}
            </p>
          )}
        </header>

        <section className="space-y-2" aria-label={t("service")}>
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{t("service")}</h2>
          <div className="grid gap-2" role="radiogroup" aria-label={t("service")}>
            {page.services.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={serviceId === s.id}
                onClick={() => choose(() => setServiceId(s.id))}
                className={cn("flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm", serviceId === s.id ? "border-transparent text-white" : "border-neutral-200 text-neutral-900 hover:bg-neutral-50")}
                style={serviceId === s.id ? accent : undefined}
              >
                <span className="font-medium">{s.name}</span>
                <span className={cn("flex items-center gap-2 text-xs", serviceId === s.id ? "text-white/90" : "text-neutral-500")}>
                  <Clock className="size-3.5" />
                  {t("minutes", { count: s.durationMinutes })}
                  {s.price != null && <span>· {money(s.price)}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>

        {page.staff.length > 1 && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{t("staff")}</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("staff")}>
              {[{ id: "", name: t("anyone") }, ...page.staff].map((p) => (
                <button
                  key={p.id || "any"}
                  type="button"
                  role="radio"
                  aria-checked={staffId === p.id}
                  onClick={() => choose(() => setStaffId(p.id))}
                  className={cn("rounded-full border px-3 py-1.5 text-sm", staffId === p.id ? "border-transparent text-white" : "border-neutral-200 text-neutral-800 hover:bg-neutral-50")}
                  style={staffId === p.id ? accent : undefined}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{t("day")}</h2>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label={t("day")}>
            {page.days.map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={date === d}
                onClick={() => choose(() => setDate(d))}
                className={cn("shrink-0 rounded-xl border px-3 py-2 text-xs whitespace-nowrap", date === d ? "border-transparent text-white" : "border-neutral-200 text-neutral-800 hover:bg-neutral-50")}
                style={date === d ? accent : undefined}
              >
                {fmtDay(d)}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{t("time")}</h2>
          {slots === null ? (
            <Loader2 className="size-5 animate-spin text-neutral-400" />
          ) : slots.length === 0 ? (
            <p className="text-sm text-neutral-500">{t("noSlots")}</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" role="radiogroup" aria-label={t("time")}>
              {slots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={slot?.start === s.start}
                  onClick={() => {
                    setSlot(s);
                    setError(null);
                  }}
                  className={cn("rounded-lg border py-2 text-sm tabular-nums", slot?.start === s.start ? "border-transparent text-white" : "border-neutral-200 text-neutral-800 hover:bg-neutral-50")}
                  style={slot?.start === s.start ? accent : undefined}
                >
                  {s.time}
                </button>
              ))}
            </div>
          )}
        </section>

        {slot && (
          <form onSubmit={submit} className="space-y-3 rounded-2xl border border-neutral-200 p-4" noValidate>
            <p className="text-sm text-neutral-700">
              {service?.name} · <span className="font-medium first-letter:uppercase">{fmtWhen(slot.start)}</span>
            </p>
            <input aria-label={t("name")} placeholder={t("name")} value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} maxLength={100} autoComplete="name" className={input} style={ring} />
            <input aria-label={t("phone")} placeholder={t("phonePlaceholder")} value={values.phone} onChange={(e) => setValues({ ...values, phone: e.target.value })} maxLength={30} type="tel" autoComplete="tel" className={input} style={ring} />
            <input aria-label={t("email")} placeholder={t("email")} value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} maxLength={200} type="email" autoComplete="email" className={input} style={ring} />
            <textarea aria-label={t("comment")} placeholder={t("comment")} value={values.comment} onChange={(e) => setValues({ ...values, comment: e.target.value })} maxLength={1000} rows={2} className={input} style={ring} />
            <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={values.website} onChange={(e) => setValues({ ...values, website: e.target.value })} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <button type="submit" disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60" style={accent}>
              {sending && <Loader2 className="size-4 animate-spin" />}
              {t("book")}
            </button>
          </form>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <p className="text-center text-[11px] text-neutral-400">{t("privacy", { company: page.companyName })}</p>
      </div>
    </main>
  );
}
