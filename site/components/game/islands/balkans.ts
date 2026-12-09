/**
 * **バルカンの島の遊びの定義。** 島ぜんぶの並びを、ここで1回だけ決める（`docs/island-game.md` G-84・G-128〜G-138、
 * 決定の記録 0068）。第2版で、建物を2倍にして並べ直した（ゼロからの組み直し。前の並びの数は引き継がない）。
 *
 * ## 並び（冬のバルカンの旧市街。手本はハートピアとどう森の街並み）
 *
 * - **建物はどれも1本の通りに属し、正面（戸口）を南の通りに向ける**（絵はどれも南を向いて描いてあるので、建物は東西の通りの
 *   北側に並ぶ）。前庭は 40、隣の建物との間は 100（路地として向こうが見える幅）、足元の正面は通りごとに同じ線にそろえる
 *   （G-134。下の `row` が数から並べる）
 * - **道は格で幅を決める。** 大通り 160・路地 84（G-135）。地区と地区は大通りでつなぐ。東西の大通りは3本（北・南・浜の遊歩道）、
 *   南北の大通りは街の東西の2本。山すそと旧市街の裏通りは路地
 * - **機能ごとの地区**（G-136）: まん中は街（クリスマスツリーの広場を、北の5軒と南の4軒が囲む）。北の大通りの西が料理
 *   （売店・レシピ屋と、向かいの市場・かまどの広場）、東が園芸（種の小屋と畑）。南の大通りの西がペット（着せ替えの家・ペット屋・
 *   動物病院）、浜の遊歩道のまん中がおつかい（鶏小屋と桟橋）。名所は地区を持たず、山すそ・川・旧市街・浜に混ぜる（G-84）
 * - **空き地を残さない**（G-137）: 建物・道・広場・畑・予定地・水辺のどれでもない所は森（`woods`）にし、木は道具が置く
 * - **川は北の山の滝つぼから南へ下り、南西で西へ折れて海へ。** 橋は3本（山すその丸木橋と北の大通りの町の橋が初日から、
 *   銅像の橋は予定地で、建つと料理の地区から川の西へ渡れる）
 *
 * ## 数の出どころ
 *
 * 建物の背は G-130 の帯（家・施設 270〜330、名所 300〜600）から、絵の形に合わせて1軒ずつ決めた。足元の幅は、その背で描いた
 * 絵の幅の約 0.9 倍（絵の背と幅の比は目録 `art.json` から。`docs/island-game.md` 17章の絵の細かさの表）。
 * 決まりに合っているかは `node tools/sprites/gamedef.mjs` が数えて表にする。飾り（木・街灯・ベンチ）は同じ道具が
 * 決まりから種つきで置いた（下の `gamedef:decor` の間。手で足さず、`--decor` で置き直す）。
 */

import type { HouseDef, IslandDef, PathDef, PlotSite, PropDef, Rect, RoadGrade, Surface, TerrainKind, XY } from "./types";

/* ---------------------------------------------------------------- 物差し（G-134・G-135） */
/** 大通りと路地の幅 */
const AV = 160;
const AL = 84;
/** 前庭の奥行き（戸口から道のふち） */
const YARD = 40;
/** 同じ通りの隣り合う建物の足元の隙間 */
const GAP = 100;
/** 立つ所は戸口の 34 単位前（前庭の中。道のふちの手前） */
const STAND = 34;

/** 東西の通り（中心の y・幅）の北側に並ぶ建物の戸口の y */
const doorY = (roadY: number, w: number) => roadY - w / 2 - YARD;
/** 左のふち x0 から、幅 ws の建物を隙間 gap で並べたときの、それぞれのまん中の x */
function row(x0: number, ws: number[], gap = GAP): number[] {
  const out: number[] = [];
  let x = x0;
  for (const w of ws) {
    out.push(x + w / 2);
    x += w + gap;
  }
  return out;
}

/* 東西の通り（中心の y） */
const Y_MOUNTAIN = 1150;
const Y_NORTH = 1600;
const Y_LANE = 2030;
const Y_SOUTH = 2450;
const Y_SHORE = 2950;
/* 南北の大通り（中心の x） */
const X_WEST = 2350;
const X_EAST = 4150;

const SQUARE = { x: 3250, y: 1915, rx: 430, ry: 205 } as const;
const SPAWN = { x: 3250, y: 1990 } as const;

/**
 * 家1軒（足元のまん中の x・戸口の y・足元の幅と奥行き・背）。立つ所は戸口の `STAND` 前。
 * 近景の札は戸口の上の軒（`y − 130`）に下げる。`below` の家（住んでる人・やってほしいこと）は戸口の前の立て札
 */
const house = (
  street: string,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  art: string,
  signAnchor: HouseDef["signAnchor"],
  sprite: string,
): HouseDef => ({
  x,
  y,
  h,
  art,
  footprint: { w, d },
  stand: [x, y + STAND],
  signAnchor,
  nearSignAnchorY: signAnchor === "below" ? y + 4 : y - 130,
  sprite,
  street,
});

/** 名所の予定地1つ。絵の鍵は目録の決まりどおり `<id>:plan` / `<id>:built` */
const plot = (
  street: string,
  id: string,
  terrainKind: TerrainKind,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  extra: Partial<PlotSite> = {},
): PlotSite => ({ id, terrainKind, x, y, w, d, h, stand: [x, y + STAND], before: `${id}:plan`, built: `${id}:built`, street, ...extra });

/** 道1本。`kind` はいまの描き手が読む旧欄（石畳は stone、雪と板は dirt） */
const path = (id: string, grade: RoadGrade, surface: Surface, pts: XY[]): PathDef => ({
  id,
  grade,
  surface,
  w: grade === "avenue" ? AV : AL,
  pts,
  kind: surface === "cobble-ochre" || surface === "cobble-grey" ? "stone" : "dirt",
});

/**
 * 飾りの当たりの半径（単位）。木は幹、低い物は足元の広さ。0 は通り抜ける（花・電球の綱とぶどう棚は柱だけが当たる）
 */
export const DECOR_R: Record<string, number> = {
  "tree-fir-snow": 18,
  "tree-fir-lights": 18,
  "tree-birch-snow": 14,
  "tree-poplar-winter": 12,
  "tree-linden-lights": 20,
  "tree-walnut-bare": 22,
  "bush-rosehip": 14,
  "bush-box-snow": 12,
  "flower-hellebore": 0,
  "rock-snow-a": 16,
  "rock-snow-b": 8,
  "lamp-gas-snow": 8,
  "bench-snow": 18,
  "planter-fir": 12,
  "planter-door": 6,
  "pot-fir": 6,
  cheshma: 16,
  "hotwine-barrel": 16,
  "chestnut-cart": 18,
  snowman: 12,
  "firewood-stack": 14,
  "badnjak-bundle": 7,
  "kilim-rail": 18,
  "pepper-rack": 12,
  "pottery-stack": 10,
  "beehive-snow": 9,
  "market-stall-veg": 22,
  "market-stall-dairy-honey": 22,
  "market-stall-bakery": 22,
  "courtyard-well": 18,
  "xmas-chalet-small": 28,
  sled: 10,
  "boat-snow": 22,
  "string-lights-warm": 0,
  "pergola-winter": 0,
  "garden-fountain": 26,
  "spring-tap": 22,
  "adventure-signpost": 8,
};
/** 押したら遊び場へ歩く飾り（市場の屋台） */
const DECOR_SPOT: Record<string, string> = {
  "market-stall-veg": "market",
  "market-stall-dairy-honey": "market",
  "market-stall-bakery": "market",
};

/* ---- gamedef:decor begin（`node tools/sprites/gamedef.mjs --decor` が置き直す。[区, 絵, x, y, 左右反転]） ---- */
const DECOR: [string, string, number, number, 0 | 1][] = [
  ["woods", "tree-poplar-winter", 1662, 209, 0],
  ["woods", "tree-fir-snow", 2058, 216, 0],
  ["woods", "tree-fir-snow", 2688, 208, 1],
  ["woods", "tree-fir-snow", 3306, 220, 0],
  ["woods", "tree-fir-snow", 3440, 177, 1],
  ["woods", "tree-poplar-winter", 3605, 169, 0],
  ["woods", "tree-fir-snow", 3728, 184, 1],
  ["woods", "tree-fir-snow", 1416, 309, 0],
  ["woods", "tree-birch-snow", 1549, 293, 0],
  ["woods", "tree-birch-snow", 1699, 292, 0],
  ["woods", "tree-fir-snow", 1850, 305, 0],
  ["woods", "tree-walnut-bare", 2000, 339, 1],
  ["woods", "tree-fir-snow", 2133, 326, 1],
  ["woods", "tree-fir-snow", 2328, 299, 1],
  ["woods", "tree-fir-snow", 2448, 302, 0],
  ["woods", "tree-fir-snow", 2628, 309, 1],
  ["woods", "tree-fir-snow", 2742, 336, 0],
  ["woods", "tree-fir-snow", 2907, 317, 0],
  ["woods", "tree-fir-snow", 3032, 298, 1],
  ["woods", "tree-fir-snow", 3201, 313, 0],
  ["woods", "tree-fir-snow", 3378, 328, 1],
  ["woods", "tree-fir-snow", 3499, 331, 0],
  ["woods", "tree-fir-snow", 3651, 309, 0],
  ["woods", "tree-fir-snow", 3837, 328, 0],
  ["woods", "tree-birch-snow", 3974, 344, 1],
  ["woods", "tree-birch-snow", 4100, 325, 0],
  ["woods", "tree-poplar-winter", 1157, 461, 0],
  ["woods", "tree-fir-snow", 1321, 473, 1],
  ["woods", "tree-fir-snow", 1457, 436, 1],
  ["woods", "tree-birch-snow", 1646, 425, 1],
  ["woods", "tree-fir-snow", 4184, 444, 1],
  ["woods", "tree-fir-snow", 4311, 456, 0],
  ["woods", "tree-poplar-winter", 817, 593, 0],
  ["woods", "tree-fir-snow", 926, 560, 1],
  ["woods", "tree-walnut-bare", 1110, 583, 0],
  ["woods", "tree-linden-lights", 4424, 565, 0],
  ["woods", "tree-linden-lights", 4570, 606, 1],
  ["woods", "tree-poplar-winter", 4680, 558, 0],
  ["woods", "tree-fir-snow", 595, 733, 1],
  ["woods", "tree-fir-snow", 711, 695, 0],
  ["woods", "tree-fir-snow", 881, 700, 0],
  ["woods", "tree-fir-snow", 1021, 702, 0],
  ["woods", "tree-fir-snow", 4488, 702, 1],
  ["woods", "tree-fir-snow", 4652, 723, 1],
  ["woods", "tree-fir-snow", 4811, 693, 0],
  ["woods", "tree-poplar-winter", 4958, 689, 1],
  ["woods", "tree-poplar-winter", 5102, 733, 0],
  ["woods", "tree-poplar-winter", 327, 847, 1],
  ["woods", "tree-fir-snow", 533, 854, 1],
  ["woods", "tree-fir-snow", 695, 820, 0],
  ["woods", "tree-fir-snow", 818, 832, 1],
  ["woods", "tree-walnut-bare", 958, 810, 1],
  ["woods", "tree-birch-snow", 1136, 833, 0],
  ["woods", "tree-birch-snow", 4122, 851, 1],
  ["woods", "tree-poplar-winter", 4289, 849, 1],
  ["woods", "tree-fir-snow", 4429, 845, 0],
  ["woods", "tree-fir-snow", 4575, 810, 1],
  ["woods", "tree-fir-snow", 4683, 838, 1],
  ["woods", "tree-birch-snow", 4842, 839, 0],
  ["woods", "tree-fir-snow", 5166, 831, 0],
  ["woods", "tree-fir-snow", 5432, 828, 1],
  ["woods", "tree-fir-snow", 277, 975, 1],
  ["woods", "tree-poplar-winter", 1064, 972, 1],
  ["woods", "tree-fir-snow", 1932, 977, 1],
  ["woods", "tree-fir-snow", 2098, 960, 0],
  ["woods", "tree-fir-snow", 2213, 992, 1],
  ["woods", "tree-fir-snow", 2352, 952, 1],
  ["woods", "tree-fir-snow", 4035, 978, 0],
  ["woods", "tree-birch-snow", 4201, 951, 1],
  ["woods", "tree-fir-snow", 5378, 943, 1],
  ["woods", "tree-birch-snow", 5543, 957, 0],
  ["woods", "tree-birch-snow", 5666, 995, 0],
  ["woods", "tree-fir-snow", 333, 1129, 1],
  ["woods", "tree-fir-snow", 5428, 1106, 1],
  ["woods", "tree-birch-snow", 5619, 1094, 0],
  ["woods", "tree-birch-snow", 5784, 1123, 0],
  ["woods", "tree-fir-snow", 414, 1243, 1],
  ["woods", "tree-birch-snow", 581, 1256, 0],
  ["woods", "tree-fir-snow", 1512, 1251, 0],
  ["woods", "tree-fir-snow", 1796, 1229, 0],
  ["woods", "tree-fir-snow", 1956, 1247, 0],
  ["woods", "tree-fir-snow", 2086, 1247, 0],
  ["woods", "tree-fir-snow", 2206, 1250, 0],
  ["woods", "tree-fir-snow", 2545, 1229, 0],
  ["woods", "tree-fir-snow", 2867, 1249, 1],
  ["woods", "tree-fir-snow", 3165, 1232, 1],
  ["woods", "tree-walnut-bare", 4010, 1236, 0],
  ["woods", "tree-fir-snow", 4331, 1238, 0],
  ["woods", "tree-fir-snow", 4495, 1258, 1],
  ["woods", "tree-birch-snow", 4931, 1230, 1],
  ["woods", "tree-birch-snow", 5244, 1236, 0],
  ["woods", "tree-birch-snow", 5371, 1252, 1],
  ["woods", "tree-fir-snow", 5513, 1241, 0],
  ["woods", "tree-birch-snow", 5709, 1199, 1],
  ["woods", "tree-birch-snow", 5960, 1209, 0],
  ["woods", "tree-fir-snow", 1085, 1332, 1],
  ["woods", "tree-fir-snow", 5280, 1340, 1],
  ["woods", "tree-walnut-bare", 5446, 1337, 1],
  ["woods", "tree-linden-lights", 5594, 1386, 0],
  ["woods", "tree-fir-snow", 5739, 1388, 1],
  ["woods", "tree-fir-snow", 5918, 1365, 0],
  ["woods", "tree-fir-snow", 6036, 1332, 0],
  ["woods", "tree-poplar-winter", 302, 1473, 0],
  ["woods", "tree-fir-snow", 5412, 1474, 1],
  ["woods", "tree-birch-snow", 5543, 1491, 0],
  ["woods", "tree-fir-snow", 5830, 1477, 0],
  ["woods", "tree-birch-snow", 5981, 1507, 1],
  ["woods", "tree-poplar-winter", 220, 1611, 0],
  ["woods", "tree-fir-snow", 5478, 1606, 0],
  ["woods", "tree-fir-snow", 5595, 1621, 0],
  ["woods", "tree-walnut-bare", 5770, 1645, 1],
  ["woods", "tree-fir-snow", 5933, 1642, 0],
  ["woods", "tree-poplar-winter", 6083, 1623, 0],
  ["woods", "tree-birch-snow", 317, 1762, 1],
  ["woods", "tree-fir-snow", 451, 1777, 1],
  ["woods", "tree-poplar-winter", 708, 1757, 1],
  ["woods", "tree-walnut-bare", 871, 1772, 1],
  ["woods", "tree-fir-snow", 1345, 1769, 1],
  ["woods", "tree-birch-snow", 1506, 1766, 1],
  ["woods", "tree-fir-lights", 2231, 1777, 0],
  ["woods", "tree-linden-lights", 2554, 1732, 0],
  ["woods", "tree-linden-lights", 2677, 1772, 1],
  ["woods", "tree-fir-snow", 3904, 1760, 0],
  ["woods", "tree-fir-snow", 4803, 1726, 0],
  ["woods", "tree-fir-snow", 5083, 1725, 1],
  ["woods", "tree-linden-lights", 5383, 1737, 1],
  ["woods", "tree-fir-snow", 5678, 1719, 1],
  ["woods", "tree-birch-snow", 5994, 1720, 1],
  ["woods", "tree-fir-snow", 391, 1901, 0],
  ["woods", "tree-walnut-bare", 654, 1908, 0],
  ["woods", "tree-fir-snow", 794, 1876, 0],
  ["woods", "tree-birch-snow", 967, 1905, 1],
  ["woods", "tree-fir-snow", 1430, 1880, 0],
  ["woods", "tree-linden-lights", 1574, 1881, 0],
  ["woods", "tree-birch-snow", 2195, 1876, 1],
  ["woods", "tree-fir-snow", 2467, 1891, 0],
  ["woods", "tree-fir-snow", 2588, 1874, 1],
  ["woods", "tree-fir-lights", 3832, 1865, 0],
  ["woods", "tree-fir-snow", 3982, 1882, 0],
  ["woods", "tree-fir-lights", 4268, 1905, 0],
  ["woods", "tree-birch-snow", 6085, 1881, 1],
  ["woods", "tree-fir-snow", 255, 1989, 1],
  ["woods", "tree-fir-snow", 407, 2021, 0],
  ["woods", "tree-fir-snow", 2557, 2007, 0],
  ["woods", "tree-fir-snow", 2678, 2008, 0],
  ["woods", "tree-fir-snow", 3866, 2022, 1],
  ["woods", "tree-fir-snow", 4032, 1989, 0],
  ["woods", "tree-fir-snow", 328, 2168, 1],
  ["woods", "tree-poplar-winter", 528, 2115, 1],
  ["woods", "tree-birch-snow", 688, 2158, 0],
  ["woods", "tree-birch-snow", 843, 2148, 0],
  ["woods", "tree-walnut-bare", 1892, 2139, 0],
  ["woods", "tree-birch-snow", 2161, 2119, 0],
  ["woods", "tree-birch-snow", 5140, 2115, 0],
  ["woods", "tree-fir-snow", 5310, 2116, 0],
  ["woods", "tree-linden-lights", 5604, 2111, 0],
  ["woods", "tree-birch-snow", 5728, 2121, 0],
  ["woods", "tree-fir-snow", 5909, 2149, 1],
  ["woods", "tree-birch-snow", 6053, 2114, 1],
  ["woods", "tree-birch-snow", 6198, 2133, 0],
  ["woods", "tree-birch-snow", 278, 2264, 1],
  ["woods", "tree-fir-snow", 461, 2240, 0],
  ["woods", "tree-fir-snow", 561, 2294, 0],
  ["woods", "tree-fir-snow", 709, 2258, 0],
  ["woods", "tree-poplar-winter", 898, 2268, 1],
  ["woods", "tree-linden-lights", 1915, 2263, 1],
  ["woods", "tree-fir-snow", 2075, 2283, 0],
  ["woods", "tree-linden-lights", 5853, 2293, 1],
  ["woods", "tree-poplar-winter", 5998, 2268, 1],
  ["woods", "tree-birch-snow", 388, 2386, 1],
  ["woods", "tree-fir-snow", 521, 2395, 1],
  ["woods", "tree-walnut-bare", 688, 2376, 0],
  ["woods", "tree-fir-snow", 804, 2425, 0],
  ["woods", "tree-poplar-winter", 5923, 2378, 1],
  ["woods", "tree-birch-snow", 6048, 2402, 0],
  ["woods", "tree-fir-snow", 463, 2541, 1],
  ["woods", "tree-birch-snow", 571, 2509, 0],
  ["woods", "tree-fir-snow", 711, 2511, 1],
  ["woods", "tree-poplar-winter", 5863, 2544, 1],
  ["woods", "tree-poplar-winter", 335, 2652, 0],
  ["woods", "tree-fir-snow", 514, 2656, 0],
  ["woods", "tree-fir-snow", 648, 2646, 1],
  ["woods", "tree-poplar-winter", 1116, 2683, 0],
  ["woods", "tree-fir-snow", 1236, 2669, 1],
  ["woods", "tree-birch-snow", 2475, 2679, 0],
  ["woods", "tree-linden-lights", 4264, 2639, 1],
  ["woods", "tree-fir-snow", 5320, 2683, 0],
  ["woods", "tree-fir-snow", 5453, 2636, 0],
  ["woods", "tree-birch-snow", 5598, 2636, 0],
  ["woods", "tree-fir-snow", 5767, 2681, 0],
  ["woods", "tree-birch-snow", 1201, 2781, 0],
  ["woods", "tree-fir-snow", 1323, 2779, 0],
  ["woods", "tree-fir-snow", 2506, 2794, 1],
  ["woods", "tree-walnut-bare", 5263, 2793, 1],
  ["woods", "tree-walnut-bare", 5559, 2769, 1],
  ["woods", "tree-birch-snow", 5713, 2778, 0],
  ["woods", "tree-fir-snow", 5428, 2888, 0],
  ["woods", "tree-birch-snow", 5594, 2892, 0],
  ["woods", "tree-poplar-winter", 583, 3035, 0],
  ["woods", "tree-fir-snow", 1199, 3067, 0],
  ["woods", "tree-fir-snow", 1617, 3075, 1],
  ["woods", "tree-linden-lights", 1752, 3075, 1],
  ["woods", "tree-fir-snow", 2385, 3072, 0],
  ["woods", "tree-fir-snow", 2682, 3076, 0],
  ["woods", "tree-fir-snow", 2975, 3068, 0],
  ["woods", "tree-linden-lights", 4056, 3065, 0],
  ["woods", "tree-fir-snow", 4935, 3076, 1],
  ["woods", "tree-poplar-winter", 5397, 3041, 0],
  ["woods", "tree-birch-snow", 5562, 3077, 0],
  ["woods", "tree-poplar-winter", 5701, 3068, 1],
  ["woods", "tree-poplar-winter", 928, 3165, 0],
  ["woods", "tree-fir-snow", 1084, 3178, 1],
  ["woods", "tree-fir-snow", 1273, 3166, 1],
  ["woods", "tree-birch-snow", 1394, 3192, 1],
  ["woods", "tree-fir-snow", 1563, 3200, 0],
  ["woods", "tree-poplar-winter", 1716, 3171, 0],
  ["woods", "tree-fir-snow", 1885, 3156, 0],
  ["woods", "tree-birch-snow", 2484, 3201, 1],
  ["woods", "tree-birch-snow", 2640, 3171, 0],
  ["woods", "tree-walnut-bare", 2746, 3201, 0],
  ["woods", "tree-birch-snow", 2895, 3149, 0],
  ["woods", "tree-linden-lights", 3536, 3152, 0],
  ["woods", "tree-walnut-bare", 3689, 3173, 1],
  ["woods", "tree-fir-snow", 3801, 3186, 1],
  ["woods", "tree-poplar-winter", 3973, 3168, 0],
  ["woods", "tree-poplar-winter", 4118, 3188, 1],
  ["woods", "tree-fir-snow", 4845, 3165, 1],
  ["woods", "tree-birch-snow", 4979, 3169, 1],
  ["woods", "tree-birch-snow", 5172, 3170, 1],
  ["woods", "tree-poplar-winter", 1458, 3297, 0],
  ["woods", "tree-poplar-winter", 1661, 3290, 1],
  ["woods", "tree-poplar-winter", 2833, 3284, 1],
  ["woods", "tree-poplar-winter", 3717, 3301, 0],
  ["woods", "tree-fir-snow", 3902, 3283, 1],
  ["lamps", "lamp-gas-snow", 2670, 1506, 0],
  ["lamps", "lamp-gas-snow", 2920, 1506, 0],
  ["lamps", "lamp-gas-snow", 3700, 1506, 0],
  ["lamps", "lamp-gas-snow", 2450, 2356, 0],
  ["lamps", "lamp-gas-snow", 4050, 2356, 0],
  ["lamps", "lamp-gas-snow", 1345, 1506, 0],
  ["lamps", "lamp-gas-snow", 1920, 1506, 0],
  ["lamps", "lamp-gas-snow", 2225, 1506, 0],
  ["lamps", "lamp-gas-snow", 1165, 2356, 0],
  ["lamps", "lamp-gas-snow", 1825, 2356, 0],
  ["lamps", "lamp-gas-snow", 2583, 2856, 0],
  ["lamps", "lamp-gas-snow", 3070, 2856, 0],
  ["lamps", "lamp-gas-snow", 3971, 2856, 0],
  ["lamps", "lamp-gas-snow", 2510, 1094, 0],
  ["lamps", "lamp-gas-snow", 2933, 1094, 0],
  ["lamps", "lamp-gas-snow", 3615, 1094, 0],
  ["lamps", "lamp-gas-snow", 3990, 1094, 0],
  ["lamps", "lamp-gas-snow", 4285, 1974, 0],
  ["lamps", "lamp-gas-snow", 4810, 1974, 0],
  ["lamps", "lamp-gas-snow", 5162, 1974, 0],
  ["lamps", "lamp-gas-snow", 5566, 1974, 0],
  ["lamps", "lamp-gas-snow", 6061, 1974, 0],
  ["lamps", "lamp-gas-snow", 4285, 2356, 0],
  ["lamps", "lamp-gas-snow", 4672, 2356, 0],
  ["lamps", "lamp-gas-snow", 5178, 2356, 0],
  ["lamps", "lamp-gas-snow", 5681, 2356, 0],
  ["lamps", "lamp-gas-snow", 4285, 1094, 0],
  ["lamps", "lamp-gas-snow", 4928, 1094, 0],
  ["lamps", "lamp-gas-snow", 5353, 1094, 0],
  ["lamps", "lamp-gas-snow", 1319, 2856, 0],
  ["lamps", "lamp-gas-snow", 1674, 2856, 0],
  ["lamps", "lamp-gas-snow", 2235, 2856, 0],
  ["lamps", "lamp-gas-snow", 4265, 2856, 0],
  ["lamps", "lamp-gas-snow", 4770, 2856, 0],
  ["lamps", "lamp-gas-snow", 5223, 2856, 0],
  ["town-square", "lamp-gas-snow", 3026, 1730, 0],
  ["town-square", "lamp-gas-snow", 3474, 1730, 0],
  ["town-square", "bench-snow", 2954, 1816, 0],
  ["town-square", "bench-snow", 3546, 1816, 1],
  ["town-square", "bench-snow", 3546, 2014, 1],
  ["town-square", "bench-snow", 2954, 2014, 0],
  ["town-square", "cheshma", 2940, 1915, 0],
  ["town-square", "chestnut-cart", 3551, 1915, 0],
  ["town-square", "hotwine-barrel", 3159, 1796, 0],
  ["town-square", "snowman", 3121, 2022, 0],
];
/* ---- gamedef:decor end ---- */

/*
 * 遊び場の物（市場の屋台・かまどの広場の井戸とぶどう棚・冒険の入口の道しるべ）。道具の置き場（上の間）の外に、手で置く
 */
const PLAY: [string, string, number, number, 0 | 1][] = [
  ["market", "market-stall-veg", 1795, 1736, 0],
  ["market", "market-stall-dairy-honey", 1869, 1738, 0],
  ["market", "market-stall-bakery", 2079, 1736, 0],
  ["kitchen-courtyard", "courtyard-well", 1935, 2010, 0],
  ["kitchen-courtyard", "pergola-winter", 1935, 1846, 0],
  ["harbor", "adventure-signpost", 3168, 3050, 0],
];

const decor: PropDef[] = [...DECOR, ...PLAY].map(([zone, art, x, y, flip]) => ({
  art,
  x,
  y,
  r: DECOR_R[art] ?? 0,
  zone,
  ...(flip ? { flip: true } : {}),
  ...(DECOR_SPOT[art] ? { spot: DECOR_SPOT[art] } : {}),
}));

/* ---------------------------------------------------------------- 街（9つの入口。G-84・G-136） */
/* 北の5軒（北の大通りに正面）。[幅, 奥行き, 背] は絵の形から（家・施設の背 270〜330） */
const N_ROW = [170, 150, 280, 300, 300];
const [NX1, NX2, NX3, NX4, NX5] = row(2450, N_ROW);
const N_DOOR = doorY(Y_NORTH, AV);
/* 南の4軒（南の大通りに正面。背は広場に向く） */
const S_ROW = [270, 310, 320, 310];
const [SX1, SX2, SX3, SX4] = row(2495, S_ROW);
const S_DOOR = doorY(Y_SOUTH, AV);

const TOWN: IslandDef["town"] = {
  friends: house("town-avenue-n", NX1, N_DOOR, 170, 150, 320, "residents-ohrid-house", "below", "hut-home"),
  streams: house("town-avenue-n", NX2, N_DOOR, 150, 150, 330, "streams-clock-tower", "roof", "tower-studio"),
  map: house("town-avenue-n", NX3, N_DOOR, 280, 200, 330, "walked-countries-han", "roof", "hut-home"),
  kitchen: house("town-avenue-n", NX4, N_DOOR, 300, 190, 300, "cooked-dishes-mehana", "roof", "hut-kitchen"),
  apps: house("town-avenue-n", NX5, N_DOOR, 300, 180, 280, "apps-workshop", "roof", "hut-workshop"),
  legends: house("town-avenue-s", SX1, S_DOOR, 270, 200, 300, "legends-rotunda", "roof", "hall-museum"),
  about: house("town-avenue-s", SX2, S_DOOR, 310, 190, 290, "about-ayato-house", "roof", "hut-ayato"),
  goods: house("town-avenue-s", SX3, S_DOOR, 320, 160, 270, "goods-xmas-chalet", "roof", "hut-workshop"),
  board: house("town-avenue-s", SX4, S_DOOR, 310, 70, 270, "requests-board", "below", "signboard"),
};

/* ---------------------------------------------------------------- 料理の地区（北の大通りの西） */
/* 北側に売店とレシピ屋。向かい（南）に市場の屋台と、その奥のかまどの広場 */
const [STORE_X, RECIPE_X] = row(1390, [480, 210]);
const STORE: HouseDef = house("kitchen-street", STORE_X, N_DOOR, 480, 180, 270, "discount-store", "roof", "hall-museum");
const RECIPE: HouseDef = house("kitchen-street", RECIPE_X, N_DOOR, 210, 160, 300, "recipe-shop", "roof", "hut-ayato");
/**
 * 市場とかまどの広場のまん中の x。売店とレシピ屋の戸口のあいだより 83 東（西の 380 をペットの地区の奥の着せ替えの家に
 * 空ける）。どちらの戸口からも 5 秒以内（G-133）。上の `PLAY` の屋台・井戸・ぶどう棚はこの数に合わせて書いてある
 */
const COOK_X = 1935;

/* ---------------------------------------------------------------- 園芸の地区（北の大通りの東） */
const SEED_X = 4460;
const SEED_SHED: HouseDef = house("garden-street", SEED_X, N_DOOR, 260, 170, 280, "seed-shed", "roof", "hut-workshop");

/* ---------------------------------------------------------------- ペットの地区（南の大通りの西） */
/*
 * 中庭の路地を囲む3軒。ペット屋と動物病院は南の大通りに隣り合って並び（隙間 80）、そのあいだの路地を北へ入った
 * 突き当たりに着せ替えの家が南を向く。3軒を1本の通りに並べると、端の2軒の戸口が 720 単位（6.5 秒）より離れるため
 * （G-133 の地区の中 5 秒）。着せ替えの家の足元は、2軒の足元の奥のふちの 10 北
 */
const PET_LANE_X = 1500;
const PET_X = PET_LANE_X - 40 - 125;
const VET_X = PET_LANE_X + 40 + 120;
const WARD_DOOR = S_DOOR - 170 - 10;
const WARDROBE: HouseDef & { site: string } = { ...house("pet-court", PET_LANE_X, WARD_DOOR, 380, 180, 280, "wardrobe-house", "roof", "hut-workshop"), site: "pet" };
const PET_SHOP: HouseDef & { site: string } = { ...house("pet-street", PET_X, S_DOOR, 250, 170, 280, "pet-shop", "roof", "hut-workshop"), site: "pet" };
const VET: HouseDef = house("pet-street", VET_X, S_DOOR, 240, 170, 280, "vet-clinic", "roof", "hut-workshop");

/* ---------------------------------------------------------------- おつかいの地区（浜の遊歩道のまん中） */
const SHORE_DOOR = doorY(Y_SHORE, AV);
const [XT_X, COOP_X, XB_X] = row(2628, [392, 260, 446]);
const COOP: HouseDef = house("harbor-street", COOP_X, SHORE_DOOR, 260, 170, 280, "chicken-coop", "roof", "hut-workshop");

/* ---------------------------------------------------------------- 名所の通り */
const M_DOOR = doorY(Y_MOUNTAIN, AL);
const [WS_X, MB_X, MC_X] = row(2555, [328, 582, 280]);
const [HF_X, SC_X] = row(4330, [548, 330]);
const LANE_DOOR = doorY(Y_LANE, AL);
const [CS_X, DC_X, CA_X, QL_X] = row(4330, [430, 252, 304, 400]);
const [LB_X, TC_X, OT_X] = row(4330, [292, 406, 408]);
const [FW_X, SD_X] = row(4310, [410, 358]);
const [YS_X, CT_X] = row(1364, [260, 466]);

export const BALKANS: IslandDef = {
  key: "balkans",
  world: { w: 6440, h: 3480 },
  /*
   * 浜の線は 5 度ごとの 72 の半径。南の辺は入り江と岬を交互に置く（岬は y 3380〜3430、入り江は浜の遊歩道の板のふちから
   * 浜の幅ぶん離れた y 3150 前後。おつかいの桟橋は入り江の奥から海へ出る）。まっすぐな帯に見えないようにするため
   */
  shore: {
    cx: 3020,
    cy: 1660,
    squash: 0.54,
    radii: [
      2810, 2855, 2935, 2980, 2925, 2825, 2770, 2780, 2790, 2800, 2870, 3000,
      3070, 3120, 3210, 3260, 3250, 3230, 3220, 3270, 3370, 3420, 3430, 3450,
      3460, 3535, 3665, 3925, 3645, 3745, 3305, 3120, 3245, 3385, 3125, 2750,
      2945, 3215, 3070, 2900, 3015, 3615, 3595, 3650, 3680, 3760, 3625, 3375,
      3240, 3165, 3035, 2960, 2950, 2930, 2920, 2930, 2940, 2950, 3020, 3150,
      3220, 3190, 3130, 3100, 3130, 3180, 3210, 3125, 2975, 2890, 2870, 2830,
    ],
  },
  sand: 80,
  river: {
    points: [
      { x: 1240, y: 980, w: 60 },
      { x: 1228, y: 1150, w: 70 },
      { x: 1205, y: 1350, w: 80 },
      { x: 1172, y: 1600, w: 90 },
      { x: 1140, y: 1850, w: 100 },
      { x: 1085, y: 2050, w: 108 },
      { x: 1040, y: 2300, w: 118 },
      { x: 1010, y: 2520, w: 130 },
      { x: 960, y: 2700, w: 150 },
      { x: 860, y: 2820, w: 170 },
      { x: 700, y: 2860, w: 190 },
      { x: 500, y: 2870, w: 210 },
      { x: 300, y: 2875, w: 230 },
      { x: 60, y: 2880, w: 260 },
    ],
    bank: 18,
    waterfall: { top: [1252, 880], pool: { x: 1240, y: 958, r: 46 } },
  },
  bridges: [
    { id: "north-footbridge", x: 1228, y: Y_MOUNTAIN, ends: [[1150, Y_MOUNTAIN], [1306, Y_MOUNTAIN]], artW: 90, walkW: AL, dayOne: true },
    { id: "town-bridge", x: 1172, y: Y_NORTH, ends: [[1080, Y_NORTH], [1262, Y_NORTH]], artW: 170, walkW: AV, dayOne: true },
    { id: "statue-bridge", x: 1085, y: 1998, ends: [[960, 1998], [1210, 1998]], artW: 100, walkW: AL, dayOne: false, plot: "statue-bridge" },
  ],
  hills: [
    {
      id: "north-mountain",
      kind: "rock-snow-ridge",
      height: 240,
      blocks: true,
      poly: [
        [1300, 880], [1150, 840], [1160, 700], [1260, 560], [1450, 510], [1700, 420], [2000, 380], [2300, 410], [2600, 360], [2900, 380],
        [3200, 345], [3500, 380], [3800, 370], [4100, 420], [4300, 530], [4380, 620], [4300, 800], [4120, 850], [3900, 845], [3600, 850],
        [3300, 845], [3000, 850], [2700, 848], [2400, 855], [2100, 862], [1800, 872], [1500, 880],
      ],
    },
    {
      id: "fortress-knoll",
      kind: "rock-knoll",
      height: 90,
      blocks: false,
      poly: [[420, 1150], [400, 1000], [460, 870], [600, 790], [780, 780], [930, 850], [990, 980], [970, 1140]],
    },
    {
      id: "east-hill",
      kind: "snow-meadow-knoll",
      height: 95,
      blocks: false,
      poly: [[4450, 1060], [4520, 900], [4780, 800], [5100, 810], [5330, 900], [5420, 1060]],
    },
  ],
  slopes: [],
  areas: [
    { id: "town-square", x: SQUARE.x, y: SQUARE.y, rx: SQUARE.rx, ry: SQUARE.ry, surface: "cobble-ochre" },
    { id: "market-square", x: COOK_X, y: 1745, rx: 230, ry: 62, surface: "cobble-grey" },
    { id: "kitchen-courtyard", x: COOK_X, y: 1965, rx: 230, ry: 130, surface: "cobble-grey" },
    { id: "harbor-square", x: COOP_X, y: 3040, rx: 150, ry: 34, surface: "boardwalk" },
  ],
  pond: null,
  hotSpring: null,
  centerpiece: { x: SQUARE.x, y: 1900, w: 124, h: 230, r: 50, art: "xmas-tree-plaza" },
  square: SQUARE,
  spawn: SPAWN,
  town: TOWN,
  recipe: RECIPE,
  /* 市場は料理の地区の通りの南側（売店とレシピ屋の向かい）。屋台は門の口（x COOK_X ± 50）を空けて並べる */
  market: { x: COOK_X, y: 1745, len: 460, w: 124, stand: [COOK_X, 1762], stalls: [[COOK_X - 140, 1736], [COOK_X - 66, 1738], [COOK_X + 144, 1736]], sign: [COOK_X - 202, 1742] },
  /* かまどの広場は市場の奥。立つ所は北の門の内（広場の中ならどこでも札が出る。`REACH_KITCHEN`） */
  kitchen: {
    x: COOK_X,
    y: 1965,
    rx: 230,
    ry: 130,
    gate: [COOK_X, 1838],
    east: [COOK_X + 230, 1965],
    west: [COOK_X - 230, 1965],
    stand: [COOK_X, 1872],
  },
  /* 冒険の入口は鶏小屋の前の浜（遊歩道の南のふち）。桟橋は海へ。乗り物は遊歩道の上を東へ走り去る */
  errand: { x: COOP_X, y: 3045, stand: [COOP_X, 3002], posts: [[COOP_X - 50, 3045], [COOP_X + 50, 3045]], pier: { from: [COOP_X, 3045], to: [COOP_X, 3420], w: AL } },
  plotSites: [
    /* 山すその通り: 白い大階段・湯の館・クッキー屋台（湯の館は山の湯の口） */
    plot("mountain-road", "white-stairs", "slope", WS_X, M_DOOR, 328, 190, 340),
    plot("mountain-road", "mineral-baths", "spring", MB_X, M_DOOR, 582, 190, 320),
    plot("mountain-road", "mountain-cookie-stand", "mountain-shoulder", MC_X, M_DOOR, 280, 150, 280 + 20),
    /* 滝つぼの東の岩棚（マトカ渓谷の船着き場） */
    plot("mountain-road-w", "canyon-boathouse", "lakeside", 1560, M_DOOR, 422, 160, 300),
    /* 川の西: 岩の丘の上の城壁・旧市街のバザール */
    plot("fortress-trail", "hill-fortress", "rock-hilltop", 682, doorY(1202, AL), 488, 200, 330),
    plot("bazaar-street", "spice-market", "bazaar-lane", 682, N_DOOR, 604, 160, 300),
    /* 銅像の橋（川の上。建つと料理の地区から川の西へ渡れる）。通りは橋の板そのもの。札と立つ所は東の岸の小道の上 */
    plot("bridge:statue-bridge", "statue-bridge", "river", 1085, 2062, 408, 100, 300, { bridge: "statue-bridge", stand: [1262, 1925] }),
    /* 川に舫った木の帆船（川が西へ折れた所）。通りは南の岸の船着き場 */
    plot("galleon-quay", "river-galleon", "river", 760, 2940, 502, 110, 320, { stand: [760, 2986], sign: [1030, 2994] }),
    /* 旧市街の裏通り（北の大通りと南の大通りのあいだの路地。島のまん中の高さなので、いちばん東へ長くのばす） */
    plot("oldtown-lane", "cobble-street", "old-town-street", CS_X, LANE_DOOR, 430, 180, 300),
    plot("oldtown-lane", "drip-coffee", "old-town-street", DC_X, LANE_DOOR, 252, 160, 300),
    plot("oldtown-lane", "city-arch", "old-town-street", CA_X, LANE_DOOR, 304, 120, 340),
    plot("oldtown-lane", "queue-diner", "old-town-street", QL_X, LANE_DOOR, 400, 170, 300),
    /* 旧市街の表通り（南の大通りの東） */
    plot("oldtown-street", "light-bookstore", "old-town-street", LB_X, S_DOOR, 292, 180, 340),
    plot("oldtown-street", "terrace-cafe", "old-town-street", TC_X, S_DOOR, 406, 170, 300),
    plot("oldtown-street", "oldtown-terrace", "old-town-street", OT_X, S_DOOR, 408, 170, 300),
    /* 東の丘の原（はちみつ祭り・宇宙カプセル） */
    plot("meadow-road", "honey-fair", "meadow", HF_X, M_DOOR, 548, 180, 300),
    plot("meadow-road", "space-capsule", "hilltop", SC_X, M_DOOR, 330, 190, 320),
    /* 浜の遊歩道（西）: ヨーグルトの店・円柱の劇場 */
    plot("promenade-w", "yogurt-shop", "waterfront-park", YS_X, SHORE_DOOR, 260, 160, 300),
    plot("promenade-w", "column-theatre", "square-facing", CT_X, SHORE_DOOR, 466, 200, 380),
    /* 浜の遊歩道（まん中。鶏小屋の両どなり）: 劇場前の市・スケート場の大きな市 */
    plot("harbor-street", "xmas-market-theatre", "square-facing", XT_X, SHORE_DOOR, 392, 160, 300),
    plot("harbor-street", "xmas-market-big", "beach", XB_X, SHORE_DOOR, 446, 180, 340),
    /* 浜の遊歩道（東）: 観覧車・サルマーレの食堂 */
    plot("promenade-e", "ferris-wheel", "waterfront-park", FW_X, SHORE_DOOR, 410, 200, 480),
    plot("promenade-e", "sarmale-diner", "beach", SD_X, SHORE_DOOR, 358, 160, 300),
  ],
  reservedSites: [],
  reservedFallback: {},
  overflowZones: [],
  wardrobe: WARDROBE,
  petShop: PET_SHOP,
  store: STORE,
  seedShed: SEED_SHED,
  vet: VET,
  coop: COOP,
  /*
   * 島の畑（決定の記録 0066・G-136 の園芸）。種の小屋の東どなり、北の大通りに面する。区画は幅 72・奥行き 45 の木枠の畝を2列
   * （奥に3つ・手前に4つ）、奥の東の1升はかかし。門は南の柵の西の端で、種の小屋の前から歩いて約 3 秒
   */
  farm: {
    box: [4690, 1290, 5130, N_DOOR],
    beds: [[4780, 1440], [4880, 1440], [4980, 1440], [5080, 1440], [4780, 1370], [4880, 1370], [4980, 1370]],
    bed: { w: 72, d: 45 },
    gate: [4740, N_DOOR],
    stand: [4740, N_DOOR + 26],
    scarecrow: [5080, 1368],
  },
  districts: [
    { id: "town", box: [2440, 1170, 4060, 2340], entrance: [SQUARE.x, SQUARE.y], spots: Object.keys(TOWN).map((k) => `town:${k}`) },
    { id: "cooking", box: [1380, 1290, 2190, 2100], entrance: [2230, Y_NORTH], spots: ["store", "recipe", "market", "kitchen"] },
    { id: "garden", box: [4320, 1280, 5140, 1530], entrance: [4270, Y_NORTH], spots: ["seedShed", "farm"] },
    { id: "pet", box: [1210, 1970, 1780, 2370], entrance: [2230, Y_SOUTH], spots: ["wardrobe", "petshop", "vet"] },
    { id: "errand", box: [3110, 2650, 3390, 3330], entrance: [3430, 2870], spots: ["coop", "errand"] },
  ],
  woods: [],
  residentsWander: [
    { area: "town-square", x: SQUARE.x, y: 1960, rx: 340, ry: 140, max: 4 },
    { area: "market-square", x: COOK_X, y: 1770, rx: 180, ry: 30, max: 2 },
    { area: "kitchen-courtyard", x: COOK_X, y: 1990, rx: 150, ry: 70, max: 1 },
    { area: "harbor", x: COOP_X, y: Y_SHORE, rx: 300, ry: 40, max: 1 },
    { area: "oldtown-street", x: 4900, y: Y_SOUTH, rx: 400, ry: 40, max: 1 },
    { area: "promenade-e", x: 4900, y: Y_SHORE, rx: 400, ry: 40, max: 1 },
  ],
  far: { box: [280, 240, 6260, 3440], westLean: 0 },
  ground: [],
  blocks: [],
  decor,
  /* ぶどう棚は門の口に柱を立てる。電球の綱も柱だけが当たる */
  posts: { "pergola-winter": [-40, 40], "string-lights-warm": [-42, 42] },
  paths: [
    /* 東西の大通り（北）。川の西はバザール、町の橋を渡って料理の地区・街・園芸の地区 */
    path("bazaar-street", "avenue", "cobble-grey", [[380, Y_NORTH], [1080, Y_NORTH]]),
    path("kitchen-street", "avenue", "cobble-grey", [[1262, Y_NORTH], [X_WEST, Y_NORTH]]),
    path("town-avenue-n", "avenue", "cobble-ochre", [[X_WEST, Y_NORTH], [X_EAST, Y_NORTH]]),
    path("garden-street", "avenue", "packed-snow", [[X_EAST, Y_NORTH], [5250, Y_NORTH]]),
    /* 東西の大通り（南）。ペットの地区・街・旧市街 */
    path("pet-street", "avenue", "cobble-grey", [[1150, Y_SOUTH], [X_WEST, Y_SOUTH]]),
    path("town-avenue-s", "avenue", "cobble-ochre", [[X_WEST, Y_SOUTH], [X_EAST, Y_SOUTH]]),
    path("oldtown-street", "avenue", "cobble-ochre", [[X_EAST, Y_SOUTH], [5700, Y_SOUTH]]),
    /* 浜の遊歩道（東西の大通り）。西・まん中（おつかい）・東 */
    path("promenade-w", "avenue", "boardwalk", [[1180, Y_SHORE], [X_WEST, Y_SHORE]]),
    path("harbor-street", "avenue", "boardwalk", [[X_WEST, Y_SHORE], [X_EAST, Y_SHORE]]),
    path("promenade-e", "avenue", "boardwalk", [[X_EAST, Y_SHORE], [5250, Y_SHORE]]),
    /* 南北の大通り（街の西と東）。山すそから浜まで */
    path("west-avenue", "avenue", "cobble-grey", [[X_WEST, Y_MOUNTAIN], [X_WEST, Y_SHORE]]),
    path("east-avenue", "avenue", "cobble-grey", [[X_EAST, Y_MOUNTAIN], [X_EAST, Y_SHORE]]),
    /* 山すその路地（西・まん中・東） */
    path("mountain-road-w", "alley", "packed-snow", [[1306, Y_MOUNTAIN], [X_WEST, Y_MOUNTAIN]]),
    path("mountain-road", "alley", "packed-snow", [[X_WEST, Y_MOUNTAIN], [X_EAST, Y_MOUNTAIN]]),
    path("meadow-road", "alley", "packed-snow", [[X_EAST, Y_MOUNTAIN], [5340, Y_MOUNTAIN]]),
    /* 川の西の岩の丘の小道（丸木橋から） */
    path("fortress-trail", "alley", "packed-snow", [[640, 1202], [1090, 1202], [1150, Y_MOUNTAIN]]),
    /* 旧市街の裏通り */
    path("oldtown-lane", "alley", "cobble-grey", [[X_EAST, Y_LANE], [QL_X + 240, Y_LANE]]),
    /* 街の路地（広場から北の山すそへ・南の大通りへ。家と家のあいだを抜ける） */
    path("square-north", "alley", "cobble-ochre", [[NX3 + 140 + GAP / 2, Y_MOUNTAIN], [NX3 + 140 + GAP / 2, SQUARE.y - SQUARE.ry + 30]]),
    path("square-sw", "alley", "cobble-ochre", [[SX1 + 135 + GAP / 2, Y_NORTH], [SX1 + 135 + GAP / 2, Y_SOUTH]]),
    path("square-s", "alley", "cobble-ochre", [[SX2 + 155 + GAP / 2, SQUARE.y + SQUARE.ry - 30], [SX2 + 155 + GAP / 2, Y_SOUTH]]),
    path("square-se", "alley", "cobble-ochre", [[SX3 + 160 + GAP / 2, Y_NORTH], [SX3 + 160 + GAP / 2, Y_SOUTH]]),
    /* 南の大通りから浜の遊歩道へ（鶏小屋とスケート場の市のあいだ） */
    path("harbor-lane", "alley", "cobble-grey", [[COOP_X + 130 + GAP / 2, Y_SOUTH], [COOP_X + 130 + GAP / 2, Y_SHORE]]),
    /* 川の東の岸の小道（銅像の橋から北の料理の地区の通りへ）と、川の西の小道 */
    /* 市場から、かまどの広場の北の門へ（ぶどう棚の柱のあいだを抜ける。柱に掛からない幅 70） */
    { id: "kitchen-gate-walk", grade: "alley", surface: "cobble-grey", w: 70, pts: [[COOK_X, 1790], [COOK_X, 1836]], kind: "stone" },
    path("statue-walk-e", "alley", "cobble-grey", [[1210, 1998], [1262, 1940], [1262, Y_NORTH]]),
    /* ペットの地区の中庭の路地（南の大通りから、ペット屋と動物病院のあいだを北へ。突き当たりが着せ替えの家の前庭） */
    { id: "pet-court", grade: "alley", surface: "cobble-grey", w: 70, pts: [[PET_LANE_X, WARD_DOOR + 40 + 35], [PET_LANE_X, Y_SOUTH]], kind: "stone" },
    path("statue-walk-w", "alley", "packed-snow", [[560, 1998], [960, 1998]]),
    path("west-bank-lane", "alley", "packed-snow", [[560, Y_NORTH + AV / 2], [560, 1998]]),
    /* 川の南の岸の船着き場（浜の遊歩道の西の続き） */
    path("galleon-quay", "alley", "boardwalk", [[720, 3020], [1000, 3020], [1180, Y_SHORE]]),
  ],
  /* 戸口の前の雪かきした地（家・施設） */
  yards: [...Object.values(TOWN), RECIPE, STORE, WARDROBE, PET_SHOP].map((h) => ({
    x: h.x,
    y: h.y + 16,
    rx: Math.round(h.footprint.w * 0.42),
    ry: 22,
  })),
  /* 木も `decor` に座標で置く。いまの描き手の散らす数は 0 */
  trees: { seed: 1634, count: 0, small: 0, rocks: 0, kinds: [], smallKinds: [], clear: [] },
  /* 最初の1枚は引き（interaction.md 1.11）。窓は `tools/sprites/gameposter.mjs` が焼くときの範囲 */
  poster: {
    phone: { src: "/game/poster/balkans-phone.webp", x0: 2170, y0: 0, w: 2160, h: 3480, res: 0.5 },
    wide: { src: "/game/poster/balkans-wide.webp", x0: 0, y0: 0, w: 6440, h: 3480, res: 0.36 },
  },
};

/** 足元の矩形（道具と描き手が同じ形を読む） */
export const footRect = (h: { x: number; y: number; footprint: { w: number; d: number } }): Rect => [
  h.x - h.footprint.w / 2,
  h.y - h.footprint.d,
  h.x + h.footprint.w / 2,
  h.y,
];
