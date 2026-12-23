/**
 * 島のくらし Ver.4 の**1日の切れ目**（V-G02-2・K-76・
 * `docs/island-game-v4-migration.md` 表1-8・VM-37）。
 *
 * - ゲームの日は、島の記録の日付と同じ**日本時間の K-76 時**（0時）で替わる。売店の日ごとの上限・
 *   広告の日ごとの回数・デイリー・ミニゲームを始めた回数（K-63）・付せんの特典を、同じ1本の
 *   区切りで数える（原則7 シンプル — 日の区切りを1つにする。BAL-40）
 * - いまの版の区切り（`rules.gen.ts` の `adDay`。日本時間の朝4時）は**呼ばない**。いまの版は
 *   切り替えまで朝4時を使い、その式は正本（`site/content/game.ts`）ごと切り替えまで変えない（表8-1 T-03）
 * - 日ごとの数えは `{day, n}` の形で持ち、**読むときに日付を見る**。毎晩の一括の処理で
 *   0 に戻さない（VM-6）
 */

import {K} from "./k.gen";

/** 日本時間の時差（夏時間は無い） */
const JST_MS = 9 * 3_600_000;

/**
 * ゲームの日（`YYYY-MM-DD`。日本時間の K-76 時で替わる）。
 * @param {number} now いま（epoch ms）
 * @return {string} 日付
 */
export function day4(now: number): string {
  const d = new Date(now + JST_MS - K["K-76"].hourJst * 3_600_000);
  return d.toISOString().slice(0, 10);
}

/**
 * いまのゲームの日が終わる時刻（この時刻から次の日）。
 * @param {number} now いま（epoch ms）
 * @return {number} 時刻
 */
export function dayEnd4(now: number): number {
  const shift = JST_MS - K["K-76"].hourJst * 3_600_000;
  return (Math.floor((now + shift) / 86_400_000) + 1) * 86_400_000 - shift;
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
