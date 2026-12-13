/**
 * **島のくらし Ver.4 の地区の配置。**（段14。#1775。`docs/island-game-v4.md` 21章 V-D05-1〜V-D05-8・V-D03-4・
 * V-C06-2・物語の仕様 VS-11 表2-2）
 *
 * 島の定義（`island4.ts`）の上に、Ver.4 で歩いて使う場所を1枚の表にする。地区・飲食店街・基本採集の場所・展望台・
 * コンロの置き場・休む場所・乗り場・物語が歩かせる11の場所（場所の ID）・NPC の立ち位置（物語の先生2人・案内鳥・施設の主2人）。
 *
 * - **地区は3つ**（V-D05-1）。章（バルカン）で回った街の形に合わせ、西を「バザール」（スコピエの旧市街。川を渡った先の
 *   市場の街）、まん中を「新市街」（ティラナの広場）、東を「旧市街」（ソフィアとブカレストの石畳の旧市街）とする。
 *   数は飲食店街の数（K-15 の `streets`）と同じ。飲食店街は地区ごとに1つ（V-D05-2）で、口の飲食店街
 *   （`functions/src/game/v4/gourmet.ts` の `STREETS4`）の id と1つずつ組む
 * - **物語の場所の ID**（表2-2 の11行）は英小文字の短い名前（台本の `go:<ID>` と同じ）。`placeOf(id)` で引く。物語の担当は、
 *   目的地の印をこの点に出す
 * - 秒は道の網の上の最短（`layout.ts` の `makeGeo().roadNet()`。G-133 と同じ物差し）。置き場の要件を秒で守っているかは
 *   `functions/selftest/game_v4_district_selftest.mjs` が数える
 *
 * 画面とサーバーを知らない純粋なデータと関数だけを置く。
 */

import type { AreaDef, IslandDef, XY } from "../islands/types";
import { DECK_AT, EAT_AREAS, INN, REST_AREAS, RIDE_AREA, SHOP_SLOTS, makeIsland4 } from "./island4";
import { BALKANS } from "../islands/balkans";

/* ---------------------------------------------------------------- 地区（V-D05-1） */

export type DistrictId4 = "bazaar" | "newtown" | "oldtown";

export type District4 = {
  id: DistrictId4;
  /** 画面に出す名前 */
  name: string;
  /** ならった街 */
  city: string;
  /** 範囲の西のふちと東のふち（x。南北は島ぜんぶ） */
  x0: number;
  x1: number;
  /** 組む飲食店街（口の `STREETS4` の id） */
  street: string;
};

/** 地区の境（西の大通りと、広場の東の路地） */
const X_WEST = BALKANS.paths.find((p) => p.id === "west-avenue")!.pts[0][0];
const X_SQ_E = BALKANS.paths.find((p) => p.id === "square-se")!.pts[0][0];

export const DISTRICTS4: readonly District4[] = [
  { id: "bazaar", name: "バザール", city: "スコピエ", x0: 0, x1: X_WEST, street: "s2" },
  { id: "newtown", name: "新市街", city: "ティラナ", x0: X_WEST, x1: X_SQ_E, street: "s1" },
  { id: "oldtown", name: "旧市街", city: "ソフィアとブカレスト", x0: X_SQ_E, x1: BALKANS.world.w, street: "s3" },
];

/**
 * 点の属する地区。
 * @param p 点
 * @return 地区
 */
export function districtAt(p: XY): DistrictId4 {
  return (DISTRICTS4.find((d) => p[0] >= d.x0 && p[0] < d.x1) ?? DISTRICTS4[DISTRICTS4.length - 1]).id;
}

/* ---------------------------------------------------------------- 飲食店街（V-D05-2・V-C04-2） */

export type Eats4 = {
  /** 口の飲食店街の id（`STREETS4`） */
  street: string;
  district: DistrictId4;
  /** 店の前の面 */
  area: AreaDef;
  /** 店の置き場（3つ。はじめが「奥」の店） */
  shops: XY[];
};

export const EATS4: readonly Eats4[] = DISTRICTS4.map((d) => ({
  street: d.street,
  district: d.id,
  area: EAT_AREAS[d.id],
  shops: SHOP_SLOTS[d.id],
}));

/* ---------------------------------------------------------------- 基本採集の場所（V-D05-3・K-08） */

/**
 * **基本採集の場所。** 拾うは K-08 の `pickSpots` 個、揺する・掘るは `shakeSpots` 個。並びの番号が口の場所の番号
 * （`gather.ts` の `foodAt`）で、出る食材は番号で決まる。揺する・掘るの番号 0 と 5 はオリーブ（揺する木）、ほかは掘る所。
 * 地区に散らし（V-D05-3）、宿の近くに拾う所と揺する木を1つずつ置く（表2-2）。宿の北東の揺する木（揺する 0）は
 * 宿から 2.4 秒、宿の西（市場の西どなり）と東（宿の通り）の拾う所は 6 秒前後。掘る所のうち3つは、いまの島の畑の畝
 */
export const GATHER4: { pick: readonly XY[]; shake: readonly XY[] } = {
  pick: [
    [1452, 1725],
    [2455, 2052],
    [1390, 2575],
    [1920, 3075],
    [1270, 3075],
    [760, 3107],
    [850, 2085],
    [2246, 1063],
    [3040, 3075],
    [2475, 2740],
    [3290, 2575],
    [3590, 3075],
    [3213, 1240],
    [5990, 2117],
    [4190, 3075],
    [4940, 2117],
    [3712, 2190],
    [5190, 3075],
    [5540, 2575],
    [4540, 2575],
  ],
  shake: [
    [2175, 1810],
    [1546, 1237],
    [680, 1289],
    [2690, 1237],
    [4340, 1237],
    [2890, 1725],
    [4780, 1440],
    [4880, 1440],
    [4980, 1440],
    [5290, 1237],
  ],
};

/* ---------------------------------------------------------------- 展望台（V-D05-4・V-C06-2） */

/** 展望台（広場の北のまん中に1か所。北の山すその名所の予定地が見える）。点は島の定義が持つ（展望台の絵を置くため） */
export const DECK4: XY = DECK_AT;

/* ---------------------------------------------------------------- コンロ（K-70・V-C03-8） */

/** 宿の戸口の前の路地の南のふち */
const Y_FRONT = INN.y + 25 + 70;
/**
 * **島のコンロの置き場**（宿の台所。かまどの広場の中に2列）。番号順に開く（K-70 の `byTier`）。はじめの3台は宿の戸口に
 * 近い前の列（まん中・西・東）、共同クエストで増える3台は奥の列に、はじめから置き場を空けておく
 */
export const STOVES4: readonly XY[] = [
  [INN.x, Y_FRONT + 50],
  [INN.x - 100, Y_FRONT + 50],
  [INN.x + 100, Y_FRONT + 50],
  [INN.x, Y_FRONT + 115],
  [INN.x - 100, Y_FRONT + 115],
  [INN.x + 100, Y_FRONT + 115],
];

/* ---------------------------------------------------------------- 休む場所（V-D03-4・V-D05-5・K-75） */

export type Rest4 = { id: string; district: DistrictId4; area: AreaDef; at: XY };

/** 休む場所（地区ごとに1つ。その地区の飲食店街と、新市街は展望台からも、歩いてすぐ） */
export const RESTS4: readonly Rest4[] = DISTRICTS4.map((d) => {
  const a = REST_AREAS[d.id];
  return { id: `rest-${d.id}`, district: d.id, area: a, at: [a.x, a.y] as XY };
});

/** 休む場所に「近づいた」とみなす、面のふちからの距離（主人公の横幅1人ぶん。単位） */
export const REST_REACH = 40;

/**
 * いる所が、どの休む場所の中か（面の楕円を `REST_REACH` だけ広げた内）。
 * @param p いる所
 * @return 休む場所（外なら null）
 */
export function restNear(p: XY): Rest4 | null {
  for (const r of RESTS4) {
    const { x, y, rx, ry } = r.area;
    if (((p[0] - x) / (rx + REST_REACH)) ** 2 + ((p[1] - y) / (ry + REST_REACH)) ** 2 <= 1) return r;
  }
  return null;
}

/**
 * **近づいて休む・離れると立つ**（V-D03-4）。画面が、いる所が変わるたびに呼び、返した操作を口へ送る。
 * スタミナが上限のときは休み始めない（口も `full` で断る）。
 * @param near 休む場所の中にいるか
 * @param resting いま休んでいるか（口の `stamina.restAt`）
 * @param full スタミナが上限か
 * @return 送る操作（送らないなら null）
 */
export function restIntent(near: boolean, resting: boolean, full: boolean): "rest.start" | "rest.stop" | null {
  if (near && !resting && !full) return "rest.start";
  if (!near && resting) return "rest.stop";
  return null;
}

/* ---------------------------------------------------------------- 物語が歩かせる場所（物語の仕様 VS-11 表2-2） */

/**
 * 場所の ID（英小文字。物語の担当が目的地の印に使う）。物語の台本の歩く手順（`story/script.ts` の `go:<ID>`）と
 * 同じ名前にしてある。料理通りの奥の店（`go:diner-back`）は `placeOf("diner").back`
 */
export type PlaceId4 =
  | "busstop"
  | "hostel"
  | "kitchen"
  | "store"
  | "market"
  | "diner"
  | "tower"
  | "recipe"
  | "edit"
  | "petshop"
  | "gather";

export const PLACE_IDS4: readonly PlaceId4[] = ["busstop", "hostel", "kitchen", "store", "market", "diner", "tower", "recipe", "edit", "petshop", "gather"];

export type Place4 = {
  id: PlaceId4;
  /** 画面に出す名前 */
  name: string;
  district: DistrictId4;
  /** 目的地の点（印を出す所。立つ所か面のまん中） */
  at: XY;
  /** 料理通りの「奥の店」（第7話の子猫）。料理通りだけ */
  back?: XY;
  /** 島の定義の建物・遊び場の鍵（建物の無い場所は無い） */
  building?: string;
  /** NPC の立ち位置（空けてある所） */
  npc?: Record<string, XY>;
};

const I = BALKANS;
/** 料理通り（物語の第5〜7話）はバザールの飲食店街。奥の店はペットの家に近い西の端 */
const EATS_STORY = EATS4.find((e) => e.district === "bazaar")!;
/** 宿の近くの採集の場所（宿の北東の揺する木。揺する・掘るの 0） */
const GATHER_NEAR: XY = GATHER4.shake[0];

/**
 * 揺する・掘るの点のうち、揺する木の番号（オリーブ）。口の採集の表（`functions/src/game/v4/gather.ts` の
 * `GATHER_FOODS.shake`。5種の先頭がオリーブで、番号を5で割った余りで食材が決まる `foodAt`）と同じ。
 * 地区の配置の自己テストが、口の表と食い違わないかを見る
 */
export const SHAKE_TREES4: readonly number[] = [0, 5];

/** Ver.4 の島の定義（採集の場所に掛かる木も抜き、揺する木と掘る所の物を置いたもの） */
export const ISLAND4: IslandDef = makeIsland4([...GATHER4.pick, ...GATHER4.shake], {
  trees: GATHER4.shake.filter((_, i) => SHAKE_TREES4.includes(i)),
  digs: GATHER4.shake.filter((_, i) => !SHAKE_TREES4.includes(i)),
});

/**
 * **施設の主の立ち位置**（表2-1。フレッドはレシピ屋・ネクストレベルニキは宿）。主は施設の前の、遊ぶ人が立つ所（`at`）を
 * ふさがない所に立てる（主の当たりは半径 10。#1810 2026-12-13）。フレッドはいまの島と同じ、レシピ屋の戸口の左の脇。
 * ネクストレベルニキは宿の戸口の右の前庭（宿の足元の当たりの外で、宿の通りの路地の手前）
 */
const FRED_AT: XY = [I.recipe.stand[0] - 54, I.recipe.stand[1] - 8];
const NEXTLEVEL_AT: XY = [INN.stand[0] + 60, INN.stand[1]];

const placeList: Omit<Place4, "district">[] = [
  {
    id: "busstop",
    name: "乗り場",
    at: [RIDE_AREA.x, RIDE_AREA.y],
    npc: { takashi: [RIDE_AREA.x - 22, RIDE_AREA.y + 6], guide: [RIDE_AREA.x + 24, RIDE_AREA.y + 30] },
  },
  { id: "hostel", name: "宿", at: INN.stand, building: "inn", npc: { nextlevel: NEXTLEVEL_AT } },
  { id: "kitchen", name: "宿の台所", at: [INN.x, Y_FRONT + 22], building: "kitchen", npc: { chef: [INN.x + 150, Y_FRONT + 50] } },
  { id: "store", name: "売店", at: I.store!.stand, building: "store" },
  { id: "market", name: "市場", at: ISLAND4.market.stand, building: "market" },
  { id: "diner", name: "料理通り", at: [EATS_STORY.area.x, EATS_STORY.area.y], back: EATS_STORY.shops[0] },
  { id: "tower", name: "展望台", at: DECK4 },
  { id: "recipe", name: "レシピ屋", at: I.recipe.stand, building: "recipe", npc: { fred: FRED_AT } },
  { id: "edit", name: "ショート編集所", at: I.seedShed!.stand, building: "seedShed" },
  { id: "petshop", name: "ペットの家", at: I.petShop!.stand, building: "petshop" },
  { id: "gather", name: "採集の場所", at: GATHER_NEAR },
];

/** 物語が歩かせる場所の表（場所の ID → 場所） */
export const PLACES4: Readonly<Record<PlaceId4, Place4>> = Object.fromEntries(
  placeList.map((p) => [p.id, { ...p, district: districtAt(p.at) }]),
) as Record<PlaceId4, Place4>;

/**
 * **場所の ID から場所を引く**（物語の担当が目的地の印に使う）。
 * @param id 場所の ID
 * @return 場所（無い ID は null）
 */
export function placeOf(id: string): Place4 | null {
  return Object.hasOwn(PLACES4, id) ? (PLACES4 as Record<string, Place4>)[id] : null;
}
