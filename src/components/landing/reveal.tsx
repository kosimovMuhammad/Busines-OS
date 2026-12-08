"use client";

import { useEffect } from "react";

/** Fades [data-reveal] blocks in as they scroll into view (skipped for reduced motion).
 *  The page stays fully visible without JavaScript: the hidden state needs .reveal-ready. */
export function Reveal() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => {
      const d = el.dataset.delay;
      if (d) el.style.setProperty("--d", `${d}ms`);
      io.observe(el);
    });
    root.classList.add("reveal-ready");
    return () => io.disconnect();
  }, []);
  return null;
}
