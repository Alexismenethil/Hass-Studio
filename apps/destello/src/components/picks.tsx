"use client";
import type { CSSProperties, ReactNode } from "react";
import { AROUND_IDS, FRIEND_IDS, HAT_IDS, SHAPE_IDS, TOP_IDS, type AroundId, type FriendId, type HatId, type ShapeId, type TopId } from "@/world/ids";
import type { AirId } from "@/world/look";
import { BALLS, LIGHTS, SKY_IDS, TINTS, TREE_IDS, type BallsId, type LightsId, type RGB, type SkyId, type TintId, type TreeId } from "@/world/palettes";
import { Check, Spark } from "./icons";

/*
 * What one chooses by: small round pictures. Those of clay and those of the
 * place come cut from a few sheets (see tools/estudio.tsx); lights, balls and
 * weather are drawn here from their own colours.
 */
const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;
export const tintOf = (t: TintId) => css(TINTS[t]);

function Cut({ sheet, i, cols, rows, className = "" }: { sheet: string; i: number; cols: number; rows: number; className?: string }) {
  const x = i % cols;
  const y = Math.floor(i / cols);
  return (
    <span
      className={`cut ${className}`}
      aria-hidden="true"
      style={{
        backgroundImage: `url(/pick/${sheet}.webp)`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${(x / (cols - 1)) * 100}% ${(y / Math.max(1, rows - 1)) * 100}%`,
      }}
    />
  );
}
const THINGS = [...FRIEND_IDS, ...TOP_IDS, ...AROUND_IDS] as string[];
const thing = (kind: "friend" | "top" | "around", id: string) => {
  const at =
    kind === "friend"
      ? FRIEND_IDS.indexOf(id as FriendId)
      : kind === "top"
        ? FRIEND_IDS.length + TOP_IDS.indexOf(id as TopId)
        : FRIEND_IDS.length + TOP_IDS.length + AROUND_IDS.indexOf(id as AroundId);
  return <Cut sheet="things" i={at} cols={5} rows={Math.ceil(THINGS.length / 5)} />;
};
const place = (i: number) => <Cut sheet="views" i={i} cols={6} rows={3} className="full" />;

/** A snapshot hanging from its peg: closed under its foil, or with its picture. */
export const Snap = ({ tint, src, on, children }: { tint: TintId; src?: string; on?: ReactNode; children?: ReactNode }) => (
  <span className="snap" style={{ "--tint": tintOf(tint) } as CSSProperties}>
    {/* Already as small as it is shown. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <span className="film">{src ? <img key={src} src={src} alt="" /> : (on ?? <Spark size={0} />)}</span>
    {children}
  </span>
);
export const Ornament = ({ shape, tint, src }: { shape: ShapeId; tint: TintId; src?: string }) =>
  shape === "foto" ? (
    <span className="cut" aria-hidden="true">
      <Snap tint={tint} src={src} />
    </span>
  ) : (
    <Cut sheet={`gifts-${tint}`} i={SHAPE_IDS.indexOf(shape)} cols={4} rows={3} />
  );

const Bulb = ({ id, colors }: { id: string; colors: RGB[] }) => {
  const four = [0, 1, 2, 3].map((i) => css(colors[Math.floor((i * colors.length) / 4 + (colors.length > 6 ? 1.4 : 0)) % colors.length]));
  return (
    <svg className="cut full" viewBox="0 0 72 72" aria-hidden="true">
      <defs>
        {four.map((c, i) => (
          <radialGradient key={i} id={`${id}${i}`}>
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.28" stopColor={c} />
            <stop offset="0.45" stopColor={c} stopOpacity="0.5" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <rect width="72" height="72" fill="#17324a" />
      <path d="M-4 24C14 44 32 46 44 36S66 20 78 30" fill="none" stroke="#0c1d30" strokeWidth="2.4" />
      {(
        [
          [13, 41],
          [31, 47],
          [47, 38],
          [62, 28],
        ] as const
      ).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="14" fill={`url(#${id}${i})`} />
      ))}
    </svg>
  );
};
const Ball = ({ id, colors }: { id: string; colors: RGB[] }) => (
  <svg className="cut full" viewBox="0 0 72 72" aria-hidden="true">
    <defs>
      {colors.map((c, i) => (
        <radialGradient key={i} id={`${id}${i}`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.24" stopColor={css(c.map((v) => v * 0.75 + 0.25) as RGB)} />
          <stop offset="0.7" stopColor={css(c)} />
          <stop offset="1" stopColor={css(c.map((v) => v * 0.68) as RGB)} />
        </radialGradient>
      ))}
    </defs>
    <rect width="72" height="72" fill="#efeaf8" />
    {(
      [
        [24, 29, 13],
        [47, 26, 10],
        [42, 48, 14],
        [21, 52, 8],
      ] as const
    ).map(([x, y, r], i) => (
      <circle key={i} cx={x} cy={y} r={r} fill={`url(#${id}${i % colors.length})`} />
    ))}
  </svg>
);
const Weather = ({ id }: { id: AirId }) => {
  const dots: Record<AirId, ReactNode> = {
    nieve: [
      [20, 22, 2.6],
      [47, 18, 2],
      [33, 37, 3.2],
      [54, 42, 2.4],
      [18, 50, 2.2],
      [42, 57, 2.8],
    ].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" />),
    nevada: Array.from({ length: 26 }, (_, i) => (
      <circle key={i} cx={((i * 29.7) % 68) + 2} cy={(i * 17.3 + (i % 3) * 6) % 70} r={1.8 + (i % 4) * 0.8} fill="#fff" opacity={0.75 + (i % 2) * 0.25} />
    )),
    luciernagas: [
      [20, 44, 5],
      [36, 28, 7],
      [52, 46, 6],
      [42, 56, 4],
      [24, 22, 4],
    ].map(([x, y, r], i) => (
      <g key={i}>
        <circle cx={x} cy={y} r={r * 1.7} fill="#ffe27a" opacity="0.28" />
        <circle cx={x} cy={y} r={r * 0.62} fill="#fff3b0" />
      </g>
    )),
    linternas: [
      [24, 42, 1.15],
      [45, 25, 0.85],
      [53, 50, 0.7],
    ].map(([x, y, s], i) => (
      <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
        <circle r="15" fill="#ffb35c" opacity="0.3" />
        <path d="M-6 8C-9 1-8-8 0-9s9 10 6 17Z" fill="#ffc678" />
        <path d="M-4 8h8" stroke="#a4492f" strokeWidth="1.8" />
      </g>
    )),
    calma: (
      <>
        <circle cx="45" cy="25" r="10" fill="#fdf3ff" />
        <path d="M8 50h26M20 57h36" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  };
  const sky = id === "luciernagas" ? ["#1d2a6b", "#3a6a8a"] : id === "calma" ? ["#2a2f86", "#9d7fe0"] : ["#5a4fc0", "#e39bd0"];
  return (
    <svg className="cut full" viewBox="0 0 72 72" aria-hidden="true">
      <defs>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width="72" height="72" fill={`url(#w${id})`} />
      {dots[id]}
    </svg>
  );
};

export const PICTURE = {
  tree: (id: TreeId) => place(TREE_IDS.indexOf(id)),
  sky: (id: SkyId) => place(TREE_IDS.length + SKY_IDS.indexOf(id)),
  snow: (id: 0 | 1 | 2) => place(TREE_IDS.length + SKY_IDS.length + id),
  hat: (id: HatId) => place(TREE_IDS.length + SKY_IDS.length + 3 + HAT_IDS.indexOf(id)),
  lights: (id: LightsId) => <Bulb id={`l${id}`} colors={LIGHTS[id]} />,
  balls: (id: BallsId) =>
    id === "ninguna" ? (
      <svg className="cut full" viewBox="0 0 72 72" aria-hidden="true">
        <rect width="72" height="72" fill="#efeaf8" />
        <path d="M26 46 46 26" stroke="#b7afce" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="36" cy="36" r="16" fill="none" stroke="#b7afce" strokeWidth="2.6" />
      </svg>
    ) : (
      <Ball id={`b${id}`} colors={BALLS[id]} />
    ),
  top: (id: TopId) => thing("top", id),
  friends: (id: FriendId) => thing("friend", id),
  around: (id: AroundId) => thing("around", id),
  air: (id: AirId) => <Weather id={id} />,
};

export type Choice<T> = { id: T; label: string; picture: ReactNode };

/** A row of them. One, or several, may be on at the same time. */
export function Picks<T extends string | number>({
  label,
  of,
  on,
  pick,
  many,
  grid,
}: {
  label: string;
  of: Choice<T>[];
  on: T[];
  pick: (id: T) => void;
  many?: boolean;
  grid?: boolean;
}) {
  return (
    <div className="picks" data-grid={grid || undefined} role={many ? "group" : "radiogroup"} aria-label={label}>
      {of.map((c, i) => {
        const chosen = on.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            className="pick"
            style={{ "--i": i } as CSSProperties}
            role={many ? "checkbox" : "radio"}
            aria-checked={chosen}
            aria-label={c.label}
            title={c.label}
            onClick={() => pick(c.id)}
          >
            <span className="disc">{c.picture}</span>
            {many && chosen && (
              <span className="tick">
                <Check size={14} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
