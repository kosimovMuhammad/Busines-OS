"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, FileText, Loader2, Search } from "lucide-react";
import { useGetTemplatesQuery } from "@/lib/api/templates.api";
import { useGetWhatsappTemplatesQuery } from "@/lib/api/whatsapp.api";
import { chatErrorInfo } from "@/lib/chat/errors";
import {
  buildTemplateRef,
  emptyTemplateInput,
  isTemplateInputComplete,
  needsHeaderMedia,
  renderTemplateBody,
  renderTemplateText,
  templateNeedsInput,
  type TemplateInput,
} from "@/lib/chat/whatsapp-template";
import type { ChatChannel, WhatsAppTemplateDto, WhatsAppTemplateRef } from "@/lib/chat/types";
import type { Template } from "@/types/api";
import { cn } from "@/lib/utils";

export type PickedWhatsAppTemplate = { ref: WhatsAppTemplateRef; preview: string };

const inputCls =
  "mt-1 w-full rounded-md border border-border-strong bg-surface px-2 py-1.5 text-xs text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

function WhatsAppTemplateForm({
  tpl,
  onBack,
  onConfirm,
}: {
  tpl: WhatsAppTemplateDto;
  onBack: () => void;
  onConfirm: (picked: PickedWhatsAppTemplate) => void;
}) {
  const t = useTranslations("chat.templates");
  const [input, setInput] = useState<TemplateInput>(() => emptyTemplateInput(tpl));
  const complete = isTemplateInputComplete(tpl, input);
  const preview = renderTemplateBody(tpl, input.variables);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="wa-template-form">
      <div className="flex items-center gap-2 border-b border-border-subtle px-3 py-2">
        <button type="button" aria-label={t("back")} onClick={onBack} className="text-text-secondary hover:text-text-primary">
          <ArrowLeft className="size-4" />
        </button>
        <h4 className="min-w-0 flex-1 truncate text-xs font-semibold text-text-primary">{tpl.name}</h4>
      </div>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        <p className="text-[11px] font-medium text-text-tertiary">{t("fillVariables")}</p>
        {tpl.headerVariables.map((name, i) => (
          <label key={`h-${name}`} className="block text-[11px] text-text-secondary">
            {t("headerVariable", { name })}
            <input
              value={input.headerVariables[i]}
              onChange={(e) =>
                setInput((p) => ({ ...p, headerVariables: p.headerVariables.map((v, j) => (j === i ? e.target.value : v)) }))
              }
              className={inputCls}
            />
          </label>
        ))}
        {needsHeaderMedia(tpl) && (
          <label className="block text-[11px] text-text-secondary">
            {t("headerMedia")}
            <input
              value={input.headerMediaUrl}
              onChange={(e) => setInput((p) => ({ ...p, headerMediaUrl: e.target.value }))}
              placeholder="https://"
              inputMode="url"
              className={inputCls}
            />
          </label>
        )}
        {tpl.variables.map((name, i) => (
          <label key={`b-${name}-${i}`} className="block text-[11px] text-text-secondary">
            {t("variable", { name })}
            <input
              value={input.variables[i]}
              onChange={(e) =>
                setInput((p) => ({ ...p, variables: p.variables.map((v, j) => (j === i ? e.target.value : v)) }))
              }
              className={inputCls}
            />
          </label>
        ))}
        <div className="rounded-lg bg-surface-elevated p-2.5">
          <p className="mb-1 text-[10px] font-semibold tracking-wide text-text-tertiary uppercase">{t("preview")}</p>
          {tpl.headerText && (
            <p className="mb-1 text-xs font-semibold text-text-primary">
              {renderTemplateText(tpl.headerText, tpl.headerVariables, input.headerVariables)}
            </p>
          )}
          <p className="text-xs whitespace-pre-wrap text-text-secondary" data-testid="wa-template-preview">
            {preview}
          </p>
          {tpl.footerText && <p className="mt-1 text-[10px] text-text-tertiary">{tpl.footerText}</p>}
        </div>
        {tpl.buttons.length > 0 && <p className="text-[10px] text-text-tertiary">{t("hasButtons")}</p>}
      </div>
      <div className="border-t border-border-subtle p-3">
        <button
          type="button"
          disabled={!complete}
          onClick={() => onConfirm({ ref: buildTemplateRef(tpl, input), preview })}
          className="w-full rounded-md bg-[#25d366] py-1.5 text-xs font-semibold text-black disabled:opacity-40"
        >
          {t("useThis")}
        </button>
      </div>
    </div>
  );
}

function WhatsAppTemplates({
  accountId,
  onPick,
}: {
  accountId: string | undefined;
  onPick: (picked: PickedWhatsAppTemplate) => void;
}) {
  const t = useTranslations("chat.templates");
  const tErr = useTranslations("chat.errors");
  const { data, isLoading, isError, error } = useGetWhatsappTemplatesQuery(accountId);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<WhatsAppTemplateDto | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = (data ?? []).filter((x) => x.status.toUpperCase() === "APPROVED");
    return q ? all.filter((x) => `${x.name} ${x.bodyText}`.toLowerCase().includes(q)) : all;
  }, [data, query]);

  if (selected) {
    return <WhatsAppTemplateForm tpl={selected} onBack={() => setSelected(null)} onConfirm={onPick} />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="wa-templates">
      <h4 className="px-3 pt-3 pb-1 text-xs font-semibold text-text-primary">{t("pickerTitle")}</h4>
      {(data?.length ?? 0) > 6 && (
        <div className="relative px-3 pb-2">
          <Search className="absolute top-1/2 left-5 size-3.5 -translate-y-[60%] text-text-tertiary" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchTemplates")}
            className="w-full rounded-md border border-border-strong bg-surface py-1.5 pr-2 pl-7 text-xs focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
          />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="size-4 animate-spin text-text-tertiary" />
          </div>
        ) : isError ? (
          <p className="px-3 py-6 text-center text-xs text-text-tertiary" data-testid="wa-templates-error">
            {chatErrorInfo(error).code === "no_whatsapp_account" ? tErr("no_whatsapp_account") : t("loadFailed")}
          </p>
        ) : list.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-text-tertiary" data-testid="wa-templates-empty">
            {t("noApproved")}
          </p>
        ) : (
          list.map((tpl) => (
            <button
              key={`${tpl.name}:${tpl.languageCode}`}
              type="button"
              data-testid="wa-template-item"
              onClick={() =>
                templateNeedsInput(tpl)
                  ? setSelected(tpl)
                  : onPick({ ref: buildTemplateRef(tpl), preview: tpl.bodyText })
              }
              className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-surface-elevated"
            >
              <FileText className="mt-0.5 size-4 shrink-0 text-[#25d366]" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-text-primary">
                  {tpl.name} <span className="text-[10px] font-normal text-text-tertiary">{tpl.languageCode}</span>
                </span>
                <span className="line-clamp-2 text-xs text-text-secondary">{tpl.bodyText}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

// WhatsApp: approved Meta templates (GET /whatsapp/templates) with variable inputs.
// Other channels: CRM message templates (GET /templates), picked as the message's templateId.
export function TemplatesPanel({
  channel,
  accountId,
  whatsAppWindowClosed,
  onPickCrmTemplate,
  onPickWhatsApp,
}: {
  channel: ChatChannel;
  accountId?: string;
  /** Outside the 24h window only an approved WhatsApp template may be sent. */
  whatsAppWindowClosed: boolean;
  onPickCrmTemplate: (template: Template) => void;
  onPickWhatsApp: (picked: PickedWhatsAppTemplate) => void;
}) {
  const t = useTranslations("chat.templates");
  const { data, isLoading } = useGetTemplatesQuery({ isActive: true });
  const templates = (data ?? []).filter((x) => x.content);
  const showWhatsApp = channel === "Whatsapp";

  return (
    <div
      data-testid="templates-panel"
      className="flex max-h-[420px] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-2xl"
    >
      {showWhatsApp && (
        <div className={cn("flex min-h-0 flex-col", whatsAppWindowClosed ? "flex-1" : "max-h-[220px] border-b border-border-subtle")}>
          {whatsAppWindowClosed && <p className="px-3 pt-3 text-[11px] text-amber-300">{t("windowClosedHint")}</p>}
          <WhatsAppTemplates accountId={accountId} onPick={onPickWhatsApp} />
        </div>
      )}

      {!(showWhatsApp && whatsAppWindowClosed) && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <h4 className="px-3 pt-3 pb-1 text-xs font-semibold text-text-primary">{t("crmTitle")}</h4>
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-4 animate-spin text-text-tertiary" />
            </div>
          ) : templates.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-text-tertiary">{t("empty")}</p>
          ) : (
            templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onPickCrmTemplate(tpl)}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-surface-elevated"
              >
                <FileText className="mt-0.5 size-4 shrink-0 text-text-tertiary" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-text-primary">{tpl.name}</span>
                  <span className="line-clamp-2 text-xs text-text-secondary">{tpl.content}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
