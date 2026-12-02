"use client";

import { useSyncExternalStore } from "react";

// Sidebar 240px <-> 56px. Shared by the sidebar and the toggle in the top bar; remembered per browser.
const KEY = "bos.sidebar.collapsed";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let collapsed: boolean | null = null;

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setSidebarCollapsed(value: boolean) {
  collapsed = value;
  try {
    localStorage.setItem(KEY, value ? "1" : "0");
  } catch {
    /* private mode: keep it for this tab only */
  }
  listeners.forEach((l) => l());
}

export function useSidebarCollapsed(): [boolean, (v: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => (collapsed ??= read()),
    () => false,
  );
  return [value, setSidebarCollapsed];
}
