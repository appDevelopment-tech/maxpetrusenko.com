import localFont from "next/font/local";

// Self-hosted (variable woff2, latin subset, from Google Fonts, OFL). next/font/google fetched
// the CSS at build time, which flaked in CI/deploy; local files remove that network dependency.
export const cormorant = localFont({
  src: "./fonts-files/CormorantGaramond-latin-variable.woff2",
  weight: "300 700",
  style: "normal",
  display: "swap",
  variable: "--font-serif",
  preload: true,
});

export const dmSans = localFont({
  src: "./fonts-files/DMSans-latin-variable.woff2",
  weight: "100 1000",
  style: "normal",
  display: "swap",
  variable: "--font-sans",
  preload: true,
});

export const epilogue = localFont({
  src: "./fonts-files/Epilogue-latin-variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-display",
  preload: true,
});
