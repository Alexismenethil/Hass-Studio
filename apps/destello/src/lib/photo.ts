import { api } from "./api";

/*
 * Photos, on the phone: made small enough to travel before they go, and asked
 * for only once when they come.
 */
const LONGEST = 1440;
const SQUARE = 512;

export type Photo = { src: string; blob: Blob; img: HTMLImageElement };

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error("not a photo"));
    img.src = src;
  });
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d", { alpha: false })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  return [c, g] as const;
};

/** Drawn again, smaller: where it was taken, and whatever else the phone wrote in it, stays behind. The square is what Hassi holds. */
export async function shrink(file: Blob): Promise<{ blob: Blob; square: HTMLCanvasElement; src: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await load(url);
    const { naturalWidth: w, naturalHeight: h } = img;
    const k = Math.min(1, LONGEST / Math.max(w, h));
    const [whole, g] = canvas(w * k, h * k);
    g.drawImage(img, 0, 0, whole.width, whole.height);
    const side = Math.min(whole.width, whole.height);
    const [square, s] = canvas(SQUARE, SQUARE);
    // Whoever is in a tall one is seldom at its feet.
    s.drawImage(whole, (whole.width - side) / 2, (whole.height - side) * 0.36, side, side, 0, 0, SQUARE, SQUARE);
    const blob = await new Promise<Blob>((done, fail) => whole.toBlob((b) => (b ? done(b) : fail(new Error("no room"))), "image/jpeg", 0.84));
    // Some phones are slow to give back what a big one took.
    whole.width = whole.height = 1;
    return { blob, square, src: square.toDataURL("image/jpeg", 0.86) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const asked = new Map<string, Promise<Photo>>();
/** The photo inside a gift, whole or small. It only comes for its owner, once it is time. */
export function photoOf(slug: string, key: string, id: string, small = false): Promise<Photo> {
  const which = `${id}${small ? " small" : ""}`;
  let p = asked.get(which);
  if (!p) {
    p = api.photo(slug, key, id, small).then(async (blob) => {
      const src = URL.createObjectURL(blob);
      return { src, blob, img: await load(src) };
    });
    asked.set(which, p);
    // It may come another time.
    p.catch(() => asked.delete(which));
  }
  return p;
}

/** Into the phone's own photos, through its own menu, or to where a desk keeps its downloads. */
export function keepPhoto(p: Photo, name: string, touch: boolean) {
  const file = new File([p.blob], `destello-${name}.jpg`, { type: "image/jpeg" });
  const down = () => {
    const a = document.createElement("a");
    a.href = p.src;
    a.download = file.name;
    a.click();
  };
  if (!touch || !navigator.canShare?.({ files: [file] })) return down();
  void navigator.share({ files: [file] }).catch((e: Error) => {
    if (e.name !== "AbortError") down();
  });
}
