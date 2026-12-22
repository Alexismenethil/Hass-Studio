import type { MetadataRoute } from "next";
import { WORDS } from "@/lib/words";
import { SKIES } from "@/world/palettes";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Destello",
    short_name: "Destello",
    description: WORDS.es.about,
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: SKIES.ocaso.edge,
    theme_color: SKIES.ocaso.edge,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
