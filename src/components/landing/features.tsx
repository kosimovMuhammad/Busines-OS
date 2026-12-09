import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/** 06 Features — the bento grid. Cards 1, 6, 7, 11, 13 and 14 span two columns. */
export function Features() {
  const t = useTranslations("lp.features");
  const tp = useTranslations("lp.pipeline");
  const items = t.raw("items") as [string, string][];
  const stages = tp.raw("stages") as string[];
  const roles = t.raw("roles") as string[];
  const days = t.raw("days") as string[];

  const extra: Record<number, ReactNode> = {
    0: (
      <div style={{ display: "flex", gap: 6, marginTop: 20, flexWrap: "wrap" }}>
        {stages.map((s, i) => (
          <span key={s} className={`chip${i === stages.length - 1 ? " on" : ""}`}>{s}</span>
        ))}
      </div>
    ),
    5: (
      <div style={{ display: "flex", gap: 6, marginTop: 20, flexWrap: "wrap" }}>
        {roles.map((r, i) => (
          <span key={r} className={`chip${i === 0 ? " on" : ""}`}>{r}</span>
        ))}
      </div>
    ),
    6: (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 6, marginTop: 20 }} aria-hidden="true">
        {days.map((d, i) => (
          <div key={d} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="mono muted" style={{ fontSize: 10, fontWeight: 500 }}>{d}</span>
            <span style={{ height: 26, borderRadius: 6, background: i === 1 || i === 4 ? "var(--accent-soft)" : "var(--surface2)" }} />
            {i === 2 ? (
              <span style={{ height: 26, borderRadius: 6, background: "var(--accent)", color: "#fff", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}>15:00</span>
            ) : (
              <span style={{ height: 26, borderRadius: 6, background: i === 0 ? "var(--accent-soft)" : "var(--surface2)" }} />
            )}
          </div>
        ))}
      </div>
    ),
    10: (
      <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className="mono muted" style={{ fontSize: 10, fontWeight: 500, width: 44 }}>{t("if")}</span>
          <span className="chip" style={{ fontSize: 13 }}>{t("ifText")}</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className="mono muted" style={{ fontSize: 10, fontWeight: 500, width: 44 }}>{t("then")}</span>
          <span className="chip on" style={{ fontSize: 13 }}>{t("thenText")}</span>
        </div>
      </div>
    ),
    12: (
      <div style={{ marginTop: 20, height: 42, borderRadius: 10, border: "1px solid var(--line2)", display: "flex", alignItems: "center", gap: 10, padding: "0 12px", fontSize: 14 }} aria-hidden="true">
        <span style={{ width: 12, height: 12, borderRadius: "50%", border: "1.5px solid var(--muted)" }} />
        <span>{t("search")}</span>
        <span style={{ width: 1, height: 16, background: "var(--accent)", animation: "lpCaret 1s steps(1) infinite" }} />
        <span style={{ flex: 1 }} />
        <span className="mono muted" style={{ fontSize: 11, fontWeight: 500, padding: "3px 6px", border: "1px solid var(--line2)", borderRadius: 5 }}>Ctrl K</span>
      </div>
    ),
    13: (
      <div style={{ marginTop: 20, padding: "12px 14px", borderRadius: 10, background: "var(--surface2)", display: "flex", gap: 12, alignItems: "center", fontSize: 13 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#E5484D", flex: "none" }} />
        <span style={{ flex: 1 }}>{t("notification")}</span>
        <span className="muted" style={{ fontSize: 12 }}>{t("notificationTime")}</span>
      </div>
    ),
  };
  const wide = new Set([0, 5, 6, 10, 12, 13]);

  return (
    <section id="features" className="sec" aria-labelledby="features-title">
      <div className="wrap">
        <div data-reveal="" style={{ maxWidth: 720 }}>
          <div className="eyebrow">{t("label")}</div>
          <h2 id="features-title" className="h2">{t("title")}</h2>
        </div>
        <div data-reveal="" className="bento stack-m">
          {items.map(([title, text], i) => (
            <div key={title} className={`fcard${wide.has(i) ? " w2" : ""}`}>
              <div className="num">{String(i + 1).padStart(2, "0")}</div>
              <h3>{title}</h3>
              <p>{text}</p>
              {extra[i]}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
