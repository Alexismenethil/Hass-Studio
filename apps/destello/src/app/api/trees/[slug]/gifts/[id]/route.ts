import { z } from "zod";
import { answer, keyOf } from "@/lib/server/answer";
import { drop } from "@/lib/server/photos";
import { open, Refused, remove } from "@/lib/server/store";

type Context = { params: Promise<{ slug: string; id: string }> };
const where = async ({ params }: Context) => {
  const { slug, id } = await params;
  return { slug, id: z.uuid().parse(id) };
};

/** Its owner opens it: it is kept as opened. */
export const POST = (request: Request, context: Context) =>
  answer(request, async () => {
    const { slug, id } = await where(context);
    if (!(await open(slug, keyOf(request), id))) throw new Refused("key");
    return { ok: true };
  });

/** Its owner would rather not have it on the tree. */
export const DELETE = (request: Request, context: Context) =>
  answer(request, async () => {
    const { slug, id } = await where(context);
    const gone = await remove(slug, keyOf(request), id);
    if (!gone) throw new Refused("key");
    if (gone.photo) await drop(gone.photo);
    return { ok: true };
  });
