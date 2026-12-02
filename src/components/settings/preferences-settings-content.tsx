"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { Check, Languages, Moon, Palette, Plus, RotateCcw, Shuffle, Sparkles, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { AppGirih } from "@/components/layout/app-girih";
import {
  ACCENT_PRESETS,
  BG_DARK_PRESETS,
  BG_LIGHT_PRESETS,
  CARPET_SHADES,
  DESIGNS,
  carpetFilter,
  resetTajikColors,
  setDesign,
  setTajikColors,
  useDesign,
  useTajikColors,
  type Design,
  type TajikColors,
} from "@/lib/appearance/design-mode";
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
      <DesignCard />
      <LanguageCard />
      <ThemeCard />
      <GirihCard />
    </div>
  );
}

/** Miniature of the app in each design, so the choice is visual. */
function DesignPreview({ design }: { design: Design }) {
  if (design === "tajik") {
    return (
      <div className="flex h-24 overflow-hidden rounded-lg bg-[#f2ebdf]">
        <div
          className="h-full w-12 shrink-0"
          style={{
            background:
              "linear-gradient(rgba(26,6,9,.35), rgba(26,6,9,.35)), url(/design/tajik/carpet-sidebar.webp) left top / 140px auto",
            WebkitMask: "var(--tj-torn-v, none) right top / 10px 120px repeat-y, linear-gradient(#000 0 0) left / calc(100% - 10px) 100% no-repeat",
          }}
        />
        <div className="flex-1 space-y-2 p-3">
          <div className="h-2 rounded-full" style={{ background: "url(/design/tajik/carpet-band.webp) center / auto 24px repeat-x" }} />
          <div className="h-2.5 w-16 rounded-full bg-[#2b1b15]/80" />
          <div className="flex gap-1.5">
            <div className="h-8 flex-1 rounded-md border border-[#e4d8c4] bg-[#fcf9f3]" />
            <div className="h-8 flex-1 rounded-md bg-[#9c1c2b]" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-24 overflow-hidden rounded-lg bg-[#f7f7fb]">
      <div className="m-1.5 w-10 shrink-0 space-y-1.5 rounded-md bg-[#f0f0f7] p-1.5">
        <div className="size-3 rounded bg-[linear-gradient(135deg,#6a45f0,#3f74e6)]" />
        <div className="h-1.5 rounded-full bg-[#55556b]/40" />
        <div className="h-1.5 rounded-full bg-[#55556b]/40" />
      </div>
      <div className="flex-1 space-y-2 p-3">
        <div className="h-2 rounded-full bg-[#e4e4ee]" />
        <div className="h-2.5 w-16 rounded-full bg-[#17171f]/80" />
        <div className="flex gap-1.5">
          <div className="h-8 flex-1 rounded-md border border-[#e4e4ee] bg-white" />
          <div className="h-8 flex-1 rounded-md bg-[#6a45f0]" />
        </div>
      </div>
    </div>
  );
}

function DesignCard() {
  const t = useTranslations("pages.settingsPreferences");
  const current = useDesign();
  const colors = useTajikColors();
  // any colour change turns the Tajik design on, so the result is visible right away
  const pick = (next: Partial<TajikColors>) => {
    setTajikColors(next);
    if (current !== "tajik") setDesign("tajik");
  };
  return (
    <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
      <div className="flex items-center gap-2">
        <Palette className="size-4 text-text-tertiary" />
        <h3 className="text-sm font-semibold text-text-primary">{t("design")}</h3>
      </div>
      <p className="mt-1 text-xs text-text-tertiary">{t("designHint")}</p>
      <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label={t("design")}>
        {DESIGNS.map((d) => {
          const selected = d === current;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setDesign(d)}
              className={cn(
                "rounded-xl border p-2 text-left transition-colors",
                selected ? "border-accent-primary ring-2 ring-accent-primary/30" : "border-border-subtle hover:border-border-glow"
              )}
            >
              <DesignPreview design={d} />
              <span className="mt-2 flex items-center justify-between gap-2 px-1">
                <span className="text-sm font-medium text-text-primary">{t(`designs.${d}.name`)}</span>
                {selected && <Check className="size-4 text-accent-text" />}
              </span>
              <span className="mt-0.5 block px-1 pb-1 text-xs text-text-tertiary">{t(`designs.${d}.hint`)}</span>
            </button>
          );
        })}
      </div>

      {/* Colours of the Tajik design: presets or any colour from the picker. */}
      <div className="mt-5 space-y-5 border-t border-border-subtle pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-text-primary">{t("tajikColors")}</p>
            <p className="mt-0.5 text-xs text-text-tertiary">{t("tajikColorsHint")}</p>
          </div>
          <button
            type="button"
            onClick={resetTajikColors}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"
          >
            <RotateCcw className="size-3.5" />
            {t("tajikReset")}
          </button>
        </div>

        <ColorRow
          label={t("tajikAccent")}
          value={colors.accent}
          presets={ACCENT_PRESETS}
          names={(k) => t(`tajikAccents.${k}`)}
          custom={t("tajikCustom")}
          onPick={(accent) => pick({ accent })}
          carpet
        />
        <ColorRow
          label={t("tajikBgLight")}
          value={colors.bgLight}
          presets={BG_LIGHT_PRESETS}
          names={(k) => t(`tajikBgs.${k}`)}
          custom={t("tajikCustom")}
          onPick={(bgLight) => pick({ bgLight })}
        />
        <ColorRow
          label={t("tajikBgDark")}
          value={colors.bgDark}
          presets={BG_DARK_PRESETS}
          names={(k) => t(`tajikBgs.${k}`)}
          custom={t("tajikCustom")}
          onPick={(bgDark) => pick({ bgDark })}
        />

        <div>
          <p className="mb-2 text-xs font-medium text-text-secondary">{t("tajikShade")}</p>
          <div className="inline-flex rounded-xl bg-surface-elevated p-1">
            {CARPET_SHADES.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={colors.shade === k}
                onClick={() => pick({ shade: k })}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm transition-colors",
                  colors.shade === k ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
                )}
              >
                {t(`tajikShades.${k}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One colour choice: preset swatches plus a "your own colour" swatch that opens the system colour picker. */
function ColorRow({
  label,
  value,
  presets,
  names,
  custom,
  onPick,
  carpet,
}: {
  label: string;
  value: string;
  presets: readonly { key: string; color: string }[];
  names: (key: string) => string;
  custom: string;
  onPick: (hex: string) => void;
  /** show the swatch as a piece of carpet dyed in that colour */
  carpet?: boolean;
}) {
  const isPreset = presets.some((p) => p.color.toLowerCase() === value.toLowerCase());
  const swatch = (color: string, selected: boolean) => (
    <span
      className={cn(
        "relative flex size-10 items-center justify-center overflow-hidden rounded-full ring-offset-2 ring-offset-surface transition-shadow",
        selected ? "ring-2 ring-text-primary" : "ring-1 ring-border-subtle group-hover:ring-2"
      )}
      style={carpet ? undefined : { background: color }}
    >
      {carpet && (
        <>
          <span
            aria-hidden
            className="absolute inset-0 bg-[url(/design/tajik/carpet-sidebar.webp)] bg-[length:150px_auto] bg-center"
            style={{ filter: carpetFilter(color) }}
          />
          <span aria-hidden className="absolute right-0.5 bottom-0.5 size-3.5 rounded-full ring-2 ring-white" style={{ background: color }} />
        </>
      )}
      {selected && <Check className={cn("relative size-4 drop-shadow", carpet || isDark(color) ? "text-white" : "text-black/70")} />}
    </span>
  );

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-text-secondary">{label}</p>
      <div className="flex flex-wrap gap-3">
        {presets.map((p) => {
          const selected = p.color.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={p.key}
              type="button"
              aria-pressed={selected}
              onClick={() => onPick(p.color)}
              className="group flex w-14 flex-col items-center gap-1.5"
            >
              {swatch(p.color, selected)}
              <span className={cn("text-[11px]", selected ? "font-medium text-text-primary" : "text-text-tertiary")}>
                {names(p.key)}
              </span>
            </button>
          );
        })}
        <label className="group flex w-14 cursor-pointer flex-col items-center gap-1.5">
          <span className="relative">
            {isPreset ? (
              <span className="flex size-10 items-center justify-center rounded-full bg-[conic-gradient(#e0574d,#e2b14f,#5fb38a,#4f8cff,#c75aa8,#e0574d)] ring-1 ring-border-subtle group-hover:ring-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-surface">
                  <Plus className="size-3.5 text-text-secondary" />
                </span>
              </span>
            ) : (
              swatch(value, true)
            )}
            <input
              type="color"
              value={value}
              onChange={(e) => onPick(e.target.value)}
              aria-label={`${label}: ${custom}`}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </span>
          <span className={cn("text-[11px]", !isPreset ? "font-medium text-text-primary" : "text-text-tertiary")}>{custom}</span>
        </label>
      </div>
    </div>
  );
}

function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
}

function GirihCard() {
  const t = useTranslations("pages.settingsPreferences");
  const { enabled, hue, places } = useGirihPrefs();
  const isPreset = GIRIH_PRESETS.some((p) => p.hue === hue);

  return (
    <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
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
    <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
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
    <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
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
