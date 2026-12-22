import type { RefObject } from "react";
import { playing } from "@/lib/music";

/**
 * The owner's own song, in YouTube's or Spotify's own player. Nothing of theirs
 * is asked for until someone wants to hear it.
 *
 * YouTube lets nobody play a song with its video hidden, covered, or smaller
 * than 200 by 200: so it is exactly that, in a corner that is left to it.
 */
export function Song({ kept, name, box, phone, over }: { kept: string; name: string; box: RefObject<HTMLDivElement | null>; phone: boolean; over: boolean }) {
  const p = playing(kept);
  if (p.kind !== "youtube" && p.kind !== "spotify") return null;
  const src =
    p.kind === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${p.list ? `videoseries?list=${p.id}` : `${p.id}?playlist=${p.id}`}&loop=1&autoplay=1&playsinline=1&rel=0`
      : `https://open.spotify.com/embed/${p.uri.split(":").slice(1).join("/")}?utm_source=generator`;
  return (
    <div ref={box} className="song" data-kind={p.kind} data-phone={phone || undefined} data-over={over || undefined}>
      <iframe src={src} title={name} allow="autoplay; encrypted-media; fullscreen; clipboard-write" referrerPolicy="strict-origin-when-cross-origin" />
    </div>
  );
}
