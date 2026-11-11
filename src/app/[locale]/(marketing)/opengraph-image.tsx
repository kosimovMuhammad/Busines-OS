import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";

export const alt = "Business OS";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// One prerendered image per locale.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Onest has the Tajik letters (ғ ӣ қ ӯ ҳ ҷ); next/og needs TTF, so it is fetched
 * from Google Fonts at build time (an old user agent gets TTF instead of woff2).
 * If that fails, the image still renders with the built-in font.
 */
async function loadOnest(weight: number): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Onest:wght@${weight}`, {
        headers: { "User-Agent": "Mozilla/4.0" },
        cache: "force-cache",
        signal: AbortSignal.timeout(5000),
      })
    ).text();
    const url = css.match(/src:\s*url\((https:[^)]+)\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url, { cache: "force-cache", signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  const [semibold, regular] = await Promise.all([loadOnest(600), loadOnest(400)]);
  const fonts = [
    ...(semibold ? [{ name: "Onest", data: semibold, weight: 600 as const, style: "normal" as const }] : []),
    ...(regular ? [{ name: "Onest", data: regular, weight: 400 as const, style: "normal" as const }] : []),
  ];

  const stations = [t("thread.message"), t("thread.deal"), t("thread.invoice"), t("thread.paid")];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#0B0B10",
          color: "#EDEDF3",
          fontFamily: fonts.length ? "Onest" : undefined,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 600 }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="rgba(255,255,255,0.25)" />
            <path d="M2.5 15.5H9l3-7 3 7h2.5" stroke="#A196FF" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="19" cy="15.5" r="1.75" fill="#22D3B6" />
          </svg>
          Business OS
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>
            {t("hero.title")}
          </div>
          <div style={{ fontSize: 28, color: "#8B8B9E", maxWidth: 900 }}>{t("hero.eyebrow")}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", fontSize: 22, color: "#8B8B9E" }}>
          {stations.map((s, i) => {
            const last = i === stations.length - 1;
            return (
              <div key={s} style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 14,
                    background: last ? "#22D3B6" : "#6D5BFF",
                    marginRight: 12,
                  }}
                />
                <span style={{ color: last ? "#22D3B6" : "#EDEDF3" }}>{s}</span>
                {!last && <div style={{ width: 90, height: 1, background: "rgba(255,255,255,0.2)", margin: "0 22px" }} />}
              </div>
            );
          })}
          <div style={{ marginLeft: "auto", color: "#22D3B6", fontSize: 30 }}>12 400 TJS</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
