"use client";
import { useRef, useState } from "react";
import { api, whyOf } from "@/lib/api";
import { friends } from "@/lib/kept";
import { readLink } from "@/lib/key";
import { PICTURE } from "./picks";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

/** To a friend's tree: one where one has already been, or the one a link leads to. */
export function Visit({ leaving, onClose, onGo, onPlant }: { leaving?: boolean; onClose: () => void; onGo: (to: string) => void; onPlant: () => void }) {
  const { w, note } = useStage();
  const [known, setKnown] = useState(() => friends.all());
  const [link, setLink] = useState("");
  const [going, setGoing] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [can] = useState(() => !!navigator.clipboard?.readText);

  const go = async (text: string) => {
    const to = readLink(text);
    if (going) return;
    if (!to) return note(w.visitBad);
    setGoing(to.slug);
    try {
      await api.tree(to.slug);
      onGo(to.key ? `/${to.slug}#llave=${to.key}` : `/${to.slug}`);
    } catch (e) {
      const why = whyOf(e);
      if (why === "missing") {
        friends.forget(to.slug);
        setKnown(friends.all());
      }
      note(w.trouble[why]);
      setGoing(null);
    }
  };
  /** Whatever was pasted, the field says only where it leads, and off it goes. */
  const arrive = (text: string) => {
    const to = readLink(text);
    setLink(to ? `${location.host}/${to.slug}` : text.trim());
    void go(text);
  };
  const paste = async () => {
    const text = await navigator.clipboard.readText().catch(() => "");
    if (text.trim()) arrive(text);
    else field.current?.focus();
  };

  return (
    <Sheet name={w.visitTitle} leaving={leaving} onClose={onClose}>
      <div className="make">
        <h2>{w.visitTitle}</h2>
        {known.length > 0 && (
          <div className="picks people" role="group" aria-label={w.visited}>
            {known.map((f) => (
              <button key={f.slug} type="button" className="person" aria-busy={going === f.slug || undefined} onClick={() => void go(f.slug)}>
                <span className="pick">
                  <span className="disc">{PICTURE.tree(f.tree)}</span>
                </span>
                <span>{f.name}</span>
              </button>
            ))}
          </div>
        )}
        <form
          className="paste"
          onSubmit={(e) => {
            e.preventDefault();
            if (link.trim()) void go(link);
            else if (can) void paste();
          }}
        >
          <input
            ref={field}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (!readLink(text)) return;
              e.preventDefault();
              arrive(text);
            }}
            placeholder={w.visitLink}
            aria-label={w.visitLink}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <button className="done" type="submit" disabled={!!going || (!can && !link.trim())}>
            {link.trim() || !can ? w.visit : w.paste}
          </button>
        </form>
        <button className="plain" onClick={onPlant}>
          {w.another}
        </button>
      </div>
    </Sheet>
  );
}
