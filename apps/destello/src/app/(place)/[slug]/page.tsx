import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Tree } from "@/components/tree";
import { edition } from "@/lib/server/cover";
import { language } from "@/lib/server/language";
import { canKeep } from "@/lib/server/photos";
import { tree } from "@/lib/server/store";
import { WORDS } from "@/lib/words";
import { SKIES } from "@/world/palettes";

type Props = { params: Promise<{ slug: string }> };
const read = cache((slug: string) => tree(slug.toLowerCase()));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const w = WORDS[await language()];
  const t = await read(slug).catch(() => null);
  if (!t) return { title: "Destello", robots: { index: false } };
  const title = `${w.treeOf} ${t.name} ✦ Destello`;
  const description = `${w.invite.join(" ")}.`;
  const images = [{ url: `/${t.slug}/foto.jpg?v=${edition(t)}`, width: 1200, height: 630, type: "image/jpeg", alt: title }];
  return {
    title,
    description,
    // Only for whoever has the link.
    robots: { index: false, follow: false },
    openGraph: { type: "website", siteName: "Destello", title, description, url: `/${t.slug}`, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const t = await read((await params).slug).catch(() => null);
  return { themeColor: SKIES[t?.look.sky ?? "ocaso"].edge };
}

export default async function Page({ params }: Props) {
  const t = await read((await params).slug);
  if (!t) notFound();
  return <Tree key={t.slug} first={t} photos={canKeep()} />;
}
