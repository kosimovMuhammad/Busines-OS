import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Layers } from "lucide-react";
import { ThemeToggle } from "@/components/marketing/chrome/theme-toggle";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { GirihGate } from "@/components/marketing/decor/girih-gate";
import { AuthLocaleSwitcher } from "./auth-locale-switcher";

/**
 * Sign-in / sign-up frame: a brand panel (the "Business OS" slogan in large display
 * type and the message → paid thread) on the left, the form on the right, both over
 * one girih background that grows stronger towards the bottom. Below lg the panel
 * becomes a single top bar (logo, RU/TJ/EN, theme).
 *
 * Layout lives in plain CSS (marketing.css, `.mk-auth*`) rather than utilities, so
 * the frame can't fall apart if the utility CSS lags behind (e.g. a dev-server HMR).
 */
export async function AuthShell({ children }: { children: ReactNode }) {
  const [t, tBrand, locale] = await Promise.all([
    getTranslations("landing"),
    getTranslations("brand"),
    getLocale(),
  ]);
  const stations = [t("thread.message"), t("thread.deal"), t("thread.invoice"), t("thread.paid")];

  // The app's own brand lockup (same mark as inside the app), top-left of the frame.
  const lockup = (
    <span className="mk-auth-lockup">
      <span className="mk-auth-lockup-mark">
        <Layers aria-hidden className="size-5" />
      </span>
      <span className="mk-auth-lockup-text">
        <span className="mk-auth-lockup-name">{tBrand("name")}</span>
        <span className="mk-auth-lockup-tag">{tBrand("tagline")}</span>
      </span>
    </span>
  );

  // Small screens: only the mark, so no brand block sits over the form.
  const mark = (
    <span className="mk-auth-lockup-mark mk-auth-lockup-mark-sm">
      <Layers aria-hidden className="size-4" />
    </span>
  );

  const controls = (
    <div className="mk-auth-controls">
      <AuthLocaleSwitcher current={locale} label={t("a11y.language")} />
      <ThemeToggle />
    </div>
  );

  return (
    <div className="mk-auth">
      <div className="mk-auth-bg" aria-hidden>
        <GirihGate place="auth">
          <GirihPattern id="mk-girih-auth" size={104} />
        </GirihGate>
      </div>

      <aside className="mk-auth-panel">
        <div className="mk-auth-bar">
          <Link href="/" prefetch={false} aria-label={t("a11y.home")} className="rounded-md">
            {lockup}
          </Link>
          {controls}
        </div>

        <div className="mk-auth-brand">
          <p className="mk-display mk-slogan mk-auth-slogan">{tBrand("tagline")}</p>
          <p className="mk-auth-lead">{t("hero.title")}</p>

          {/* message → deal → invoice → paid, one slow loop (static with reduced motion) */}
          <div aria-hidden className="mk-auth-thread">
            <span className="mk-auth-thread-line" />
            <span className="mk-auth-thread-line mk-auth-thread-ink" />
            {stations.map((s, i) => (
              <div key={s} className="mk-auth-stop">
                <span className="mk-auth-dot" data-last={i === stations.length - 1 || undefined} />
                <span className="mk-ledger mk-auth-stop-label">{s}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="mk-ledger mk-auth-foot">{t("footer.rights", { year: new Date().getFullYear() })}</p>
      </aside>

      <div className="mk-auth-side">
        <div className="mk-auth-bar mk-auth-bar-mobile">
          <Link href="/" prefetch={false} aria-label={t("a11y.home")} className="rounded-md">
            {mark}
          </Link>
          {controls}
        </div>
        <main className="mk-auth-main">
          <div className="mk-auth-form">{children}</div>
        </main>
      </div>
    </div>
  );
}
