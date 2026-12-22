"use client";
import { useEffect, useRef } from "react";
import { PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Mesh, type Object3D } from "three";
import { Figure } from "@/world/figure";
import { AROUND_IDS, FRIEND_IDS, HAT_IDS, SHAPE_IDS, TOP_IDS } from "@/world/ids";
import { PLAIN, type Look } from "@/world/look";
import { POSES, type Pose, type Shot } from "@/world/poses";
import { BALLS_IDS, LIGHTS_IDS, SKY_IDS, TINT_IDS, TREE_IDS } from "@/world/palettes";
import { HOME, World } from "@/world/world";

/*
 * The photographer's studio. It is not a page of the site: when there is a new
 * friend, tree or sky, copy it to src/app/estudio/page.tsx, open /estudio with
 * `pnpm dev`, and take it away again afterwards. Both hand over PNG:
 *
 * `await window.sheets()` — the small pictures one chooses by (public/pick, WebP):
 *   cut-outs of what is made of clay, and round views of the place. Cells of
 *   176, in the order of the lists.
 * `await window.scenes()` — what the previews of the links are put together from
 *   (og, WebP): every tree under every sky, and Destello's own.
 */
const CELL = 176;
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
type Inside = any;

async function shoot(canvas: HTMLCanvasElement) {
  const w = new World(canvas, { calm: true, level: 0 });
  const inside = w as Inside;
  const run = async (n = 60) => {
    for (let i = 0; i < n; i++) {
      inside.step(0.05);
      if (i % 20 === 0) await new Promise((r) => setTimeout(r, 30));
    }
  };
  w.setLook({ ...PLAIN, friends: [], around: [] }, true);
  w.settleNow();
  await run();

  // ————— cut-outs
  inside.kiln.fine = 2;
  const cut = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  cut.setPixelRatio(1);
  cut.setSize(CELL * 4, CELL * 4, false);
  cut.setClearColor(0, 0);
  const eye = new PerspectiveCamera(16, 1, 0.1, 60);
  const scene = new Scene();
  const picture = (what: Object3D, at: [number, number, number], tall: number, turn = 0, up = 0.16) => {
    const far = tall / 2 / Math.tan((8 * Math.PI) / 180);
    eye.position.set(at[0] + Math.sin(turn) * far, at[1] + far * up, at[2] + Math.cos(turn) * far);
    eye.lookAt(new Vector3(...at));
    eye.updateMatrixWorld();
    (w.shared.uEye.value as Vector3).copy(eye.position);
    scene.add(what);
    what.updateMatrixWorld(true);
    cut.render(scene, eye);
    scene.remove(what);
    return cut.domElement;
  };
  const sheet = (cols: number, n: number) => {
    const c = document.createElement("canvas");
    c.width = cols * CELL;
    c.height = Math.ceil(n / cols) * CELL;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    let i = 0;
    const put = (from: CanvasImageSource, light?: (g: CanvasRenderingContext2D, over: boolean) => void) => {
      g.save();
      g.translate((i % cols) * CELL, Math.floor(i++ / cols) * CELL);
      g.beginPath();
      g.rect(0, 0, CELL, CELL);
      g.clip();
      light?.(g, false);
      g.drawImage(from, 0, 0, CELL, CELL);
      light?.(g, true);
      g.restore();
    };
    return { c, put };
  };
  const out: Record<string, string> = {};
  const keep = { warm: w.shared.uLit.value, tall: w.shared.uTall.value };
  for (const tint of TINT_IDS) {
    const s = sheet(4, SHAPE_IDS.length);
    for (const shape of SHAPE_IDS) {
      await w.gifts.offer({ shape, tint });
      const held = inside.gifts.held.mesh as Mesh;
      inside.gifts.hold.value.set(0, 0.14 + 0.5, 0, 1);
      inside.gifts.holdTurn.value.set(-0.32, 0.06, 0, 0);
      const from = held.parent!;
      held.renderOrder = 0;
      s.put(picture(held, [0, 0.075, 0], 1.26, 0, 0.12));
      from.add(held);
    }
    out[`gifts-${tint}`] = s.c.toDataURL("image/png");
  }
  await w.gifts.offer(null);

  const kiln = inside.kiln as Inside;
  const s = sheet(5, FRIEND_IDS.length + TOP_IDS.length + AROUND_IDS.length);
  for (const id of FRIEND_IDS) {
    const g = await kiln.bake(`friend:${id}`);
    const f = new Figure(w.shared, g, [], 0.6);
    f.mesh.rotation.y = -0.26;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const tall = Math.max(max.y - min.y, (max.x - min.x) * 1.02) * 1.2;
    s.put(picture(f.mesh, [(max.x + min.x) / 2, (max.y + min.y) / 2, 0], tall, 0, 0.12));
  }
  for (const id of TOP_IDS) {
    let what: Mesh;
    if (id === "destello") {
      what = inside.star.gem as Mesh;
      const from = what.parent!;
      what.scale.setScalar(1);
      what.rotation.y = 0.3;
      s.put(picture(what, [0, 0, 0], 0.84, 0, 0.05));
      from.add(what);
      continue;
    }
    const g = await kiln.bake(`top:${id}`);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const f = new Figure(w.shared, g, [], 0);
    f.mesh.rotation.y = -0.24;
    s.put(picture(f.mesh, [(max.x + min.x) / 2, (max.y + min.y) / 2, 0], Math.max(max.y - min.y, max.x - min.x) * 1.3, 0, 0.08));
  }
  // Beside the tree: a corner of the presents, the engine, a lantern, the fire, the sled.
  const corner = async (name: string, at: [number, number, number], tall: number, turn: number, up: number, light = 0.6) => {
    const f = new Figure(w.shared, await kiln.bake(name), [], light);
    return picture(f.mesh, at, tall, turn, up);
  };
  const lit = w.shared.uLit.value;
  s.put(await corner("presents", [-0.31, 0.15, 0.68], 0.62, 0.1, 0.2));
  s.put(await corner("engine", [0, 0.15, 0.02], 0.58, -0.9, 0.2));
  w.shared.uLit.value = 0;
  s.put(await corner("lantern", [0, 0.084, 0], 0.27, 0.42, 0.14, 0), (g, over) => {
    if (over) return;
    const h = g.createRadialGradient(88, 92, 20, 88, 92, 84);
    h.addColorStop(0, "rgba(255,188,92,0.95)");
    h.addColorStop(0.5, "rgba(255,190,110,0.42)");
    h.addColorStop(1, "rgba(255,200,130,0)");
    g.fillStyle = h;
    g.fillRect(0, 0, CELL, CELL);
  });
  w.shared.uLit.value = lit;
  s.put(await corner("firewood", [0, 0.2, 0], 0.66, 0.3, 0.22), (g, over) => {
    if (!over) return;
    const tongue = (k: number, from: string, to: string) => {
      const h = g.createLinearGradient(0, 128, 0, 128 - 104 * k);
      h.addColorStop(0, from);
      h.addColorStop(1, to);
      g.fillStyle = h;
      g.save();
      g.translate(88, 128);
      g.scale(k, k);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-34, 0, -40, -30, -26, -52);
      g.bezierCurveTo(-20, -40, -14, -42, -13, -50);
      g.bezierCurveTo(-12, -72, -8, -88, 10, -104);
      g.bezierCurveTo(8, -84, 20, -74, 28, -56);
      g.bezierCurveTo(40, -28, 32, 0, 0, 0);
      g.fill();
      g.restore();
    };
    tongue(1, "#ff9a3d", "#ff5a4a");
    tongue(0.7, "#ffd15e", "#ff9a3d");
    tongue(0.4, "#fffbe6", "#ffe08a");
  });
  s.put(await corner("sled", [0, 0.13, 0.02], 0.72, -0.85, 0.2));
  out.things = s.c.toDataURL("image/png");
  w.shared.uTall.value = keep.tall;

  // ————— views of the place
  inside.kiln.fine = 1.4;
  const v = sheet(6, TREE_IDS.length + SKY_IDS.length + 3 + HAT_IDS.length);
  const view = async (look: Partial<Look>, at: [number, number, number], tall: number, up: number, yaw = 0, before?: () => void) => {
    w.setLook({ ...PLAIN, friends: [], around: [], hat: "nada", ...look }, true);
    // What has to be modelled first comes from another thread.
    await new Promise((r) => setTimeout(r, look.hat ? 300 : 60));
    await run(90);
    before?.();
    inside.view = { at, tall, wide: tall, up };
    v.put(w.photo(CELL * 3, CELL * 3, { yaw }));
  };
  const alone = (on: boolean) => () => {
    inside.hassi.mesh.visible = !on;
    if (on) inside.marks.mesh.visible = false;
  };
  const bare = (on: boolean) => () => {
    inside.tree.group.visible = inside.tree.reflection.visible = !on;
    alone(true)();
  };
  for (const tree of TREE_IDS) await view({ tree }, [0, 2.16, 0], 4.9, 1.7, 0, alone(true));
  for (const sky of SKY_IDS) await view({ sky }, [0.4, 3.4, 0], 7.4, 1.4, -0.26, bare(true));
  bare(false)();
  for (const snow of [0, 1, 2] as const) await view({ snow, tree: "verde" }, [0, 1.9, 0.4], 2.3, 2.1, 0.5, alone(true));
  for (const hat of HAT_IDS)
    await view({ hat }, [HOME[0] * 1.02, 0.76, HOME[1]], 1.2, 1, 0.44, () => ((inside.hassi.mesh.visible = true), (inside.marks.mesh.visible = true)));
  out.views = v.c.toDataURL("image/png");
  return out;
}

async function scenes(canvas: HTMLCanvasElement) {
  const w = new World(canvas, { calm: true, level: 0 });
  const out: Record<string, string> = {};
  const take = async (name: string, look: Look, yaw: number, left: number, right: number, pose: Pose) => {
    w.setLook(look, true);
    w.settleNow();
    // The friends are modelled in another thread, and take a moment to walk in.
    await new Promise((r) => setTimeout(r, look.friends.length ? 5000 : 900));
    const c = document.createElement("canvas");
    [c.width, c.height] = [1200, 630];
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    const shot: Shot = {
      pose,
      hassi: HOME,
      friends: [
        [-0.54, 1.8],
        [-1.13, 1.46],
        [1.38, 1.34],
      ],
    };
    g.drawImage(w.photo(2400, 1260, { view: "poster", bars: { left, right, top: 70, bottom: 84 }, yaw, shot }), 0, 0, 1200, 630);
    out[name] = c.toDataURL("image/png");
  };
  w.start();
  // Hassi in another pose with each tree.
  const poses = POSES.flat();
  let n = 0;
  for (const sky of SKY_IDS)
    for (const tree of TREE_IDS)
      await take(`${sky}-${tree}`, { ...PLAIN, sky, tree, friends: [], around: ["regalos"] }, -0.16, 1080, 60, poses[(n++ * 5) % poses.length]);
  await take("portada", { ...PLAIN, friends: ["oso", "pinguino", "alpaca"], around: ["regalos", "tren", "farolitos"] }, -0.1, 1060, 40, POSES[0][0]);
  return out;
}

export default function Page() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    Object.assign(window, { sheets: () => shoot(ref.current!), scenes: () => scenes(ref.current!) });
  }, []);
  return <canvas ref={ref} style={{ width: 400, height: 400 }} />;
}
