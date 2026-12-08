import { JetBrains_Mono, Literata, Onest } from "next/font/google";

// Display face for the public pages (landing, sign-in, sign-up). Unbounded /
// JetBrains Mono / Manrope lack the Tajik letters (ғ ӣ қ ӯ ҳ ҷ); Onest has them
// in its cyrillic-ext subset. Exposed as --font-mk-display.
export const onest = Onest({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-mk-display",
  display: "swap",
});

// Landing accents: an italic serif for the highlighted words and a mono face for labels.
export const literata = Literata({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  style: ["italic"],
  weight: ["400", "500"],
  variable: "--font-lp-serif",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-lp-mono",
  display: "swap",
});
