import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["ru", "tj", "en"],
  defaultLocale: "ru",
  localePrefix: "always",
  // The middleware's automatic `Link` hreflang header uses the route segment "tj",
  // which is not a language code (Tajik is "tg"). The landing page emits correct
  // hreflang tags itself (generateMetadata alternates), so the header is turned off.
  alternateLinks: false,
});

export type AppLocale = (typeof routing.locales)[number];
