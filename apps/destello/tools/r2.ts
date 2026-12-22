import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { AwsClient } from "aws4fetch";

/*
 * The last step of the photos. It takes the key of the bucket, which
 * Cloudflare shows only once, tries it out, hands it to Vercel and publishes
 * again. What is pasted here is never shown, nor written anywhere else.
 *
 *   pnpm --filter @hass/destello r2
 */
const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const say = (what: string) => console.log(`  ${what}`);

/** Vercel's own command. A secret goes in through its standard input, where no other program can read it. */
const vercel = (args: string[], input = "") =>
  new Promise<void>((done, fail) => {
    const p = spawn("vercel", args, { cwd: ROOT });
    let told = "";
    for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (told += d));
    p.on("error", () => fail(new Error("No encuentro el comando «vercel» en esta Mac.")));
    p.on("close", (code) =>
      code === 0 ? done() : fail(new Error(`Vercel no pudo con «${args.slice(0, 3).join(" ")}»:\n${told.trim().split("\n").slice(-5).join("\n")}`)),
    );
    p.stdin.end(input);
  });

/** Where the bucket and the page are, as Vercel has it. */
async function settings() {
  const dir = await mkdtemp(join(tmpdir(), "destello-"));
  try {
    await vercel(["env", "pull", join(dir, "env"), "--environment", "production", "--project", "destello", "--yes"]);
    const { R2_ENDPOINT: door, R2_BUCKET: bucket, NEXT_PUBLIC_SITE_URL: site } = parseEnv(await readFile(join(dir, "env"), "utf8"));
    if (!door?.startsWith("http") || !bucket || !site) throw new Error("En Vercel faltan R2_ENDPOINT, R2_BUCKET o NEXT_PUBLIC_SITE_URL.");
    return { door, bucket, site };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Asks for something without showing it: only that it arrived. */
function ask(what: string): Promise<string> {
  const { stdin, stdout } = process;
  const show = (n: number) => stdout.write(`\r  ${what}: ${"•".repeat(Math.min(n, 16))}\u001b[K`);
  show(0);
  stdin.setRawMode(true).setEncoding("utf8").resume();
  return new Promise((done) => {
    let said = "";
    const hear = (some: string) => {
      for (const c of some.replace(/\u001b\[20[01]~/g, "")) {
        if (c === "\u0003" || (said && /[\r\n]/.test(c))) {
          stdin.off("data", hear).setRawMode(false).pause();
          stdout.write("\n");
          if (c === "\u0003") process.exit(130);
          return done(said.trim());
        }
        if (c === "\u007f") said = said.slice(0, -1);
        else if (!/[\r\n]/.test(c)) said += c;
      }
      show(said.length);
    };
    stdin.on("data", hear);
  });
}

type Key = { id: string; secret: string };
/** The two halves tell themselves apart by their length, so it does not matter which one comes first. */
async function askKey(): Promise<Key> {
  let id = "";
  let secret = "";
  while (!id || !secret) {
    const said = await ask(id ? "Secret Access Key" : "Access Key ID");
    if (/^[0-9a-f]{32}$/i.test(said)) id = said;
    else if (/^[0-9a-f]{64}$/i.test(said)) {
      secret = said;
      if (!id) say("Esa era la secreta: ya la tengo. Falta la otra casilla.");
    } else say(`Eso no es: «${id ? "Secret Access Key» tiene 64" : "Access Key ID» tiene 32"} letras y números. Copia esa casilla de Cloudflare.`);
  }
  return { id, secret };
}

/** Leaves something in the bucket, reads it back, makes sure nobody else can, and takes it away. Says what went wrong, if anything did. */
async function tryOut(door: string, bucket: string, key: Key): Promise<string | null> {
  const hand = new AwsClient({ accessKeyId: key.id, secretAccessKey: key.secret, service: "s3", region: "auto", retries: 2 });
  const at = `${door.replace(/\/$/, "")}/${bucket}/fotos/prueba-${randomBytes(6).toString("hex")}`;
  const word = randomBytes(16).toString("hex");
  for (let i = 0; ; i++) {
    const put = await hand.fetch(at, { method: "PUT", body: word });
    if (put.ok) break;
    const why = /<Code>(\w+)</.exec(await put.text())?.[1] ?? `error ${put.status}`;
    if (put.status === 404) return `en tu cuenta no está el espacio «${bucket}»`;
    if (i === 6 || (put.status !== 401 && put.status !== 403)) return `Cloudflare responde «${why}»`;
    // One that has just been made takes a few seconds to be known.
    if (i === 0) say("Cloudflare todavía no la reconoce; una llave nueva tarda unos segundos…");
    await wait(5000);
  }
  try {
    if ((await (await hand.fetch(at)).text()) !== word) return "guarda, pero no devuelve lo mismo";
    if ((await fetch(at)).ok) return `el espacio «${bucket}» está abierto a todo el mundo; ciérralo antes de seguir`;
    return null;
  } finally {
    await hand.fetch(at, { method: "DELETE" });
  }
}

/** A photo for a tree that does not exist: nothing is kept, but the answer tells whether there is somewhere to keep it. */
async function offered(site: string) {
  const form = new FormData();
  form.set("gift", JSON.stringify({ shape: "foto", tint: "rubi", name: "Prueba", message: "" }));
  form.set("photo", new File(["-"], "foto.jpg", { type: "image/jpeg" }));
  const r = await fetch(`${site}/api/trees/arbol-que-no-existe/gifts`, { method: "POST", headers: { origin: site }, body: form });
  return r.status === 404;
}

async function main() {
  if (!process.stdin.isTTY) throw new Error("Hace falta una terminal donde pegar la llave.");
  console.log("\n  Destello · conectar las fotos\n");
  const { door, bucket, site } = await settings();
  say("Copia cada casilla de Cloudflare, pégala aquí y pulsa Enter. Al pegar solo se ven puntos.\n");
  let key = await askKey();
  for (let why; (why = await tryOut(door, bucket, key)); key = await askKey()) say(`✗ No sirve: ${why}. No he guardado nada; pega las dos otra vez.\n`);
  say("✓ La llave guarda, lee y borra. Sin ella, nadie ve nada.");
  for (const [name, value] of Object.entries({ R2_ACCESS_KEY_ID: key.id, R2_SECRET_ACCESS_KEY: key.secret }))
    await vercel(["env", "add", name, "production", "--project", "destello", "--sensitive", "--force", "--yes"], value);
  say("✓ Guardada en Vercel.");
  say("Publicando; tarda cerca de un minuto…");
  // The very same page that is live, with the key: whatever is half done on this Mac stays here.
  await vercel(["redeploy", new URL(site).host]);
  for (let i = 0; !(await offered(site)); i++) {
    if (i === 6) throw new Error(`Se publicó, pero ${site} todavía no ofrece las fotos.`);
    await wait(5000);
  }
  console.log(`\n  ✓ Listo: ya se pueden regalar fotos en ${site}\n`);
}

main().then(
  () => process.exit(0),
  (e: Error) => {
    console.error(`\n  ✗ ${e.message === "fetch failed" ? "No hay conexión. Prueba otra vez en un momento." : e.message}\n`);
    process.exit(1);
  },
);
