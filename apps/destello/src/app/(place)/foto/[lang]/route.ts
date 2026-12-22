import { front } from "@/lib/server/cover";
import type { Lang } from "@/lib/types";

/* The first page's picture, in each language: made once, when the page is built. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ lang: "es.jpg" }, { lang: "en.jpg" }];

export async function GET(_: Request, { params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang.slice(0, 2) as Lang;
  return new Response(new Uint8Array(await front(lang)), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" } });
}
