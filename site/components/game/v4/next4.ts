/**
 * **くらしを読み直す時刻。**（スタミナ・採集のポイントが戻る・日が替わる。`Isle4.tsx` が、この時刻に `GET /me` を読む）
 *
 * 日の切れ目を数えていなかったので、0時をまたいで遊んでいる人の画面には、前の日のデイリー依頼が出続けた（3周目の点検
 * 2026-12-23）。画面と口を知らない純粋な部品（自己テスト `gamev4_net_selftest.mjs` の day）
 */

import type { View4 } from "./api4";

/** ゲームの日の切れ目（日本時間の時。K-76。`gamev4_net_selftest.mjs` が仕様の値と突き合わせる） */
const DAY_HOUR = 0;

/**
 * くらしの日（`view.day`）が終わる時刻。
 * @param day 島の日付（`2026-12-14`）
 * @return 時刻（読めなければ null）
 */
export function dayEnd4(day: unknown): number | null {
  const at = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00+09:00`) : NaN;
  return Number.isFinite(at) ? at + (24 + DAY_HOUR) * 3600_000 : null;
}

/**
 * 次に何かが替わる時刻（スタミナの次の1つ・採集のポイント・日の切れ目。読み直す合図）。欄が無くても投げない。
 * @param v 口の答え
 * @return 時刻（無ければ null）
 */
export function nextChange4(v: View4): number | null {
  const at = [v.stamina?.nextAt, v.gather?.waiting?.pick?.nextAt, v.gather?.waiting?.shake?.nextAt, dayEnd4(v.day)].filter((x): x is number => typeof x === "number");
  return at.length ? Math.min(...at) : null;
}

/**
 * 読み直すまで待つ長さ。長くても30分で1度読み直す。過ぎているのに口がまだ替わっていない（時計が少し進んでいる）ときは、
 * 15秒おき（続けて叩かない）
 * @param due 次に替わる時刻
 * @param now 島の時計の、いま
 */
export const waitChange4 = (due: number, now: number): number => (due <= now - 1000 ? 15_000 : Math.min(30 * 60_000, Math.max(1000, due - now + 500)));
