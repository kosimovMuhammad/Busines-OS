import { getLocale, getTranslations } from "next-intl/server";
import { Check, Minus } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { CtaLink } from "@/components/marketing/primitives/cta-link";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { featureLimit, getPlans, type Plan } from "@/lib/marketing/plans";
import { intlLocale } from "@/lib/marketing/site";
import { cn } from "@/lib/utils";
import { PricingCycle } from "./pricing-cycle";

const TRIAL_PLAN = "plan-pro"; // AuthService.DefaultTrialPlanId: new companies get 14 days of Pro

type T = Awaited<ReturnType<typeof getTranslations<"landing.pricing">>>;

export async function Pricing() {
  const [t, locale, plans] = await Promise.all([
    getTranslations("landing.pricing"),
    getLocale(),
    getPlans(),
  ]);

  const paid = plans.find((p) => p.priceMonthly > 0 && p.priceYearly > 0);
  const freeMonths = paid ? Math.round(12 - paid.priceYearly / paid.priceMonthly) : 0;

  return (
    <Section id="pricing" labelledBy="pricing-title" className="border-t border-mk-border">
      <SectionHeader id="pricing-title" index="10" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

      <div className="mt-10">
        <PricingCycle
          label={t("cycleLabel")}
          monthly={t("monthly")}
          yearly={t("yearly")}
          saveNote={freeMonths > 0 ? t("yearlySave", { months: freeMonths }) : undefined}
        >
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} t={t} locale={locale} />
            ))}
          </ul>
        </PricingCycle>
        <p className="mt-6 text-sm text-mk-muted">{t("note")}</p>
      </div>
    </Section>
  );
}

function PlanCard({ plan, t, locale }: { plan: Plan; t: T; locale: string }) {
  const highlighted = plan.id === TRIAL_PLAN;
  const known = t.has(`plans.${plan.id}.name`);
  const name = known ? t(`plans.${plan.id}.name`) : plan.name;
  const description = known ? t(`plans.${plan.id}.description`) : plan.description;
  const isFree = plan.priceMonthly === 0;

  return (
    <li
      className={cn(
        "flex flex-col gap-6 rounded-2xl border p-6",
        highlighted ? "border-mk-accent/60 bg-mk-s1 shadow-[0_0_0_1px_var(--mk-accent)_inset]" : "border-mk-border bg-mk-s1/60",
      )}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="mk-display text-xl font-semibold text-mk-text">{name}</h3>
          {highlighted && (
            <span className="mk-ledger rounded border border-mk-accent/50 px-1.5 py-0.5 text-[11px] text-mk-accent-text">
              {t("popular")}
            </span>
          )}
        </div>
        {description && <p className="min-h-10 text-sm leading-snug text-mk-muted">{description}</p>}
      </div>

      <div className="min-h-[4.5rem]">
        {isFree ? (
          <p className="mk-display text-3xl font-semibold text-mk-text">{t("free")}</p>
        ) : (
          <>
            <p data-price="monthly" className="flex items-baseline gap-1">
              <LedgerNumber value={plan.priceMonthly} locale={locale} currency={plan.currency} className="text-3xl text-mk-text" />
              <span className="text-sm text-mk-muted">{t("perMonth")}</span>
            </p>
            <p data-price="yearly" className="flex items-baseline gap-1">
              <LedgerNumber value={plan.priceYearly} locale={locale} currency={plan.currency} className="text-3xl text-mk-text" />
              <span className="text-sm text-mk-muted">{t("perYear")}</span>
            </p>
          </>
        )}
      </div>

      <CtaLink href="/register" variant={highlighted ? "primary" : "ghost"} className="w-full">
        {highlighted ? t("ctaTrial") : t("cta")}
      </CtaLink>

      <ul className="flex flex-col gap-2.5 border-t border-mk-border pt-5 text-sm">
        {featureRows(plan, t, locale).map((row) => (
          <li key={row.text} className={cn("flex items-start gap-2.5", row.on ? "text-mk-text" : "text-mk-muted")}>
            {row.on ? (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-mk-money" strokeWidth={2} />
            ) : (
              <Minus aria-hidden className="mt-0.5 size-4 shrink-0" />
            )}
            <span>
              {!row.on && <span className="sr-only">— </span>}
              {row.text}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

function featureRows(plan: Plan, t: T, locale: string) {
  const n = (v: number) => new Intl.NumberFormat(intlLocale(locale)).format(v);
  const limit = (key: string, one: string, unlimited: string) => {
    const f = featureLimit(plan, key);
    if (!f || !f.enabled) return null;
    // ru/en use ICU plurals on the raw number `n`; tj (no plural forms, and Intl has
    // no "tj" locale) uses the pre-formatted `nf`.
    return f.limit == null ? t(unlimited) : t(one, { n: f.limit, nf: n(f.limit) });
  };
  const storage = (() => {
    const f = featureLimit(plan, "storage_mb");
    if (!f || !f.enabled) return null;
    if (f.limit == null) return t("storageUnlimited");
    return f.limit >= 1000 ? t("storage", { n: n(f.limit / 1000) }) : t("storageMb", { n: n(f.limit) });
  })();
  const flag = (key: string) => Boolean(featureLimit(plan, key)?.enabled);

  const rows: { text: string; on: boolean }[] = [];
  for (const text of [
    limit("max_users", "users", "usersUnlimited"),
    limit("max_contacts", "contacts", "contactsUnlimited"),
    limit("automation_workflows", "workflows", "workflowsUnlimited"),
    storage,
  ]) {
    if (text) rows.push({ text, on: true });
  }
  rows.push({ text: t("channels"), on: true });
  rows.push({ text: t("ai"), on: flag("ai_features") });
  rows.push({ text: t("analytics"), on: flag("advanced_analytics") });
  rows.push({ text: t("api"), on: flag("api_access") });
  rows.push({ text: t("branding"), on: flag("custom_branding") });
  if (flag("whatsapp_integration")) rows.push({ text: t("whatsapp"), on: true });
  return rows;
}
