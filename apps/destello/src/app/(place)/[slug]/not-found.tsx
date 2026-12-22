import { Lost } from "@/components/lost";
import { language } from "@/lib/server/language";
import { WORDS } from "@/lib/words";

export default async function NotFound() {
  const w = WORDS[await language()];
  return <Lost title={w.lost} lead={w.lostLead} />;
}
