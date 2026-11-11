"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { Check, Languages, Moon, Shuffle, Sparkles, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { AppGirih } from "@/components/layout/app-girih";
import {
  GIRIH_PLACES,
  GIRIH_PRESETS,
  girihSwatch,
  randomGirihHue,
  setGirihPlace,
  setGirihPrefs,
  useGirihPrefs,
} from "@/lib/appearance/girih-prefs";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

const LOCALE_LABELS: Record<AppLocale, string> = {
  ru: "Русский",
  tj: "Тоҷикӣ",
  en: "English",
};

export function PreferencesSettingsContent() {
  return (
    <div className="max-w-lg space-y-6">
      <LanguageCard />
      <ThemeCard />
      <GirihCard />
    </div>
  );
}

function GirihCard() {
  const t = useTranslations("pages.settingsPreferences");
  const { enabled, hue, places } = useGirihPrefs();
  const isPreset = GIRIH_PRESETS.some((p) => p.hue === hue);

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-text-tertiary" />
        <h3 className="text-sm font-semibold text-text-primary">{t("girih")}</h3>
      </div>
      <p className="mt-1 text-xs text-text-tertiary">{t("girihHint")}</p>

      {/* live preview in the chosen colour */}
      <div className="relative isolate mt-4 h-16 overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated">
        {enabled && (
          <AppGirih id="settings-girih-preview" place="preview" size={64} mask="linear-gradient(to right, #000, #000)" />
        )}
      </div>

      <div className="mt-3 flex items-center justify-between rounded-xl bg-surface-elevated px-3.5 py-2.5">
        <label htmlFor="girih-enabled" className="text-sm text-text-primary">
          {t("girihShow")}
        </label>
        <Switch
          id="girih-enabled"
          checked={enabled}
          onCheckedChange={(checked) => setGirihPrefs({ enabled: checked })}
        />
      </div>

      <fieldset disabled={!enabled} className="mt-4 disabled:opacity-50">
        <legend className="mb-2 text-xs font-medium text-text-secondary">{t("girihPlaces")}</legend>
        <div className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle">
          {GIRIH_PLACES.map((place) => (
            <div key={place} className="flex items-center justify-between px-3.5 py-2">
              <label htmlFor={`girih-place-${place}`} className="text-sm text-text-primary">
                {t(`girihPlace.${place}`)}
              </label>
              <Switch
                id={`girih-place-${place}`}
                checked={places[place]}
                disabled={!enabled}
                onCheckedChange={(checked) => setGirihPlace(place, checked)}
              />
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={!enabled} className="mt-4 disabled:opacity-50">
        <legend className="mb-2 text-xs font-medium text-text-secondary">{t("girihColor")}</legend>
        <div className="flex flex-wrap items-center gap-2">
          {GIRIH_PRESETS.map((p) => {
            const selected = p.hue === hue;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setGirihPrefs({ hue: p.hue })}
                aria-pressed={selected}
                title={t(`girihColors.${p.key}`)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition-shadow",
                  selected ? "ring-2 ring-text-primary" : "hover:ring-2 hover:ring-border-subtle"
                )}
                style={{ backgroundColor: girihSwatch(p.hue) }}
              >
                {selected && <Check className="size-4 text-white" />}
                <span className="sr-only">{t(`girihColors.${p.key}`)}</span>
              </button>
            );
          })}
          {!isPreset && (
            <span
              aria-label={t("girihCustom")}
              title={t("girihCustom")}
              className="flex size-8 items-center justify-center rounded-full ring-2 ring-text-primary ring-offset-2 ring-offset-surface"
              style={{ backgroundColor: girihSwatch(hue) }}
            >
              <Check className="size-4 text-white" />
            </span>
          )}
          <button
            type="button"
            onClick={() => setGirihPrefs({ hue: randomGirihHue(hue) })}
            className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-xs text-text-secondary transition-colors hover:text-text-primary"
          >
            <Shuffle className="size-3.5" />
            {t("girihRandom")}
          </button>
        </div>
      </fieldset>
    </div>
  );
}

function LanguageCard() {
  const t = useTranslations("pages.settingsPreferences");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-5">
      <div className="flex items-center gap-2">
        <Languages className="size-4 text-text-tertiary" />
        <h3 className="text-sm font-semibold text-text-primary">{t("language")}</h3>
      </div>

      <div className="mt-4 space-y-1">
        {routing.locales.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => router.replace(pathname, { locale: l })}
            className={cn(
              "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-colors",
              l === locale
                ? "bg-surface-elevated text-text-primary"
                : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5"
            )}
          >
            {LOCALE_LABELS[l]}
            {l === locale && <Check className="size-4 text-accent-secondary" />}
          </button>
        ))}
      </div>
    </div>
  );
}

function ThemeCard() {
  const t = useTranslations("pages.settingsPreferences");
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === "dark" : true;

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-5">
      <div className="flex items-center gap-2">
        {isDark ? (
          <Moon className="size-4 text-text-tertiary" />
        ) : (
          <Sun className="size-4 text-text-tertiary" />
        )}
        <h3 className="text-sm font-semibold text-text-primary">{t("theme")}</h3>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-surface-elevated px-3.5 py-2.5">
        <span className="text-sm text-text-primary">
          {isDark ? t("themeDark") : t("themeLight")}
        </span>
        <Switch
          checked={isDark}
          onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
        />
      </div>
    </div>
  );
}
