"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Arrow } from "./icon";
import { Media } from "./media";
import { createRenderer, type Texture } from "./gl/gl";
import { auraSource } from "@/lib/media";
import { copy, pad, type Locale } from "@/lib/content";
import { clamp, easeInOut, easeOut, setVar, useScene } from "@/lib/scene";

export type ServiceSlide = {
  id: string;
  title: string;
  tagline: string;
  includes: string;
  /** The picture whose light fills the room: the first project's cover. */
  aura: string;
  covers: string[];
  count: number;
};

/**
 * Each service is a pearl room lit by its own projects: a tiny blurred copy of a
 * cover, stretched over the screen, gives the room that work's colour. Going to
 * the next one, its light burns through the last along a drifting noise field,
 * and the burning edge runs through the prism.
 */
const DISSOLVE = `
const vec3 PEARL = vec3(0.961, 0.961, 0.949);
vec3 prism(float t) {
  t = fract(t) * 5.0;
  float f = smoothstep(0.0, 1.0, fract(t));
  vec3 h0 = vec3(1.0, 0.816, 0.702);
  vec3 h1 = vec3(1.0, 0.69, 0.84);
  vec3 h2 = vec3(0.80, 0.71, 1.0);
  vec3 h3 = vec3(0.66, 0.80, 1.0);
  vec3 h4 = vec3(0.71, 0.945, 0.88);
  if (t < 1.0) return mix(h0, h1, f);
  if (t < 2.0) return mix(h1, h2, f);
  if (t < 3.0) return mix(h2, h3, f);
  if (t < 4.0) return mix(h3, h4, f);
  return mix(h4, h0, f);
}
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec2 uRes;
uniform vec2 uImgA;
uniform vec2 uImgB;
uniform float uP;
uniform float uIntro;
uniform float uTime;
void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 q = vec2(uv.x * aspect, uv.y);
  float n = fbm(q * 1.6 + vec2(uTime * 0.03, -uTime * 0.02));
  float edge = uP * 1.3 - 0.15;
  float field = n + (0.5 - uv.y) * 0.18;
  float m = 1.0 - smoothstep(edge - 0.09, edge + 0.09, field);
  // The light drifts slowly sideways, never quite still.
  vec2 drift = vec2(sin(uTime * 0.05), cos(uTime * 0.037)) * 0.05;
  vec2 ua = (uv - 0.5) / (1.0 + 0.1 * uP) + 0.5 + drift;
  vec2 ub = (uv - 0.5) / (1.1 - 0.1 * uP) + 0.5 - drift;
  vec3 a = texture2D(uA, cover(ua, uRes, uImgA)).rgb;
  vec3 b = texture2D(uB, cover(ub, uRes, uImgB)).rgb;
  vec3 col = mix(a, b, m);
  // Keep the picture's colour, lose its weight: more saturated, then lifted
  // towards the pearl so the room stays light.
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.55);
  col = mix(col, PEARL, 0.4) + 0.06;
  float leaves = fbm(q * 1.4 + vec2(-uTime * 0.012, uTime * 0.008));
  col *= mix(0.97, 1.03, smoothstep(0.4, 0.7, leaves));
  vec3 pr = prism(uv.x * 0.7 + uv.y * 0.35 + uTime * 0.03);
  col = mix(col, pr, m * (1.0 - m) * 4.0 * 0.55);
  float ie = uIntro * 1.3 - 0.15;
  float shown = 1.0 - smoothstep(ie - 0.1, ie + 0.1, fbm(q * 2.0 + 7.0) + (uv.y - 0.5) * 0.3);
  col = mix(PEARL, col, shown);
  col = mix(col, pr, shown * (1.0 - shown) * 4.0 * 0.5);
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;

function CardCovers({ covers, active, first }: { covers: string[]; active: boolean; first: boolean }) {
  const [shown, setShown] = useState(0);
  // The covers after the first are loaded one ahead of their turn.
  const [given, setGiven] = useState(1);
  useEffect(() => {
    if (!active || covers.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setShown((n) => (n + 1) % covers.length), 3200);
    return () => window.clearInterval(timer);
  }, [active, covers.length]);
  useEffect(() => {
    if (active) setGiven((n) => Math.max(n, shown + 2));
  }, [active, shown]);
  return (
    <>
      {covers.map((src, i) => (
        <span key={src + i} className={"arch-cover" + (i === shown ? " is-shown" : "")}>
          {i < given && <Media src={src} sizes="(max-width: 767px) 60vw, 26vw" priority={first && i === 0} />}
        </span>
      ))}
    </>
  );
}

export function ServicesCarousel({ slides, locale }: { slides: ServiceSlide[]; locale: Locale }) {
  const t = copy[locale];
  const n = slides.length;
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createRenderer>>(null);
  const textures = useRef<Texture[]>([]);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const current = useRef(-1);
  const [active, setActive] = useState(0);

  const go = useCallback(
    (index: number) => {
      const el = root.current;
      if (!el || n < 2) return;
      const next = clamp(index, 0, n - 1);
      const total = el.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: window.scrollY + el.getBoundingClientRect().top + (total * next) / (n - 1) + 2,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    },
    [n],
  );

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !n || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Phones get the crossfading photographs underneath instead of a second shader.
    if (!window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) return;
    const r = createRenderer(surface, DISSOLVE);
    renderer.current = r;
    if (!r) return;
    let loaded = 0;
    textures.current = slides.map((slide) =>
      r.texture(auraSource(slide.aura), () => {
        loaded += 1;
        if (loaded === 1) surface.classList.add("is-ready");
      }),
    );
    return () => {
      textures.current.forEach((tex) => tex.video?.pause());
      r.destroy();
      renderer.current = null;
    };
    // The pictures identify the slides; re-create only when they change.
  }, [slides.map((s) => s.aura).join("|")]);

  // Where the browser can tie animations to scroll itself, the arrival runs on the compositor
  // (see .svc in site.css). Moving layers from script lags native scrolling, which shakes on
  // phones, so without that support only precise pointers get the lift.
  const lifts = useRef<"css" | "script" | "none">("none");
  useEffect(() => {
    lifts.current = CSS.supports("animation-timeline: view()")
      ? "css"
      : window.matchMedia("(pointer: fine)").matches
        ? "script"
        : "none";
  }, []);

  const slideNodes = useRef<HTMLElement[]>([]);
  useScene(
    root,
    ({ p: raw, rect, vw, vh, time, reduced }) => {
      const el = root.current;
      if (!el) return;
      const position = raw * (n - 1);
      let p = position;
      if (reduced) p = Math.round(position);
      else if (n > 1) {
        const i = Math.min(Math.floor(position), n - 2);
        const f = position - i;
        p = i + f - (0.62 * Math.sin(2 * Math.PI * f)) / (2 * Math.PI);
      }
      // The room's light comes through the pearl as soon as the section reaches the screen.
      const enter = reduced ? 1 : easeOut(clamp((vh - rect.top) / (vh * 0.72)));
      setVar(el, "--enter", enter.toFixed(4));
      if (lifts.current === "script")
        setVar(el, "--lift", (!reduced && rect.top > 0 && rect.top <= vh ? rect.top : 0).toFixed(1) + "px");
      if (!slideNodes.current[0]?.isConnected)
        slideNodes.current = Array.from(el.querySelectorAll<HTMLElement>("[data-slide]"));
      // Set on each slide's own parts, never on the section (that would restyle
      // all of it), and a title further than one away is out of sight: held at
      // one, it is not worked out again until its turn.
      slideNodes.current.forEach((node) => {
        const k = Number(node.dataset.slide);
        setVar(node, "--q", clamp(p - k, -1, 1).toFixed(3));
        setVar(node, "--v", clamp(1 - Math.abs(p - k)).toFixed(3));
        setVar(node, "--r", (k === 0 ? 1 : clamp(p - (k - 1))).toFixed(3));
      });
      const index = clamp(Math.round(p), 0, n - 1);
      if (index !== current.current) {
        current.current = index;
        setActive(index);
      }
      const r = renderer.current;
      if (!r || reduced) return;
      const from = Math.min(Math.floor(p), n - 1);
      const to = Math.min(from + 1, n - 1);
      const a = textures.current[from];
      const b = textures.current[to];
      if (!a || !b) return;
      textures.current.forEach((tex, k) => {
        if (!tex.video) return;
        if (k === from || k === to) {
          if (tex.video.paused) tex.video.play().catch(() => {});
          r.refresh(tex);
        } else if (!tex.video.paused) tex.video.pause();
      });
      const [cw, ch] = r.resize(vw < 768 ? 1.2 : 1.5);
      const gl = r.gl;
      gl.uniform2f(r.uniform("uRes"), cw, ch);
      gl.uniform2f(r.uniform("uImgA"), a.width, a.height);
      gl.uniform2f(r.uniform("uImgB"), b.width, b.height);
      gl.uniform1f(r.uniform("uP"), easeInOut(p - from));
      gl.uniform1f(r.uniform("uIntro"), enter);
      gl.uniform1f(r.uniform("uTime"), time);
      r.bind(0, a, "uA");
      r.bind(1, b, "uB");
      r.draw();
    },
    // Without the shader (phones) nothing here moves by itself.
    { idle: () => !renderer.current },
  );

  if (!n) return null;
  const slide = slides[active] ?? slides[0];
  const href = (s: ServiceSlide) => "/" + locale + "/services/" + s.id;
  return (
    <section
      ref={root}
      id="services"
      className="svc"
      data-header="light"
      aria-roledescription="carousel"
      aria-label={t.services}
      style={{ "--n": n } as CSSProperties}
    >
      <div
        className="svc-sticky"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button === 0) drag.current = { x: e.clientX, moved: false };
        }}
        onPointerMove={(e) => {
          if (drag.current && Math.abs(e.clientX - drag.current.x) > 8) {
            drag.current.moved = true;
            // Page transitions listen before React does; tell them this is a drag.
            document.documentElement.dataset.dragging = "1";
          }
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          if (start && Math.abs(e.clientX - start.x) > 60) go(active + (e.clientX < start.x ? 1 : -1));
          window.setTimeout(() => {
            drag.current = null;
            delete document.documentElement.dataset.dragging;
          }, 0);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) e.preventDefault();
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault();
            go(active + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1));
          }
        }}
      >
        <div className="svc-stage" aria-hidden="true">
          <div className="svc-fallback">
            {slides.map((s, i) => (
              <div className="svc-fallback-item" data-slide={i} key={s.id}>
                <img className="media" src={auraSource(s.aura)} alt="" decoding="async" />
              </div>
            ))}
          </div>
          <canvas ref={canvas} className="svc-gl" />
          <div className="svc-shade" />
        </div>

        <header className="svc-head">
          <span className="eyebrow">{t.services}</span>
          <span className="svc-count" aria-live="polite">
            <em>{pad(active + 1)}</em>
            <i />
            {pad(n)}
          </span>
        </header>

        {n > 1 && (
          <nav className="svc-chapters" aria-label={t.services}>
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                data-slide={i}
                aria-current={i === active ? "true" : undefined}
                onClick={() => go(i)}
              >
                <i />
                <span>{pad(i + 1)}</span>
                <em>{s.title}</em>
              </button>
            ))}
          </nav>
        )}

        <div className="svc-arch-wrap">
          <span className="svc-arch-ring" aria-hidden="true" />
          <Link
            href={href(slide)}
            className="svc-arch"
            data-cursor={t.view}
            data-label={slide.title}
            draggable={false}
            aria-label={slide.title}
            tabIndex={-1}
          >
            {slides.map((s, i) => (
              <span key={s.id} className="svc-arch-item" data-slide={i} aria-hidden={i !== active}>
                <CardCovers covers={s.covers} active={i === active} first={i === 0} />
              </span>
            ))}
            {/* The title again, in white, seen through the arch: where the name
                crosses the picture it turns to light, over a band of frosted glass
                so it never fights the words inside the picture. */}
            <span className="svc-frost" aria-hidden="true" />
            <span className="svc-knock" aria-hidden="true">
              {slides.map((s, i) => (
                <span key={s.id} className="svc-title" data-slide={i}>
                  {Array.from(s.title).map((char, c) => (
                    <span key={c} style={{ "--ci": c, "--cc": s.title.length } as CSSProperties}>
                      {char === " " ? "\u00a0" : char}
                    </span>
                  ))}
                </span>
              ))}
            </span>
            <span className="svc-arch-count">
              {pad(slide.count)} {t.projects}
            </span>
          </Link>
        </div>

        <div className="svc-drum">
          {slides.map((s, i) => (
            <Link
              key={s.id}
              href={href(s)}
              className="svc-title"
              data-slide={i}
              data-cursor={t.view}
              data-label={s.title}
              aria-current={i === active ? "true" : undefined}
              tabIndex={i === active ? 0 : -1}
              draggable={false}
            >
              {Array.from(s.title).map((char, c) => (
                <span key={c} style={{ "--ci": c, "--cc": s.title.length } as CSSProperties}>
                  {char === " " ? " " : char}
                </span>
              ))}
            </Link>
          ))}
        </div>

        <p className="svc-tagline" key={"tag-" + active}>
          {slide.tagline}
        </p>

        <div className="svc-foot">
          <p className="svc-includes" key={"inc-" + active}>
            <span className="eyebrow">{t.includes}</span>
            {slide.includes}
          </p>
          <div className="svc-controls">
            {n > 1 && (
              <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label={t.previous}>
                <Arrow className="arrow-left" />
              </button>
            )}
            <Link href={href(slide)} className="svc-orb" data-magnetic="0.3" data-label={slide.title}>
              <span>
                {t.view} <Arrow diagonal />
              </span>
            </Link>
            {n > 1 && (
              <button type="button" onClick={() => go(active + 1)} disabled={active === n - 1} aria-label={t.following}>
                <Arrow />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
