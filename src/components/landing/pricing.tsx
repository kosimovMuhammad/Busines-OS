"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CheckIcon, ChevronIcon, DashIcon, Kicker, fmt, richTags } from "./bits";

export type PricePlan = { name: string; monthly: number; yearly: number };
type PlanCopy = { tag: string; cta: string; inherit?: string; features: string[] };

// Which of the three plans include each compare row (lp.pricing.rows order).
const INCLUDED = ["yyy", "yyy", "yyy", "yyy", "yyy", "yyy", "nyy", "nyy", "nyy", "nyy", "nyy", "nyy", "nny", "nny", "nny"];

export function Pricing({ plans }: { plans: PricePlan[] }) {
  const t = useTranslations("lp.pricing");
  const copy = t.raw("plans") as PlanCopy[];
  const rows = t.raw("rows") as string[];
  const [yearly, setYearly] = useState(false);
  const [compare, setCompare] = useState(false);

  // Yearly saving, from the real prices (e.g. 2 500 a year vs 250 × 12 → 17%).
  const saving = plans.reduce((best, p) => {
    if (!p.monthly) return best;
    const pct = Math.round((1 - p.yearly / (p.monthly * 12)) * 100);
    return Math.max(best, pct);
  }, 0);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="split">
        <h2 id="pricing-title" data-reveal="" className="h2" style={{ maxWidth: "14ch" }}>
          {t.rich("title", richTags)}
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div role="group" aria-label={t("periodAria")} className="seg">
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>
              {t("monthly")}
            </button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
              {t("yearly")}
            </button>
          </div>
          {saving > 0 && (
            <span className="mono" style={{ fontSize: 12, borderBottom: "1px solid var(--signal)", paddingBottom: 1 }}>
              {t("discount", { pct: `−${saving}` })}
            </span>
          )}
        </div>
      </div>

      <div className="plans">
        {plans.map((p, i) => {
          const c = copy[i] ?? copy[copy.length - 1];
          const rec = i === 1;
          const price = yearly ? p.yearly / 12 : p.monthly;
          return (
            <article key={p.name} data-reveal="" data-delay={String(i * 80)} className={`plan${rec ? " rec" : ""}`}>
              <div className="mono" style={{ display: "flex", justifyContent: "space-between", fontSize: 12, letterSpacing: ".06em" }}>
                <span className="muted">{c.tag}</span>
                {rec && <span style={{ color: "var(--accent)" }}>{t("recommended")}</span>}
              </div>
              <h3 style={{ margin: "8px 0 0", fontSize: 28, fontWeight: 600, letterSpacing: "-0.03em" }}>{p.name}</h3>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 24 }}>
                {price > 0 ? (
                  <>
                    <span style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.04em" }}>{fmt(price)}</span>
                    <span className="muted" style={{ fontSize: 14 }}>{yearly ? t("perMonthYearly") : t("perMonth")}</span>
                  </>
                ) : (
                  <span style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.04em" }}>{t("free")}</span>
                )}
              </div>
              <ul>
                {c.inherit && (
                  <li className="muted">
                    <DashIcon />
                    {c.inherit}
                  </li>
                )}
                {c.features.map((f) => (
                  <li key={f}>
                    <CheckIcon stroke={rec ? "var(--accent)" : "currentColor"} />
                    {f}
                  </li>
                ))}
              </ul>
              <Link href="/register" prefetch={false} className={`btn ${rec ? "btn-primary" : "btn-ghost"}`}>
                {c.cta}
              </Link>
            </article>
          );
        })}
      </div>

      <div style={{ marginTop: 40, borderTop: "1px solid var(--ink)" }}>
        <button type="button" className="disclose" onClick={() => setCompare((v) => !v)} aria-expanded={compare} aria-controls="compare-table">
          <span>{t("compare")}</span>
          <ChevronIcon size={20} style={{ transform: compare ? "rotate(180deg)" : "none" }} />
        </button>
        {compare && (
          <div id="compare-table" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", minWidth: 560, borderCollapse: "collapse", fontSize: 15 }}>
              <thead>
                <tr className="mono muted" style={{ fontSize: 11, letterSpacing: ".06em" }}>
                  <th scope="col" style={{ textAlign: "left", fontWeight: 400, padding: "16px 0" }}>{t("feature")}</th>
                  {plans.map((p, i) => (
                    <th key={p.name} scope="col" style={{ fontWeight: 400, width: "16%", color: i === 1 ? "var(--accent)" : undefined }}>
                      {p.name.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={r} style={{ borderTop: "1px solid var(--line)" }}>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "13px 0" }}>{r}</th>
                    {plans.map((p, pi) => {
                      const on = INCLUDED[ri]?.[pi] === "y";
                      return (
                        <td key={p.name} className="mono" style={{ textAlign: "center", color: on ? "var(--ink)" : "var(--faint)" }}>
                          {on ? "✓" : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export function Faq() {
  const t = useTranslations("lp.faq");
  const items = t.raw("items") as [string, string][];
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" aria-labelledby="faq-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="faq-grid">
        <h2 id="faq-title" data-reveal="" className="h2">
          {t.rich("title", richTags)}
        </h2>
        <div style={{ borderTop: "1px solid var(--ink)" }}>
          {items.map(([q, a], i) => (
            <div key={q} style={{ borderBottom: "1px solid var(--line)" }}>
              <h3 style={{ margin: 0, fontSize: "inherit", fontWeight: "inherit" }}>
                <button type="button" className="faq-q" aria-expanded={open === i} aria-controls={`faq-a-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  <span className="mono muted" style={{ fontSize: 12, fontWeight: 400 }}>{String(i + 1).padStart(2, "0")}</span>
                  <span>{q}</span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" style={{ transform: open === i ? "rotate(45deg)" : "none" }}>
                    <path d="M12 5v14" />
                    <path d="M5 12h14" />
                  </svg>
                </button>
              </h3>
              {open === i && (
                <p id={`faq-a-${i}`} className="faq-a">
                  {a}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
