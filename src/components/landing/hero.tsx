import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArrowIcon, PlayIcon, SendIcon, richTags } from "./bits";
import { HeroObject } from "./hero-object";

type Chat = { ch: string; name: string; time: string; text: string };
const BRANCH_REVENUE = ["642 300", "418 900", "223 400"];

export async function Hero() {
  const t = await getTranslations("lp.hero");
  const chats = t.raw("chats") as Chat[];
  const branches = t.raw("branches") as string[];
  const stages = t.raw("stages") as string[];

  return (
    <section aria-labelledby="hero-title" className="hero" id="top">
      <div className="hero-row">
        <div className="hero-copy">
          <div data-reveal="" className="eyebrow">
            <span>{t("eyebrow")}</span>
            <i />
            <span>{t("country")}</span>
          </div>
          <h1 id="hero-title" data-reveal="" data-delay="60" className="h1 accent-em">
            {t.rich("title", richTags)}
          </h1>
          <p data-reveal="" data-delay="120" className="hero-lead">
            {t("lead")}
          </p>
          <div data-reveal="" data-delay="180" className="hero-ctas">
            <Link href="/register" prefetch={false} className="btn btn-primary">
              {t("try")}
              <ArrowIcon />
            </Link>
            <a href="#inbox" className="btn btn-ghost" style={{ paddingInline: 20 }}>
              <PlayIcon />
              {t("demo")}
            </a>
          </div>
          <div data-reveal="" data-delay="240" className="note" style={{ marginTop: 20 }}>
            {t("note")}
          </div>
        </div>

        <div className="comp" role="img" aria-label={t("visualAria")}>
          <div className="comp-inner" aria-hidden="true">
            {/* inbox */}
            <div
              data-reveal=""
              data-delay="200"
              className="shadow-1"
              style={{ position: "absolute", left: 250, top: 56, zIndex: 1, width: 600, height: 420, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, height: 44, padding: "0 16px", borderBottom: "1px solid var(--line)", fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>{t("inbox")}</span>
                <span className="mono muted" style={{ fontSize: 11 }}>24</span>
                <span style={{ flex: 1 }} />
                <span className="chip on">{t("all")}</span>
                <span className="chip">WA</span>
                <span className="chip">TG</span>
                <span className="chip">IG</span>
              </div>
              <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
                <div style={{ width: 224, borderRight: "1px solid var(--line)", fontSize: 12.5, lineHeight: 1.35 }}>
                  {chats.map((c, i) => (
                    <div
                      key={i}
                      style={{
                        padding: "11px 14px",
                        borderBottom: i < chats.length - 1 ? "1px solid var(--line)" : undefined,
                        background: i === 0 ? "var(--paper)" : undefined,
                        display: "grid",
                        gridTemplateColumns: "auto 1fr auto",
                        gap: "2px 8px",
                      }}
                    >
                      <span className="ch-tag">{c.ch}</span>
                      <span style={{ fontWeight: i === 0 ? 600 : 500 }}>{c.name}</span>
                      <span className="mono muted" style={{ fontSize: 10 }}>{c.time}</span>
                      <span className="muted ellipsis" style={i === 0 ? undefined : { gridColumn: "2 / 4" }}>
                        {c.text}
                      </span>
                      {i === 0 && (
                        <span style={{ justifySelf: "end", minWidth: 16, height: 16, borderRadius: 8, background: "var(--signal)", color: "#fff", fontSize: 10, display: "grid", placeItems: "center", fontWeight: 600 }}>1</span>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                  <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="avatar" style={{ width: 30, height: 30, background: "var(--paper)", fontSize: 11 }}>{t("initials")}</span>
                    <div style={{ lineHeight: 1.25 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{chats[0]?.name}</div>
                      <div className="mono muted" style={{ fontSize: 10 }}>WhatsApp · +992 92 714 08 33</div>
                    </div>
                    <span style={{ flex: 1 }} />
                    <span className="muted" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--signal)" }} />
                      {t("online")}
                    </span>
                  </div>
                  <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: 13, lineHeight: 1.45, background: "var(--paper-2)" }}>
                    <div className="mono muted" style={{ alignSelf: "center", fontSize: 10, letterSpacing: ".04em" }}>{t("day")}</div>
                    <div className="bubble-in">
                      {t("msgIn")}
                      <div className="stamp">23:40</div>
                    </div>
                    <div className="dashed-chip">{t("linked")}</div>
                    <div className="bubble-out">
                      {t("msgOut")}
                      <div className="stamp">23:41 ✓✓</div>
                    </div>
                  </div>
                  <div style={{ borderTop: "1px solid var(--line)", padding: "10px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="muted" style={{ flex: 1, height: 32, border: "1px solid var(--line)", borderRadius: 6, padding: "0 10px", display: "flex", alignItems: "center", fontSize: 12 }}>
                      {t("replyPh")}
                    </span>
                    <span style={{ width: 32, height: 32, borderRadius: 6, background: "var(--accent)", display: "grid", placeItems: "center", color: "#fff" }}>
                      <SendIcon size={14} />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* branch object + revenue legend */}
            <HeroObject title={t("objectTitle")} />
            <div
              data-reveal=""
              data-delay="500"
              className="mono muted"
              style={{ position: "absolute", left: 0, top: 300, width: 240, whiteSpace: "nowrap", fontSize: 10.5, letterSpacing: ".04em", display: "flex", flexDirection: "column", gap: 4 }}
            >
              {branches.map((b, i) => (
                <div key={b} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
                  <span style={{ width: 8, height: 8, border: "1.5px solid var(--ink)", borderRadius: 2 }} />
                  <span style={{ flex: 1 }}>{b}</span>
                  <span>{BRANCH_REVENUE[i]}</span>
                </div>
              ))}
              <div style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)", borderTop: "1px solid var(--line)", paddingTop: 4 }}>
                <span style={{ width: 8, height: 8, background: "var(--accent)", borderRadius: 2 }} />
                <span style={{ flex: 1 }}>{t("allNov")}</span>
                <span>1 284 600</span>
              </div>
            </div>

            {/* deal card */}
            <div
              data-reveal=""
              data-delay="320"
              className="shadow-2"
              style={{ position: "absolute", left: 80, top: 400, zIndex: 2, width: 292, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: 16 }}
            >
              <div className="cap10" style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{t("deal")}</span>
                <span>{t("dealBranch")}</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 15, marginTop: 10, letterSpacing: "-0.01em" }}>{t("dealTitle")}</div>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: 6 }}>
                <span style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>
                  450 <span className="muted" style={{ fontSize: 13, fontWeight: 500 }}>TJS</span>
                </span>
                <span className="muted" style={{ fontSize: 12 }}>{t("dealWhen")}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 3, marginTop: 14 }}>
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} style={{ height: 3, borderRadius: 2, background: i < 2 ? "var(--accent)" : "var(--line)" }} />
                ))}
              </div>
              <div className="muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginTop: 6 }}>
                {stages.map((s, i) => (
                  <span key={s} style={i === 1 ? { color: "var(--ink)", fontWeight: 500 } : undefined}>{s}</span>
                ))}
              </div>
              <div className="muted" style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line)", fontSize: 12 }}>
                <span className="avatar" style={{ width: 22, height: 22, fontSize: 9, color: "var(--ink)" }}>{t("ownerIni")}</span>
                {t("owner")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
