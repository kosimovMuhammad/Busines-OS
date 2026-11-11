import { Check, Sparkles } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { InView } from "@/components/marketing/decor/in-view";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { cn } from "@/lib/utils";

/**
 * "Message → Money": a coded fragment of Business OS that plays an 8-second loop
 * (timeline in marketing.css, `.mk-hd`). The markup is the FINAL state, so with
 * reduced motion, no CSS animation support or before hydration it reads correctly.
 * The visual is aria-hidden; the figcaption carries the same story as text.
 */
export async function HeroDemo() {
  const [t, locale] = await Promise.all([
    getTranslations("landing.hero.demo"),
    getLocale(),
  ]);

  const channels = [
    { name: "Telegram", color: "#2AABEE", live: true, step: "tg" },
    { name: "Instagram", color: "#E1306C", live: true },
    { name: "WhatsApp", color: "#25D366", live: false },
  ];

  return (
    <figure className="relative mx-auto w-full max-w-[540px]">
      <figcaption className="sr-only">
        {t("label")}. {t("summary")}
      </figcaption>

      <InView loop className="mk-hd">
        <div
          aria-hidden
          className="overflow-hidden rounded-2xl border border-mk-border bg-mk-s1 text-[13px] shadow-[0_24px_80px_-32px_rgba(0,0,0,0.55)]"
        >
          {/* Inbox header: one thread, several channels */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mk-border px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="font-medium text-mk-text">{t("inbox")}</span>
              <span className="mk-ledger text-[11px] text-mk-muted">{t("oneThread")}</span>
            </div>
            <ul className="flex items-center gap-1.5">
              {channels.map((c) => (
                <li
                  key={c.name}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md border border-mk-border px-2 py-1 text-[11px]",
                    c.live ? "text-mk-text" : "text-mk-muted",
                  )}
                >
                  <span
                    data-step={c.step}
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: c.color, opacity: c.live ? 1 : 0.45 }}
                  />
                  {c.name}
                  {!c.live && <span className="mk-ledger text-[10px]">· {t("soon")}</span>}
                </li>
              ))}
            </ul>
          </div>

          {/* Conversation */}
          <div className="flex flex-col gap-3 px-4 py-4">
            <div className="flex items-center gap-2 text-[11px] text-mk-muted">
              <span className="flex size-6 items-center justify-center rounded-full bg-mk-s2 text-[10px] font-medium text-mk-text">
                {t("customer").replace(/[^\p{L}]/gu, "").slice(0, 1)}
              </span>
              <span className="text-mk-text">{t("customer")}</span>
              <span>{t("channelVia")}</span>
            </div>

            <p
              data-step="1"
              className="max-w-[85%] self-start rounded-xl rounded-tl-sm bg-mk-s2 px-3 py-2 leading-snug text-mk-text"
            >
              {t("incoming")}
            </p>

            <div
              data-step="2"
              className="rounded-xl border border-dashed border-mk-border-strong px-3 py-2.5"
            >
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] text-mk-accent-text">
                <Sparkles className="size-3.5" strokeWidth={1.75} />
                {t("aiTitle")}
              </p>
              <p className="leading-snug text-mk-text">{t("aiText")}</p>
              <span
                data-step="press"
                className="mt-2 inline-flex h-7 items-center rounded-md border border-mk-border-strong px-2.5 text-[11px] text-mk-text"
              >
                {t("insert")}
              </span>
            </div>

            <p
              data-step="3"
              className="max-w-[85%] self-end rounded-xl rounded-tr-sm bg-mk-accent px-3 py-2 leading-snug text-mk-on-accent"
            >
              {t("aiText")}
            </p>
          </div>

          {/* Deal + invoice */}
          <div className="grid grid-cols-1 gap-px border-t border-mk-border bg-mk-border sm:grid-cols-2">
            <div data-step="4" className="flex flex-col gap-2.5 bg-mk-s1 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-mk-text">{t("dealTitle")}</span>
                <span className="mk-hd-swap mk-ledger text-[11px]">
                  <span data-swap="deal-old" className="text-mk-muted">
                    {t("stageLead")}
                  </span>
                  <span data-swap="deal-new" className="text-mk-text">
                    {t("stageWon")}
                  </span>
                </span>
              </div>
              <span className="text-[11px] text-mk-muted">{t("customer")}</span>
              <span className="relative h-1 overflow-hidden rounded-full bg-mk-s2">
                <span data-step="fill" className="absolute inset-0 origin-left rounded-full bg-mk-accent" />
              </span>
            </div>

            <div data-step="5" className="flex flex-col gap-2.5 bg-mk-s1 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-mk-text">{t("invoiceTitle")}</span>
                <span className="mk-hd-swap mk-ledger text-[11px]">
                  <span data-swap="inv-old" className="text-mk-muted">
                    {t("statusDraft")}
                  </span>
                  <span data-swap="inv-new" className="inline-flex items-center gap-1 text-mk-money">
                    <Check className="size-3" strokeWidth={2.25} />
                    {t("statusPaid")}
                  </span>
                </span>
              </div>
              <span data-step="amount" className="text-xl text-mk-money">
                <LedgerNumber value={12400} locale={locale} currency="TJS" />
              </span>
            </div>
          </div>
        </div>
      </InView>
    </figure>
  );
}
