import "server-only";
import { headers } from "next/headers";
import { SITE } from "@/lib/site";

/** The door this page was asked for at: what is shared has to lead back to the same one. */
export async function here(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return SITE;
  return `${/^(localhost|[\d.]+)(:|$)/.test(host) ? "http" : "https"}://${host}`;
}
