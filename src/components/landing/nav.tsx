"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { htmlLang, localeLabels, locales } from "@/lib/marketing/site";
import { LogoMark } from "./glyphs";
import { useLpTheme } from "./theme";

export function Langs() {
  const t = useTranslations("lp.nav");
  const current = useLocale();
  return (
    <div role="group" aria-label={t("language")} className="langs">
      {locales.map((l) => (
        <Link
          key={l}
          href="/"
          locale={l}
          prefetch={false}
          scroll={false}
          hrefLang={htmlLang[l]}
          aria-current={l === current ? "page" : undefined}
          title={localeLabels[l].name}
        >
          {localeLabels[l].short}
        </Link>
      ))}
    </div>
  );
}

export function ThemeButton({ withLabel }: { withLabel?: boolean }) {
  const t = useTranslations("lp.nav");
  const [theme, toggle] = useLpTheme();
  if (withLabel)
    return (
      <button type="button" onClick={toggle} className="theme-btn" style={{ width: "auto", height: 34, padding: "0 12px", gap: 8, fontSize: 13 }}>
        <span className="theme-ico" style={{ width: 12, height: 12 }} />
        {theme === "dark" ? t("themeDark") : t("themeLight")}
      </button>
    );
  return (
    <button type="button" onClick={toggle} className="theme-btn" aria-label={t("theme")} title={t("theme")}>
      <span className="theme-ico" />
    </button>
  );
}

const LINKS = [
  ["#features", "product"],
  ["#inbox", "channels"],
  ["#branches", "branches"],
  ["#pricing", "pricing"],
  ["#faq", "faq"],
] as const;

export function LandingNav() {
  const t = useTranslations("lp.nav");
  const [on, setOn] = useState(false);
  useEffect(() => {
    const onScroll = () => setOn(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`nav${on ? " on" : ""}`}>
      <nav aria-label={t("aria")} className="nav-in">
        <a href="#top" className="logo" aria-label={t("home")}>
          <LogoMark />
          <span>Business OS</span>
        </a>
        <div className="nav-links hide-m hide-t">
          {LINKS.map(([href, key]) => (
            <a key={href} href={href}>
              {t(key)}
            </a>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <div className="hide-m">
          <Langs />
        </div>
        <ThemeButton />
        <Link href="/login" prefetch={false} className="nav-login hide-m hide-t">
          {t("login")}
        </Link>
        <Link href="/register" prefetch={false} className="nav-cta">
          {t("start")}
        </Link>
      </nav>
    </header>
  );
}
