import { getLocale, getTranslations } from "next-intl/server";
import { ChevronDown } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { FeatureList } from "@/components/marketing/primitives/feature-list";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { UiFrame } from "@/components/marketing/primitives/ui-frame";
import { ThreadStation } from "@/components/marketing/decor/thread-line";
import { cn } from "@/lib/utils";

const points = ["p1", "p2", "p3", "p4"] as const;

type Card = { title: string; company: string; amount: number; probability: number; dragging?: boolean };

export async function Pipeline() {
  const [t, locale, tThread] = await Promise.all([
    getTranslations("landing.pipeline"),
    getLocale(),
    getTranslations("landing.thread"),
  ]);
  const d = (k: string) => t(`demo.${k}`);

  const columns: { stage: string; won?: boolean; cards: Card[]; dropTarget?: boolean }[] = [
    {
      stage: d("stageLead"),
      cards: [
        { title: d("d2"), company: d("k2"), amount: 31000, probability: 10 },
        { title: d("d1"), company: d("k1"), amount: 6800, probability: 20 },
      ],
    },
    {
      stage: d("stageProposal"),
      cards: [{ title: d("d3"), company: d("k3"), amount: 12400, probability: 60, dragging: true }],
    },
    {
      stage: d("stageNegotiation"),
      dropTarget: true,
      cards: [{ title: d("d4"), company: d("k4"), amount: 18900, probability: 75 }],
    },
    {
      stage: d("stageWon"),
      won: true,
      cards: [{ title: d("d5"), company: d("k5"), amount: 21000, probability: 100 }],
    },
  ];
  // Same owner as in the Inbox fragment (Dilshod), so the page tells one story.
  const owner = (await getTranslations("landing.inbox"))("demo.ownerName").slice(0, 1);

  return (
    <Section id="pipeline" labelledBy="pipeline-title">
      <ThreadStation kind="deal" label={tThread("deal")} />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
        <div className="flex flex-col gap-10">
          <SectionHeader id="pipeline-title" index="03" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <FeatureList items={points.map((p) => ({ title: t(`${p}.title`), text: t(`${p}.text`) }))} />
        </div>

        <UiFrame summary={d("summary")} className="self-start lg:sticky lg:top-24 lg:mt-2">
          <div className="flex h-11 items-center justify-between border-b border-mk-border px-4">
            <span className="flex items-center gap-1.5 font-medium text-mk-text">
              {d("pipelineName")}
              <ChevronDown className="size-3.5 text-mk-muted" />
            </span>
            <LedgerNumber
              value={columns.flatMap((c) => c.cards).reduce((s, c) => s + c.amount, 0)}
              locale={locale}
              currency="TJS"
              className="text-[12px] text-mk-muted"
            />
          </div>
          <div className="grid grid-cols-2 gap-px bg-mk-border xl:grid-cols-4">
            {columns.map((col) => (
              <div key={col.stage} className="flex min-h-[300px] flex-col gap-2.5 bg-mk-s1 p-3">
                <div className="flex items-baseline justify-between gap-2 px-0.5">
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-mk-text">
                    <span className={cn("size-1.5 rounded-full", col.won ? "bg-mk-money" : "bg-mk-accent")} />
                    {col.stage}
                    <span className="mk-ledger text-[11px] font-normal text-mk-muted">{col.cards.length}</span>
                  </span>
                  <LedgerNumber
                    value={col.cards.reduce((s, c) => s + c.amount, 0)}
                    locale={locale}
                    className={cn("text-[11px]", col.won ? "text-mk-money" : "text-mk-muted")}
                  />
                </div>
                {col.cards.map((card) => (
                  <DealCard key={card.title} card={card} locale={locale} owner={owner} won={col.won} />
                ))}
                {col.dropTarget && (
                  <div className="h-[86px] rounded-lg border border-dashed border-mk-accent/50 bg-mk-accent/[0.04]" />
                )}
              </div>
            ))}
          </div>
        </UiFrame>
      </div>
    </Section>
  );
}

function DealCard({ card, locale, owner, won }: { card: Card; locale: string; owner: string; won?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-mk-bg p-2.5",
        card.dragging
          ? "-rotate-2 border-mk-accent/60 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.45)]"
          : "border-mk-border",
      )}
    >
      <span className="text-[12.5px] font-medium leading-snug text-mk-text">{card.title}</span>
      <span className="truncate text-[11px] text-mk-muted">{card.company}</span>
      <span className="flex items-center justify-between gap-2">
        <LedgerNumber
          value={card.amount}
          locale={locale}
          currency="TJS"
          className={cn("text-[12px]", won ? "text-mk-money" : "text-mk-text")}
        />
        <span className="flex items-center gap-1.5">
          <span className="mk-ledger text-[10.5px] text-mk-muted">{card.probability}%</span>
          <span className="flex size-5 items-center justify-center rounded-full bg-mk-s2 text-[10px] text-mk-text">
            {owner}
          </span>
        </span>
      </span>
    </div>
  );
}
