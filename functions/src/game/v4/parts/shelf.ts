/**
 * **レシピ屋の部品**（3つの棚と、名所の布。`docs/island-game-v4.md` V-C02-2・V-C04-7・V-F01-1、物語の仕様
 * VS-19
 * 表4-0。決定の記録 0092）。棚と値段は `shelf.ts`。
 *
 * - `shelf.trip` `{city}`: 旅歩きの棚の行き先をコインで買い、その街の物語を始める
 *   （K-33 の `trip`）
 * - `shelf.dish` `{dish}`: 美食家の棚の料理をコインで買い、その料理の物語を始める
 *   （K-33 の `dish`）
 * - `landmark.unveil` `{landmark}`: 島で建った名所の布を外し、その名所の物語を始める
 *   （コインは動かさない）
 *
 * - クッキングの棚（レシピ）は、これまでどおり `recipe.buy`（`parts/cook.ts`）。買うとレシピの物語が始まる
 * - 棚の2つは、その趣味が開いていなければ `locked`（受け口が断る）。布は、名所写真家を始める前から外せる
 *   （撮るのは始めてから。決定の記録 0146）。どれも**スタミナを書かない。行動を出さない**
 *   （物語の報酬は中身だけ。VS-19。島民経験値の入口を増やさない。V-A04-2）
 * - 物語のあいだは、帯に出る（メインの章の次に、始めた順。VS-3）。終えると中身が増える（`story.ts` の `takeStep`）
 *
 * 画面に返す欄 `shelf`（`shelf.ts` の `shelfView4`）は、開いている趣味の棚の並び・開く習熟度・値段だけ。
 */

import {NEVER4, defineOp, type Part4} from "../engine";
import {findCity} from "../travel";
import {RARITY4} from "../gourmet";
import {buyDish4, buyTrip4, shelfView4, unveil4} from "../shelf";

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

const tripOp = defineOp<{city: string}>({
  type: "shelf.trip",
  hobby: "travel",
  parse: (b) => typeof b.city === "string" && findCity(b.city) ?
    {city: b.city} : null,
  run(s, b) {
    const r = buyTrip4(s, b.city);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {bought: r}};
  },
});

const dishOp = defineOp<{dish: string}>({
  type: "shelf.dish",
  hobby: "gourmet",
  parse: (b) => typeof b.dish === "string" && !!RARITY4[b.dish] ?
    {dish: b.dish} : null,
  run(s, b) {
    const r = buyDish4(s, b.dish);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {bought: r}};
  },
});

const unveilOp = defineOp<{landmark: string}>({
  type: "landmark.unveil",
  /* 趣味の条件（`hobby`）は付けない。名所は島の全員で建てるので、布と物語は名所写真家を始める前からできる（決定の記録 0146） */
  parse: (b) => typeof b.landmark === "string" && ID.test(b.landmark) ?
    {landmark: b.landmark} : null,
  run(s, b, c) {
    const r = unveil4(s, c.world, b.landmark);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {unveiled: r}};
  },
});

/** レシピ屋の部品 */
export const shelfPart: Part4 = {
  name: "shelf",
  ops: [tripOp, dishOp, unveilOp],
  view: (s) => shelfView4(s),
  /* 棚は、操作と習熟度だけで替わる */
  next: NEVER4,
};
