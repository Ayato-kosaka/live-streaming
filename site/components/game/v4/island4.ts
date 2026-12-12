/**
 * **島のくらし Ver.4 の島の定義（バルカンの章）。**（段14。#1775。`docs/island-game-v4.md` 21章 V-D05-1〜V-D05-8）
 *
 * いまの島（`islands/balkans.ts`）を写し、Ver.4 で要る置き場だけを足し、ずらした。いまの島は変えない
 * （切り替えまで、遊ぶ人が歩くのはいまの島。この定義を読むのは確かめ台 `/me/game-v4` と、確かめの道具だけ）。
 * 地区・飲食店街・採集の場所・物語の場所の ID は `district.ts` が持ち、座標はここから読む。
 *
 * ## いまの島から変えたところ
 *
 * - **宿**（新しい建物。絵は住人の家と同じ `residents-ohrid-house`。物語の仕様 VS-11）を、料理の地区の市場の跡に建てる。
 *   正面は南のかまどの広場（Ver.4 では宿の台所。コンロ6台の置き場）に向く。宿の戸口の前に短い路地 `inn-front`、
 *   北の大通りから宿の両脇へ下りる路地 `inn-walk-w`・`inn-walk-e` を通す
 * - **市場**を、宿の西どなり（売店の正面の南）へ寄せる。屋台は同じ3つ（決定の記録 0063 の「売店は市場の奥」は保つ）
 * - **宿の通り**（路地 `inn-street`）: かまどの広場の東の口から、西の大通りを渡って広場の西のふちまで。乗り場と宿を、
 *   遊び始めの位置（広場の真ん中）からまっすぐ歩ける並びにする
 * - **飲食店街3つ**（V-D05-2）・**休む場所3つ**（V-D05-5）・**乗り場**の小さな広場（物語の仕様 表2-1「乗り場の広場」）を、
 *   面（`areas`）と飾り（屋台・ベンチ・道しるべ）で置く。絵はいまある絵の範囲（店構え・展望台・休む場所の絵は8段目。V-D05-9）
 * - 新しい道・面・建物・採集の場所に掛かる木（区 `woods`）を抜く。空き地は道と面が埋める（G-137）
 *
 * 街並みと歩く秒の決まり（G-130〜G-138。V-D05-8）は、いまの島と同じ道具が数える:
 * `node tools/sprites/gamedef.mjs --def site/components/game/v4/district.ts:ISLAND4`。
 */

import { BALKANS, DECOR_R } from "../islands/balkans";
import type { AreaDef, HouseDef, IslandDef, PathDef, PropDef, Rect, XY } from "../islands/types";

/* ---------------------------------------------------------------- いまの島から読む物差し */
const B = BALKANS;
/** かまどの広場（宿の台所）のまん中 */
const CK = { x: B.kitchen.x, y: B.kitchen.y, rx: B.kitchen.rx, ry: B.kitchen.ry };
/** 北の大通り（料理の地区の通り）・南の大通り・西の大通りの中心 */
const pathOf = (id: string): PathDef => {
  const p = B.paths.find((q) => q.id === id);
  if (!p) throw new Error(`道 ${id} が無い`);
  return p;
};
const Y_NORTH = pathOf("kitchen-street").pts[0][1];
const Y_SOUTH = pathOf("pet-street").pts[0][1];
const X_WEST = pathOf("west-avenue").pts[0][0];
const AV = pathOf("kitchen-street").w;
/** 広場の西のふちを南北に抜ける路地（宿の通りの東の端） */
const X_SQ_W = pathOf("square-sw").pts[0][0];
/** 広場の東のふちを南北に抜ける路地 */
const X_SQ_E = pathOf("square-se").pts[0][0];
/** 東の大通りの中心 */
const X_EAST = pathOf("east-avenue").pts[0][0];

/* ---------------------------------------------------------------- 宿（G-130・G-134） */
/** 路地の幅（G-135 の路地 70〜100。宿のまわりは市場とかまどの広場のあいだを抜けるので細い 70） */
const LANE = 70;
/** 宿の戸口の x（かまどの広場の北の門のやや東。西の脇に市場から下りる路地を通す） */
const INN_X = CK.x + 25;
/** 宿の足元（幅・奥行き・背）。絵の形は住人の家（`town.friends`）と同じ */
const INN_W = B.town.friends.footprint.w;
const INN_D = 140;
const INN_H = B.town.friends.h;
/** 宿の戸口の前の路地（東西）の中心の y。かまどの広場の北のふちに重ねる */
const Y_INN_FRONT = CK.y - CK.ry + 60;
/** 前庭の奥行き（戸口から路地のふち。G-134 の 20〜60） */
const INN_YARD = 25;
const INN_DOOR = Y_INN_FRONT - LANE / 2 - INN_YARD;

export const INN: HouseDef = {
  x: INN_X,
  y: INN_DOOR,
  h: INN_H,
  art: "residents-ohrid-house",
  footprint: { w: INN_W, d: INN_D },
  stand: [INN_X, INN_DOOR + 20],
  signAnchor: "roof",
  nearSignAnchorY: INN_DOOR - 130,
  street: "inn-front",
  sprite: "hut-home",
};

/* ---------------------------------------------------------------- 市場（宿の西どなりへ寄せる） */
const MARKET_X = INN_X - INN_W / 2 - 210;
const MARKET_RX = 150;

/* ---------------------------------------------------------------- 道 */
const lane = (id: string, pts: XY[], w = LANE, surface: PathDef["surface"] = "cobble-grey"): PathDef => ({
  id,
  grade: "alley",
  surface,
  w,
  pts,
  kind: "stone",
});
/** 北の大通りの南のふち */
const N_EDGE = Y_NORTH + AV / 2;
const NEW_PATHS: PathDef[] = [
  /* 宿の戸口の前（かまどの広場の北のふち） */
  lane("inn-front", [[MARKET_X + MARKET_RX - 20, Y_INN_FRONT], [INN_X + INN_W / 2 + 75, Y_INN_FRONT]]),
  /* 市場から宿の前へ（宿の西の脇を斜めに下りる） */
  lane("inn-walk-w", [[INN_X - INN_W / 2 - 60, N_EDGE + 40], [INN_X - INN_W / 2 - 45, Y_INN_FRONT]]),
  /* 北の大通り（レシピ屋の前）から宿の前へ（宿の東の脇） */
  lane("inn-walk-e", [[INN_X + INN_W / 2 + 50, N_EDGE - 10], [INN_X + INN_W / 2 + 50, Y_INN_FRONT]]),
  /* 宿の通り: かまどの広場の東の口から、西の大通りを渡って広場の西のふちまで */
  lane("inn-street", [[CK.x + CK.rx, CK.y], [X_SQ_W, CK.y]], 84, "cobble-ochre"),
  /* 旧市街の路地: 広場の東の路地から東の大通りへ。旧市街の飲食店街（北）と休む場所（南）のあいだを抜ける */
  lane("oldtown-lane", [[X_SQ_E, CK.y + 55], [X_EAST, CK.y + 55]], LANE, "cobble-ochre"),
];

/* ---------------------------------------------------------------- 面（飲食店街・休む場所・乗り場の広場） */
/**
 * 飲食店街の面（V-D05-2）。店の前の石畳の小さな広場。店（`district.ts` の `EATS4`）はこの面のふちに並ぶ。
 * バザールは南の大通りの北側（動物病院の東）、新市街は宿の通りの北側（西の大通りと広場のあいだ）、
 * 旧市街は広場の東（広場の東の路地と東の大通りのあいだ）
 */
export const EAT_AREAS: Record<"bazaar" | "newtown" | "oldtown", AreaDef> = {
  bazaar: { id: "eats-bazaar", x: 2060, y: Y_SOUTH - AV / 2 - 70, rx: 190, ry: 62, surface: "cobble-grey" },
  newtown: { id: "eats-newtown", x: (X_WEST + AV / 2 + X_SQ_W) / 2 + 5, y: CK.y - 100, rx: 150, ry: 66, surface: "cobble-ochre" },
  oldtown: { id: "eats-oldtown", x: (X_SQ_E + X_EAST - AV / 2) / 2, y: CK.y - 40, rx: 150, ry: 80, surface: "cobble-ochre" },
};
/** 休む場所の面（V-D05-5・K-75）。ベンチを2つずつ置く */
export const REST_AREAS: Record<"bazaar" | "newtown" | "oldtown", AreaDef> = {
  bazaar: { id: "rest-bazaar", x: X_WEST - AV / 2 - 62, y: CK.y + 185, rx: 50, ry: 70, surface: "cobble-grey" },
  newtown: { id: "rest-newtown", x: B.square.x - 250, y: B.square.y - 120, rx: 70, ry: 40, surface: "cobble-ochre" },
  oldtown: { id: "rest-oldtown", x: (X_SQ_E + X_EAST - AV / 2) / 2, y: CK.y + 135, rx: 90, ry: 45, surface: "cobble-ochre" },
};
/** 乗り場の広場（旅歩きの乗り物が止まる所。西の大通りと宿の通りの角） */
export const RIDE_AREA: AreaDef = { id: "ride-stop", x: X_WEST - AV / 2 - 52, y: CK.y - 40, rx: 52, ry: 55, surface: "cobble-grey" };

const NEW_AREAS: AreaDef[] = [...Object.values(EAT_AREAS), ...Object.values(REST_AREAS), RIDE_AREA];

/* ---------------------------------------------------------------- 飾り（屋台・ベンチ・道しるべ） */
const prop = (art: string, x: number, y: number, zone: string, flip = false): PropDef => ({
  art,
  x,
  y,
  r: DECOR_R[art] ?? 0,
  zone,
  ...(flip ? { flip: true } : {}),
});
/** 飲食店街の店の置き場（面の北のふちに3つ。西の店が「奥」） */
export const SHOP_SLOTS: Record<keyof typeof EAT_AREAS, XY[]> = Object.fromEntries(
  Object.entries(EAT_AREAS).map(([k, a]) => [k, [-0.62, 0, 0.62].map((t) => [Math.round(a.x + t * a.rx), Math.round(a.y - a.ry * (t === 0 ? 0.72 : 0.55))] as XY)]),
) as Record<keyof typeof EAT_AREAS, XY[]>;
const NEW_PROPS: PropDef[] = [
  ...Object.entries(SHOP_SLOTS).flatMap(([k, slots]) => slots.map(([x, y], i) => prop("xmas-chalet-small", x, y, `eats-${k}`, i === 2))),
  ...Object.entries(REST_AREAS).flatMap(([k, a]) => [prop("bench-snow", a.x - a.rx * 0.45, a.y - a.ry * 0.2, `rest-${k}`), prop("bench-snow", a.x + a.rx * 0.45, a.y - a.ry * 0.2, `rest-${k}`, true)]),
  prop("adventure-signpost", RIDE_AREA.x + 6, RIDE_AREA.y - RIDE_AREA.ry * 0.7, "ride-stop"),
];

/* ---------------------------------------------------------------- 木を抜く（新しい物に掛かる木） */
const inRect = (x: number, y: number, r: Rect, pad: number) => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad;
const inEll = (x: number, y: number, a: AreaDef, pad: number) => ((x - a.x) / (a.rx + pad)) ** 2 + ((y - a.y) / (a.ry + pad)) ** 2 <= 1;
const segD = (x: number, y: number, [ax, ay]: XY, [bx, by]: XY) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const nearPath = (x: number, y: number, p: PathDef, pad: number) => p.pts.slice(1).some((b, i) => segD(x, y, p.pts[i], b) < p.w / 2 + pad);
const innFoot: Rect = [INN.x - INN_W / 2, INN.y - INN_D, INN.x + INN_W / 2, INN.y];
/** 抜く木の、足元から新しい物までの間（幹の当たり＋歩ける幅） */
const CLEAR = 15;

/**
 * 木を残すか。新しい道・面・宿の足元・採集の場所（`clearOf` で受ける）に掛かる木と、移した市場と宿の前の
 * 遊び場の物（井戸・ぶどう棚。宿と路地が重なる）を抜く
 * @param d 飾り
 * @param extra 足すほかの点（採集の場所）
 */
function keep(d: PropDef, extra: XY[]): boolean {
  if (d.zone === "kitchen-courtyard") return false;
  if (d.zone !== "woods") return true;
  const pad = (d.r ?? 0) + CLEAR;
  if (inRect(d.x, d.y, innFoot, pad)) return false;
  if (NEW_PATHS.some((p) => nearPath(d.x, d.y, p, pad))) return false;
  if (NEW_AREAS.some((a) => inEll(d.x, d.y, a, pad))) return false;
  if (inEll(d.x, d.y, { id: "m", x: MARKET_X, y: B.market.y, rx: MARKET_RX, ry: 62, surface: "cobble-grey" }, pad)) return false;
  if (extra.some(([x, y]) => Math.hypot(d.x - x, d.y - y) < pad + 30)) return false;
  return true;
}

/**
 * Ver.4 の島の定義を組む。採集の場所（`district.ts`）に掛かる木も抜くので、点を受け取る。
 * @param clearOf 木を抜くほかの点
 * @return 定義
 */
export function makeIsland4(clearOf: XY[] = []): IslandDef {
  const d: IslandDef = structuredClone(BALKANS);
  /* 市場を宿の西どなりへ */
  d.market = {
    ...d.market,
    x: MARKET_X,
    len: MARKET_RX * 2,
    stand: [MARKET_X, d.market.stand[1]],
    stalls: d.market.stalls.map(([x, y]) => [Math.round(MARKET_X + (x - B.market.x) * 0.62), y] as XY),
    sign: [MARKET_X - MARKET_RX - 12, d.market.sign?.[1] ?? d.market.y],
  };
  d.areas = d.areas.map((a) => (a.id === "market-square" ? { ...a, x: MARKET_X, rx: MARKET_RX } : a));
  d.decor = d.decor
    .map((p) => (p.zone === "market" ? { ...p, x: Math.round(MARKET_X + (p.x - B.market.x) * 0.62) } : p))
    .filter((p) => keep(p, clearOf));
  /* かまどの広場は宿の台所。立つ所はコンロの前の列のまん中（宿の戸口の南） */
  d.kitchen = { ...d.kitchen, gate: [INN_X, Y_INN_FRONT], stand: [CK.x - 30, Y_INN_FRONT + 40] };
  /* 市場から門へ抜けていた路地は、宿が建つので外す */
  d.paths = [...d.paths.filter((p) => p.id !== "kitchen-gate-walk"), ...NEW_PATHS];
  d.areas = [...d.areas, ...NEW_AREAS];
  d.decor = [...d.decor, ...NEW_PROPS];
  d.inn = INN;
  /* 料理の地区の範囲に宿も入れる（施設どうしの秒は G-133 で数える） */
  d.districts = (d.districts ?? []).map((q) => (q.id === "cooking" ? { ...q, spots: [...q.spots, "inn"] } : q));
  return d;
}
