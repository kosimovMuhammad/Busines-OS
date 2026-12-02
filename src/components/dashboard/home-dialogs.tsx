"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Send } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { DashboardHome, DashboardMeeting } from "@/types/api";
import { formatMoney } from "./home-ui";
import { useForecastStory } from "./home-widgets";
import { intlLocale } from "@/lib/chat/format";

export function MeetingDialog({
  meeting,
  timeZone,
  onClose,
}: {
  meeting: DashboardMeeting | null;
  timeZone: string;
  onClose: () => void;
}) {
  const t = useTranslations("pages.dashboard.home.meetingDialog");
  const locale = useLocale();
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", timeZone });
  const day = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone });
  const rows = meeting
    ? [
        { label: t("title"), value: meeting.title },
        { label: t("client"), value: meeting.client },
        { label: t("contact"), value: meeting.contactName && meeting.contactName !== meeting.client ? meeting.contactName : null },
        { label: t("owner"), value: meeting.ownerName },
        { label: t("time"), value: `${time.format(new Date(meeting.startAt))} — ${time.format(new Date(meeting.endAt))}` },
        { label: t("place"), value: meeting.location },
        { label: t("branch"), value: meeting.branchName },
        { label: t("notes"), value: meeting.description },
      ].filter((r) => r.value)
    : [];

  return (
    <Dialog open={!!meeting} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="rounded-[10px] p-8 sm:max-w-xl">
        {meeting && (
          <>
            <DialogTitle className="text-xl font-medium">{meeting.client ?? meeting.title}</DialogTitle>
            <DialogDescription className="text-[13px]">
              {day.format(new Date(meeting.startAt))}
              {meeting.branchName ? ` · ${meeting.branchName}` : ""}
            </DialogDescription>
            <dl className="mt-2">
              {rows.map((r) => (
                <div key={r.label} className="grid grid-cols-[120px_1fr] gap-3 border-b border-border-subtle py-3.5 text-[13px]">
                  <dt className="text-text-secondary">{r.label}</dt>
                  <dd className="break-words text-text-primary">{r.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-2 flex flex-wrap justify-end gap-2">
              {meeting.dealId && (
                <Link href={`/deals/${meeting.dealId}`} className="rounded-full border border-border-subtle px-4 py-2 text-sm hover:bg-surface-elevated">
                  {t("deal")}
                </Link>
              )}
              <Link
                href="/calendar"
                className="inline-flex items-center gap-2 rounded-full bg-accent-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-accent-hover"
              >
                {t("calendar")}
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// "Подробнее в AI": the forecast in short, plus a question box that continues in the AI assistant.
export function ForecastAiDialog({
  open,
  onClose,
  data,
  branchLabel,
}: {
  open: boolean;
  onClose: () => void;
  data: DashboardHome;
  branchLabel: string;
}) {
  const t = useTranslations("pages.dashboard.home.aiDialog");
  const tf = useTranslations("pages.dashboard.home.funnel");
  const locale = useLocale();
  const router = useRouter();
  const story = useForecastStory(data);
  const [question, setQuestion] = useState("");
  const lagging = data.branches
    .filter((b) => b.percent !== null && b.percent < 80)
    .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))[0];

  const ask = () => {
    const q = question.trim() || t("defaultQuestion");
    router.push(`/ai?tool=assistant&q=${encodeURIComponent(q)}`);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-[10px] p-8 sm:max-w-xl">
        <DialogTitle className="text-xl font-medium">{t("title")}</DialogTitle>
        <DialogDescription className="text-[13px]">{t("subtitle", { branch: branchLabel })}</DialogDescription>
        <div className="mt-2 rounded-xl bg-accent-primary/[0.06] p-6">
          <span className="text-lg text-accent-primary">✸</span>
          <p className="mt-2 text-2xl text-text-primary">{formatMoney(data.forecast.amount, data.currency, locale)}</p>
          <p className="mt-3 text-[13px] leading-7 text-text-secondary">{story}</p>
          {lagging && <p className="mt-3 text-sm text-dash-brown">{tf("lagging", { name: lagging.name, percent: lagging.percent ?? 0 })}</p>}
        </div>
        <form
          className="mt-2 flex gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="h-9 flex-1 rounded-[10px] border-2 border-accent-primary/60 bg-surface-elevated px-4 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:outline-none"
          />
          <button
            type="submit"
            aria-label={t("send")}
            className="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-accent-primary text-primary-foreground hover:opacity-90"
          >
            <Send className="size-5" />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
