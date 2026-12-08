"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Kicker, fmt, richTags } from "./bits";

// Demo figures (November) for "all branches" and each branch, in the order of lp.branches.names.
const BR = [
  { rev: 1284600, deals: 142, staff: 37, clients: 318, weeks: [288.0, 301.0, 327.0, 368.6], from: ["08:00", "08:30", "09:00"] },
  { rev: 642300, deals: 71, staff: 18, clients: 156, weeks: [148.2, 152.6, 163.1, 178.4], from: ["08:00", "09:00", "10:00"] },
  { rev: 418900, deals: 46, staff: 12, clients: 104, weeks: [96.4, 99.8, 105.3, 117.4], from: ["08:30", "09:00", "09:30"] },
  { rev: 223400, deals: 25, staff: 7, clients: 58, weeks: [43.4, 48.6, 58.6, 72.8], from: ["09:00", "09:00", "08:00"] },
];
type Shown = { rev: number; deals: number; staff: number; clients: number };
const ZERO: Shown = { rev: 0, deals: 0, staff: 0, clients: 0 };

export function Branches() {
  const t = useTranslations("lp.branches");
  const names = t.raw("names") as string[];
  const people = t.raw("people") as [string, string][][];
  const [branch, setBranch] = useState(0);
  const [shown, setShown] = useState<Shown>(ZERO);
  const shownRef = useRef(shown);
  const raf = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // Count the KPI numbers up (or across to the next branch) with an ease-out curve.
  const tweenTo = useCallback((i: number) => {
    cancelAnimationFrame(raf.current);
    const from = { ...shownRef.current };
    const to = BR[i];
    const apply = (k: number) => {
      const next = {
        rev: from.rev + (to.rev - from.rev) * k,
        deals: from.deals + (to.deals - from.deals) * k,
        staff: from.staff + (to.staff - from.staff) * k,
        clients: from.clients + (to.clients - from.clients) * k,
      };
      shownRef.current = next;
      setShown(next);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(1);
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 700);
      apply(1 - Math.pow(1 - p, 3));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        io.disconnect();
        tweenTo(0);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [tweenTo]);

  const select = (i: number) => {
    setBranch(i);
    started.current = true;
    tweenTo(i);
  };

  const br = BR[branch];
  const max = Math.max(...br.weeks);
  const kpis: [string, number][] = [
    [t("revenue"), shown.rev],
    [t("deals"), shown.deals],
    [t("staff"), shown.staff],
    [t("clients"), shown.clients],
  ];

  return (
    <section id="branches" aria-labelledby="branches-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="split">
        <h2 id="branches-title" data-reveal="" className="h2" style={{ maxWidth: "14ch" }}>
          {t.rich("title", richTags)}
        </h2>
        <p data-reveal="" className="lead" style={{ maxWidth: "40ch" }}>
          {t("lead")}
        </p>
      </div>

      <div ref={box} className="card" style={{ marginTop: 56, overflow: "hidden" }}>
        <div role="tablist" aria-label={t("tabsAria")} className="tabs">
          {names.map((n, i) => (
            <button key={n} type="button" role="tab" id={`br-tab-${i}`} aria-controls="br-panel" aria-selected={branch === i} onClick={() => select(i)} className="tab">
              {n}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <span className="cap" style={{ flex: "0 0 auto", alignSelf: "center", padding: "0 12px" }}>
            {t("demo")}
          </span>
        </div>
        <div role="tabpanel" id="br-panel" aria-labelledby={`br-tab-${branch}`} className="br-grid">
          <div className="kpis">
            {kpis.map(([label, v]) => (
              <div key={label} className="kpi">
                <div className="cap">{label}</div>
                <div className="kpi-v">{fmt(v)}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: 28, display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
            <div>
              <div className="cap">{t("weeks")}</div>
              <div className="bars">
                {br.weeks.map((v, i) => (
                  <div key={i} className="bar">
                    <span className="mono muted" style={{ fontSize: 10 }}>{v.toFixed(1).replace(".", ",")}</span>
                    <i style={{ height: `${Math.round((v / max) * 78)}%`, background: i === 3 ? "var(--accent)" : "var(--line)" }} />
                  </div>
                ))}
              </div>
              <div className="bar-x">
                <span>1–7</span>
                <span>8–14</span>
                <span>15–21</span>
                <span>22–30</span>
              </div>
            </div>
            <div>
              <div className="cap" style={{ marginBottom: 6 }}>{t("onShift")}</div>
              {people[branch].map(([name, role], i) => (
                <div key={name} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: "1px solid var(--line)", fontSize: 14 }}>
                  <span className="avatar" style={{ width: 28, height: 28, fontSize: 10 }}>
                    {name.split(" ").map((x) => x[0]).join("")}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 500 }}>{name}</span> <span className="muted">· {role}</span>
                  </span>
                  <span className="mono muted" style={{ fontSize: 11 }}>{t("since", { time: br.from[i] })}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
