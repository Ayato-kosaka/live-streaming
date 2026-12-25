/**
 * **施設が使えるか。**（島の施設の一覧と、どの趣味を始めた人が使えるか。`view4` の `places`）
 *
 * 前は画面ごとに「施設 → 趣味」の表を1つずつ持って判定していた。ショート編集所は動画でも写真でも使えるのに、
 * 行き方の画面は美食家だけを見ていたので、名所写真家を先に選んだ人にだけ錠が付いた（2026-12-23 の総点検）。
 * 使えるかを答えるのはここ1か所で、画面は `places` を読むだけにする。
 *
 * 島民レベルで案内する機能（`level.ts` の `FEATURES4`）は並べるだけで閉じない（決定の記録 0099）ので、
 * 島民レベルだけを理由に閉じる施設は無い。
 */

import {hobbyLevelAt4} from "./level";
import {type Hobby4, type Life4} from "./shape";

/** 島の施設（画面の `site/components/game/v4/district.ts` の `PLACE_IDS4` と同じ並び） */
export const PLACE_IDS4 = ["busstop", "hostel", "kitchen", "store", "market",
  "diner", "tower", "recipe", "edit", "petshop", "gather"] as const;
export type PlaceId4 = typeof PLACE_IDS4[number];

/**
 * 施設を使える趣味（どれか1つを始めていれば使える。空なら、いつでも使える）。
 * レシピ屋はレシピのほかに行き先と料理も売り、編集所は動画と写真の両方を受けるので、2つ以上ある
 */
export const PLACE_USE4: Readonly<Record<PlaceId4, readonly Hobby4[]>> = {
  busstop: ["travel"],
  hostel: [],
  kitchen: ["cook"],
  store: [],
  market: [],
  diner: ["gourmet"],
  tower: ["photo"],
  recipe: ["cook", "travel", "gourmet"],
  edit: ["gourmet", "photo"],
  petshop: ["pet"],
  gather: [],
};

/** 施設1つの答え。使えないときは、始めれば使える趣味と、それが開く島民レベル */
export type PlaceOpen4 = {open: true} |
  {open: false; hobby: Hobby4; level: number};

/**
 * 施設が使えるか。
 * @param {Life4} s 書類
 * @param {PlaceId4} id 施設
 * @return {PlaceOpen4} 答え
 */
export function placeOpen4(s: Life4, id: PlaceId4): PlaceOpen4 {
  const use = PLACE_USE4[id];
  if (!use.length || use.some((h) => !!s.hobbies?.[h])) return {open: true};
  /* いちばん早く始められる趣味を案内する（同じなら表の先） */
  const [first] = use.map((hobby) => ({hobby, level: hobbyLevelAt4(s, hobby)}))
    .sort((a, b) => a.level - b.level);
  return {open: false, ...first};
}

/**
 * 画面に返す `places` 欄。
 * @param {Life4} s 書類
 * @return {Record<PlaceId4, PlaceOpen4>} 施設ごとの答え
 */
export function placesView4(s: Life4): Record<PlaceId4, PlaceOpen4> {
  return Object.fromEntries(PLACE_IDS4.map((id) => [id, placeOpen4(s, id)])) as
    Record<PlaceId4, PlaceOpen4>;
}
