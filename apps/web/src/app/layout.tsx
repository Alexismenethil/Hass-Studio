import { siteUrl } from "@/lib/server/site-url";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/styles/globals.css";
/*
 * Type: Newsreader for everything that is read as a headline (its display cut,
 * light weights and the italic), Inter for everything small, Geist Mono's
 * digits for small counters, and Doto, a dot-matrix monospace, for what is
 * "made digital": the opening's last line and the bits it is decoded from.
 * The files are trimmed copies made with fontTools (see src/fonts): Newsreader
 * pinned at optical size 72 with weights 200–500, Inter 300–700, the mono only
 * "0"–"9"; Doto keeps both of its axes (weight and the roundness of its dots).
 */
const sans = localFont({
  src: "../fonts/inter.woff2",
  weight: "300 700",
  variable: "--font-sans",
  display: "swap",
});
const serif = localFont({
  src: [
    { path: "../fonts/newsreader-display.woff2", weight: "200 500", style: "normal" },
    { path: "../fonts/newsreader-display-italic.woff2", weight: "200 500", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
const mono = localFont({
  src: "../fonts/geist-mono-digits.woff2",
  weight: "100 900",
  variable: "--font-mono",
  display: "swap",
  adjustFontFallback: false,
});
const pixel = localFont({
  src: "../fonts/doto.woff2",
  weight: "100 900",
  variable: "--font-pixel",
  display: "swap",
  adjustFontFallback: false,
});
export const metadata: Metadata = {
  title: "HASS Studio",
  description: "Design and development by Alexis Huamani Rivera.",
  metadataBase: new URL(siteUrl),
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={[sans, serif, mono, pixel].map((font) => font.variable).join(" ")}
      suppressHydrationWarning
    >
      <head>
        {/* Runs before paint: enables reveal states, names the page's language (the
            HTML is the same ready-made file for everyone) and skips the intro after
            the first visit. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement;d.classList.add('js');if(/^\\/(es|admin)(\\/|$)/.test(location.pathname))d.lang='es';try{if(sessionStorage.getItem('hass-intro'))d.dataset.intro='seen'}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
