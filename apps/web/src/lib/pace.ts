/*
 * One clock for the opening's canvases (the bubble and Hassi).
 *
 * Every frame the browser makes costs a phone a pass over the whole page, even
 * a frame in which a canvas skips its drawing, so skipping inside
 * requestAnimationFrame saves little. Here the frames themselves are spaced
 * out instead: on a touch screen, while nothing quick is going on, the jobs
 * are drawn together thirty times a second and no frame is asked for in
 * between. A job that needs the very next frame (a drag, a throw, the reader
 * scrolling) says so and gets it; the other goes on at its resting pace.
 *
 * "The very next" stops at about sixty a second on touch screens: many phones
 * refresh at 90 or 120, and drawing the bubble that often takes from the GPU
 * just what the scrolling itself needs to stay smooth.
 */
type Job = (now: number) => void;

const REST = 1000 / 30;
// The timer wakes a little before the frame it aims at; the browser then draws
// at the next refresh of the screen, whatever its rate.
const EARLY = 8;
// Two quick frames are never closer than this (80 a second).
const CLOSEST = 12.5;
// Beside a quick job, a resting one sits out the frames that come before this.
const TURN = 20;

const waiting = new Map<Job, boolean>();
const ranAt = new WeakMap<Job, number>();
let raf = 0;
let timer = 0;
let lastAt = 0;
let slow: boolean | null = null;
// The beat in ms of a screen faster than that, learnt from frames asked for
// back to back; 0 on the others.
let beat = 0;
let fast = 0;
let straight = false;

/** Whether this device rests at thirty frames a second (touch screens). */
export const restsSlowly = () => {
  if (slow === null)
    slow =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return slow;
};

const anyQuick = () => {
  if (!restsSlowly()) return true;
  for (const quick of waiting.values()) if (quick) return true;
  return false;
};

const fire = (now: number) => {
  raf = 0;
  if (straight && restsSlowly()) {
    const gap = now - lastAt;
    if (gap > 3 && gap < CLOSEST) {
      if (++fast > 4) beat = gap;
    } else fast = 0;
  }
  lastAt = now;
  // Resting, everyone is drawn together; beside a quick job, the others only
  // when their own turn comes.
  const all = !restsSlowly() || !anyQuick();
  const jobs: Job[] = [];
  for (const [job, quick] of waiting)
    if (all || quick || now >= (ranAt.get(job) ?? 0) + TURN) jobs.push(job);
  for (const job of jobs) waiting.delete(job);
  for (const job of jobs) {
    ranAt.set(job, now);
    job(now);
  }
  plan();
};

const ask = () => {
  timer = 0;
  straight = false;
  if (!raf && waiting.size) raf = requestAnimationFrame(fire);
};

const plan = () => {
  if (raf || !waiting.size) return;
  if (anyQuick()) {
    if (timer) window.clearTimeout(timer);
    timer = 0;
    // Refreshes to let go by between two frames: none at 60 Hz, one at 90 or 120.
    const skip = beat ? Math.ceil(CLOSEST / beat) - 1 : 0;
    const wait = skip ? lastAt + (skip + 0.3) * beat - performance.now() : 0;
    if (wait > 1) timer = window.setTimeout(ask, wait);
    else {
      straight = performance.now() - lastAt < 8;
      raf = requestAnimationFrame(fire);
    }
    return;
  }
  if (timer) return;
  timer = window.setTimeout(ask, Math.max(0, lastAt + REST - EARLY - performance.now()));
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
