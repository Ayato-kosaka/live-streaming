/**
 * **遊ぶ島（島のくらし）の配置。島ぜんぶを、ここで先に決める。**
 *
 * `docs/island-game.md` G-84: 島の真ん中は街（9つの入口）、外側に遊びの場所
 * （市場・レシピ屋・かまどの広場・おつかいの小鳥・建物の予定地）。
 * **かまど8口と予定地6つの置き場は、まだ開いていないものも含めて全部ここに在る。**
 * 開いたら絵が替わるだけで、あとから場所を継ぎ足さない。
 *
 * ## 数の単位
 *
 * ワールド単位（あやとの背が 60）。歩く速さは表紙の島と同じ 252 単位/秒
 * （`components/isle/IsleStage.tsx` の 4.2/フレーム × 60）。
 * 歩く遠さは**秒**で決めた（調べの記録 balkan-art 4-4）:
 *
 * | 決め | 上限 | ここ（`walkPlan()` が数える） |
 * | --- | --- | --- |
 * | 広場の真ん中 → どの遊び場も | 8 秒 | `walkPlan().fromSquare` |
 * | 市場 → かまど → レシピ屋 → 市場 の一周 | 15 秒 | `walkPlan().loop` |
 * | 島の端から端 | 30 秒 | `walkPlan().across` |
 *
 * 字（名前）は持たない——街の9つは `components/island/layout.ts` の `PLACES`、
 * かまどと予定地は `content/game.ts` の `STOVES`・`PLOTS` が名前の持ち主。
 * ここが持つのは**どこに在るか**だけ。絵は `art.ts`。
 */

import { PLOTS, STOVES } from "@/content/game";
import type { SpotId } from "@/components/island/layout";

/** あやとの背（ワールド単位）。表紙の島と同じ */
export const AVATAR_H = 60;
/** 歩く速さ（ワールド単位/秒）。表紙の島と同じ */
export const WALK_SPEED = 252;

/** 世界の広さ（海を含む） */
export const WORLD = { w: 2400, h: 1900 } as const;

/** 島の真ん中の広場。生まれる場所もここの南 */
export const SQUARE = { x: 1200, y: 980, rx: 200, ry: 148 } as const;
export const SPAWN = { x: 1200, y: 1118 } as const;

/** 島（砂浜のいちばん外）。中心と16方位の半径（北から時計回り）。縦はつぶす */
export const SHORE = {
  cx: 1200,
  cy: 960,
  squash: 0.84,
  radii: [1010, 1040, 1080, 1100, 1090, 1060, 1040, 1020, 1000, 1030, 1070, 1095, 1100, 1070, 1040, 1015],
} as const;
/** 砂浜の幅。草地は砂浜のこれだけ内側から */
export const SAND = 70;

/** 島の真ん中を東西に流れる川。北が予定地の並び、南が街。渡れるのは橋だけ */
export const RIVER = { y: 610, amp: 36, len: 340, half: 34 } as const;
export const BRIDGE = { x: 1200, half: 58 } as const;
export const riverY = (x: number) => RIVER.y + RIVER.amp * Math.sin(x / RIVER.len);

/** 遊び場（押せば札が開くもの）の種類 */
export type SpotKind = "town" | "market" | "recipe" | "kitchen" | "errand" | "plot";

export type Spot = {
  /** 遊び場の鍵。街は `town:<SpotId>`、予定地は `plot:<id>` */
  id: string;
  kind: SpotKind;
  /** 近づいたかを測る点（入口の前） */
  x: number;
  y: number;
  /** 街の入口なら、どの軒か */
  town?: SpotId;
  /** 予定地なら、どの予定地か */
  plot?: string;
};

/** 置き物1つ（建物・飾り）。`art` は `art.ts` の鍵 */
export type Prop = {
  art: string;
  x: number;
  y: number;
  /** 当たり（歩いて通り抜けない半径。0 なら通り抜ける） */
  r?: number;
  flip?: boolean;
  /** 遊び場の鍵（押したらそこへ歩く） */
  spot?: string;
};

/* ------------------------------------------------------------ 街（9つの入口） */

/**
 * 街の入口の置き場。**名前・絵・行き先は `PLACES` が持つ**（ここは足元だけ）。
 *
 * 広場を囲む輪の外に、4本の道（北・東・南・西）をあけて並べる。
 * 掲示板（`board`）だけは広場の中——人が集まって貼るものなので。
 */
export const TOWN: Record<SpotId, { x: number; y: number }> = {
  streams: { x: 1004, y: 742 },
  about: { x: 1398, y: 742 },
  legends: { x: 1556, y: 860 },
  apps: { x: 1560, y: 1128 },
  map: { x: 1392, y: 1250 },
  kitchen: { x: 1006, y: 1250 },
  friends: { x: 846, y: 1128 },
  goods: { x: 842, y: 862 },
  board: { x: 1318, y: 900 },
};

/* ------------------------------------------------------------ 遊び場 */

/** 市場（西の道の先）。屋台の並ぶ通り */
export const MARKET_AT = { x: 560, y: 1010 } as const;
/** レシピ屋（東の道の先） */
export const RECIPE_AT = { x: 1870, y: 960 } as const;
/** かまどの広場（南の道の先）。2列×4口 */
export const KITCHEN_AT = { x: 1200, y: 1500, rx: 290, ry: 150 } as const;
/** 小鳥のおつかい（北東。川の手前） */
export const ERRAND_AT = { x: 1668, y: 748 } as const;
/** 予定地の並び（川の北の遊歩道）。西から東へ、旅で見た順 */
export const PROMENADE_Y = 420;

/** かまどの広場の入口（北。街から下りてくる道の終わり）。ぶどう棚をくぐって入る */
export const KITCHEN_GATE = { x: KITCHEN_AT.x, y: KITCHEN_AT.y - 158 } as const;

/**
 * かまど8口の置き場。**広場のまん中を空けて、輪に並べる**（まん中が遊ぶ人の立つ所）。
 * 輪の北（入口の正面）は口を置かずに空け、そこから入る。
 * `STOVES` の並び（開く順）で、**入口に近い口から**開く——最初の1口を探して歩き回らせない。
 * **開いていない口も、ここに布をかけて置いてある。**
 */
export const STOVE_AT: Record<string, { x: number; y: number }> = (() => {
  const ring = Array.from({ length: 8 }, (_, i) => {
    const a = -Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    return { x: Math.round(KITCHEN_AT.x + Math.cos(a) * 190), y: Math.round(KITCHEN_AT.y + 4 + Math.sin(a) * 112) };
  });
  ring.sort((a, b) => Math.hypot(a.x - KITCHEN_GATE.x, a.y - KITCHEN_GATE.y) - Math.hypot(b.x - KITCHEN_GATE.x, b.y - KITCHEN_GATE.y) || a.x - b.x);
  return Object.fromEntries(STOVES.map((s, i) => [s.id, ring[i]]));
})();

/**
 * 予定地6つの置き場。**旅で見た日の順に西から東へ**（歩くと旅をなぞる）。
 * 並びは `PLOTS` の `seen.date` から決める（ここに順番を書かない）。
 */
export const PLOT_AT: Record<string, { x: number; y: number }> = Object.fromEntries(
  [...PLOTS]
    .sort((a, b) => a.seen.date.localeCompare(b.seen.date))
    .map((p, i, all) => {
      const span = 1180;
      const x = 1200 - span / 2 + (span * i) / Math.max(1, all.length - 1);
      return [p.id, { x: Math.round(x), y: PROMENADE_Y + (i % 2 ? 26 : -8) }];
    }),
);

export const SPOTS: Spot[] = [
  ...(Object.entries(TOWN) as [SpotId, { x: number; y: number }][]).map(([id, p]) => ({
    id: `town:${id}`,
    kind: "town" as const,
    town: id,
    x: p.x,
    y: p.y + 36,
  })),
  { id: "market", kind: "market", x: MARKET_AT.x, y: MARKET_AT.y + 20 },
  { id: "recipe", kind: "recipe", x: RECIPE_AT.x, y: RECIPE_AT.y + 52 },
  { id: "kitchen", kind: "kitchen", x: KITCHEN_AT.x, y: KITCHEN_AT.y + 8 },
  { id: "errand", kind: "errand", x: ERRAND_AT.x - 8, y: ERRAND_AT.y + 46 },
  ...PLOTS.map((p) => ({ id: `plot:${p.id}`, kind: "plot" as const, plot: p.id, x: PLOT_AT[p.id].x, y: PLOT_AT[p.id].y + 60 })),
];

export const spotById = (id: string) => SPOTS.find((s) => s.id === id);

/* ------------------------------------------------------------ 町の飾り（手で置くもの） */

/**
 * 平らな地面の絵（かまどの広場の石だたみ・敷石・水路）。**いつも人や物より下に描く。**
 * 足元で前後を決めると、上に立った人が石だたみの下にもぐって見える
 */
export const GROUND: Prop[] = [
  { art: "kitchen-plaza", x: KITCHEN_AT.x, y: KITCHEN_AT.y + 204 },
  /* 広場の四方の入口に敷石 */
  { art: "paving-2", x: SQUARE.x - SQUARE.rx - 6, y: 1030 },
  { art: "paving-1", x: SQUARE.x + SQUARE.rx + 8, y: 1022, flip: true },
  { art: "paving-3", x: SQUARE.x, y: SQUARE.y + SQUARE.ry + 34 },
  { art: "paving-2", x: SQUARE.x + 4, y: SQUARE.y - SQUARE.ry + 22, flip: true },
  /* 市場の前・レシピ屋の前・小鳥の小屋の前 */
  { art: "paving-1", x: MARKET_AT.x - 4, y: MARKET_AT.y + 92 },
  { art: "paving-3", x: RECIPE_AT.x - 30, y: RECIPE_AT.y + 84 },
  { art: "paving-2", x: ERRAND_AT.x - 10, y: ERRAND_AT.y + 66, flip: true },
  /* 橋の北のたもと */
  { art: "paving-1", x: BRIDGE.x, y: PROMENADE_Y + 120 },
  /* 水路（西の庭・東の庭）。人は入らない（下の `BLOCKS`） */
  { art: "river-edge", x: 690, y: 1352 },
  { art: "river-edge", x: 1716, y: 1352, flip: true },
];

/** 平らな絵のうち、歩いて入れない所（水路・市場の通りの奥）。足元の楕円（縦はつぶす） */
export const BLOCKS: { x: number; y: number; r: number }[] = [
  /* 西の水路（左下 → 右上へ斜め） */
  ...[0, 1, 2, 3, 4].map((i) => ({ x: 610 + i * 44, y: 1332 - i * 25, r: 26 })),
  /* 東の水路（右下 → 左上へ斜め） */
  ...[0, 1, 2, 3, 4].map((i) => ({ x: 1796 - i * 44, y: 1332 - i * 25, r: 26 })),
  /* 市場の通り（傘の並ぶ石だたみ）。客は手前に立つ */
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: MARKET_AT.x - 150 + i * 60, y: MARKET_AT.y - 6 - i * 30, r: 34 })),
];

/**
 * 立っている飾り（街灯・ベンチ・花箱・ぶどう棚・電球の綱）。**歩いて目に入る所に寄せて置く。**
 * 道の上と、遊び場の入口の前（`SPOTS`）は空ける（入口が飾りに隠れない）。
 * 木と茂みは種つきで散らす（`scene.ts`）。ここは町の顔になる物だけ
 */
export const DECOR: Prop[] = [
  /* 広場: 噴水・街灯4本（南北の道をはさむ）・ベンチ2つ */
  { art: "fountain", x: SQUARE.x, y: SQUARE.y - 6, r: 40 },
  { art: "lamp", x: SQUARE.x - 52, y: SQUARE.y - SQUARE.ry + 6, r: 7 },
  { art: "lamp", x: SQUARE.x + 52, y: SQUARE.y - SQUARE.ry + 6, r: 7 },
  { art: "lamp", x: SQUARE.x - 52, y: SQUARE.y + SQUARE.ry - 4, r: 7 },
  { art: "lamp", x: SQUARE.x + 52, y: SQUARE.y + SQUARE.ry - 4, r: 7 },
  { art: "bench", x: SQUARE.x - 104, y: SQUARE.y + 44, r: 18 },
  { art: "bench", x: SQUARE.x + 102, y: SQUARE.y + 48, r: 18, flip: true },
  { art: "flower-box", x: SQUARE.x - 64, y: SQUARE.y + 62, r: 10 },
  { art: "flower-box", x: SQUARE.x + 66, y: SQUARE.y + 64, r: 10 },
  /* 南北の道に、電球の綱（道をまたぐ。柱は道の両わき） */
  { art: "string-lights", x: BRIDGE.x + 2, y: 712, r: 0 },
  { art: "string-lights", x: 1198, y: 1240, r: 0, flip: true },

  /* 道ぞいの街灯（左右を交互に） */
  { art: "lamp", x: 912, y: 958, r: 7 },
  { art: "lamp", x: 760, y: 1056, r: 7 },
  { art: "lamp", x: 1492, y: 950, r: 7 },
  { art: "lamp", x: 1690, y: 1054, r: 7 },
  { art: "lamp", x: 1158, y: 1170, r: 7 },
  { art: "lamp", x: 1246, y: 790, r: 7 },

  /* 市場: 屋台3つで、通りの手前に小さな市を作る */
  { art: "market-street", x: MARKET_AT.x + 6, y: MARKET_AT.y + 40, r: 0, spot: "market" },
  { art: "market-stall-1", x: MARKET_AT.x - 176, y: MARKET_AT.y + 92, r: 30, spot: "market" },
  { art: "market-stall-3", x: MARKET_AT.x + 184, y: MARKET_AT.y + 96, r: 30, spot: "market", flip: true },
  { art: "market-stall-2", x: MARKET_AT.x - 96, y: MARKET_AT.y + 176, r: 30, spot: "market" },
  { art: "string-lights", x: MARKET_AT.x + 108, y: MARKET_AT.y + 196, r: 0, flip: true },
  { art: "lamp", x: MARKET_AT.x + 214, y: MARKET_AT.y + 10, r: 7 },
  { art: "bench", x: MARKET_AT.x + 52, y: MARKET_AT.y + 214, r: 18 },
  { art: "flower-box", x: MARKET_AT.x - 22, y: MARKET_AT.y + 224, r: 10 },

  /* レシピ屋: 花箱・街灯・ベンチ */
  { art: "flower-box", x: RECIPE_AT.x - 86, y: RECIPE_AT.y + 26, r: 10 },
  { art: "flower-box", x: RECIPE_AT.x + 64, y: RECIPE_AT.y + 40, r: 10 },
  { art: "lamp", x: RECIPE_AT.x - 112, y: RECIPE_AT.y + 72, r: 7 },
  { art: "bench", x: RECIPE_AT.x + 104, y: RECIPE_AT.y + 98, r: 18, flip: true },

  /* かまどの広場: 入口のぶどう棚・四隅の街灯・電球の綱・ベンチ */
  { art: "pergola", x: KITCHEN_GATE.x, y: KITCHEN_GATE.y + 12, r: 0 },
  { art: "lamp", x: KITCHEN_AT.x - 300, y: KITCHEN_AT.y + 26, r: 7 },
  { art: "lamp", x: KITCHEN_AT.x + 300, y: KITCHEN_AT.y + 26, r: 7 },
  { art: "string-lights", x: KITCHEN_AT.x - 214, y: KITCHEN_AT.y - 76, r: 0 },
  { art: "string-lights", x: KITCHEN_AT.x + 214, y: KITCHEN_AT.y - 76, r: 0, flip: true },
  { art: "bench", x: KITCHEN_AT.x - 124, y: KITCHEN_AT.y + 196, r: 18 },
  { art: "bench", x: KITCHEN_AT.x + 124, y: KITCHEN_AT.y + 196, r: 18, flip: true },
  { art: "flower-box", x: KITCHEN_AT.x, y: KITCHEN_AT.y + 212, r: 10 },

  /* 小鳥の小屋のまわり */
  { art: "flower-box", x: ERRAND_AT.x - 58, y: ERRAND_AT.y + 22, r: 10 },
  { art: "bench", x: ERRAND_AT.x + 92, y: ERRAND_AT.y + 56, r: 18, flip: true },

  /* 遊歩道（川の北）: 街灯とベンチを予定地のあいだに */
  ...[0, 1, 2, 3, 4].map((i) => ({ art: "lamp", x: 728 + i * 236, y: PROMENADE_Y + 150, r: 7 })).filter((p) => Math.abs(p.x - BRIDGE.x) > 60),
  { art: "bench", x: 1082, y: PROMENADE_Y + 158, r: 18 },
  { art: "bench", x: 1318, y: PROMENADE_Y + 158, r: 18, flip: true },
  /* 西の庭のぶどう棚（ベンチを下に） */
  { art: "pergola", x: 760, y: 1236, r: 0 },
  { art: "bench", x: 760, y: 1212, r: 18 },
];

/** ぶどう棚・電球の綱は柱だけが当たる（下はくぐれる）。足元から柱までの横の距離 */
export const POSTS: Record<string, number[]> = {
  pergola: [-72, 72],
  "string-lights": [-36, 38],
};

/** これより近づいたら、その遊び場の札（大きいボタン1つ）が出る */
export const REACH = 118;
/** かまどの広場は広いので、広場の中ならどこでも */
export const REACH_KITCHEN = 230;

/* ------------------------------------------------------------ 道 */

/** 道。点の列を太い線で結ぶ（地面に描くだけ。歩くのはどこでもよい） */
export type Path = { pts: [number, number][]; w: number; kind: "dirt" | "stone" };

export const PATHS: Path[] = [
  /* 4本の道 */
  { kind: "stone", w: 62, pts: [[SQUARE.x - SQUARE.rx + 20, 998], [860, 1004], [MARKET_AT.x + 120, 1010]] },
  { kind: "stone", w: 62, pts: [[SQUARE.x + SQUARE.rx - 20, 990], [1620, 994], [RECIPE_AT.x - 60, 1008]] },
  { kind: "stone", w: 62, pts: [[1200, SQUARE.y + SQUARE.ry - 20], [1196, 1260], [1200, KITCHEN_AT.y - KITCHEN_AT.ry + 30]] },
  { kind: "stone", w: 58, pts: [[1200, SQUARE.y - SQUARE.ry + 20], [1204, 760], [1200, riverY(1200) + 40]] },
  /* 橋の北から遊歩道へ */
  { kind: "stone", w: 54, pts: [[1200, riverY(1200) - 40], [1200, PROMENADE_Y + 96]] },
  {
    kind: "stone",
    w: 58,
    pts: [[600, PROMENADE_Y + 92], [900, PROMENADE_Y + 104], [1200, PROMENADE_Y + 96], [1500, PROMENADE_Y + 104], [1800, PROMENADE_Y + 92]],
  },
  /* 小鳥へ（東の道から北へ枝分かれ） */
  { kind: "dirt", w: 46, pts: [[1560, 994], [1640, 900], [ERRAND_AT.x - 8, ERRAND_AT.y + 50]] },
];

/* ------------------------------------------------------------ 歩ける所 */

/** 島の輪郭の半径（中心からの角度 a ラジアン。北が 0、時計回り） */
export function shoreRadius(a: number): number {
  const n = SHORE.radii.length;
  const t = (((a / (Math.PI * 2)) * n) % n + n) % n;
  const i = Math.floor(t);
  const f = t - i;
  const r0 = SHORE.radii[i];
  const r1 = SHORE.radii[(i + 1) % n];
  /* なめらかにつなぐ（角を作らない） */
  const s = f * f * (3 - 2 * f);
  return r0 + (r1 - r0) * s;
}

/** その点が、陸（砂浜の内側から `inset` だけ入った所）か */
export function onLand(x: number, y: number, inset = 0): boolean {
  const dx = x - SHORE.cx;
  const dy = (y - SHORE.cy) / SHORE.squash;
  const a = Math.atan2(dx, -dy);
  return Math.hypot(dx, dy) <= shoreRadius(a) - inset;
}

/** 川の中か（橋の上は川ではない） */
export function inRiver(x: number, y: number): boolean {
  if (Math.abs(x - BRIDGE.x) < BRIDGE.half) return false;
  return Math.abs(y - riverY(x)) < RIVER.half + 8;
}

/** 歩いてよい所か（建物の当たりは別に見る） */
export function walkable(x: number, y: number): boolean {
  return onLand(x, y, SAND * 0.45) && !inRiver(x, y);
}

/* ------------------------------------------------------------ 歩く遠さ（秒） */

/** 2点のあいだを、川は橋で渡るとして歩く遠さ（ワールド単位） */
export function walkDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const north = (p: { x: number; y: number }) => p.y < riverY(p.x);
  if (north(a) === north(b)) return Math.hypot(a.x - b.x, a.y - b.y);
  const top = { x: BRIDGE.x, y: riverY(BRIDGE.x) - RIVER.half - 10 };
  const bottom = { x: BRIDGE.x, y: riverY(BRIDGE.x) + RIVER.half + 10 };
  const [n, s] = north(a) ? [a, b] : [b, a];
  return Math.hypot(n.x - top.x, n.y - top.y) + (bottom.y - top.y) + Math.hypot(s.x - bottom.x, s.y - bottom.y);
}

/**
 * 歩く遠さの表（秒）。数を書き写さずに、置き場からその場で数える。
 * 決め（8秒・15秒・30秒）を超えていないかを、確かめる道具がこれを読む。
 */
export function walkPlan() {
  const sec = (d: number) => Math.round((d / WALK_SPEED) * 10) / 10;
  const sq = { x: SQUARE.x, y: SQUARE.y };
  const play = SPOTS.filter((s) => s.kind !== "town");
  const fromSquare = Object.fromEntries(play.map((s) => [s.id, sec(walkDistance(sq, s))]));
  const at = (id: string) => spotById(id)!;
  const loop = sec(
    walkDistance(at("market"), at("kitchen")) + walkDistance(at("kitchen"), at("recipe")) + walkDistance(at("recipe"), at("market")),
  );
  /* 端から端: 陸のいちばん西からいちばん東、いちばん北からいちばん南 */
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const r = shoreRadius(a) - SAND * 0.45;
    const x = SHORE.cx + Math.sin(a) * r;
    const y = SHORE.cy - Math.cos(a) * r * SHORE.squash;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const across = sec(Math.max(maxX - minX, walkDistance({ x: SHORE.cx, y: minY }, { x: SHORE.cx, y: maxY })));
  return { fromSquare, loop, across, spawnToKitchen: sec(walkDistance(SPAWN, at("kitchen"))) };
}
