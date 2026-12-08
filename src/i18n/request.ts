import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  // The chat (Communications) strings live in their own file per locale.
  const base = (await import(`../messages/${locale}.json`)).default;
  const chat = (await import(`../messages/chat/${locale}.json`)).default;
  // Public marketing page (`landing.*`), also kept apart from the dashboard strings.
  const landing = (await import(`../messages/landing/${locale}.json`)).default;
  const lp = (await import(`../messages/lp/${locale}.json`)).default;

  return {
    locale,
    messages: { ...base, chat, landing, lp },
  };
});
