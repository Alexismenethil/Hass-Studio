"use client";
import { useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent, type RefObject } from "react";
import { Arrow, ChatIcon } from "./icon";
import { Mascot, SAYINGS, type MascotHandle } from "./mascot";
import { createLumen, tileSize, type Frame, type Tile } from "./lumen/renderer";
import { cloudinaryUrl, copy, isCloudinary, lines, type Locale } from "@/lib/content";
import { imageSource } from "@/lib/media";
import { after, cancelFrame, nextFrame, restsSlowly } from "@/lib/pace";

/** A picture of the work for the bubble, as uploaded; it is cut to its place here. */
export type LumenTile = Tile;

/** A picture cut to the size of its place on the bubble's sheet, top kept. */
const tileSource = (src: string, tall: boolean, k: number) => {
  const { w, h } = tileSize(tall, k);
  return isCloudinary(src) ? cloudinaryUrl(src, `c_fill,g_north,w_${w},h_${h},q_auto:good,f_auto`) : imageSource(src, w, h);
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** A bit for a letter that is not decoded yet; the same on the server and the client. */
const seedBit = (i: number) => ((i * 7 + 3) % 5 < 2 ? "1" : "0");

/**
 * The title, word by word. Each word rises out of its own window when the page
 * opens; when the reader flies into the bubble the words drift apart towards
 * the edges (--ex, --ey) and pass the camera.
 *
 * The last line is "made digital", set in a dot-matrix monospace: every letter
 * of it stands on a bit (0 or 1) that flickers until the line is decoded,
 * letter by letter, into the words. Flying in, the letters come undone into
 * bits again. The bits are drawn in the letters' own cells, so the line never
 * changes width while it decodes, and each letter carries two coloured copies
 * of itself (data-ch) for the hologram's fringe and the glitch.
 */
/** Rough widths, in em of the title's own size, to place each word's way out. */
const EM_CHAR = 0.44;
const EM_SPACE = 0.26;
/** The digital line is monospace and a size smaller: every character alike. */
const EM_CODE = 0.42;
/** How far past the plain zoom the words part as they pass the camera. */
const PART = 2.2;

function TitleWords({ text }: { text: string }) {
  const rows = lines(text);
  const total = rows.join(" ").split(" ").filter(Boolean).length || 1;
  const coded = rows.length > 1 ? rows.length - 1 : -1;
  const bitsTotal = coded >= 0 ? rows[coded].replace(/\s/g, "").length || 1 : 1;
  let n = 0;
  let b = 0;
  return (
    <>
      {rows.map((row, l) => {
        const words = row.split(" ").filter(Boolean);
        const isCoded = l === coded;
        const cw = isCoded ? EM_CODE : EM_CHAR;
        const space = isCoded ? EM_CODE : EM_SPACE;
        // Each word leaves from where it stands: away from the title's centre, as
        // if the camera flew through the middle of it, so no two words ever touch.
        const widths = words.map((word) => word.length * cw);
        let x = -(widths.reduce((sum, wd) => sum + wd, 0) + space * (words.length - 1)) / 2;
        return (
          <span key={l} className={"lt" + (isCoded ? " lt-bits" : "")}>
            {words.map((word, w) => {
              const i = n++;
              const ex = (x + widths[w] / 2) * PART;
              x += widths[w] + space;
              const ey = (l - (rows.length - 1) / 2) * 0.94 * PART;
              return (
                <Fragment key={w}>
                  <span
                    className="lw"
                    style={
                      {
                        "--wi": i,
                        "--wn": total,
                        "--ex": ex.toFixed(2) + "em",
                        "--ey": ey.toFixed(2) + "em",
                      } as CSSProperties
                    }
                  >
                    <span className="lw-in">
                      {isCoded
                        ? Array.from(word).map((char, c) => {
                            const k = b++;
                            return (
                              <span
                                key={c}
                                className="lb"
                                style={{ "--bt": (k / Math.max(1, bitsTotal - 1)).toFixed(3) } as CSSProperties}
                              >
                                <span className="lb-ch" data-ch={char}>
                                  {char}
                                </span>
                                <span className="lb-bit">{seedBit(k)}</span>
                              </span>
                            );
                          })
                        : word}
                    </span>
                  </span>
                  {w < words.length - 1 && " "}
                </Fragment>
              );
            })}
          </span>
        );
      })}
    </>
  );
}

const IDEAS = {
  es: ["una web para mi cafetería", "una app para mi ciudad", "un sistema para mi negocio", "un juego para mi colegio"],
  en: ["a website for my café", "an app for my city", "a system for my business", "a game for my school"],
};

/**
 * One line to start a conversation: the visitor writes what they want to make,
 * and the contact form opens with it already written. The placeholder types
 * the kinds of things the studio has made, one after another. Hassi takes out
 * its laptop and types along, and cheers when the idea is sent.
 */
function IdeaLine({ locale, pet }: { locale: Locale; pet: RefObject<MascotHandle | null> }) {
  const t = copy[locale];
  const router = useRouter();
  const [value, setValue] = useState("");
  const [hint, setHint] = useState("");
  const [focus, setFocus] = useState(false);
  const away = useRef(0);
  const form = useRef<HTMLFormElement>(null);
  // Where the page was when writing began: a phone's keyboard may push it up.
  const startY = useRef(0);
  const lead = locale === "es" ? "Quiero " : "I want ";
  useEffect(() => () => window.clearTimeout(away.current), []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setHint(lead + IDEAS[locale][0]);
      return;
    }
    // A phone has room for the idea but not for "I want" in front of it.
    const narrow = window.matchMedia("(max-width: 480px)").matches;
    const say = (i: number) => {
      const idea = IDEAS[locale][i];
      return narrow ? idea[0].toUpperCase() + idea.slice(1) : lead + idea;
    };
    const start = narrow ? 0 : lead.length;
    let idea = 0;
    let char = 0;
    let deleting = false;
    // Each letter comes in the shared frame (lib/pace), written at once: on a
    // phone the line is then typed in the bubble's own frames. Erasing keeps
    // its speed by taking as many letters as the time since the last one allows.
    const write = (line: string) => flushSync(() => setHint(line));
    let stop = () => {};
    let at = 0;
    let owed = 0;
    const tick = () => {
      const full = say(idea);
      const now = performance.now();
      if (!deleting) {
        char = Math.min(full.length, char + 1);
        write(full.slice(0, char) + "▍");
        if (char === full.length) {
          deleting = true;
          at = now + 2200;
          owed = 0;
          stop = after(2200, tick);
          return;
        }
        stop = after(42 + Math.random() * 50, tick);
      } else {
        owed += Math.max(0, now - at) / 22;
        const n = Math.max(1, Math.floor(owed));
        owed = Math.max(0, owed - n);
        char = Math.max(start, char - n);
        at = now;
        write(full.slice(0, char) + "▍");
        if (char === start) {
          deleting = false;
          idea = (idea + 1) % IDEAS[locale].length;
          stop = after(380, tick);
          return;
        }
        stop = after(22, tick);
      }
    };
    // It types only while the line is on screen.
    let running = false;
    let first = true;
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === running) return;
      running = entry.isIntersecting;
      stop();
      if (running) stop = after(first ? 2400 : 500, tick);
      first = false;
    });
    if (form.current) seen.observe(form.current);
    return () => {
      seen.disconnect();
      stop();
    };
  }, [lead, locale]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const idea = value.trim();
    try {
      if (idea) sessionStorage.setItem("hass-idea", idea);
    } catch {
      /* Private mode: the form simply opens empty. */
    }
    const go = () => router.push("/" + locale + "/contact");
    const p = pet.current;
    if (!p || !idea || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    // A moment for Hassi to cheer before the page turns.
    window.clearTimeout(away.current);
    p.cheer(1100);
    p.feel("love", 1100);
    p.burst("hearts", 6);
    window.setTimeout(go, 520);
  };

  return (
    <form ref={form} className={"idea" + (focus ? " is-focus" : "")} onSubmit={submit}>
      <span className="idea-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path
            d="M12 2.5c.5 4.6 2.9 7 7.5 7.5-4.6.5-7 2.9-7.5 7.5-.5-4.6-2.9-7-7.5-7.5 4.6-.5 7-2.9 7.5-7.5Z"
            fill="currentColor"
          />
        </svg>
      </span>
      <label className="sr-only" htmlFor="idea">
        {locale === "es" ? "Cuéntame tu idea" : "Tell me your idea"}
      </label>
      <input
        id="idea"
        name="idea"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          pet.current?.key();
          pet.current?.react(e.target.value);
        }}
        onFocus={() => {
          setFocus(true);
          startY.current = window.scrollY;
          // While it is written in, the opening holds still (see HeroLumen).
          form.current?.closest(".lumen")?.classList.add("is-writing");
          window.clearTimeout(away.current);
          pet.current?.laptop(true);
          pet.current?.rest("listen");
          router.prefetch("/" + locale + "/contact");
        }}
        onBlur={() => {
          setFocus(false);
          form.current?.closest(".lumen")?.classList.remove("is-writing");
          // Put back what the keyboard moved, but not a scroll of the reader's own.
          const moved = window.scrollY - startY.current;
          if (moved > 16 && moved < 420)
            window.scrollTo({
              top: startY.current,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
            });
          pet.current?.rest("idle");
          away.current = window.setTimeout(() => pet.current?.laptop(false), 1400);
        }}
        placeholder={focus ? lead + "…" : hint}
        autoComplete="off"
        maxLength={300}
      />
      <button type="submit" aria-label={t.talk}>
        <span>{t.talk}</span>
        <ChatIcon />
      </button>
    </form>
  );
}


/**
 * The opening: a bubble papered with the studio's work, the title in its quiet
 * middle, Hassi beside it, and one line to start a conversation.
 *
 * The bubble never stands still: it turns sideways on its own, faster towards
 * wherever the pointer is (a finger or a mouse can also throw it round), and a
 * touch on the paper sends a ring through it. Hassi, the studio's mascot, pops
 * in once the bubble has opened and waves; it watches the pointer, reacts when
 * it is poked or thrown, and types along when an idea is written. The
 * bubble opens like a ripple from the middle while the title's words rise out
 * of their windows and its last line is decoded out of bits; now and then the
 * line and the picture glitch together, and Hassi's eyes turn to pixels.
 * Scrolling flies into the bubble: the pictures grow and part, the paper
 * turns, the last line comes undone into bits, the words drift past and
 * everything goes on into the light.
 *
 * The bubble is one WebGL pass (components/lumen). The copy above it is HTML,
 * and its scroll motion is CSS on the section's own view timeline.
 */
export function HeroLumen({ tiles, title, locale }: { tiles: LumenTile[]; title: string; locale: Locale }) {
  const t = copy[locale];
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const petBox = useRef<HTMLDivElement>(null);
  const pet = useRef<MascotHandle>(null);
  const knocked = useRef<((x: number, y: number) => void) | null>(null);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const box = petBox.current;
    if (!el || !cv || !box) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    // With no pointer to follow, Hassi's float and the sway of the digital line
    // are always the same: on a touch screen the CSS does them on its own (see
    // pet-hover and holo-sway), with nothing to work out here in every frame.
    const byItself = restsSlowly();
    const words = SAYINGS[locale];
    const line = el.querySelector<HTMLElement>(".lt-bits");
    const heading = el.querySelector<HTMLElement>(".lumen-title");

    // The decoded line: one record per letter, written into directly.
    const letters = Array.from(el.querySelectorAll<HTMLElement>(".lumen-title .lb")).map((node) => ({
      node,
      bit: node.querySelector(".lb-bit")?.firstChild as Text | null,
      on: false,
      lockAt: Infinity,
      next: 0,
      glitchUntil: 0,
    }));
    const setOn = (letter: (typeof letters)[number], on: boolean) => {
      if (letter.on === on) return;
      letter.on = on;
      letter.node.classList.toggle("is-on", on);
    };
    if (calm) letters.forEach((letter) => setOn(letter, true));

    // A phone-sized screen gets the lighter sheet (see lumen/renderer).
    const sheet = !fine && Math.min(screen.width, screen.height) < 600 ? 0.75 : 1;
    const lumen = createLumen(cv, sheet, () => {
      // The phone took the GPU away and has given it back: the bubble returns.
      if (!calm) cv.animate?.({ opacity: [0, 1] }, { duration: 700, easing: "ease-out" });
      arrived();
    });
    const plain = () => {
      el.classList.add("no-gl", "is-in");
      letters.forEach((letter) => setOn(letter, true));
      // Without the shader Hassi simply floats beside the title.
      pet.current?.float(true);
    };
    if (!lumen) {
      plain();
      return;
    }

    let disposed = false;
    let W = 1;
    let H = 1;
    const portrait = () => W / H < 0.9;

    // What the bubble may cost. A device that keeps missing frames steps down,
    // never back up: fewer pixels, then one look instead of three (the prism
    // goes), then fewer pixels again. A modest phone starts on one look.
    const STEPS: { scale: number; looks: 1 | 3 }[] = [
      { scale: 1, looks: 3 },
      { scale: 0.8, looks: 3 },
      { scale: 0.8, looks: 1 },
      { scale: 0.64, looks: 1 },
    ];
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const modest = !fine && !ios && ((navigator.hardwareConcurrency || 8) <= 4 || memory <= 4);
    let level = modest ? 2 : 0;
    lumen.looks(STEPS[level].looks);

    // Hassi's place: its own spot in the middle of the copy (see .lumen-spot),
    // or, on a screen too short for that, beside the title's last line.
    const spot = el.querySelector<HTMLElement>(".lumen-spot");
    const home = { x: 1, y: -0.2, r: 0.2, spot: false };
    const placeHome = () => {
      const sb = spot?.getBoundingClientRect();
      home.spot = !!sb && sb.height > 40;
      if (sb && home.spot) {
        const cb = cv.getBoundingClientRect();
        const r = sb.height / 2;
        home.x = ((sb.left + sb.width / 2 - cb.left - W / 2) / H) * 2;
        home.y = (-(sb.top + sb.height / 2 - cb.top - H / 2) / H) * 2;
        home.r = (r / H) * 2;
        box.style.setProperty("--ps", (r * 2).toFixed(1) + "px");
        return;
      }
      if (!heading) return;
      const tb = heading.getBoundingClientRect();
      const cb = cv.getBoundingClientRect();
      const top = tb.top - cb.top;
      const bottom = tb.bottom - cb.top;
      const room = W - (tb.right - cb.left);
      let r: number;
      let cx: number;
      let cy: number;
      if (!portrait() && room > 160) {
        r = Math.max(54, Math.min(H * 0.115, (room - 40) / 2.3, 126));
        cx = Math.min(W - r - 28, W - room + r + Math.max(10, (room - 2 * r - 28) * 0.22));
        cy = top + (bottom - top) * 0.68;
      } else {
        r = Math.max(46, Math.min(W * 0.16, H * 0.085, 82));
        cx = Math.min(W - r - 18, W * 0.68);
        cy = Math.max(96 + r, top - r - 16);
      }
      home.x = ((cx - W / 2) / H) * 2;
      home.y = (-(cy - H / 2) / H) * 2;
      home.r = (r / H) * 2;
      box.style.setProperty("--ps", (r * 2).toFixed(1) + "px");
    };
    const size = () => {
      const rect = cv.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, fine ? 1.75 : 1.5) * STEPS[level].scale;
      lumen.resize(Math.round(W * dpr), Math.round(H * dpr));
      placeHome();
    };
    size();
    // Resizing clears the canvas (an opaque one goes black), so it is only done
    // inside a frame, just before it is drawn again.
    let resizing = false;
    const sizes = new ResizeObserver(() => {
      moved = true;
      resizing = true;
      schedule();
    });
    sizes.observe(cv);
    // The title's box settles once its fonts have arrived.
    document.fonts?.ready.then(() => {
      if (disposed) return;
      placeHome();
      schedule();
    });

    // The opening starts once the pictures are on the sheet, or soon anyway.
    let introAt = -1;
    const open = () => {
      if (introAt >= 0 || disposed) return;
      introAt = performance.now();
      el.classList.add("is-in");
      // The decoding runs left to right, a little unevenly, after the words rise.
      letters.forEach((letter, i) => {
        letter.lockAt = introAt + 1250 + i * 85 + Math.random() * 160;
      });
    };
    const late = window.setTimeout(open, 2600);
    const arrived = () => {
      if (disposed) return;
      if (lumen.failed()) {
        // This GPU cannot build the bubble: the opening does without it.
        disposed = true;
        cancelFrame(draw);
        sizes.disconnect();
        window.clearTimeout(late);
        box.removeAttribute("style");
        pet.current?.pause(false);
        plain();
        return;
      }
      el.classList.add("is-ready");
      open();
      schedule();
    };
    lumen.setTiles(tiles.map((tile) => ({ ...tile, src: tileSource(tile.src, tile.tall, sheet) }))).then(arrived);

    // The glitch: now and then (and when the paper is touched) the picture
    // tears into bands, the digital line slips and splits into its colours,
    // and a few letters fall back into bits, for a few frames.
    const glitch = { start: 0, until: 0, power: 0, next: 0, at: performance.now() + 7000, on: false };
    const glitchNow = (power: number, ms: number) => {
      if (calm) return;
      const now = performance.now();
      glitch.start = now;
      glitch.until = now + ms;
      glitch.power = power;
      glitch.next = 0;
      if (power > 0.6) pet.current?.feel("pixel", ms + 180);
      schedule();
    };
    const SLIPS = ["--gx", "--gj", "--gr", "--gt", "--gb"];
    const shake = (power: number, now: number) => {
      letters.forEach((letter) => {
        const s = letter.node.style;
        if (Math.random() < 0.12 + 0.4 * power) {
          const top = Math.random() * 70;
          s.setProperty("--gx", ((Math.random() - 0.5) * 0.26 * power).toFixed(3) + "em");
          s.setProperty("--gj", ((Math.random() - 0.5) * 0.09 * power).toFixed(3) + "em");
          s.setProperty("--gr", (0.03 + Math.random() * 0.1 * power).toFixed(3) + "em");
          s.setProperty("--gt", top.toFixed(0) + "%");
          s.setProperty("--gb", (Math.random() * (88 - top)).toFixed(0) + "%");
          if (Math.random() < 0.3 * power) letter.glitchUntil = now + 60 + Math.random() * 120;
        } else SLIPS.forEach((v) => s.removeProperty(v));
      });
    };
    const settle = () => letters.forEach((letter) => SLIPS.forEach((v) => letter.node.style.removeProperty(v)));

    // Hassi: how much of it is there, and where it is on the canvas.
    let petW = 0;
    let petVisible: boolean | null = null;
    let petShown = false;
    let flown = false;
    let deep = false;
    let backAt = 0;
    const petPx = { x: 0, y: 0 };
    let petWas = "";
    const lean = { x: 0, y: 0 };

    // The pointer: where it is steers the turn; a drag (or a finger thrown
    // sideways) spins the bubble and lets it coast back; a tap on the paper
    // sends a ring through it, and Hassi turns to look.
    const pointer = { x: 0, y: 0, nx: 0, active: false };
    const parallax = { x: 0, y: 0 };
    const holo = { x: 0, y: 0, sx: "", sy: "" };
    const drag = { id: -1, x: 0, last: 0, push: 0 };
    const tap = { id: -1, x: 0, y: 0, at: 0 };
    const ripple = { x: 0, y: 0, at: -1e9 };
    const place = (e: PointerEvent) => {
      const rect = cv.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left - W / 2) / H) * 2;
      pointer.y = (-(e.clientY - rect.top - H / 2) / H) * 2;
      pointer.nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / W - 0.5) * 2));
    };
    const ring = (x: number, y: number) => {
      const rect = cv.getBoundingClientRect();
      ripple.x = ((x - rect.left - W / 2) / H) * 2;
      ripple.y = (-(y - rect.top - H / 2) / H) * 2;
      ripple.at = performance.now();
      schedule();
      return rect;
    };
    // Hassi knocking on the glass sends a ring through the paper too.
    knocked.current = calm ? null : ring;
    const touched = (x: number, y: number) => {
      const rect = ring(x, y);
      glitchNow(0.42, 200);
      const p = pet.current;
      if (p && petW > 0.5) {
        p.look((x - rect.left - petPx.x) / 140, (y - rect.top - petPx.y) / 140);
        p.feel("wow", 420, ["happy", 900]);
        if (Math.random() < 0.35) p.say(words.ooh, 1100);
      }
    };
    const move = (e: PointerEvent) => {
      if (drag.id === e.pointerId) {
        const now = performance.now();
        const dx = e.clientX - drag.x;
        drag.x = e.clientX;
        // Paper units per second, from the finger's own speed.
        const dt = Math.max(8, now - drag.last) / 1000;
        drag.last = now;
        drag.push = Math.max(-2.4, Math.min(2.4, (-dx / H) * 2 / dt * 0.55));
      }
      if (e.pointerType !== "mouse") return;
      place(e);
      pointer.active = true;
    };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, form")) return;
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.last = performance.now();
      drag.push = 0;
      tap.id = e.pointerId;
      tap.x = e.clientX;
      tap.y = e.clientY;
      tap.at = performance.now();
    };
    const up = (e: PointerEvent) => {
      if (drag.id === e.pointerId) drag.id = -1;
      if (tap.id !== e.pointerId) return;
      tap.id = -1;
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.at < 500) {
        touched(e.clientX, e.clientY);
      }
    };
    const cancel = (e: PointerEvent) => {
      if (drag.id === e.pointerId) drag.id = -1;
      if (tap.id === e.pointerId) tap.id = -1;
    };
    const leave = () => {
      pointer.active = false;
      pointer.nx = 0;
    };
    if (!calm) {
      el.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("pointerdown", down, { passive: true });
      window.addEventListener("pointerup", up, { passive: true });
      window.addEventListener("pointercancel", cancel, { passive: true });
      el.addEventListener("pointerleave", leave);
    }

    // Where the section is on the screen, read again only once something has
    // moved: asking in every frame has the browser lay the page out for it.
    let moved = true;
    let top = 0;
    let travel = 1;
    const resized = () => {
      moved = true;
      if (visible) schedule();
    };
    window.addEventListener("resize", resized);

    // Only draw while the opening is on screen and the tab is visible.
    let visible = true;
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    });
    seen.observe(el);
    const wake = () => {
      if (!document.hidden) schedule();
    };
    document.addEventListener("visibilitychange", wake);

    let frame = 0;
    let last = performance.now();
    let clock = 0;
    let dive = 0;
    let held = -1;
    // The frame budget, judged over windows of a second and a half once the
    // opening has settled in.
    const budget = { from: 0, frames: 0, late: 0 };
    // Whether the frame being drawn was asked for at the resting pace (thirty a
    // second on a phone, see lib/pace), and the pace of the one before it.
    let paced = false;
    let pacedWas = false;
    let scrollAt = 0;
    // The sideways turn: a resting speed, the pointer's steer, a thrown spin.
    let turn = 0;
    let speed = 0.06;
    let spin = 0;
    let spunAt = 0;
    // After a glitch it may well look round at the title: did you see that?
    let wonderAt = 0;

    const draw = (now: number) => {
      frame = 0;
      if (disposed) return;
      const raw = (now - last) / 1000;
      const dt = Math.min(0.05, raw);
      last = now;
      if (!calm) clock += dt;
      if (resizing) {
        resizing = false;
        size();
      }

      // Scroll: how far into the bubble the reader has flown.
      if (moved) {
        moved = false;
        const rect = el.getBoundingClientRect();
        top = rect.top;
        travel = Math.max(1, rect.height - window.innerHeight);
      }
      // With reduced motion the bubble stays still and the page simply scrolls on.
      // While an idea is being written it holds where it was: a phone's
      // keyboard pushes the page up, and that is not the reader flying in.
      const into = calm ? 0 : clamp01(-top / travel);
      if (!el.classList.contains("is-writing")) held = -1;
      else if (held < 0) held = into;
      const progress = held >= 0 ? held : into;
      dive += (progress - dive) * (calm ? 1 : Math.min(1, dt * 9));
      // The title stays with the reader the whole way in; the light comes up in
      // the second half, and the words pass the camera at the very end (CSS).
      const fly = smooth(0, 0.8, dive);
      const light = smooth(0.42, 0.92, dive);

      const intro = calm ? 1 : introAt < 0 ? 0 : easeOut((now - introAt) / 2400);
      const tall = portrait();
      const aspect = W / H;

      // Thrown round hard, the bubble takes Hassi by surprise.
      if (Math.abs(spin) > 1.15 && now > spunAt && petShown && pet.current?.free()) {
        spunAt = now + 14000;
        pet.current.feel("wow", 600, ["giggle", 1100]);
        pet.current.kick(2.6);
        pet.current.look(spin > 0 ? -1 : 1, 0);
        pet.current.say(words.whoa[(Math.random() * words.whoa.length) | 0], 1500);
      }

      // The turn: it always drifts right to left, quickens towards the side the
      // pointer is on (and reverses at the far left), and carries a throw.
      if (!calm) {
        const steer = pointer.active ? pointer.nx : 0;
        const target = (tall ? 0.075 : 0.06) + steer * 0.13;
        speed += (target - speed) * Math.min(1, dt * 1.6);
        if (drag.id >= 0) spin += (drag.push - spin) * Math.min(1, dt * 14);
        else spin *= Math.exp(-dt * 1.9);
        drag.push *= Math.exp(-dt * 10);
        turn += (speed + spin) * dt * (0.25 + 0.75 * intro);
      }

      if (pointer.active) {
        parallax.x += (pointer.x * 0.05 - parallax.x) * Math.min(1, dt * 2);
        parallax.y += (pointer.y * 0.04 - parallax.y) * Math.min(1, dt * 2);
      }

      // Hassi pops in once the bubble has opened, floats beside the title,
      // leans a little towards the pointer and fades as the reader flies in.
      const appear = calm ? 1 : introAt < 0 ? 0 : clamp01((now - introAt - 1500) / 450);
      const petTarget = appear * (1 - smooth(0.03, 0.2, dive));
      petW += (petTarget - petW) * (calm ? 1 : Math.min(1, dt * 7));
      const p = pet.current;
      if (p && !petShown && petW > 0.4) {
        petShown = true;
        p.kick(3.2);
        // In its own place it greets the reader face to face; beside the
        // title it looks at the words.
        if (home.spot) p.look(0, 0.1);
        else p.look(tall ? -0.3 : -1, tall ? 1 : 0.1);
        p.feel("wow", 450, ["happy", 1200]);
        let greeted = false;
        try {
          greeted = !!sessionStorage.getItem("hass-hassi");
          sessionStorage.setItem("hass-hassi", "1");
        } catch {
          /* Without storage it simply says hello every time. */
        }
        // It always waves; the first time in a visit it also says who it is.
        window.setTimeout(() => {
          if (disposed) return;
          p.wave(1500);
          if (!greeted) p.greet(2600);
          else {
            // Back from a project's page, it asks about it.
            let seen = "";
            try {
              seen = sessionStorage.getItem("hass-seen") ?? "";
              sessionStorage.removeItem("hass-seen");
            } catch {
              /* Then it does not know, and just waves. */
            }
            if (seen) p.say(words.liked(seen), 2800);
          }
          // Then a glance down at the line to write in: your turn.
          if (home.spot)
            window.setTimeout(() => {
              if (!disposed && petW > 0.5 && !el.classList.contains("is-writing")) p.look(0, 1);
            }, greeted ? 1900 : 3200);
        }, 650);
        // A while later, with nothing written yet, it asks for the idea: once
        // it is free, never over something the visitor is doing with it.
        let tries = 0;
        const nudge = () => {
          const idea = el.querySelector<HTMLInputElement>("#idea");
          if (disposed || el.classList.contains("is-writing") || idea?.value) return;
          if (petW < 0.5 || dive > 0.02 || !p.free()) {
            if (++tries < 14) window.setTimeout(nudge, 1500);
            return;
          }
          p.look(0, 1);
          p.feel("happy", 1300);
          p.say(words.nudge, 3200);
        };
        window.setTimeout(nudge, 21000);
      }
      // Flying in, it watches where the reader is going; back from deep in
      // the bubble, it waves hello again.
      if (p && petShown && !calm) {
        if (!flown && dive > 0.012) {
          flown = true;
          p.feel("wow", 700);
          p.look(0, 1);
        } else if (flown && dive < 0.004) {
          flown = false;
          if (deep && now > backAt) {
            backAt = now + 20000;
            p.wave(1400);
            p.feel("happy", 1300);
            p.say(words.back, 1700);
          }
          deep = false;
        }
        if (dive > 0.6) deep = true;
      }
      const leanTo = (v: number, from: number) =>
        pointer.active ? Math.max(-0.07, Math.min(0.07, (v - from) * 0.05)) : 0;
      lean.x += (leanTo(pointer.x, home.x) - lean.x) * Math.min(1, dt * 2);
      lean.y += (leanTo(pointer.y, home.y) - lean.y) * Math.min(1, dt * 2);
      const floats = !calm && !byItself;
      const px = home.x + lean.x + (floats ? Math.sin(clock * 0.8) * 0.01 : 0);
      const py = home.y + lean.y + (floats ? Math.sin(clock * 1.55) * 0.016 : 0);
      petPx.x = W / 2 + (px * H) / 2;
      petPx.y = H / 2 - (py * H) / 2;
      const petAt =
        "translate3d(" + petPx.x.toFixed(1) + "px," + petPx.y.toFixed(1) + "px,0) translate(-50%,-50%) scale(" +
        petW.toFixed(3) + ")";
      if (petAt !== petWas) box.style.transform = petWas = petAt;
      const petOn = petW > 0.02;
      if (petOn !== petVisible) {
        petVisible = petOn;
        box.style.visibility = petOn ? "visible" : "hidden";
        p?.pause(!petOn);
      }

      // The glitch, on its own clock and once the line has been decoded.
      let glitchLevel = 0;
      if (!calm && line) {
        const decoded = dive < 0.02 && intro > 0.98 && letters.every((l) => now >= l.lockAt);
        if (decoded && now > glitch.at && now > glitch.until) {
          glitch.at = now + 6500 + Math.random() * 5500;
          glitchNow(0.75 + Math.random() * 0.25, 360 + Math.random() * 320);
          if (Math.random() < 0.3) wonderAt = glitch.until + 260;
        }
        if (wonderAt && now > wonderAt) {
          wonderAt = 0;
          if (p?.free()) {
            p.look(0, 1);
            p.feel("curious", 1300, ["happy", 600]);
            if (Math.random() < 0.6) p.say(words.glitch[(Math.random() * words.glitch.length) | 0], 1500);
          }
        }
        if (now < glitch.until) {
          const k = (now - glitch.start) / Math.max(1, glitch.until - glitch.start);
          const flick = Math.abs(Math.sin(Math.floor(now / 38) * 12.9898) * 43758.5453) % 1;
          glitchLevel = glitch.power * (flick > 0.3 ? 1 : 0.2) * (1 - 0.5 * k);
          if (now >= glitch.next) {
            glitch.next = now + 40 + Math.random() * 45;
            shake(glitch.power, now);
          }
          if (!glitch.on) {
            glitch.on = true;
            line.classList.add("is-glitch");
          }
        } else if (glitch.on) {
          glitch.on = false;
          line.classList.remove("is-glitch");
          settle();
        }
        // The digital line floats like a hologram: it turns towards the
        // pointer, or sways while there is none, and its fringe follows.
        if (!byItself) {
          const hx = pointer.active ? pointer.nx : Math.sin(clock * 0.35) * 0.45;
          const hy = pointer.active ? Math.max(-1, Math.min(1, pointer.y)) : Math.sin(clock * 0.27 + 1) * 0.3;
          holo.x += (hx - holo.x) * Math.min(1, dt * 3);
          holo.y += (hy - holo.y) * Math.min(1, dt * 3);
          // Written only when it moves by a visible step: each write restyles the line.
          const hxs = holo.x.toFixed(2);
          const hys = holo.y.toFixed(2);
          if (hxs !== holo.sx) line.style.setProperty("--hx", (holo.sx = hxs));
          if (hys !== holo.sy) line.style.setProperty("--hy", (holo.sy = hys));
        }
      }

      const baseCurve = tall ? 1.1 : 1.32;
      const baseZoom = tall ? 1.18 : 1;
      const rippleAge = (now - ripple.at) / 1000;
      // The clearing in the paper goes where Hassi goes, and grows as it comes close.
      const at = p?.place();
      const f: Frame = {
        time: clock,
        intro,
        curve: baseCurve * (0.35 + 0.65 * intro) + fly * 1.1,
        zoom: baseZoom * (1 + 0.85 * (1 - intro)) * (1 - 0.5 * fly),
        pan: [turn + parallax.x + fly * 0.35, Math.sin(clock * 0.07) * 0.06 + parallax.y - fly * 0.6],
        twist: fly * 0.3,
        card: tall ? 0.6 : 0.52,
        squash: tall ? 1.2 : Math.min(1, 1.3 / aspect),
        aber: tall ? 1.1 : 1.4,
        dive: fly,
        light,
        clear: (tall ? 0.9 : 0.98) * (1 + fly * 0.35),
        clearShape: tall ? [0.95, 1.55] : [0.56, 1.2],
        lens: [0, 0, 0, 0],
        lensSquash: [1, 1],
        glitch: glitchLevel,
        ripple: rippleAge >= 0 && rippleAge < 2.6 ? [ripple.x, ripple.y, rippleAge, 1] : [0, 0, 0, 0],
        spot: [px + ((at?.x ?? 0) / H) * 2, py, home.r * petW * (at?.size ?? 1)],
      };
      lumen.render(f);

      // The bits. Flying in undoes the line from its end; otherwise each letter
      // locks at its own moment, and in a glitch a few slip back for a breath.
      if (!calm && letters.length) {
        const undone = Math.round(smooth(0.1, 0.46, dive) * letters.length);
        letters.forEach((letter, i) => {
          const keep = now >= letter.lockAt && now >= letter.glitchUntil && i < letters.length - undone;
          setOn(letter, keep);
          if (!keep && now >= letter.next && letter.bit) {
            letter.bit.data = Math.random() < 0.5 ? "0" : "1";
            letter.next = now + 55 + Math.random() * 70;
          }
        });
      }

      // A device that cannot keep up steps down. Frames that come late (under
      // about 40 a second, or under 22 at the resting pace) are counted once the
      // opening has settled in; the first frame after a change of pace is not.
      if (!calm && introAt >= 0 && now - introAt > 900 && level < STEPS.length - 1) {
        if (!budget.from) budget.from = now;
        if (paced === pacedWas) {
          budget.frames++;
          if (raw > (paced ? 0.045 : 0.025)) budget.late++;
        }
        if (now - budget.from > 1500) {
          if (budget.frames >= 12 && budget.late / budget.frames > 0.3) {
            level++;
            lumen.looks(STEPS[level].looks);
            resizing = true;
          }
          budget.from = now;
          budget.frames = 0;
          budget.late = 0;
        }
      }

      const still = calm && introAt >= 0 && Math.abs(progress - dive) < 0.001;
      // Straight on to the next frame: dt is then the true time between frames.
      // It is wanted at once while anything quick goes on (the opening, a
      // scroll, a drag or a throw, a ring, a glitch, Hassi coming or going);
      // otherwise a phone waits for its resting pace.
      if (visible && !document.hidden && !still) {
        const quick =
          (introAt >= 0 && now - introAt < 4200) ||
          now - scrollAt < 180 ||
          Math.abs(progress - dive) > 0.0005 ||
          drag.id >= 0 ||
          Math.abs(spin) > 0.004 ||
          pointer.active ||
          now < glitch.until + 80 ||
          (rippleAge >= 0 && rippleAge < 2.6) ||
          Math.abs(petTarget - petW) > 0.003;
        pacedWas = paced;
        paced = !quick && restsSlowly();
        frame = 1;
        nextFrame(draw, quick);
      }
    };
    const schedule = () => {
      if (disposed) return;
      if (!frame) {
        last = performance.now();
        budget.from = 0;
        budget.frames = 0;
        budget.late = 0;
      }
      pacedWas = paced;
      paced = false;
      frame = 1;
      nextFrame(draw, true);
    };
    // An opening scrolled out of sight is not drawn: it is woken when it comes
    // back into view.
    const scrolled = () => {
      scrollAt = performance.now();
      moved = true;
      if (visible) schedule();
    };
    window.addEventListener("scroll", scrolled, { passive: true });
    schedule();

    return () => {
      disposed = true;
      cancelFrame(draw);
      window.clearTimeout(late);
      sizes.disconnect();
      seen.disconnect();
      settle();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("scroll", scrolled);
      window.removeEventListener("resize", resized);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", leave);
      lumen.dispose();
    };
  }, [tiles, locale]);

  return (
    <section ref={root} className="lumen" aria-label={title.replace(/\n/g, " ")}>
      <div className="lumen-stage">
        <canvas ref={canvas} className="lumen-gl" aria-hidden="true" />
        <div className="lumen-copy">
          <h1 className="lumen-title">
            <span className="sr-only">{title.replace(/\n/g, " ")}</span>
            <span className="lumen-ink" aria-hidden="true">
              <TitleWords text={title} />
            </span>
          </h1>
          <div className="lumen-idea">
            <IdeaLine locale={locale} pet={pet} />
          </div>
          <div className="lumen-spot" aria-hidden="true" />
        </div>
        <div ref={petBox} className="lumen-pet">
          <Mascot
            ref={pet}
            locale={locale}
            bob={false}
            side="center"
            notes={SAYINGS[locale].notes}
            stage
            onKnock={(x, y) => knocked.current?.(x, y)}
          />
        </div>
        <a className="lumen-go" href="#work" aria-label={t.selectedWork}>
          <i>
            {/* The bob moves this box, not the drawing: an SVG cannot be moved by
                the compositor, and would ask the page for a frame each time. */}
            <b>
              <Arrow className="arrow-down" />
            </b>
          </i>
        </a>
      </div>
    </section>
  );
}
