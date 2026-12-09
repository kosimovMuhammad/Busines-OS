"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

const BR_COL = ["#6A67F0", "#3AA59A", "#D3A34A", "#D17C8F"];
const BR_TOT = [248, 171, 118, 96];
const RANK = [
  [100, "110"],
  [63.6, "70"],
  [41.8, "46"],
  [32.7, "36"],
] as const;
const DONUT: [string, number, string][] = [
  ["#3DBB75", 38, "WhatsApp"],
  ["#D16B8E", 21, "Instagram"],
  ["#4AA3D8", 16, "Telegram"],
  ["#8A8FA3", 14, ""],
  ["#D9675A", 6, "Gmail"],
  ["#3AA59A", 5, "SMS"],
];
// Start offset of each donut segment (cumulative share before it).
const DONUT_OFF = DONUT.map((_, i) => -DONUT.slice(0, i).reduce((a, d) => a + d[1], 0));
const KPI = [
  { v: 633, delta: "+12%", up: true, unit: "k" },
  { v: 371, delta: "+4%", up: false, unit: "k" },
  { v: 262, delta: "+21%", up: true, unit: "k" },
  { v: 1840, delta: "+3%", up: true, unit: "" },
];

// 30 days of demo revenue per branch (same seeded curve as the design).
const SERIES = (() => {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return BR_TOT.map((tot, b) => {
    const raw: number[] = [];
    for (let d = 0; d < 30; d++)
      raw.push((0.82 + (0.36 * d) / 29) * (1 + 0.09 * Math.sin(d * 0.85 + b * 1.7)) * (0.93 + 0.14 * rnd()) * (d % 7 === 5 || d % 7 === 6 ? 0.88 : 1));
    const sm = raw.reduce((a, x) => a + x, 0);
    return raw.map((x) => (x / sm) * tot);
  });
})();
const total = (d: number) => SERIES.reduce((a, s) => a + s[d], 0);
const SPARKS = [
  (d: number) => total(d),
  (d: number) => total(d) * 0.586 * (1 + 0.04 * Math.sin(d)),
  (d: number) => total(d) * 0.414 * (1 + 0.06 * Math.sin(d * 1.3)),
  (d: number) => 1800 + 60 * Math.sin(d * 0.7) + d * 1.5,
];

function smooth(P: [number, number][]) {
  let d = "M" + P[0][0].toFixed(1) + "," + P[0][1].toFixed(1);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i],
      p1 = P[i],
      p2 = P[i + 1],
      p3 = P[i + 2] || p2;
    d +=
      " C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + "," + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) +
      " " + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + "," + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) +
      " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
  }
  return d;
}
const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Analytics() {
  const t = useTranslations("lp.analytics");
  const kpiLabels = t.raw("kpis") as string[];
  const branches = t.raw("branches") as string[];
  const periods = t.raw("periods") as string[];
  const [period, setPeriod] = useState(1);
  const [drawn, setDrawn] = useState(false);
  const [vals, setVals] = useState(KPI.map((k) => k.v));
  const [flash, setFlash] = useState(-1);
  const [size, setSize] = useState({ w: 0, h: 190 });
  const [hover, setHover] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [tipW, setTipW] = useState(150);

  useEffect(() => {
    const el = chart.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw-in, count-up and the occasional live tick, once the panel is on screen.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let raf = 0,
      iv = 0;
    const timers: number[] = [];
    const io = new IntersectionObserver(
      (es) => {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        setDrawn(true);
        if (reduced()) return;
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / 1400);
          const e = 1 - Math.pow(1 - k, 4);
          setVals(KPI.map((x) => x.v * e));
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        iv = window.setInterval(() => {
          const i = Math.floor(Math.random() * 4);
          setVals((v) => v.map((x, j) => (j !== i ? x : i === 3 ? x + (Math.random() < 0.5 ? -5 : 10) : x + 1)));
          setFlash(i);
          timers.push(window.setTimeout(() => setFlash(-1), 700));
        }, 4200);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      clearInterval(iv);
      timers.forEach(clearTimeout);
    };
  }, []);

  // Panel tilt while scrolling in (desktop only).
  useEffect(() => {
    const onScroll = () => {
      const ap = panel.current;
      if (!ap) return;
      if (innerWidth < 861 || reduced()) {
        ap.style.transform = "none";
        return;
      }
      const r = ap.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (r.top - innerHeight * 0.12) / (innerHeight * 0.6)));
      ap.style.transform = `rotateX(${(k * 9).toFixed(2)}deg) rotateY(${(-k * 10).toFixed(2)}deg) scale(${(1 - k * 0.03).toFixed(3)})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (hover !== null && tip.current) setTipW(tip.current.offsetWidth);
  }, [hover]);

  const { w, h } = size;
  const X = (d: number) => (d / 29) * w,
    Y = (v: number) => h - (v / 12) * h;
  const lines = w ? SERIES.map((s) => smooth(s.map((v, d) => [X(d), Y(v)]))) : [];
  const hx = hover !== null ? X(hover) : 0;
  const tipLeft = Math.max(0, Math.min(w - tipW, hx + (hx > w / 2 ? -tipW - 12 : 12)));
  const unit = (u: string) => (u ? t("thousands") : "TJS");

  return (
    <section id="analytics" className="sec" style={{ overflow: "hidden" }} aria-labelledby="analytics-title">
      <div className="wrap-wide ana-grid stack-m">
        <div data-reveal="">
          <div className="eyebrow">{t("label")}</div>
          <h2 id="analytics-title" className="h2" style={{ fontSize: "clamp(32px,4.2vw,54px)" }}>{t("title")}</h2>
          <p className="lede" style={{ margin: "20px 0 0", maxWidth: 400 }}>{t("text")}</p>
          <div className="tag" style={{ marginTop: 28 }}>{t("demo")}</div>
        </div>
        <div style={{ position: "relative", perspective: 2000 }}>
          <div aria-hidden="true" style={{ position: "absolute", left: "8%", right: "8%", top: "14%", bottom: "6%", borderRadius: 40, background: "radial-gradient(closest-side,var(--accent),transparent)", opacity: 0.28, filter: "blur(60px)", pointerEvents: "none" }} />
          <div ref={panel} className="ana-panel">
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{t("panelTitle")}</span>
              <span style={{ flex: 1 }} />
              <div className="ana-seg">
                {periods.map((p, i) => (
                  <button key={p} type="button" aria-pressed={period === i} onClick={() => setPeriod(i)}>
                    {p}
                  </button>
                ))}
              </div>
              <span style={{ height: 28, padding: "0 10px", borderRadius: 7, border: "1px solid var(--line2)", display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 500 }}>
                {t("allBranches")} <span className="muted">▾</span>
              </span>
            </div>
            <div style={{ padding: "14px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="kpis">
                {KPI.map((k, i) => {
                  const pts = Array.from({ length: 30 }, (_, d) => SPARKS[i](d));
                  const mn = Math.min(...pts),
                    mx = Math.max(...pts);
                  return (
                    <div key={i} className={`kpi${flash === i ? " flash" : ""}`}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span className="muted ellip" style={{ fontSize: 11 }}>{kpiLabels[i]}</span>
                        <span className="delta" style={{ background: k.up ? "rgba(34,165,91,.14)" : "rgba(229,72,77,.14)", color: k.up ? "#22A55B" : "#E5484D" }}>{k.delta}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 5, whiteSpace: "nowrap" }}>
                        <span className="mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>{fmt(drawn ? vals[i] : k.v)}</span>
                        <span className="mono muted" style={{ fontSize: 11 }}>{unit(k.unit)}</span>
                      </div>
                      <div style={{ height: 26 }}>
                        <svg viewBox="0 0 100 26" preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
                          <path
                            d={smooth(pts.map((x, d) => [(d / 29) * 100, 26 - 2 - ((x - mn) / (mx - mn || 1)) * 22]))}
                            fill="none"
                            stroke={i === 1 ? "#E5484D" : "var(--accent)"}
                            strokeWidth="1.4"
                            pathLength={1}
                            style={{ strokeDasharray: 1, strokeDashoffset: drawn ? 0 : 1, transition: `stroke-dashoffset 1.6s var(--ease) ${0.2 + i * 0.1}s` }}
                          />
                        </svg>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="box" style={{ padding: "12px 14px 10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    {t("byDay")} <span className="muted" style={{ fontWeight: 400 }}>· {t("thousands")}</span>
                  </span>
                  <div className="muted" style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11 }}>
                    {branches.map((b, i) => (
                      <span key={b} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <span style={{ width: 10, height: 2, borderRadius: 1, background: BR_COL[i] }} />
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "22px minmax(0,1fr)", gap: 6, marginTop: 10 }}>
                  <div className="axis" style={{ height: 190, display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "right", paddingBottom: 2 }}>
                    <span>12</span>
                    <span>8</span>
                    <span>4</span>
                    <span>0</span>
                  </div>
                  <div>
                    <div
                      ref={chart}
                      className="ana-chart"
                      onMouseMove={(e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        setHover(Math.max(0, Math.min(29, Math.round(((e.clientX - r.left) / r.width) * 29))));
                      }}
                      onMouseLeave={() => setHover(null)}
                    >
                      <div className="gl" style={{ top: 0 }} />
                      <div className="gl" style={{ top: "33.3%" }} />
                      <div className="gl" style={{ top: "66.6%" }} />
                      <div className="gl" style={{ bottom: 0, background: "var(--line2)" }} />
                      {w > 0 && (
                        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
                          <defs>
                            <linearGradient id="lpAnaG" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0" stopColor="#6A67F0" stopOpacity="0.26" />
                              <stop offset="1" stopColor="#6A67F0" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path d={`${lines[0]} L${w},${h} L0,${h} Z`} fill="url(#lpAnaG)" style={{ opacity: drawn ? 1 : 0, transition: "opacity 1.2s var(--ease) .8s" }} />
                          {lines.map((d, b) => (
                            <path
                              key={b}
                              d={d}
                              fill="none"
                              stroke={BR_COL[b]}
                              strokeWidth={b === 0 ? 2 : 1.5}
                              strokeLinecap="round"
                              pathLength={1}
                              style={{ strokeDasharray: 1, strokeDashoffset: drawn ? 0 : 1, transition: `stroke-dashoffset 1.8s var(--ease) ${b * 0.12}s` }}
                            />
                          ))}
                        </svg>
                      )}
                      {hover !== null && (
                        <>
                          <div style={{ position: "absolute", top: 0, bottom: 0, left: hx, width: 1, background: "var(--line2)", pointerEvents: "none" }} />
                          {SERIES.map((s, b) => (
                            <div key={b} style={{ position: "absolute", left: hx, top: Y(s[hover]), width: 7, height: 7, margin: "-3.5px 0 0 -3.5px", borderRadius: "50%", border: "1.5px solid var(--surface)", background: BR_COL[b], pointerEvents: "none" }} />
                          ))}
                          <div ref={tip} style={{ position: "absolute", top: 6, left: tipLeft, padding: "8px 10px", borderRadius: 8, background: "var(--surface)", border: "1px solid var(--line2)", boxShadow: "var(--shadow)", fontSize: 11, pointerEvents: "none", minWidth: 150, zIndex: 2 }}>
                            <div style={{ fontWeight: 600, marginBottom: 6 }}>{t("day", { d: hover + 1 })}</div>
                            {branches.map((b, i) => (
                              <div key={b} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
                                <span style={{ width: 7, height: 7, borderRadius: 2, background: BR_COL[i] }} />
                                <span className="muted" style={{ flex: 1 }}>{b}</span>
                                <span className="mono">{SERIES[i][hover].toFixed(1)}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="axis" style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                      <span>{t("xStart")}</span>
                      <span>8</span>
                      <span>15</span>
                      <span>22</span>
                      <span>{t("xEnd")}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="stack-m" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.25fr) minmax(0,1fr)", gap: 12 }}>
                <div className="box">
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{t("profitByBranch")}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 11, marginTop: 14 }}>
                    {RANK.map(([pct, v], i) => (
                      <div key={i} style={{ display: "grid", gridTemplateColumns: "72px minmax(0,1fr) 64px", gap: 10, alignItems: "center", fontSize: 12 }}>
                        <span className="muted ellip">{branches[i]}</span>
                        <div className="rank">
                          <div style={{ width: drawn ? `${pct}%` : 0, background: BR_COL[i], transitionDelay: `${0.3 + i * 0.08}s` }} />
                        </div>
                        <span className="mono" style={{ textAlign: "right" }}>{v} {t("thousandsShort")}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="box hide-m">
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{t("byChannel")}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 10 }}>
                    <div style={{ width: 92, height: 92, flex: "none", position: "relative" }}>
                      <svg viewBox="0 0 42 42" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }} aria-hidden="true">
                        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" strokeWidth="5" />
                        {DONUT.map(([c, p], i) => {
                          const o = DONUT_OFF[i];
                          const seg = p - 0.6;
                          return (
                            <circle
                              key={c + p}
                              cx="21"
                              cy="21"
                              r="15.9155"
                              fill="none"
                              stroke={c}
                              strokeWidth="5"
                              strokeDashoffset={o}
                              style={{ strokeDasharray: drawn ? `${seg} ${100 - seg}` : "0 100", transition: "stroke-dasharray 1.4s var(--ease) .4s" }}
                            />
                          );
                        })}
                      </svg>
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
                      {DONUT.map(([c, p, n]) => (
                        <span key={c + p} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                          <span style={{ width: 8, height: 8, borderRadius: 2, background: c }} />
                          <span className="muted" style={{ flex: 1 }}>{n || t("offline")}</span>
                          <span className="mono">{p}%</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
