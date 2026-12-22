import assert from "node:assert/strict";
import { test } from "node:test";
import { openDb, rpc } from "../../tools/db";
import { newKey, newSlug, readKey, readLink } from "./key";
import { musicFrom, musicKept, playing } from "./music";
import { creating, giving, saving } from "./schema";
import type { GiftData, TreeData } from "./types";

const KEY = "ABCD-EFGH-JKMN";
const OTHER = "ZZZZ-YYYY-XXXX";

test("messages stay sealed until it is time, and are only ever for the owner", async () => {
  const db = await openDb();
  const soon = new Date(Date.now() + 864e5).toISOString();
  await rpc(db, "destello_create", { p_slug: "camila-7fk2", p_name: "Camila", p_look: { sky: "aurora" }, p_opens: soon, p_key: KEY });
  // Whatever the calendar says today, this one opens tomorrow.
  await db.exec(`update public.destello_trees set opens_at = now() + interval '1 day'`);
  const g = await rpc<GiftData>(db, "destello_give", {
    p_slug: "camila-7fk2",
    p_shape: "corazon",
    p_tint: "rubi",
    p_name: " Mateo ",
    p_message: "Te quiero\nmucho ",
  });
  assert.equal(g.seat, 0);
  assert.equal(g.name, "Mateo");
  assert.equal(g.message, null);

  const see = (key: string | null) => rpc<TreeData>(db, "destello_tree", { p_slug: "camila-7fk2", p_key: key });
  let mine = await see("abcd efgh jkmn");
  assert.equal(mine.mine, true);
  assert.equal(mine.open, false);
  assert.equal(mine.gifts[0].message, null, "sealed even for its owner");
  assert.equal(await rpc(db, "destello_open", { p_slug: "camila-7fk2", p_key: KEY, p_gift: g.id }), false, "cannot be opened before its time");

  await db.exec(`update public.destello_trees set opens_at = now() - interval '1 minute'`);
  mine = await see(KEY);
  assert.equal(mine.gifts[0].message, "Te quiero\nmucho");
  for (const key of [null, OTHER, ""]) {
    const seen = await see(key);
    assert.equal(seen.mine, false);
    assert.equal(seen.gifts[0].name, "Mateo");
    assert.equal(seen.gifts[0].message, null);
  }
  assert.equal(await rpc(db, "destello_open", { p_slug: "camila-7fk2", p_key: OTHER, p_gift: g.id }), false);
  assert.equal(await rpc(db, "destello_open", { p_slug: "camila-7fk2", p_key: KEY, p_gift: g.id }), true);
  assert.equal((await see(KEY)).gifts[0].opened, true);
  assert.equal((await see(null)).gifts[0].opened, false, "nobody else is told what has been opened");
  await db.close();
});

test("a photo is as sealed as a message, and hangs as nothing else", async () => {
  const db = await openDb();
  const p_slug = "sol-3333";
  await rpc(db, "destello_create", { p_slug, p_name: "Sol", p_look: {}, p_opens: null, p_key: KEY });
  await db.exec(`update public.destello_trees set opens_at = now() + interval '1 day'`);
  const photo = "abcdefghijklmnopqrstuv";
  const leave = (o: object) => rpc<GiftData>(db, "destello_give", { p_slug, p_shape: "foto", p_tint: "rosa", p_name: "Mateo", p_message: "", ...o });
  const g = await leave({ p_photo: photo });
  assert.equal(g.shape, "foto");
  for (const bad of [{}, { p_photo: null }, { p_photo: photo }, { p_photo: "../otro" }, { p_photo: "zbcdefghijklmnopqrstuv", p_shape: "luna" }])
    await assert.rejects(leave(bad), JSON.stringify(bad));

  const name = (p_key: string | null) => rpc<string | null>(db, "destello_photo", { p_slug, p_key, p_gift: g.id });
  assert.equal(await name(KEY), null, "sealed even for its owner");
  await db.exec(`update public.destello_trees set opens_at = now() - interval '1 minute'`);
  assert.equal(await name(KEY), photo);
  assert.equal(await name(OTHER), null);
  assert.equal(await name(null), null);
  for (const p_key of [KEY, OTHER, null])
    assert.ok(!JSON.stringify(await rpc(db, "destello_tree", { p_slug, p_key })).includes(photo), "its name is never told with the tree");
  // Whoever takes it down has to take it away from where it is kept, too.
  assert.deepEqual(await rpc(db, "destello_remove", { p_slug, p_key: KEY, p_gift: g.id }), { id: g.id, photo });
  await db.close();
});

test("nobody gets round the functions", async () => {
  const db = await openDb();
  await rpc(db, "destello_create", { p_slug: "ana-1111", p_name: "Ana", p_look: {}, p_opens: null, p_key: KEY });
  for (const role of ["anon", "authenticated"])
    for (const sql of [
      "select * from public.destello_trees",
      "select * from public.destello_gifts",
      "delete from public.destello_trees",
      "update public.destello_trees set name = 'x'",
      "select public.destello_hash('x')",
      "select public.destello_view(gen_random_uuid(), true)",
    ])
      await assert.rejects(
        db.transaction(async (tx) => {
          await tx.exec(`set local role ${role}`);
          await tx.query(sql);
        }),
        /permission denied/,
        `${role}: ${sql}`,
      );
  // Only a fingerprint of the key is kept.
  const kept = await db.query<{ all: string }>(`select row_to_json(t)::text as all from public.destello_trees t`);
  assert.ok(!kept.rows[0].all.replace(/-/g, "").includes(KEY.replace(/-/g, "")));
  await db.close();
});

test("only its owner changes a tree", async () => {
  const db = await openDb();
  await rpc(db, "destello_create", { p_slug: "leo-2222", p_name: "Leo", p_look: {}, p_opens: null, p_key: KEY });
  const g = await rpc<GiftData>(db, "destello_give", { p_slug: "leo-2222", p_shape: "luna", p_tint: "lila", p_name: "Sol", p_message: "" });
  const save = (key: string) => rpc(db, "destello_save", { p_slug: "leo-2222", p_key: key, p_look: { tree: "rosa" }, p_music: "silencio" });
  assert.equal(await save(OTHER), false);
  assert.equal(await save(KEY), true);
  const t = await rpc<TreeData>(db, "destello_tree", { p_slug: "leo-2222" });
  assert.deepEqual([t.look.tree, t.music], ["rosa", "silencio"]);
  assert.equal(await rpc(db, "destello_remove", { p_slug: "leo-2222", p_key: OTHER, p_gift: g.id }), null);
  assert.deepEqual(await rpc(db, "destello_remove", { p_slug: "leo-2222", p_key: KEY, p_gift: g.id }), { id: g.id, photo: null });
  assert.deepEqual(await rpc(db, "destello_enter", { p_key: "abcdefghjkmn" }), { slug: "leo-2222", name: "Leo" });
  assert.equal(await rpc(db, "destello_enter", { p_key: OTHER }), null);
  assert.equal(await rpc(db, "destello_tree", { p_slug: "nobody-0000" }), null);
  await db.close();
});

test("a tree has room for so many gifts, and each its own bough", async () => {
  const db = await openDb();
  await rpc(db, "destello_create", { p_slug: "eva-3333", p_name: "Eva", p_look: {}, p_opens: null, p_key: KEY });
  const give = () => rpc<GiftData>(db, "destello_give", { p_slug: "eva-3333", p_shape: "copo", p_tint: "perla", p_name: "Yo", p_message: "" });
  const seats = new Set<number>();
  for (let i = 0; i < 15; i++) seats.add((await give()).seat);
  assert.equal(seats.size, 15);
  await assert.rejects(give, /slow/, "not a flood of them");
  await db.exec(`update public.destello_gifts set created_at = now() - interval '1 hour'`);
  await db.exec(`delete from public.destello_gifts where seat = 4`);
  assert.equal((await give()).seat, 4, "a bough that is free again is used again");
  await db.exec(
    `insert into public.destello_gifts (tree_id, seat, shape, tint, name, created_at) select id, s, 'copo', 'perla', 'Yo', now() - interval '1 hour' from public.destello_trees, generate_series(15, 119) s`,
  );
  await assert.rejects(give, /full/);
  await assert.rejects(rpc(db, "destello_give", { p_slug: "none-0000", p_shape: "copo", p_tint: "perla", p_name: "Yo", p_message: "" }), /missing/);
  await db.close();
});

test("it opens when the 25th begins where its owner lives, and not whenever they say", async () => {
  const db = await openDb();
  const opens = async (slug: string, at: string | null, key: string) =>
    new Date((await rpc<TreeData>(db, "destello_create", { p_slug: slug, p_name: "X", p_look: {}, p_opens: at, p_key: key })).opens).getTime();
  const now = new Date();
  const year = now.getUTCFullYear();
  const xmas = Date.UTC(year, 11, 25);
  if (now.getUTCMonth() === 0 || now.getTime() > xmas + 12 * 36e5) {
    assert.ok(Math.abs((await opens("late-1111", `${year}-12-25T05:00:00Z`, KEY)) - Date.now()) < 60_000, "after Christmas, at once");
  } else {
    assert.equal(await opens("lima-1111", `${year}-12-25T05:00:00Z`, KEY), xmas + 5 * 36e5);
    assert.equal(await opens("soon-1111", `${year}-11-01T00:00:00Z`, OTHER), xmas - 14 * 36e5, "never before it is the 25th somewhere");
    assert.equal(await opens("far-1111", "2099-01-01T00:00:00Z", newKey()), xmas + 12 * 36e5);
    assert.equal(await opens("none-1111", null, newKey()), xmas);
  }
  await assert.rejects(opens("weak-1111", null, "ABC"), /invalid/);
  await db.close();
});

test("keys and page names", () => {
  const keys = new Set(Array.from({ length: 500 }, newKey));
  assert.equal(keys.size, 500);
  for (const k of keys) {
    assert.match(k, /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}$/);
    assert.equal(readKey(k.toLowerCase().replaceAll("-", " ")), k);
  }
  assert.equal(readKey("corta"), null);
  assert.match(newSlug("Camila Rosé"), /^camila-rose-[a-z2-9]{4}$/);
  assert.match(newSlug("🎄"), /^arbol-[a-z2-9]{4}$/);
  assert.match(newSlug("  Los Ñandú & Cía.  "), /^los-nandu-cia-[a-z2-9]{4}$/);
});

test("the tree a link leads to", () => {
  const to = (slug: string, key: string | null = null) => ({ slug, key });
  assert.deepEqual(readLink("https://destello.byhass.com/camila-yy28"), to("camila-yy28"));
  assert.deepEqual(readLink("destello-hass-studio.vercel.app/Maria-Fernanda-2nat?utm=1"), to("maria-fernanda-2nat"));
  assert.deepEqual(readLink("Planté mi árbol ✨ Déjame un mensaje: http://localhost:3003/leo-2222.\n¡Gracias!"), to("leo-2222"));
  assert.deepEqual(readLink(" camila-yy28 "), to("camila-yy28"));
  assert.deepEqual(readLink("https://destello.byhass.com/camila-yy28#llave=H4SK-9PLM-2TQX"), to("camila-yy28", "H4SK-9PLM-2TQX"));
  assert.deepEqual(readLink("https://destello.byhass.com/camila-yy28/foto.jpg?v=3"), to("camila-yy28"));
  for (const bad of ["", "camila", "https://destello.byhass.com", "https://destello-hass-studio.vercel.app/", "javascript:alert(1)", "../../etc/passwd"])
    assert.equal(readLink(bad), null, bad);
});

test("music links", () => {
  assert.equal(musicFrom("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10"), "yt/dQw4w9WgXcQ");
  assert.equal(musicFrom("https://www.youtube.com/watch?list=PL1234567890ab&v=dQw4w9WgXcQ"), "yt/dQw4w9WgXcQ");
  assert.equal(musicFrom("youtu.be/dQw4w9WgXcQ?si=abc"), "yt/dQw4w9WgXcQ");
  assert.equal(musicFrom("https://music.youtube.com/watch?v=dQw4w9WgXcQ"), "yt/dQw4w9WgXcQ");
  assert.equal(musicFrom("https://youtube.com/playlist?list=PL1234567890ab"), "yl/PL1234567890ab");
  assert.equal(musicFrom("https://open.spotify.com/intl-es/track/4uLU6hMCjMI75M1A2tKUQC?si=1"), "sp/track/4uLU6hMCjMI75M1A2tKUQC");
  assert.equal(musicFrom("spotify:playlist:37i9dQZF1DX0Yxoavh5qJV"), "sp/playlist/37i9dQZF1DX0Yxoavh5qJV");
  for (const bad of [
    "",
    "https://evil.example/watch?v=dQw4w9WgXcQ",
    "javascript:alert(1)",
    "https://open.spotify.com/track/short",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
  ])
    assert.equal(musicFrom(bad), null, bad);
  assert.deepEqual(playing("yt/dQw4w9WgXcQ"), { kind: "youtube", id: "dQw4w9WgXcQ", list: false });
  assert.deepEqual(playing(""), { kind: "tune", tune: "navidad" });
  assert.ok(musicKept("silencio") && !musicKept("yt/<script>") && !musicKept(3));
});

test("what the page sends is cleaned or turned down", () => {
  const tree = creating.parse({
    name: "  Ana\u202e  María\n",
    look: { sky: "nope", tree: "rosa", friends: ["oso", "oso", "lobo"], extra: "<b>" },
    opens: "2026-12-25T00:00:00-05:00",
    lang: "es",
  });
  assert.equal(tree.name, "Ana María");
  assert.equal(tree.look.sky, "ocaso");
  assert.equal(tree.look.tree, "rosa");
  assert.deepEqual(tree.look.friends, ["oso"]);
  assert.ok(!("extra" in tree.look));
  const g = giving.parse({ shape: "esfera", tint: "rubi", name: "Leo", message: "Hola\n\n\n\n\nmundo\u0007 " });
  assert.equal(g.message, "Hola\n\nmundo");
  for (const bad of [{ shape: "bomba" }, { tint: "#fff" }, { name: "   " }, { name: "x".repeat(29) }, { message: "x".repeat(281) }])
    assert.throws(() => giving.parse({ shape: "esfera", tint: "rubi", name: "Leo", message: "", ...bad }));
  assert.throws(() => saving.parse({ music: "https://evil.example" }));
});
