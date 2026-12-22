"use client";
import { useEffect, type RefObject } from "react";
import { useStage } from "./stage";

/**
 * Leaves the tree whatever the words above and the buttons below do not take,
 * on whatever screen: a page opened from a chat is a good deal lower than the
 * phone it is on.
 */
export function useRoom(acts: RefObject<HTMLElement | null>, on: boolean, again?: unknown) {
  const { hold, wide } = useStage();
  useEffect(() => {
    if (!on) return;
    let here = true;
    let give = () => {};
    const fit = () => {
      if (!here) return;
      give();
      const b = acts.current;
      const words = b?.previousElementSibling as HTMLElement | null | undefined;
      give = hold(
        wide || !b || !words
          ? { left: wide ? Math.min(innerWidth * 0.42, 660) : 0, top: 24, bottom: 24 }
          : { top: words.offsetTop + words.offsetHeight, bottom: (b.offsetParent as HTMLElement).offsetHeight - b.offsetTop + 4 },
      );
    };
    fit();
    void document.fonts.ready.then(fit);
    addEventListener("resize", fit);
    return () => {
      here = false;
      removeEventListener("resize", fit);
      give();
    };
  }, [acts, on, again, hold, wide]);
}
