/**
 * **遊ぶ島の絵の表。絵を差し替えるときは、ここだけを直す。**
 *
 * いまは表紙の島のスプライト（`site/public/sprites/`）と投げ銭の小鳥
 * （`site/public/tip/`）を借りている。遊ぶ島の絵（#1635）が `site/public/game/` に
 * 届いたら、鍵ごとに `src` と足元（`foot`）を書き換える。**画面のほかの所は、
 * 鍵でしか絵を呼ばない**（`scene.ts` も板も、ファイル名を持たない）。
 *
 * ## 1行の形
 *
 * - `src` … スプライトの名前（`sprites/<名前>.webp`）か、`/` で始まる道
 * - `h`   … 置いたときの、物そのものの背（ワールド単位。影を含まない）
 * - `foot` … 足元が絵のどこか（0〜1。左上が 0,0）。スプライトの名前なら
 *   焼いたときに測った値（`content/sprites.json`）から出すので書かない
 * - `body` … 物そのものの背が絵の何 px か。`foot` と同じく、スプライトなら書かない
 */

import SPRITE_META from "@/content/sprites.json";
import type { MaterialId } from "@/content/game";
import { AYATO_H_PX, AYATO_SRC, AYATO_W } from "@/lib/ayatoArt";

export type Art = { src: string; h: number; foot?: [number, number]; body?: number };

const META = SPRITE_META as Record<string, { w: number; h: number; ox: number; oy: number; ow: number; oh: number }>;

/** 絵の鍵 → 絵。鍵は `scene.ts` と `layout.ts` が呼ぶ名前 */
export const ART: Record<string, Art> = {
  /* 主人公（止まった絵。歩く絵は `lib/ayatoArt.ts` のシート） */
  avatar: { src: AYATO_SRC, h: 60, foot: [0.5, 1], body: AYATO_H_PX },

  /* 遊び場 */
  "market-stall-a": { src: "stall-green", h: 66 },
  "market-stall-b": { src: "stall", h: 46 },
  "market-stall-c": { src: "stall-green", h: 62 },
  "market-crate": { src: "barrel", h: 30 },
  "market-sack": { src: "sack", h: 30 },
  "market-cart": { src: "cart", h: 34 },
  "market-tomato": { src: "food-tomato", h: 16 },
  "market-pepper": { src: "food-paprika", h: 16 },
  "recipe-shop": { src: "hut-home", h: 84 },
  "recipe-sign": { src: "food-pot-stew", h: 20 },
  "recipe-barrel": { src: "barrel", h: 30 },
  "errand-post": { src: "mailbox", h: 46 },
  "errand-bird": { src: "/tip/bird-s.webp", h: 34, foot: [0.5, 0.97], body: 130 },
  "errand-bird-fly": { src: "/tip/bird-fly.webp", h: 40, foot: [0.5, 0.98], body: 260 },
  "errand-stump": { src: "stump-round", h: 16 },

  /* かまど。台は8口とも同じで、上に乗る器で見分ける */
  "stove-base": { src: "stone-flat", h: 16 },
  "stove-fire": { src: "campfire", h: 30 },
  "stove-1": { src: "food-steamer", h: 26 },
  "stove-2": { src: "food-pan", h: 18 },
  "stove-3": { src: "food-tajine", h: 18 },
  "stove-4": { src: "food-frying-pan", h: 16 },
  "stove-5": { src: "food-skewer", h: 22 },
  "stove-6": { src: "food-cup-coffee", h: 20 },
  "stove-7": { src: "food-pot-stew", h: 26 },
  "stove-8": { src: "food-honey", h: 24 },
  "kitchen-lantern": { src: "lantern", h: 70 },
  "kitchen-bench": { src: "bench", h: 26 },

  /* 予定地。建つまでは足場、建ったら島の建物 */
  "plot-base": { src: "stone-flat", h: 14 },
  "plot-built-white-stairs": { src: "stage-award", h: 58 },
  "plot-built-stone-bridge": { src: "bridge-stone", h: 40 },
  "plot-built-hill-fortress": { src: "statue-block", h: 70 },
  "plot-built-mineral-baths": { src: "fountain", h: 30 },
  "plot-built-column-theatre": { src: "statue-column", h: 74 },
  "plot-built-ferris-wheel": { src: "watermill", h: 96 },

  /* 広場と飾り */
  fountain: { src: "fountain-square", h: 40 },
  bridge: { src: "bridge-stone", h: 36 },
  lantern: { src: "lantern", h: 62 },
  bench: { src: "bench", h: 26 },
  "tree-a": { src: "tree-round", h: 92 },
  "tree-b": { src: "tree-default", h: 100 },
  "tree-c": { src: "tree-fat", h: 86 },
  "tree-d": { src: "tree-pine-round", h: 104 },
  "bush-a": { src: "bush", h: 26 },
  "bush-b": { src: "bush-large", h: 34 },
  "flower-a": { src: "flower-red", h: 16 },
  "flower-b": { src: "flower-yellow", h: 16 },
  "flower-c": { src: "flower-purple", h: 16 },
  "rock-a": { src: "rock-large", h: 30 },
  "rock-b": { src: "rock-small", h: 14 },
  "pot-plant": { src: "pot-plant", h: 24 },
  "villager-a": { src: "villager-female-a", h: 52 },
  "villager-b": { src: "villager-male-b", h: 52 },
  "villager-c": { src: "villager-female-d", h: 52 },
  "villager-d": { src: "villager-male-e", h: 52 },
};

/** 素材の絵（持ち物・市場・かまどの板で出す）。料理の絵は `content/recipes.ts` の `icon` */
export const MATERIAL_ART: Record<MaterialId, string> = {
  flour: "sack",
  rice: "food-rice-ball",
  chicken: "food-turkey",
  milk: "food-cheese",
  veg: "food-onion",
  tomato: "food-tomato",
  spice: "food-pepper",
  olive: "food-avocado",
  honey: "food-honey",
};

/** 絵の道。スプライトの名前なら `sprites/` の中 */
export function artUrl(src: string): string {
  return src.startsWith("/") ? src : `/sprites/${src}.webp`;
}

/**
 * 絵の足元（0〜1）と、物そのものの背（絵の px）。
 * スプライトは焼いたときに測った範囲（影を除く）から出す——**接地影は絵の下にはみ出している**ので、
 * 絵の下端を足元にすると浮く（`components/island/Sprite.tsx` と同じ決まり）。
 */
export function artFoot(a: Art): { fx: number; fy: number; body: number } {
  const m = a.src.startsWith("/") ? undefined : META[a.src];
  if (m) return { fx: (m.ox + m.ow / 2) / m.w, fy: (m.oy + m.oh) / m.h, body: m.oh };
  const [fx, fy] = a.foot ?? [0.5, 1];
  return { fx, fy, body: a.body ?? AYATO_H_PX };
}

/** 主人公の絵の枠（ワールド単位）。持たせた料理の位置はこの枠に対する割合（`WEAR_RANGE`） */
export const AVATAR_BOX = { w: (ART.avatar.h * AYATO_W) / AYATO_H_PX, h: ART.avatar.h };

/**
 * 持たせた料理を、主人公の枠のどこに、どの大きさで出すか（枠の左上が 0,0）。
 * **x・y は料理の真ん中、s は枠の高さに対する料理の大きさ。**
 * 画面の着せ替えの見本・島の上の主人公・（#1636 の）アラートが同じ読み方をする。
 */
export function wearRect(boxW: number, boxH: number, w: { x: number; y: number; s: number }) {
  const size = w.s * boxH;
  return { cx: w.x * boxW, cy: w.y * boxH, size };
}
