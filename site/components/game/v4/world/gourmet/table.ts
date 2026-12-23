/**
 * **美食家の、数と見え方の表。**（決定の記録 0125・VU-95・V-D05-10）気配の届く近さ・店ごとの絵の寸法・ひとことは、ここ1か所
 */

import { gameSize, town4Art } from "../../../art";
import { CARTS4, SHOPS4 } from "../../district";
import { FACILITY_HOMES, LOT_W4 } from "../../island4";

/** 気配の数（長さは島の単位。主人公は1秒に 110 歩く） */
export const AIR4 = {
  /** 音が届く・匂いの帯が画面のふちに届く・鈴・扉がひらく */
  sound: 650,
  scent: 550,
  bell: 330,
  door: 110,
  /** 絵を置く・片づける近さ */
  build: 820,
  drop: 1000,
  /** 匂いの音を鳴らし直す間（秒） */
  every: 2.6,
  /** 閉まった店の前で、立ち止まってからのぞくまで（秒）と、のぞける近さ */
  peek: 0.6,
  peekNear: 58,
  /** 店を出たあと、次の気配が流れてくるまで・流れている長さ（秒） */
  nextIn: 1,
  nextFor: 3,
} as const;

/** 窓に浮かぶ料理の影の形 */
export type Shape4 = "pie" | "wrap" | "bowl" | "sticks" | "bread" | "sweets" | "rolls";

/** 料理 → 影の形・匂いの帯の色・店先のひとこと（**在庫の `intro`・`memory` の字のまま**。自己テストが突き合わせる） */
export const DISH4: Readonly<Record<string, { shape: Shape4; color: number; call: string }>> = {
  sufllaqe: { shape: "wrap", color: 0xffab57, call: "どれもポテト入りで大きい" },
  byrek: { shape: "pie", color: 0xffc061, call: "薄い生地を重ねて焼くパイ" },
  qofte: { shape: "bowl", color: 0xff9d5c, call: "牛肉のミートボールのスープ" },
  kebapi: { shape: "sticks", color: 0xff8f4d, call: "炭火で焼いた料理" },
  tavche: { shape: "bowl", color: 0xff8a52, call: "北マケドニアの豆の料理" },
  doner: { shape: "wrap", color: 0xffa04a, call: "旧市街でいちばん安いと言われる店" },
  bakery: { shape: "bread", color: 0xffcf7d, call: "祝日でも開いていたパン屋" },
  "leca-chorba": { shape: "bowl", color: 0xffb35c, call: "パン込みで300円のスープ" },
  sarmale: { shape: "rolls", color: 0xe9b45c, call: "ルーマニアのロールキャベツ" },
  banitsa: { shape: "pie", color: 0xffcb6b, call: "ブルガリアの朝の定番" },
  mekitsa: { shape: "sweets", color: 0xffc46e, call: "蜂蜜ナッツの揚げパン" },
  papanasi: { shape: "sweets", color: 0xf7a3c4, call: "黒いジャムのパパナシ2個" },
  musaka: { shape: "pie", color: 0xff9b66, call: "念願のムサカ" },
};

type Box = { x: number; y: number; w: number; h: number };
/** 店の絵の、足元のまん中から測った寸法 */
export type Look4 = {
  /** 閉まった姿の上に重ねる、開いた絵（小さな店）／開いた絵の上に重ねる、閉まった絵（もとからある建物の1階） */
  open?: string;
  shut?: string;
  /** 描く背と、足元の位置（絵の中の割合） */
  h: number;
  anchor: [number, number];
  /** 料理の影が浮かぶ窓 */
  win: Box;
  /** 扉のまん中の x と、扉の上のふちの高さ */
  door: { x: number; h: number };
  /** 湯気の出る所 */
  steam: { x: number; y: number };
  /** 間口の幅 */
  w: number;
  /** 店の色（光の粒・窓のふち） */
  cloth: number;
};

const SMALL: Readonly<Record<string, { win: Box; door: number; cloth: number; steam: [number, number] }>> = {
  byrek: { win: { x: -22, y: -28, w: 34, h: 20 }, door: 18, cloth: 0xd9482e, steam: [-24, -88] },
  gjelltore: { win: { x: -14, y: -32, w: 36, h: 26 }, door: 23, cloth: 0x2f7d4f, steam: [28, -98] },
  doner: { win: { x: 17, y: -35, w: 26, h: 24 }, door: -25, cloth: 0xe07b2a, steam: [24, -90] },
  chorba: { win: { x: 12, y: -33, w: 28, h: 24 }, door: -26, cloth: 0x2f6fd0, steam: [28, -92] },
  banitsa: { win: { x: -18, y: -32, w: 36, h: 22 }, door: 22, cloth: 0xe0a52b, steam: [27, -88] },
  mekitsa: { win: { x: 17, y: -37, w: 28, h: 24 }, door: -28, cloth: 0xe0629a, steam: [27, -100] },
  papanasi: { win: { x: -17, y: -32, w: 40, h: 22 }, door: 23, cloth: 0x8b55c8, steam: [-16, -58] },
  musaka: { win: { x: 14, y: -35, w: 38, h: 18 }, door: -24, cloth: 0x22957f, steam: [-32, -96] },
};
const BIG: Readonly<Record<string, { win: Box; door: [number, number]; cloth: number; steam: [number, number]; w: number }>> = {
  sufllaqe: { win: { x: 20, y: -36, w: 60, h: 34 }, door: [-47, 58], cloth: 0xd9482e, steam: [22, -58], w: 150 },
  kosmos: { win: { x: 36, y: -58, w: 84, h: 34 }, door: [-82, 86], cloth: 0xc2452d, steam: [44, -76], w: 220 },
  panpan: { win: { x: 20, y: -58, w: 62, h: 28 }, door: [-52, 84], cloth: 0x2f6fd0, steam: [30, -74], w: 150 },
  cafe: { win: { x: 82, y: -52, w: 46, h: 32 }, door: [0, 78], cloth: 0x17a2a2, steam: [70, -84], w: 220 },
};

/** 小さな店・屋台の絵の縮尺（目録の `k`） */
const K = 0.1818;
const lookOf = (id: string, home: string): Look4 => {
  const s = SMALL[id];
  if (s) {
    const e = gameSize(`eat-${id}`)!;
    return { open: e.src, h: e.h * K, anchor: e.anchor as [number, number], win: s.win, door: { x: s.door, h: 42 }, steam: { x: s.steam[0], y: s.steam[1] }, w: 98, cloth: s.cloth };
  }
  const b = BIG[id];
  const def = FACILITY_HOMES.find((h) => h.id === home)!;
  const e = gameSize(`eat-shut-${def.kind}`)!;
  /* 重ね絵は、もとの建物の絵の半分の細かさで描いてある（同じ所を、同じ大きさで覆う） */
  const k = town4Art(def.kind, def.h, LOT_W4[home])!.k * 2;
  return { shut: e.src, h: e.h * k, anchor: e.anchor as [number, number], win: b.win, door: { x: b.door[0], h: b.door[1] }, steam: { x: b.steam[0], y: b.steam[1] }, w: b.w, cloth: b.cloth };
};

let looks: Map<string, Look4> | null = null;
/** 店・屋台の見え方（`at` の字から） */
export function look4(at: string, rare: boolean): Look4 {
  looks ??= new Map(SHOPS4.map((s) => [s.at, lookOf(s.id, s.home)]));
  const had = looks.get(at);
  if (had) return had;
  const e = gameSize(rare ? "eat-cart-rare" : "eat-cart")!;
  return { open: e.src, h: e.h * K, anchor: e.anchor as [number, number], win: { x: -4, y: -36, w: 34, h: 16 }, door: { x: 0, h: 0 }, steam: { x: -4, y: -46 }, w: 74, cloth: 0xd9482e };
}

/** 店か屋台の置き場（`at` の字から。無い字は null） */
export const placeAt4 = (at: string) => SHOPS4.find((s) => s.at === at) ?? CARTS4.find((c) => c.at === at) ?? null;

/** 席に着いたときの部屋の色（店ごと。屋台は外の席なので無い） */
export const ROOM4: Readonly<Record<string, { wall: number; trim: number; floor: number }>> = {
  sufllaqe: { wall: 0xf6dfb5, trim: 0x8d4fb5, floor: 0xb67a44 },
  byrek: { wall: 0xf7dcae, trim: 0xd9583a, floor: 0xb8763f },
  gjelltore: { wall: 0xf3e3bd, trim: 0x3f8a5c, floor: 0xa86d3d },
  kosmos: { wall: 0xf4d3a2, trim: 0xb9492f, floor: 0x9d6337 },
  panpan: { wall: 0xf6e2b8, trim: 0x3a69c4, floor: 0xb27a45 },
  doner: { wall: 0xf5d2a0, trim: 0xb8622b, floor: 0x96592f },
  chorba: { wall: 0xe9dfc8, trim: 0x3b6fc0, floor: 0xa06c40 },
  cafe: { wall: 0xf3e6c4, trim: 0x1f9a98, floor: 0xb58049 },
  banitsa: { wall: 0xfbe6a8, trim: 0xd89a2c, floor: 0xb87d42 },
  mekitsa: { wall: 0xfbdde2, trim: 0xd9628f, floor: 0xb8804c },
  papanasi: { wall: 0xefe0f4, trim: 0x8a5ac2, floor: 0xad7645 },
  musaka: { wall: 0xf2e5c0, trim: 0x2c977f, floor: 0xa9703c },
};

/** 席の寸法（扉の前の立つ所から測る）。`me` 主人公・`table` 机・`plate` 皿の幅・`desk` 机の背・`front` 部屋の手前のふち */
export const SEAT4 = { w: 154, h: 118, front: 20, me: -30, table: 26, plate: 48, desk: 44 } as const;
