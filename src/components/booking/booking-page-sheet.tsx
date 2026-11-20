"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useCreateBookingPageMutation, useUpdateBookingPageMutation } from "@/lib/api/booking.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import type { BookingPage, BookingPageInput } from "@/types/api";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";
export const SLOT_STEPS = [10, 15, 20, 30, 45, 60, 90, 120];

type ServiceRow = { id: string | null; name: string; duration: string; price: string };

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {children}
      {hint && <span className="block text-xs text-text-tertiary">{hint}</span>}
    </label>
  );
}

/** Problems with the form, as message keys (empty when it can be saved). */
export function bookingProblems(v: Omit<BookingPageInput, "services">, services: ServiceRow[]): string[] {
  const out: string[] = [];
  if (!v.name.trim() || !v.title.trim()) out.push("required");
  if (v.staffUserIds.length === 0) out.push("staff");
  if (services.length === 0 || services.some((s) => !s.name.trim() || !(Number(s.duration) >= 5 && Number(s.duration) <= 480))) out.push("services");
  if (v.dayStart && v.dayEnd && v.dayStart >= v.dayEnd) out.push("hours");
  return out;
}

/** Create or edit an online booking page: services, who takes them, and when. */
export function BookingPageSheet({ open, onOpenChange, page }: { open: boolean; onOpenChange: (o: boolean) => void; page: BookingPage | null }) {
  const t = useTranslations("booking.form");
  const blank = (): { v: Omit<BookingPageInput, "services">; services: ServiceRow[] } => {
    if (page) {
      const v: Omit<BookingPageInput, "services"> = {
        name: page.name, title: page.title, description: page.description, location: page.location, color: page.color,
        staffUserIds: page.staffUserIds, slotMinutes: page.slotMinutes, minNoticeMinutes: page.minNoticeMinutes,
        maxDaysAhead: page.maxDaysAhead, dayStart: page.dayStart, dayEnd: page.dayEnd, createDeal: page.createDeal,
        tag: page.tag, isActive: page.isActive,
      };
      const services = page.services;
      return { v, services: services.map((s) => ({ id: s.id, name: s.name, duration: String(s.durationMinutes), price: s.price == null ? "" : String(s.price) })) };
    }
    return {
      v: {
        name: t("defaults.name"), title: t("defaults.title"), description: null, location: null, color: "#8B1E1E", staffUserIds: [],
        slotMinutes: 30, minNoticeMinutes: 60, maxDaysAhead: 30, dayStart: null, dayEnd: null, createDeal: false, tag: "booking", isActive: true,
      },
      services: [{ id: null, name: t("defaults.service"), duration: "60", price: "" }],
    };
  };
  const [state, setState] = useState(blank);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setState(blank());
  }
  const { data: users = [] } = useGetUsersQuery(undefined, { skip: !open });
  const [create, { isLoading: creating }] = useCreateBookingPageMutation();
  const [update, { isLoading: updating }] = useUpdateBookingPageMutation();
  const busy = creating || updating;
  const { v, services } = state;
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setState((s) => ({ ...s, v: { ...s.v, [k]: value } }));
  const setService = (i: number, patch: Partial<ServiceRow>) =>
    setState((s) => ({ ...s, services: s.services.map((row, j) => (j === i ? { ...row, ...patch } : row)) }));
  const problems = bookingProblems(v, services);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problems.length) return;
    const body: BookingPageInput = {
      ...v,
      description: v.description?.trim() || null,
      location: v.location?.trim() || null,
      tag: v.tag?.trim() || null,
      dayStart: v.dayStart || null,
      dayEnd: v.dayEnd || null,
      services: services.map((s) => ({ id: s.id, name: s.name.trim(), durationMinutes: Number(s.duration), price: s.price.trim() ? Number(s.price) : null })),
    };
    try {
      if (page) await update({ id: page.id, body }).unwrap();
      else await create(body).unwrap();
      toast.success(page ? t("saved") : t("created"));
      onOpenChange(false);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{page ? t("editTitle") : t("createTitle")}</SheetTitle>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <Field label={t("name")} hint={t("nameHint")}>
            <input aria-label={t("name")} value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={200} className={inputClass} />
          </Field>
          <Field label={t("title")}>
            <input aria-label={t("title")} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} className={inputClass} />
          </Field>
          <Field label={t("description")}>
            <textarea aria-label={t("description")} rows={2} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} maxLength={1000} className={inputClass} />
          </Field>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Field label={t("location")}>
              <input aria-label={t("location")} value={v.location ?? ""} onChange={(e) => set("location", e.target.value)} maxLength={300} placeholder={t("locationPlaceholder")} className={inputClass} />
            </Field>
            <Field label={t("color")}>
              <input type="color" aria-label={t("color")} value={v.color} onChange={(e) => set("color", e.target.value.toUpperCase())} className="h-[38px] w-16 cursor-pointer rounded-xl border border-border-subtle bg-background px-1" />
            </Field>
          </div>

          <div className="space-y-2 rounded-xl border border-border-subtle p-3">
            <p className="text-xs font-medium text-text-secondary">{t("services")}</p>
            {services.map((s, i) => (
              <div key={s.id ?? `new-${i}`} className="grid grid-cols-[1fr_5rem_6rem_auto] items-center gap-2">
                <input aria-label={t("serviceName")} placeholder={t("serviceName")} value={s.name} onChange={(e) => setService(i, { name: e.target.value })} maxLength={200} className={inputClass} />
                <input aria-label={t("duration")} inputMode="numeric" value={s.duration} onChange={(e) => setService(i, { duration: e.target.value.replace(/\D/g, "").slice(0, 3) })} className={inputClass} />
                <input aria-label={t("price")} inputMode="decimal" placeholder={t("price")} value={s.price} onChange={(e) => setService(i, { price: e.target.value.replace(/[^\d.]/g, "") })} className={inputClass} />
                <Button type="button" variant="ghost" size="sm" aria-label={t("removeService")} disabled={services.length === 1} onClick={() => setState((x) => ({ ...x, services: x.services.filter((_, j) => j !== i) }))}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            <p className="text-[11px] text-text-tertiary">{t("servicesHint")}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setState((x) => ({ ...x, services: [...x.services, { id: null, name: "", duration: "30", price: "" }] }))}>
              <Plus className="size-3.5" />
              {t("addService")}
            </Button>
          </div>

          <div className="space-y-1.5 rounded-xl border border-border-subtle p-3">
            <p className="text-xs font-medium text-text-secondary">{t("staff")}</p>
            {users.map((u) => (
              <label key={u.id} className="flex items-center gap-2 py-0.5 text-sm text-text-primary">
                <input
                  type="checkbox"
                  checked={v.staffUserIds.includes(u.id)}
                  onChange={(e) => set("staffUserIds", e.target.checked ? [...v.staffUserIds, u.id] : v.staffUserIds.filter((x) => x !== u.id))}
                  className="size-4 accent-[var(--accent-primary)]"
                />
                {u.name}
              </label>
            ))}
            <p className="text-[11px] text-text-tertiary">{t("staffHint")}</p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label={t("step")}>
              <select aria-label={t("step")} value={v.slotMinutes} onChange={(e) => set("slotMinutes", Number(e.target.value))} className={inputClass}>
                {SLOT_STEPS.map((m) => (
                  <option key={m} value={m}>
                    {t("minutes", { count: m })}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("notice")}>
              <select aria-label={t("notice")} value={v.minNoticeMinutes} onChange={(e) => set("minNoticeMinutes", Number(e.target.value))} className={inputClass}>
                {[0, 30, 60, 120, 240, 1440].map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? t("noNotice") : m < 60 ? t("minutes", { count: m }) : t("hours", { count: m / 60 })}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("ahead")}>
              <select aria-label={t("ahead")} value={v.maxDaysAhead} onChange={(e) => set("maxDaysAhead", Number(e.target.value))} className={inputClass}>
                {[7, 14, 30, 60, 90].map((d) => (
                  <option key={d} value={d}>
                    {t("days", { count: d })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("dayStart")} hint={t("hoursHint")}>
              <input type="time" aria-label={t("dayStart")} value={v.dayStart ?? ""} onChange={(e) => set("dayStart", e.target.value || null)} className={inputClass} />
            </Field>
            <Field label={t("dayEnd")}>
              <input type="time" aria-label={t("dayEnd")} value={v.dayEnd ?? ""} onChange={(e) => set("dayEnd", e.target.value || null)} className={inputClass} />
            </Field>
          </div>

          <div className="rounded-xl border border-border-subtle px-3 py-1.5">
            <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-text-primary">
              {t("createDeal")}
              <Switch checked={v.createDeal} onCheckedChange={(c) => set("createDeal", c)} aria-label={t("createDeal")} />
            </label>
            <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-text-primary">
              {t("active")}
              <Switch checked={v.isActive} onCheckedChange={(c) => set("isActive", c)} aria-label={t("active")} />
            </label>
          </div>
          <Field label={t("tag")}>
            <input aria-label={t("tag")} value={v.tag ?? ""} onChange={(e) => set("tag", e.target.value)} maxLength={50} className={inputClass} />
          </Field>

          {problems.length > 0 && <p className="text-xs text-danger">{t(`errors.${problems[0]}`)}</p>}
          <div className="mt-auto flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || problems.length > 0}>
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              {page ? t("save") : t("create")}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
