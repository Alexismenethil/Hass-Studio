import { cover } from "@/lib/server/cover";
import { tree } from "@/lib/server/store";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = await tree((await params).slug.toLowerCase()).catch(() => null);
  if (!t) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await cover(t)), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
