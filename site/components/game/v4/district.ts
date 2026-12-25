/**
 * **島のくらし Ver.4 の地区の配置。**（`docs/island-game-v4-screens.md` 12章 VU-48・VU-57・VU-58、`docs/island-game-v4.md`
 * 21章 V-D05-1〜V-D05-8・V-D03-4・V-C06-2・物語の仕様 VS-11 表2-2）
 *
 * 島の定義（`island4.ts`）の上に、Ver.4 で歩いて使う場所を1枚の表にする。地区・飲食店街・基本採集の場所・展望の塔・
 * コンロの置き場・休む場所・乗り場・物語が歩かせる11の場所（場所の ID）・NPC の立ち位置。
 *
 * - **地区は3つ**（VU-48）。旧市街（北の斜面と川沿い。スコピエ・プロヴディフ）・新市街（南の平地と海沿い。ソフィアと
 *   ブカレストの大通り）・境目の広場（環状の大通りと広場。ティラナ）。**境目は x の線でなく、環状の大通りと広場からの近さで
 *   決める**（`districtAt`）。数は飲食店街の数（K-15 の `streets`）と同じで、口の飲食店街（`gourmet.ts` の `STREETS4`）の
 *   id と1つずつ組む: 旧市街 s2・境目の広場 s1・新市街 s3
 * - **物語の場所の ID**（表2-2 の11行）は台本の `go:<ID>` と同じ名前。`placeOf(id)` で引く
 * - 秒は道の網の上の最短（`layout.ts` の `makeGeo().roadNet()`。G-133 と同じ物差し）。置き場の要件を秒で守っているかは
 *   `functions/selftest/game_v4_district_selftest.mjs` が数える
 *
 * 画面とサーバーを知らない純粋なデータと関数だけを置く。
 */

import type { AreaDef, IslandDef, XY } from "../islands/types";
import { makeGeo } from "../layout";
import {
  COURTYARD,
  EAT_CARTS,
  EAT_DOORS,
  EAT_FRONTS,
  EAT_SHOPS_SMALL,
  EAT_STAND,
  FACILITY_HOMES,
  GATHER_ROWS4,
  INN,
  LANDING_AT,
  MARKET_STREET_Y,
  NEW_CROSS,
  OLD_GATE,
  PLAZA,
  REST_NEW,
  REST_RING,
  REST_OLD,
  RING_PATH,
  STOVES_AT,
  TERMINAL_AT,
  TOWER_AT,
  TOWN_AREAS,
  makeIsland4,
} from "./island4";

/* ---------------------------------------------------------------- 島の定義 */

/** 木の無い定義で地形を組み、その当たり（川・崖・陸）で森を置いた定義 */
const BARE = makeIsland4(null);
const BARE_GEO = makeGeo(BARE);

/* ---------------------------------------------------------------- 地区（VU-48） */

export type DistrictId4 = "oldtown" | "newtown" | "ring";

export type District4 = {
  id: DistrictId4;
  /** 画面に出す名前 */
  name: string;
  /** ならった街 */
  city: string;
  /**
   * 地区のおおよその東西のはし（x）。確かめ台の表示の枠だけに使い、**地区の判定には使わない**（判定は `districtAt`。
   * 地区の境は環状の大通りと川と斜面で、x の線ではない）
   */
  x0: number;
  x1: number;
  /** 地区のおおよその外形の矩形 [左, 上, 右, 下]（確かめ台の表示の枠） */
  box: [number, number, number, number];
  /** 組む飲食店街（口の `STREETS4` の id） */
  street: string;
  /** 地区の入口（広場の真ん中から歩く秒を G-133 の 6〜15 秒で見る点。境目の広場は広場そのもの） */
  entrance: XY;
};

export const DISTRICTS4: readonly District4[] = [
  { id: "oldtown", name: "旧市街", city: "スコピエとプロヴディフ", x0: 300, x1: 5300, box: [300, 860, 5300, 2300], street: "s2", entrance: [OLD_GATE[0], 1420] },
  { id: "ring", name: "境目の広場", city: "ティラナ", x0: 1700, x1: 5150, box: [1700, 1560, 5150, 2300], street: "s1", entrance: [PLAZA.x, PLAZA.y] },
  { id: "newtown", name: "新市街", city: "ソフィアとブカレスト", x0: 1400, x1: 6100, box: [1400, 1700, 6100, 3300], street: "s3", entrance: [NEW_CROSS[0], 2010] },
];

/** 環状の大通りの中心線からこの距離までと、広場（少し広げた楕円）の中が境目の広場 */
const RING_BAND = 190;
const segDist = (x: number, y: number, [ax, ay]: XY, [bx, by]: XY) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const inPoly = (x: number, y: number, poly: readonly XY[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * 点の属する地区。境目の広場（環状の大通りの帯と広場）→ 旧市街（川の東の斜面・川の西・北東の丘の原）→ 新市街（ほか）の順に見る。
 * @param p 点
 * @return 地区
 */
export function districtAt(p: XY): DistrictId4 {
  const [x, y] = p;
  if (((x - PLAZA.x) / (PLAZA.rx + 60)) ** 2 + ((y - PLAZA.y) / (PLAZA.ry + 60)) ** 2 <= 1) return "ring";
  for (let i = 1; i < RING_PATH.length; i++) if (segDist(x, y, RING_PATH[i - 1], RING_PATH[i]) <= RING_BAND) return "ring";
  if (inPoly(x, y, TOWN_AREAS[0])) return "oldtown";
  /* 町の外: 川の西（畑と岩の丘の城）と北の丘の原は旧市街の側、東と南の外れは新市街の側 */
  if (x < 1640 || y < 1100) return "oldtown";
  return "newtown";
}

/* ---------------------------------------------------------------- 飲食店街（V-D05-2・VU-57） */

export type Eats4 = {
  /** 口の飲食店街の id（`STREETS4`） */
  street: string;
  district: DistrictId4;
  /** 店の前の面（押すと店に入る所の目印。道の上） */
  area: AreaDef;
  /** 店の置き場（建物の1階の店の前の立つ所。はじめが「奥」の店） */
  shops: XY[];
  /** 通りの名前（口の `STREETS4` の `name` と同じ字。飲食店の画面の見出し・行き方・決めるボタンが同じ字を使う） */
  name: string;
  /** 店の扉の前（遊び場の鍵と点。決めるボタンが出る所。はじめが通りの代表で、行き方の行き先） */
  doors: { id: string; at: XY }[];
};

/** 通りの名前（口の `functions/src/game/v4/gourmet.ts` の `STREETS4` と同じ字。`game_v4_district_selftest.mjs` の D-2 が突き合わせる） */
export const STREET_NAME4: Readonly<Record<string, string>> = { s1: "ティラナの通り", s2: "スコピエの通り", s3: "ソフィアとブカレストの通り" };

const eatArea = (id: string, shops: readonly XY[]): AreaDef => {
  const x = shops.reduce((a, p) => a + p[0], 0) / shops.length;
  const y = shops.reduce((a, p) => a + p[1], 0) / shops.length;
  return { id, x: Math.round(x), y: Math.round(y + 6), rx: 120, ry: 40, surface: "cobble-rough" };
};

/** 小さな店の並ぶ所 → 飲食店街（`island4.ts` の `EAT_SHOPS_SMALL`） */
const SMALL_STREET: Readonly<Record<string, string>> = { "eats-ring": "s1", "eats-old": "s2", "eats-park": "s3" };

export const EATS4: readonly Eats4[] = DISTRICTS4.map((d) => {
  const shops = EAT_FRONTS[d.id].map((p) => [p[0], p[1]] as XY);
  return {
    street: d.street,
    district: d.id,
    area: eatArea(`eats-${d.id}`, shops),
    shops,
    name: STREET_NAME4[d.street],
    doors: [
      ...EAT_DOORS[d.id].map((at, i) => ({ id: i ? `eat:${d.id}:${i + 1}` : `eat:${d.id}`, at: [at[0], at[1]] as XY })),
      ...EAT_SHOPS_SMALL.filter((r) => SMALL_STREET[r.street] === d.street).map((r) => ({ id: `eat:${r.id}`, at: [r.x + r.door, r.y + EAT_STAND] as XY })),
    ],
  };
});

/**
 * **飲食店12軒**（V-D05-10 の表21-1）。どの料理も自分の店を1つ持つ。口の表（`functions/src/game/v4/gourmet.ts` の `SHOP_OF4`）と
 * 同じ id で、自己テスト（`site/selftest/gamev4_eats_selftest.mjs`）が突き合わせる
 */
export type Shop4 = {
  id: string;
  /** 口が返す `at` の字 */
  at: string;
  /** 遊び場の点（`EATS4` の `doors` の id） */
  spot: string;
  street: string;
  dishes: readonly string[];
  /** 建物の足元（`FACILITY_HOMES`）と、扉の前の立つ所 */
  home: string;
  foot: XY;
  stand: XY;
};
const shop4 = (id: string, home: string, spot: string, dishes: readonly string[]): Shop4 => {
  const h = FACILITY_HOMES.find((x) => x.id === home)!;
  const e = EATS4.find((x) => x.doors.some((d) => d.id === spot))!;
  return { id, at: `shop:${id}`, spot, street: e.street, dishes, home, foot: [h.x, h.y], stand: e.doors.find((d) => d.id === spot)!.at };
};
export const SHOPS4: readonly Shop4[] = [
  shop4("sufllaqe", "tirana-block", "eat:ring", ["sufllaqe"]),
  shop4("byrek", "eat-byrek", "eat:byrek", ["byrek"]),
  shop4("gjelltore", "eat-gjelltore", "eat:gjelltore", ["qofte"]),
  shop4("kosmos", "shop-skopje-1", "eat:oldtown", ["kebapi", "tavche"]),
  shop4("panpan", "shop-skopje-2", "eat:oldtown:2", ["bakery"]),
  shop4("doner", "eat-doner", "eat:doner", ["doner"]),
  shop4("chorba", "eat-chorba", "eat:chorba", ["leca-chorba"]),
  shop4("cafe", "cafe-block", "eat:newtown", ["sarmale"]),
  shop4("banitsa", "eat-banitsa", "eat:banitsa", ["banitsa"]),
  shop4("mekitsa", "eat-mekitsa", "eat:mekitsa", ["mekitsa"]),
  shop4("papanasi", "eat-papanasi", "eat:papanasi", ["papanasi"]),
  shop4("musaka", "eat-musaka", "eat:musaka", ["musaka"]),
];
/** 屋台の置き場（出ているあいだだけ、点も絵も在る） */
export type Cart4 = { id: string; at: string; spot: string; street: string; back: boolean; foot: XY; stand: XY };
export const CARTS4: readonly Cart4[] = EAT_CARTS.map((c) => ({
  id: c.id,
  at: `cart:${c.id}`,
  spot: `eat:cart:${c.id}`,
  street: c.street,
  back: !!c.back,
  foot: [c.at[0], c.at[1]],
  stand: [c.at[0], c.at[1] + EAT_STAND],
}));

/**
 * 遊び場の鍵から飲食店街を引く（店が2軒の通りは、どちらの扉でも同じ通り）
 * @param id 遊び場の鍵（`eat:<地区>`・`eat:<地区>:2`）
 * @return 飲食店街（店でなければ null）
 */
export const eatOf4 = (id: string): Eats4 | null => EATS4.find((e) => e.doors.some((d) => d.id === id)) ?? null;

/* ---------------------------------------------------------------- 基本採集の場所（V-D05-3・K-08・VU-58） */

/**
 * **基本採集の場所。** 拾うは K-08 の `pickSpots` 個、揺する・掘るは `shakeSpots` 個。並びの番号が口の場所の番号で、
 * 出る食材は**場所ごとの表**（`GATHER_FOODS4`。口の `functions/src/game/v4/gather.ts` の `SPOT_FOODS` と同じ）で決まる。
 * 置き場は土地の使い方のまとまり（中庭の菜園・干し棚・市場の裏庭・巣箱・粉ひき小屋・オリーブの林・畑）ごと（VU-58）
 */
export const GATHER4: { pick: readonly XY[]; shake: readonly XY[] } = {
  pick: GATHER_ROWS4.filter((r) => r.kind === "pick").map((r) => r.at),
  shake: GATHER_ROWS4.filter((r) => r.kind === "shake").map((r) => r.at),
};
/** 場所ごとの食材（口の `SPOT_FOODS` と同じ並び。地区の配置の自己テストが突き合わせる） */
export const GATHER_FOODS4: { pick: readonly string[]; shake: readonly string[] } = {
  pick: GATHER_ROWS4.filter((r) => r.kind === "pick").map((r) => r.food),
  shake: GATHER_ROWS4.filter((r) => r.kind === "shake").map((r) => r.food),
};
/** 揺する・掘るの場所のうち、揺する木（オリーブの林）の番号 */
export const SHAKE_TREES4: readonly number[] = GATHER_ROWS4.filter((r) => r.kind === "shake" && r.group === "olive").map((r) => r.spot);

/* ---------------------------------------------------------------- 名所写真家の塔（V-D05-4・V-C06-2・VU-57） */

/** 名所写真家の塔の前の立つ所（旧市街のいちばん高い路地のまん中。島じゅうの名所が見える） */
export const DECK4: XY = TOWER_AT;

/* ---------------------------------------------------------------- コンロ（K-70・V-C03-8・VU-57） */

/**
 * **島のコンロの置き場**（隊商宿の中庭）。番号順に開く（K-70 の `byTier`）。宿の戸口の前の通り道（まん中）を空け、
 * 中庭の口（宿の立つ所）から近い順（はじめの1台は口の西わきの前の列、共同クエストで増える台は口の東わき・奥の列の西・
 * 奥の列の東・中庭の両はしの順。奥の列は前の列の絵の上のふちより奥に置き、前のコンロの絵が奥に立つ人を隠さない）。
 * 並びは島の定義（`island4.ts` の `STOVE_SLOTS`）が持ち、島の絵（中庭の飾りのコンロ）と同じ点を使う
 */
export const STOVES4: readonly XY[] = STOVES_AT;

/* ---------------------------------------------------------------- 休む場所（V-D03-4・V-D05-5・K-75・VU-57） */

export type Rest4 = { id: string; district: DistrictId4; area: AreaDef; at: XY };

/**
 * 休む場所。旧市街は浴場の前の中庭、新市街は公園のあずまや（VU-57。建物1つずつ）。境目の広場は建物を置かず、
 * 広場の北東の角のベンチ（ティラナの店の向かい）。どれも入店と撮影の場所から歩いてすぐ（V-D05-5）
 */
export const RESTS4: readonly Rest4[] = [
  { id: "rest-oldtown", district: "oldtown", area: REST_OLD, at: [REST_OLD.x, REST_OLD.y] },
  { id: "rest-newtown", district: "newtown", area: REST_NEW, at: [REST_NEW.x, REST_NEW.y] },
  { id: "rest-ring", district: "ring", area: REST_RING, at: [REST_RING.x, REST_RING.y] },
];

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

/* ---------------------------------------------------------------- 物語が歩かせる場所（物語の仕様 VS-11 表2-2・VU-57） */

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

/** Ver.4 の島の定義（森の木は地形の当たりで置いた） */
export const ISLAND4: IslandDef = makeIsland4(BARE_GEO);

const I = ISLAND4;
/**
 * 料理通り（物語の第5〜7話）は**境目の広場の飲食店街**（ティラナの通り s1。ティラナの塗った集合住宅の1階）。奥の店は西の店
 * （ペットの家に近い側）。
 * - 第5話（美食家）の章が最初の1皿に渡すスフラキ（決定の記録 0094）はティラナの料理で、ティラナの通りにだけ出る。配信でも
 *   ティラナの料理通りの店で食べた。前は旧市街の市場の通り（スコピエの通り s2）にしていて、ニキに連れて行かれた店の席が
 *   全部「準備中」になり、第5話の「店に入る」から先へ進めなかった（長い回の通しのプレイ 2026-12-16。決定の記録 0094「影響」）
 * - 第7話の子猫の出どころ（スコピエのスープの店の前）は配信の場面の話で、島の上の置き場は表2-2 どおり「料理通りの奥」
 */
const EATS_STORY = EATS4.find((e) => e.district === "ring")!;
/**
 * 宿の近くの採集の場所（中庭の菜園のうち宿にいちばん近い拾う所。物語の第1話「宿の近くで採集」）。
 * 乗り場のそばの拾う所（VU-43 の最初の1回）は粉ひき小屋（拾う 14）
 */
/** 物語の「採集の場所」は乗り場のそばの拾う所（初めて降りて 30 秒のうちに手で1回拾う。VU-43。粉ひき小屋） */
const GATHER_NEAR: XY = GATHER4.pick.reduce((a, p) => (Math.hypot(p[0] - LANDING_AT[0], p[1] - LANDING_AT[1]) < Math.hypot(a[0] - LANDING_AT[0], a[1] - LANDING_AT[1]) ? p : a));

/**
 * **施設の主の立ち位置**（表2-1。フレッドはレシピ屋・ネクストレベルニキは宿）。主は施設の前の、遊ぶ人が立つ所（`at`）を
 * ふさがない所に立てる（主の当たりは半径 10。#1810 2026-12-13）。フレッドはレシピ屋の戸口の左の脇、
 * ネクストレベルニキは中庭の口（宿に着いた所）の右手の歩道、シェフおじは中庭のまん中（前の列の2台のあいだの奥。コンロの絵に隠れず、奥の2台の立つ点のちょうどあいだ）
 * - ネクストレベルニキ: 前は口の右 70 に立ち、宿に着いても話せる近さ（`ARRIVE` 64）の外で、決めるボタンは「宿の台所で料理する」が
 *   先に出ていた（受入の巡回 2026-12-15）。宿に着いた所から話せる近さの内に立てる（着けば「ネクストレベルニキと話す」が出る）。
 *   次は口の右 40・奥 18 に立ち、2台目のコンロで料理する主人公の真ん前に、始めから終わりまで重なっていた（審査 2026-12-24）。
 *   どの台の立つ点・鍋にも重ならない所に立てる（`site/selftest/story_reach_selftest.mjs` の足 cook が6台で数える）
 */
const FRED_AT: XY = [I.recipe.stand[0] - 78, I.recipe.stand[1] - 4];
const NEXTLEVEL_AT: XY = [INN.stand[0] + 60, INN.stand[1] + 11];
const KITCHEN_AT: XY = [COURTYARD.x, COURTYARD.y + 35];
const CHEF_AT: XY = [COURTYARD.x + 10, COURTYARD.y - 20];
/** 宿の人（シェフおじ）の立つ所。料理の遊びが、材料を渡す手元に使う（`world/cook/spots.ts`） */
export const CHEF_AT4: XY = CHEF_AT;
/**
 * 乗り場の主（案内鳥とタカシおじさん）。
 * - 案内鳥は、島に降り立つ所（`LANDING_AT`。広場の南の口の西の歩道）の南 61。歩道の帯（車道の外。`layout.ts` の `onCarriage`）で、
 *   建物の絵の矩形にも掛からない。物語の層は、話す手順の相手の `ARRIVE` に入ると行き方の道を消し、`ARRIVE`+24 より外へ出ると
 *   相手への道を引き直す（`story/Layer4.tsx`）。降り立つ点がその輪の内だと歩き出しで道が相手へ引き直され、相手が北だと
 *   自動で歩く途中で道が消えた（受入の巡回 2026-12-16）。最初の会話（VU-42）では板の上のふちに立つ
 * - タカシおじさんは、バスターミナルの前の歩道（扉の東 96。待合室の窓の前）。扉の前に立つと「乗り場から旅に出る」、
 *   タカシおじさんのそばでは「話す」が出る（`ARRIVE` 64 の外に離す）。前は広場の南の口の東の歩道に立ち、すぐ隣が売店の
 *   決めるボタンの点だったので、タカシおじさんの前が売店の入口に見えた（利用者の付箋 2026-12-22）
 */
const TAKASHI_AT: XY = [TERMINAL_AT[0] + 96, TERMINAL_AT[1] - 8];
const GUIDE_AT: XY = [LANDING_AT[0] + 1, LANDING_AT[1] + 81];

const placeList: Omit<Place4, "district">[] = [
  { id: "busstop", name: "乗り場", at: TERMINAL_AT, building: "busstop", npc: { takashi: TAKASHI_AT, guide: GUIDE_AT } },
  { id: "hostel", name: "宿", at: INN.stand, building: "inn", npc: { nextlevel: NEXTLEVEL_AT } },
  { id: "kitchen", name: "宿の台所", at: KITCHEN_AT, building: "kitchen", npc: { chef: CHEF_AT } },
  { id: "store", name: "売店", at: I.store!.stand, building: "store" },
  { id: "market", name: "市場", at: I.market.stand, building: "market" },
  { id: "diner", name: "料理通り", at: EATS_STORY.doors[0].at, back: EATS_STORY.shops[0] },
  { id: "tower", name: "展望の塔", at: DECK4, building: "tower" },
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

/** 市場の通りの中心の y（確かめの道具が読む） */
export const MARKET_Y4 = MARKET_STREET_Y;
export { TOWN_DRAWN } from "./island4";
