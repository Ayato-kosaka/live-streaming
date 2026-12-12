/**
 * 島のくらし Ver.4 の**趣味の習熟度**（`docs/island-game-v4.md` 16章
 * V-C10-1〜V-C10-6。段4。#1765）。
 * 旅歩き（段4）で先に作り、クッキング・美食家・名所写真家・ペットの段も、経験値を足すときはここを呼ぶ。
 *
 * - 5つの趣味ごとに累計の経験値（書類の `xp`）だけを持ち、レベルは**読むたびに** K-51 の表と上限で決める
 *   （`catalog.ts` の `level4`。移行の写し K-62 と同じ表）。経験値は足すだけなので、レベルは下がらない（V-C10-1）
 * - レベルを上げる条件は経験値だけ（V-C10-6。ご判断待ちの U-03 は推奨 A「券を置かない」）。券や図鑑の進みの欄を持たない
 * - 経験値が入るのは、自分で遊んだときと、図鑑に初めて載ったときの上乗せ（K-55）だけ（V-C10-4）。
 *   入口はこの部品の `gainHobbyXp` の1本で、呼ぶのは遊びの部品の「遊んだ」ところだけ。基本採集・売り買い・
 *   編集所は呼ばない
 * - Lv10 までの速さ（ご判断待ちの J-7）は K-51 の値だけで決まる。答えが変わっても K-51 を差し替えるだけで替わる
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {level4} from "./catalog";
import {K} from "./k.gen";
import {type DexKey4, type Hobby4, type Life4} from "./shape";

/**
 * 趣味のいまのレベル（K-51 の表と上限）。
 * @param {Life4} s 書類
 * @param {Hobby4} h 趣味
 * @return {number} レベル（1から）
 */
export function hobbyLevel4(s: Life4, h: Hobby4): number {
  return level4(Number(s.xp?.[h]) || 0);
}

/** 経験値が入った結果（`got` に入れて画面へ返す） */
export type HobbyGain = {
  hobby: Hobby4;
  /** 入った経験値 */
  xp: number;
  /** 入る前と後のレベル（上がらなければ同じ） */
  from: number;
  to: number;
};

/**
 * **趣味の経験値の入口（1本だけ）。** 0 以上の整数だけを足す（減らさない。V-C10-1）。
 * @param {Life4} s 書類（書き換える）
 * @param {Hobby4} h 趣味
 * @param {number} n 足す経験値
 * @return {HobbyGain} 入った結果
 */
export function gainHobbyXp(s: Life4, h: Hobby4, n: number): HobbyGain {
  const add = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  const from = hobbyLevel4(s, h);
  s.xp = {...s.xp, [h]: (Number(s.xp?.[h]) || 0) + add};
  return {hobby: h, xp: add, from, to: hobbyLevel4(s, h)};
}

/**
 * 図鑑に載せる（表1-5 の鍵）。初めて載ったときだけ時刻を書いて true を返す（載った時刻は動かさない）。
 * @param {Life4} s 書類（書き換える）
 * @param {DexKey4} key 図鑑の鍵
 * @param {number} now いま
 * @return {boolean} 初めて載ったか
 */
export function firstDex(s: Life4, key: DexKey4, now: number): boolean {
  if (s.dex && s.dex[key] !== undefined) return false;
  s.dex = {...s.dex, [key]: now};
  return true;
}

/**
 * 図鑑に初めて載ったときの経験値の上乗せ（K-55。V-C10-4）。
 * @return {number} 上乗せ
 */
export function dexBonus(): number {
  return Number(K["K-55"]) || 0;
}
