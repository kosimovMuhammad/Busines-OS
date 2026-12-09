import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarGlyph, InstagramGlyph, LogoMark, TelegramGlyph, WhatsAppGlyph } from "./glyphs";
import { Langs, ThemeButton } from "./nav";

/** 08 Security */
export function Security() {
  const t = useTranslations("lp.security");
  const iso = t.raw("isolation") as [string, string];
  const roles = t.raw("roles") as [string, string];
  const log = t.raw("logLines") as [string, string][];
  return (
    <section className="sec" aria-labelledby="security-title">
      <div className="wrap">
        <div data-reveal="" className="head-row">
          <div style={{ maxWidth: 680 }}>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="security-title" className="h2">{t("title")}</h2>
          </div>
          <p className="lede" style={{ maxWidth: 400 }}>{t("text")}</p>
        </div>
        <div data-reveal="" className="sec-grid stack-m">
          {[iso, roles].map(([h, p], i) => (
            <div key={h}>
              <div className="num">0{i + 1}</div>
              <h3>{h}</h3>
              <p className="muted" style={{ fontSize: 14, margin: "6px 0 0", lineHeight: 1.5 }}>{p}</p>
            </div>
          ))}
          <div>
            <div className="num">03</div>
            <h3>{t("log")}</h3>
            <div className="mono muted" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
              {log.map(([tm, txt]) => (
                <span key={tm}>
                  <span style={{ color: "var(--text)" }}>{tm}</span> {txt}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="num">04</div>
            <h3>{t("sessions")}</h3>
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span>
                  {t("sessionCurrent")} <span className="muted">· {t("current")}</span>
                </span>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22A55B", flex: "none" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span>{t("sessionOther")}</span>
                <span style={{ border: "1px solid var(--line2)", fontSize: 12, padding: "4px 8px", borderRadius: 6 }}>{t("end")}</span>
              </div>
            </div>
          </div>
          <div>
            <div className="num">05</div>
            <h3>{t("keys")}</h3>
            <div className="mono" style={{ marginTop: 14, padding: "10px 12px", borderRadius: 8, background: "var(--surface2)", fontSize: 12, display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span className="ellip">bos_live_••••••••3f9a</span>
              <span className="muted">{t("revoke")}</span>
            </div>
          </div>
          <div style={{ background: "var(--surface2)", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
            <div className="tag">{t("placeholder")}</div>
            <div className="muted" style={{ fontSize: 14, marginTop: 8, lineHeight: 1.5 }}>{t("placeholderText")}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 09 Integrations */
export function Integrations() {
  const t = useTranslations("lp.integrations");
  const tile = (key: string, icon: ReactNode, label: string) => (
    <div key={key}>
      {icon}
      <span>{label}</span>
    </div>
  );
  const square = (bg: string, content: string, font: string) => (
    <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: 9, background: bg, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", font }}>
      {content}
    </span>
  );
  return (
    <section className="sec alt" aria-labelledby="integrations-title">
      <div className="wrap">
        <div data-reveal="" style={{ maxWidth: 720 }}>
          <div className="eyebrow">{t("label")}</div>
          <h2 id="integrations-title" className="h2">{t("title")}</h2>
        </div>
        <div data-reveal="" className="integ">
          {tile("wa", <WhatsAppGlyph size={34} style={{ color: "#25D366" }} />, "WhatsApp")}
          {tile("tg", <span style={{ width: 34, height: 34, borderRadius: "50%", background: "#26A5E4", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><TelegramGlyph size={22} style={{ marginLeft: -2 }} /></span>, "Telegram")}
          {tile("ig", <InstagramGlyph size={34} style={{ color: "#E4405F" }} />, "Instagram")}
          {tile("em", square("#F2A93B", "@", "600 18px var(--mono)"), "Email")}
          {tile("sms", square("#22B8A7", "SMS", "700 10px var(--mono)"), "SMS")}
          {tile("cal", <CalendarGlyph />, t("calendar"))}
        </div>
      </div>
    </section>
  );
}

/** Footer */
export function LandingFooter() {
  const t = useTranslations("lp.footer");
  return (
    <footer style={{ background: "var(--bg)", borderTop: "1px solid var(--line)" }}>
      <div className="wrap" style={{ padding: "64px 24px 40px" }}>
        <div className="footer-grid stack-m">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <LogoMark size={30} />
              <span style={{ fontWeight: 600, fontSize: 18, letterSpacing: "-0.02em" }}>Business OS</span>
            </div>
            <p className="muted" style={{ fontSize: 14, lineHeight: 1.55, margin: "16px 0 0", maxWidth: 300 }}>{t("tagline")}</p>
          </div>
          <nav className="footer-col" aria-label={t("product")}>
            <span>{t("product")}</span>
            <a href="#inbox">{t("inbox")}</a>
            <a href="#pipeline">{t("pipeline")}</a>
            <a href="#tasks">{t("tasks")}</a>
            <a href="#analytics">{t("analytics")}</a>
          </nav>
          <nav className="footer-col" aria-label={t("company")}>
            <span>{t("company")}</span>
            <a href="#branches">{t("branches")}</a>
            <a href="#pricing">{t("pricing")}</a>
            <a href="#faq">{t("faq")}</a>
          </nav>
          <div className="footer-col">
            <span>{t("contacts")}</span>
            <span className="muted">{t("email")}</span>
            <span className="muted">{t("phone")}</span>
            <span className="muted">{t("address")}</span>
          </div>
        </div>
        <div style={{ marginTop: 56, paddingTop: 24, borderTop: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <span className="muted" style={{ fontSize: 13 }}>© 2026 Business OS</span>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Langs />
            <ThemeButton withLabel />
          </div>
        </div>
      </div>
    </footer>
  );
}
