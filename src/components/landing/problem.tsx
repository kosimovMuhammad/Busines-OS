import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";

type Card = { tag: string; title?: string; text?: string };

// Position, tilt, drift and accent of the six scattered notes (design order).
const NOTES: { pos: CSSProperties; rot: number; drift: string; color: string; width: number; dashed?: boolean; paper?: boolean; mono?: boolean }[] = [
  { pos: { left: "2%", top: "4%" }, rot: -3, drift: "lpDriftA 7s", color: "#25D366", width: 230 },
  { pos: { right: "4%", top: 0 }, rot: 4, drift: "lpDriftB 8s", color: "#22A55B", width: 220, mono: true },
  { pos: { left: "18%", top: "38%" }, rot: 2, drift: "lpDriftB 9s", color: "", width: 200, paper: true },
  { pos: { right: "2%", top: "46%" }, rot: -2, drift: "lpDriftA 10s", color: "#2AABEE", width: 210 },
  { pos: { left: "4%", bottom: 0 }, rot: -1.5, drift: "lpDriftA 8.5s", color: "#E1306C", width: 250, dashed: true },
  { pos: { right: "8%", bottom: "4%" }, rot: 3, drift: "lpDriftB 7.5s", color: "var(--muted)", width: 190 },
];

export function Problem() {
  const t = useTranslations("lp.problem");
  const cards = t.raw("cards") as Card[];
  const rows = t.raw("rows") as [string, string][];

  return (
    <section className="sec" style={{ borderTop: "1px solid var(--line)" }} aria-labelledby="problem-title">
      <div className="wrap">
        <div data-reveal="" style={{ maxWidth: 720 }}>
          <div className="eyebrow">{t("label")}</div>
          <h2 id="problem-title" className="h2">
            {t("title")}
          </h2>
        </div>
        <div data-split="" data-reveal="" className="split-box stack-m">
          <div style={{ padding: 32, position: "relative", minHeight: 440, background: "var(--bg2)", overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span className="mono muted" style={{ fontSize: 11, fontWeight: 500, letterSpacing: ".1em" }}>{t("nowLabel")}</span>
              <span className="muted" style={{ fontSize: 13 }}>{t("nowNote")}</span>
            </div>
            <div className="problem-board" style={{ position: "relative", height: 360, marginTop: 20 }}>
              {NOTES.map((n, i) => {
                const c = cards[i];
                return (
                  <div key={i} style={{ position: "absolute", ...n.pos, transform: `rotate(${n.rot}deg)` }}>
                    <div
                      className={n.paper ? "note-paper" : "note"}
                      style={{
                        animation: `${n.drift} var(--ease) infinite`,
                        width: n.width,
                        ...(n.dashed ? { borderStyle: "dashed", padding: "12px 14px" } : null),
                        ...(i === 5 ? { padding: "12px 14px" } : null),
                      }}
                    >
                      <div className="mono" style={{ fontSize: 10, fontWeight: 500, letterSpacing: ".08em", color: n.color || undefined, opacity: n.paper ? 0.7 : 1 }}>
                        {c.tag}
                      </div>
                      {c.title && (
                        <div style={{ fontSize: n.mono ? 13 : 15, fontWeight: 500, marginTop: 6, fontFamily: n.mono ? "var(--mono)" : undefined }}>
                          {c.title}
                        </div>
                      )}
                      {c.text && (
                        <div
                          className={c.title ? "muted" : undefined}
                          style={{ fontSize: c.title ? 13 : 14, marginTop: c.title ? 4 : 6, fontStyle: n.paper ? "italic" : undefined }}
                        >
                          {c.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="hide-m" style={{ display: "flex", alignItems: "center", justifyContent: "center", borderLeft: "1px solid var(--line2)", borderRight: "1px solid var(--line2)", background: "var(--surface)" }}>
            <div aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--accent)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>
              →
            </div>
          </div>
          <div style={{ padding: 32, minHeight: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span className="mono" style={{ fontSize: 11, fontWeight: 500, letterSpacing: ".1em", color: "var(--accent-text)" }}>{t("withLabel")}</span>
              <span className="muted" style={{ fontSize: 13 }}>{t("withNote")}</span>
            </div>
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", borderTop: "1px solid var(--line)" }}>
              {rows.map(([title, text], i) => (
                <div key={title} data-row="" className="row-ok" style={{ transitionDelay: `${0.15 * (i + 1)}s` }}>
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 500 }}>{title}</div>
                    <div className="muted" style={{ fontSize: 14, marginTop: 3 }}>{text}</div>
                  </div>
                  <span className="tick" aria-hidden="true">✓</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
