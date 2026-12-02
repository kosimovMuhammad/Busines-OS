"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Clock, Globe, Loader2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { PublicFormError } from "@/lib/api/marketing.api";
import { bookSlot, getBookingSlots, getPublicBooking } from "@/lib/api/booking.api";
import type { BookingConfirmation, BookingSlot, PublicBookingPage } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

type Values = { name: string; phone: string; email: string; comment: string; website: string };
const EMPTY: Values = { name: "", phone: "", email: "", comment: "", website: "" };
const ymd = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function initials(name: string) {
  const w = name.replace(/[«»"']/g, " ").split(/\s+/).filter(Boolean);
  return (w.slice(0, 2).map((x) => Array.from(x)[0]).join("") || "?").toUpperCase();
}

/**
 * Public booking page (design A4): company + service on the left, a month calendar of open days in the
 * middle, free times on the right; then the contact form and the confirmation in the same card.
 * Times are shown in the company's time zone, wherever the client is. The company colour is used only for
 * the main button and the chosen day / time.
 */
export function PublicBooking({ bookingKey }: { bookingKey: string }) {
  const t = useTranslations("publicBooking");
  const loc = intlLocale(useLocale());
  const [page, setPage] = useState<PublicBookingPage | null>(null);
  const [missing, setMissing] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null);
  const [slots, setSlots] = useState<BookingSlot[] | null>(null);
  const [slot, setSlot] = useState<BookingSlot | null>(null);
  const [step, setStep] = useState<"time" | "form">("time");
  const [values, setValues] = useState<Values>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState(false);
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
        const first = p.days[0] ?? "";
        setDate(first);
        const [y, m] = (first || new Date().toISOString().slice(0, 10)).split("-").map(Number);
        setMonth({ y, m: m - 1 });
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

  const openDays = useMemo(() => new Set(page?.days ?? []), [page]);

  const choose = (fn: () => void) => {
    fn();
    setSlots(null);
    setSlot(null);
    setError(null);
  };

  if (missing) return <div className="flex min-h-svh items-center justify-center bg-[#f4f3f0] p-6 text-[13px] text-neutral-500">{t("notFound")}</div>;
  if (!page || !month)
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#f4f3f0]">
        <Loader2 className="size-6 animate-spin text-neutral-400" />
      </div>
    );

  const tz = page.timezone;
  const service = page.services.find((s) => s.id === serviceId);
  const staffName = page.staff.find((s) => s.id === staffId)?.name ?? (page.staff.length === 1 ? page.staff[0].name : null);
  const brand = { backgroundColor: page.color } as React.CSSProperties;
  const fmtLong = (d: string) =>
    new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const fmtWhen = (iso: string, end?: string) => {
    const day = new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(new Date(iso));
    const hm = (x: string) => new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(x));
    return `${day}, ${hm(iso)}${end ? `–${hm(end)}` : ""}`;
  };
  const money = (v: number) => `${new Intl.NumberFormat(loc).format(v)} TJS`;
  const input =
    "h-9 w-full rounded-md border border-neutral-300 bg-white px-3 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-500 focus:outline-none";

  // month grid, Monday first
  const first = new Date(Date.UTC(month.y, month.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const monthTitle = new Intl.DateTimeFormat(loc, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(loc, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))
  );
  const shiftMonth = (d: number) =>
    setMonth((cur) => (cur ? { y: cur.m + d < 0 ? cur.y - 1 : cur.m + d > 11 ? cur.y + 1 : cur.y, m: (cur.m + d + 12) % 12 } : cur));
  const nextOpen = page.days.find((d) => d > date);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slot || !service) return;
    if (!values.name.trim()) return setError(t("errors.name"));
    const digits = values.phone.replace(/\D/g, "");
    if (digits.length < 9) {
      setPhoneError(true);
      return setError(null);
    }
    setPhoneError(false);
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
        setStep("time");
        setReload((n) => n + 1);
      } else if (err instanceof PublicFormError && err.status === 429) setError(t("errors.tooMany"));
      else if (err instanceof PublicFormError && err.status === 422) setError(t("errors.invalid"));
      else setError(t("errors.failed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-[#f4f3f0] p-4 sm:p-8">
      <div className="grid w-full max-w-[880px] overflow-hidden rounded-[10px] border border-neutral-200 bg-white md:grid-cols-[260px_minmax(0,1fr)]">
        {/* left: who and what */}
        <aside className="flex flex-col border-b border-neutral-200 p-5 md:border-r md:border-b-0">
          <div className="flex items-center gap-2.5 border-b border-neutral-200 pb-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md text-[12px] font-semibold text-white" style={brand}>
              {initials(page.companyName)}
            </span>
            <span className="min-w-0 truncate text-[13px] font-semibold text-neutral-900">{page.companyName}</span>
          </div>
          {staffName && (
            <div className="mt-4 flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-[10px] font-semibold text-neutral-600">
                {initials(staffName)}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] text-neutral-500">{t("staff")}</span>
                <span className="block truncate text-[13px] font-medium text-neutral-900">{staffName}</span>
              </span>
            </div>
          )}
          <h1 className="mt-4 text-[18px] leading-snug font-semibold text-neutral-900">{page.title}</h1>
          <ul className="mt-3 space-y-1.5 text-[13px] text-neutral-700">
            {service && (
              <li className="flex items-center gap-2">
                <Clock className="size-3.5 text-neutral-500" />
                {t("minutes", { count: service.durationMinutes })}
                {service.price != null && <span className="text-neutral-500">· {money(service.price)}</span>}
              </li>
            )}
            {page.location && (
              <li className="flex items-center gap-2">
                <MapPin className="size-3.5 text-neutral-500" />
                {page.location}
              </li>
            )}
            <li className="flex items-center gap-2">
              <Globe className="size-3.5 text-neutral-500" />
              {tz}
            </li>
          </ul>
          {page.description && <p className="mt-3 text-[12px] leading-relaxed text-neutral-600">{page.description}</p>}

          {page.services.length > 0 && !done && (
            <div className="mt-6 md:mt-auto md:pt-6">
              <p className="mb-2 text-[11px] text-neutral-500">{t("service")}</p>
              <div className="space-y-1.5" role="radiogroup" aria-label={t("service")}>
                {page.services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={serviceId === s.id}
                    onClick={() => choose(() => setServiceId(s.id))}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-[12px]",
                      serviceId === s.id ? "border-neutral-900 bg-neutral-50 font-medium text-neutral-900" : "border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                    )}
                  >
                    <span className="truncate">{s.name}</span>
                    <span className="shrink-0 text-neutral-500">{t("minutes", { count: s.durationMinutes })}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* right: date → time → form → confirmation */}
        <section className="min-w-0 p-5">
          {done ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <Check className="size-5" />
              </span>
              <h2 className="mt-4 text-[20px] font-semibold text-neutral-900">{t("done.title")}</h2>
              <p className="mt-1 text-[13px] text-neutral-600">{t("done.hint", { company: page.companyName })}</p>
              <dl className="mt-5 w-full max-w-sm space-y-2 rounded-[10px] border border-neutral-200 p-4 text-left text-[13px]">
                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <dt className="text-neutral-500">{t("done.when")}</dt>
                  <dd className="font-medium text-neutral-900 first-letter:uppercase">{fmtWhen(done.start, done.end)}</dd>
                </div>
                <div className="grid grid-cols-[80px_1fr] gap-3">
                  <dt className="text-neutral-500">{t("done.what")}</dt>
                  <dd className="text-neutral-900">{done.service}</dd>
                </div>
                {done.staff && (
                  <div className="grid grid-cols-[80px_1fr] gap-3">
                    <dt className="text-neutral-500">{t("done.withLabel")}</dt>
                    <dd className="text-neutral-900">{done.staff}</dd>
                  </div>
                )}
                {done.location && (
                  <div className="grid grid-cols-[80px_1fr] gap-3">
                    <dt className="text-neutral-500">{t("done.where")}</dt>
                    <dd className="text-neutral-900">{done.location}</dd>
                  </div>
                )}
              </dl>
            </div>
          ) : step === "form" && slot ? (
            <form onSubmit={submit} className="space-y-3.5" noValidate>
              <p className="flex items-center gap-1.5 text-[12px] text-neutral-500">
                <button type="button" onClick={() => setStep("time")} className="inline-flex items-center gap-1 hover:text-neutral-900">
                  <ArrowLeft className="size-3.5" />
                  {t("back")}
                </button>
                ·<span className="font-medium text-neutral-900 first-letter:uppercase">{fmtWhen(slot.start)}</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-[12px] font-medium text-neutral-800">{t("name")} *</span>
                  <input value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} maxLength={100} autoComplete="name" className={input} />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[12px] font-medium text-neutral-800">{t("phone")} *</span>
                  <input
                    value={values.phone}
                    onChange={(e) => setValues({ ...values, phone: e.target.value })}
                    placeholder="+992 90 000 00 00"
                    maxLength={30}
                    type="tel"
                    autoComplete="tel"
                    aria-invalid={phoneError || undefined}
                    className={cn(input, phoneError && "border-red-500")}
                  />
                  {phoneError && <span className="block text-[11px] text-red-600">{t("errors.phoneShort")}</span>}
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-[12px] font-medium text-neutral-800">{t("email")}</span>
                  <input value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} placeholder="name@company.tj" maxLength={200} type="email" autoComplete="email" className={input} />
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-[12px] font-medium text-neutral-800">{t("comment")}</span>
                  <textarea value={values.comment} onChange={(e) => setValues({ ...values, comment: e.target.value })} maxLength={1000} rows={3} className={cn(input, "h-auto py-2")} />
                </label>
              </div>
              <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={values.website} onChange={(e) => setValues({ ...values, website: e.target.value })} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
              {error && (
                <p role="alert" className="text-[12px] text-red-600">
                  {error}
                </p>
              )}
              <button type="submit" disabled={sending} className="inline-flex h-9 items-center gap-2 rounded-md px-4 text-[13px] font-medium text-white disabled:opacity-60" style={brand}>
                {sending && <Loader2 className="size-4 animate-spin" />}
                {t("book")}
              </button>
              <p className="text-[11px] text-neutral-400">{t("privacy", { company: page.companyName })}</p>
            </form>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_180px]">
              <div>
                {page.staff.length > 1 && (
                  <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("staff")}>
                    {[{ id: "", name: t("anyone") }, ...page.staff].map((p) => (
                      <button
                        key={p.id || "any"}
                        type="button"
                        role="radio"
                        aria-checked={staffId === p.id}
                        onClick={() => choose(() => setStaffId(p.id))}
                        className={cn("h-7 rounded-md border px-2.5 text-[12px]", staffId === p.id ? "border-transparent text-white" : "border-neutral-200 text-neutral-700 hover:bg-neutral-50")}
                        style={staffId === p.id ? brand : undefined}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-neutral-900 capitalize">{monthTitle}</h2>
                  <div className="flex gap-1">
                    <button type="button" aria-label={t("prevMonth")} onClick={() => shiftMonth(-1)} className="flex size-7 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100">
                      <ChevronLeft className="size-4" />
                    </button>
                    <button type="button" aria-label={t("nextMonth")} onClick={() => shiftMonth(1)} className="flex size-7 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100">
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center" role="radiogroup" aria-label={t("day")}>
                  {weekdays.map((w) => (
                    <span key={w} className="pb-1 text-[11px] text-neutral-500 capitalize">
                      {w}
                    </span>
                  ))}
                  {cells.map((d, i) => {
                    if (d === null) return <span key={`e${i}`} />;
                    const key = ymd(month.y, month.m, d);
                    const open = openDays.has(key);
                    const active = key === date;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={!open}
                        onClick={() => choose(() => setDate(key))}
                        className={cn(
                          "flex aspect-square items-center justify-center rounded-md text-[13px] tabular-nums",
                          active ? "font-semibold text-white" : open ? "bg-neutral-100 font-medium text-neutral-900 hover:bg-neutral-200" : "text-neutral-300"
                        )}
                        style={active ? brand : undefined}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                {date && <p className="mb-2 text-[13px] font-semibold text-neutral-900 first-letter:uppercase">{fmtLong(date)}</p>}
                {slots === null ? (
                  <Loader2 className="size-5 animate-spin text-neutral-400" />
                ) : slots.length === 0 ? (
                  <div className="rounded-md bg-neutral-100 p-3 text-[12px] text-neutral-700">
                    <p className="font-medium text-neutral-900">{t("noSlotsTitle")}</p>
                    <p className="mt-1">{t("noSlots")}</p>
                    {nextOpen && (
                      <button
                        type="button"
                        onClick={() =>
                          choose(() => {
                            setDate(nextOpen);
                            const [y, m] = nextOpen.split("-").map(Number);
                            setMonth({ y, m: m - 1 });
                          })
                        }
                        className="mt-2 h-7 w-full rounded-md border border-neutral-300 bg-white text-[12px] font-medium text-neutral-900 hover:bg-neutral-50"
                      >
                        {t("goTo", { day: fmtLong(nextOpen) })}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1" role="radiogroup" aria-label={t("time")}>
                    {slots.map((s) => {
                      const picked = slot?.start === s.start;
                      return picked ? (
                        <div key={s.start} className="grid grid-cols-2 gap-1.5">
                          <span className="flex h-9 items-center justify-center rounded-md bg-neutral-900 text-[13px] font-medium text-white tabular-nums">{s.time}</span>
                          <button type="button" onClick={() => setStep("form")} className="h-9 rounded-md text-[13px] font-medium text-white" style={brand}>
                            {t("next")}
                          </button>
                        </div>
                      ) : (
                        <button
                          key={s.start}
                          type="button"
                          role="radio"
                          aria-checked={false}
                          onClick={() => {
                            setSlot(s);
                            setError(null);
                          }}
                          className="h-9 w-full rounded-md border border-neutral-200 text-[13px] font-medium tabular-nums hover:border-neutral-400"
                          style={{ color: page.color }}
                        >
                          {s.time}
                        </button>
                      );
                    })}
                  </div>
                )}
                {error && (
                  <p role="alert" className="mt-2 text-[12px] text-red-600">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
      <p className="mt-4 text-[11px] text-neutral-400">{t("poweredBy")}</p>
    </main>
  );
}
