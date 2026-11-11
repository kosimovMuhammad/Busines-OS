import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/marketing/chrome/logo";
import { ThemeToggle } from "@/components/marketing/chrome/theme-toggle";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { AuthLocaleSwitcher } from "./auth-locale-switcher";

/**
 * Sign-in / sign-up frame: a brand panel (girih, the "Business OS" slogan in large
 * display type, the message → paid thread) on the left, the form on the right.
 * Below lg the panel collapses into a top bar with the same controls.
 */
export async function AuthShell({ children }: { children: ReactNode }) {
  const [t, tBrand, locale] = await Promise.all([
    getTranslations("landing"),
    getTranslations("brand"),
    getLocale(),
  ]);
  const stations = [
    t("thread.message"),
    t("thread.deal"),
    t("thread.invoice"),
    t("thread.paid"),
  ];

  const controls = (
    <div className="flex items-center gap-2">
      <AuthLocaleSwitcher current={locale} label={t("a11y.language")} />
      <ThemeToggle />
    </div>
  );

  return (
    <div className="mk-auth grid min-h-svh lg:grid-cols-[minmax(0,11fr)_minmax(0,10fr)]">
      {/* Brand panel (lg+) */}
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden border-r border-mk-border bg-mk-s1 p-10 lg:flex xl:p-14">
        <GirihPattern
          id="mk-girih-auth"
          size={112}
          className="-z-10"
          style={{
            maskImage: "radial-gradient(ellipse 85% 75% at 30% 45%, #000 10%, transparent 80%)",
          }}
        />
        <div className="flex items-center justify-between gap-4">
          <Link href="/" prefetch={false} aria-label={t("a11y.home")} className="rounded-md">
            <Logo />
          </Link>
          {controls}
        </div>

        <div className="flex max-w-xl flex-col gap-8">
          <p className="mk-ledger text-xs uppercase tracking-[0.18em] text-mk-muted">{tBrand("name")}</p>
          <p className="mk-display mk-slogan text-5xl font-semibold leading-[1.02] text-mk-text xl:text-[4.25rem]">
            {tBrand("tagline")}
          </p>
          <p className="max-w-md text-base leading-relaxed text-mk-muted">{t("hero.title")}</p>

          {/* message → deal → invoice → paid, one slow loop (static with reduced motion) */}
          <div aria-hidden className="mk-auth-thread relative mt-2 grid grid-cols-4 gap-2 pt-6">
            <span className="absolute left-[6px] right-[calc(25%-6px)] top-[29px] h-px bg-mk-border-strong" />
            <span className="mk-auth-thread-ink absolute left-[6px] right-[calc(25%-6px)] top-[29px] h-px origin-left bg-mk-accent" />
            {stations.map((s, i) => (
              <div key={s} className="mk-auth-stop relative flex flex-col gap-3">
                <span className="mk-auth-dot relative z-10 size-[11px] rounded-full border border-mk-border-strong bg-mk-s1" data-last={i === stations.length - 1 || undefined} />
                <span className="mk-ledger text-[11px] uppercase tracking-[0.12em] text-mk-muted">{s}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="mk-ledger text-xs text-mk-muted">{t("footer.rights", { year: new Date().getFullYear() })}</p>
      </aside>

      {/* Form column */}
      <div className="relative isolate flex min-h-svh flex-col">
        <GirihPattern
          id="mk-girih-auth-form"
          size={112}
          className="-z-10 lg:hidden"
          style={{ maskImage: "linear-gradient(to bottom, #000, transparent 45%)" }}
        />
        <div className="flex items-center justify-between gap-4 px-4 pt-4 sm:px-6 lg:hidden">
          <Link href="/" prefetch={false} aria-label={t("a11y.home")} className="rounded-md">
            <Logo />
          </Link>
          {controls}
        </div>
        <div className="px-4 pt-8 text-center lg:hidden">
          <p className="mk-display text-2xl font-semibold text-mk-text">{tBrand("tagline")}</p>
        </div>
        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
