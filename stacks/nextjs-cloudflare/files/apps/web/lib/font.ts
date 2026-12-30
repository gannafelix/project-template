import { Be_Vietnam_Pro } from "next/font/google";

/**
 * Font self-hosted at build time (next/font), not downloaded from Google on every page open. At most 3 weights; load
 * only the weights in use (docs/stack/performance-standards.md). The cache folder .vinext/fonts must be committed.
 */
export const fontSans = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "800"],
  display: "swap",
  variable: "--font-sans",
});
