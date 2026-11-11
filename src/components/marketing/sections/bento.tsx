import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Check, Download, Timer, TriangleAlert } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { ChannelDot, Pill } from "@/components/marketing/primitives/ui-frame";
import { ThreadStation } from "@/components/marketing/decor/thread-line";
import { cn } from "@/lib/utils";

/** Asymmetric grid: one large invoice cell, then tasks, meetings, contacts and API. */
export async function Bento() {
  const [t, locale, tThread] = await Promise.all([
    getTranslations("landing.bento"),
    getLocale(),
    getTranslations("landing.thread"),
  ]);

  return (
    <Section id="features" labelledBy="bento-title">
      <ThreadStation kind="invoice" label={tThread("invoice")} />
      <SectionHeader id="bento-title" index="04" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 lg:grid-cols-6">
        <Cell
          title={t("invoices.title")}
          text={t("invoices.text")}
          className="md:col-span-2 lg:col-span-3 lg:row-span-2"
        >
          <InvoiceFragment t={t} locale={locale} />
        </Cell>
        <Cell title={t("tasks.title")} text={t("tasks.text")} className="lg:col-span-3">
          <TasksFragment t={t} />
        </Cell>
        <Cell title={t("meetings.title")} text={t("meetings.text")} className="lg:col-span-3">
          <MeetingsFragment t={t} />
        </Cell>
        <Cell title={t("contacts.title")} text={t("contacts.text")} className="lg:col-span-4">
          <ContactFragment t={t} />
        </Cell>
        <Cell title={t("api.title")} text={t("api.text")} className="lg:col-span-2">
          <ApiFragment />
        </Cell>
      </div>
    </Section>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"landing.bento">>>;

function Cell({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-6 rounded-2xl border border-mk-border bg-mk-s1 p-5 md:p-6",
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        <h3 className="text-base font-medium text-mk-text">{title}</h3>
        <p className="max-w-md text-sm leading-relaxed text-mk-muted">{text}</p>
      </div>
      {/* Product fragment: illustrative, the heading and text above say what it shows */}
      <div aria-hidden className="mt-auto text-[12.5px]">
        {children}
      </div>
    </article>
  );
}

function InvoiceFragment({ t, locale }: { t: T; locale: string }) {
  const lines = [
    { label: t("invoices.item1"), amount: 11200 },
    { label: t("invoices.item2"), amount: 1200 },
  ];
  const payments = [
    { method: t("invoices.pay1"), date: "12.11", amount: 8000 },
    { method: t("invoices.pay2"), date: "14.11", amount: 4400 },
  ];
  return (
    <div className="rounded-xl border border-mk-border bg-mk-bg">
      <div className="flex items-center justify-between gap-3 border-b border-mk-border px-4 py-3">
        <span className="mk-ledger text-mk-text">{t("invoices.number")}</span>
        <span className="flex items-center gap-2">
          <Pill tone="money">
            <Check className="me-1 size-3" strokeWidth={2.25} />
            {t("invoices.status")}
          </Pill>
          <span className="inline-flex h-6 items-center gap-1 rounded-md border border-mk-border-strong px-2 text-[11px] text-mk-text">
            <Download className="size-3" />
            {t("invoices.pdf")}
          </span>
        </span>
      </div>
      <dl className="flex flex-col px-4 py-2">
        {lines.map((l) => (
          <div key={l.label} className="flex items-baseline justify-between gap-4 border-b border-dashed border-mk-border py-2">
            <dt className="text-mk-muted">{l.label}</dt>
            <dd><LedgerNumber value={l.amount} locale={locale} className="text-mk-text" /></dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="font-medium text-mk-text">{t("invoices.total")}</dt>
          <dd><LedgerNumber value={12400} locale={locale} currency="TJS" className="text-lg text-mk-text" /></dd>
        </div>
      </dl>
      <div className="border-t border-mk-border px-4 py-3">
        <p className="mk-ledger mb-2 text-[10.5px] uppercase tracking-[0.14em] text-mk-muted">{t("invoices.payments")}</p>
        <ul className="flex flex-col gap-1.5">
          {payments.map((p) => (
            <li key={p.method} className="flex items-baseline justify-between gap-4">
              <span className="flex items-baseline gap-3">
                <span className="mk-ledger text-[11px] text-mk-muted">{p.date}</span>
                <span className="text-mk-text">{p.method}</span>
              </span>
              <LedgerNumber value={p.amount} locale={locale} className="text-mk-money" />
            </li>
          ))}
        </ul>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-mk-s2">
          <div className="h-full w-full rounded-full bg-mk-money" />
        </div>
      </div>
    </div>
  );
}

function TasksFragment({ t }: { t: T }) {
  const tasks = [
    { title: t("tasks.t1"), tag: <Pill tone="warm">{t("tasks.high")}</Pill>, meta: <span className="flex items-center gap-1 text-mk-accent-text"><Timer className="size-3" /><span className="mk-ledger">00:42:10</span></span> },
    { title: t("tasks.t2"), tag: <Pill tone="danger">{t("tasks.urgent")}</Pill>, meta: <span className="text-mk-muted">{t("tasks.today")}</span> },
    { title: t("tasks.t3"), done: true, tag: <Pill>{t("tasks.done")}</Pill>, meta: null },
  ];
  return (
    <ul className="flex flex-col divide-y divide-mk-border rounded-xl border border-mk-border bg-mk-bg">
      {tasks.map((task) => (
        <li key={task.title} className="flex items-center gap-3 px-3 py-2.5">
          <span
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-full border",
              task.done ? "border-mk-money bg-mk-money text-mk-bg" : "border-mk-border-strong",
            )}
          >
            {task.done && <Check className="size-2.5" strokeWidth={3} />}
          </span>
          <span className={cn("min-w-0 flex-1 truncate", task.done ? "text-mk-muted line-through" : "text-mk-text")}>
            {task.title}
          </span>
          <span className="flex shrink-0 items-center gap-2 text-[11px]">
            <span className="hidden sm:contents">{task.meta}</span>
            {task.tag}
          </span>
        </li>
      ))}
    </ul>
  );
}

function MeetingsFragment({ t }: { t: T }) {
  const days = ["d1", "d2", "d3", "d4", "d5"] as const;
  const events: Partial<Record<(typeof days)[number], { time: string; title: string; top: string }>> = {
    d2: { time: "10:00", title: t("meetings.e2"), top: "top-[18%]" },
    d4: { time: "11:00", title: t("meetings.e1"), top: "top-[42%]" },
  };
  return (
    <div className="grid grid-cols-5 overflow-hidden rounded-xl border border-mk-border bg-mk-bg">
      {days.map((day) => {
        const e = events[day];
        return (
          <div key={day} className="relative h-36 border-r border-mk-border last:border-r-0">
            <span
              className={cn(
                "mk-ledger block border-b border-mk-border px-2 py-1.5 text-[11px]",
                day === "d4" ? "text-mk-accent-text" : "text-mk-muted",
              )}
            >
              {t(`meetings.${day}`)}
            </span>
            {e && (
              <span
                className={cn(
                  "absolute inset-x-1 flex flex-col gap-0.5 rounded-md border-l-2 border-mk-accent bg-mk-accent/10 px-1.5 py-1",
                  e.top,
                )}
              >
                <span className="mk-ledger text-[10px] text-mk-accent-text">{e.time}</span>
                <span className="line-clamp-2 text-[11px] leading-tight text-mk-text">{e.title}</span>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ContactFragment({ t }: { t: T }) {
  const name = t("contacts.name");
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-mk-border bg-mk-bg p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="relative flex size-10 items-center justify-center rounded-full bg-mk-s2 text-sm font-medium text-mk-text">
          {name.slice(0, 1)}
          <ChannelDot channel="instagram" className="absolute -bottom-0.5 -right-0.5 size-2.5 ring-2 ring-mk-bg" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="font-medium text-mk-text">{name}</span>
          <span className="mk-ledger text-[11px] text-mk-muted">+992 93 ••• •• 17 · {t("contacts.branch")}</span>
        </span>
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <span className="flex gap-1.5">
          <Pill>{t("contacts.tag1")}</Pill>
          <Pill>{t("contacts.tag2")}</Pill>
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-mk-warm">
          <TriangleAlert className="size-3" />
          {t("contacts.duplicate")}
        </span>
      </div>
    </div>
  );
}

function ApiFragment() {
  const rows = [
    ["POST", "https://shop.example/hooks"],
    ["event", "deal.created"],
    ["status", "200 · 142 ms"],
  ];
  return (
    <div className="mk-ledger rounded-xl border border-mk-border bg-mk-bg p-3 text-[11.5px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-3 py-0.5">
          <span className="w-12 shrink-0 text-mk-muted">{k}</span>
          <span className={cn("truncate", k === "status" ? "text-mk-money" : "text-mk-text")}>{v}</span>
        </div>
      ))}
    </div>
  );
}
