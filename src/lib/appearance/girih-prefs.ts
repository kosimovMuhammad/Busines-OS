"use client";

import { useSyncExternalStore } from "react";

/**
 * Per-device appearance preference for the girih pattern: a master on/off, where
 * it shows (sidebar, top bar, sign-in, sign-up, the public site) and its colour.
 * Stored in localStorage; every component using the hook updates together (same
 * tab and other tabs).
 */
export const GIRIH_PLACES = ["sidebar", "topbar", "login", "register", "landing"] as const;
export type GirihPlace = (typeof GIRIH_PLACES)[number];

export type GirihPrefs = {
  enabled: boolean;
  /** null = the default saffron gold; otherwise a hue 0–359 */
  hue: number | null;
  places: Record<GirihPlace, boolean>;
};

export const GIRIH_PRESETS = [
  { key: "gold", hue: null },
  { key: "violet", hue: 258 },
  { key: "blue", hue: 214 },
  { key: "teal", hue: 174 },
  { key: "emerald", hue: 148 },
  { key: "rose", hue: 345 },
] as const;

const KEY = "bos.girih";
const ALL_ON = Object.fromEntries(GIRIH_PLACES.map((p) => [p, true])) as Record<GirihPlace, boolean>;
const DEFAULT: GirihPrefs = { enabled: true, hue: null, places: ALL_ON };
const listeners = new Set<() => void>();
let cache: GirihPrefs | null = null;
let cacheRaw: string | null | undefined;

function read(): GirihPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return DEFAULT;
  }
  if (raw === cacheRaw && cache) return cache;
  cacheRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<GirihPrefs>) : {};
    cache = {
      enabled: typeof v.enabled === "boolean" ? v.enabled : DEFAULT.enabled,
      hue: typeof v.hue === "number" && v.hue >= 0 && v.hue < 360 ? Math.round(v.hue) : null,
      places: Object.fromEntries(
        GIRIH_PLACES.map((pl) => [pl, typeof v.places?.[pl] === "boolean" ? v.places[pl] : true]),
      ) as Record<GirihPlace, boolean>,
    };
  } catch {
    cache = DEFAULT;
  }
  return cache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useGirihPrefs(): GirihPrefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

/** Whether the pattern should show in this place (master switch and per-place). */
export function useGirihVisible(place: GirihPlace | "preview"): boolean {
  const { enabled, places } = useGirihPrefs();
  return enabled && (place === "preview" || places[place]);
}

export function setGirihPlace(place: GirihPlace, on: boolean) {
  setGirihPrefs({ places: { ...read().places, [place]: on } });
}

export function setGirihPrefs(next: Partial<GirihPrefs>) {
  const value = { ...read(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // storage blocked: keep the in-memory value for this page view
    cache = value;
  }
  listeners.forEach((l) => l());
}

export function randomGirihHue(current: number | null): number {
  // a hue at least 40° away from the current one, so "random" visibly changes
  for (;;) {
    const h = Math.floor(Math.random() * 360);
    if (current == null || Math.min(Math.abs(h - current), 360 - Math.abs(h - current)) >= 40) return h;
  }
}

/** Line colours for light and dark themes (alpha included). */
export function girihColors(hue: number | null): { light: string; dark: string } {
  if (hue == null) {
    return { light: "rgb(138 90 20 / 0.3)", dark: "rgb(232 185 106 / 0.25)" };
  }
  return { light: `hsl(${hue} 55% 34% / 0.3)`, dark: `hsl(${hue} 75% 72% / 0.25)` };
}

/** A solid swatch colour for the settings picker. */
export function girihSwatch(hue: number | null): string {
  return hue == null ? "#c9963f" : `hsl(${hue} 65% 52%)`;
}
