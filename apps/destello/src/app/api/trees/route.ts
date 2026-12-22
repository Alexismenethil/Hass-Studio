import { newKey, newSlug } from "@/lib/key";
import { creating } from "@/lib/schema";
import { answer, often } from "@/lib/server/answer";
import { create, Refused } from "@/lib/server/store";

/** Plants a tree, and hands its key over: the only time it is ever told. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const o = creating.parse(await request.json());
    // Somebody filled in what nobody can see.
    if (o.website) throw new Refused("invalid");
    often(request, "create", 12, 60);
    const key = newKey();
    for (let i = 0; ; i++)
      try {
        const tree = await create({ ...o, slug: newSlug(o.name), key });
        return { key, tree };
      } catch (e) {
        if (!(e instanceof Refused) || e.why !== "slow" || i >= 2) throw e;
      }
  });
