"use client";
import { useEffect, useState } from "react";
import type { GiftData } from "@/lib/types";
import { Cta } from "./cta";
import { Bin, Lock } from "./icons";
import { Inside, type Ask } from "./inside";
import { Ornament } from "./picks";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

/** One gift, seen from close by. */
export function Card({
  gift,
  to,
  owner,
  open,
  photo,
  leaving,
  onClose,
  onOpened,
  onRemove,
}: {
  gift: GiftData;
  to: string;
  owner: boolean;
  open: boolean;
  photo: Ask;
  leaving?: boolean;
  onClose: () => void;
  onOpened: (id: string) => void;
  onRemove: (g: GiftData) => Promise<void>;
}) {
  const { w, world } = useStage();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const readable = owner && open && gift.message !== null;
  const [read, setRead] = useState(readable && gift.opened);

  useEffect(() => {
    if (!leaving) world?.approach(gift.seat, 1.25);
  }, [world, gift.seat, leaving]);
  // On its way before it is opened.
  useEffect(() => {
    if (readable && gift.shape === "foto") photo(gift.id).catch(() => undefined);
  }, [readable, gift, photo]);

  return (
    <Sheet name={`${w.giftFrom} ${gift.name}`} leaving={leaving} onClose={onClose} slim>
      <div className="make letter" data-read={read || undefined}>
        <h2 className="who">
          <Ornament shape={gift.shape} tint={gift.tint} />
          <span>
            <small>{w.giftFrom}</small> {gift.name}
          </span>
        </h2>
        {read ? (
          <Inside gift={gift} photo={photo} />
        ) : readable ? (
          <Cta
            onClick={() => {
              setRead(true);
              void world?.unwrap(gift.id);
              onOpened(gift.id);
            }}
          >
            {w.openOne}
          </Cta>
        ) : (
          <p className="lead sealed">
            <Lock />
            {owner ? w.waits : w.onlyFor(to, gift.shape === "foto")}
          </p>
        )}
        {owner && (
          <div className="end">
            {sure ? (
              <>
                <span>{w.removeSure}</span>
                <button
                  className="plain bad"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void onRemove(gift).finally(() => setBusy(false));
                  }}
                >
                  {w.removeIt}
                </button>
                <button className="plain" onClick={() => setSure(false)}>
                  {w.keep}
                </button>
              </>
            ) : (
              <button className="plain dim" onClick={() => setSure(true)}>
                <Bin />
                {w.removeIt}
              </button>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
