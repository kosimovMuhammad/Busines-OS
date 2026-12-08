"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { htmlLang, localeLabels, locales } from "@/lib/marketing/site";
import { CloseIcon, LogoMark, MenuIcon } from "./bits";

const SECTIONS = [
  { href: "#branches", key: "features", n: "02" },
  { href: "#inbox", key: "channels", n: "03" },
  { href: "#ai", key: "ai", n: "05" },
  { href: "#pricing", key: "pricing", n: "11" },
  { href: "#faq", key: "faq", n: "12" },
] as const;

export function Langs({ className, label }: { className?: string; label: string }) {
  const current = useLocale();
  return (
    <div role="group" aria-label={label} className={className}>
      {locales.map((l) => (
        <Link
          key={l}
          href="/"
          locale={l}
          prefetch={false}
          hrefLang={htmlLang[l]}
          aria-current={l === current ? "page" : undefined}
          title={localeLabels[l].name}
          className="lang"
        >
          {localeLabels[l].short}
        </Link>
      ))}
    </div>
  );
}

export function LandingNav() {
  const t = useTranslations("lp.nav");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header className={`nav${scrolled ? " scrolled" : ""}`}>
        <nav aria-label={t("aria")}>
          <a href="#top" aria-label={t("home")} className="logo">
            <LogoMark />
            <span>Business OS</span>
          </a>
          <div className="nav-links">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href} className="ulink">
                {t(s.key)}
              </a>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="nav-right">
            <Langs className="langs" label={t("language")} />
            <Link href="/login" prefetch={false} className="ulink" style={{ fontSize: 15 }}>
              {t("login")}
            </Link>
            <Link href="/register" prefetch={false} className="btn btn-primary" style={{ height: 40, padding: "0 16px", fontSize: 15 }}>
              {t("tryFree")}
            </Link>
          </div>
          <button type="button" className="menu-btn" onClick={() => setOpen(true)} aria-label={t("openMenu")} aria-expanded={open}>
            <MenuIcon size={20} />
          </button>
        </nav>
      </header>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={t("menu")} className="sheet">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 44 }}>
            <span style={{ fontWeight: 600, fontSize: 18, letterSpacing: "-0.02em" }}>Business OS</span>
            <button type="button" className="menu-btn" style={{ display: "grid" }} onClick={() => setOpen(false)} aria-label={t("closeMenu")} autoFocus>
              <CloseIcon size={20} />
            </button>
          </div>
          <div className="sheet-links">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href} onClick={() => setOpen(false)}>
                <span>{t(s.key)}</span>
                <span className="mono muted" style={{ fontSize: 12 }}>
                  {s.n}
                </span>
              </a>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <Langs className="sheet-langs" label={t("language")} />
          <Link href="/login" prefetch={false} className="btn btn-ghost" style={{ height: 52, marginBottom: 8 }}>
            {t("login")}
          </Link>
          <Link href="/register" prefetch={false} className="btn btn-primary" style={{ height: 52 }}>
            {t("tryFree")}
          </Link>
        </div>
      )}
    </>
  );
}
