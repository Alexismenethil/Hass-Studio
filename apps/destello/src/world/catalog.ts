import type { Mass } from "./clay";
import { FRIENDS } from "./friends";
import type { FriendId, ShapeId, TopId } from "./ids";
import { ENGINE, FIREWOOD, LANTERN, PRESENTS, SLED, TOPS, WAGONS } from "./things";
import { TRINKETS } from "./trinkets";

/*
 * Everything made of clay, by name, and how finely each is woven: what is
 * small on the screen needs few knots.
 */
export type PieceId =
  | `gift:${ShapeId}`
  | `friend:${FriendId}`
  | `top:${Exclude<TopId, "destello">}`
  | "engine"
  | "wagon:0"
  | "wagon:1"
  | "wagon:2"
  | "presents"
  | "sled"
  | "lantern"
  | "firewood";

export function piece(id: PieceId): { masses: Mass[]; fine: number } {
  const [kind, which] = id.split(":");
  switch (kind) {
    case "gift":
      return { masses: TRINKETS[which as ShapeId], fine: 0.46 };
    case "friend":
      return { masses: FRIENDS[which as FriendId].masses, fine: 0.62 };
    case "top":
      return { masses: TOPS[which as Exclude<TopId, "destello">], fine: 0.8 };
    case "engine":
      return { masses: ENGINE, fine: 0.5 };
    case "wagon":
      return { masses: WAGONS[Number(which)], fine: 0.5 };
    case "presents":
      return { masses: PRESENTS, fine: 0.62 };
    case "sled":
      return { masses: SLED, fine: 0.62 };
    case "firewood":
      return { masses: FIREWOOD, fine: 0.6 };
    default:
      return { masses: LANTERN, fine: 0.5 };
  }
}
