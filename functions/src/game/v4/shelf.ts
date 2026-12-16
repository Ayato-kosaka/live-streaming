/**
 * 島のくらし Ver.4 の**レシピ屋の3つの棚**（クッキング・旅歩き・美食家。`docs/island-game-v4.md`
 * V-C02-2・V-C03-7・
 * V-C04-7、物語の仕様 VS-19 表4-0。決定の記録 0092）。
 *
 * - クッキング: レシピ（章が渡すレシピを除く）。並ぶ幅はクッキングの習熟度（いまの
 *   G-113 の形。`cook.ts` の `shelf`）。値段は K-33 の `byTier`。買うと
 *   `recipe:<料理>` の物語
 * - 旅歩き: 行き先の街（章が渡す頭の都市を除く）。並ぶ幅は旅歩きの習熟度（K-25 の
 *   `cities`）。値段は K-33 の `trip`（都市の並びの順）。買うと `trip:<都市>` の物語
 * - 美食家: あやとが配信で食べた料理（店ではない）。並ぶ幅は美食家の習熟度（K-37 の
 *   `unlockLv`）。値段は K-33 の `dish`（希少度ごと）。買うと `dish:<料理>` の物語
 *
 * - 物語を終えると中身が増える（レシピが作れる・行き先に行ける・料理が飲食店街に出る）。報酬は中身だけで、島民経験値と
 *   コインを付けない（VS-19）。買ったものと、物語のあいだのものは棚に並べない
 * - 名所は買わない。共同クエストで建った名所は布をかぶって立ち、布を外すと物語が始まる（V-F01-1。`unveil4`）
 * - 買うとコインが島から出ていく（V-B05-1 の出口）。数は K（`k.gen.ts`）からだけ読む
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {PETS} from "../rules.gen";
import {CHAPTER_ITEMS4, CITIES4} from "./content4";
import {RECIPES4, recipePrice4, shelf} from "./cook";
import {
  RARITY4,
  gourmetLevel,
  servable,
  streetOf,
  type Rarity4,
} from "./gourmet";
import {
  chapterGiven4,
  itemDone4,
  itemStarted4,
  type ItemKind4,
  shelfReady4,
  startItem4,
  storyId4,
} from "./items";
import {K} from "./k.gen";
import {type World4} from "./level";
import {hobbyLevel4} from "./mastery";
import {builtOf, landmarks4} from "./photo";
import {QUIZ_DISHES4} from "./quiz.gen";
import {type Life4} from "./shape";
import {cityLevel, cityOwned4} from "./travel";

/* ======================================================= 値段（K-33） */

/**
 * 行き先の値段（K-33 の `trip`。都市の並びの番号。表より先の都市は最後の値）。
 * @param {number} i 都市の並びの番号
 * @return {number} コイン
 */
export function tripPrice4(i: number): number {
  const t = K["K-33"].trip as readonly number[];
  return t[Math.min(i, t.length - 1)];
}

/**
 * 料理の値段（K-33 の `dish`。希少度ごと）。
 * @param {Rarity4} r 希少度
 * @return {number} コイン
 */
export function dishPrice4(r: Rarity4): number {
  return K["K-33"].dish[r];
}

/* ======================================================= 棚 */

/** 旅歩きの棚の1つ */
export type TripShelf4 = {id: string; name: string; level: number;
  price: number};

/**
 * **旅歩きの棚**（行き先の街。並ぶ幅は旅歩きの習熟度 K-25。V-C02-2）。章が渡す頭の都市と、持っている・物語の
 * あいだの行き先は並べない。
 * @param {Life4} s 書類
 * @return {TripShelf4[]} 都市の並びの順
 */
export function tripShelf4(s: Life4): TripShelf4[] {
  const lv = hobbyLevel4(s, "travel");
  return CITIES4.map((c, i) => ({c, i}))
    .filter(({c, i}) => !CHAPTER_ITEMS4.trip[c.id] && cityLevel(i) <= lv &&
      !cityOwned4(s, c.id) && shelfReady4(s, storyId4("trip", c.id)))
    .map(({c, i}) => ({id: c.id, name: c.name, level: cityLevel(i),
      price: tripPrice4(i)}));
}

/** 美食家の棚の1つ */
export type DishShelf4 = {id: string; name: string; city: string;
  rarity: Rarity4; level: number; price: number};

/**
 * **美食家の棚**（あやとが配信で食べた料理。並ぶ幅は美食家の習熟度 K-37 の `unlockLv`。V-C04-4・V-C04-7）。
 * 飲食店街に入らない料理・問いの在庫が下限に届かない料理（V-C05-8）は並べない。
 * @param {Life4} s 書類
 * @return {DishShelf4[]} 並び（出会える習熟度の低い順、同じなら表の順）
 */
export function dishShelf4(s: Life4): DishShelf4[] {
  const lv = gourmetLevel(s);
  const need = K["K-37"].unlockLv as Readonly<Record<Rarity4, number>>;
  return QUIZ_DISHES4.map((d, i) => ({d, i, r: RARITY4[d.id]}))
    .filter(({d, r}) => !!r && need[r] <= lv && !!streetOf(d) &&
      servable(d.id) && shelfReady4(s, storyId4("dish", d.id)))
    .sort((a, b) => need[a.r] - need[b.r] || a.i - b.i)
    .map(({d, r}) => ({id: d.id, name: d.name, city: d.city, rarity: r,
      level: need[r], price: dishPrice4(r)}));
}

/* ======================================================= 物語の一覧 */

/**
 * **物語で増える中身の全部**（物語の id。レシピ・行き先・料理・名所・ペットの順。決定の記録 0092）。
 * 章が渡す中身（`CHAPTER_ITEMS4`）とはじめの配りもの（`Recipe4.story`）は、章が物語を兼ねるので入れない。台本の足りない数を
 * 数える自己テスト（`site/selftest/story_items_selftest.mjs`）が読む。
 * @return {string[]} 物語の id
 */
export function allItemStories4(): string[] {
  const out: string[] = [];
  const add = (kind: ItemKind4, id: string): void => {
    if (!chapterGiven4({kind, id})) out.push(storyId4(kind, id));
  };
  for (const r of RECIPES4) if (!r.story) add("recipe", r.id);
  for (const c of CITIES4) add("trip", c.id);
  for (const d of QUIZ_DISHES4) {
    if (RARITY4[d.id] && streetOf(d) && servable(d.id)) add("dish", d.id);
  }
  for (const m of landmarks4()) add("landmark", m.plot.id);
  for (const p of PETS) add("pet", p.id);
  return out;
}

/* ======================================================= 買う・布を外す */

/** 買った結果（`got.bought`。始まった物語の id） */
export type Bought4 = {kind: "trip" | "dish"; id: string; coins: number;
  story: string};

/**
 * 棚の1つを買う（コインを払い、物語を始める）。
 * @param {Life4} s 書類（書き換える）
 * @param {"trip" | "dish"} kind 棚
 * @param {string} id 中身
 * @param {number} price コイン
 * @return {Bought4 | {why: string}} 結果か、断る理由
 */
function buy(s: Life4, kind: "trip" | "dish", id: string, price: number):
  Bought4 | {why: string} {
  const coins = Number(s.coins) || 0;
  if (coins < price) return {why: "coins"};
  const story = storyId4(kind, id);
  if (!startItem4(s, story)) return {why: "owned"};
  s.coins = coins - price;
  return {kind, id, coins: price, story};
}

/**
 * **行き先を買う**（V-C02-2）。棚に無い（習熟度が足りない・持っている・物語のあいだ）なら断る。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id 都市
 * @return {Bought4 | {why: string}} 結果か、断る理由
 */
export function buyTrip4(s: Life4, id: string): Bought4 | {why: string} {
  const i = CITIES4.findIndex((c) => c.id === id);
  if (i < 0) return {why: "bad-request"};
  if (cityOwned4(s, id) || itemStarted4(s, storyId4("trip", id))) {
    return {why: "owned"};
  }
  const row = tripShelf4(s).find((x) => x.id === id);
  if (!row) return {why: "not-yet"};
  return buy(s, "trip", id, row.price);
}

/**
 * **料理を買う**（V-C04-7）。棚に無い（習熟度が足りない・持っている・物語のあいだ）なら断る。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id 料理
 * @return {Bought4 | {why: string}} 結果か、断る理由
 */
export function buyDish4(s: Life4, id: string): Bought4 | {why: string} {
  if (!RARITY4[id] || !QUIZ_DISHES4.some((d) => d.id === id)) {
    return {why: "bad-request"};
  }
  const story = storyId4("dish", id);
  if (itemDone4(s, story) || itemStarted4(s, story)) return {why: "owned"};
  const row = dishShelf4(s).find((x) => x.id === id);
  if (!row) return {why: "not-yet"};
  return buy(s, "dish", id, row.price);
}

/** 布を外した結果（`got.unveiled`） */
export type Unveiled4 = {landmark: string; story: string};

/**
 * **名所の布を外す**（V-F01-1）: 島で建った名所の、本人の布を外して物語を始める。コインは動かさない。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {string} id 名所の予定地の id
 * @return {Unveiled4 | {why: string}} 結果か、断る理由
 */
export function unveil4(s: Life4, world: World4, id: string):
  Unveiled4 | {why: string} {
  if (!builtOf(world).some((m) => m.plot.id === id)) return {why: "not-built"};
  const story = storyId4("landmark", id);
  if (!startItem4(s, story)) return {why: "owned"};
  return {landmark: id, story};
}

/* ======================================================= 画面に返す形 */

/** 画面に返すレシピ屋の欄（3つの棚。開いていない趣味の棚は空） */
export type ShelfView4 = {
  cook: {id: string; level: number; price: number}[];
  travel: TripShelf4[];
  gourmet: DishShelf4[];
};

/**
 * **画面に返すレシピ屋の欄**（3つの棚）。
 * @param {Life4} s 書類
 * @return {ShelfView4} 欄
 */
export function shelfView4(s: Life4): ShelfView4 {
  return {
    cook: s.hobbies?.cook ? shelf(s).map((r) =>
      ({id: r.id, level: r.tier, price: recipePrice4(r)})) : [],
    travel: s.hobbies?.travel ? tripShelf4(s) : [],
    gourmet: s.hobbies?.gourmet ? dishShelf4(s) : [],
  };
}
