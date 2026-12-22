import { giving } from "@/lib/schema";
import { answer, often } from "@/lib/server/answer";
import { canKeep, drop, keep } from "@/lib/server/photos";
import { give, Refused, tree } from "@/lib/server/store";

/** Leaves a gift on somebody's tree: an ornament, or a photo that comes along with it. */
export const POST = (request: Request, { params }: { params: Promise<{ slug: string }> }) =>
  answer(request, async () => {
    const { slug } = await params;
    const form = request.headers.get("content-type")?.startsWith("multipart/form-data");
    if (form && !(Number(request.headers.get("content-length")) < 4e6)) throw new Refused("invalid");
    const sent = form
      ? await request.formData().catch(() => {
          throw new Refused("invalid");
        })
      : null;
    const g = giving.parse(sent ? JSON.parse(String(sent.get("gift"))) : await request.json());
    const file = sent?.get("photo");
    if (g.website || (g.shape === "foto") !== file instanceof File) throw new Refused("invalid");
    // A whole family may be behind one address on Christmas Eve.
    often(request, "give", 40, 10);
    if (!(file instanceof File)) return give(slug, g);

    often(request, "photo", 20, 10);
    if (!canKeep()) throw new Refused("down");
    if (!(await tree(slug))) throw new Refused("missing");
    const photo = await keep(await file.arrayBuffer());
    try {
      return await give(slug, { ...g, photo });
    } catch (e) {
      await drop(photo);
      throw e;
    }
  });
