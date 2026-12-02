import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { AuthTopLink } from "./auth-top-link";

/**
 * Nexus OS sign-in / sign-up frame (design A1–A3): a dark brand panel with a fine geometric ornament on
 * the left (the only place the ornament appears), the form on a plain page on the right with the
 * "no account? / have an account?" link and the language menu on top. Below lg the panel is hidden.
 */
export async function AuthShell({ children }: { children: ReactNode }) {
  const [t, tBrand] = await Promise.all([getTranslations("auth.shell"), getTranslations("brand")]);
  const year = new Date().getFullYear();
  const brand = tBrand("name").replace(/\s+/g, "");
  const facts = [
    [t("factLangs"), t("factLangsSub")],
    [t("factChannels"), t("factChannelsSub")],
    [t("factCurrency"), t("factCurrencySub")],
  ];

  return (
    <div className="grid min-h-svh grid-cols-1 bg-background lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)]">
      <aside
        className="relative hidden flex-col justify-between overflow-hidden bg-[#1a1a19] p-10 text-white lg:flex"
        style={{
          backgroundImage:
            "repeating-linear-gradient(60deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 26px), repeating-linear-gradient(-60deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 26px), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 22.5px)",
        }}
      >
        <Link href="/" prefetch={false} className="flex w-fit items-center gap-2.5 rounded-md">
          <span className="flex size-7 items-center justify-center rounded-[6px] bg-white text-[13px] font-bold text-[#1a1a19]">
            {brand.charAt(0)}
          </span>
          <span className="text-[15px] font-semibold">{brand}</span>
        </Link>

        <div>
          <p className="max-w-[420px] text-[30px] leading-[1.18] font-semibold tracking-tight text-balance">{t("headline")}</p>
          <p className="mt-4 max-w-[380px] text-[14px] leading-relaxed text-white/65">{t("lead")}</p>
          <dl className="mt-10 flex gap-8 border-t border-white/10 pt-6">
            {facts.map(([v, sub]) => (
              <div key={v} className="min-w-0">
                <dt className="text-[17px] font-semibold">{v}</dt>
                <dd className="mt-0.5 max-w-[150px] text-[12px] leading-snug text-white/55">{sub}</dd>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      <div className="flex min-h-svh flex-col">
        <div className="flex h-16 items-center justify-between gap-3 px-6 lg:justify-end lg:px-10">
          <Link href="/" prefetch={false} className="flex items-center gap-2 rounded-md lg:hidden">
            <span className="flex size-6 items-center justify-center rounded-[6px] bg-text-primary text-[12px] font-bold text-background">
              {brand.charAt(0)}
            </span>
            <span className="text-[13px] font-semibold text-text-primary">{brand}</span>
          </Link>
          <div className="flex items-center gap-3">
            <AuthTopLink />
            <LanguageSwitcher />
          </div>
        </div>
        <main className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
        <div className="flex h-14 items-center px-6 text-[12px] text-text-tertiary lg:px-10">
          © {year} {brand}
        </div>
      </div>
    </div>
  );
}
