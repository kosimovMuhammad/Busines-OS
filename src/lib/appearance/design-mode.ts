"use client";

import { useSyncExternalStore } from "react";

/**
 * The app's look: "classic" (the original violet design) or "tajik" (carpet sidebar with a torn edge, carpet
 * ribbon under the top bar, paper pages). The Tajik design's colours are the user's own: an accent (buttons,
 * links, and the dye of the carpet photo), a light-theme background, a dark-theme background and how deep the
 * shade over the carpet is. Per device, in localStorage; the root layout's inline script applies everything to
 * <html> before the first paint, so there is no flash of the other look.
 */
export const DESIGNS = ["classic", "tajik"] as const;
export type Design = (typeof DESIGNS)[number];

export const CARPET_SHADES = ["light", "medium", "dark"] as const;
export type CarpetShade = (typeof CARPET_SHADES)[number];

export type TajikColors = { accent: string; bgLight: string; bgDark: string; shade: CarpetShade };

export const DEFAULT_TAJIK: TajikColors = { accent: "#9c1c2b", bgLight: "#f2ebdf", bgDark: "#111214", shade: "medium" };

export const ACCENT_PRESETS = [
  { key: "madder", color: "#9c1c2b" },
  { key: "lapis", color: "#24448a" },
  { key: "emerald", color: "#1f6b4f" },
  { key: "saffron", color: "#a86c12" },
  { key: "plum", color: "#6d1f5a" },
] as const;

export const BG_LIGHT_PRESETS = [
  { key: "paper", color: "#f2ebdf" },
  { key: "milk", color: "#f7f5f0" },
  { key: "stone", color: "#ecebe6" },
  { key: "sky", color: "#edf1f5" },
] as const;

export const BG_DARK_PRESETS = [
  { key: "night", color: "#111214" },
  { key: "ink", color: "#0d1220" },
  { key: "graphite", color: "#18191c" },
  { key: "walnut", color: "#17110e" },
] as const;

export const DESIGN_KEY = "bos.design";
const COLORS_KEY = "bos.design.colors";
/** CSS variables derived from the colours, stored ready-made so the boot script only copies them. */
const VARS_KEY = "bos.design.vars";

/** Runs in <head> before React: copy the saved design and its colour variables onto <html>. */
export const DESIGN_BOOT_SCRIPT = `try{var e=document.documentElement;if(localStorage.getItem("${DESIGN_KEY}")==="tajik")e.setAttribute("data-design","tajik");var v=JSON.parse(localStorage.getItem("${VARS_KEY}")||"{}");for(var k in v)if(k.indexOf("--tj-")===0)e.style.setProperty(k,v[k])}catch(x){}`;

const HEX = /^#[0-9a-f]{6}$/i;
const SHADE: Record<CarpetShade, string> = { light: "0.55", medium: "1", dark: "1.55" };

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Dye the red carpet photo towards any colour: rotate its hue, follow the colour's saturation and lightness. */
export function carpetFilter(hex: string): string {
  if (!HEX.test(hex)) return "none";
  const [h, s, l] = hexToHsl(hex);
  const rotate = Math.round(h - 353);
  const saturate = Math.min(1.25, Math.max(0.15, s / 0.7)).toFixed(2);
  const bright = Math.min(1.5, Math.max(0.7, 1 + (l - 0.36) * 0.9)).toFixed(2);
  if (Math.abs(rotate) < 4 && saturate === "1.00" && bright === "1.00") return "none";
  return `hue-rotate(${rotate}deg) saturate(${saturate}) brightness(${bright})`;
}

export function tajikVars(c: TajikColors): Record<string, string> {
  return {
    "--tj-accent": c.accent,
    "--tj-bg-light": c.bgLight,
    "--tj-bg-dark": c.bgDark,
    "--tj-carpet-filter": carpetFilter(c.accent),
    "--tj-shade": SHADE[c.shade],
  };
}

const listeners = new Set<() => void>();
let colorsCache: TajikColors = DEFAULT_TAJIK;
let colorsRaw: string | null | undefined;

function read(): Design {
  try {
    return localStorage.getItem(DESIGN_KEY) === "tajik" ? "tajik" : "classic";
  } catch {
    return document.documentElement.getAttribute("data-design") === "tajik" ? "tajik" : "classic";
  }
}

function readColors(): TajikColors {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(COLORS_KEY);
  } catch {
    return colorsCache;
  }
  if (raw === colorsRaw) return colorsCache;
  colorsRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as Partial<TajikColors>) : {};
    colorsCache = {
      accent: typeof v.accent === "string" && HEX.test(v.accent) ? v.accent : DEFAULT_TAJIK.accent,
      bgLight: typeof v.bgLight === "string" && HEX.test(v.bgLight) ? v.bgLight : DEFAULT_TAJIK.bgLight,
      bgDark: typeof v.bgDark === "string" && HEX.test(v.bgDark) ? v.bgDark : DEFAULT_TAJIK.bgDark,
      shade: CARPET_SHADES.includes(v.shade as CarpetShade) ? (v.shade as CarpetShade) : DEFAULT_TAJIK.shade,
    };
  } catch {
    colorsCache = DEFAULT_TAJIK;
  }
  return colorsCache;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === DESIGN_KEY) apply(read());
    else if (e.key === COLORS_KEY) applyColors(readColors());
    else return;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function apply(design: Design) {
  if (design === "tajik") document.documentElement.setAttribute("data-design", "tajik");
  else document.documentElement.removeAttribute("data-design");
}

function applyColors(colors: TajikColors) {
  for (const [k, v] of Object.entries(tajikVars(colors))) document.documentElement.style.setProperty(k, v);
}

export function useDesign(): Design {
  return useSyncExternalStore(subscribe, read, () => "classic");
}

export function useTajikColors(): TajikColors {
  return useSyncExternalStore(subscribe, readColors, () => DEFAULT_TAJIK);
}

export function setDesign(design: Design) {
  try {
    localStorage.setItem(DESIGN_KEY, design);
  } catch {
    // storage blocked: the switch still applies for this page view
  }
  apply(design);
  listeners.forEach((l) => l());
}

export function setTajikColors(next: Partial<TajikColors>) {
  const value = { ...readColors(), ...next };
  try {
    localStorage.setItem(COLORS_KEY, JSON.stringify(value));
    localStorage.setItem(VARS_KEY, JSON.stringify(tajikVars(value)));
  } catch {
    colorsCache = value;
  }
  applyColors(value);
  listeners.forEach((l) => l());
}

export function resetTajikColors() {
  try {
    localStorage.removeItem(COLORS_KEY);
    localStorage.removeItem(VARS_KEY);
  } catch {
    // nothing stored
  }
  colorsCache = DEFAULT_TAJIK;
  colorsRaw = undefined;
  applyColors(DEFAULT_TAJIK);
  listeners.forEach((l) => l());
}
