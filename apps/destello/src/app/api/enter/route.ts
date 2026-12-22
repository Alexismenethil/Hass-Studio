import { readKey } from "@/lib/key";
import { entering } from "@/lib/schema";
import { answer, often } from "@/lib/server/answer";
import { enter, Refused } from "@/lib/server/store";

/** Which tree a key opens. */
export const POST = (request: Request) =>
  answer(request, async () => {
    const key = readKey(entering.parse(await request.json()).key);
    often(request, "enter", 12, 10);
    const found = key && (await enter(key));
    if (!found) throw new Refused("missing");
    return { ...found, key };
  });
