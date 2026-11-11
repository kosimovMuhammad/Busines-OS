import { Onest } from "next/font/google";

// Display face for the public pages (landing, sign-in, sign-up). Unbounded /
// JetBrains Mono / Manrope lack the Tajik letters (ғ ӣ қ ӯ ҳ ҷ); Onest has them
// in its cyrillic-ext subset. Exposed as --font-mk-display.
export const onest = Onest({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-mk-display",
  display: "swap",
});
