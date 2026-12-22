import { piece, type PieceId } from "./catalog";
import { model } from "./clay";

/** The kiln: masses go in by name, meshes come out. Away from the page's thread. */
self.onmessage = (e: MessageEvent<{ key: string; id: PieceId; fine: number }>) => {
  const { key, id, fine } = e.data;
  const p = piece(id);
  const clay = model(p.masses, p.fine * fine);
  (self as unknown as Worker).postMessage({ key, clay }, [clay.position.buffer, clay.normal.buffer, clay.tint.buffer, clay.way.buffer, clay.index.buffer]);
};
