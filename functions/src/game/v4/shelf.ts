/**
 * 島のくらし Ver.4 の**レシピ屋の3つの棚**（クッキング・旅歩き・美食家。`docs/island-game-v4.md`
 * V-C02-2・V-C03-7・
 * V-C04-7、物語の仕様 VS-19 表4-0。決定の記録 0092）。
 *
 * - クッキング: レシピ（章が渡すレシピを除く）。並ぶ幅はクッキングの習熟度（いまの
 *   G-113 の形。`cook.ts` の `shelf`）と、材料の採れる街に届く旅歩きのレベル。値段は K-33 の `byTier`。買うと
 *   `recipe:<料理>` の物語
 * - 旅歩き: 行き先の街（章が渡す頭の都市を除く）。並ぶ幅は旅歩きの習熟度（K-25 の
 *   `cities`）。値段は K-33 の `trip`（都市の並びの順）。買うと `trip:<都市>` の物語
 * - 美食家: あやとが配信で食べた料理（店ではない）。並ぶ幅は美食家の習熟度（K-37 の
 *   `unlockLv`）。値段は K-33 の `dish`（希少度ごと）。買うと `dish:<料理>` の物語
 *
 * - 物語を終えると中身が増える（レシピが作れる・行き先に行ける・料理の店に入れる）。報酬は中身だけで、島民経験値と
 *   コインを付けない（VS-19）。買ったものと、物語のあいだのものは棚に並べない
 * - 名所は買わない。共同クエストで建った名所は布をかぶって立ち、布を外すと物語が始まる（V-F01-1。`unveil4`）
 * - 買うとコインが島から出ていく（V-B05-1 の出口）。数は K（`k.gen.ts`）からだけ読む
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {PETS} from "../rules.gen";
import {CHAPTER_ITEMS4, CITIES4, type City4} from "./content4";
import {
  RECIPES4,
  recipePrice4,
  recipeTravel4,
  shelf,
  type Recipe4,
} from "./cook";
import {
  RARITY4,
  STREETS4,
  gourmetLevel,
  met4,
  servable,
  streetOf,
  type Rarity4,
} from "./gourmet";
import {
  chapterGiven4,
  itemDone4,
  itemStarted4,
  type ItemKind4,
  startedItems4,
  shelfReady4,
  startItem4,
  storyId4,
} from "./items";
import {K} from "./k.gen";
import {type World4} from "./level";
import {hobbyLevel4} from "./mastery";
import {builtOf, landmarks4} from "./photo";
import {QUIZ_DISHES4, type QuizDish4} from "./quiz.gen";
import {type Life4} from "./shape";
import {cityLevel, cityOwned4} from "./travel";
import {type WhyOf4} from "./why4";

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

/** 美食家の料理の表の1行（レシピ屋に並ぶ料理と、章が渡す料理） */
export type DishRow4 = {d: QuizDish4; rarity: Rarity4; level: number;
  price: number; street: string; chapter: boolean};

/**
 * **美食家の料理の表**（飲食店街に出る料理の全部。レシピ屋に並ぶ習熟度は K-37 の `unlockLv`。V-C04-4・V-C04-7）。
 * レシピ屋の美食家の棚（`dishShelf4`）と、美食家の画面の「レベルごとに増えるもの」（`hobbyview.ts` の
 * `gourmetAt`）は、どちらもこの1本から作る（2026-12-21 の指摘: 画面の Lv1 に「？？？」が4つ並ぶのに、棚には1品も無かった）。
 * 飲食店街に入らない料理・問いの在庫が下限に届かない料理（V-C05-8）は入れない。章が渡す料理（`CHAPTER_ITEMS4`）は
 * `chapter` の印を付けて入れる（棚には並べない。V-C03-7）。
 * @return {DishRow4[]} 並び（出会える習熟度の低い順、同じなら表の順）
 */
export function dishTable4(): DishRow4[] {
  if (!DISH_TABLE4) DISH_TABLE4 = buildDishTable4();
  return DISH_TABLE4;
}

/** 料理の表の控え（表と在庫は動かないので1回だけ組む。梯子はレベルごとに読む） */
let DISH_TABLE4: DishRow4[] | null = null;

/**
 * 料理の表を組む（`dishTable4` が1回だけ呼ぶ）。
 * @return {DishRow4[]} 並び
 */
function buildDishTable4(): DishRow4[] {
  const need = K["K-37"].unlockLv as Readonly<Record<Rarity4, number>>;
  const out: (DishRow4 & {i: number})[] = [];
  QUIZ_DISHES4.forEach((d, i) => {
    const r = RARITY4[d.id];
    const st = streetOf(d);
    if (!r || !st || !servable(d.id)) return;
    out.push({d, i, rarity: r, level: need[r], price: dishPrice4(r),
      street: st.id, chapter: chapterGiven4({kind: "dish", id: d.id})});
  });
  return out.sort((a, b) => a.level - b.level || a.i - b.i)
    .map((x) => ({d: x.d, rarity: x.rarity, level: x.level, price: x.price,
      street: x.street, chapter: x.chapter}));
}

/**
 * 料理1つの、本人から見た在りか（`Where4`。美食家の画面の「増えるもの」に、どこで手に入るかを添える）。
 * @param {Life4} s 書類
 * @param {DishRow4} row 表の1行
 * @param {number} lv 美食家の習熟度
 * @return {Where4} 在りか
 */
export function dishWhere4(s: Life4, row: DishRow4, lv: number): Where4 {
  const story = storyId4("dish", row.d.id);
  if (itemDone4(s, story)) return "done";
  if (itemStarted4(s, story)) return "story";
  if (row.chapter) return "chapter";
  return row.level <= lv && shelfReady4(s, story) ? "shelf" : "later";
}

/**
 * レシピ屋で買う中身1つの、本人から見た在りか。趣味の画面の「増えるもの」が、レベルが上がっただけで手に入ったように
 * 言わないために添える（買うまで使えないものに「済み」と出て、もらえていない不具合に見えた。2026-12-22 の点検）。
 * - `done`: 持っている（物語を終えた・章が渡した）
 * - `story`: 買って、物語のとちゅう
 * - `chapter`: 章の物語で受け取る（レシピ屋には並ばない）
 * - `shelf`: いまレシピ屋に並んでいる
 * - `wait`: その趣味のレベルは届いたが、まだ並ばない（材料の採れる街に旅歩きのレベルが届いていない・
 *   前の物語を待つ）
 * - `later`: その趣味のレベルが上がるとレシピ屋に並ぶ
 */
export type Where4 = "done" | "story" | "chapter" | "shelf" | "wait" | "later";

/** レシピ1つの在りか（`travel` は、旅歩きのレベルが足りないときの、要るレベル） */
export type RecipeWhere4 = {where: Where4; travel?: number};

/**
 * レシピ1つの在りか。旅歩きのレベルが足りないときは、要るレベルを `travel` に添える。
 * @param {Life4} s 書類
 * @param {Recipe4} r レシピ
 * @param {number} lv クッキングの習熟度（始めていなければ 0）
 * @return {RecipeWhere4} 在りか
 */
export function recipeWhere4(
  s: Life4,
  r: Recipe4,
  lv: number,
): RecipeWhere4 {
  const story = storyId4("recipe", r.id);
  if ((s.recipes ?? []).includes(r.id) || itemDone4(s, story)) {
    return {where: "done"};
  }
  if (itemStarted4(s, story)) return {where: "story"};
  if (r.story) return {where: "chapter"};
  const need = recipeTravel4(r);
  const far = need > hobbyLevel4(s, "travel");
  const where: Where4 = r.tier > lv ? "later" :
    far || !shelfReady4(s, story) ? "wait" : "shelf";
  return far ? {where, travel: need} : {where};
}

/**
 * 行き先1つの在りか（章が渡す頭の都市は、はじめから `done`。`cityOwned4`）。
 * @param {Life4} s 書類
 * @param {number} i 都市の並びの番号
 * @param {number} lv 旅歩きの習熟度（始めていなければ 0）
 * @return {Where4} 在りか
 */
export function tripWhere4(s: Life4, i: number, lv: number): Where4 {
  const id = CITIES4[i].id;
  if (cityOwned4(s, id)) return "done";
  const story = storyId4("trip", id);
  if (itemStarted4(s, story)) return "story";
  return cityLevel(i) > lv ? "later" : shelfReady4(s, story) ? "shelf" : "wait";
}

/**
 * 食材の採れる街と、本人がそこへ行けるか。`where` は、行ける街なら無し。行けない街なら、その行き先の在りか
 * （`tripWhere4`。`shelf` はレシピ屋で買える・`story` は買ってお話のとちゅう・`later` は旅歩きのレベルがまだ）
 */
export type FoodCity4 = {city: string; name: string; level: number;
  where?: Where4};

/**
 * **その食材を採りに行く街**（採れる街のうち、もう行ける街。無ければ、いちばん早く行けるようになる街）。レベルだけを見て
 * 「◯◯への旅で持ち帰る」と案内すると、行き先をまだ買っていない人が乗り場の鍵で止まる（2026-12-22 の点検）。
 * @param {Life4} s 書類
 * @param {string} food 食材
 * @return {FoodCity4 | null} 街（どの街でも採れない食材は null）
 */
export function foodCity4(s: Life4, food: string): FoodCity4 | null {
  const lv = hobbyLevel4(s, "travel");
  const at = CITIES4.map((c: City4, i) => ({c, i, level: cityLevel(i)}))
    .filter(({c}) => c.regional.includes(food))
    .sort((a, b) => a.level - b.level || a.i - b.i);
  if (!at.length) return null;
  const can = at.find(({c, level}) => level <= lv && cityOwned4(s, c.id));
  const {c, i, level} = can ?? at[0];
  return {city: c.id, name: c.name, level,
    ...(can ? {} : {where: tripWhere4(s, i, lv)})};
}

/**
 * 美食家の棚の1つ（`photo` は料理の写真。画面の絵はこれを使う。`street` はその料理の出る飲食店街の名前。
 * 買う前と買った直後に「どこの店で食べられるか」を出す）
 */
export type DishShelf4 = {id: string; name: string; city: string;
  rarity: Rarity4; level: number; price: number; photo: string;
  street: string;
  /** 通りの店で見かけた料理（印を付けて、前のほうに並べる。V-C04-13） */
  met: boolean};

/** 買って、まだ受け取っていない料理1つ */
export type DishBought4 = {id: string; name: string; photo: string;
  street: string};

/**
 * 飲食店街の名前（表に無ければ空の字）。
 * @param {string} id 飲食店街
 * @return {string} 名前
 */
const streetName4 = (id: string): string =>
  STREETS4.find((x) => x.id === id)?.name ?? "";

/**
 * **美食家の棚**（あやとが配信で食べた料理。並ぶ幅は美食家の習熟度 K-37 の `unlockLv`。V-C04-4・V-C04-7）。
 * 料理の表（`dishTable4`）のうち、在りかが `shelf` のものだけ。通りの店で見かけた料理を前に並べる（V-C04-13。
 * 並ぶ条件と値段は変えない）。
 * @param {Life4} s 書類
 * @return {DishShelf4[]} 並び（見かけた料理が先。そのあとは、並ぶ習熟度の低い順、同じなら表の順）
 */
export function dishShelf4(s: Life4): DishShelf4[] {
  const lv = gourmetLevel(s);
  return dishTable4().filter((row) => dishWhere4(s, row, lv) === "shelf")
    .map(({d, rarity, level, price, street}) => ({id: d.id, name: d.name,
      city: d.city, rarity, level, price, photo: d.photo,
      street: streetName4(street), met: met4(s, d.id)}))
    .sort((a, b) => Number(b.met) - Number(a.met));
}

/**
 * **買って、まだ受け取っていない料理**（レシピ屋の「準備中」の行の名前と絵。VU-61 の注）。
 * @param {Life4} s 書類
 * @return {DishBought4[]} 買った順
 */
export function dishBought4(s: Life4): DishBought4[] {
  const out: DishBought4[] = [];
  for (const story of startedItems4(s)) {
    if (!story.startsWith("dish:") || itemDone4(s, story)) continue;
    const d = QUIZ_DISHES4.find((x) => `dish:${x.id}` === story);
    if (d) {
      out.push({id: d.id, name: d.name, photo: d.photo,
        street: streetName4(streetOf(d)?.id ?? "")});
    }
  }
  return out;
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
  Bought4 | {why: "coins" | "owned"} {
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
export function buyTrip4(s: Life4, id: string):
  Bought4 | {why: WhyOf4<"shelf.trip">} {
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
export function buyDish4(s: Life4, id: string):
  Bought4 | {why: WhyOf4<"shelf.dish">} {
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
 * 名所写真家を始めているかは見ない（決定の記録 0146）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {string} id 名所の予定地の id
 * @return {Unveiled4 | {why: string}} 結果か、断る理由
 */
export function unveil4(s: Life4, world: World4, id: string):
  Unveiled4 | {why: WhyOf4<"landmark.unveil">} {
  if (!builtOf(world).some((m) => m.plot.id === id)) return {why: "not-built"};
  const story = storyId4("landmark", id);
  if (!startItem4(s, story)) return {why: "already"};
  return {landmark: id, story};
}

/* ======================================================= 画面に返す形 */

/** 画面に返すレシピ屋の欄（3つの棚。開いていない趣味の棚は空） */
export type ShelfView4 = {
  cook: {id: string; level: number; price: number}[];
  travel: TripShelf4[];
  gourmet: DishShelf4[];
  /** 買って、まだ受け取っていない料理（名前と絵。準備中の行） */
  gourmetBought: DishBought4[];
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
    gourmetBought: s.hobbies?.gourmet ? dishBought4(s) : [],
  };
}
