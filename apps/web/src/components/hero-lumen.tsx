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

/**
 * The title, word by word. Each word rises out of its own window when the page
 * opens; when the reader flies into the bubble the words drift apart towards
 * the edges (--ex, --ey) and pass the camera.
 */
function TitleWords({ text }: { text: string }) {
  const rows = lines(text);
  const total = rows.join(" ").split(" ").filter(Boolean).length || 1;
  let n = 0;
  return (
    <>
      {rows.map((row, l) => {
        const words = row.split(" ").filter(Boolean);
        return (
          <span key={l} className={"lt" + (rows.length > 1 && l === rows.length - 1 ? " italic" : "")}>
            {words.map((word, w) => {
              const i = n++;
              const ex = ((w + 0.5) / words.length - 0.5) * 70;
              const ey = (l - (rows.length - 1) / 2) * 34;
              return (
                <Fragment key={w}>
                  <span
                    className="lw"
                    style={
                      {
                        "--wi": i,
                        "--wn": total,
                        "--ex": ex.toFixed(1) + "vw",
                        "--ey": ey.toFixed(1) + "vh",
                      } as CSSProperties
                    }
                  >
                    <span className="lw-in">{word}</span>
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
 * It opens like a ripple from the middle while the title's words rise out of
 * their windows. Scrolling flies into the bubble: the pictures grow and part,
 * the words drift past, and the light goes down to the espresso the work is
 * shown on next.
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
    const lumen = createLumen(cv);
    if (!lumen) {
      el.classList.add("no-gl", "is-in");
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
    };
    const late = window.setTimeout(open, 2600);
    lumen.setTiles(tiles).then(() => {
      if (disposed) return;
      el.classList.add("is-ready");
      open();
      schedule();
    });

    // The lens follows the pointer with a little lag, and parks when it leaves.
    const pointer = { x: 0, y: 0, active: false, moved: 0 };
    const lens = { x: 0.9, y: -0.2, w: 0 };
    const parallax = { x: 0, y: 0 };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = cv.getBoundingClientRect();
      pointer.x = ((e.clientX - box.left - W / 2) / H) * 2;
      pointer.y = (-(e.clientY - box.top - H / 2) / H) * 2;
      if (!pointer.active) {
        lens.x = pointer.x;
        lens.y = pointer.y;
      }
      pointer.active = true;
      pointer.moved = performance.now();
    };
    const leave = () => {
      pointer.active = false;
    };
    if (fine && !calm) {
      el.addEventListener("pointermove", move, { passive: true });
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

    // Browsers without scroll-driven animations get the title's nightfall from here.
    const timeline = CSS.supports("animation-timeline: view()");
    let shownNight = -1;
    let frame = 0;
    let last = performance.now();
    let clock = 0;
    let dive = 0;
    let slow = 0;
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
      // The title stays with the reader the whole way in; the light goes down
      // in the second half, and the words pass the camera at the very end (CSS).
      const fly = smooth(0, 0.8, dive);
      const night = smooth(0.35, 0.85, dive);
      if (!timeline && Math.abs(night - shownNight) > 0.01) {
        shownNight = night;
        el.style.setProperty("--night", night.toFixed(3));
      }

      const intro = calm ? 1 : introAt < 0 ? 0 : easeOut((now - introAt) / 2400);
      const tall = portrait();
      const aspect = W / H;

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
        parallax.x += (pointer.x * 0.06 - parallax.x) * Math.min(1, dt * 2);
        parallax.y += (pointer.y * 0.04 - parallax.y) * Math.min(1, dt * 2);
      }

      const baseCurve = tall ? 1.1 : 1.32;
      const baseZoom = tall ? 1.18 : 1;
      const f: Frame = {
        time: clock,
        intro,
        curve: baseCurve * (0.35 + 0.65 * intro) + fly * 1.1,
        zoom: baseZoom * (1 + 0.85 * (1 - intro)) * (1 - 0.5 * fly),
        pan: [clock * 0.021 + parallax.x + fly * 0.35, clock * 0.0085 + parallax.y - fly * 0.6],
        card: tall ? 0.6 : 0.52,
        squash: tall ? 1.2 : Math.min(1, 1.3 / aspect),
        aber: tall ? 1.1 : 1.4,
        dive: fly,
        night,
        clear: (tall ? 0.9 : 0.98) * (1 + fly * 0.35),
        clearShape: tall ? [0.95, 1.55] : [0.56, 1.2],
        lens: [lens.x, lens.y, lensRadius, lens.w],
      };
      lumen.render(f);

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
      el.removeEventListener("pointerleave", leave);
      lumen.dispose();
    };
  }, [tiles]);

  return (
    <section ref={root} className="lumen" data-header="light" aria-label={title.replace(/\n/g, " ")}>
      <div className="lumen-stage">
        <canvas ref={canvas} className="lumen-gl" aria-hidden="true" />
        <div className="lumen-copy">
          <h1 className="lumen-title">
            <span className="sr-only">{title.replace(/\n/g, " ")}</span>
            {/* Ink for the morning, cream for the night, one over the other. */}
            <span className="lumen-ink" aria-hidden="true">
              <TitleWords text={title} />
            </span>
            <span className="lumen-cream" aria-hidden="true">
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
      {/* Where the light has gone down: the header turns light over it. */}
      <div className="lumen-night" data-header="dark" aria-hidden="true" />
    </section>
  );
}
