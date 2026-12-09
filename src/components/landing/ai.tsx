"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Mode = "summary" | "draft";

/** 07 AI — the assistant "types" a summary or a reply draft once the panel is on screen. */
export function Ai() {
  const t = useTranslations("lp.ai");
  const msgs = t.raw("msgs") as string[];
  const [mode, setMode] = useState<Mode | null>(null);
  const [out, setOut] = useState("");
  const [run, setRun] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const text = mode === "draft" ? t("draftText") : t("summaryText");

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setMode((m) => m ?? "summary");
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!mode) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => setOut(text), 0);
      return () => clearTimeout(id);
    }
    let i = 0;
    const id = setInterval(() => {
      i = Math.min(text.length, i + 2);
      setOut(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 22);
    return () => clearInterval(id);
  }, [mode, text, run]);

  const shown = mode ?? "summary";
  return (
    <section id="ai" className="sec alt" aria-labelledby="ai-title">
      <div className="wrap">
        <div data-reveal="" style={{ maxWidth: 760 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="eyebrow">{t("label")}</span>
            <span className="mono" style={{ fontSize: 10, fontWeight: 600, letterSpacing: ".08em", padding: "3px 7px", borderRadius: 5, background: "var(--accent)", color: "#fff" }}>PRO</span>
          </div>
          <h2 id="ai-title" className="h2">{t("title")}</h2>
        </div>
        <div ref={panel} data-reveal="" className="ai-grid stack-m">
          <div style={{ padding: 24, borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#25D366" }} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>{t("contact")}</span>
              <span className="muted" style={{ fontSize: 12 }}>{t("meta")}</span>
            </div>
            {msgs.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: i === 1 ? "flex-end" : "flex-start",
                  maxWidth: "85%",
                  padding: "10px 13px",
                  borderRadius: i === 1 ? "13px 13px 4px 13px" : "13px 13px 13px 4px",
                  background: i === 1 ? "var(--accent)" : "var(--surface2)",
                  color: i === 1 ? "#fff" : undefined,
                  fontSize: 14,
                  lineHeight: 1.5,
                }}
              >
                {m}
              </div>
            ))}
          </div>
          <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16, background: "var(--bg2)" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="ai-btn" aria-pressed={shown === "summary"} onClick={() => {
                  setMode("summary");
                  setRun((r) => r + 1);
                }}>
                {t("summary")}
              </button>
              <button type="button" className="ai-btn" aria-pressed={shown === "draft"} onClick={() => {
                  setMode("draft");
                  setRun((r) => r + 1);
                }}>
                {t("draft")}
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 200, padding: 18, borderRadius: 12, border: "1px solid var(--line2)", background: "var(--surface)" }}>
              <div className="mono" style={{ fontSize: 10, fontWeight: 500, letterSpacing: ".1em", color: "var(--accent-text)" }}>
                {shown === "draft" ? t("draftTitle") : t("summaryTitle")}
              </div>
              <div aria-live="polite" style={{ marginTop: 12, fontSize: 15, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                <span>{out}</span>
                <span className="caret" aria-hidden="true" />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span className="muted" style={{ fontSize: 13 }}>{t("note")}</span>
              <span className="tag" style={{ letterSpacing: ".08em" }}>{t("demo")}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
