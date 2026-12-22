import type { BufferGeometry } from "three";
import { piece, type PieceId } from "./catalog";
import { model, type Clay } from "./clay";
import { geometry } from "./figure";

/*
 * Asks for a piece of clay by its name and gets its mesh, modelled once. The
 * work is done on another thread; where there is none, here, one at a time.
 */
export class Kiln {
  private worker: Worker | null = null;
  private readonly baked = new Map<string, Promise<BufferGeometry>>();
  private readonly waiting = new Map<string, { id: PieceId; fine: number; done: (clay: Clay) => void }>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly fine = 1) {
    try {
      this.worker = new Worker(new URL("./kiln.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e: MessageEvent<{ key: string; clay: Clay }>) => {
        this.waiting.get(e.data.key)?.done(e.data.clay);
        this.waiting.delete(e.data.key);
      };
      this.worker.onerror = () => {
        // No other thread after all: whatever was asked for is made here.
        this.worker = null;
        for (const w of this.waiting.values()) void this.here(w.id, w.fine).then(w.done);
        this.waiting.clear();
      };
    } catch {
      this.worker = null;
    }
  }

  private here(id: PieceId, fine: number): Promise<Clay> {
    const next = this.queue.then(
      () =>
        new Promise<Clay>((done) =>
          setTimeout(() => {
            const p = piece(id);
            done(model(p.masses, p.fine * fine));
          }, 8),
        ),
    );
    this.queue = next;
    return next;
  }

  /** What is only seen from afar can do with less: `rough` is how much of its detail it keeps. */
  bake(id: PieceId, rough = 1): Promise<BufferGeometry> {
    const fine = this.fine * rough;
    const key = `${id}@${fine}`;
    let g = this.baked.get(key);
    if (!g) {
      g = (
        this.worker
          ? new Promise<Clay>((done) => {
              this.waiting.set(key, { id, fine, done });
              this.worker!.postMessage({ key, id, fine });
            })
          : this.here(id, fine)
      ).then(geometry);
      this.baked.set(key, g);
    }
    return g;
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
  }
}
