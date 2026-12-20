"use client";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Arrow } from "./icon";
import { createLumen, type Frame, type Tile } from "./lumen/renderer";
import { copy, lines, type Locale } from "@/lib/content";

export type LumenTile = Tile;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** A bit for a letter that is not decoded yet; the same on the server and the client. */
const seedBit = (i: number) => ((i * 7 + 3) % 5 < 2 ? "1" : "0");
/** Letters too narrow for a full-size bit: theirs is drawn smaller so bits never overlap. */
const THIN = new Set(Array.from("ijlrtfíìïI1.,;:!'’|"));

/**
 * The title, word by word. Each word rises out of its own window when the page
 * opens; when the reader flies into the bubble the words drift apart towards
 * the edges (--ex, --ey) and pass the camera.
 *
 * The last line is "made digital": every letter of it stands on a bit (0 or 1)
 * that flickers until the line is decoded, letter by letter, into the words.
 * Flying in, the letters come undone into bits again. The bits are drawn over
 * the letters' own boxes, so the line never changes width while it decodes.
 */
/** Rough widths, in em of the title's own size, to place each word's way out. */
const EM_CHAR = 0.44;
const EM_SPACE = 0.26;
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
        // Each word leaves from where it stands: away from the title's centre, as
        // if the camera flew through the middle of it, so no two words ever touch.
        const widths = words.map((word) => word.length * EM_CHAR);
        let x = -(widths.reduce((sum, wd) => sum + wd, 0) + EM_SPACE * (words.length - 1)) / 2;
        return (
          <span key={l} className={"lt" + (isCoded ? " lt-bits italic" : "")}>
            {words.map((word, w) => {
              const i = n++;
              const ex = (x + widths[w] / 2) * PART;
              x += widths[w] + EM_SPACE;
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
                                className={THIN.has(char) ? "lb is-thin" : "lb"}
                                style={{ "--bt": (k / Math.max(1, bitsTotal - 1)).toFixed(3) } as CSSProperties}
                              >
                                <span className="lb-ch">{char}</span>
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
 * the kinds of things the studio has made, one after another.
 */
function IdeaLine({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const router = useRouter();
  const [value, setValue] = useState("");
  const [hint, setHint] = useState("");
  const [focus, setFocus] = useState(false);
  const lead = locale === "es" ? "Quiero " : "I want ";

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
    let timer = 0;
    const tick = () => {
      const full = say(idea);
      if (!deleting) {
        char = Math.min(full.length, char + 1);
        setHint(full.slice(0, char) + "▍");
        if (char === full.length) {
          deleting = true;
          timer = window.setTimeout(tick, 2200);
          return;
        }
        timer = window.setTimeout(tick, 42 + Math.random() * 50);
      } else {
        char = Math.max(start, char - 1);
        setHint(full.slice(0, char) + "▍");
        if (char === start) {
          deleting = false;
          idea = (idea + 1) % IDEAS[locale].length;
          timer = window.setTimeout(tick, 380);
          return;
        }
        timer = window.setTimeout(tick, 22);
      }
    };
    timer = window.setTimeout(tick, 2400);
    return () => window.clearTimeout(timer);
  }, [lead, locale]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const idea = value.trim();
    try {
      if (idea) sessionStorage.setItem("hass-idea", idea);
    } catch {
      /* Private mode: the form simply opens empty. */
    }
    router.push("/" + locale + "/contact");
  };

  return (
    <form className={"idea" + (focus ? " is-focus" : "")} onSubmit={submit}>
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
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        placeholder={focus ? lead + "…" : hint}
        autoComplete="off"
        maxLength={300}
      />
      <button type="submit" aria-label={t.talk}>
        <span>{t.talk}</span>
        <Arrow diagonal />
      </button>
    </form>
  );
}

/**
 * The opening: a bubble papered with the studio's work, the title in its quiet
 * middle, and one line to start a conversation.
 *
 * The bubble never stands still: it turns sideways on its own, faster towards
 * wherever the pointer is (a finger or a mouse can also throw it round), and a
 * glass lens magnifies what is under the pointer. It opens like a ripple from
 * the middle while the title's words rise out of their windows and its last
 * line is decoded out of bits. Scrolling flies into the bubble: the pictures
 * grow and part, the paper turns, the last line comes undone into bits, the
 * words drift past and everything goes on into the light.
 *
 * The bubble is one WebGL pass (components/lumen). The copy above it is HTML,
 * and its scroll motion is CSS on the section's own view timeline.
 */
export function HeroLumen({ tiles, title, locale }: { tiles: LumenTile[]; title: string; locale: Locale }) {
  const t = copy[locale];
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;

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

    const lumen = createLumen(cv);
    if (!lumen) {
      el.classList.add("no-gl", "is-in");
      letters.forEach((letter) => setOn(letter, true));
      return;
    }

    let disposed = false;
    let W = 1;
    let H = 1;
    let quality = 1;
    const size = () => {
      const box = cv.getBoundingClientRect();
      W = Math.max(1, box.width);
      H = Math.max(1, box.height);
      const dpr = Math.min(window.devicePixelRatio || 1, fine ? 1.75 : 1.5) * quality;
      lumen.resize(Math.round(W * dpr), Math.round(H * dpr));
    };
    size();
    // Resizing clears the canvas, so it is drawn again even when the loop rests.
    const sizes = new ResizeObserver(() => {
      size();
      schedule();
    });
    sizes.observe(cv);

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
    lumen.setTiles(tiles).then(() => {
      if (disposed) return;
      el.classList.add("is-ready");
      open();
      schedule();
    });

    // The pointer: where it is steers the turn and moves the lens; a drag (or a
    // finger thrown sideways) spins the bubble and lets it coast back.
    const pointer = { x: 0, y: 0, nx: 0, active: false };
    const lens = { x: 0.9, y: -0.2, w: 0 };
    const parallax = { x: 0, y: 0 };
    const drag = { id: -1, x: 0, last: 0, push: 0 };
    const place = (e: PointerEvent) => {
      const box = cv.getBoundingClientRect();
      pointer.x = ((e.clientX - box.left - W / 2) / H) * 2;
      pointer.y = (-(e.clientY - box.top - H / 2) / H) * 2;
      pointer.nx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / W - 0.5) * 2));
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
      if (!pointer.active) {
        lens.x = pointer.x;
        lens.y = pointer.y;
      }
      pointer.active = true;
    };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, form")) return;
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.last = performance.now();
      drag.push = 0;
    };
    const up = (e: PointerEvent) => {
      if (drag.id === e.pointerId) drag.id = -1;
    };
    const leave = () => {
      pointer.active = false;
      pointer.nx = 0;
    };
    if (!calm) {
      el.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("pointerdown", down, { passive: true });
      window.addEventListener("pointerup", up, { passive: true });
      window.addEventListener("pointercancel", up, { passive: true });
      el.addEventListener("pointerleave", leave);
    }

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
    let slow = 0;
    // The sideways turn: a resting speed, the pointer's steer, a thrown spin.
    let turn = 0;
    let speed = 0.06;
    let spin = 0;
    let glitchAt = performance.now() + 5200;
    const portrait = () => W / H < 0.9;

    const draw = (now: number) => {
      frame = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!calm) clock += dt;

      // Scroll: how far into the bubble the reader has flown.
      const box = el.getBoundingClientRect();
      const travel = Math.max(1, el.offsetHeight - window.innerHeight);
      // With reduced motion the bubble stays still and the page simply scrolls on.
      const progress = calm ? 0 : clamp01(-box.top / travel);
      dive += (progress - dive) * (calm ? 1 : Math.min(1, dt * 9));
      // The title stays with the reader the whole way in; the light comes up in
      // the second half, and the words pass the camera at the very end (CSS).
      const fly = smooth(0, 0.8, dive);
      const light = smooth(0.42, 0.92, dive);

      const intro = calm ? 1 : introAt < 0 ? 0 : easeOut((now - introAt) / 2400);
      const tall = portrait();
      const aspect = W / H;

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

      // The lens: the pointer on a desk, a slow wander on a phone.
      const lensRadius = tall ? 0.22 : 0.26;
      let target = 0;
      if (fine && !calm) {
        if (pointer.active) {
          lens.x += (pointer.x - lens.x) * Math.min(1, dt * 7.5);
          lens.y += (pointer.y - lens.y) * Math.min(1, dt * 7.5);
          target = 1;
        }
      } else if (!calm) {
        lens.x = Math.sin(clock * 0.21) * aspect * 0.62;
        lens.y = Math.sin(clock * 0.13 + 1.3) * 0.62;
        target = 0.85;
      }
      target *= (1 - smooth(0.04, 0.3, dive)) * intro;
      lens.w += (target - lens.w) * Math.min(1, dt * 4);

      if (pointer.active) {
        parallax.x += (pointer.x * 0.05 - parallax.x) * Math.min(1, dt * 2);
        parallax.y += (pointer.y * 0.04 - parallax.y) * Math.min(1, dt * 2);
      }

      const baseCurve = tall ? 1.1 : 1.32;
      const baseZoom = tall ? 1.18 : 1;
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
        lens: [lens.x, lens.y, lensRadius, lens.w],
      };
      lumen.render(f);

      // The bits. Flying in undoes the line from its end; otherwise each letter
      // locks at its own moment, and now and then one slips back for a breath.
      if (!calm && letters.length) {
        const undone = Math.round(smooth(0.1, 0.46, dive) * letters.length);
        if (dive < 0.02 && now > glitchAt && letters.every((l) => l.on)) {
          const pick = letters[Math.floor(Math.random() * letters.length)];
          pick.glitchUntil = now + 260 + Math.random() * 320;
          glitchAt = now + 4200 + Math.random() * 4800;
        }
        letters.forEach((letter, i) => {
          const keep = now >= letter.lockAt && now >= letter.glitchUntil && i < letters.length - undone;
          setOn(letter, keep);
          if (!keep && now >= letter.next && letter.bit) {
            letter.bit.data = Math.random() < 0.5 ? "0" : "1";
            letter.next = now + 55 + Math.random() * 70;
          }
        });
      }

      // A phone that cannot keep up gets fewer pixels, twice at most.
      if (dt > 0.028) slow++;
      else slow = Math.max(0, slow - 1);
      if (slow > 45 && quality > 0.6) {
        quality *= 0.8;
        slow = 0;
        size();
      }

      const still = calm && introAt >= 0 && Math.abs(progress - dive) < 0.001;
      if (visible && !document.hidden && !still) schedule();
    };
    const schedule = () => {
      if (!frame && !disposed) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    const scrolled = () => schedule();
    window.addEventListener("scroll", scrolled, { passive: true });
    schedule();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(late);
      sizes.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("scroll", scrolled);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      lumen.dispose();
    };
  }, [tiles]);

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
            <IdeaLine locale={locale} />
          </div>
        </div>
        <a className="lumen-go" href="#work" aria-label={t.selectedWork}>
          <i>
            <Arrow className="arrow-down" />
          </i>
        </a>
      </div>
    </section>
  );
}
