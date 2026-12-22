"use client";
import { useEffect } from "react";
import { SKIES, type SkyId } from "@/world/palettes";

/**
 * What a phone paints round the page follows the sky. Chrome goes by the theme
 * colour. Safari goes by what is fixed at the edges and then holds on to it, so
 * each sky brings its own two.
 */
export function Edges({ sky }: { sky: SkyId }) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", SKIES[sky].edge);
  }, [sky]);
  return (
    <>
      <i key={`${sky} up`} className="brim" />
      <i key={`${sky} low`} className="brim low" />
    </>
  );
}
