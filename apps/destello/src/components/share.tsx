"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newKey } from "@/lib/key";
import type { TreeData } from "@/lib/types";
import { Cta } from "./cta";
import { Camera, Key, Link, Save, Share as ShareIcon, WhatsApp } from "./icons";
import { centre, Sheet } from "./sheet";
import { useStage } from "./stage";

type File3 = File | null;

const rest = (ms: number) => new Promise((f) => setTimeout(f, ms));

/** The postcard, in three ways, and every road it can take. */
export function Share({ t, owner, fresh, leaving, onClose }: { t: TreeData; owner: string | null; fresh?: boolean; leaving?: boolean; onClose: () => void }) {
  const { w, world, wide, say, note } = useStage();
  const link = `${location.origin}/${t.slug}`;
  const [which, setWhich] = useState(0);
  const [files, setFiles] = useState<[File3, File3, File3]>([null, null, null]);
  const strip = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  // As it was when this was opened: a gift that arrives now does not redraw them.
  const [was] = useState(t);

  useEffect(() => {
    world?.look2("whole", 0);
  }, [world]);
  /** Takes the photo of one of them, everybody in a new pose. */
  const take = useCallback(
    async (i: 0 | 1 | 2, o: { here: () => boolean; live?: boolean; shown?: () => void }) => {
      const { postcard, jpeg, pose } = await import("@/lib/postcard");
      const shot = pose(was);
      if (o.live && world) {
        world.cheese(shot.pose);
        say(w.hassi.cheese, 1.7);
      }
      const c = await postcard(i, { world, t: was, w, link, shot });
      if (!o.here()) return;
      slots.current[i]?.replaceChildren(c);
      o.shown?.();
      const file = new File([await jpeg(c)], `destello-${was.slug}.jpg`, { type: "image/jpeg" });
      if (o.here()) setFiles((f) => f.map((x, k) => (k === i ? file : x)) as typeof f);
    },
    [world, was, w, link, say],
  );
  const here = useRef(true);
  const first = useRef(true);
  useEffect(() => {
    let gone = false;
    here.current = true;
    void (async () => {
      // Once the sheet is up, one after another, so that nothing stumbles.
      await rest(620);
      for (const i of [0, 1, 2] as const) {
        if (gone) return;
        // Beside a panel, they can be seen posing.
        await take(i, { here: () => !gone, live: wide && first.current });
        first.current = false;
        await rest(90);
      }
    })().catch(() => !gone && note(w.trouble.down));
    return () => {
      gone = true;
      here.current = false;
    };
    // The screen turning over does not take them again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [take, note, w]);

  const [flash, setFlash] = useState([0, 0, 0]);
  const [posing, setPosing] = useState(false);
  const again = async (i: 0 | 1 | 2) => {
    if (posing) return;
    setPosing(true);
    navigator.vibrate?.(12);
    world?.on.sound?.("snap", 1);
    // The button gives way first, and then the photo is taken.
    await rest(60);
    try {
      await take(i, {
        here: () => here.current,
        live: wide,
        shown: () => setFlash((f) => f.map((n, k) => (k === i ? n + 1 : n))),
      });
    } catch {
      note(w.trouble.down);
    }
    setPosing(false);
  };

  const file = files[which];
  const can = useMemo(() => {
    try {
      return !!navigator.canShare?.({ files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] });
    } catch {
      return false;
    }
  }, []);
  const text = owner ? w.shareText(link) : w.shareTextTheirs(t.name, link);
  const save = () => {
    if (!file) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    note(w.saved);
  };
  const send = () => {
    if (!file) return;
    void navigator.share({ files: [file], text }).catch((e: Error) => {
      if (e.name !== "AbortError") save();
    });
  };
  const copy = (what: string, said: string) => {
    void navigator.clipboard.writeText(what).then(
      () => note(said),
      () => note(what),
    );
  };
  const go = (i: number) => centre(strip.current, slots.current[i]?.parentElement);

  return (
    <Sheet name={w.shareTitle} leaving={leaving} onClose={onClose}>
      <div className="make sharing">
        <div>
          <h2>{fresh ? w.ready : owner ? w.shareTitle : w.shareTheirs(t.name)}</h2>
          {fresh && <p className="lead">{w.readyLead}</p>}
        </div>
        <div
          className="cards"
          ref={strip}
          onScroll={(e) => {
            const s = e.currentTarget;
            const mid = s.scrollLeft + s.clientWidth / 2;
            let best = 0;
            [...s.children].forEach((c, i) => {
              const el = c as HTMLElement;
              const near = s.children[best] as HTMLElement;
              if (Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid) < Math.abs(near.offsetLeft + near.offsetWidth / 2 - mid)) best = i;
            });
            setWhich(best);
          }}
        >
          {w.cards.map((name, i) => (
            <div key={name} className="slot" data-on={which === i || undefined}>
              <button className="postcard" aria-label={name} aria-pressed={which === i} onClick={() => go(i)} data-ready={!!files[i] || undefined}>
                <div ref={(el) => void (slots.current[i] = el)} />
                {flash[i] > 0 && <i key={flash[i]} className="flash" />}
              </button>
              {world && files[i] && (
                <button
                  className="again"
                  aria-label={w.otherPose}
                  title={w.otherPose}
                  tabIndex={which === i ? 0 : -1}
                  onClick={() => void again(i as 0 | 1 | 2)}
                >
                  <Camera />
                </button>
              )}
            </div>
          ))}
        </div>
        <Cta onClick={can ? send : save} busy={!file || posing} icon={can ? <ShareIcon /> : <Save />}>
          {file ? (can ? w.sendIt : w.save) : w.drawing}
        </Cta>
        <div className="ways">
          <a className="tool" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener">
            <span className="round line">
              <WhatsApp />
            </span>
            {w.whatsapp}
          </a>
          <button className="tool" onClick={() => copy(link, w.copied)}>
            <span className="round line">
              <Link />
            </span>
            {w.copy}
          </button>
          {can && (
            <button className="tool" onClick={save} disabled={!file}>
              <span className="round line">
                <Save />
              </span>
              {w.save}
            </button>
          )}
        </div>
        {owner && <Mine code={owner} name={t.name} link={link} copy={copy} />}
      </div>
    </Sheet>
  );
}

/** The key: the only way back from another phone, so it is said plainly. */
function Mine({ code, name, link, copy }: { code: string; name: string; link: string; copy: (what: string, said: string) => void }) {
  const { w } = useStage();
  const [seen, setSeen] = useState(false);
  const cover = useMemo(() => newKey().replace(/[A-Z0-9]/g, "•"), []);
  return (
    <section className="mine">
      <h3>
        <Key />
        {w.key}
      </h3>
      <button
        className="secret"
        onClick={() => {
          setSeen(true);
          copy(code, w.keyCopied);
        }}
      >
        {seen ? code : cover}
      </button>
      <p>{w.keyLead}</p>
      <a className="plain" href={`https://wa.me/?text=${encodeURIComponent(w.keyText(name, `${link}#llave=${code}`))}`} target="_blank" rel="noopener">
        {w.keySend}
      </a>
    </section>
  );
}
