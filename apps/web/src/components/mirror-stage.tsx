"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { copy, isVideo, pad, type Locale } from "@/lib/content";
import { posterFor, sizedSource } from "@/lib/media";
import { clamp, easeInOut, easeOut, span } from "@/lib/scene";
import { Arrow } from "./icon";
import { OpeningLaptop, ScreenImage, useFits } from "./laptop";
import { VideoSources } from "./media";

const FADE = 0.14;

/*
 * The light of the screens on the wall behind the laptop. On a computer it is
 * the screens themselves under a wide CSS blur (.stage-glow); a phone would
 * blur them again in every frame of a scroll or a video, so there small
 * copies of them are painted, already blurred, onto a tiny canvas that the
 * page stretches: the picture is `pic` wide in the middle of it, the rest is
 * room for the haze.
 */
const HALO = { w: 108, h: 89, pic: 51 };
// While one screen fades into the next, the light follows a few times a second.
const HALO_EVERY = 90;
// How many frames of a video its light is mixed from, and how far apart (ms).
const LOOKS = 8;
const LOOK_EVERY = 400;

/**
 * The scene plays by itself as soon as the page opens: the lights go down, the
 * laptop rises and opens and the display wakes. Scrolling then moves through the
 * screens. Nothing else is in the room — the light, the laptop and its
 * reflection on the floor.
 *
 * Arriving from a project card (a "dive") the laptop is already open and lit, so
 * that scene would be a lie. Instead the room itself arrives around it (`land`):
 * the beam comes down, the pool of light and the reflection gather on the floor,
 * the name writes itself in. The laptop does not move at all — the copy that
 * flew in and the real one must be the same picture, or landing jumps.
 */
function introAt(t: number, arrival: string | undefined, land: number) {
  if (arrival === "dive") return { dim: 1, rise: 1, lid: 1, power: 1, land };
  return {
    dim: arrival === "curtain" ? 1 : easeInOut(span(t, 0, 1.1)),
    rise: easeOut(span(t, 0.15, 1.7)),
    lid: easeInOut(span(t, 0.6, 1.95)),
    power: span(t, 1.75, 2.35),
    land: 1,
  };
}

export function MirrorStage({
  media,
  title,
  eyebrow = "",
  locale,
  url = "",
}: {
  media: string[];
  title: string;
  eyebrow?: string;
  locale: Locale;
  url?: string;
}) {
  const t = copy[locale];
  const count = media.length;
  const root = useRef<HTMLElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const halo = useRef<HTMLCanvasElement>(null);
  const chosen = useRef(0);
  const paused = useRef(false);
  // Sets the scene going again after it has come to rest.
  const wake = useRef<() => void>(() => {});
  const [active, setActive] = useState(0);
  const [isPaused, setPaused] = useState(false);
  const [fits, detect] = useFits(count);
  const fitted = useRef(fits);
  // The first screen comes with the page; the others once the scene has been
  // played or the reader starts down, so nothing competes with the opening.
  const [all, setAll] = useState(false);
  const hasVideo = media.some(isVideo);

  const go = useCallback(
    (index: number) => {
      const el = root.current;
      if (!el) return;
      const next = clamp(index, 0, count - 1);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        chosen.current = next;
        wake.current();
        return;
      }
      const total = el.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: window.scrollY + el.getBoundingClientRect().top + (total * (next + 0.5)) / count,
        behavior: "smooth",
      });
    },
    [count],
  );

  useEffect(() => {
    paused.current = isPaused;
    wake.current();
  }, [isPaused]);

  useEffect(() => {
    fitted.current = fits;
    wake.current();
  }, [fits]);

  // Remembered for the visit, so Hassi can ask about it back in the opening.
  useEffect(() => {
    try {
      sessionStorage.setItem("hass-seen", title);
    } catch {
      /* Without storage it does not ask. */
    }
  }, [title]);

  useEffect(() => {
    images.current.forEach((img, i) => {
      if (img?.complete) detect(i, img.naturalWidth, img.naturalHeight, false);
    });
  }, [detect]);

  useEffect(() => {
    const el = root.current;
    if (!el || !count) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Live: the later screens' canvases arrive after this has started.
    const canvases = el.getElementsByClassName("screen-mirror") as HTMLCollectionOf<HTMLCanvasElement>;
    const written = new Map<string, string>();
    const drawnAt = new Map<HTMLCanvasElement, number>();
    const opacity: number[] = media.map((_, i) => (i === 0 ? 1 : 0));
    const along: number[] = media.map(() => 0);
    const light =
      window.matchMedia("(pointer: coarse)").matches && "filter" in CanvasRenderingContext2D.prototype
        ? (halo.current?.getContext("2d") ?? null)
        : null;
    el.classList.toggle("has-halo", !!light);
    let lit = "";
    let litAt = 0;
    // How this page was reached decides where the opening scene starts.
    const html = document.documentElement;
    const arrival = reduced.matches ? undefined : html.dataset.arrival;
    const landed = arrival === "landed";
    const mode = landed ? undefined : arrival;
    let startAt = mode ? Infinity : performance.now() + (landed ? 0 : 250);
    let landAt = Infinity;
    const arrive = () => {
      const now = performance.now();
      // The dive has handed the laptop over: bring the room up around it.
      if (mode === "dive") landAt = Math.min(landAt, now);
      // The curtain is already lifting: begin half a second into the scene.
      else startAt = Math.min(startAt, now - 450);
      wake.current();
    };
    window.addEventListener("hass:arrive", arrive);
    const late = window.setTimeout(arrive, 2600);
    let q = -1;
    let asked = false;
    let current = -1;
    let frame = 0;
    let timer = 0;
    let visible = false;
    const write = (name: string, value: number) => {
      const v = value.toFixed(4);
      if (written.get(name) === v) return;
      written.set(name, v);
      el.style.setProperty(name, v);
    };
    const goal = () => {
      if (reduced.matches) return { q: chosen.current + 0.5, p: 0 };
      const total = Math.max(0, el.offsetHeight - window.innerHeight);
      const p = total > 0 ? clamp(-el.getBoundingClientRect().top / total) : 0;
      return { q: p * count, p };
    };
    // The small copies: a tiny version of a picture, or the first seconds of a
    // video mixed into one still (its light hardly changes after that, and
    // reading a frame back is dear on a phone).
    const small: (HTMLImageElement | HTMLCanvasElement | null)[] = media.map(() => null);
    const looks = media.map(() => ({ n: 0, at: 0 }));
    const watching = (i: number) =>
      opacity[i] > 0 && isVideo(media[i]) && looks[i].n < LOOKS && videos.current[i]?.paused === false;
    const copyOf = (i: number) => {
      const had = small[i];
      if (isVideo(media[i])) {
        const video = videos.current[i];
        const look = looks[i];
        if (!video?.videoWidth || video.readyState < 2 || look.n >= LOOKS) return had;
        if (look.n && Math.abs(video.currentTime - look.at) < LOOK_EVERY / 1000 - 0.05) return had;
        const still = had instanceof HTMLCanvasElement ? had : document.createElement("canvas");
        if (!had) {
          still.width = 96;
          still.height = Math.max(1, Math.round((96 * video.videoHeight) / video.videoWidth));
        }
        const c = still.getContext("2d");
        if (c) {
          c.globalAlpha = look.n ? 0.4 : 1;
          c.drawImage(video, 0, 0, still.width, still.height);
        }
        look.n++;
        look.at = video.currentTime;
        return (small[i] = still);
      }
      if (had) return had instanceof HTMLImageElement && !had.naturalWidth ? null : had;
      const img = new Image();
      img.fetchPriority = "low";
      img.onload = () => wake.current();
      img.src = sizedSource(media[i], 96);
      small[i] = img;
      return null;
    };
    // Paints the light of what is on the screens. False if it must wait its turn.
    const paint = (now: number) => {
      if (!light) return true;
      let key = "";
      for (let i = 0; i < count; i++)
        if (opacity[i] > 0) key += [i, opacity[i].toFixed(2), along[i].toFixed(2), copyOf(i) ? looks[i].n : "?"] + ";";
      if (key === lit) return true;
      if (now - litAt < HALO_EVERY) return false;
      lit = key;
      litAt = now;
      const h = (HALO.pic * 10) / 16;
      light.clearRect(0, 0, HALO.w, HALO.h);
      light.filter = "blur(11px) saturate(1.7) brightness(1.1)";
      for (let i = 0; i < count; i++) {
        const source = opacity[i] > 0 ? small[i] : null;
        const sw = source instanceof HTMLImageElement ? source.naturalWidth : (source?.width ?? 0);
        const sh = source instanceof HTMLImageElement ? source.naturalHeight : (source?.height ?? 0);
        if (!source || !sw || !sh) continue;
        // As the screens show it: filled from the top, or as far down as it has travelled.
        const crop = Math.min(sh, (sw * 10) / 16);
        light.globalAlpha = opacity[i];
        light.drawImage(source, 0, (sh - crop) * along[i], sw, crop, (HALO.w - HALO.pic) / 2, (HALO.h - h) / 2, HALO.pic, h);
      }
      return true;
    };
    const tick = () => {
      frame = 0;
      const g = goal();
      const k = q < 0 || reduced.matches ? 1 : 0.2;
      q = q < 0 ? g.q : q + (g.q - q) * k;
      if (Math.abs(g.q - q) < 0.0005) q = g.q;
      const now = performance.now();
      const scene = reduced.matches
        ? { dim: 1, rise: 1, lid: 1, power: 1, land: 1 }
        : introAt(
            (now - startAt) / 1000,
            mode,
            easeOut(span((now - landAt) / 1000, 0, 1.15)),
          );
      write("--a", scene.dim);
      write("--rise", scene.rise);
      write("--lid", scene.lid);
      write("--power", scene.power);
      // The display wakes with a warm flash.
      write("--flash", scene.power * (1 - scene.power) * 4);
      write("--land", scene.land);
      // Only the first steps down matter to it (the cue that fades), and each
      // change is worked out again by the whole scene.
      write("--p", Math.min(0.1, g.p));
      let best = 0;
      for (let i = 0; i < count; i++) {
        const fadeIn = i === 0 ? 1 : clamp((q - (i - FADE)) / (2 * FADE));
        const fadeOut = i === count - 1 ? 1 : 1 - clamp((q - (i + 1 - FADE)) / (2 * FADE));
        const o = Math.min(fadeIn, fadeOut);
        opacity[i] = o;
        write("--o" + i, o);
        write("--y" + i, fadeIn < 1 ? (1 - fadeIn) * 9 : (fadeOut - 1) * 9);
        // How far a long page has travelled inside the display.
        along[i] = reduced.matches || fitted.current[i] !== "scroll" ? 0 : clamp((q - i - FADE) / (1 - 2 * FADE));
        write("--s" + i, along[i]);
        if (o > opacity[best]) best = i;
      }
      if (best !== current) {
        current = best;
        setActive(best);
      }
      videos.current.forEach((video, i) => {
        if (!video) return;
        const play = visible && i === best && !paused.current && !document.hidden;
        if (play && video.paused)
          void video.play().catch((e) => {
            // Only a browser that refuses autoplay should show the play button.
            // Any other video is tried again once it has loaded.
            if (e?.name === "NotAllowedError") setPaused(true);
          });
        else if (!play && !video.paused) video.pause();
      });
      // Reflections of a video are redrawn only when its frame changes.
      for (const canvas of light ? [] : Array.from(canvases)) {
        const i = Number(canvas.dataset.video);
        const video = videos.current[i];
        if (!video || video.readyState < 2 || opacity[i] <= 0) continue;
        if (drawnAt.get(canvas) === video.currentTime) continue;
        drawnAt.set(canvas, video.currentTime);
        canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
      const lightIsRight = paint(now);
      if (!visible) return;
      // Once nothing moves any more the scene rests, and scrolling, a picture
      // that arrives or a button wakes it: a page being read costs nothing.
      const waiting = mode === "dive" ? landAt === Infinity : startAt === Infinity;
      const played = scene.dim >= 1 && scene.rise >= 1 && scene.lid >= 1 && scene.power >= 1 && scene.land >= 1;
      if (!asked && ((played && !waiting) || (q > 0.03 && !reduced.matches))) {
        asked = true;
        setAll(true);
      }
      const mirrors = !light && videos.current.some((video, i) => video && !video.paused && opacity[i] > 0);
      if (q !== g.q || !(played || waiting) || mirrors) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (!light) return;
      // At rest, the other screens' small copies are fetched for later.
      media.forEach((src, i) => !isVideo(src) && copyOf(i));
      const again = !lightIsRight ? HALO_EVERY : media.some((_, i) => watching(i)) ? LOOK_EVERY : 0;
      if (again && !timer)
        timer = window.setTimeout(() => {
          timer = 0;
          wake.current();
        }, again);
    };
    wake.current = () => {
      if (visible && !frame) frame = requestAnimationFrame(tick);
    };
    const stir = () => wake.current();
    window.addEventListener("scroll", stir, { passive: true });
    window.addEventListener("resize", stir);
    document.addEventListener("visibilitychange", stir);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) stir();
        else {
          cancelAnimationFrame(frame);
          tick();
        }
      },
      { rootMargin: "15% 0px" },
    );
    tick();
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      wake.current = () => {};
      window.removeEventListener("scroll", stir);
      window.removeEventListener("resize", stir);
      document.removeEventListener("visibilitychange", stir);
      window.removeEventListener("hass:arrive", arrive);
      window.clearTimeout(late);
      window.clearTimeout(timer);
      videos.current.forEach((video) => video?.pause());
    };
  }, [count, media]);

  if (!count) return null;

  const screens = (main: boolean) =>
    media.map((src, i) => (
      <div
        key={i}
        className="screen"
        data-fit={fits[i]}
        style={
          {
            "--o": `var(--o${i}, ${i === 0 ? 1 : 0})`,
            "--y": `var(--y${i}, 0)`,
            "--s": `var(--s${i}, 0)`,
          } as CSSProperties
        }
      >
        {i > 0 && !all ? null : isVideo(src) ? (
          main ? (
            <video
              ref={(node) => {
                videos.current[i] = node;
                if (node && !node.poster) node.poster = posterFor(src);
              }}
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={title + " — " + t.screen + " " + (i + 1)}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                detect(i, v.videoWidth, v.videoHeight, true);
                root.current
                  ?.querySelectorAll<HTMLCanvasElement>(`canvas[data-video="${i}"]`)
                  .forEach((canvas) => {
                    canvas.width = 360;
                    canvas.height = Math.round((360 * v.videoHeight) / v.videoWidth);
                  });
              }}
              onLoadedData={() => wake.current()}
            >
              <VideoSources src={src} />
            </video>
          ) : (
            <canvas className="screen-mirror" data-video={i} width={360} height={225} />
          )
        ) : (
          <>
            {main && fits[i] === "contain" && (
              <ScreenImage className="screen-backdrop" src={src} alt="" aria-hidden="true" />
            )}
            <ScreenImage
              ref={
                main
                  ? (node) => {
                      images.current[i] = node;
                    }
                  : undefined
              }
              src={src}
              alt={main ? title + " — " + t.screen + " " + (i + 1) : ""}
              draggable={false}
              decoding="async"
              loading={i === 0 ? "eager" : "lazy"}
              onLoad={
                main
                  ? (e) => {
                      detect(
                        i,
                        e.currentTarget.naturalWidth,
                        e.currentTarget.naturalHeight,
                        false,
                      );
                      wake.current();
                    }
                  : undefined
              }
            />
          </>
        )}
      </div>
    ));

  return (
    <section
      ref={root}
      className="stage"
      data-header="light"
      aria-label={title}
      style={{ "--m": count } as CSSProperties}
    >
      <div className="stage-sticky">
        <div className="stage-dim" aria-hidden="true" />
        <span className="stage-beam" aria-hidden="true" />
        <div className="stage-glow" aria-hidden="true">
          {screens(false)}
        </div>
        <canvas ref={halo} className="stage-halo" width={HALO.w} height={HALO.h} aria-hidden="true" />
        <div className="stage-room">
          <div className="stage-device">
            <OpeningLaptop>{screens(true)}</OpeningLaptop>
            <span className="stage-floor" aria-hidden="true" />
          </div>
        </div>
        <div className="stage-ui">
          <div className="stage-title">
            {eyebrow && <small>{eyebrow}</small>}
            <strong>{title}</strong>
            <span className="stage-caption" aria-live="polite">
              {t.screen} <b>{pad(active + 1)}</b> / {pad(count)}
            </span>
          </div>
          {count > 1 && (
            <div className="stage-steps">
              {media.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={t.screen + " " + (i + 1)}
                  aria-pressed={i === active}
                  onClick={() => go(i)}
                >
                  <span>{pad(i + 1)}</span>
                  <i />
                </button>
              ))}
            </div>
          )}
          {count < 2 && <span />}
          <div className="stage-actions">
            {hasVideo && (
              <button
                type="button"
                className="stage-play"
                onClick={() => setPaused((p) => !p)}
                aria-label={isPaused ? t.play : t.pause}
              >
                {isPaused ? "▶" : "❙❙"}
              </button>
            )}
            {url && (
              <a
                className="stage-visit"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                data-magnetic="0.2"
              >
                {t.live} <Arrow diagonal />
              </a>
            )}
          </div>
        </div>
        <span className="stage-cue" aria-hidden="true">
          {t.scroll}
          <i />
        </span>
      </div>
    </section>
  );
}
