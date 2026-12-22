import "server-only";
import { cookies, headers } from "next/headers";
import type { Lang } from "@/lib/types";

/** What was chosen before, or else what the phone speaks; Spanish unless it speaks English. */
export async function language(): Promise<Lang> {
  const chosen = (await cookies()).get("lang")?.value;
  if (chosen === "es" || chosen === "en") return chosen;
  return /^\s*en\b/i.test((await headers()).get("accept-language") ?? "") ? "en" : "es";
}
