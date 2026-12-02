"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useCreateWebFormMutation, useUpdateWebFormMutation } from "@/lib/api/marketing.api";
import { useGetPipelinesQuery } from "@/lib/api/pipelines.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import type { WebForm, WebFormInput } from "@/types/api";

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

export function defaultWebForm(t: (k: string) => string): WebFormInput {
  return {
    name: t("defaults.name"),
    title: t("defaults.title"),
    description: null,
    buttonText: t("defaults.button"),
    successMessage: t("defaults.success"),
    askEmail: false,
    askPhone: true,
    askCompany: false,
    askMessage: true,
    createDeal: true,
    pipelineId: null,
    stageId: null,
    ownerId: null,
    tag: "site",
    color: "#8B1E1E",
    isActive: true,
  };
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {children}
      {hint && <span className="block text-xs text-text-tertiary">{hint}</span>}
    </label>
  );
}

/** Create or edit a website form: what it asks, where the lead goes and who gets it. */
export function WebFormSheet({ open, onOpenChange, form }: { open: boolean; onOpenChange: (o: boolean) => void; form: WebForm | null }) {
  const t = useTranslations("webForms.form");
  const initial = (): WebFormInput => {
    if (!form) return defaultWebForm(t);
    const keys = Object.keys(defaultWebForm(t)) as (keyof WebFormInput)[];
    return Object.fromEntries(keys.map((k) => [k, form[k]])) as WebFormInput;
  };
  const [v, setV] = useState<WebFormInput>(initial);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setV(initial());
  }
  const { data: pipelines = [] } = useGetPipelinesQuery(undefined, { skip: !open });
  const { data: users = [] } = useGetUsersQuery(undefined, { skip: !open });
  const [create, { isLoading: creating }] = useCreateWebFormMutation();
  const [update, { isLoading: updating }] = useUpdateWebFormMutation();
  const busy = creating || updating;

  const pipeline = pipelines.find((p) => p.id === v.pipelineId) ?? pipelines.find((p) => p.isDefault) ?? pipelines[0];
  const openStages = useMemo(() => [...(pipeline?.stages ?? [])].filter((s) => s.type === "Open").sort((a, b) => a.order - b.order), [pipeline]);
  const set = <K extends keyof WebFormInput>(k: K, value: WebFormInput[K]) => setV((x) => ({ ...x, [k]: value }));
  const problem = !v.name.trim() || !v.title.trim() || !v.buttonText.trim() || !v.successMessage.trim() ? "required" : !v.askPhone && !v.askEmail ? "contactWay" : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return;
    const body: WebFormInput = { ...v, description: v.description?.trim() || null, tag: v.tag?.trim() || null };
    try {
      if (form) await update({ id: form.id, body }).unwrap();
      else await create(body).unwrap();
      toast.success(form ? t("saved") : t("created"));
      onOpenChange(false);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  const toggle = (k: "askPhone" | "askEmail" | "askCompany" | "askMessage" | "createDeal" | "isActive", label: string) => (
    <label className="flex items-center justify-between gap-3 py-1.5 text-sm text-text-primary">
      {label}
      <Switch checked={v[k]} onCheckedChange={(c) => set(k, c)} aria-label={label} />
    </label>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="center" className="flex w-full flex-col gap-0 sm:max-w-3xl">
        <SheetHeader className="border-b border-border-subtle">
          <SheetTitle>{form ? t("editTitle") : t("createTitle")}</SheetTitle>
        </SheetHeader>
        {/* design E23b: settings on the left, the form as the site visitor sees it on the right */}
        <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={submit} className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4">
          <Field label={t("name")} hint={t("nameHint")}>
            <input aria-label={t("name")} value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={200} className={inputClass} />
          </Field>
          <Field label={t("title")}>
            <input aria-label={t("title")} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} className={inputClass} />
          </Field>
          <Field label={t("description")}>
            <textarea aria-label={t("description")} rows={2} value={v.description ?? ""} onChange={(e) => set("description", e.target.value)} maxLength={1000} className={inputClass} />
          </Field>

          <div className="rounded-[10px] border border-border-subtle px-3 py-1.5">
            <p className="pt-1 text-[12px] font-medium text-text-secondary">{t("fields")}</p>
            {toggle("askPhone", t("askPhone"))}
            {toggle("askEmail", t("askEmail"))}
            {toggle("askCompany", t("askCompany"))}
            {toggle("askMessage", t("askMessage"))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("button")}>
              <input aria-label={t("button")} value={v.buttonText} onChange={(e) => set("buttonText", e.target.value)} maxLength={60} className={inputClass} />
            </Field>
            <Field label={t("color")}>
              <input type="color" aria-label={t("color")} value={v.color} onChange={(e) => set("color", e.target.value.toUpperCase())} className="h-9 w-full cursor-pointer rounded-md border border-border-strong bg-surface px-1" />
            </Field>
          </div>
          <Field label={t("success")}>
            <input aria-label={t("success")} value={v.successMessage} onChange={(e) => set("successMessage", e.target.value)} maxLength={500} className={inputClass} />
          </Field>

          <div className="rounded-[10px] border border-border-subtle px-3 py-1.5">
            {toggle("createDeal", t("createDeal"))}
            {v.createDeal && (
              <div className="space-y-3 pb-2">
                {pipelines.length > 1 && (
                  <Field label={t("pipeline")}>
                    <select aria-label={t("pipeline")} value={pipeline?.id ?? ""} onChange={(e) => setV((x) => ({ ...x, pipelineId: e.target.value, stageId: null }))} className={inputClass}>
                      {pipelines.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
                <Field label={t("stage")}>
                  <select aria-label={t("stage")} value={v.stageId ?? ""} onChange={(e) => set("stageId", e.target.value || null)} className={inputClass}>
                    <option value="">{t("firstStage")}</option>
                    {openStages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </div>

          <Field label={t("owner")} hint={v.ownerId ? undefined : t("ownerHint")}>
            <select aria-label={t("owner")} value={v.ownerId ?? ""} onChange={(e) => set("ownerId", e.target.value || null)} className={inputClass}>
              <option value="">{t("rotation")}</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("tag")} hint={t("tagHint")}>
            <input aria-label={t("tag")} value={v.tag ?? ""} onChange={(e) => set("tag", e.target.value)} maxLength={50} className={inputClass} />
          </Field>
          <div className="rounded-[10px] border border-border-subtle px-3 py-1.5">{toggle("isActive", t("active"))}</div>

          {problem && <p className="text-xs text-danger">{t(`errors.${problem}`)}</p>}
          <div className="mt-auto flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || !!problem}>
              {busy && <Loader2 className="size-3.5 animate-spin" />}
              {form ? t("save") : t("create")}
            </Button>
          </div>
        </form>
        <aside className="border-t border-border-subtle bg-fill/60 p-4 md:border-t-0 md:border-l">
          <p className="text-[11px] text-text-tertiary">{t("previewTitle")}</p>
          <div className="mt-3 space-y-2.5 rounded-[10px] border border-border-subtle bg-white p-4 text-neutral-900" aria-hidden>
            <p className="text-[15px] font-semibold">{v.title || "—"}</p>
            {v.description && <p className="text-[12px] text-neutral-600">{v.description}</p>}
            {[
              [true, t("previewName")],
              [v.askCompany, t("askCompany")],
              [v.askPhone, t("askPhone")],
              [v.askEmail, t("askEmail")],
            ]
              .filter(([on]) => on)
              .map(([, label]) => (
                <div key={String(label)} className="space-y-1">
                  <span className="block text-[11px] font-medium text-neutral-700">{label}</span>
                  <span className="block h-8 rounded-md border border-neutral-300" />
                </div>
              ))}
            {v.askMessage && (
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-neutral-700">{t("askMessage")}</span>
                <span className="block h-14 rounded-md border border-neutral-300" />
              </div>
            )}
            <span className="flex h-8 items-center justify-center rounded-md text-[12px] font-medium text-white" style={{ backgroundColor: v.color }}>
              {v.buttonText || "—"}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-text-tertiary">{t("previewHint")}</p>
        </aside>
        </div>
      </SheetContent>
    </Sheet>
  );
}
