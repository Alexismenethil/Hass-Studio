/*
 * What plays on a tree: one of the house's tunes («» for the usual one), nothing
 * at all («silencio»), or something of the owner's from YouTube («yt/ID») or
 * Spotify («sp/track/ID»).
 */
export type TuneId = "navidad" | "caja";
/** The one that plays when its owner has said nothing. */
export const TUNE: TuneId = "navidad";

const YOUTUBE = /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i;
const YOUTUBE_LIST = /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?youtube\.com\/playlist\?(?:[^#]*&)?list=([\w-]{12,60})/i;
const SPOTIFY = /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album|episode|artist)\/([A-Za-z0-9]{22})(?![A-Za-z0-9])/i;
const SPOTIFY_URI = /^spotify:(track|playlist|album|episode|artist):([A-Za-z0-9]{22})$/i;
const KEPT = /^(?:|navidad|caja|silencio|yt\/[\w-]{11}|yl\/[\w-]{12,60}|sp\/(?:track|playlist|album|episode|artist)\/[A-Za-z0-9]{22})$/;

/** A pasted link, as it is kept; or nothing, if it is of neither. */
export function musicFrom(link: string): string | null {
  const s = link.trim();
  const list = YOUTUBE_LIST.exec(s);
  if (list) return `yl/${list[1]}`;
  const tube = YOUTUBE.exec(s);
  if (tube) return `yt/${tube[1]}`;
  const spot = SPOTIFY.exec(s) ?? SPOTIFY_URI.exec(s);
  return spot ? `sp/${spot[1].toLowerCase()}/${spot[2]}` : null;
}

export const musicKept = (v: unknown): v is string => typeof v === "string" && KEPT.test(v);

export type Playing = { kind: "tune"; tune: TuneId } | { kind: "none" } | { kind: "youtube"; id: string; list: boolean } | { kind: "spotify"; uri: string };
export function playing(kept: string): Playing {
  if (kept === "silencio") return { kind: "none" };
  const [who, a, b] = kept.split("/");
  if ((who === "yt" || who === "yl") && a) return { kind: "youtube", id: a, list: who === "yl" };
  if (who === "sp" && a && b) return { kind: "spotify", uri: `spotify:${a}:${b}` };
  return { kind: "tune", tune: kept === "caja" || kept === "navidad" ? kept : TUNE };
}
