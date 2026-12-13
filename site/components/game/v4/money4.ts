/**
 * **Ver.4 の島の、コインとジュエルの増減（+N）を数える。**（純粋な関数だけ。画面は `purse4.tsx`。自己テスト
 * `site/selftest/gamev4_islegaps_selftest.mjs` が読む）
 */

import type { View4 } from "./api4";

/** 増減をまとめる間と、出しておく長さ（いまの版と同じ。interaction.md 3.6） */
export const PURSE4_GATHER_MS = 600;
export const PURSE4_SHOW_MS = 1600;

export type Purse4 = { coins: number; jewels: number };

/**
 * 口の答えの財布（ジュエルの欄が無い答えは 0）。
 * @param v 口の答え
 * @return コインとジュエル
 */
export function purseOf4(v: View4): Purse4 {
  const j = (v as View4 & { boost?: { jewels?: { n: number } | null } }).boost?.jewels?.n;
  return { coins: Number(v.coins) || 0, jewels: Number(j) || 0 };
}

/**
 * 前に読んだ財布と今の財布の差（はじめて読めたとき・変わらないときは null）。
 * @param was 前に読んだ財布（まだ読んでいなければ null）
 * @param now 今の財布
 * @return 差
 */
export function purseDiff4(was: Purse4 | null, now: Purse4): Purse4 | null {
  if (!was) return null;
  const d = { coins: now.coins - was.coins, jewels: now.jewels - was.jewels };
  return d.coins || d.jewels ? d : null;
}
