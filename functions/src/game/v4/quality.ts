/**
 * 島のくらし Ver.4 の**品質（星）**（`docs/island-game-v4.md` 18章
 * V-E01-1〜V-E01-6。段5。#1766）。
 *
 * - 星を持つのは料理・動画素材・写真素材だけ（V-E01-1）。段の数は K-53（V-E01-2）
 * - 星の上限は、その趣味の習熟度で上がる（K-52。V-E01-4）。クッキング・美食家・名所写真家で同じ形
 *   なので、3つの趣味の段（5・6・7段目）はここを読む
 * - 星ごとの値打ちの倍率は K-54（V-E01-5）。売値・編集の報酬に掛ける
 * - 持ち物の鍵に星を入れる（`d:<料理>:<星>` など。V-E01-6・表1-4）。鍵の読み書きもここ1か所
 *
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `starCap`・`starMult`）と同じ式。突き合わせは
 * `functions/selftest/game_v4_cook_selftest.mjs` の SIM-1。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {K} from "./k.gen";

/** 星の段の数（K-53） */
export const STARS = Number(K["K-53"]);

/**
 * 習熟度 `lv` の星の上限（K-52。段の数 K-53 を超えない）。
 * @param {number} lv 趣味のレベル
 * @return {number} 上限
 */
export function starCap(lv: number): number {
  let cap = 1;
  for (const [at, c] of K["K-52"].capByLevel) if (lv >= at) cap = c;
  return Math.min(cap, STARS);
}

/**
 * 星ごとの値打ちの倍率（K-54）。知らない星は投げる（値打ちを黙って 0 にしない）。
 * @param {number} star 星（1 から）
 * @return {number} 倍率
 */
export function starMult(star: number): number {
  const m = (K["K-54"] as readonly number[])[star - 1];
  if (!Number.isInteger(star) || typeof m !== "number") {
    throw new Error(`知らない星: ${String(star)}`);
  }
  return m;
}

/**
 * 星が段の中か（1〜K-53 の整数）。
 * @param {unknown} star 星
 * @return {boolean} 段の中か
 */
export function isStar(star: unknown): star is number {
  return typeof star === "number" && Number.isInteger(star) && star >= 1 &&
    star <= STARS;
}

/**
 * 料理の持ち物の鍵（表1-4: `d:<料理>:<星>`）。
 * @param {string} dish 料理
 * @param {number} star 星
 * @return {string} 鍵
 */
export function dishKey(dish: string, star: number): string {
  return `d:${dish}:${star}`;
}

/**
 * 料理の持ち物の鍵を読む。形が違えば null。
 * @param {string} key 鍵
 * @return {{dish: string, star: number} | null} 料理と星
 */
export function parseDishKey(key: string): {dish: string; star: number} | null {
  const m = /^d:([a-z0-9-]+):(\d+)$/.exec(key);
  if (!m) return null;
  const star = Number(m[2]);
  return isStar(star) ? {dish: m[1], star} : null;
}
