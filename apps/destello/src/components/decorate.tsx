"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { musicFrom, playing } from "@/lib/music";
import type { TabId, Words } from "@/lib/words";
import { AROUND_IDS, FRIEND_IDS, HAT_IDS, TOP_IDS } from "@/world/ids";
import { AIR_IDS, surprise, type Look } from "@/world/look";
import { BALLS_IDS, LIGHTS_IDS, SKY_IDS, TREE_IDS } from "@/world/palettes";
import type { ViewId } from "@/world/world";
import { Bells, Dice, MusicBox, Mute, Note } from "./icons";
import { PICTURE, Picks, type Choice } from "./picks";
import { centre, Sheet } from "./sheet";
import { useStage } from "./stage";

const TABS: TabId[] = ["tree", "lights", "friends", "sky", "top", "balls", "around", "air", "snow", "hat", "music"];
const VIEW: Record<TabId, Exclude<ViewId, "gift">> = {
  tree: "tree",
  snow: "tree",
  lights: "lights",
  balls: "lights",
  top: "top",
  friends: "friends",
  around: "around",
  sky: "sky",
  air: "sky",
  hat: "hassi",
  music: "whole",
};

/** Everything that makes a tree one's own. What is touched is seen at once, and kept by itself. */
export function Decorate({
  look,
  music,
  dress,
  tune,
  leaving,
  onClose,
}: {
  look: Look;
  music: string;
  dress: (l: Look) => void;
  tune: (music: string) => void;
  leaving?: boolean;
  onClose: () => void;
}) {
  const { w, world, say } = useStage();
  const [tab, setTab] = useState<TabId>("tree");
  const tabs = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (leaving) return;
    world?.look2(VIEW[tab], 0);
    centre(tabs.current, tabs.current?.querySelector('[aria-selected="true"]'));
  }, [world, tab, leaving]);

  const n = w.names;
  const rows = useMemo(() => {
    const of = <T extends string | number>(ids: readonly T[], names: Record<T, string>, picture: (id: T) => Choice<T>["picture"]) =>
      ids.map((id) => ({ id, label: names[id], picture: picture(id) }));
    return {
      tree: of(TREE_IDS, n.tree, PICTURE.tree),
      sky: of(SKY_IDS, n.sky, PICTURE.sky),
      snow: of([0, 1, 2] as const, n.snow, PICTURE.snow),
      lights: of(LIGHTS_IDS, n.lights, PICTURE.lights),
      balls: of(BALLS_IDS, n.balls, PICTURE.balls),
      top: of(TOP_IDS, n.top, PICTURE.top),
      friends: of(FRIEND_IDS, n.friends, PICTURE.friends),
      around: of(AROUND_IDS, n.around, PICTURE.around),
      air: of(AIR_IDS, n.air, PICTURE.air),
      hat: of(HAT_IDS, n.hat, PICTURE.hat),
    };
  }, [n]);

  const put = (next: Look) => {
    dress(next);
    world?.on.sound?.("pop", 0.8);
  };
  const row = () => {
    switch (tab) {
      case "music":
        return <Music music={music} tune={tune} />;
      case "friends":
        return (
          <Picks
            key={tab}
            many
            label={w.tabs[tab]}
            of={rows.friends}
            on={look.friends}
            pick={(id) => put({ ...look, friends: look.friends.includes(id) ? look.friends.filter((f) => f !== id) : [...look.friends, id].slice(-3) })}
          />
        );
      case "around":
        return (
          <Picks
            key={tab}
            many
            label={w.tabs[tab]}
            of={rows.around}
            on={look.around}
            pick={(id) => put({ ...look, around: look.around.includes(id) ? look.around.filter((f) => f !== id) : [...look.around, id] })}
          />
        );
      default:
        return (
          <Picks<string | number>
            key={tab}
            label={w.tabs[tab]}
            of={rows[tab] as Choice<string | number>[]}
            on={[look[tab]]}
            pick={(id) => put({ ...look, [tab]: id })}
          />
        );
    }
  };
  const called =
    tab === "music"
      ? tuneName(w, music)
      : tab === "friends"
        ? look.friends.map((f) => n.friends[f]).join(", ") || w.upTo
        : tab === "around"
          ? look.around.map((f) => n.around[f]).join(", ") || w.tabs.around
          : (n[tab] as Record<string | number, string>)[look[tab]];

  return (
    <Sheet name={w.decorate} leaving={leaving} slim>
      <div className="trim">
        <header>
          <h2 key={called}>{called}</h2>
          <button
            className="round small line"
            aria-label={w.surprise}
            title={w.surprise}
            onClick={() => {
              put(surprise());
              world?.look2("whole", 0);
              world?.wave(0, 2, 0);
              world?.hassi.feel("wow", 0.9, ["happy", 1.4]);
              world?.hassi.hop(1);
              say(w.hassi.surprise, 1.8);
            }}
          >
            <Dice />
          </button>
          <button className="done" onClick={onClose}>
            {w.done}
          </button>
        </header>
        {row()}
        <div className="tabs" role="tablist" ref={tabs}>
          {TABS.map((id) => (
            <button key={id} role="tab" aria-selected={id === tab} onClick={() => setTab(id)}>
              {w.tabs[id]}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

const tuneName = (w: Words, music: string) => {
  const p = playing(music);
  return p.kind === "tune" ? w.tunes[p.tune] : p.kind === "none" ? w.silence : w.mySong;
};

function Music({ music, tune }: { music: string; tune: (m: string) => void }) {
  const { w, note } = useStage();
  const now = playing(music);
  const own = now.kind === "youtube" || now.kind === "spotify";
  const [asking, setAsking] = useState(own);
  const [link, setLink] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const use = (e: React.FormEvent) => {
    e.preventDefault();
    const kept = musicFrom(link);
    if (!kept) {
      note(w.songBad);
      return;
    }
    field.current?.blur();
    tune(kept);
    note(w.songSet(playing(kept).kind === "youtube"));
  };
  return (
    <div className="tunes">
      <div className="four" role="radiogroup" aria-label={w.tabs.music}>
        {(
          [
            ["navidad", w.tunes.navidad, <Bells key="i" />],
            ["caja", w.tunes.caja, <MusicBox key="i" />],
            ["silencio", w.silence, <Mute key="i" />],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            role="radio"
            aria-checked={!asking && (now.kind === "tune" ? now.tune === id : now.kind === "none" && id === "silencio")}
            onClick={() => {
              setAsking(false);
              tune(id);
            }}
          >
            {icon}
            {label}
          </button>
        ))}
        <button
          role="radio"
          aria-checked={asking || own}
          onClick={() => {
            setAsking(true);
            setTimeout(() => field.current?.focus(), 60);
          }}
        >
          <Note />
          {w.mySong}
        </button>
      </div>
      {(asking || own) && (
        <form onSubmit={use} className="paste">
          <input
            ref={field}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={w.songLink}
            aria-label={w.songLink}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          <button className="done" type="submit" disabled={!link.trim()}>
            {w.songUse}
          </button>
        </form>
      )}
    </div>
  );
}
