"use client";
import { useEffect, useRef, useState } from "react";
import { whyOf } from "@/lib/api";
import { shrink } from "@/lib/photo";
import { MESSAGE, NAME, type TreeData } from "@/lib/types";
import { SHAPE_IDS, type ShapeId } from "@/world/ids";
import { TINT_IDS, type TintId } from "@/world/palettes";
import { Cta } from "./cta";
import { Arrow, Back, Picture, Spark } from "./icons";
import { Ornament, Snap, tintOf } from "./picks";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

const WHO = "destello:who";
/** Which colour suits each one best, until another is chosen. */
const OWN: Record<ShapeId, TintId> = {
  foto: "rosa",
  esfera: "rubi",
  corazon: "rosa",
  estrella: "mantequilla",
  caja: "lila",
  campana: "mantequilla",
  hassi: "menta",
  galleta: "rubi",
  luna: "lila",
  copo: "azul",
  baston: "rubi",
  gorrito: "rubi",
  paneton: "lila",
};

type Shot = Awaited<ReturnType<typeof shrink>>;

/** One chooses an ornament, or a photo of one's own; Hassi holds it up, and one writes what goes inside. */
export function Give({
  to,
  open,
  photos,
  leaving,
  onClose,
  onGive,
}: {
  to: TreeData;
  open: boolean;
  /** Whether photos can be sent. */
  photos: boolean;
  leaving?: boolean;
  onClose: () => void;
  onGive: (g: { shape: ShapeId; tint: TintId; name: string; message: string; website: string }, photo?: Blob) => Promise<void>;
}) {
  const { w, world, say, note } = useStage();
  const [shape, setShape] = useState<ShapeId>("corazon");
  const [tint, setTint] = useState<TintId>("rosa");
  const [chosen, setChosen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const [opening, setOpening] = useState(false);
  const roll = useRef<HTMLInputElement>(null);
  const who = useRef<HTMLInputElement>(null);
  const trap = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setName(localStorage.getItem(WHO) ?? "");
    } catch {
      // Then it is written again.
    }
  }, []);
  useEffect(() => {
    if (leaving) return;
    world?.look2("hassi", 0);
    say(w.hassi.choose, 2.6);
  }, [world, say, w, leaving]);
  useEffect(() => {
    if (!leaving) void world?.offer({ shape, tint, picture: shape === "foto" ? shot?.square : null });
  }, [world, shape, tint, shot, leaving]);

  const pick = (s: ShapeId) => {
    setShape(s);
    if (!chosen) setTint(OWN[s]);
    world?.on.sound?.("pop", 0.8);
    world?.hassi.feel("wow", 0.5, ["happy", 1.2]);
  };
  /** The first time, or once it is already chosen, it is another photo that is wanted. */
  const picture = () => (shot && shape !== "foto" ? pick("foto") : roll.current?.click());
  const bring = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setOpening(true);
    try {
      setShot(await shrink(file));
      pick("foto");
      say(w.hassi.photo, 2.6);
    } catch {
      note(w.photoBad);
      world?.hassi.feel("sad", 1.6);
    }
    setOpening(false);
  };
  const paint = (t: TintId) => {
    setTint(t);
    setChosen(true);
    world?.on.sound?.("bell", TINT_IDS.indexOf(t) / 8);
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writing) {
      setWriting(true);
      say(null);
      return;
    }
    if (!name.trim()) {
      setNudge((n) => n + 1);
      who.current?.focus();
      return;
    }
    setBusy(true);
    (document.activeElement as HTMLElement | null)?.blur();
    try {
      localStorage.setItem(WHO, name.trim());
    } catch {
      // Not kept.
    }
    try {
      await onGive({ shape, tint, name, message, website: trap.current?.value ?? "" }, shape === "foto" ? shot?.blob : undefined);
    } catch (err) {
      setBusy(false);
      note(w.trouble[whyOf(err)]);
      world?.hassi.feel("sad", 2);
    }
  };

  return (
    <Sheet name={writing ? w.messageFor(to.name) : w.pick} leaving={leaving} onClose={busy ? undefined : onClose}>
      <form onSubmit={send} className="make give" data-step={writing ? 2 : 1}>
        {writing ? (
          <>
            <h2>
              <button type="button" className="step" onClick={() => setWriting(false)} aria-label={w.back}>
                <Back />
              </button>
              {w.messageFor(to.name)}
            </h2>
            <label className="write">
              <span className="sr">{w.message}</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={MESSAGE}
                rows={3}
                placeholder={shape === "foto" ? w.photoMessage : w.message}
                autoFocus
              />
              {message.length > MESSAGE - 60 && <em>{MESSAGE - message.length}</em>}
            </label>
            <label className="ask from" key={nudge} data-nudge={nudge || undefined}>
              <span>{w.from}</span>
              <input
                ref={who}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NAME}
                placeholder={w.name}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="send"
                spellCheck={false}
              />
            </label>
            <input ref={trap} className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <Cta type="submit" busy={busy} icon={<Spark size={16} />}>
              {busy ? w.hanging : w.hang}
            </Cta>
            <p className="small">{(open ? w.opensNow : w.sealed)(to.name, shape === "foto")}</p>
          </>
        ) : (
          <>
            <h2>{w.pick}</h2>
            <div className="ornaments" role="radiogroup" aria-label={w.pick}>
              {photos && (
                <button type="button" role="radio" className="shot" aria-checked={shape === "foto"} aria-busy={opening || undefined} onClick={picture}>
                  <Snap tint={shape === "foto" || chosen ? tint : OWN.foto} src={shot?.src} on={<Picture size={30} />}>
                    <em>{shot && shape === "foto" ? w.photoOther : w.photo}</em>
                  </Snap>
                </button>
              )}
              {SHAPE_IDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === shape}
                  aria-label={w.names.shape[s]}
                  title={w.names.shape[s]}
                  onClick={() => pick(s)}
                >
                  <Ornament shape={s} tint={chosen || s === shape ? tint : OWN[s]} />
                </button>
              ))}
            </div>
            <div className="tints" role="radiogroup" aria-label={w.tint}>
              {TINT_IDS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={c === tint}
                  aria-label={w.names.tint[c]}
                  title={w.names.tint[c]}
                  style={{ color: tintOf(c) }}
                  onClick={() => paint(c)}
                />
              ))}
            </div>
            <input ref={roll} type="file" accept="image/*" hidden onChange={(e) => void bring(e)} />
            <Cta type="submit" icon={<Arrow />}>
              {w.next}
            </Cta>
          </>
        )}
      </form>
    </Sheet>
  );
}
