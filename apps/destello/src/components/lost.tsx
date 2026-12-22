"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { PLAIN, type Look } from "@/world/look";
import { Cta } from "./cta";
import { Edges } from "./edges";
import { Spark } from "./icons";
import { useRoom } from "./room";
import { useStage } from "./stage";

const BARE: Look = { ...PLAIN, sky: "aurora", friends: ["zorro"], around: ["farolitos"], air: "nevada" };

/** Nothing here but the valley, and a way to something better: planting one, or trying again. */
export function Lost({ title, lead, again }: { title: string; lead?: string; again?: () => void }) {
  const { world, w, show } = useStage();
  const router = useRouter();
  useEffect(() => {
    if (!world) return;
    world.look2("whole", 0);
    void show(BARE, []);
  }, [world, show]);
  const acts = useRef<HTMLDivElement>(null);
  useRoom(acts, true);
  return (
    <main className="page tree lost" data-sky="aurora">
      <Edges sky="aurora" />
      <div className="say">
        <h1>
          <span className="line">{title}</span>
        </h1>
        {lead && <p>{lead}</p>}
        <div className="acts" ref={acts}>
          <Cta icon={<Spark size={16} />} onClick={again ?? (() => router.push("/"))}>
            {again ? w.again : w.plant}
          </Cta>
        </div>
      </div>
    </main>
  );
}
