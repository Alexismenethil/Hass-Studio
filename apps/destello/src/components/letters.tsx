"use client";
import { useEffect, useRef, useState } from "react";
import type { TreeData } from "@/lib/types";
import { Cta } from "./cta";
import { Arrow, Spark } from "./icons";
import { Inside, type Ask } from "./inside";
import { Ornament } from "./picks";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

const rest = (ms: number) => new Promise((f) => setTimeout(f, ms));

/** The 25th: one gift after another opens, and each wish goes up to the sky. */
export function Letters({
  t,
  photo,
  leaving,
  onOpened,
  onNight,
  onClose,
}: {
  t: TreeData;
  photo: Ask;
  leaving?: boolean;
  onOpened: (id: string) => void;
  onNight: (on: boolean) => void;
  onClose: () => void;
}) {
  const { w, world, wide, hold } = useStage();
  const [list] = useState(() => t.gifts.filter((g) => !g.opened));
  const [i, setI] = useState(0);
  const [out, setOut] = useState(false);
  const g = list[i];
  const end = !g;
  const did = useRef("");

  useEffect(() => {
    if (!g || did.current === g.id) return;
    did.current = g.id;
    setOut(false);
    world?.approach(g.seat, 1.15);
    let gone = false;
    // A photo is asked for on the way there, and waited for a little; the next one, as soon as this one is here.
    const here = g.shape === "foto" ? photo(g.id).catch(() => undefined) : Promise.resolve();
    void here.then(() => {
      const next = list.slice(i + 1).find((x) => x.shape === "foto");
      if (!gone && next) photo(next.id).catch(() => undefined);
    });
    void Promise.all([rest(world ? 1250 : 0), Promise.race([here, rest(5000)])]).then(() => {
      if (gone) return;
      void world?.unwrap(g.id);
      setOut(true);
      onOpened(g.id);
    });
    return () => {
      gone = true;
      did.current = "";
    };
    // The list and what it says do not change while it is being read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, world]);

  useEffect(() => {
    if (!end || leaving) return;
    const give = hold(wide ? { left: Math.min(innerWidth * 0.42, 660), top: 24, bottom: 24 } : { top: Math.min(210, innerHeight * 0.3), bottom: 104 });
    // Night falls for it, whatever the hour was.
    world?.setLook({ ...t.look, sky: "aurora" });
    onNight(true);
    world?.look2("sky", 0);
    world?.hassi.feel("love", 3, ["happy", 4]);
    world?.hassi.use("cheer", 3);
    world?.pets.cheer();
    const id = setTimeout(() => void world?.fireworks(12), 700);
    return () => {
      clearTimeout(id);
      give();
      onNight(false);
      world?.setLook(t.look);
    };
    // Its look does not change meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end, leaving, world, wide, hold]);

  if (end)
    return (
      <div className="merry" data-leaving={leaving || undefined}>
        <h2>{w.merry(t.name)}</h2>
        <p>{w.merryLead}</p>
        <Cta onClick={onClose} icon={<Spark size={16} />}>
          {w.finish}
        </Cta>
      </div>
    );
  return out ? (
    <Sheet key={g.id} name={`${w.giftFrom} ${g.name}`} leaving={leaving} onClose={onClose} slim>
      <div className="make letter" data-read>
        <h2 className="who">
          <Ornament shape={g.shape} tint={g.tint} />
          <span>
            <small>{w.giftFrom}</small> {g.name}
          </span>
        </h2>
        <Inside gift={g} photo={photo} />
        <Cta onClick={() => setI(i + 1)} icon={<Arrow />}>
          {w.nextOne}
          <em>
            {i + 1}/{list.length}
          </em>
        </Cta>
      </div>
    </Sheet>
  ) : null;
}
