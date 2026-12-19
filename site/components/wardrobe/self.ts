/**
 * **着せ替えの対象（姿）を、島を歩く姿と同じ1つの値から決める。**（VU-35。2026-12-19 の問い合わせ）
 *
 * 島のくらしは、歩く姿を「口の棚（`/me/wardrobe`）で引けたキャラクター、引けなければ住人の名簿をチャンネルで」で決める
 * （`Isle4.tsx` の `charId`）。着せ替えが棚だけを見ていたので、名簿でだけ結ばれている人（キャラクターの書類に
 * `channelId` が無く、名乗りで結ばれた人）は、**島を自分のキャラクターで歩くのに、着せ替えの見本があやとの姿**になり、
 * 持たせた品が自分の姿に付いて見えなかった。島の画面は歩く姿の値（`self`）を渡し、ここで同じ値から対象を決める。
 *
 * | `self`（歩く姿） | 棚 | 対象 |
 * | --- | --- | --- |
 * | 渡されない（`/me`・`/tip`） | 引けた | 棚（いままでどおり） |
 * | 渡されない | 引けない | あやとの姿 |
 * | null（あやとの姿で歩く） | どれでも | あやとの姿 |
 * | キャラクターの id | 同じ id で引けた | 棚（着替えられる） |
 * | キャラクターの id | 引けない・読んでいる・別の id | 歩く姿の1枚（着替えの棚は出さない。棚を引けるのは結んだチャンネルだけ。C-4） |
 *
 * 画面と口を知らない関数だけ（自己テスト `site/selftest/gamev4_wearself_selftest.mjs` がそのまま読む）。
 */

/** 着せ替えの対象 */
export type WearSelf = { kind: "shelf" } | { kind: "char"; id: string } | { kind: "ayato" };

/**
 * 着せ替えの対象を決める。
 * @param shelf 棚の読み（`st` が `ok` のとき `who` が棚のキャラクターの id）
 * @param self 島を歩く姿のキャラクターの id（あやとの姿なら null。島の外の入口は渡さない）
 */
export function wearSelfOf(shelf: { st: string; who?: string }, self: string | null | undefined): WearSelf {
  if (self === undefined) return shelf.st === "ok" ? { kind: "shelf" } : { kind: "ayato" };
  if (self === null) return { kind: "ayato" };
  if (shelf.st === "ok" && shelf.who === self) return { kind: "shelf" };
  return { kind: "char", id: self };
}
