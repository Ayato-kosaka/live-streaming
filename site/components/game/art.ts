/**
 * **遊ぶ島の絵の表。絵を差し替えるときは、ここだけを直す。**
 *
 * 遊ぶ島の絵（#1635）は `site/public/game/` に在り、目録 `site/public/game/art.json` が
 * 1枚ごとの道・寸法・足元（`anchor`。`components/island/Sprite.tsx` と同じ決まり）を持つ。
 * 足りないもの（広場の噴水・茂み・花・岩・島の住人）は、表紙の島のスプライト
 * （`site/public/sprites/`）を借りる。**画面のほかの所は、鍵でしか絵を呼ばない**
 * （`scene.ts` も板も、ファイル名を持たない）。
 *
 * ## 1行の形（`Art`）
 *
 * - `src`  … 絵の道
 * - `foot` … 足元が絵のどこか（0〜1。左上が 0,0）
 * - `k`    … 絵の 1px が、ワールドの何単位か（あやとの背が 60）
 *
 * 大きさは**同じ仲間で同じ縮尺**にそろえる（かまど8口・建物の予定地・小物）。
 * 1枚ずつ背を決めると、描いた大きさの違い（例: 大鍋は背が高い）が消えて、
 * どれも同じ箱に見える。
 */

import MANIFEST from "@/public/game/art.json";
import SPRITE_META from "@/content/sprites.json";
import type { MaterialId } from "@/content/game";
import { AYATO_H_PX, AYATO_W } from "@/lib/ayatoArt";
import { dishSrc } from "@/lib/held";

export type Art = { src: string; foot: readonly [number, number]; k: number };

type Entry = { src: string; w: number; h: number; anchor: [number, number]; state?: string; provisional?: boolean };
const GAME = MANIFEST as unknown as Record<string, Entry>;
const META = SPRITE_META as Record<string, { w: number; h: number; ox: number; oy: number; ow: number; oh: number }>;

/** 目録の1枚。縮尺は `k`（1px あたりのワールド単位）で渡す */
function game(key: string, k: number): Art {
  const e = GAME[key];
  return { src: e?.src ?? "", foot: e?.anchor ?? [0.5, 1], k };
}
/** 目録の1枚の、絵の寸法（px） */
export const gameSize = (key: string) => GAME[key] ?? null;

/**
 * 表紙の島のスプライト。`h` は物そのものの背（影を含まない）。
 * 足元は焼いたときに測った範囲から出す——**接地影は絵の下にはみ出している**ので、
 * 絵の下端を足元にすると浮く（`components/island/Sprite.tsx` と同じ決まり）
 */
export function spriteArt(name: string, h: number): Art {
  const m = META[name];
  if (!m) return { src: `/sprites/${name}.webp`, foot: [0.5, 1], k: 1 };
  return { src: `/sprites/${name}.webp`, foot: [(m.ox + m.ow / 2) / m.w, (m.oy + m.oh) / m.h], k: h / m.oh };
}

/* 縮尺（1px あたりのワールド単位）。仲間ごとに1つ */
/** かまど。いちばん小さい口（パンがま）で、あやとの腰の上くらい */
const K_STOVE = 0.1;
/** 建物の予定地（建ったあと）。表紙の島の建物より一回り大きい（遊び場の目印になる） */
const K_PLOT = 0.17;
/** 予定地の足場 */
const K_SCAFFOLD = 0.125;

/** 絵の鍵 → 絵。鍵は `scene.ts` と `layout.ts` が呼ぶ名前 */
export const ART: Record<string, Art> = {
  /* 遊び場 */
  "recipe-shop": game("recipe-shop", 0.135),
  "errand-post": game("errand-post", 0.105),
  "errand-bird": game("errand-bird-perch", 0.062),
  "errand-bird-fly": game("errand-bird", 0.085),
  "kitchen-plaza": game("kitchen-plaza", 0.64),
  "market-street": game("market-street", 0.36),
  "market-stall-1": game("market-stall-1", 0.15),
  "market-stall-2": game("market-stall-2", 0.15),
  "market-stall-3": game("market-stall-3", 0.15),

  /* 小物（#1635） */
  bench: game("bench", 0.118),
  "flower-box": game("flower-box", 0.1),
  lamp: game("lamp", 0.12),
  "paving-1": game("paving-1", 0.15),
  "paving-2": game("paving-2", 0.15),
  "paving-3": game("paving-3", 0.15),
  pergola: game("pergola", 0.17),
  "river-edge": game("river-edge", 0.24),
  "string-lights": game("string-lights", 0.19),
  "tree-olive": game("tree-olive", 0.16),
  "tree-plum": game("tree-plum", 0.155),
  "tree-poplar": game("tree-poplar", 0.18),

  /* 広場と飾り（表紙の島から借りる） */
  fountain: spriteArt("fountain", 50),
  bridge: spriteArt("bridge-stone", 36),
  /* 冒険の入口の道しるべ（旗つき。表紙の島から借りる） */
  "signpost-flags": spriteArt("signpost-flags", 56),
  "bush-a": spriteArt("bush", 26),
  "bush-b": spriteArt("bush-large", 34),
  "flower-a": spriteArt("flower-red", 16),
  "flower-b": spriteArt("flower-yellow", 16),
  "flower-c": spriteArt("flower-purple", 16),
  "flower-d": spriteArt("flower-red-tall", 22),
  "rock-a": spriteArt("rock-large", 30),
  "rock-b": spriteArt("rock-small", 14),
  "pot-plant": spriteArt("pot-plant", 24),
  "villager-a": spriteArt("villager-female-a", 52),
  "villager-b": spriteArt("villager-male-b", 52),
  "villager-c": spriteArt("villager-female-d", 52),
  "villager-d": spriteArt("villager-male-e", 52),
  "villager-e": spriteArt("villager-female-c", 52),
  "villager-f": spriteArt("villager-male-a", 52),
  "sit-a": spriteArt("villager-female-b-sit", 40),
  "sit-b": spriteArt("villager-male-c-sit", 40),
};

/** かまどの絵（開いた・閉じた）。1口に1枚ずつ（#1635） */
export const stoveArt = (id: string, open: boolean): Art => game(`${id}:${open ? "open" : "closed"}`, K_STOVE);
/** 予定地の絵（建った・まだ） */
export const plotArt = (id: string, built: boolean): Art =>
  built ? game(`${id}:built`, K_PLOT) : game(`${id}:plan`, K_SCAFFOLD);

/** 料理の絵（島の上・板・持たせる見本・図鑑・アラートで同じもの）。引くのは `lib/held.ts` の `dishSrc` */
export const dishArt = (slug: string) => dishSrc(slug) ?? "";
/** 素材の絵 */
export const materialArt = (id: MaterialId) => `/game/material/${id}.webp`;
/** コイン・ジュエル・小鳥の絵（板の中） */
export const UI_ART = {
  coin: "/game/ui/coin.webp",
  jewel: "/game/ui/jewel.webp",
  birdPerch: "/game/ui/errand-bird-perch.webp",
  birdFly: "/game/ui/errand-bird-fly.webp",
} as const;

/**
 * **島の上に置く料理の小さい写し**（長辺 128px。`tools/game/scenedish.py` が焼く）。
 * 島の上の料理は、寄せても 40〜60px にしかならない。512px の元の絵を住人の数だけ読むと、
 * 料理だけでスマホの GPU と回線を食う。板・図鑑・持たせる見本は元の絵（`dishArt`）のまま
 */
export const sceneDish = (slug: string) => (dishSrc(slug) ? `/game/dish-128/${slug}.webp` : "");

/** 家（表紙の島のスプライト）の絵と、絵の横幅（ワールド単位）。`h` は屋根のてっぺんまでの背 */
export function houseArt(sprite: string, h: number): Art & { w: number } {
  const a = spriteArt(sprite, h);
  const m = META[sprite];
  return { ...a, w: m ? m.ow * a.k : h };
}

/**
 * カメラの物差し。「画面の横幅に主人公が何人ぶん入るか」の**主人公の横幅**（ワールド単位）。
 * 遊ぶ人の姿は人によって違うので、姿では決めない。表紙の島のあやと（背 60）の横幅で固定する
 */
export const FIGURE_W = (60 * AYATO_W) / AYATO_H_PX;
