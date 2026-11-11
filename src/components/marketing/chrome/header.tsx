import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { navSections } from "@/lib/marketing/site";
import { CtaLink } from "@/components/marketing/primitives/cta-link";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";

export async function Header() {
  const [t, locale] = await Promise.all([getTranslations("landing"), getLocale()]);
  const links = navSections.map((s) => ({ href: `#${s.id}`, label: t(`nav.${s.key}`) }));

  return (
    <header className="sticky top-0 z-50 border-b border-mk-border bg-[color-mix(in_srgb,var(--mk-bg)_86%,transparent)] backdrop-blur-md">
      <div className="mk-container relative flex h-16 items-center justify-between gap-6">
        <Link href="/" prefetch={false} aria-label={t("a11y.home")} className="rounded-md">
          <Logo />
        </Link>

        <nav aria-label={t("a11y.primaryNav")} className="hidden xl:block">
          <ul className="flex items-center gap-6">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="text-sm text-mk-muted transition-colors hover:text-mk-text"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <LocaleSwitcher
            current={locale}
            label={t("a11y.language")}
            className="hidden md:block"
          />
          <ThemeToggle />
          <CtaLink
            href="/login"
            variant="quiet"
            className="hidden px-2 md:inline-flex"
          >
            {t("header.login")}
          </CtaLink>
          <CtaLink href="/register" className="hidden h-9 px-4 md:inline-flex">
            {t("header.tryFree")}
          </CtaLink>
          <MobileNav
            links={links}
            openLabel={t("a11y.openMenu")}
            closeLabel={t("a11y.closeMenu")}
          >
            <LocaleSwitcher
              current={locale}
              label={t("a11y.language")}
              className="self-start"
            />
            <CtaLink href="/register">{t("header.tryFree")}</CtaLink>
            <CtaLink href="/login" variant="ghost">
              {t("header.login")}
            </CtaLink>
          </MobileNav>
        </div>
      </div>
    </header>
  );
}
