"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { SceneHandle } from "./scenes/common";

/* The landing page's own dark/light theme. It lives on .lp[data-theme] and in
   localStorage ("bos-theme"), apart from the dashboard's next-themes html.dark. */

const KEY = "bos-theme";
const EVENT = "lp-theme";
export type LpTheme = "dark" | "light";

const rootEl = () => document.querySelector<HTMLElement>(".lp");
const read = (): LpTheme => (rootEl()?.dataset.theme === "light" ? "light" : "dark");
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export function useLpTheme(): [LpTheme, () => void] {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as const);
  const toggle = () => {
    const next: LpTheme = read() === "dark" ? "light" : "dark";
    const el = rootEl();
    if (el) el.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return [theme, toggle];
}

/** A script that runs while the HTML is parsed (type text/plain on the client, so React
 *  doesn't warn and it doesn't run twice). */
function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** The .lp wrapper. Dark by default; a stored light theme is applied before the first
 *  paint on a full load, and on mount after a client-side navigation. */
export function LpRoot({ lang, className, children }: { lang: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(KEY);
    } catch {}
    const el = ref.current;
    const want = stored === "light" ? "light" : "dark";
    if (el && el.dataset.theme !== want) {
      el.dataset.theme = want;
      window.dispatchEvent(new Event(EVENT));
    }
  }, []);
  return (
    <div ref={ref} lang={lang} className={className} data-theme="dark" suppressHydrationWarning>
      <InlineScript
        html={`try{if(localStorage.getItem("${KEY}")==="light")document.currentScript.parentElement.dataset.theme="light"}catch(e){}`}
      />
      {children}
    </div>
  );
}

/**
 * Loads a three.js scene lazily (three is only fetched on the client), re-themes it
 * when the landing theme changes and disposes the renderer on unmount.
 */
export function useScene<H extends SceneHandle>(make: () => Promise<H | null>) {
  const handle = useRef<H | null>(null);
  const makeRef = useRef(make);
  useEffect(() => {
    let alive = true;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const timeout = new Promise((r) => setTimeout(r, 2500));
    Promise.race([fonts, timeout])
      .then(() => (alive ? makeRef.current() : null))
      .then((h) => {
        if (!h) return;
        if (!alive) h.dispose();
        else handle.current = h;
      })
      .catch((e) => console.warn("[landing] 3D scene unavailable:", e));
    const onTheme = () => handle.current?.setTheme();
    window.addEventListener(EVENT, onTheme);
    return () => {
      alive = false;
      window.removeEventListener(EVENT, onTheme);
      handle.current?.dispose();
      handle.current = null;
    };
  }, []);
  return handle;
}
