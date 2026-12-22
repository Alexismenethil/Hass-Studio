"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, whyOf } from "@/lib/api";
import { mine, type Mine } from "@/lib/kept";
import { NAME } from "@/lib/types";
import type { ShapeId } from "@/world/ids";
import { PLAIN, surprise, type Look } from "@/world/look";
import { SKIES, SKY_IDS, TREE_IDS, type TintId } from "@/world/palettes";
import { Bulbs } from "./bulbs";
import { Cta } from "./cta";
import { Edges } from "./edges";
import { Dice, GitHub, Instagram, LinkedIn, Spark } from "./icons";
import { PICTURE, Picks } from "./picks";
import { useRoom } from "./room";
import { Sheet, useBack, useLeaving } from "./sheet";
import { useStage } from "./stage";
import { Visit } from "./visit";

/** How the place looks to whoever arrives: a tree that many have already lit. */
const PARTY: Look = { ...PLAIN, friends: ["pinguino", "oso", "alpaca"], around: ["tren", "regalos", "farolitos"] };
const HUNG = (
  [
    ["esfera", "rubi"],
    ["corazon", "rosa"],
    ["caja", "lila"],
    ["hassi", "menta"],
    ["estrella", "mantequilla"],
    ["foto", "rubi"],
    ["campana", "rubi"],
    ["esfera", "azul"],
    ["galleta", "rubi"],
    ["baston", "rubi"],
    ["luna", "lila"],
    ["copo", "azul"],
    ["corazon", "durazno"],
    ["esfera", "mantequilla"],
    ["gorrito", "rubi"],
    ["hassi", "lila"],
    ["estrella", "rosa"],
    ["foto", "menta"],
    ["caja", "durazno"],
    ["campana", "azul"],
    ["paneton", "rubi"],
    ["corazon", "rubi"],
    ["luna", "mantequilla"],
    ["esfera", "lila"],
  ] as [ShapeId, TintId][]
).map(([shape, tint], i) => ({ id: `s${i}`, seat: i, shape, tint }));

type Panel = "create" | "enter" | "visit";

export function Landing({ fresh }: { fresh: boolean }) {
  const { world, flat, w, lang, scene, show, say, note, planting } = useStage();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel | null>(fresh ? "create" : null);
  const [look, setLook] = useState<Look>(PLAIN);
  const [own, setOwn] = useState<Mine | null>(null);
  const [gone, setGone] = useState(false);
  const started = useRef(false);
  const acts = useRef<HTMLDivElement>(null);
  const { is, leaving } = useLeaving(panel);
  const release = useBack(panel !== null && !gone, () => setPanel(null));

  useEffect(() => setOwn(mine.last()), []);

  useEffect(() => {
    if (!world || started.current) return;
    started.current = true;
    void show(panel === "create" ? look : PARTY, panel === "create" ? [] : HUNG).then(() => {
      if (!fresh) setTimeout(() => say(w.hassi.hello, 3), 500);
    });
    world.look2("whole", 0);
  }, [world, show, say, w, fresh, panel, look]);

  // The title takes the sky, or the left side of a desk.
  useRoom(acts, !panel && !gone);

  const open = (which: Panel) => {
    setPanel(which);
    if (which !== "create" || !world) return;
    void world.setGifts([]);
    world.setLook(look);
    world.look2("tree", 0);
  };
  const close = () => {
    setPanel(null);
    if (!world) return;
    world.setLook(PARTY);
    void world.setGifts(HUNG);
    world.look2("whole", 0);
  };
  const dress = (l: Look) => {
    setLook(l);
    world?.setLook(l);
  };

  const plant = async (name: string, website: string) => {
    const { key, tree } = await api.plant({ name, look, lang, website });
    mine.keep({ slug: tree.slug, key, name: tree.name, seen: [], tree: tree.look.tree });
    planting.current = world ? world.plant(tree.look) : Promise.resolve();
    release();
    setGone(true);
    setPanel(null);
    router.replace(`/${tree.slug}`);
  };

  const sky = panel === "create" && !flat ? look.sky : PARTY.sky;
  return (
    <main className="page home" data-sky={sky} data-ink={SKIES[sky].ink} data-quiet={panel || gone ? "" : undefined} data-scene={scene}>
      <Edges sky={sky} />
      <header className="brand">
        <Spark />
        <b>Destello</b>
      </header>
      <div className="say">
        <h1>
          <span className="line">{w.title[0]}</span> <Bulbs text={w.title[1]} lit={scene !== "waiting"} after={8} />
        </h1>
        <p>{w.lead}</p>
        <div className="acts" ref={acts}>
          {own ? (
            <>
              <Cta onClick={() => router.push(`/${own.slug}`)} icon={<Spark size={16} />}>
                {w.return}
              </Cta>
              <button className="quiet" onClick={() => open("visit")}>
                {w.friend}
              </button>
            </>
          ) : (
            <>
              <Cta onClick={() => open("create")} icon={<Spark size={16} />}>
                {w.plant}
              </Cta>
              <button className="quiet" onClick={() => open("enter")}>
                {w.have}
              </button>
            </>
          )}
        </div>
      </div>
      <footer className="foot">
        <div>
          <a href="https://byhass.com" target="_blank" rel="noopener">
            {w.by}
          </a>
          <nav>
            <a href="https://www.linkedin.com/in/alexis-huaman%C3%AD-rivera-67a891274/" target="_blank" rel="noopener me" aria-label="LinkedIn">
              <LinkedIn />
            </a>
            <a href="https://www.instagram.com/alexis_assl" target="_blank" rel="noopener me" aria-label="Instagram">
              <Instagram />
            </a>
            <a href="https://github.com/Alexismenethil" target="_blank" rel="noopener me" aria-label="GitHub">
              <GitHub />
            </a>
          </nav>
        </div>
        <button
          onClick={() => {
            document.cookie = `lang=${lang === "es" ? "en" : "es"};path=/;max-age=31536000;samesite=lax`;
            location.reload();
          }}
          aria-label={w.otherLabel}
        >
          {w.other}
        </button>
      </footer>
      {is === "create" && <Create key="create" leaving={leaving || gone} look={look} dress={dress} onClose={close} onPlant={plant} />}
      {is === "enter" && (
        <Enter key="enter" leaving={leaving} onClose={() => setPanel(null)} onEnter={(slug) => (release(), router.replace(`/${slug}`))} note={note} />
      )}
      {is === "visit" && (
        <Visit
          key="visit"
          leaving={leaving}
          onClose={() => setPanel(null)}
          onPlant={() => open("create")}
          onGo={(to) => {
            release();
            // The page reads a key in its address as it opens.
            if (to.includes("#")) location.replace(to);
            else router.replace(to);
          }}
        />
      )}
    </main>
  );
}

function Create({
  look,
  dress,
  leaving,
  onClose,
  onPlant,
}: {
  look: Look;
  dress: (l: Look) => void;
  leaving?: boolean;
  onClose: () => void;
  onPlant: (name: string, website: string) => Promise<void>;
}) {
  const { w, world, say, note, touch } = useStage();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [nudge, setNudge] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const trap = useRef<HTMLInputElement>(null);
  const trees = useMemo(() => TREE_IDS.map((id) => ({ id, label: w.names.tree[id], picture: PICTURE.tree(id) })), [w]);
  const skies = useMemo(() => SKY_IDS.map((id) => ({ id, label: w.names.sky[id], picture: PICTURE.sky(id) })), [w]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNudge((n) => n + 1);
      field.current?.focus();
      return;
    }
    field.current?.blur();
    setBusy(true);
    try {
      await onPlant(name, trap.current?.value ?? "");
    } catch (err) {
      setBusy(false);
      note(w.trouble[whyOf(err)]);
      world?.hassi.feel("sad", 2);
    }
  };
  return (
    <Sheet name={w.plant} leaving={leaving} onClose={busy ? undefined : onClose}>
      <form onSubmit={send} className="make">
        <label className="ask" key={nudge} data-nudge={nudge || undefined}>
          <span>{w.yourName}</span>
          <input
            ref={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // A phone's own key puts the keyboard away, and the button to plant comes back.
              if (e.key !== "Enter" || !touch) return;
              e.preventDefault();
              e.currentTarget.blur();
            }}
            maxLength={NAME}
            placeholder={w.name}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="done"
            spellCheck={false}
          />
        </label>
        <input ref={trap} className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <Picks label={w.yourTree} of={trees} on={[look.tree]} pick={(tree) => dress({ ...look, tree })} />
        <Picks label={w.yourSky} of={skies} on={[look.sky]} pick={(sky) => dress({ ...look, sky })} />
        <div className="row">
          <button
            type="button"
            className="round line"
            aria-label={w.surprise}
            title={w.surprise}
            onClick={() => {
              dress(surprise());
              world?.wave(0, 2, 0);
              world?.on.sound?.("star", 0.7);
              world?.hassi.feel("wow", 0.9, ["happy", 1.4]);
              world?.hassi.hop(1);
              say(w.hassi.surprise, 1.8);
            }}
          >
            <Dice />
          </button>
          <Cta type="submit" busy={busy} icon={<Spark size={16} />}>
            {busy ? w.planting : w.plant}
          </Cta>
        </div>
      </form>
    </Sheet>
  );
}

function Enter({ leaving, onClose, onEnter, note }: { leaving?: boolean; onClose: () => void; onEnter: (slug: string) => void; note: (t: string) => void }) {
  const { w } = useStage();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setBusy(true);
    try {
      const t = await api.enter(key);
      mine.keep({ slug: t.slug, key: t.key, name: t.name, seen: mine.of(t.slug)?.seen ?? [] });
      onEnter(t.slug);
    } catch (err) {
      const why = whyOf(err);
      note(w.trouble[why === "missing" ? "key" : why]);
      setBusy(false);
    }
  };
  return (
    <Sheet name={w.enterTitle} leaving={leaving} onClose={onClose}>
      <form onSubmit={send} className="make">
        <h2>{w.enterTitle}</h2>
        <p className="lead">{w.enterLead}</p>
        <label className="ask code">
          <span className="sr">{w.key}</span>
          <input
            value={key}
            onChange={(e) => setKey(e.target.value.toUpperCase())}
            placeholder="••••-••••-••••"
            maxLength={24}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="go"
          />
        </label>
        <Cta type="submit" busy={busy}>
          {w.enter}
        </Cta>
      </form>
    </Sheet>
  );
}
