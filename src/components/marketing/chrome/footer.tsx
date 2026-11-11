import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { navSections } from "@/lib/marketing/site";
import { Logo } from "./logo";
import { LocaleSwitcher } from "./locale-switcher";

export async function Footer() {
  const [t, locale] = await Promise.all([getTranslations("landing"), getLocale()]);
  const linkClass = "text-sm text-mk-muted transition-colors hover:text-mk-text";

  return (
    <footer className="border-t border-mk-border">
      <div className="mk-container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div className="flex max-w-xs flex-col gap-4">
          <Logo />
          <p className="text-sm leading-relaxed text-mk-muted">{t("footer.tagline")}</p>
        </div>

        <nav aria-label={t("a11y.footerNav")} className="contents">
          <div>
            <h2 className="mk-ledger mb-4 text-xs uppercase tracking-[0.14em] text-mk-muted">
              {t("footer.product")}
            </h2>
            <ul className="flex flex-col gap-2.5">
              {navSections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className={linkClass}>
                    {t(`nav.${s.key}`)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mk-ledger mb-4 text-xs uppercase tracking-[0.14em] text-mk-muted">
              {t("footer.account")}
            </h2>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link href="/login" prefetch={false} className={linkClass}>
                  {t("header.login")}
                </Link>
              </li>
              <li>
                <Link href="/register" prefetch={false} className={linkClass}>
                  {t("footer.register")}
                </Link>
              </li>
            </ul>
          </div>
        </nav>

        <div>
          <h2 className="mk-ledger mb-4 text-xs uppercase tracking-[0.14em] text-mk-muted">
            {t("footer.language")}
          </h2>
          <LocaleSwitcher current={locale} label={t("a11y.language")} />
        </div>
      </div>
      <div className="mk-container border-t border-mk-border py-6">
        <p className="mk-ledger text-xs text-mk-muted">
          {t("footer.rights", { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}
