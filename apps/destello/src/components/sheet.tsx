"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Close } from "./icons";
import { useStage } from "./stage";

/** Keeps what was there while it leaves. */
export function useLeaving<T>(now: T | null, ms = 380): { is: T | null; leaving: boolean } {
  const [was, setWas] = useState<T | null>(now);
  useEffect(() => {
    if (now !== null) {
      setWas(now);
      return;
    }
    const t = setTimeout(() => setWas(null), ms);
    return () => clearTimeout(t);
  }, [now, ms]);
  return { is: now ?? was, leaving: now === null && was !== null };
}

/**
 * The phone's own way back closes what is open instead of leaving the page.
 * What is returned forgets about it: for when the page is left on purpose.
 */
export function useBack(open: boolean, close: () => void) {
  const mark = useRef(false);
  const shut = useRef(close);
  useEffect(() => {
    shut.current = close;
  });
  useEffect(() => {
    const back = () => {
      if (!mark.current) return;
      mark.current = false;
      shut.current();
    };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    if (open && !mark.current) {
      mark.current = true;
      history.pushState(null, "");
    } else if (!open && mark.current) {
      mark.current = false;
      history.back();
    }
  }, [open]);
  return useCallback(() => {
    mark.current = false;
  }, []);
}

/** Brings one of a row to its middle. Only the row moves: `scrollIntoView` would push the whole sheet aside as well. */
export function centre(row: HTMLElement | null, one: Element | null | undefined) {
  if (!row || !one) return;
  const r = row.getBoundingClientRect();
  const o = one.getBoundingClientRect();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollTo({ left: row.scrollLeft + o.left + o.width / 2 - r.left - r.width / 2, behavior: calm ? "auto" : "smooth" });
}

/**
 * A sheet of pearl: it comes up from below on a phone, and stands beside the
 * tree on a desk. The place makes room for it.
 */
export function Sheet({
  name,
  leaving,
  onClose,
  children,
  slim,
}: {
  name: string;
  leaving?: boolean;
  onClose?: () => void;
  children: ReactNode;
  slim?: boolean;
}) {
  const { w, wide, hold } = useStage();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef({ y: 0, t: 0, by: 0, on: false });

  // The place makes room for it, and it makes room for the keys.
  useEffect(() => {
    if (leaving) return;
    const b = box.current!;
    const v = window.visualViewport;
    let give = () => {};
    const room = () => {
      // With the keys out an iPhone shrinks its window and pushes the page up; the body is still as tall as the page.
      const tall = document.body.offsetHeight;
      const field = document.activeElement;
      const seen = v && tall - v.height > 120 && b.contains(field) && field!.matches("input, textarea") ? v.height : tall;
      const keys = seen < tall;
      const over = keys ? v!.offsetTop : 0;
      const under = Math.max(0, tall - seen - over);
      b.toggleAttribute("data-keys", keys);
      b.style.setProperty("--keys", `${Math.round(under)}px`);
      b.style.setProperty("--seen", `${Math.round(seen)}px`);
      const high = b.offsetHeight;
      give();
      give = hold(
        wide
          ? { left: b.offsetWidth + 40, top: 40, bottom: 40 }
          : keys && seen - high > 84
            ? { top: over + 12, bottom: under + high - 6 }
            : // Over a tall one there is only a strip left, and all of it counts.
              { top: tall - high < 240 ? 20 : 64, bottom: Math.min(high, tall * 0.78) - 6 },
      );
    };
    const eye = new ResizeObserver(room);
    eye.observe(b);
    v?.addEventListener("resize", room);
    v?.addEventListener("scroll", room);
    return () => {
      eye.disconnect();
      v?.removeEventListener("resize", room);
      v?.removeEventListener("scroll", room);
      b.style.setProperty("--keys", "0px");
      give();
    };
  }, [hold, wide, leaving]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const b = box.current!;
    if (!b.contains(before)) b.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!onClose || leaving) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onClose, leaving]);

  const pull = {
    onPointerDown: (e: React.PointerEvent) => {
      if (wide || !onClose) return;
      drag.current = { y: e.clientY, t: e.timeStamp, by: 0, on: true };
      e.currentTarget.setPointerCapture(e.pointerId);
      box.current!.style.transition = "none";
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d.on) return;
      d.by = Math.max(0, e.clientY - d.y);
      box.current!.style.translate = `0 ${d.by}px`;
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d.on) return;
      d.on = false;
      const b = box.current!;
      b.style.transition = "";
      const fast = d.by / Math.max(1, e.timeStamp - d.t) > 0.55;
      if (d.by > 110 || (fast && d.by > 24)) onClose?.();
      else b.style.translate = "";
    },
  };

  return (
    <>
      <div
        className="sheet"
        data-leaving={leaving || undefined}
        data-slim={slim || undefined}
        ref={box}
        role="dialog"
        aria-modal="false"
        aria-label={name}
        tabIndex={-1}
      >
        <div className="grab" {...pull} onPointerCancel={pull.onPointerUp} />
        {onClose && (
          <button className="shut" onClick={onClose} aria-label={w.close}>
            <Close />
          </button>
        )}
        <div className="inside">{children}</div>
      </div>
      {!leaving && <i className="hem" />}
    </>
  );
}
