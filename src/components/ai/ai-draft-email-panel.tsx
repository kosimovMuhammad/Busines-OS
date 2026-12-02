"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy, Loader2, Mail, RefreshCw } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useDraftEmailMutation, useGetDraftEmailResultQuery } from "@/lib/api/ai.api";
import { AI_JOB_TIMEOUT_MS, usePollUntilReady } from "@/lib/hooks/usePolling";
import { AiMark } from "./ai-tools";
import { AiCard, AiChip, AiError, AiOutlineButton, AiPrimaryButton, aiInputClass, aiSelectChevron, aiSelectClass } from "./ai-ui";

const PRESETS = ["payment", "thanks", "offer", "apology"] as const;

export function AiDraftEmailPanel() {
  const t = useTranslations("pages.ai.hub.email");
  const router = useRouter();
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const [draftEmail, { isLoading: isEnqueuing }] = useDraftEmailMutation();

  const [contactId, setContactId] = useState("");
  const [context, setContext] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(true);

  const { data, error } = useGetDraftEmailResultQuery(jobId ?? "", {
    skip: !jobId,
    pollingInterval: jobId && isPending ? 1500 : 0,
  });
  const status = usePollUntilReady({ id: jobId, data, error, timeoutMs: AI_JOB_TIMEOUT_MS });

  const [trackedStatus, setTrackedStatus] = useState(status);
  if (status !== trackedStatus) {
    setTrackedStatus(status);
    setIsPending(status === "pending" || status === "idle");
  }

  const contacts = contactsPage?.data ?? [];
  const contact = contacts.find((c) => c.id === contactId);
  const nameOf = (c: (typeof contacts)[number]) => [c.firstName, c.lastName].filter(Boolean).join(" ");
  const working = isEnqueuing || (!!jobId && (status === "pending" || status === "idle"));

  const write = async () => {
    if (!contactId) return;
    setJobId(null);
    try {
      const result = await draftEmail({ contactId, context: context.trim() || undefined }).unwrap();
      setJobId(result.id);
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const openInEmail = () => {
    if (!data) return;
    const params = new URLSearchParams({ contactId, subject: data.subject ?? "", body: data.body ?? "" });
    router.push(`/communications?${params.toString()}`);
  };

  const copy = () =>
    navigator.clipboard
      .writeText(`${data?.subject ?? ""}\n\n${data?.body ?? ""}`)
      .then(() => toast.success(t("copied")), () => toast.error(t("copyFailed")));

  return (
    <div className="max-w-5xl space-y-5">
      <AiCard className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[17rem_1fr]">
          <select
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            aria-label={t("contact")}
            className={aiSelectClass}
            style={aiSelectChevron}
          >
            <option value="">{t("selectContact")}</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {nameOf(c)}
              </option>
            ))}
          </select>
          <input
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder={t("contextPlaceholder")}
            aria-label={t("contextPlaceholder")}
            className={aiInputClass}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <AiChip key={p} active={context === t(`presetText.${p}`)} onClick={() => setContext(t(`presetText.${p}`))}>
              {t(`presets.${p}`)}
            </AiChip>
          ))}
        </div>
        <div className="flex justify-end">
          <AiPrimaryButton onClick={write} loading={working} disabled={!contactId}>
            {t("write")}
          </AiPrimaryButton>
        </div>
      </AiCard>

      {!jobId && (
        <div className="ai-stars flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-[10px] border border-border-subtle px-6 text-center">
          <AiMark className="size-9" />
          <p className="max-w-sm text-[13px] text-text-secondary">{t("hint")}</p>
        </div>
      )}

      {jobId && (status === "pending" || status === "idle") && (
        <AiCard glow className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-text-secondary">
            <Loader2 className="size-4 animate-spin" />
            {t("working")}
          </p>
          <div className="h-5 w-1/3 animate-pulse rounded bg-surface-elevated" />
          <div className="h-24 animate-pulse rounded-xl bg-surface-elevated" />
        </AiCard>
      )}

      {(status === "failed" || status === "timeout") && (
        <AiError
          action={
            <button type="button" className="font-medium underline" onClick={write}>
              {t("retry")}
            </button>
          }
        >
          {t("failed")}
        </AiError>
      )}

      {status === "success" && data && (
        <div className="ai-gradient-border overflow-hidden rounded-[10px]">
          <div className="flex gap-6 border-b border-border-subtle px-6 py-4 text-[13px]">
            <span className="w-14 shrink-0 text-text-tertiary">{t("to")}</span>
            <span className="truncate text-text-primary">{contact?.email ?? (contact ? nameOf(contact) : "—")}</span>
          </div>
          <div className="flex gap-6 border-b border-border-subtle px-6 py-4 text-[13px]">
            <span className="w-14 shrink-0 text-text-tertiary">{t("subject")}</span>
            <span className="font-semibold text-text-primary">{data.subject}</span>
          </div>
          <p className="px-6 py-5 text-[13px] leading-relaxed whitespace-pre-wrap text-text-primary">{data.body}</p>
          <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle px-6 py-4">
            <AiOutlineButton onClick={copy}>
              <Copy className="size-4" />
              {t("copy")}
            </AiOutlineButton>
            <AiOutlineButton onClick={openInEmail}>
              <Mail className="size-4" />
              {t("openInEmail")}
            </AiOutlineButton>
            <button
              type="button"
              onClick={write}
              className="inline-flex items-center gap-2 px-2 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              <RefreshCw className="size-4" />
              {t("regenerate")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
