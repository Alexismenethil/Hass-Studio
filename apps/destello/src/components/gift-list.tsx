"use client";
import { useEffect, useState } from "react";
import type { Photo } from "@/lib/photo";
import type { TreeData } from "@/lib/types";
import { Cta } from "./cta";
import { Arrow } from "./icons";
import { Ornament } from "./picks";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

/** How long is left, written in dots. */
export function Left({ until }: { until: string }) {
  const { w } = useStage();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const d = Math.floor(s / 86400);
  return (
    <span className="left" role="timer">
      {d > 0 && (
        <>
          {d}
          <small>{w.days}</small>{" "}
        </>
      )}
      {two(Math.floor(s / 3600) % 24)}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}
    </span>
  );
}

/** Everything that has been left on one's tree. */
export function GiftList({
  t,
  open,
  shots,
  leaving,
  onClose,
  onPick,
  onShare,
}: {
  t: TreeData;
  open: boolean;
  /** The photos that have been opened, as small as they hang. */
  shots: Record<string, Photo>;
  leaving?: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  onShare: () => void;
}) {
  const { w } = useStage();
  return (
    <Sheet name={w.gifts} leaving={leaving} onClose={onClose}>
      <div className="make">
        {open ? (
          <h2>{w.gifts}</h2>
        ) : (
          <h2 className="until">
            <small>{w.openIn}</small>
            <Left until={t.opens} />
          </h2>
        )}
        {t.gifts.length ? (
          <ul className="gifts">
            {[...t.gifts].reverse().map((g) => (
              <li key={g.id}>
                <button onClick={() => onPick(g.id)} data-new={(open && !g.opened) || undefined}>
                  <span className="disc">
                    <Ornament shape={g.shape} tint={g.tint} src={shots[g.id]?.src} />
                  </span>
                  {g.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="lead">{w.noGifts}</p>
            <Cta onClick={onShare} icon={<Arrow />}>
              {w.share}
            </Cta>
          </>
        )}
      </div>
    </Sheet>
  );
}
