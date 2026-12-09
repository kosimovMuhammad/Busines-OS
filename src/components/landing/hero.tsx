"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Emblem, ORBIT_CHANNELS } from "./glyphs";
import { useScene } from "./theme";

/** The orbiting channel badges laid over a solar scene (hero and final CTA). */
export function OrbitOverlay({ mini, tags, coreTag }: { mini?: boolean; tags?: string[]; coreTag?: string }) {
  const g = mini ? 24 : 28;
  return (
    <div data-overlay="" aria-hidden="true" className={`orbit-overlay${mini ? " mini" : ""}`}>
      <div data-core="" className="orbit-core">
        <Emblem size={mini ? 46 : 50} className={mini ? "mini-em" : "core-em"} />
        {!mini && (
          <>
            <span style={{ fontWeight: 600, fontSize: 15, letterSpacing: "-0.01em", whiteSpace: "nowrap", textShadow: "0 1px 12px rgba(0,0,0,.25)" }}>
              Business OS
            </span>
            <span className="core-tag mono" style={{ fontSize: 9.5, fontWeight: 500, letterSpacing: ".1em", opacity: 0.8, whiteSpace: "nowrap" }}>
              {coreTag}
            </span>
          </>
        )}
      </div>
      {ORBIT_CHANNELS.map((c, i) => (
        <div key={c.name} data-badge={i} className="orbit-badge">
          <div className="orbit-dot" style={{ background: c.bg }}>
            {c.glyph(g)}
          </div>
          <div data-label="" className="orbit-label">
            {c.name}
            {tags?.[i] && <span className="tag">{tags[i]}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Hero() {
  const t = useTranslations("lp.hero");
  const tn = useTranslations("lp.nav");
  const host = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(async () => {
    const overlay = host.current?.querySelector<HTMLElement>("[data-overlay]");
    if (!host.current || !canvas.current || !overlay) return null;
    const { createSolar } = await import("./scenes/solar");
    return createSolar(canvas.current, host.current, overlay, false);
  });

  return (
    <section id="hero" ref={host} className="hero">
      <div id="top" />
      <div className="hero-canvas">
        <canvas ref={canvas} className="scene" aria-hidden="true" />
        <div className="hero-scrim" />
        <OrbitOverlay tags={t.raw("badges") as string[]} coreTag={t("coreTag")} />
      </div>
      <div className="hero-text">
        <div>
          <div className="hero-eyebrow">
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }} />
            {t("eyebrow")}
          </div>
          <h1>{t("h1")}</h1>
          <p className="hero-sub">{t("sub")}</p>
          <div style={{ display: "flex", gap: 12, marginTop: 36, flexWrap: "wrap" }}>
            <Link href="/register" prefetch={false} className="btn btn-primary">
              {tn("start")}
            </Link>
            <a href="#inbox" className="btn btn-ghost">
              <span className="play" />
              {t("demo")}
            </a>
          </div>
          <div className="mono muted" style={{ marginTop: 28, fontSize: 12, fontWeight: 500, letterSpacing: ".06em" }}>
            Русский · <span lang="tg">Тоҷикӣ</span> · English
          </div>
        </div>
      </div>
    </section>
  );
}
