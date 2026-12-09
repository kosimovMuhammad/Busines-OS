"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { OrbitOverlay } from "./hero";
import { useScene } from "./theme";

export type PricePlan = { name: string; monthly: number; yearly: number };
type PlanCopy = { sub: string; cta: string; inherit?: string; features: string[] };

const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** 10 Pricing — the three paid plans from the API (GET /plans), copy from lp.pricing. */
export function Pricing({ plans }: { plans: PricePlan[] }) {
  const t = useTranslations("lp.pricing");
  const copy = t.raw("plans") as PlanCopy[];
  const [yearly, setYearly] = useState(false);
  // Best yearly saving across the plans, from the real prices (2 500 a year vs 250 × 12 → 17%).
  const saving = plans.reduce((best, p) => (p.monthly ? Math.max(best, Math.round((1 - p.yearly / (p.monthly * 12)) * 100)) : best), 0);

  return (
    <section id="pricing" className="sec" aria-labelledby="pricing-title">
      <div className="wrap">
        <div data-reveal="" className="head-row">
          <div style={{ maxWidth: 680 }}>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="pricing-title" className="h2">{t("title")}</h2>
          </div>
          <div className="seg" role="group" aria-label={t("period")}>
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)} style={{ padding: "0 16px" }}>
              {t("monthly")}
            </button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)} style={{ padding: "0 16px" }}>
              {t("yearly")}
            </button>
          </div>
        </div>
        <div data-reveal="" className="plans stack-m">
          {plans.map((p, i) => {
            const c = copy[i] ?? copy[copy.length - 1];
            const rec = i === 1;
            const price = yearly ? p.yearly / 12 : p.monthly;
            return (
              <article key={p.name} className={`plan${rec ? " rec" : ""}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>{p.name}</h3>
                  {rec && (
                    <span className="mono" style={{ fontSize: 10, fontWeight: 600, letterSpacing: ".08em", padding: "4px 8px", borderRadius: 5, background: "var(--accent)", color: "#fff", whiteSpace: "nowrap" }}>
                      {t("badge")}
                    </span>
                  )}
                </div>
                <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{c.sub}</div>
                <div style={{ marginTop: 28, display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 44, fontWeight: 600, letterSpacing: "-0.04em" }}>{fmt(price)}</span>
                  <span className="muted" style={{ fontSize: 15 }}>
                    TJS {yearly ? t("perYearly") : t("per")}
                  </span>
                </div>
                <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 11, fontSize: 14, flex: 1 }}>
                  {c.inherit && i > 0 && <span className="muted">{c.inherit.replace("{plan}", plans[i - 1].name)}</span>}
                  {c.features.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
                <Link href="/register" prefetch={false} className="plan-cta">
                  {c.cta}
                </Link>
              </article>
            );
          })}
        </div>
        <div className="muted" style={{ marginTop: 20, fontSize: 13 }}>
          {yearly && saving > 0 ? t("noteYearly", { pct: saving }) : t("noteMonthly")} {t("prelim")}
        </div>
      </div>
    </section>
  );
}

/** 11 FAQ */
export function Faq() {
  const t = useTranslations("lp.faq");
  const items = t.raw("items") as [string, string][];
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="sec alt" aria-labelledby="faq-title">
      <div className="wrap faq-grid stack-m">
        <div data-reveal="">
          <div className="eyebrow">{t("label")}</div>
          <h2 id="faq-title" className="h2" style={{ fontSize: "clamp(34px,4.2vw,52px)" }}>{t("title")}</h2>
        </div>
        <div data-reveal="" style={{ borderTop: "1px solid var(--line2)" }}>
          {items.map(([q, a], i) => (
            <div key={q} style={{ borderBottom: "1px solid var(--line2)" }}>
              <h3 style={{ margin: 0, font: "inherit" }}>
                <button type="button" className="faq-q" aria-expanded={open === i} aria-controls={`faq-a-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  <span>{q}</span>
                  <span className="faq-plus" aria-hidden="true" style={{ transform: open === i ? "rotate(45deg)" : "none" }}>+</span>
                </button>
              </h3>
              <div id={`faq-a-${i}`} className={`faq-a${open === i ? " open" : ""}`}>
                <div>
                  <p>{a}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Final CTA with the small orbit scene. */
export function FinalCta() {
  const t = useTranslations("lp.cta");
  const tn = useTranslations("lp.nav");
  const th = useTranslations("lp.hero");
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(async () => {
    const overlay = host.current?.querySelector<HTMLElement>("[data-overlay]");
    if (!host.current || !canvas.current || !overlay) return null;
    const { createSolar } = await import("./scenes/solar");
    return createSolar(canvas.current, host.current, overlay, true);
  });
  return (
    <section id="cta" ref={host} style={{ position: "relative", background: "var(--bg)", overflow: "hidden", borderTop: "1px solid var(--line)" }} aria-labelledby="cta-title">
      <div className="cta-box">
        <canvas ref={canvas} className="scene" style={{ background: "var(--bg)" }} aria-hidden="true" />
        <OrbitOverlay mini />
      </div>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 24px 140px", textAlign: "center", position: "relative" }}>
        <h2 id="cta-title" style={{ fontSize: "clamp(36px,5vw,64px)", fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1, margin: 0, textWrap: "balance" }}>
          {t("title")}
        </h2>
        <p className="muted" style={{ fontSize: 18, lineHeight: 1.55, margin: "20px auto 0", maxWidth: 480 }}>{t("sub")}</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 36, flexWrap: "wrap" }}>
          <Link href="/register" prefetch={false} className="btn btn-primary" style={{ padding: "0 24px" }}>
            {tn("start")}
          </Link>
          <a href="#inbox" className="btn btn-ghost" style={{ padding: "0 24px", background: "transparent" }}>
            {th("demo")}
          </a>
        </div>
      </div>
    </section>
  );
}
