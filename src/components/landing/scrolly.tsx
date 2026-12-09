"use client";

import { Fragment, useRef } from "react";
import { useTranslations } from "next-intl";
import { useScene } from "./theme";

/** 02 Pipeline — a 320vh pinned section; the deal card moves lane to lane on scroll. */
export function Pipeline() {
  const t = useTranslations("lp.pipeline");
  const stages = t.raw("stages") as string[];
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(async () => {
    if (!section.current || !canvas.current) return null;
    const { createPipeline } = await import("./scenes/pipeline");
    return createPipeline(canvas.current, section.current, {
      stages,
      deal: t("deal"),
      paid: t("paid"),
      deals: t.raw("deals") as [string, string][],
    });
  });

  return (
    <section id="pipeline" ref={section} className="scrolly" style={{ height: "320vh", background: "var(--bg)" }} aria-labelledby="pipeline-title">
      <div className="scrolly-pin">
        <div className="scrolly-head">
          <div>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="pipeline-title" className="h2">{t("title")}</h2>
          </div>
          <p className="lede" style={{ fontSize: 16, maxWidth: 380 }}>{t("text")}</p>
          <div style={{ width: "100%", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {stages.map((s, i) => (
              <Fragment key={s}>
                {i > 0 && <span className="muted" style={{ fontSize: 12 }} aria-hidden="true">→</span>}
                <span data-stage={i} className={`stage-chip${i === 0 ? " on" : ""}`}>{s}</span>
              </Fragment>
            ))}
          </div>
        </div>
        <div className="scene-box">
          <canvas ref={canvas} className="scene" aria-hidden="true" />
          <div className="demo-tag">{t("demo")}</div>
        </div>
      </div>
    </section>
  );
}

const PRIO = ["#8B93A7", "#6A67F0", "#E5675F", "#D42A2A"];

/** 03 Tasks — a 240vh pinned section with the kanban board scene. */
export function Tasks() {
  const t = useTranslations("lp.tasks");
  const priorities = t.raw("priorities") as string[];
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(async () => {
    if (!section.current || !canvas.current) return null;
    const { createTasks } = await import("./scenes/tasks");
    return createTasks(canvas.current, section.current, {
      priorities,
      columns: t.raw("columns") as string[],
      items: t.raw("items") as [string, string, string][],
    });
  });

  return (
    <section id="tasks" ref={section} className="scrolly" style={{ height: "240vh", background: "var(--bg2)" }} aria-labelledby="tasks-title">
      <div className="scrolly-pin">
        <div className="scrolly-head">
          <div>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="tasks-title" className="h2" style={{ textWrap: "initial" }}>{t("title")}</h2>
          </div>
          <div className="muted" style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13 }}>
            {priorities.map((p, i) => (
              <span key={p} className="legend">
                <i style={{ background: PRIO[i] }} />
                {p}
              </span>
            ))}
          </div>
        </div>
        <div className="scene-box">
          <canvas ref={canvas} className="scene" aria-hidden="true" />
          <div className="demo-tag">{t("demo")}</div>
        </div>
      </div>
    </section>
  );
}
