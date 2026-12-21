import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getContent } from "@/lib/server/content";
import { text, type Locale } from "@/lib/content";
import { shareImage } from "@/lib/server/metadata";
import { SiteNav } from "@/components/site-nav";
import { Footer } from "@/components/footer";
import { Motion } from "@/components/motion";
import { Cursor } from "@/components/cursor";
import { PageTransition } from "@/components/cinema";
import { siteUrl } from "@/lib/server/site-url";
/*
 * Every public page is made ahead of time and served ready from the CDN. It is
 * made again in the background at most every 10 minutes, and at once when the
 * admin saves (api/admin/save revalidates the whole site).
 */
export const revalidate = 600;
export const generateStaticParams = () => [{ lang: "en" }, { lang: "es" }];
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== "en" && lang !== "es") return {};
  const { settings } = await getContent();
  return {
    title: {
      default: text(settings.seoTitle, lang),
      template: "%s — " + settings.brand,
    },
    description: text(settings.seoDescription, lang),
    openGraph: {
      title: text(settings.seoTitle, lang),
      description: text(settings.seoDescription, lang),
      images: [shareImage(lang)],
    },
    twitter: { card: "summary_large_image", images: [shareImage(lang)] },
  };
}
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== "en" && lang !== "es") notFound();
  const { settings } = await getContent();
  return (
    <div lang={lang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfessionalService",
            name: settings.brand,
            url: siteUrl,
            founder: { "@type": "Person", name: settings.name },
            sameAs: settings.socials.map((s) => s.url).filter(Boolean),
          }).replace(/</g, "\\u003c"),
        }}
      />
      <SiteNav locale={lang as Locale} settings={settings} />
      <Motion />
      <Cursor />
      <PageTransition />
      {children}
      <Footer locale={lang as Locale} settings={settings} />
    </div>
  );
}
