/*
 * The key of a tree and the name of its page. Letters that look like each
 * other are left out, for whoever copies them by hand.
 */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const draw = (n: number, from: string) => {
  // Drawn again when it falls past the last whole lap, so that every letter is as likely.
  const lap = 256 - (256 % from.length);
  let out = "";
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < lap && out.length < n) out += from[b % from.length];
  return out;
};

/** «H4SK-9PLM-2TQX»: sixty bits, in three bites. */
export const newKey = () => draw(12, LETTERS).replace(/(.{4})(?=.)/g, "$1-");

/** What was typed, as a key is written; or nothing, if it cannot be one. */
export function readKey(typed: string) {
  const k = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return k.length === 12 ? k.replace(/(.{4})(?=.)/g, "$1-") : null;
}

/** The tree that something pasted leads to: its link, a whole message with the link in it, or only the link's ending. */
export function readLink(pasted: string): { slug: string; key: string | null } | null {
  const at = /(?:^|\/)([a-z0-9]+(?:-[a-z0-9]+)+)(?=[/?#\s,;)]|\.?(?:\s|$))/i.exec(pasted.trim());
  if (!at || at[1].length > 48) return null;
  return { slug: at[1].toLowerCase(), key: readKey(/#llave=([\w-]+)/i.exec(pasted)?.[1] ?? "") };
}

/** «Camila Rosé» → «camila-rose-7fk2» */
export function newSlug(name: string) {
  const plain = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 28)
    .replace(/^-+|-+$/g, "");
  return `${plain || "arbol"}-${draw(4, "abcdefghjkmnpqrstuvwxyz23456789")}`;
}
