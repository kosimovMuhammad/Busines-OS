"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Loader2, Plus, Send, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetCompanyQuery } from "@/lib/api/company.api";
import { useGenerateQuotationMutation, useGetQuotationResultQuery } from "@/lib/api/ai.api";
import { AI_JOB_TIMEOUT_MS, usePollUntilReady } from "@/lib/hooks/usePolling";
import { cn } from "@/lib/utils";
import type { QuotationItem } from "@/types/api";
import { AiMark } from "./ai-tools";
import { AiError, AiLabel, AiOutlineButton, AiPrimaryButton, aiSelectChevron, aiSelectClass, groupNumber } from "./ai-ui";
import { intlLocale } from "@/lib/chat/format";

const emptyItem: QuotationItem = { description: "", quantity: 1, unitPrice: 0 };

const cellInput =
  "h-10 w-full rounded-md bg-surface-elevated px-3 tabular-nums text-[13px] text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

export function AiQuotationPanel() {
  const t = useTranslations("pages.ai.hub.quotation");
  const locale = useLocale();
  const router = useRouter();
  const { data: deals } = useGetDealsQuery();
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const { data: company } = useGetCompanyQuery();
  const [generateQuotation, { isLoading: isEnqueuing }] = useGenerateQuotationMutation();

  const [dealId, setDealId] = useState("");
  const [items, setItems] = useState<QuotationItem[]>([{ ...emptyItem }]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(true);

  const { data, error } = useGetQuotationResultQuery(jobId ?? "", {
    skip: !jobId,
    pollingInterval: jobId && isPending ? 1500 : 0,
  });
  const status = usePollUntilReady({ id: jobId, data, error, timeoutMs: AI_JOB_TIMEOUT_MS });

  const [trackedStatus, setTrackedStatus] = useState(status);
  if (status !== trackedStatus) {
    setTrackedStatus(status);
    setIsPending(status === "pending" || status === "idle");
  }

  const deal = deals?.find((d) => d.id === dealId);
  const contact = contactsPage?.data.find((c) => c.id === deal?.contactId);
  const currency = deal?.currency ?? "TJS";
  const total = useMemo(() => items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0), [items]);
  const money = (v: number) => groupNumber(v, locale);
  const working = isEnqueuing || (!!jobId && (status === "pending" || status === "idle"));
  const ready = status === "success" && !!data && data.status !== "Failed";
  const failed = status === "failed" || status === "timeout" || (status === "success" && data?.status === "Failed");
  const canSubmit = !!dealId && items.length > 0 && items.every((i) => i.description.trim() && i.quantity > 0);

  const updateItem = (index: number, patch: Partial<QuotationItem>) => {
    setJobId(null);
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const generate = async () => {
    if (!canSubmit) return;
    setJobId(null);
    try {
      const result = await generateQuotation({ dealId, items }).unwrap();
      setJobId(result.id);
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const sendToClient = () => {
    if (!data?.downloadUrl || !contact) return;
    const params = new URLSearchParams({
      contactId: contact.id,
      subject: t("emailSubject", { company: company?.name ?? "" }),
      body: t("emailBody", { link: data.downloadUrl }),
    });
    router.push(`/communications?${params.toString()}`);
  };

  const clientName = contact
    ? [contact.companyName, [contact.firstName, contact.lastName].filter(Boolean).join(" ")].filter(Boolean).join(" · ")
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div className="h-fit space-y-5 rounded-[10px] border border-border-subtle bg-surface p-6">
        <div className="space-y-2.5">
          <AiLabel>{t("deal")}</AiLabel>
          <div className="relative">
            <select
              value={dealId}
              onChange={(e) => {
                setDealId(e.target.value);
                setJobId(null);
              }}
              aria-label={t("deal")}
              className={cn(aiSelectClass, "h-14 pr-52")}
              style={aiSelectChevron}
            >
              <option value="">{t("selectDeal")}</option>
              {deals?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
            {deal && (
              <span className="pointer-events-none absolute top-1/2 right-10 flex -translate-y-1/2 items-center gap-2">
                <span className="tabular-nums text-[13px] text-text-primary">
                  {money(deal.value)} {deal.currency}
                </span>
                {deal.stageName && (
                  <span className="rounded-md bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">{deal.stageName}</span>
                )}
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="grid grid-cols-[1fr_4rem_6rem_6rem_1.5rem] items-end gap-2 border-b border-border-subtle pb-2 text-sm text-text-secondary">
            <span>{t("item")}</span>
            <span>{t("qty")}</span>
            <span>{t("price")}</span>
            <span className="text-right">{t("sum")}</span>
            <span />
          </div>
          <ul className="divide-y divide-border-subtle">
            {items.map((item, index) => (
              <li key={index} className="group grid grid-cols-[1fr_4rem_6rem_6rem_1.5rem] items-center gap-2 py-1.5">
                <input
                  value={item.description}
                  onChange={(e) => updateItem(index, { description: e.target.value })}
                  placeholder={t("itemPlaceholder")}
                  aria-label={t("item")}
                  className="h-10 min-w-0 bg-transparent text-[13px] font-medium text-text-primary placeholder:text-text-tertiary focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  value={item.quantity}
                  aria-label={t("qty")}
                  onChange={(e) => updateItem(index, { quantity: Number(e.target.value) || 0 })}
                  className={cellInput}
                />
                <input
                  type="number"
                  min={0}
                  value={item.unitPrice}
                  aria-label={t("price")}
                  onChange={(e) => updateItem(index, { unitPrice: Number(e.target.value) || 0 })}
                  className={cellInput}
                />
                <span className="text-right tabular-nums text-[13px] text-text-primary">{money(item.quantity * item.unitPrice)}</span>
                <button
                  type="button"
                  aria-label={t("removeItem")}
                  disabled={items.length === 1}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                  className="text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger disabled:hidden"
                >
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, { ...emptyItem }])}
              className="flex items-center gap-2 px-2 text-[13px] text-text-secondary hover:text-text-primary"
            >
              <Plus className="size-4" />
              {t("addItem")}
            </button>
            <span className="tabular-nums text-xl text-text-primary">
              {money(total)} {currency}
            </span>
          </div>
        </div>

        <AiPrimaryButton onClick={generate} loading={working} disabled={!canSubmit} className="h-9 w-full">
          {working ? t("working") : t("generate")}
        </AiPrimaryButton>
        {failed && <AiError>{t("failed")}</AiError>}
      </div>

      <div className="ai-gradient-border h-fit space-y-6 rounded-[10px] p-7">
        <div className="flex items-start justify-between gap-4">
          <p className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <AiMark className="size-5" />
            {company?.name ?? "Business OS"}
          </p>
          <p className="text-right text-sm text-text-secondary">
            {t("number")}
            <br />
            {new Intl.DateTimeFormat(intlLocale(locale)).format(new Date())}
          </p>
        </div>

        <div className="space-y-1.5">
          <AiLabel>{t("for")}</AiLabel>
          <p className="text-lg font-bold text-text-primary">{clientName ?? deal?.title ?? t("noDeal")}</p>
          {deal && clientName && <p className="text-[13px] text-text-secondary">{deal.title}</p>}
        </div>

        <ul className="divide-y divide-border-subtle border-b border-border-subtle">
          {items
            .filter((i) => i.description.trim())
            .map((i, idx) => (
              <li key={idx} className="flex items-center justify-between gap-4 py-3 text-[13px]">
                <span className="text-text-primary">
                  {i.description} × {i.quantity}
                </span>
                <span className="shrink-0 font-mono text-text-primary">
                  {money(i.quantity * i.unitPrice)} {currency}
                </span>
              </li>
            ))}
        </ul>

        <div className="flex items-end justify-between gap-4">
          <span className="text-[13px] text-text-secondary">{t("total")}</span>
          <span className="text-ai-teal border-b border-border-subtle tabular-nums text-2xl font-semibold">
            {money(ready && data?.totalAmount != null ? data.totalAmount : total)} {currency}
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          {ready && data?.downloadUrl ? (
            <a
              href={data.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent-primary px-5 text-sm font-medium text-primary-foreground hover:bg-accent-hover"
            >
              <Download className="size-4" />
              {t("download")}
            </a>
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-xl bg-accent-primary/40 px-5 text-sm font-semibold text-white/80">
              {working ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              {t("download")}
            </span>
          )}
          <AiOutlineButton className="h-9" onClick={sendToClient} disabled={!ready || !data?.downloadUrl || !contact}>
            <Send className="size-4" />
            {t("send")}
          </AiOutlineButton>
        </div>
        {!ready && !working && <p className="text-xs text-text-tertiary">{t("previewHint")}</p>}
      </div>
    </div>
  );
}
