import { getLocale, getTranslations } from "next-intl/server";
import { Search, Send } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { FeatureList } from "@/components/marketing/primitives/feature-list";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { ChannelDot, Pill, UiFrame } from "@/components/marketing/primitives/ui-frame";
import { cn } from "@/lib/utils";

const points = ["p1", "p2", "p3", "p4"] as const;

export async function Inbox() {
  const [t, locale] = await Promise.all([getTranslations("landing.inbox"), getLocale()]);
  const d = (k: string) => t(`demo.${k}`);

  const conversations = [
    { name: d("c1"), last: d("m1"), time: "10:42", unread: 2, channel: "telegram", active: true },
    { name: d("c2"), last: d("m2"), time: "10:15", unread: 1, channel: "instagram" },
    { name: d("c3"), last: d("m3"), time: "09:58", unread: 0, channel: "telegram" },
    { name: d("c4"), last: d("m4"), time: d("yesterday"), unread: 0, channel: "instagram" },
  ] as const;

  return (
    <Section id="inbox" labelledBy="inbox-title">
      <SectionHeader id="inbox-title" index="02" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

      <UiFrame summary={d("summary")} className="mt-12" frameClassName="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)_230px]">
        {/* Conversation list */}
        <div className="hidden flex-col border-r border-mk-border md:flex">
          <div className="flex h-11 items-center gap-2 border-b border-mk-border px-3 text-mk-muted">
            <Search className="size-3.5" />
            <span className="text-[12px]">{d("search")}</span>
          </div>
          <ul>
            {conversations.map((c) => (
              <li
                key={c.name}
                className={cn(
                  "flex gap-2.5 border-b border-mk-border px-3 py-2.5",
                  "active" in c && c.active && "bg-mk-s2",
                )}
              >
                <span className="relative mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-mk-s2 text-[11px] font-medium text-mk-text">
                  {c.name.replace(/[^\p{L}]/gu, "").slice(0, 1)}
                  <ChannelDot channel={c.channel} className="absolute -bottom-0.5 -right-0.5 size-2 ring-2 ring-mk-s1" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium text-mk-text">{c.name}</span>
                    <span className="mk-ledger shrink-0 text-[10.5px] text-mk-muted">{c.time}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] text-mk-muted">{c.last}</span>
                    {c.unread > 0 && (
                      <span className="mk-ledger flex size-4 shrink-0 items-center justify-center rounded-full bg-mk-accent text-[10px] text-mk-on-accent">
                        {c.unread}
                      </span>
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Open conversation */}
        <div className="flex min-h-[340px] flex-col">
          <div className="flex h-11 items-center gap-2 border-b border-mk-border px-4">
            <ChannelDot channel="telegram" />
            <span className="font-medium text-mk-text">{d("c1")}</span>
            <span className="text-[11px] text-mk-muted">Telegram</span>
          </div>
          <div className="flex flex-1 flex-col justify-end gap-3 px-4 py-4">
            <p className="max-w-[80%] self-start rounded-xl rounded-tl-sm bg-mk-s2 px-3 py-2 leading-snug text-mk-text">
              {d("incoming")}
              <span className="mk-ledger ms-2 text-[10px] text-mk-muted">10:41</span>
            </p>
            <p className="max-w-[80%] self-end rounded-xl rounded-tr-sm bg-mk-accent px-3 py-2 leading-snug text-mk-on-accent">
              {d("outgoing")}
              <span className="mk-ledger ms-2 text-[10px] opacity-80">10:42 ✓✓</span>
            </p>
          </div>
          <div className="flex items-center gap-2 border-t border-mk-border px-4 py-3">
            <span className="flex-1 rounded-lg border border-mk-border px-3 py-2 text-[12px] text-mk-muted">
              {d("composer")}
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-mk-accent text-mk-on-accent">
              <Send className="size-3.5" />
            </span>
          </div>
        </div>

        {/* Customer card */}
        <div className="hidden flex-col gap-4 border-l border-mk-border px-4 py-4 lg:flex">
          <p className="mk-ledger text-[10.5px] uppercase tracking-[0.14em] text-mk-muted">{d("details")}</p>
          <Field label={d("owner")}>
            <span className="flex items-center gap-1.5">
              {d("ownerName")}
              <span className="size-1.5 rounded-full bg-mk-money" />
              <span className="text-[11px] text-mk-muted">{d("online")}</span>
            </span>
          </Field>
          <Field label={d("deal")}>
            <span className="flex flex-col gap-1.5">
              <span>{d("dealName")}</span>
              <span className="flex flex-wrap items-center gap-2">
                <Pill tone="accent">{d("stage")}</Pill>
                <LedgerNumber value={12400} locale={locale} currency="TJS" className="text-[12px]" />
              </span>
            </span>
          </Field>
          <Field label={d("task")}>{d("taskName")}</Field>
          <Field label={d("meeting")}>{d("meetingName")}</Field>
        </div>
      </UiFrame>

      <div className="mt-12 flex flex-col gap-8">
        <FeatureList
          className="sm:grid-cols-2 lg:grid-cols-4"
          items={points.map((p) => ({ title: t(`${p}.title`), text: t(`${p}.text`) }))}
        />
        <p className="flex items-start gap-2.5 text-sm text-mk-muted">
          <ChannelDot channel="whatsapp" className="mt-1.5 opacity-60" />
          {t("whatsapp")}
        </p>
      </div>
    </Section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-mk-border pt-3">
      <span className="text-[11px] text-mk-muted">{label}</span>
      <span className="text-mk-text">{children}</span>
    </div>
  );
}
