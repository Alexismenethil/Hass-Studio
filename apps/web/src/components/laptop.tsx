"use client";
import { useCallback, useState, type ComponentProps, type ReactNode } from "react";
import { isCloudinary, isVideo } from "@/lib/content";
import { imageSource, PHONE, sizedSource } from "@/lib/media";

/**
 * cover: fills the display. contain: portrait screens (phones) float over a
 * blurred copy. scroll: full-page website captures travel inside the display.
 */
export type Fit = "cover" | "contain" | "scroll";

// From this width on a tall capture is a website's page, not a phone's screen.
const PAGE = 1360;

export function useFits(count: number) {
  const [fits, setFits] = useState<Fit[]>(() => Array.from({ length: count }, () => "cover"));
  const detect = useCallback((i: number, w: number, h: number, video: boolean) => {
    if (!w || !h) return;
    const ratio = h / w;
    const fit: Fit = !video && w >= PAGE && ratio > 0.8 ? "scroll" : ratio > 0.8 ? "contain" : "cover";
    setFits((prev) => (prev[i] === fit ? prev : prev.map((f, k) => (k === i ? fit : f))));
  }, []);
  return [fits, detect] as const;
}

/** One optimized URL per screen, shared by every copy of it on the page. */
export const screenSource = (src: string) =>
  isVideo(src) ? src : imageSource(src, 960, 600);

/** A capture on a screen; a phone gets it no wider than PAGE, all useFits has to see. */
export function ScreenImage({ src, ...img }: { src: string } & Omit<ComponentProps<"img">, "src">) {
  return (
    <picture>
      {isCloudinary(src) && <source media={PHONE} srcSet={sizedSource(src, PAGE)} />}
      <img src={screenSource(src)} {...img} />
    </picture>
  );
}

const frame = (lazy?: boolean) => (
  <img
    className="laptop-frame"
    src="/images/laptop-frontal.webp"
    alt=""
    width={1586}
    height={992}
    draggable={false}
    loading={lazy ? "lazy" : undefined}
    decoding="async"
  />
);

export function Laptop({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={"laptop " + className}>
      {frame()}
      <div className="laptop-screen">{children}</div>
    </div>
  );
}

/**
 * The photographed laptop cut at its hinge, so the lid can open in 3D (driven by
 * --lid, --power, --flash). `lazy` when it stands below the opening.
 */
export function OpeningLaptop({
  children,
  className = "",
  lazy,
}: {
  children: ReactNode;
  className?: string;
  lazy?: boolean;
}) {
  return (
    <div className={"laptop laptop-main " + className}>
      <div className="laptop-lid">
        <div className="laptop-lid-front">
          {frame(lazy)}
          <div className="laptop-screen">
            {children}
            <span className="screen-power" aria-hidden="true" />
          </div>
        </div>
        <span className="laptop-lid-back" aria-hidden="true" />
      </div>
      <div className="laptop-base">{frame(lazy)}</div>
    </div>
  );
}
