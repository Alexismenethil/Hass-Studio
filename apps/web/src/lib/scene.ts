"use client";
import { useEffect, useRef, type RefObject } from "react";

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Portion of `v` that falls between `from` and `to`, as 0–1. */
export const span = (v: number, from: number, to: number) => clamp((v - from) / (to - from));
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export type SceneFrame = {
  /** Smoothed progress through the section's scrollable length (0–1). */
  p: number;
  raw: number;
  rect: DOMRect;
  vw: number;
  vh: number;
  time: number;
  dt: number;
  reduced: boolean;
};

const written = new WeakMap<HTMLElement, Map<string, string>>();
/** Sets a custom property only when its text changes, so a frame that moves nothing restyles nothing. */
export function setVar(el: HTMLElement, name: string, value: string) {
  let map = written.get(el);
  if (!map) written.set(el, (map = new Map()));
  if (map.get(name) === value) return;
  map.set(name, value);
  el.style.setProperty(name, value);
}

/** Whether the browser can tie an animation to the scroll by itself, without script. */
export const tiesToScroll = () => CSS.supports("animation-timeline: view()");

/**
 * Runs `onFrame` on every animation frame while the section is near the viewport.
 * Progress follows native scroll with a short, frame-rate independent catch-up.
 *
 * A scene that only follows the scroll (`idle`) rests once nothing has moved
 * for a few frames, and scrolling or resizing wakes it, so a page that is
 * being read costs nothing. `off` says that this browser needs no script for
 * it at all: its CSS does the whole scene.
 */
export function useScene(
  ref: RefObject<HTMLElement | null>,
  onFrame: (frame: SceneFrame) => void,
  {
    catchUp = 14,
    margin = "15% 0px",
    idle = false,
    off,
  }: { catchUp?: number; margin?: string; idle?: boolean | (() => boolean); off?: () => boolean } = {},
) {
  const callback = useRef(onFrame);
  const canRest = useRef(idle);
  useEffect(() => {
    callback.current = onFrame;
    canRest.current = idle;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || off?.()) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let p = -1;
    let frame = 0;
    let last = performance.now();
    let visible = false;
    let still = 0;
    let seen = "";
    const step = (now: number) => {
      frame = 0;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const total = el.offsetHeight - vh;
      const raw = total > 0 ? clamp(-rect.top / total) : 0;
      p = p < 0 || reduced.matches ? raw : p + (raw - p) * (1 - Math.exp(-dt * catchUp));
      if (Math.abs(raw - p) < 0.0002) p = raw;
      callback.current({
        p,
        raw,
        rect,
        vw,
        vh,
        time: now / 1000,
        dt,
        reduced: reduced.matches,
      });
      const where = rect.top + "|" + rect.height + "|" + vw + "|" + vh;
      still = where === seen && p === raw ? still + 1 : 0;
      seen = where;
      const rest = typeof canRest.current === "function" ? canRest.current() : canRest.current;
      if (visible && !(rest && still > 3)) frame = requestAnimationFrame(step);
    };
    const wake = () => {
      if (!visible || frame) return;
      last = performance.now();
      still = 0;
      frame = requestAnimationFrame(step);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
        else {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      },
      { rootMargin: margin },
    );
    step(performance.now());
    observer.observe(el);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, [ref, catchUp, margin, off]);
}
