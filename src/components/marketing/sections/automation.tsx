import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { Pill, UiFrame } from "@/components/marketing/primitives/ui-frame";
import { RecipeTabs } from "./recipe-tabs";

const recipes = ["r1", "r2", "r3"] as const;

export async function Automation() {
  const t = await getTranslations("landing.automation");

  const panels = recipes.map((r) => (
    <UiFrame key={r} summary={`${t(`${r}.name`)}. ${t("summary")}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mk-border px-4 py-3">
        <span className="font-medium text-mk-text">{t(`${r}.name`)}</span>
        <span className="flex items-center gap-2 text-[11px] text-mk-muted">
          {t("active")}
          <span className="flex h-4 w-7 items-center rounded-full bg-mk-accent px-0.5">
            <span className="ms-auto size-3 rounded-full bg-mk-on-accent" />
          </span>
        </span>
      </div>
      <ol className="flex flex-col px-4 py-5">
        <Step label={t("trigger")} tone="accent">{t(`${r}.trigger`)}</Step>
        <Step label={t("condition")}>{t(`${r}.condition`)}</Step>
        <Step label={t("actions")} last>
          <span className="flex flex-col gap-2">
            <span>{t(`${r}.a1`)}</span>
            <span>{t(`${r}.a2`)}</span>
          </span>
        </Step>
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mk-border bg-mk-bg/40 px-4 py-3 text-[12px]">
        <span className="text-mk-muted">{t("history")}</span>
        <span className="flex items-center gap-2">
          <span className="mk-ledger text-[11px] text-mk-muted">{t(`${r}.run`)}</span>
          <Pill tone="money">
            <Check className="me-1 size-3" strokeWidth={2.25} />
            {t("success")}
          </Pill>
        </span>
      </div>
    </UiFrame>
  ));

  return (
    <Section id="automation" labelledBy="automation-title" className="border-t border-mk-border">
      <SectionHeader id="automation-title" index="05" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <RecipeTabs
        className="mt-12"
        label={t("recipesLabel")}
        tabs={recipes.map((r) => ({ title: t(`${r}.tab`), meta: t(`${r}.trigger`) }))}
        panels={panels}
      />
      <p className="mt-8 text-sm text-mk-muted">{t("more")}</p>
    </Section>
  );
}

/** One node of the workflow, joined to the next by the 1px thread. */
function Step({
  label,
  children,
  tone,
  last,
}: {
  label: string;
  children: ReactNode;
  tone?: "accent";
  last?: boolean;
}) {
  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!last && <span aria-hidden className="absolute left-[5px] top-4 h-full w-px bg-mk-border-strong" />}
      <span
        aria-hidden
        className={
          tone === "accent"
            ? "relative mt-1.5 size-[11px] shrink-0 rounded-full bg-mk-accent"
            : "relative mt-1.5 size-[11px] shrink-0 rounded-full border border-mk-border-strong bg-mk-s1"
        }
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="mk-ledger text-[10.5px] uppercase tracking-[0.14em] text-mk-muted">{label}</span>
        <span className="rounded-lg border border-mk-border bg-mk-bg px-3 py-2.5 text-mk-text">{children}</span>
      </span>
    </li>
  );
}
