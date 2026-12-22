import "server-only";
import { randomBytes } from "node:crypto";
import { AwsClient } from "aws4fetch";
import sharp from "sharp";
import { Refused } from "./store";

/*
 * Where photos are kept: a bucket of Cloudflare R2 that nobody can look into,
 * only this server. Whatever arrives is drawn again before it is kept, so
 * that nothing is left of where it was taken, or with what.
 */
const where = () => {
  const { R2_ENDPOINT: door, R2_BUCKET: bucket, R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret } = process.env;
  return door && bucket && id && secret ? { at: `${door.replace(/\/$/, "")}/${bucket}/fotos/`, id, secret } : null;
};
/** Whether there is somewhere to keep them. If not, only ornaments are left. */
export const canKeep = () => where() !== null;

let hand: AwsClient | null = null;
async function reach(name: string, init: { method?: string; headers?: HeadersInit; body?: Uint8Array<ArrayBuffer> } = {}) {
  const w = where();
  if (!w) throw new Refused("down");
  hand ??= new AwsClient({ accessKeyId: w.id, secretAccessKey: w.secret, service: "s3", region: "auto" });
  const signal = AbortSignal.timeout(12000);
  try {
    for (let i = 0; ; i++) {
      // Signed there, sent from here: Next sends a request that comes already made without telling its length, and R2 takes none like that.
      const { headers } = await hand.sign(w.at + name, init);
      const r = await fetch(w.at + name, { ...init, headers, cache: "no-store", signal });
      if (i === 2 || (r.status < 500 && r.status !== 429)) return r;
      await r.body?.cancel();
      await new Promise((go) => setTimeout(go, 120 * 2 ** i));
    }
  } catch (e) {
    console.error("destello: photos", init.method ?? "GET", e);
    throw new Refused("down");
  }
}

/** Whole, as anybody's phone keeps its photos, and as small as it hangs from the tree. */
const KINDS = { whole: { end: ".jpg", type: "image/jpeg" }, small: { end: ".webp", type: "image/webp" } };
export type Size = keyof typeof KINDS;

/** Keeps a photo in both sizes and gives back the name it goes by. */
export async function keep(bytes: ArrayBuffer): Promise<string> {
  let whole: Buffer;
  let small: Buffer;
  try {
    const drawn = sharp(bytes, { limitInputPixels: 24e6, failOn: "error" });
    if (!["jpeg", "png", "webp"].includes((await drawn.metadata()).format)) throw new Error("not a photo");
    drawn.rotate().flatten({ background: "#ffffff" });
    [whole, small] = await Promise.all([
      drawn.clone().resize(1440, 1440, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
      // Cropped round whoever is in it.
      drawn.clone().resize(256, 256, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 80 }).toBuffer(),
    ]);
  } catch {
    throw new Refused("invalid");
  }
  const name = randomBytes(16).toString("base64url");
  const put = (size: Size, body: Buffer) =>
    reach(name + KINDS[size].end, { method: "PUT", headers: { "content-type": KINDS[size].type }, body: new Uint8Array(body) });
  const kept = await Promise.all([put("whole", whole), put("small", small)]);
  const bad = kept.find((r) => !r.ok);
  if (bad) {
    console.error("destello: photos PUT", bad.status);
    await drop(name);
    throw new Refused("down");
  }
  return name;
}

export async function picture(name: string, size: Size): Promise<Response> {
  const r = await reach(name + KINDS[size].end);
  if (!r.ok || !r.body) {
    console.error("destello: photos GET", r.status);
    throw new Refused(r.status === 404 ? "missing" : "down");
  }
  // It never changes, and it is for whoever has the key alone.
  return new Response(r.body, { headers: { "content-type": KINDS[size].type, "cache-control": "private, max-age=31536000, immutable", vary: "x-key" } });
}

/** One that is left behind does no harm: nobody has its name. */
export async function drop(name: string) {
  await Promise.all(Object.values(KINDS).map((k) => reach(name + k.end, { method: "DELETE" }).catch(() => undefined)));
}
