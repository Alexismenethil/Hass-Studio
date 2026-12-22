/*
 * Everything there is to choose from, by name alone: the page and the server
 * need the lists, not the clay.
 */
export type FriendId = "oso" | "pinguino" | "conejo" | "zorro" | "reno" | "alpaca" | "gato" | "muneco";
export const FRIEND_IDS: FriendId[] = ["oso", "pinguino", "alpaca", "conejo", "zorro", "reno", "gato", "muneco"];

export type TopId = "destello" | "estrella" | "corazon" | "luna" | "copo" | "lazo";
export const TOP_IDS: TopId[] = ["destello", "estrella", "corazon", "luna", "copo", "lazo"];

export type HatId = "gorro" | "chullo" | "cuernos" | "corona" | "nada";
export const HAT_IDS: HatId[] = ["gorro", "chullo", "cuernos", "corona", "nada"];

export type AroundId = "tren" | "regalos" | "farolitos" | "fogata" | "trineo";
export const AROUND_IDS: AroundId[] = ["regalos", "tren", "farolitos", "fogata", "trineo"];

export type OrnamentId = "esfera" | "estrella" | "corazon" | "campana" | "luna" | "copo" | "baston" | "galleta" | "caja" | "paneton" | "gorrito" | "hassi";
/** What may hang from the tree: one of these, or a photo. */
export type ShapeId = OrnamentId | "foto";
export const SHAPE_IDS: OrnamentId[] = ["esfera", "corazon", "estrella", "caja", "campana", "hassi", "galleta", "luna", "copo", "baston", "gorrito", "paneton"];
