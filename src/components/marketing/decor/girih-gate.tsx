"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { girihColors, useGirihPrefs, useGirihVisible, type GirihPlace } from "@/lib/appearance/girih-prefs";

/**
 * Wraps a public-page girih (landing, sign-in, sign-up) so it follows the
 * appearance setting from Settings → Preferences on this device: hidden when
 * switched off for the place, recoloured when a colour other than gold is chosen
 * (marketing.css, [data-girih-custom]). Rendered on the server as visible gold.
 *
 * place "auth" resolves from the URL: /register → register, anything else
 * (login, accept-invite) → login.
 */
export function GirihGate({ place, children }: { place: GirihPlace | "auth"; children: ReactNode }) {
  const pathname = usePathname();
  const resolved: GirihPlace =
    place === "auth" ? (pathname.endsWith("/register") ? "register" : "login") : place;
  const visible = useGirihVisible(resolved);
  const { hue } = useGirihPrefs();
  if (!visible) return null;
  if (hue == null) return <>{children}</>;

  const { light, dark } = girihColors(hue);
  return (
    <div
      data-girih-custom
      className="contents"
      style={{ "--girih-light": light, "--girih-dark": dark } as CSSProperties}
    >
      {children}
    </div>
  );
}
