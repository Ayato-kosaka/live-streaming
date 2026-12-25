/**
 * **あやとの「遊びの姿」の並び。**（絵は `tools/characters/posebake.mjs` が焼く `ayato-pose.webp`。決定の記録 0135）
 *
 * 歩きの絵は、いつもスマホとパソコンを持って笑っている。鍋を振る・がっかりする・座って食べるときは、こちらの姿に替える。
 * 着せ替えた姿（1枚の絵の人）には、この絵が無い。いままでどおり、傾きと伸び縮みと手の物で見せる
 */

import type { Hold4, Motion4 } from "./stage";

export const POSE_SRC4 = "/characters/ayato-pose.webp";
/** 1コマの寸法（px）・列の数・足の下の線までの空き・背 60 に当たる px */
export const POSE_CELL4 = { w: 280, h: 400, cols: 4, foot: 10, tall: 320 } as const;
/** コマの並び（`posebake.mjs` の `POSES` と同じ順） */
export const POSES4 = ["cook0", "cook1", "lift", "sad", "panic", "sit", "eat", "aim", "hmm", "yum"] as const;
export type PoseId4 = (typeof POSES4)[number];

/** 手の所（足元から。横は、向いている側が正。島の単位）と、手に持つ物の傾き */
const HAND: Partial<Record<PoseId4, { x: number; y: number; rot: number }>> = {
  cook0: { x: 13.5, y: -23, rot: 0.12 },
  cook1: { x: 13.5, y: -31, rot: -0.34 },
  lift: { x: 0.6, y: -64, rot: 0 },
  sad: { x: -0.6, y: -13, rot: 0 },
};

/**
 * その動きのその時刻の姿と、手に持つ物の置き場。
 * @param kind 動き
 * @param t 始めてからの秒
 * @param tossAt 材料が手を離れる秒
 * @param hold 手に持つ物
 * @return 替える姿が無い動き（見る・のぞく）は null
 */
export function artOf4(kind: Motion4, t: number, tossAt: number, hold: Hold4 | null): { id: PoseId4; gear: { x: number; y: number; rot: number } | null } | null {
  const of = (id: PoseId4) => ({ id, gear: hold ? (HAND[id] ?? null) : null });
  switch (kind) {
    case "toss":
      return of(t > tossAt - 0.04 && t < tossAt + 0.3 ? "cook1" : "cook0");
    case "swing":
      return of(t % 0.45 > 0.13 && t % 0.45 < 0.33 ? "cook1" : "cook0");
    case "tend":
      return of("cook0");
    case "lift":
      return of(t < 0.3 && hold ? "cook0" : "lift");
    case "down":
      return of("sad");
    case "panic":
      return of("panic");
    case "sit":
      return of("sit");
    case "eat":
      return of(t % 0.62 > 0.14 && t % 0.62 < 0.48 ? "eat" : "sit");
    case "aim":
      return of("aim");
    case "hmm":
      return of("hmm");
    case "yum":
      return of("yum");
    /* 歩きの絵のままで足りる動き。`default` にまとめない（動きを足した人が、姿の絵を決め忘れたのに気づけない） */
    case "look":
    case "notice":
    case "peek":
    case "stand":
      return null;
  }
}
