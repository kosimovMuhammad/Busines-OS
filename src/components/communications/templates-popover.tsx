"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Loader2 } from "lucide-react";
import { useGetTemplatesQuery } from "@/lib/api/templates.api";
import type { ChatChannel } from "@/lib/chat/types";
import type { Template } from "@/types/api";
import { cn } from "@/lib/utils";

// CRM message templates (GET /templates). Picking one marks it as the message's
// templateId: the server fills {{firstName}} etc. when sending.
export function TemplatesPanel({
  channel,
  whatsAppWindowClosed,
  onPickCrmTemplate,
  onPickWhatsApp,
}: {
  channel: ChatChannel;
  /** Outside the 24h window only an approved WhatsApp template may be sent. */
  whatsAppWindowClosed: boolean;
  onPickCrmTemplate: (template: Template) => void;
  onPickWhatsApp: (name: string, languageCode: string) => void;
}) {
  const t = useTranslations("chat.templates");
  const { data, isLoading } = useGetTemplatesQuery({ isActive: true });
  const [waName, setWaName] = useState("");
  const [waLang, setWaLang] = useState("ru");

  const templates = (data ?? []).filter((x) => x.content);
  const showWhatsApp = channel === "Whatsapp";

  return (
    <div
      data-testid="templates-panel"
      className="flex max-h-[380px] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-2xl"
    >
      {showWhatsApp && (
        <div className="space-y-2 border-b border-border-subtle p-3">
          <h4 className="text-xs font-semibold text-text-primary">{t("whatsappTitle")}</h4>
          <p className="text-[11px] text-text-tertiary">
            {whatsAppWindowClosed ? t("windowClosedHint") : t("whatsappHint")}
          </p>
          <div className="flex gap-2">
            <input
              value={waName}
              onChange={(e) => setWaName(e.target.value)}
              placeholder={t("templateName")}
              className="min-w-0 flex-1 rounded-md border border-border-subtle bg-background px-2 py-1.5 text-xs focus:ring-2 focus:ring-border-glow focus:outline-none"
            />
            <input
              value={waLang}
              onChange={(e) => setWaLang(e.target.value)}
              placeholder="ru"
              aria-label={t("language")}
              className="w-14 rounded-md border border-border-subtle bg-background px-2 py-1.5 text-xs focus:ring-2 focus:ring-border-glow focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!waName.trim() || !waLang.trim()}
            onClick={() => onPickWhatsApp(waName.trim(), waLang.trim())}
            className="w-full rounded-md bg-[#25d366] py-1.5 text-xs font-semibold text-black disabled:opacity-40"
          >
            {t("useWhatsapp")}
          </button>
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
                className={cn("flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-surface-elevated")}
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
