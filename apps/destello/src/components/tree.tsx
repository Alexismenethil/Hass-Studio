"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api, whyOf } from "@/lib/api";
import { friends, mine } from "@/lib/kept";
import { readKey } from "@/lib/key";
import { photoOf, type Photo } from "@/lib/photo";
import type { GiftData, TreeData } from "@/lib/types";
import { PLAIN, type Look } from "@/world/look";
import { SKIES } from "@/world/palettes";
import { Bulbs } from "./bulbs";
import { Card } from "./card";
import { Cta } from "./cta";
import { Decorate } from "./decorate";
import { Edges } from "./edges";
import { Give } from "./give";
import { GiftList } from "./gift-list";
import { Hung } from "./hung";
import { Arrow, Brush, Present, Share as ShareIcon, Spark } from "./icons";
import { Letters } from "./letters";
import { Share } from "./share";
import { useRoom } from "./room";
import { useBack, useLeaving } from "./sheet";
import { useStage } from "./stage";

export type Panel = { is: "give" | "gifts" | "decorate" | "letters" | "hung" } | { is: "share"; fresh?: boolean } | { is: "gift"; id: string };

/** Someone's tree: to leave a light on it, or, with its key, to look after it. */
export function Tree({ first, photos }: { first: TreeData; photos: boolean }) {
  const { world, flat, w, scene, show, say, note, onTap, plays, planting } = useStage();
  const router = useRouter();
  const [t, setT] = useState(first);
  // Undefined until this phone has looked for the key; null if it has none.
  const [key, setKey] = useState<string | null | undefined>(undefined);
  // The tree of whoever is visiting this one, if they have it.
  const [own, setOwn] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  // While Hassi is at work the page keeps quiet: it only takes the name away when it flies.
  const [busy, setBusy] = useState<false | "plant" | "fly">(false);
  const [open, setOpen] = useState(first.open);
  const [night, setNight] = useState(false);
  const { is, leaving } = useLeaving(panel);
  useBack(panel !== null, () => setPanel(null));

  // What things that take a while look at when they are done.
  const at = useRef({ t, busy, panel, key });
  useEffect(() => {
    at.current = { t, busy, panel, key };
  });

  // ————— whose it is
  const asked = useRef<string | null>(null);
  useEffect(() => {
    let gone = false;
    const hash = new URLSearchParams(location.hash.slice(1)).get("llave");
    if (hash) {
      asked.current = hash;
      history.replaceState(null, "", location.pathname);
    }
    const kept = mine.of(first.slug);
    const k = (asked.current && readKey(asked.current)) || kept?.key || null;
    setKey(kept ? kept.key : k ? undefined : null);
    setOwn(mine.last()?.slug ?? null);
    if (!k) return;
    void api
      .tree(first.slug, k)
      .then((fresh) => {
        if (gone) return;
        if (fresh.mine) {
          mine.keep({ slug: fresh.slug, key: k, name: fresh.name, seen: kept?.seen ?? fresh.gifts.map((g) => g.id), tree: fresh.look.tree });
          setKey(k);
          if (!at.current.busy) setT((was) => ({ ...fresh, gifts: was.gifts.length > fresh.gifts.length ? was.gifts : fresh.gifts }));
        } else {
          setKey(null);
          if (asked.current) note(w.trouble.key);
        }
      })
      .catch(() => !gone && setKey(kept?.key ?? null));
    return () => {
      gone = true;
    };
  }, [first.slug, note, w]);

  // To come back to it another day.
  useEffect(() => {
    if (key === null) friends.met({ slug: first.slug, name: first.name, tree: first.look.tree });
  }, [key, first]);

  useEffect(() => plays(t.music), [plays, t.music]);
  useEffect(() => () => plays(""), [plays]);
  useEffect(() => {
    // The page may be left open until the very minute.
    const left = Date.parse(t.opens) - Date.now();
    if (open || left > 2 ** 31 - 1) return;
    const id = setTimeout(
      () => {
        setOpen(true);
        if (at.current.key) void api.tree(first.slug, at.current.key).then(setT, () => undefined);
      },
      Math.max(0, left) + 1500,
    );
    return () => clearTimeout(id);
  }, [t.opens, open, first.slug]);

  /** Hassi hangs the last ones, one after another; the rest is simply there. */
  const receive = useCallback(
    async (gifts: GiftData[], news: GiftData[]) => {
      if (!news.length) return;
      setBusy("fly");
      const shown = news.slice(-2);
      let there = gifts.filter((g) => !shown.includes(g));
      say(w.hassi.arrived(news.length), 3);
      await new Promise((f) => setTimeout(f, 900));
      for (const g of shown) {
        there = [...there, g];
        await world?.hang(g, there);
        setT((was) => ({ ...was, gifts: there }));
      }
      setBusy(false);
    },
    [world, say, w],
  );

  // ————— the curtain
  const started = useRef(false);
  useEffect(() => {
    if ((!world && !flat) || key === undefined || started.current) return;
    started.current = true;
    void (async () => {
      const { t } = at.current;
      if (planting.current) {
        setBusy("plant");
        await planting.current;
        planting.current = null;
        setBusy(false);
        setPanel({ is: "share", fresh: true });
        return;
      }
      const seen = key ? mine.of(t.slug)?.seen : null;
      const news = seen ? t.gifts.filter((g) => !seen.includes(g.id)) : [];
      const late = news.slice(-2);
      const before = t.gifts.filter((g) => !late.includes(g));
      if (late.length && world) setT((was) => ({ ...was, gifts: before }));
      world?.look2("whole", 0);
      await show(t.look, late.length ? before : t.gifts);
      if (late.length && world) await receive(t.gifts, news);
      if (key) {
        mine.saw(
          t.slug,
          t.gifts.map((g) => g.id),
        );
        if (t.open && t.gifts.some((g) => !g.opened)) say(w.hassi.today, 5);
        else if (!t.gifts.length) say(w.hassi.empty, 5);
      } else setTimeout(() => !at.current.panel && say(t.gifts.length ? w.hassi.visitor : w.hassi.first, 4), 500);
    })();
  }, [world, flat, key, show, say, w, planting, receive]);

  // ————— what arrives while one looks
  useEffect(() => {
    if (key === undefined) return;
    // Every look costs the server a little: often at first, then every minute or so, and in the end not at all until someone touches the tree.
    let quiet = 0;
    const alive = () => {
      quiet = 0;
    };
    addEventListener("pointerdown", alive);
    const id = setInterval(() => {
      const { busy, panel, t } = at.current;
      if (document.hidden || busy || panel || ++quiet > 40) return;
      if (quiet > 6 && quiet % 3) return;
      void api
        .tree(first.slug, key)
        .then(async (fresh) => {
          if (at.current.busy || at.current.panel) return;
          const news = fresh.gifts.filter((g) => !t.gifts.some((x) => x.id === g.id));
          if (JSON.stringify(fresh.look) !== JSON.stringify(t.look)) world?.setLook(fresh.look);
          if (news.length) await receive(fresh.gifts, news);
          setT(fresh);
          if (key)
            mine.saw(
              first.slug,
              fresh.gifts.map((g) => g.id),
            );
        })
        .catch(() => undefined);
    }, 25000);
    return () => {
      clearInterval(id);
      removeEventListener("pointerdown", alive);
    };
  }, [key, first.slug, receive, world]);

  // ————— the photos that have been opened, for its owner's eyes
  const [shots, setShots] = useState<Record<string, Photo>>({});
  const wanted = useRef(new Set<string>());
  // Opened just now: these are seen coming up.
  const now = useRef(new Set<string>());
  const photo = useCallback((id: string, small?: boolean) => photoOf(first.slug, at.current.key ?? "", id, small), [first.slug]);
  useEffect(() => {
    if (!key || !t.open) return;
    const more = t.gifts.filter((g) => g.shape === "foto" && g.opened && !wanted.current.has(g.id)).map((g) => g.id);
    more.forEach((id) => wanted.current.add(id));
    // A few at a time.
    const lane = async () => {
      for (let id = more.shift(); id; id = more.shift()) {
        const which = id;
        await photo(which, true).then(
          (p) => setShots((was) => ({ ...was, [which]: p })),
          () => wanted.current.delete(which),
        );
      }
    };
    void Promise.all([lane(), lane(), lane()]);
  }, [key, t.open, t.gifts, photo]);
  useEffect(() => {
    for (const [id, p] of Object.entries(shots)) world?.develop(id, p.img, !now.current.has(id));
  }, [world, shots]);

  // ————— where to look from
  const had = useRef(false);
  useEffect(() => {
    if (panel) {
      had.current = true;
      if (panel.is !== "give") say(null);
    } else if (had.current && !busy) {
      had.current = false;
      world?.look2("whole", 0);
      void world?.offer(null);
    }
  }, [panel, busy, world, say]);
  const acts = useRef<HTMLDivElement>(null);
  // Again once it is known whose tree this is, and when its first light appears.
  useRoom(acts, !panel, `${key === undefined ? "" : key === null ? "theirs" : "mine"}${t.gifts.length > 0}`);
  useEffect(
    () =>
      onTap((hit) => {
        const { busy, panel } = at.current;
        if (busy || (panel && panel.is !== "gift")) return;
        if (hit.kind === "gift") setPanel({ is: "gift", id: hit.id });
        else if (panel && hit.kind === "none") setPanel(null);
      }),
    [onTap],
  );

  // ————— what can be done here
  const give = async (g: { shape: GiftData["shape"]; tint: GiftData["tint"]; name: string; message: string; website: string }, photo?: Blob) => {
    const made = await api.give(t.slug, g, photo);
    setBusy("fly");
    setPanel(null);
    const all = [...at.current.t.gifts, made];
    await world?.hang(made, all);
    setT((was) => ({ ...was, gifts: all }));
    setBusy(false);
    setPanel({ is: "hung" });
  };
  const later = useRef(0);
  const unsaved = useRef<Look | null>(null);
  const keepLook = useCallback(() => {
    clearTimeout(later.current);
    const look = unsaved.current;
    if (!look || !at.current.key) return;
    unsaved.current = null;
    void api.save(first.slug, at.current.key, { look }).catch((e) => {
      unsaved.current ??= look;
      note(w.trouble[whyOf(e)]);
    });
  }, [first.slug, note, w]);
  useEffect(() => {
    // Leaving the page must not lose the last touch.
    const leave = () => document.hidden && keepLook();
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      keepLook();
    };
  }, [keepLook]);
  const dress = (look: Look) => {
    setT((was) => ({ ...was, look }));
    world?.setLook(look);
    unsaved.current = look;
    clearTimeout(later.current);
    later.current = window.setTimeout(keepLook, 900);
  };
  const tune = async (music: string) => {
    const before = t.music;
    setT((was) => ({ ...was, music }));
    try {
      await api.save(t.slug, key!, { music });
    } catch (e) {
      setT((was) => ({ ...was, music: before }));
      note(w.trouble[whyOf(e)]);
    }
  };
  const remove = async (g: GiftData) => {
    try {
      await api.remove(t.slug, key!, g.id);
      const gifts = at.current.t.gifts.filter((x) => x.id !== g.id);
      setT((was) => ({ ...was, gifts }));
      setPanel(null);
      void world?.setGifts(gifts);
    } catch (e) {
      note(w.trouble[whyOf(e)]);
    }
  };
  const opened = (id: string) => {
    if (at.current.t.gifts.find((g) => g.id === id)?.opened) return;
    now.current.add(id);
    setT((was) => ({ ...was, gifts: was.gifts.map((g) => (g.id === id ? { ...g, opened: true } : g)) }));
    void api.open(t.slug, key!, id).catch(() => undefined);
  };

  const n = t.gifts.length;
  const closed = open ? t.gifts.filter((g) => !g.opened).length : 0;
  const gift = is?.is === "gift" ? t.gifts.find((g) => g.id === is.id) : undefined;
  const letters = t.name.length;
  const close = () => setPanel(null);
  // Where there is only a photo of the place, it is always the same hour.
  const sky = flat ? PLAIN.sky : night ? "aurora" : t.look.sky;

  return (
    <main className="page tree" data-sky={sky} data-ink={SKIES[sky].ink} data-quiet={panel || busy === "fly" ? "" : undefined} data-busy={busy || undefined}>
      <Edges sky={sky} />
      <header className="brand">
        <Link href="/" className="round small" aria-label="Destello">
          <Spark size={20} />
        </Link>
      </header>
      <div className="say">
        <h1 style={{ "--n": Math.max(5, letters), "--m": Math.max(1.9 * Math.sqrt(letters), ...t.name.split(/\s+/).map((x) => x.length)) } as CSSProperties}>
          <small>{w.treeOf}</small> <span className="line">{t.name}</span>
        </h1>
        {n > 0 && <Bulbs key={n} className="count" text={w.lights(n)} lit={scene !== "waiting" && busy !== "fly"} />}
        {key === null && (
          <div className="acts" ref={acts}>
            <Cta onClick={() => (n >= 120 ? note(w.full) : setPanel({ is: "give" }))} icon={<Spark size={16} />}>
              {w.give}
            </Cta>
            <button className="quiet" onClick={() => router.push(own && own !== t.slug ? `/${own}` : "/?nuevo")}>
              {own && own !== t.slug ? w.return : w.plantMine}
            </button>
          </div>
        )}
        {key && (
          <div className="acts dock" ref={acts}>
            <button className="tool" onClick={() => setPanel({ is: "decorate" })}>
              <span className="round">
                <Brush />
              </span>
              {w.decorate}
            </button>
            {closed ? (
              <Cta onClick={() => setPanel({ is: "letters" })} icon={<Spark size={16} />}>
                {w.open}
              </Cta>
            ) : (
              <Cta onClick={() => setPanel({ is: "share" })} icon={<Arrow />}>
                {w.share}
              </Cta>
            )}
            {closed ? (
              <button className="tool" onClick={() => setPanel({ is: "share" })}>
                <span className="round">
                  <ShareIcon />
                </span>
                {w.share}
              </button>
            ) : (
              <button className="tool" onClick={() => setPanel({ is: "gifts" })}>
                <span className="round">
                  <Present />
                  {n > 0 && <b>{n}</b>}
                </span>
                {w.gifts}
              </button>
            )}
          </div>
        )}
      </div>

      {is?.is === "give" && <Give leaving={leaving} to={t} open={open} photos={photos} onClose={close} onGive={give} />}
      {is?.is === "hung" && <Hung leaving={leaving} to={t} onClose={close} onShare={() => setPanel({ is: "share" })} />}
      {is?.is === "gifts" && (
        <GiftList
          leaving={leaving}
          t={t}
          open={open}
          shots={shots}
          onClose={close}
          onPick={(id) => setPanel({ is: "gift", id })}
          onShare={() => setPanel({ is: "share" })}
        />
      )}
      {is?.is === "gift" && gift && (
        <Card
          key={gift.id}
          leaving={leaving}
          gift={gift}
          to={t.name}
          owner={!!key}
          open={open}
          photo={photo}
          onClose={close}
          onOpened={opened}
          onRemove={remove}
        />
      )}
      {is?.is === "decorate" && <Decorate leaving={leaving} look={t.look} music={t.music} dress={dress} tune={tune} onClose={() => (keepLook(), close())} />}
      {is?.is === "letters" && <Letters leaving={leaving} t={t} photo={photo} onOpened={opened} onNight={setNight} onClose={close} />}
      {is?.is === "share" && <Share leaving={leaving} t={t} owner={key ?? null} fresh={is.fresh} onClose={close} />}
    </main>
  );
}
