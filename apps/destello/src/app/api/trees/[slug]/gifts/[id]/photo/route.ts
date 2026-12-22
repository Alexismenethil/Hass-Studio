import { z } from "zod";
import { answer, keyOf } from "@/lib/server/answer";
import { picture } from "@/lib/server/photos";
import { photoOf, Refused } from "@/lib/server/store";

/** The photo inside a gift, whole or small: only for its owner, and only once it is time. */
export const GET = (request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) =>
  answer(request, async () => {
    const { slug, id } = await params;
    const name = await photoOf(slug, keyOf(request), z.uuid().parse(id));
    if (!name) throw new Refused("key");
    return picture(name, new URL(request.url).searchParams.has("small") ? "small" : "whole");
  });
