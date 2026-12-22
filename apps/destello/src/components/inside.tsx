"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { keepPhoto, type Photo } from "@/lib/photo";
import type { GiftData } from "@/lib/types";
import { Save } from "./icons";
import { useStage } from "./stage";

/** Whoever has the key can ask for the photo of a gift; `small`, as it hangs from the tree. */
export type Ask = (id: string, small?: boolean) => Promise<Photo>;

/** What was in a gift: the photo, coming up as on any instant film, and what they wrote. */
export function Inside({ gift, photo }: { gift: GiftData; photo: Ask }) {
  const { w, touch } = useStage();
  const [shot, setShot] = useState<Photo | null>(null);
  const [lost, setLost] = useState(false);
  const [tries, setTries] = useState(0);
  const has = gift.shape === "foto";

  useEffect(() => {
    if (!has) return;
    let gone = false;
    setLost(false);
    photo(gift.id).then(
      (p) => !gone && setShot(p),
      () => !gone && setLost(true),
    );
    return () => {
      gone = true;
    };
  }, [has, gift.id, photo, tries]);

  const text = gift.message || (has ? "" : w.noMessage);
  return (
    <>
      {has && (
        <figure className="photo" style={shot ? ({ "--w": shot.img.naturalWidth, "--h": shot.img.naturalHeight } as CSSProperties) : undefined}>
          {shot ? (
            <>
              {/* Nobody else may see it: it is not one of the site's own pictures. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shot.src} alt={w.photoFrom(gift.name)} />
              <i />
              <button className="round small" onClick={() => keepPhoto(shot, gift.id.slice(0, 6), touch)} aria-label={w.photoSave} title={w.photoSave}>
                <Save />
              </button>
            </>
          ) : (
            lost && (
              <button className="plain" onClick={() => setTries(tries + 1)}>
                {w.again}
              </button>
            )
          )}
        </figure>
      )}
      {text && <blockquote style={{ fontSize: text.length > 150 ? 20 : text.length > 70 || has ? 23 : 28 }}>{text}</blockquote>}
    </>
  );
}
