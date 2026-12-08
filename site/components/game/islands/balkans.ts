/**
 * **バルカンの島の遊びの定義。** 島ぜんぶの並びを、ここで1回だけ決める（`docs/island-game.md` G-84）。
 *
 * ## 並び
 *
 * - **まん中は街。** 噴水の広場を、その辺にありそうな家9軒（あやとのこと・配信…）が囲む（G-37）。
 *   広場から4本の道（北・東・南・西）をあけてある。降り立つのは広場の南で、
 *   スマホの最初の1画面に広場と家5軒・札・本人が入る（寄りの段 0.6 で横 386 単位）。
 *   東西の4軒は、その1画面の外にまるごと出す（はみ出した札が「ンズ」「伝」と切れて見えないように）
 * - **少し離れて遊びの場所。** 西の道の先に市場、東の道の先にレシピ屋、
 *   北東に冒険の入口（おつかいの小鳥）、南の道の先にかまどの広場
 * - **川の北は予定地の丘。** 予定地は2列に10区画。いまある予定地（`PLOTS`）を見た日の順に
 *   前の列の西から埋め、残りは次の予定地のために空けてある（あとから継ぎ足さない）
 *
 * ## 数を決めた理由
 *
 * - 家の背は 96〜104（塔だけ 138）。あやと（60）の1.6倍ほどで、ひとめで「家」に見えて、
 *   広場のまわりに9軒並べても最初の1画面が建物で埋まらない
 * - 木は 75 本。前の島（150本）は、撮ると1画面の半分が木だった（運営の確かめ）
 */

import { PLOTS } from "@/content/game";
import type { IslandDef, PropDef } from "./types";

const SQUARE = { x: 1200, y: 955, rx: 150, ry: 100 } as const;
const SPAWN = { x: 1200, y: 1018 } as const;
const RIVER = { y: 618, amp: 22, len: 340, half: 32 } as const;
const riverY = (x: number) => RIVER.y + RIVER.amp * Math.sin(x / RIVER.len);
const MARKET = { x: 630, y: 990 } as const;
const RECIPE = { x: 1792, y: 950 } as const;
const KITCHEN = { x: 1200, y: 1470, rx: 290, ry: 150 } as const;
const KITCHEN_GATE = { x: KITCHEN.x, y: KITCHEN.y - 158 } as const;
const ERRAND = { x: 1640, y: 748 } as const;
/** 予定地の丘の遊歩道 */
const PROMENADE_Y = 532;

/** 予定地の区画。前の列（川ぞい）の西から東、次に奥の列 */
const LOTS = [
  ...[620, 830, 1040, 1360, 1570, 1780].map((x) => ({ x, y: 455 })),
  ...[725, 935, 1465, 1675].map((x) => ({ x, y: 272 })),
];

const decor: PropDef[] = [
  /* 広場: 噴水・街灯4本（南北の道をはさむ）・ベンチ2つ・花箱 */
  { art: "fountain", x: SQUARE.x, y: SQUARE.y - 14, r: 40 },
  { art: "lamp", x: SQUARE.x - 46, y: SQUARE.y - SQUARE.ry + 8, r: 7 },
  { art: "lamp", x: SQUARE.x + 46, y: SQUARE.y - SQUARE.ry + 8, r: 7 },
  { art: "lamp", x: SQUARE.x - 46, y: SQUARE.y + SQUARE.ry - 2, r: 7 },
  { art: "lamp", x: SQUARE.x + 46, y: SQUARE.y + SQUARE.ry - 2, r: 7 },
  { art: "bench", x: SQUARE.x - 104, y: SQUARE.y + 26, r: 18 },
  { art: "bench", x: SQUARE.x + 104, y: SQUARE.y + 30, r: 18, flip: true },
  { art: "flower-box", x: SQUARE.x - 96, y: SQUARE.y - 48, r: 10 },
  { art: "flower-box", x: SQUARE.x - 70, y: SQUARE.y + 74, r: 10 },
  { art: "flower-box", x: SQUARE.x + 72, y: SQUARE.y + 76, r: 10 },
  /* 南北の道に、電球の綱（道をまたぐ。柱は道の両わき） */
  { art: "string-lights", x: 1202, y: 700, r: 0 },
  { art: "string-lights", x: 1198, y: 1268, r: 0, flip: true },

  /* 市場: 屋台3つで、通りの手前に小さな市を作る */
  { art: "market-street", x: MARKET.x + 6, y: MARKET.y + 40, r: 0, spot: "market" },
  { art: "market-stall-1", x: MARKET.x - 176, y: MARKET.y + 92, r: 30, spot: "market" },
  { art: "market-stall-3", x: MARKET.x + 184, y: MARKET.y + 96, r: 30, spot: "market", flip: true },
  { art: "market-stall-2", x: MARKET.x - 96, y: MARKET.y + 176, r: 30, spot: "market" },
  { art: "string-lights", x: MARKET.x + 108, y: MARKET.y + 196, r: 0, flip: true },
  { art: "lamp", x: MARKET.x + 214, y: MARKET.y + 6, r: 7 },
  { art: "bench", x: MARKET.x + 52, y: MARKET.y + 214, r: 18 },
  { art: "flower-box", x: MARKET.x - 22, y: MARKET.y + 224, r: 10 },

  /* レシピ屋の前: 花箱・街灯・ベンチ */
  { art: "flower-box", x: RECIPE.x - 80, y: RECIPE.y + 22, r: 10 },
  { art: "lamp", x: RECIPE.x - 104, y: RECIPE.y + 68, r: 7 },
  { art: "bench", x: RECIPE.x + 92, y: RECIPE.y + 92, r: 18, flip: true },

  /* かまどの広場: 入口のぶどう棚・四隅の街灯・電球の綱・ベンチ */
  { art: "pergola", x: KITCHEN_GATE.x, y: KITCHEN_GATE.y + 12, r: 0 },
  { art: "lamp", x: KITCHEN.x - 300, y: KITCHEN.y + 26, r: 7 },
  { art: "lamp", x: KITCHEN.x + 300, y: KITCHEN.y + 26, r: 7 },
  { art: "string-lights", x: KITCHEN.x - 214, y: KITCHEN.y - 76, r: 0 },
  { art: "string-lights", x: KITCHEN.x + 214, y: KITCHEN.y - 76, r: 0, flip: true },
  { art: "bench", x: KITCHEN.x - 124, y: KITCHEN.y + 196, r: 18 },
  { art: "bench", x: KITCHEN.x + 124, y: KITCHEN.y + 196, r: 18, flip: true },
  { art: "flower-box", x: KITCHEN.x, y: KITCHEN.y + 212, r: 10 },

  /* 冒険の入口: 行き先の札の立った道しるべ・電球の綱・街灯 */
  { art: "string-lights", x: ERRAND.x - 6, y: ERRAND.y + 96, r: 0 },
  { art: "lamp", x: ERRAND.x + 70, y: ERRAND.y + 40, r: 7 },
  { art: "flower-box", x: ERRAND.x - 66, y: ERRAND.y + 34, r: 10 },

  /* 町の道ぞいの街灯 */
  { art: "lamp", x: 900, y: 1010, r: 7 },
  { art: "lamp", x: 1500, y: 1010, r: 7 },
  { art: "lamp", x: 1160, y: 1290, r: 7 },

  /* 予定地の丘: 遊歩道の街灯とベンチ（区画のあいだに） */
  ...[725, 935, 1465, 1675].map((x) => ({ art: "lamp", x, y: PROMENADE_Y + 30, r: 7 })),
  { art: "bench", x: 1118, y: PROMENADE_Y + 40, r: 18 },
  { art: "bench", x: 1286, y: PROMENADE_Y + 40, r: 18, flip: true },
  /* 西の庭のぶどう棚（ベンチを下に） */
  { art: "pergola", x: 790, y: 1236, r: 0 },
  { art: "bench", x: 790, y: 1212, r: 18 },
];

export const BALKANS: IslandDef = {
  key: "balkans",
  world: { w: 2400, h: 1900 },
  shore: {
    cx: 1200,
    cy: 960,
    squash: 0.84,
    radii: [1010, 1040, 1080, 1100, 1090, 1060, 1040, 1020, 1000, 1030, 1070, 1095, 1100, 1070, 1040, 1015],
  },
  sand: 70,
  river: RIVER,
  bridge: { x: 1200, half: 56 },
  square: SQUARE,
  spawn: SPAWN,
  town: {
    streams: { x: 1100, y: 808, sprite: "tower-studio", h: 138, prop: { sprite: "@antenna", dx: 0, dy: 0, h: 34 } },
    about: { x: 1300, y: 808, sprite: "hut-ayato", h: 96, prop: { sprite: "mailbox", dx: 68, dy: 16, h: 34 } },
    goods: { x: 940, y: 915, sprite: "hut-workshop", h: 100, flip: true, prop: { sprite: "stall-green", dx: 70, dy: 20, h: 46 } },
    legends: { x: 1448, y: 915, sprite: "hall-museum", h: 96, prop: { sprite: "stage-award", dx: -74, dy: 20, h: 38 } },
    friends: { x: 952, y: 1112, sprite: "hut-home", h: 102, flip: true, prop: { sprite: "bench-short", dx: 70, dy: 16, h: 26 } },
    apps: { x: 1448, y: 1112, sprite: "hut-workshop", h: 100, prop: { sprite: "cart", dx: -76, dy: 18, h: 32, flip: true } },
    map: { x: 1100, y: 1215, sprite: "hut-home", h: 102, prop: { sprite: "globe-stand", dx: -68, dy: 16, h: 40 } },
    kitchen: { x: 1300, y: 1215, sprite: "hut-kitchen", h: 104, prop: { sprite: "sack", dx: 66, dy: 16, h: 30 } },
    board: { x: 1292, y: 905, sprite: "signboard", h: 64 },
  },
  recipe: { x: RECIPE.x, y: RECIPE.y, sprite: "hut-ayato", h: 100, flip: true, prop: { sprite: "barrel", dx: -70, dy: 16, h: 28 } },
  market: MARKET,
  kitchen: KITCHEN,
  errand: ERRAND,
  lots: LOTS,
  /* この島の予定地は、いまの `PLOTS` ぜんぶ（バルカンの旅で見たもの）。見た日の順に区画へ */
  plots: [...PLOTS].sort((a, b) => a.seen.date.localeCompare(b.seen.date)).map((p) => p.id),
  ground: [
    { art: "kitchen-plaza", x: KITCHEN.x, y: KITCHEN.y + 204 },
    /* 広場の四方の入口に敷石 */
    { art: "paving-2", x: SQUARE.x - SQUARE.rx - 2, y: 992 },
    { art: "paving-1", x: SQUARE.x + SQUARE.rx + 4, y: 990, flip: true },
    { art: "paving-3", x: SQUARE.x, y: SQUARE.y + SQUARE.ry + 40 },
    { art: "paving-2", x: SQUARE.x + 4, y: SQUARE.y - SQUARE.ry + 14, flip: true },
    /* 市場の前・レシピ屋の前・冒険の入口の前 */
    { art: "paving-1", x: MARKET.x - 4, y: MARKET.y + 92 },
    { art: "paving-3", x: RECIPE.x - 20, y: RECIPE.y + 78 },
    { art: "paving-2", x: ERRAND.x - 10, y: ERRAND.y + 66, flip: true },
    /* 橋の北のたもと */
    { art: "paving-1", x: 1200, y: PROMENADE_Y + 52 },
    /* 水路（西の庭・東の庭）。人は入らない（下の `blocks`） */
    { art: "river-edge", x: 700, y: 1352 },
    { art: "river-edge", x: 1706, y: 1352, flip: true },
  ],
  blocks: [
    ...[0, 1, 2, 3, 4].map((i) => ({ x: 620 + i * 44, y: 1332 - i * 25, r: 26 })),
    ...[0, 1, 2, 3, 4].map((i) => ({ x: 1786 - i * 44, y: 1332 - i * 25, r: 26 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: MARKET.x - 150 + i * 60, y: MARKET.y - 6 - i * 30, r: 34 })),
  ],
  decor,
  posts: { pergola: [-72, 72], "string-lights": [-36, 38] },
  paths: [
    /* 広場からの4本 */
    { kind: "stone", w: 60, pts: [[SQUARE.x - SQUARE.rx + 16, 970], [880, 978], [MARKET.x + 130, 990]] },
    { kind: "stone", w: 60, pts: [[SQUARE.x + SQUARE.rx - 16, 970], [1560, 974], [RECIPE.x - 64, 990]] },
    { kind: "stone", w: 60, pts: [[1200, SQUARE.y + SQUARE.ry - 16], [1198, 1230], [1200, KITCHEN.y - KITCHEN.ry + 30]] },
    { kind: "stone", w: 58, pts: [[1200, SQUARE.y - SQUARE.ry + 16], [1202, 760], [1200, riverY(1200) + 38]] },
    /* 橋の北から予定地の丘へ */
    { kind: "stone", w: 54, pts: [[1200, riverY(1200) - 38], [1200, PROMENADE_Y]] },
    { kind: "stone", w: 54, pts: [[540, PROMENADE_Y - 4], [880, PROMENADE_Y + 8], [1200, PROMENADE_Y], [1520, PROMENADE_Y + 8], [1860, PROMENADE_Y - 4]] },
    /* 奥の列へ（遊歩道から2本） */
    { kind: "dirt", w: 40, pts: [[830, PROMENADE_Y], [830, 380], [725, 330]] },
    { kind: "dirt", w: 40, pts: [[1570, PROMENADE_Y], [1570, 380], [1675, 330]] },
    { kind: "dirt", w: 40, pts: [[830, 380], [935, 330]] },
    { kind: "dirt", w: 40, pts: [[1570, 380], [1465, 330]] },
    /* 冒険の入口へ（東の道から北へ枝分かれ） */
    { kind: "dirt", w: 46, pts: [[1530, 974], [1590, 880], [ERRAND.x - 8, ERRAND.y + 50]] },
  ],
  yards: [
    { x: RECIPE.x, y: RECIPE.y + 40, rx: 110, ry: 50 },
    { x: ERRAND.x, y: ERRAND.y + 42, rx: 80, ry: 38 },
    ...LOTS.map((l) => ({ x: l.x, y: l.y - 18, rx: 92, ry: 52 })),
  ],
  trees: {
    seed: 1634,
    count: 75,
    small: 150,
    rocks: 14,
    kinds: ["tree-olive", "tree-plum", "tree-olive", "tree-poplar"],
    smallKinds: ["bush-a", "bush-b", "flower-a", "flower-b", "flower-c", "flower-d", "flower-a", "rock-b", "pot-plant"],
    clear: [
      { x: SQUARE.x, y: 1000, rx: 380, ry: 300 },
      { x: MARKET.x, y: MARKET.y + 60, rx: 290, ry: 210 },
      { x: KITCHEN.x, y: KITCHEN.y + 20, rx: 360, ry: 230 },
      { x: RECIPE.x, y: RECIPE.y, rx: 170, ry: 130 },
      { x: ERRAND.x, y: ERRAND.y + 20, rx: 150, ry: 110 },
      ...LOTS.map((l) => ({ x: l.x, y: l.y - 30, rx: 120, ry: 100 })),
    ],
  },
  zooms: [0.32, 0.6, 1],
  zoomStart: 0.6,
  poster: {
    phone: { src: "/game/poster/balkans-phone.webp", x0: SPAWN.x - 200, y0: SPAWN.y - 490, w: 400, h: 860, res: 1.75 },
    wide: { src: "/game/poster/balkans-wide.webp", x0: SPAWN.x - 1000, y0: SPAWN.y - 520, w: 2000, h: 900, res: 0.8 },
  },
};
