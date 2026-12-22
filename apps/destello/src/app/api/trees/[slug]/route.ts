import { saving } from "@/lib/schema";
import { answer, keyOf, often } from "@/lib/server/answer";
import { Refused, save, tree } from "@/lib/server/store";

type Context = { params: Promise<{ slug: string }> };

/** The tree as it is now; with its key, also what only its owner may see. */
export const GET = (request: Request, { params }: Context) =>
  answer(request, async () => {
    const t = await tree((await params).slug, request.headers.get("x-key"));
    if (!t) throw new Refused("missing");
    return t;
  });

export const PATCH = (request: Request, { params }: Context) =>
  answer(request, async () => {
    const o = saving.parse(await request.json());
    often(request, "save", 240, 10);
    if (!(await save((await params).slug, keyOf(request), o))) throw new Refused("key");
    return { ok: true };
  });
