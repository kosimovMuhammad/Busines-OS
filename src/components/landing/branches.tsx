"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useScene } from "./theme";
import type { SceneHandle } from "./scenes/common";

const EMP = [14, 11, 9, 7, 6];
const REV = ["168 420", "121 760", "94 350", "58 940", "38 840"];
const VALS = (cur: string, open: string) => [`482 310 ${cur}`, "3 912", "41 / 47", `64 ${open}`];

export function Branches() {
  const t = useTranslations("lp.branches");
  const names = t.raw("names") as string[];
  const metrics = t.raw("metrics") as string[];
  const [view, setView] = useState<"owner" | "mgr">("owner");
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const scene = useScene<SceneHandle & { setView(v: "owner" | "mgr"): void }>(async () => {
    if (!stage.current || !canvas.current || !overlay.current) return null;
    const { createBranches } = await import("./scenes/branch");
    return createBranches(canvas.current, stage.current, overlay.current, names, {
      currency: t("currency"),
      open: t("open"),
      evPaid: t.raw("evPaid") as string,
      evDeal: t.raw("evDeal") as string,
      evShift: t.raw("evShift") as string,
      evContact: t.raw("evContact") as string,
    });
  });
  const pick = (v: "owner" | "mgr") => {
    setView(v);
    scene.current?.setView(v);
  };
  const vals = VALS(t("currency"), t("open"));

  return (
    <section id="branches" className="sec alt" aria-labelledby="branches-title">
      <div className="wrap">
        <div data-reveal="" className="head-row">
          <div style={{ maxWidth: 680 }}>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="branches-title" className="h2">{t("title")}</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span className="mono muted" style={{ fontSize: 11, fontWeight: 500, letterSpacing: ".08em" }}>{t("viewAs")}</span>
            <div className="seg" role="group" aria-label={t("viewAs")}>
              <button type="button" aria-pressed={view === "owner"} onClick={() => pick("owner")}>{t("owner")}</button>
              <button type="button" aria-pressed={view === "mgr"} onClick={() => pick("mgr")}>{t("manager")}</button>
            </div>
          </div>
        </div>
        <div ref={stage} data-reveal="" className="br-stage">
          <canvas ref={canvas} className="scene" aria-hidden="true" />
          <div ref={overlay} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            {names.map((n, i) => (
              <div key={n} data-tile={i} tabIndex={0} aria-label={t("tileAria", { name: n })} className="br-tile">
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22C55E", boxShadow: "0 0 0 3px rgba(34,197,94,.18)", flex: "none" }} />
                  <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>{n}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                  <div>
                    <div className="tag" style={{ fontSize: 9.5 }}>{t("employees")}</div>
                    <div style={{ fontSize: 18, fontWeight: 600, marginTop: 3 }}>{EMP[i]}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="tag" style={{ fontSize: 9.5 }}>{t("revenue")}</div>
                    <div data-rev="" style={{ fontSize: 18, fontWeight: 600, marginTop: 3, whiteSpace: "nowrap" }}>{REV[i]}</div>
                  </div>
                </div>
              </div>
            ))}
            <div data-console="" className="br-console">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 19, fontWeight: 600, letterSpacing: "-0.015em" }}>{t("consoleTitle")}</span>
                <span style={{ fontSize: 12, color: "#22A55B", fontWeight: 500, whiteSpace: "nowrap" }}>{t("online")}</span>
              </div>
              {metrics.map((m, j) => (
                <div key={m} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 14 }}>
                    <span className="muted">{m}</span>
                    <span data-val={j} style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", transition: "color .4s var(--ease)" }}>{vals[j]}</span>
                  </div>
                  <div data-bar={j} className="br-bar">
                    {names.map((n) => (
                      <div key={n} />
                    ))}
                  </div>
                </div>
              ))}
              <div className="mono" style={{ marginTop: "auto", paddingTop: 14, borderTop: "1px solid var(--line2)", display: "flex", alignItems: "center", gap: 10, fontSize: 12, fontWeight: 500, minWidth: 0 }}>
                <span className="live" />
                <span data-event="" className="ellip">{t("firstEvent")}</span>
              </div>
            </div>
          </div>
          <div className="demo-tag" style={{ right: 18, bottom: 14 }}>{t("demo")}</div>
        </div>
      </div>
    </section>
  );
}
