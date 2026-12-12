/**
 * 島のくらし Ver.4 の**1日の切れ目**（V-G02-2・`docs/island-game-v4-migration.md` 表1-8）。
 *
 * - ゲームの日は、いまのゲームの日の区切り `adDay`（日本時間の朝4時で切る）に**そろえる**。
 *   売店の日ごとの上限・広告の日ごとの回数・デイリー・ミニゲームを始めた回数（K-63）を、
 *   同じ1本の区切りで数える（原則7 シンプル — 日の区切りを1つにする）
 * - 日ごとの数えは `{day, n}` の形で持ち、**読むときに日付を見る**。毎晩の一括の処理で
 *   0 に戻さない（VM-6）
 *
 * 区切りの式はここに写さない（`rules.gen.ts` の `adDay` を呼ぶだけ）。写すと2本になる。
 */

import {adDay} from "../rules.gen";

/**
 * ゲームの日（`YYYY-MM-DD`。日本時間の朝4時で替わる）。
 * @param {number} now いま（epoch ms）
 * @return {string} 日付
 */
export function day4(now: number): string {
  return adDay(now);
}

/** 日ごとの数え（`playDay`・`stall` の頭の形） */
export type DayCount = {day: string; n: number};

/**
 * 今日の数え（日付が今日でなければ 0）。
 * @param {unknown} rec 書類の欄
 * @param {number} now いま
 * @return {number} 今日の数
 */
export function todayCount(rec: unknown, now: number): number {
  const r = rec as Partial<DayCount> | null | undefined;
  if (!r || typeof r !== "object" || r.day !== day4(now)) return 0;
  return typeof r.n === "number" && Number.isFinite(r.n) ? r.n : 0;
}

/**
 * 今日の数えを1つ（`by` だけ）進めた欄を返す。日付が替わっていれば 0 から数える。
 * @param {unknown} rec 書類の欄
 * @param {number} now いま
 * @param {number} by 進める数
 * @return {DayCount} 新しい欄
 */
export function bumpDay(rec: unknown, now: number, by = 1): DayCount {
  return {day: day4(now), n: todayCount(rec, now) + by};
}
