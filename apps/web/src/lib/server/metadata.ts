import "server-only";
import type { Metadata } from "next";
import { getContent } from "./content";
import { text, type Locale } from "../content";
/**
 * What a shared link shows: Hassi in the middle of the opening's bubble,
 * saying hello, centred so the square thumbnail some apps cut from the middle
 * (WhatsApp while a message is written) still shows all of it.
 */
export const shareImage = (locale: Locale) => ({
  url: "/images/share/hassi-" + locale + ".jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt:
    locale === "es"
      ? "Hassi, el asistente de HASS Studio, saluda: «¡Hola! Soy Hassi»"
      : "Hassi, HASS Studio's assistant, says hello: “Hi! I'm Hassi”",
});
export async function pageMetadata(
  locale: Locale,
  path: string,
  title?: string,
): Promise<Metadata> {
  const { settings } = await getContent();
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    ...(title ? { title } : {}),
    description: text(settings.seoDescription, locale),
    alternates: {
      canonical: "/" + locale + path,
      languages: { en: "/en" + path, es: "/es" + path },
    },
    openGraph: {
      locale: locale === "es" ? "es_PE" : "en_US",
      url: base ? base + "/" + locale + path : undefined,
      title: title || text(settings.seoTitle, locale),
      images: [shareImage(locale)],
    },
  };
}
