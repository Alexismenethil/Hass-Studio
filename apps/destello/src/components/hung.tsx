"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mine } from "@/lib/kept";
import type { TreeData } from "@/lib/types";
import { Cta } from "./cta";
import { Spark } from "./icons";
import { Sheet } from "./sheet";
import { useStage } from "./stage";

/** The light is already on the tree: now, one's own, or back to it. */
export function Hung({ to, leaving, onClose, onShare }: { to: TreeData; leaving?: boolean; onClose: () => void; onShare: () => void }) {
  const { w } = useStage();
  const router = useRouter();
  const [own] = useState(() => mine.last()?.slug);
  return (
    <Sheet name={w.hung(to.name)} leaving={leaving} onClose={onClose}>
      <div className="make">
        <h2>{w.hung(to.name)}</h2>
        {!own && <p className="lead">{w.hungLead}</p>}
        <Cta icon={<Spark size={16} />} onClick={() => router.push(own ? `/${own}` : "/?nuevo")}>
          {own ? w.return : w.plant}
        </Cta>
        <button className="plain" onClick={onShare}>
          {w.shareTheirs(to.name)}
        </button>
      </div>
    </Sheet>
  );
}
