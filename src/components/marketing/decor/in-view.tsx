"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sets data-inview="true|false" on its wrapper. marketing.css uses it to fade
 * content in once, and (with `loop`) to pause looping animations while off-screen.
 * Server-rendered as visible, so content never depends on JavaScript to appear.
 */
export function InView({
  children,
  className,
  loop = false,
  once = !loop,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  /** keeps tracking visibility so a looping demo pauses off-screen */
  loop?: boolean;
  once?: boolean;
  as?: "div" | "li" | "article";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<"ssr" | boolean>("ssr");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setState(entry.isIntersecting);
        if (entry.isIntersecting && once) io.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once]);

  return (
    <Tag
      ref={ref as never}
      data-inview={state === "ssr" ? undefined : String(state)}
      data-loop={loop || undefined}
      className={cn(className)}
    >
      {children}
    </Tag>
  );
}
