/*
 * One clock for the opening's canvases (the bubble and Hassi).
 *
 * Every frame the browser makes costs a phone a pass over the whole page, even
 * a frame in which a canvas skips its drawing, so skipping inside
 * requestAnimationFrame saves little. Here the frames themselves are spaced
 * out instead: on a touch screen, while nothing quick is going on, the jobs
 * are drawn together thirty times a second and no frame is asked for in
 * between. A job that needs the very next frame (a drag, a throw, the reader
 * scrolling) says so, and everyone is drawn at the screen's own rate again.
 */
type Job = (now: number) => void;

const REST = 1000 / 30;
// The timer wakes a little before the frame it aims at; the browser then draws
// at the next refresh of the screen, whatever its rate.
const EARLY = 8;

const waiting = new Map<Job, boolean>();
let raf = 0;
let timer = 0;
let lastAt = 0;
let slow: boolean | null = null;

/** Whether this device rests at thirty frames a second (touch screens). */
export const restsSlowly = () => {
  if (slow === null)
    slow =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return slow;
};

const fire = (now: number) => {
  raf = 0;
  lastAt = now;
  const jobs = Array.from(waiting.keys());
  waiting.clear();
  for (const job of jobs) job(now);
};

const plan = () => {
  if (raf || !waiting.size) return;
  let quick = !restsSlowly();
  if (!quick) for (const q of waiting.values()) if (q) quick = true;
  if (quick) {
    if (timer) window.clearTimeout(timer);
    timer = 0;
    raf = requestAnimationFrame(fire);
    return;
  }
  if (timer) return;
  timer = window.setTimeout(
    () => {
      timer = 0;
      if (!raf && waiting.size) raf = requestAnimationFrame(fire);
    },
    Math.max(0, lastAt + REST - EARLY - performance.now()),
  );
};

/** Runs `job` on the next shared frame; `quick` when it cannot wait for the resting pace. */
export function nextFrame(job: Job, quick = false) {
  waiting.set(job, quick || waiting.get(job) === true);
  plan();
}

/** Takes `job` off the next frame; the clock stops when nobody is waiting. */
export function cancelFrame(job: Job) {
  waiting.delete(job);
  if (waiting.size) return;
  if (raf) cancelAnimationFrame(raf);
  if (timer) window.clearTimeout(timer);
  raf = 0;
  timer = 0;
}

/**
 * Runs `fn` once `ms` have passed, in the next shared frame. On a phone small
 * timed changes (a key typed, a letter of a placeholder) then ride along with
 * the canvases' frames instead of each asking the browser for a frame of its
 * own. Returns a function that calls it off.
 */
export function after(ms: number, fn: () => void): () => void {
  let job: Job | null = null;
  const id = window.setTimeout(() => {
    if (!restsSlowly()) return fn();
    job = () => fn();
    nextFrame(job);
  }, ms);
  return () => {
    window.clearTimeout(id);
    if (job) cancelFrame(job);
  };
}
