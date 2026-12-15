/**
 * **島の看板の字（施設の名前）と、行き方の行き先。1か所だけ。**（VU-11「同じ事実は1か所に持つ」・VU-38）
 *
 * 島の近景には札を貼らない（`scene.ts`。入る建物の名前は決めるボタンの字で伝える）。なので遊ぶ人に見える施設の名前は、
 * 施設の前の**決めるボタンの字**と、入ったあとの**施設の画面の見出し**の2つ。行き方の一覧の名前は、この2つのどちらかと同じ字
 * にする（オーナー 2026-12-16 #384 の13「行き方の『宿』が分からない」。島のどこにも「宿」と書いた所が無く、行き方の一覧だけに
 * 「宿」と「宿の台所」が並んでいた）。名前は行き先の表（`district.ts` の `PLACES4`）から引き、ここで字を書き直さない。
 * 突き合わせは `site/selftest/gamev4_signs_selftest.mjs`。
 */

import { PLACES4, PLACE_IDS4, type PlaceId4 } from "./district";

const name = (id: PlaceId4): string => PLACES4[id].name;

/**
 * 施設の前の決めるボタンの字（描き手の遊び場の鍵 → 字）。施設の名前は行き先の表のまま、動詞だけを足す（どのボタンも
 * 施設の名前を含む。行き方で選んだ名前が、着いた所のボタンに見える）
 */
export const SPOT_ACT4: Readonly<Record<string, string>> = {
  kitchen: `${name("kitchen")}で料理する`,
  recipe: `${name("recipe")}に入る`,
  store: `${name("store")}に入る`,
  market: `${name("market")}をのぞく`,
  petshop: `${name("petshop")}に入る`,
  busstop: `${name("busstop")}から旅に出る`,
  tower: `${name("tower")}にのぼる`,
  seedShed: `${name("edit")}に入る`,
};

/** 行き先 → 描き手の遊び場の鍵（施設の前の決めるボタンが出る所。建物の無い行き先は無い） */
export const PLACE_SPOT4: Readonly<Partial<Record<PlaceId4, string>>> = {
  busstop: "busstop",
  kitchen: "kitchen",
  store: "store",
  market: "market",
  tower: "tower",
  recipe: "recipe",
  edit: "seedShed",
  petshop: "petshop",
};

/**
 * 行き方の一覧に出さない行き先（物語の手順だけが使う所）。
 * - `hostel`（宿の戸口）: 宿の建物で入れるのは中庭の「宿の台所」だけで、島に「宿」と書いた所が無い。行き方では「宿の台所」
 *   1つにまとめる（同じ建物へ2つの名前で案内しない。物語の第1話の「宿へ行く」は戸口の点のまま）
 */
export const ROUTE_HIDE4: readonly PlaceId4[] = ["hostel"];

/**
 * 行き方の一覧に出すが、島に名前の札を持たない行き先（建物ではなく、島の実りの絵そのものが目印）。
 * - `gather`（採集の場所）: 押すと、いま採れるポイントのうちいちばん近いものへ引く（`Isle4.tsx` の `goRoute`）。着くと決めるボタンが
 *   「トマトを拾う」になる
 * 足すときは、ここに理由を書く（自己テストが、この表のほかに札の無い行き先を許さない）
 */
export const ROUTE_NOSIGN4: readonly PlaceId4[] = ["gather"];

/** 行き方の一覧の行き先（並びは行き先の表のまま） */
export const ROUTE_IDS4: readonly PlaceId4[] = PLACE_IDS4.filter((id) => !ROUTE_HIDE4.includes(id));
