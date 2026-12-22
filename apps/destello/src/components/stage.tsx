"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { playing } from "@/lib/music";
import type { Lang } from "@/lib/types";
import { WORDS, type Words } from "@/lib/words";
import { Player } from "@/music/player";
import type { Gift } from "@/world/gifts";
import type { Look } from "@/world/look";
import type { Bars, Hits, World } from "@/world/world";
import { Bars as Playing, Globe, Note } from "./icons";
import { Song } from "./song";

/*
 * The place, behind every page. It is made once and stays while one goes from
 * page to page; the pages only tell it what to show and how much of the
 * screen they leave free.
 */
type Shown = "waiting" | "shown" | "arrived";
type StageValue = {
  lang: Lang;
  w: Words;
  world: World | null;
  /** This device cannot draw it: a picture stands in its place. */
  flat: boolean;
  scene: Shown;
  wide: boolean;
  touch: boolean;
  /** Dresses the place; the first time, it also opens the curtain. */
  show: (look: Look, gifts: Gift[]) => Promise<void>;
  /** Takes a part of the screen; what is returned gives it back. */
  hold: (bars: Partial<Bars>) => () => void;
  /** Hassi says something. */
  say: (text: string | null, seconds?: number) => void;
  /** A word at the foot of the screen that goes away by itself. */
  note: (text: string) => void;
  /** What to do when something in the place is touched. */
  onTap: (f: (hit: Hits) => void) => () => void;
  /** What this tree plays. */
  plays: (kept: string) => void;
  /** Set while a tree is being planted, for the page that comes next. */
  planting: { current: Promise<void> | null };
};
const Context = createContext<StageValue | null>(null);
export const useStage = () => useContext(Context)!;

const pick = <T,>(of: T[]) => of[Math.floor(Math.random() * of.length)];

export function Stage({ lang, children }: { lang: Lang; children: ReactNode }) {
  const w = WORDS[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const balloon = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [flat, setFlat] = useState(false);
  const [scene, setScene] = useState<Shown>("waiting");
  const [wide, setWide] = useState(false);
  const [touch, setTouch] = useState(false);
  const [on, setOn] = useState(false);
  const [said, setSaid] = useState<{ text: string; n: number } | null>(null);
  const [noted, setNoted] = useState<{ text: string; n: number } | null>(null);
  const planting = useRef<Promise<void> | null>(null);

  useEffect(() => {
    const m = matchMedia("(min-width: 900px) and (min-aspect-ratio: 1/1), (max-height: 520px) and (min-aspect-ratio: 5/4)");
    const see = () => setWide(m.matches);
    see();
    m.addEventListener("change", see);
    return () => m.removeEventListener("change", see);
  }, []);

  // The place itself: its code comes after the page can already be read.
  useEffect(() => {
    let gone = false;
    let made: World | null = null;
    const coarse = matchMedia("(pointer: coarse)").matches;
    setTouch(coarse);
    void import("@/world/world")
      .then(({ World }) => {
        if (gone) return;
        const kept = Number(sessionStorage.getItem("destello:level") ?? NaN);
        made = new World(canvas.current!, {
          calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
          touch: coarse,
          level: Number.isNaN(kept) ? undefined : kept,
        });
        if (process.env.NODE_ENV === "development") (window as never as { w: World }).w = made;
        setWorld(made);
      })
      .catch(() => {
        if (gone) return;
        setFlat(true);
        setScene("arrived");
      });
    // How much this phone turned out to manage, for the next time the page opens.
    const leave = () => {
      if (made && document.hidden) sessionStorage.setItem("destello:level", String(made.stats.level));
    };
    document.addEventListener("visibilitychange", leave);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", leave);
      made?.dispose();
    };
  }, []);

  useEffect(() => {
    const p = new Player();
    setPlayer(p);
    const see = () => setOn(p.wanted && p.ready);
    const stop = p.watch(see);
    const wake = () => p.wake();
    for (const e of ["click", "touchend", "keydown"]) addEventListener(e, wake, { capture: true, passive: true });
    return () => {
      stop();
      for (const e of ["click", "touchend", "keydown"]) removeEventListener(e, wake, { capture: true });
      p.dispose();
    };
  }, []);

  useEffect(() => {
    if (!world || !player) return;
    world.hear = player.hear;
    world.on.sound = player.ring;
  }, [world, player]);

  // ————— what the pages leave free
  const bars = useRef(new Map<symbol, Partial<Bars>>());
  /** The player of a song from elsewhere, while it is out, and how far in from the left it leaves things. */
  const guest = useRef<HTMLDivElement>(null);
  const beside = useRef(0);
  const lay = useCallback(() => {
    const all: Bars = { top: 0, right: 0, bottom: 0, left: 0 };
    for (const b of bars.current.values()) Object.assign(all, b);
    // It has a corner to itself: nothing goes over it, and it goes over nothing. What is open may leave
    // it no room; then it is up out of the way until there is some again. On a desk there is sky to spare.
    const g = guest.current;
    beside.current = 0;
    if (g && !(wide && innerHeight > 520)) {
      const square = g.dataset.kind === "youtube";
      const across = g.offsetWidth + 24;
      const low = g.offsetTop + g.offsetHeight + 12;
      const free = document.body.offsetHeight - all.bottom;
      const away = !wide && free < low;
      g.toggleAttribute("data-away", away);
      if (wide && square) all.right = Math.max(all.right, across);
      else if (square && !away && free - low < 240) all.left = beside.current = across;
      else if (!square && free - low > 400) all.top += 46;
      else if (!away) all.top = Math.max(all.top, low);
    }
    balloon.current?.toggleAttribute("data-beside", !!beside.current);
    world?.setBars(all);
  }, [world, wide]);
  useEffect(lay, [lay]);
  const hold = useCallback(
    (b: Partial<Bars>) => {
      const id = Symbol();
      bars.current.set(id, b);
      lay();
      return () => {
        bars.current.delete(id);
        lay();
      };
    },
    [lay],
  );

  // ————— words
  const count = useRef(0);
  const hush = useRef(0);
  const say = useCallback((text: string | null, seconds = 3.4) => {
    clearTimeout(hush.current);
    setSaid(text ? { text, n: ++count.current } : null);
    if (text) hush.current = window.setTimeout(() => setSaid(null), seconds * 1000);
  }, []);
  const off = useRef(0);
  const note = useCallback(
    (text: string) => {
      // One thing at a time: they would be read one on top of the other.
      say(null);
      clearTimeout(off.current);
      setNoted({ text, n: ++count.current });
      off.current = window.setTimeout(() => setNoted(null), 2600);
    },
    [say],
  );

  // Hassi's balloon goes wherever its head goes.
  useEffect(() => {
    if (!world) return;
    if (!said) {
      world.on.frame = undefined;
      return;
    }
    const b = balloon.current!;
    const { offsetWidth: bw, offsetHeight: bh } = b;
    world.on.frame = ({ x, y, size }) => {
      const half = bw / 2;
      const at = Math.min(innerWidth - half - 12, Math.max(half + Math.max(12, beside.current), x));
      const up = Math.max(12, y - bh - 14 - size * 0.05);
      b.style.transform = `translate3d(${(at - half).toFixed(1)}px,${up.toFixed(1)}px,0)`;
      b.style.setProperty("--tail", `${Math.min(half - 22, Math.max(22 - half, x - at)).toFixed(1)}px`);
    };
    world.brisk(500);
  }, [world, said]);

  // ————— touches and shakes
  const taps = useRef<((hit: Hits) => void) | null>(null);
  const onTap = useCallback((f: (hit: Hits) => void) => {
    taps.current = f;
    return () => {
      if (taps.current === f) taps.current = null;
    };
  }, []);
  useEffect(() => {
    if (!world) return;
    world.on.shaken = () => say(pick(w.hassi.shaken), 2.4);
    world.on.tap = (hit) => {
      if (hit.kind === "hassi") {
        world.hassi.feel(pick(["poke", "giggle", "love", "spark", "cheeky", "glee"] as const), 1.4, ["happy", 1.6]);
        world.hassi.use(pick(["cheer", "wave", "shy", "cheeks", "wide", "heart"] as const), 1.7);
        world.hassi.hop(1.1);
        world.on.sound?.("hop", 1);
        say(pick(w.hassi.poked), 2.4);
      }
      taps.current?.(hit);
    };
  }, [world, w, say]);

  const moving = useRef(false);
  const listen = useCallback(() => {
    if (!world || moving.current) return;
    moving.current = true;
    const rest = { x: 0, y: 0, z: 0 };
    const side = /iPhone|iPad/.test(navigator.userAgent) ? -1 : 1;
    let hits = 0;
    let since = 0;
    let last = 0;
    addEventListener("devicemotion", (e: DeviceMotionEvent) => {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x === null || g.y === null || g.z === null || document.hidden) return;
      // What changes fast is a shake; what stays is how the phone is held.
      rest.x += (g.x - rest.x) * 0.12;
      rest.y += (g.y - rest.y) * 0.12;
      rest.z += (g.z - rest.z) * 0.12;
      world.tilt((side * rest.x) / 9.8);
      const force = Math.hypot(g.x - rest.x, g.y - rest.y, g.z - rest.z);
      const now = performance.now();
      if (force > 11) {
        hits = now - since < 420 ? hits + 1 : 1;
        since = now;
        if (hits >= 3 && now - last > 650) {
          last = now;
          hits = 0;
          world.shake(Math.min(1.1, force / 22));
          world.on.shaken?.();
          navigator.vibrate?.(30);
        }
      }
    });
  }, [world]);
  useEffect(() => {
    // An iPhone has to be asked first, and only after a touch: the globe's button does it.
    if (typeof DeviceMotionEvent !== "undefined" && !("requestPermission" in DeviceMotionEvent)) listen();
  }, [listen]);
  const stir = () => {
    world?.shake(1);
    say(pick(w.hassi.shaken), 2.4);
    const ask = (globalThis.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
    if (ask)
      void ask().then(
        (r) => r === "granted" && listen(),
        () => undefined,
      );
  };

  // ————— the curtain
  const opened = useRef(false);
  const show = useCallback(
    async (look: Look, gifts: Gift[]) => {
      if (!world) return;
      if (opened.current) {
        world.setLook(look);
        await world.setGifts(gifts);
        return;
      }
      opened.current = true;
      world.setLook(look, true);
      void world.setGifts(gifts, true);
      await new Promise<void>((done) => {
        world.on.ready = () => {
          setScene("shown");
          void world.arrive().then(done);
        };
        void world.open();
      });
      setScene("arrived");
    },
    [world],
  );

  // ————— the music of each tree: a tune of the house, a song its owner brought, or none
  const [music, setMusic] = useState("");
  const [song, setSong] = useState(false);
  const [over, setOver] = useState(false);
  const plays = useCallback(
    (kept: string) => {
      player?.plays(playing(kept));
      setMusic(kept);
      setSong(false);
    },
    [player],
  );
  const { kind } = playing(music);
  const theirs = kind === "youtube" || kind === "spotify";
  useLayoutEffect(() => {
    lay();
    // Asked for where there is no room for it, it is over what is open until one goes back to that.
    setOver(!!guest.current?.hasAttribute("data-away"));
  }, [song, lay]);
  useEffect(() => {
    if (!over) return;
    const go = (e: PointerEvent) => !(e.target as Element).closest(".corner") && setOver(false);
    addEventListener("pointerdown", go, true);
    return () => removeEventListener("pointerdown", go, true);
  }, [over]);
  const sounding = theirs ? song : on;
  const press = () => {
    if (theirs) setSong(!song);
    else player?.toggle(player.ready ? !player.wanted : true);
  };

  const value = useMemo<StageValue>(
    () => ({ lang, w, world, flat, scene, wide, touch, show, hold, say, note, onTap, plays, planting }),
    [lang, w, world, flat, scene, wide, touch, show, hold, say, note, onTap, plays],
  );

  return (
    <Context.Provider value={value}>
      <div className="scene" data-scene={scene} data-flat={flat || undefined}>
        <canvas ref={canvas} role="img" aria-label={w.scene} />
        <div className="veil" />
      </div>
      {children}
      <div className="corner" data-scene={scene}>
        {!flat && (
          <button className="round small" aria-label={w.globe} title={w.globe} onClick={stir}>
            <Globe />
          </button>
        )}
        {kind !== "none" && (
          <button
            className="round small"
            data-theirs={(theirs && !song) || undefined}
            aria-label={theirs ? w.player : w.sound[on ? 1 : 0]}
            title={theirs ? w.player : w.sound[on ? 1 : 0]}
            aria-pressed={sounding}
            onClick={press}
          >
            {sounding ? <Playing /> : <Note size={27} />}
          </button>
        )}
        {theirs && song && <Song kept={music} name={w.player} box={guest} phone={!wide} over={over} />}
      </div>
      <div ref={balloon} className="balloon" data-on={(!!said && !flat) || undefined} aria-live="polite">
        {said && <p key={said.n}>{said.text}</p>}
      </div>
      <div className="note" data-on={!!noted || undefined} role="status">
        {noted && <p key={noted.n}>{noted.text}</p>}
      </div>
    </Context.Provider>
  );
}
