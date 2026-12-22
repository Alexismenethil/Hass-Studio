import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Stage } from "@/components/stage";
import { here } from "@/lib/server/here";
import { language } from "@/lib/server/language";
import { WORDS } from "@/lib/words";
import { SKIES } from "@/world/palettes";
import "@/styles/globals.css";

/* The studio's own type: Newsreader to read, Inter to press, Doto for whatever is made of bulbs. */
const sans = localFont({ src: "../../fonts/inter.woff2", weight: "300 700", variable: "--font-sans", display: "swap" });
const serif = localFont({
  src: "../../fonts/newsreader-display.woff2",
  weight: "200 500",
  variable: "--font-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
const pixel = localFont({ src: "../../fonts/doto-900-round.woff2", weight: "900", variable: "--font-pixel", display: "swap", adjustFontFallback: false });

export async function generateMetadata(): Promise<Metadata> {
  const lang = await language();
  const w = WORDS[lang];
  const title = `Destello · ${w.title.join(" ")}`;
  const images = [{ url: `/foto/${lang}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt: title }];
  return {
    metadataBase: new URL(await here()),
    title,
    description: w.about,
    applicationName: "Destello",
    openGraph: { type: "website", siteName: "Destello", title, description: w.about, url: "/", locale: lang === "es" ? "es_PE" : "en_US", images },
    twitter: { card: "summary_large_image", title, description: w.about, images },
    formatDetection: { telephone: false, date: false, address: false, email: false },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: SKIES.ocaso.edge };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await language();
  return (
    <html lang={lang} className={[sans, serif, pixel].map((f) => f.variable).join(" ")}>
      <body>
        <Stage lang={lang}>{children}</Stage>
      </body>
    </html>
  );
}
