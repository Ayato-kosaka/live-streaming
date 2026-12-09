/**
 * **バルカンの島の遊びの定義。** 島ぜんぶの並びを、ここで1回だけ決める（`docs/island-game.md` G-84、決定の記録 0053）。
 *
 * ## 並び（冬のバルカンの旧市街）
 *
 * - **まん中は街。** 大きなクリスマスツリーの立つ黄土の石畳の広場を、9つの入口の家が囲む。降り立つのはツリーの南で、
 *   寄りでツリーの星まで入る。北の列は 配信・歩いた国・作った料理・アプリ、西は住んでる人、東は伝説の企画、
 *   南の弧は あやとのこと・あやとグッズ・やってほしいこと
 * - **遊びの場所は、街から歩いた先。** 川の西岸に市場（スコピエの傘の通り）とハンの中庭（かまどの広場）、
 *   市場の西の続きにレシピ屋、西の浜に冒険の入口。冒険の入口から北へ戻る道がレシピ屋の前に出る（戻り道なしの輪）
 * - **川は山から海へ曲がって流れる。** 北の山の滝つぼから広場の西を南へ下り、南西の海で開く。
 *   橋は3本（山の丸木橋・町の木の橋が初日から、石の橋は予定地。建つと広場 → 市場の近道）
 * - **予定地は名所が本当に在りそうな地形に混ぜる。** 石の橋は川の上、丘の城壁は岩の丘の上、湯の館は山のふもとの湯の口、
 *   観覧車は水辺の公園、光の本屋は旧市街の通り、劇場は庭に面した所、ピラミッドの白い大階段は山の南西の裾
 * - **これからの名所の置き場（空き地）も先に決めておく。** 街歩きの配信1回につき建物の候補が1つ（decisions2 1-11）。
 *   候補ごとに地形の種類で置き場を決め、`reservedSites[].plot` に書いた。`PLOTS` に行が入った日から予定地になる
 *
 * ## 数の出どころ
 *
 * 座標と大きさは、作り直しの並び（`layout.json`。審査で勝った並びに、ほかの案の良い所を継いだ最終の並び）から
 * 数だけを写した（説明の字は写さない。描き手の読み込みに大きな JSON を載せないため）。写し間違いは
 * `node tools/sprites/gamedef.mjs` が `layout.json` と突き合わせて落とす。飾り（木・岩・街灯…）は区ごとの数と決まりから
 * 同じ道具が種つきで置いた（下の `gamedef:decor` の間。手で足さず、道具で置き直す）。
 */

import type { HouseDef, IslandDef, PathDef, PlotSite, PropDef, ReservedSite, Surface, TerrainKind, XY } from "./types";

const SQUARE = { x: 1430, y: 950, rx: 205, ry: 112 } as const;
const SPAWN = { x: 1442, y: 985 } as const;

/**
 * 家1軒。立つ所は戸口の 34 単位前（あやとの足元が戸口の前の石段に乗る距離）。
 * `sprite` はいまの描き手が絵の届くまで読む表紙の島のスプライト（`@deprecated`）
 */
const house = (
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  art: string,
  signAnchor: HouseDef["signAnchor"],
  nearSignAnchorY: number,
  sprite: string,
): HouseDef => ({ x, y, h, art, footprint: { w, d }, stand: [x, y + 34], signAnchor, nearSignAnchorY, sprite });

/** 予定地1つ。絵の鍵は目録（assets.json の manifestKeys）の決まりどおり `<id>:plan` / `<id>:built` */
const plot = (
  id: string,
  terrainKind: TerrainKind,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  stand: XY,
  extra: Partial<PlotSite> = {},
): PlotSite => ({ id, terrainKind, x, y, w, d, h, stand, before: `${id}:plan`, built: `${id}:built`, ...extra });

/** 空き地1つ。建つ前の絵は場所ごとに描き分ける（`lot-r01`〜。届くまでは型の `lot-a`〜`lot-c`） */
const site = (
  id: string,
  terrainKind: TerrainKind,
  x: number,
  y: number,
  w: number,
  d: number,
  hMax: number,
  stand: XY,
  before: string,
  extra: Partial<ReservedSite> = {},
): ReservedSite => ({ id, terrainKind, x, y, w, d, hMax, stand, before, ...extra });

/** 道1本。`kind` はいまの描き手が読む旧欄（石畳は stone、雪と板は dirt） */
const path = (id: string, surface: Surface, w: number, pts: XY[]): PathDef => ({
  id,
  surface,
  w,
  pts,
  kind: surface === "cobble-ochre" || surface === "cobble-grey" ? "stone" : "dirt",
});

/**
 * 飾りの当たりの半径（単位）。木は幹、低い物は足元の広さ。0 は通り抜ける（花・電球の綱とぶどう棚は柱だけが当たる）。
 * 絵の幅（目録 assets.json の world.w）のおよそ 0.3〜0.45
 */
export const DECOR_R: Record<string, number> = {
  "tree-fir-snow": 16,
  "tree-fir-lights": 16,
  "tree-birch-snow": 12,
  "tree-poplar-winter": 10,
  "tree-linden-lights": 18,
  "tree-walnut-bare": 20,
  "bush-rosehip": 14,
  "bush-box-snow": 12,
  "flower-hellebore": 0,
  "rock-snow-a": 16,
  "rock-snow-b": 8,
  "lamp-gas-snow": 7,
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
  ["props", "garden-fountain", 1140, 1530, 0],
  ["props", "spring-tap", 1838, 552, 0],
  ["props", "adventure-signpost", 410, 1066, 0],
  ["town-square", "bench-snow", 1336, 1002, 0],
  ["town-square", "bench-snow", 1264, 946, 1],
  ["town-square", "bench-snow", 1309, 965, 0],
  ["town-square", "chestnut-cart", 1536, 1007, 0],
  ["town-square", "cheshma", 1276, 984, 0],
  ["town-square", "hotwine-barrel", 1570, 930, 1],
  ["town-square", "snowman", 1548, 960, 0],
  ["town-square", "lamp-gas-snow", 1386, 1050, 0],
  ["town-square", "lamp-gas-snow", 1466, 1058, 0],
  ["town-square", "lamp-gas-snow", 1262, 838, 0],
  ["town-square", "lamp-gas-snow", 1270, 921, 0],
  ["town-square", "pot-fir", 1564, 985, 1],
  ["town-square", "pot-fir", 1332, 894, 0],
  ["town-square", "pot-fir", 1528, 900, 1],
  ["town-square", "pot-fir", 1592, 978, 1],
  ["town-square", "string-lights-warm", 1565, 1003, 1],
  ["town-square", "string-lights-warm", 1252, 1002, 0],
  ["town-edges", "tree-fir-lights", 1210, 1020, 1],
  ["town-edges", "tree-fir-lights", 1450, 822, 0],
  ["town-edges", "tree-fir-lights", 1535, 1115, 0],
  ["town-edges", "tree-fir-lights", 1669, 718, 0],
  ["town-edges", "tree-fir-lights", 1827, 1054, 1],
  ["town-edges", "firewood-stack", 1468, 664, 1],
  ["town-edges", "firewood-stack", 1226, 1130, 0],
  ["town-edges", "firewood-stack", 1576, 1108, 1],
  ["town-edges", "bush-box-snow", 1640, 1000, 0],
  ["town-edges", "bush-box-snow", 1185, 1139, 1],
  ["town-edges", "bush-box-snow", 1444, 774, 0],
  ["town-edges", "bush-box-snow", 1811, 975, 0],
  ["town-edges", "bush-box-snow", 1187, 940, 1],
  ["town-edges", "bush-box-snow", 1578, 696, 1],
  ["town-edges", "bush-box-snow", 1543, 697, 0],
  ["town-edges", "bush-box-snow", 1841, 999, 1],
  ["town-edges", "bush-box-snow", 1697, 742, 0],
  ["town-edges", "bush-box-snow", 1414, 720, 1],
  ["town-edges", "planter-fir", 1505, 1077, 1],
  ["town-edges", "planter-fir", 1319, 690, 0],
  ["town-edges", "planter-fir", 1422, 747, 0],
  ["town-edges", "planter-fir", 1472, 1129, 1],
  ["town-edges", "planter-fir", 1060, 1068, 1],
  ["town-edges", "planter-fir", 1196, 1176, 1],
  ["town-edges", "planter-fir", 1612, 697, 1],
  ["town-edges", "planter-fir", 1107, 957, 0],
  ["town-edges", "planter-fir", 1838, 1023, 1],
  ["town-edges", "badnjak-bundle", 1815, 1091, 0],
  ["town-edges", "badnjak-bundle", 1459, 691, 0],
  ["town-edges", "flower-hellebore", 1438, 661, 1],
  ["town-edges", "flower-hellebore", 1631, 1178, 1],
  ["town-edges", "flower-hellebore", 1304, 1068, 1],
  ["town-edges", "flower-hellebore", 1423, 706, 0],
  ["town-edges", "flower-hellebore", 1535, 678, 0],
  ["town-edges", "flower-hellebore", 1656, 1024, 1],
  ["town-edges", "flower-hellebore", 1199, 991, 0],
  ["town-edges", "flower-hellebore", 1087, 934, 0],
  ["boulevard", "tree-linden-lights", 2251, 903, 0],
  ["boulevard", "tree-linden-lights", 2002, 1014, 0],
  ["boulevard", "tree-linden-lights", 2285, 1030, 0],
  ["boulevard", "tree-linden-lights", 2071, 1024, 1],
  ["boulevard", "tree-linden-lights", 2229, 1016, 1],
  ["boulevard", "tree-linden-lights", 2304, 900, 0],
  ["boulevard", "bench-snow", 2175, 1013, 0],
  ["boulevard", "bench-snow", 2051, 880, 0],
  ["boulevard", "planter-fir", 2054, 999, 0],
  ["boulevard", "planter-fir", 2092, 1001, 1],
  ["boulevard", "planter-fir", 1632, 859, 1],
  ["boulevard", "lamp-gas-snow", 1756, 975, 0],
  ["boulevard", "lamp-gas-snow", 1886, 977, 0],
  ["boulevard", "lamp-gas-snow", 2020, 898, 0],
  ["bazaar", "market-stall-veg", 652, 846, 0],
  ["bazaar", "market-stall-dairy-honey", 748, 848, 0],
  ["bazaar", "market-stall-bakery", 878, 850, 0],
  ["bazaar", "kilim-rail", 762, 789, 1],
  ["bazaar", "kilim-rail", 658, 791, 0],
  ["bazaar", "pepper-rack", 878, 813, 1],
  ["bazaar", "pottery-stack", 864, 940, 1],
  ["bazaar", "pottery-stack", 788, 939, 1],
  ["bazaar", "beehive-snow", 888, 776, 0],
  ["bazaar", "string-lights-warm", 706, 810, 0],
  ["kitchen-courtyard", "courtyard-well", 640, 1066, 0],
  ["kitchen-courtyard", "kilim-rail", 562, 1143, 1],
  ["kitchen-courtyard", "firewood-stack", 524, 1067, 0],
  ["kitchen-courtyard", "firewood-stack", 717, 1102, 1],
  ["kitchen-courtyard", "badnjak-bundle", 549, 1099, 1],
  ["kitchen-courtyard", "lamp-gas-snow", 690, 1137, 0],
  ["kitchen-courtyard", "lamp-gas-snow", 614, 1187, 0],
  ["kitchen-courtyard", "pergola-winter", 640, 978, 0],
  ["theatre-garden", "xmas-chalet-small", 1052, 1550, 1],
  ["theatre-garden", "xmas-chalet-small", 994, 1442, 1],
  ["theatre-garden", "bench-snow", 1164, 1565, 1],
  ["theatre-garden", "bench-snow", 1103, 1563, 1],
  ["theatre-garden", "tree-fir-lights", 1090, 1520, 1],
  ["theatre-garden", "lamp-gas-snow", 1008, 1532, 0],
  ["theatre-garden", "lamp-gas-snow", 1041, 1445, 1],
  ["waterfront-park", "tree-birch-snow", 1727, 1370, 0],
  ["waterfront-park", "tree-birch-snow", 1738, 1423, 0],
  ["waterfront-park", "tree-birch-snow", 1718, 1404, 1],
  ["waterfront-park", "tree-birch-snow", 1751, 1392, 0],
  ["waterfront-park", "tree-birch-snow", 1680, 1390, 1],
  ["waterfront-park", "tree-birch-snow", 1705, 1383, 0],
  ["waterfront-park", "bench-snow", 1830, 1354, 1],
  ["waterfront-park", "bench-snow", 1635, 1382, 1],
  ["waterfront-park", "bench-snow", 1781, 1457, 0],
  ["waterfront-park", "snowman", 1773, 1427, 1],
  ["waterfront-park", "sled", 1834, 1407, 1],
  ["waterfront-park", "lamp-gas-snow", 1820, 1388, 1],
  ["waterfront-park", "lamp-gas-snow", 1663, 1366, 0],
  ["waterfront-park", "lamp-gas-snow", 1741, 1455, 0],
  ["waterfront-park", "string-lights-warm", 1814, 1470, 0],
  ["riverbanks", "boat-snow", 755, 1307, 0],
  ["riverbanks", "boat-snow", 1085, 684, 0],
  ["riverbanks", "rock-snow-a", 1123, 472, 1],
  ["riverbanks", "rock-snow-b", 1076, 789, 0],
  ["riverbanks", "rock-snow-a", 1008, 470, 0],
  ["riverbanks", "rock-snow-b", 799, 1270, 0],
  ["riverbanks", "rock-snow-a", 986, 1396, 0],
  ["riverbanks", "rock-snow-b", 946, 1466, 1],
  ["riverbanks", "rock-snow-a", 1090, 720, 0],
  ["riverbanks", "rock-snow-b", 1118, 620, 1],
  ["riverbanks", "bush-rosehip", 1100, 638, 0],
  ["riverbanks", "bush-rosehip", 942, 1503, 0],
  ["riverbanks", "bush-rosehip", 1081, 810, 0],
  ["riverbanks", "bush-rosehip", 722, 1344, 0],
  ["riverbanks", "bush-rosehip", 1064, 1257, 1],
  ["riverbanks", "bush-rosehip", 1065, 1104, 1],
  ["riverbanks", "tree-poplar-winter", 1130, 687, 0],
  ["riverbanks", "tree-poplar-winter", 845, 1198, 1],
  ["riverbanks", "tree-poplar-winter", 797, 1294, 0],
  ["riverbanks", "tree-poplar-winter", 873, 1003, 1],
  ["riverbanks", "tree-poplar-winter", 1122, 1154, 1],
  ["riverbanks", "tree-poplar-winter", 1073, 765, 1],
  ["riverbanks", "tree-poplar-winter", 1148, 660, 1],
  ["riverbanks", "tree-poplar-winter", 818, 1244, 0],
  ["riverbanks", "tree-poplar-winter", 968, 482, 0],
  ["riverbanks", "tree-poplar-winter", 1142, 935, 0],
  ["riverbanks", "tree-poplar-winter", 1105, 1172, 1],
  ["riverbanks", "tree-poplar-winter", 897, 717, 0],
  ["north-mountain", "tree-fir-snow", 1940, 408, 1],
  ["north-mountain", "tree-fir-snow", 1448, 386, 1],
  ["north-mountain", "tree-fir-snow", 1521, 403, 0],
  ["north-mountain", "tree-fir-snow", 2027, 365, 0],
  ["north-mountain", "tree-fir-snow", 1168, 410, 1],
  ["north-mountain", "tree-fir-snow", 2002, 406, 1],
  ["north-mountain", "tree-fir-snow", 1979, 337, 0],
  ["north-mountain", "tree-fir-snow", 1488, 340, 0],
  ["north-mountain", "tree-fir-snow", 1454, 362, 1],
  ["north-mountain", "tree-fir-snow", 1147, 369, 1],
  ["north-mountain", "tree-fir-snow", 1898, 394, 1],
  ["north-mountain", "tree-fir-snow", 1487, 419, 0],
  ["north-mountain", "tree-fir-snow", 1126, 399, 1],
  ["north-mountain", "tree-fir-snow", 1536, 363, 0],
  ["north-mountain", "tree-fir-snow", 1912, 364, 1],
  ["north-mountain", "tree-fir-snow", 1609, 397, 0],
  ["north-mountain", "tree-fir-snow", 1077, 409, 1],
  ["north-mountain", "tree-fir-snow", 1504, 381, 0],
  ["north-mountain", "tree-fir-snow", 1072, 368, 1],
  ["north-mountain", "tree-fir-snow", 1558, 389, 1],
  ["north-mountain", "tree-fir-snow", 1578, 368, 1],
  ["north-mountain", "tree-fir-snow", 1979, 382, 0],
  ["north-mountain", "tree-fir-snow", 1105, 354, 0],
  ["north-mountain", "tree-fir-snow", 1036, 393, 1],
  ["north-mountain", "tree-fir-snow", 1903, 340, 1],
  ["north-mountain", "tree-fir-snow", 1189, 388, 0],
  ["north-mountain", "rock-snow-a", 1630, 314, 1],
  ["north-mountain", "rock-snow-b", 1876, 257, 0],
  ["north-mountain", "rock-snow-a", 1410, 241, 0],
  ["north-mountain", "rock-snow-b", 1385, 283, 0],
  ["north-mountain", "rock-snow-a", 1288, 273, 0],
  ["north-mountain", "rock-snow-b", 1785, 237, 1],
  ["north-mountain", "rock-snow-a", 1605, 345, 0],
  ["north-mountain", "rock-snow-b", 1600, 270, 0],
  ["north-mountain", "rock-snow-a", 1553, 310, 1],
  ["north-mountain", "rock-snow-b", 1316, 200, 1],
  ["north-mountain", "rock-snow-a", 1327, 254, 0],
  ["north-mountain", "rock-snow-b", 1803, 329, 0],
  ["north-mountain", "rock-snow-a", 1682, 253, 1],
  ["north-mountain", "rock-snow-b", 1261, 248, 1],
  ["fortress-knoll", "tree-fir-snow", 564, 699, 1],
  ["fortress-knoll", "tree-fir-snow", 546, 575, 1],
  ["fortress-knoll", "tree-fir-snow", 528, 660, 1],
  ["fortress-knoll", "tree-fir-snow", 617, 687, 0],
  ["fortress-knoll", "tree-fir-snow", 639, 717, 1],
  ["fortress-knoll", "tree-fir-snow", 543, 632, 0],
  ["fortress-knoll", "tree-fir-snow", 824, 570, 0],
  ["fortress-knoll", "rock-snow-a", 823, 632, 1],
  ["fortress-knoll", "rock-snow-b", 609, 507, 1],
  ["fortress-knoll", "rock-snow-a", 835, 603, 1],
  ["fortress-knoll", "rock-snow-b", 760, 516, 0],
  ["fortress-knoll", "rock-snow-a", 516, 602, 0],
  ["fortress-knoll", "rock-snow-b", 862, 624, 1],
  ["fortress-knoll", "rock-snow-a", 874, 596, 1],
  ["fortress-knoll", "rock-snow-b", 556, 608, 1],
  ["fortress-knoll", "rock-snow-a", 555, 543, 1],
  ["fortress-knoll", "rock-snow-b", 704, 512, 0],
  ["east-hill-meadow", "tree-birch-snow", 2080, 740, 1],
  ["east-hill-meadow", "tree-birch-snow", 2070, 772, 0],
  ["east-hill-meadow", "tree-birch-snow", 2036, 756, 1],
  ["east-hill-meadow", "tree-birch-snow", 2044, 732, 1],
  ["east-hill-meadow", "tree-birch-snow", 2016, 740, 0],
  ["east-hill-meadow", "tree-birch-snow", 2161, 744, 1],
  ["east-hill-meadow", "tree-birch-snow", 2187, 750, 0],
  ["east-hill-meadow", "tree-birch-snow", 2172, 778, 0],
  ["east-hill-meadow", "tree-birch-snow", 2225, 748, 0],
  ["east-hill-meadow", "tree-birch-snow", 2288, 706, 1],
  ["east-hill-meadow", "tree-birch-snow", 2326, 688, 0],
  ["east-hill-meadow", "tree-birch-snow", 2283, 681, 0],
  ["east-hill-meadow", "tree-walnut-bare", 2240, 711, 1],
  ["east-hill-meadow", "tree-walnut-bare", 2023, 627, 1],
  ["east-hill-meadow", "tree-walnut-bare", 2228, 818, 0],
  ["east-hill-meadow", "tree-fir-snow", 2072, 600, 0],
  ["east-hill-meadow", "tree-fir-snow", 2312, 622, 0],
  ["east-hill-meadow", "tree-fir-snow", 2321, 650, 0],
  ["east-hill-meadow", "tree-fir-snow", 2115, 749, 0],
  ["east-hill-meadow", "tree-fir-snow", 2214, 772, 0],
  ["east-hill-meadow", "tree-fir-snow", 1990, 712, 0],
  ["east-hill-meadow", "bush-rosehip", 2216, 783, 0],
  ["east-hill-meadow", "bush-rosehip", 2095, 789, 1],
  ["east-hill-meadow", "bush-rosehip", 2063, 636, 1],
  ["east-hill-meadow", "bush-rosehip", 2283, 643, 1],
  ["east-hill-meadow", "bush-rosehip", 2134, 780, 0],
  ["west-bank-fields", "tree-walnut-bare", 424, 631, 1],
  ["west-bank-fields", "tree-walnut-bare", 317, 897, 0],
  ["west-bank-fields", "tree-walnut-bare", 416, 980, 1],
  ["west-bank-fields", "tree-walnut-bare", 494, 571, 1],
  ["west-bank-fields", "tree-fir-snow", 433, 684, 1],
  ["west-bank-fields", "tree-fir-snow", 476, 720, 0],
  ["west-bank-fields", "tree-fir-snow", 455, 1003, 0],
  ["west-bank-fields", "tree-fir-snow", 481, 640, 0],
  ["west-bank-fields", "tree-fir-snow", 426, 727, 0],
  ["west-bank-fields", "tree-fir-snow", 339, 811, 1],
  ["west-bank-fields", "bush-rosehip", 495, 677, 1],
  ["west-bank-fields", "bush-rosehip", 297, 861, 1],
  ["west-bank-fields", "bush-rosehip", 402, 657, 1],
  ["west-bank-fields", "bush-rosehip", 483, 925, 1],
  ["west-bank-fields", "firewood-stack", 406, 704, 0],
  ["west-bank-fields", "firewood-stack", 535, 908, 1],
  ["east-woods", "tree-fir-snow", 1981, 1126, 1],
  ["east-woods", "tree-fir-snow", 2041, 1221, 0],
  ["east-woods", "tree-fir-snow", 2104, 1168, 0],
  ["east-woods", "tree-fir-snow", 2077, 1235, 0],
  ["east-woods", "tree-fir-snow", 2016, 1169, 1],
  ["east-woods", "tree-fir-snow", 2136, 1275, 1],
  ["east-woods", "tree-fir-snow", 2079, 1281, 0],
  ["east-woods", "tree-fir-snow", 2007, 1096, 0],
  ["east-woods", "tree-fir-snow", 1997, 1233, 1],
  ["east-woods", "tree-fir-snow", 2234, 1084, 0],
  ["east-woods", "tree-fir-snow", 2035, 1250, 1],
  ["east-woods", "tree-fir-snow", 2069, 1101, 0],
  ["east-woods", "tree-fir-snow", 2203, 1279, 0],
  ["east-woods", "tree-fir-snow", 2343, 1194, 1],
  ["east-woods", "bush-rosehip", 2310, 1249, 1],
  ["east-woods", "bush-rosehip", 2071, 1073, 1],
  ["east-woods", "bush-rosehip", 2178, 1049, 1],
  ["east-woods", "bush-rosehip", 2261, 1282, 1],
  ["east-woods", "firewood-stack", 2055, 1158, 1],
  ["east-woods", "tree-birch-snow", 2045, 1188, 0],
  ["east-woods", "tree-birch-snow", 2308, 1089, 0],
  ["east-woods", "tree-birch-snow", 2078, 1194, 0],
  ["east-woods", "tree-birch-snow", 2199, 1092, 0],
  ["east-woods", "tree-birch-snow", 2032, 1131, 1],
  ["street-lights", "lamp-gas-snow", 1383, 1291, 0],
  ["street-lights", "lamp-gas-snow", 1165, 1181, 0],
  ["street-lights", "lamp-gas-snow", 876, 985, 0],
  ["street-lights", "lamp-gas-snow", 850, 811, 0],
  ["street-lights", "lamp-gas-snow", 902, 697, 1],
  ["street-lights", "lamp-gas-snow", 737, 807, 1],
  ["street-lights", "lamp-gas-snow", 864, 1072, 1],
  ["street-lights", "lamp-gas-snow", 821, 1262, 1],
  ["street-lights", "lamp-gas-snow", 972, 529, 0],
  ["street-lights", "string-lights-warm", 1175, 924, 0],
  ["street-lights", "string-lights-warm", 752, 929, 0],
  ["street-lights", "string-lights-warm", 1338, 1270, 1],
  ["coast", "boat-snow", 1235, 143, 0],
  ["coast", "boat-snow", 262, 901, 1],
  ["coast", "boat-snow", 411, 536, 1],
  ["coast", "rock-snow-a", 1293, 152, 0],
  ["coast", "rock-snow-b", 2408, 1227, 1],
  ["coast", "rock-snow-a", 1110, 171, 1],
  ["coast", "rock-snow-b", 325, 687, 0],
  ["coast", "rock-snow-a", 341, 643, 0],
  ["coast", "rock-snow-b", 290, 683, 1],
  ["coast", "rock-snow-a", 1069, 179, 1],
  ["coast", "rock-snow-b", 315, 667, 0],
  ["coast", "rock-snow-a", 2430, 1182, 0],
  ["coast", "rock-snow-b", 301, 705, 1],
  ["coast", "rock-snow-a", 2510, 788, 0],
  ["coast", "rock-snow-b", 2495, 821, 1],
  ["coast", "rock-snow-a", 2519, 850, 0],
  ["coast", "rock-snow-b", 1022, 197, 1],
  ["coast", "rock-snow-a", 1333, 145, 1],
  ["coast", "rock-snow-b", 1371, 151, 1],
];
/* ---- gamedef:decor end ---- */

/*
 * 近景の作り込みの小物（寄ったときの暮らしの筋）。戸口の左右の鉢、家の脇の街灯・薪・花の箱、市場の通りの壺と樽、
 * かまどの広場の角の薪、住宅の通りのベンチと雪だるま、木の群。道具の置き場（上の間）の外に、手で置く。
 * 置き場は道・家・予定地・空き地・川・立つ所・ほかの飾りと重ならないことを確かめてある（当たりの半径は `DECOR_R`）
 */
const DRESS: [string, string, number, number, 0 | 1][] = [
  ["doorsteps", "planter-door", 1277, 824, 0],
  ["doorsteps", "planter-door", 1357, 824, 1],
  ["doorsteps", "planter-door", 1510, 824, 0],
  ["doorsteps", "planter-door", 1590, 824, 1],
  ["doorsteps", "planter-door", 1684, 875, 0],
  ["doorsteps", "planter-door", 1762, 875, 1],
  ["doorsteps", "planter-door", 1096, 1074, 0],
  ["doorsteps", "planter-door", 1768, 1117, 1],
  ["doorsteps", "planter-door", 1280, 1190, 0],
  ["doorsteps", "planter-door", 1360, 1190, 1],
  ["doorsteps", "planter-door", 1493, 1242, 0],
  ["doorsteps", "planter-door", 1567, 1242, 1],
  ["doorsteps", "lamp-gas-snow", 1405, 836, 0],
  ["doorsteps", "lamp-gas-snow", 1801, 884, 0],
  ["doorsteps", "lamp-gas-snow", 1803, 1125, 0],
  ["doorsteps", "planter-fir", 1478, 1414, 0],
  ["doorsteps", "lamp-gas-snow", 1612, 1418, 0],
  ["market", "pottery-stack", 740, 924, 0],
  ["kitchen", "firewood-stack", 432, 1030, 0],
  ["kitchen", "badnjak-bundle", 852, 1030, 0],
  ["kitchen", "firewood-stack", 836, 1196, 0],
  ["street", "planter-fir", 1290, 1270, 0],
  ["street", "bench-snow", 1336, 1274, 0],
  ["street", "snowman", 1262, 1290, 0],
  ["street", "sled", 1100, 1265, 0],
  ["trees", "tree-fir-snow", 1800, 1180, 0],
  ["trees", "tree-birch-snow", 1826, 1200, 0],
  ["trees", "tree-fir-snow", 1790, 1216, 0],
  ["trees", "tree-fir-snow", 1100, 726, 0],
  ["trees", "bush-box-snow", 1846, 1180, 0],
  ["trees", "snowman", 1858, 1150, 0],
];

/*
 * 北の山の斜面に置いた岩（rock-snow-*）は、足元の影も地面も無く宙に浮いて見えた（第4周・デザインの高）。
 * 山の面は地面の描き手（`ground.ts` の `paintMountain`）が岩の段と雪で描くので、斜面の上の岩は置かない。
 * 裾のモミは残す（裾の林）。道具の置き場（上の間）は道具が置き直すので、ここで外す
 */
const onMountainFace = (zone: string, art: string) => zone === "north-mountain" && art.startsWith("rock-snow");

const decor: PropDef[] = [...DECOR, ...DRESS].filter(([zone, art]) => !onMountainFace(zone, art)).map(([zone, art, x, y, flip]) => ({
  art,
  x,
  y,
  r: DECOR_R[art] ?? 0,
  zone,
  ...(flip ? { flip: true } : {}),
  ...(DECOR_SPOT[art] ? { spot: DECOR_SPOT[art] } : {}),
}));

const TOWN: IslandDef["town"] = {
    map: house(1317, 814, 156, 105, 165, "walked-countries-han", "roof", 694, "hut-home"),
    kitchen: house(1550, 816, 146, 100, 150, "cooked-dishes-mehana", "roof", 696, "hut-kitchen"),
    streams: house(1147, 823, 80, 80, 175, "streams-clock-tower", "roof", 703, "tower-studio"),
    apps: house(1723, 867, 132, 90, 120, "apps-workshop", "roof", 747, "hut-workshop"),
    friends: house(1130, 1066, 100, 90, 158, "residents-ohrid-house", "below", 1070, "hut-home"),
    legends: house(1730, 1109, 124, 118, 148, "legends-rotunda", "roof", 989, "hall-museum"),
    about: house(1320, 1182, 140, 95, 135, "about-ayato-house", "roof", 1062, "hut-ayato"),
    goods: house(1530, 1234, 118, 80, 105, "goods-xmas-chalet", "roof", 1129, "hut-workshop"),
    board: house(1693, 1234, 104, 34, 95, "requests-board", "below", 1238, "signboard"),
};

const RECIPE = house(560, 830, 116, 80, 132, "recipe-shop", "roof", 710, "hut-ayato");
/*
 * 着せ替えの家（decisions2 1-7）。街の外れで、広場から歩いて 5 秒以内の空き地から R14 を選んだ:
 * あやとグッズの小屋（クリスマスの小屋）のすぐ南で、絵の仲間が並ぶ。浜の遊歩道と水辺の公園の入口にも近い
 */
/*
 * ペット屋（決定の記録 0061）。南西の岬の空き地 R03（建物のための空き地で、木も飾りも置かれない）。
 * 着せ替えの家の東どなりは水辺の公園の白樺の林で、建物が木に隠れるので使わない。広場からまっすぐ歩いて4秒ほど。
 * 絵は鍵 pet-shop（届くまでは仮の絵）
 */
const PET_SHOP: HouseDef & { site: string } = {
  ...house(600, 1372, 104, 66, 112, "pet-shop", "roof", 1260, "hut-workshop"),
  site: "R03",
};

const WARDROBE: HouseDef & { site: string } = {
  ...house(1545, 1400, 110, 70, 115, "wardrobe-house", "roof", 1285, "hut-workshop"),
  site: "R14",
};

/*
 * 売店（材料をめやすの値段で売る店。決定 6-2。オーナー 2026-12-09「売店は安売りスーパー風の建物」）。
 * 市場の通り（傘の通り）の北側に、通りへ正面を向けて建てる（市場の通りの南はかまどの広場、東は川で空きが無い）。
 * 正面の戸口の前は屋台を置かず、石畳の口（`aprons` の store-mouth）で通りとつなぐ。立つ所は戸口の前の石畳
 * （前は通りの東の端で、主も屋台の右の川べりに立ち、「市場の裏の建物の横の人」に見えた。第4周・配信の中）
 */
/* 札「売店」は看板の下・入口の上（飾りの綱のあたり）に下げる。前は看板の高さで、看板の丸を隠していた（第3周・配信の中） */
const STORE: HouseDef = { ...house(812, 758, 120, 40, 112, "discount-store", "roof", 694, "hall-museum"), stand: [812, 802] };

export const BALKANS: IslandDef = {
  key: "balkans",
  world: { w: 2700, h: 1800 },
  shore: {
    cx: 1370,
    cy: 900,
    squash: 0.652,
    radii: [1185, 1180, 1165, 1150, 1150, 1160, 1165, 1170, 1175, 1170, 1150, 1130, 1120, 1110, 1090, 1110, 1160, 1150, 1120, 1140, 1150, 1135, 1150, 1175],
  },
  sand: 60,
  river: {
    points: [
      { x: 1064, y: 465, w: 26 },
      { x: 1056, y: 530, w: 30 },
      { x: 1048, y: 595, w: 36 },
      { x: 1020, y: 660, w: 42 },
      { x: 998, y: 730, w: 50 },
      { x: 996, y: 800, w: 58 },
      { x: 1008, y: 860, w: 64 },
      { x: 1014, y: 930, w: 70 },
      { x: 1006, y: 1010, w: 74 },
      { x: 990, y: 1090, w: 78 },
      { x: 976, y: 1170, w: 84 },
      { x: 962, y: 1250, w: 92 },
      { x: 925, y: 1320, w: 104 },
      { x: 868, y: 1390, w: 122 },
      { x: 795, y: 1460, w: 145 },
      { x: 715, y: 1535, w: 175 },
    ],
    bank: 18,
    waterfall: { top: [1082, 372], pool: { x: 1066, y: 448, r: 34 } },
  },
  bridges: [
    { id: "north-footbridge", x: 1055, y: 538, ends: [[1013, 538], [1097, 538]], artW: 40, walkW: 32, dayOne: true },
    { id: "statue-bridge", x: 1010, y: 880, ends: [[940, 880], [1080, 880]], artW: 62, walkW: 54, dayOne: false, plot: "statue-bridge" },
    { id: "town-bridge", x: 971, y: 1200, ends: [[896, 1200], [1046, 1200]], artW: 62, walkW: 54, dayOne: true },
  ],
  hills: [
    { id: "north-mountain", kind: "rock-snow-ridge", height: 170, blocks: true,
      poly: [[1010, 470], [1000, 380], [1060, 300], [1180, 210], [1330, 175], [1480, 215], [1580, 250], [1700, 205], [1860, 215], [1980, 280], [2060, 360], [2040, 440], [1900, 420], [1790, 400], [1600, 410], [1430, 440], [1340, 430], [1170, 420], [1100, 455]] },
    { id: "fortress-knoll", kind: "rock-knoll", height: 120, blocks: true,
      poly: [[500, 640], [530, 560], [610, 505], [720, 495], [820, 530], [880, 600], [860, 680], [780, 720], [650, 725], [545, 700]], open: { top: [[554, 633], [575, 575], [633, 536], [712, 529], [784, 554], [827, 604], [813, 662], [755, 691], [662, 694], [586, 676]], paths: ["fortress-south", "fortress-east"] } },
    { id: "east-hill", kind: "snow-meadow-knoll", height: 95, blocks: false,
      poly: [[1960, 700], [2010, 610], [2120, 560], [2260, 575], [2350, 650], [2330, 740], [2220, 790], [2080, 790]] },
  ],
  slopes: [
    { id: "mountain-sw-apron", on: "north-mountain", from: [1240, 600], to: [1250, 440], rise: 70 },
    { id: "knoll-east-cliff", on: "fortress-knoll", from: [880, 600], to: [820, 560], rise: 120 },
    { id: "knoll-south-ramp", on: "fortress-knoll", from: [680, 860], to: [690, 700], rise: 120 },
    { id: "east-hill-west-slope", on: "east-hill", from: [1960, 700], to: [2180, 650], rise: 95 },
    { id: "riverbank-steps", on: "east bank", from: [1070, 880], to: [1050, 880], rise: 10 },
  ],
  areas: [
    { id: "town-square", x: SQUARE.x, y: SQUARE.y, rx: SQUARE.rx, ry: SQUARE.ry, surface: "cobble-ochre" },
    { id: "bridge-head", x: 905, y: 880, rx: 52, ry: 40, surface: "cobble-grey" },
    { id: "theatre-garden", x: 1140, y: 1486, rx: 150, ry: 58, surface: "snow-lawn" },
    { id: "kitchen-courtyard", x: 640, y: 1110, rx: 222, ry: 120, surface: "cobble-grey" },
    { id: "waterfront-park", x: 1790, y: 1432, rx: 245, ry: 82, surface: "snow-lawn" },
  ],
  pond: { x: 1640, y: 1440, rx: 78, ry: 38 },
  hotSpring: { x: 1838, y: 588, r: 34, tap: [1838, 552] },
  centerpiece: { x: 1430, y: 928, w: 92, h: 170, r: 42, art: "xmas-tree-plaza" },
  square: SQUARE,
  spawn: SPAWN,
  town: TOWN,
  recipe: RECIPE,
  /*
   * 屋台は傘の通り（市場の通り）の北のふちに沿って並べ、売店の戸口の前（x 790〜835）を空ける。
   * 西の屋台は城の丘へ上る雪の道の西（レシピ屋の通りの角）、まん中は戸口の西、東は戸口の東（第4周・配信の中:
   * 前は3つが売店の正面にそろって並び、入口と窓をふさいでいた）。札は西の屋台の脇で、レシピ屋の通りのふちの外
   */
  market: { x: 790, y: 866, len: 250, w: 90, stand: [790, 890], stalls: [[652, 846], [748, 848], [878, 850]], sign: [606, 838] },
  kitchen: {
    x: 640,
    y: 1110,
    rx: 222,
    ry: 120,
    gate: [640, 952],
    east: [845, 1110],
    west: [418, 1110],
    stand: [640, 1118],
    colonnade: [
      { id: "kitchen-colonnade-n-w", foot: [480, 948, 610, 980], h: 70 },
      { id: "kitchen-colonnade-n-e", foot: [670, 948, 760, 980], h: 70 },
    ],
  },
  errand: { x: 330, y: 1100, stand: [330, 1136], posts: [[282, 1100], [378, 1100]], pier: { from: [330, 1136], to: [330, 1290], w: 40 } },
  plotSites: [
    /* 銅像の橋（スコピエ 10-15 の回）。絵は横:縦が約3:1なので、川の幅に合わせて縮める（目録の `k`） */
    plot("statue-bridge", "river", 1010, 910, 150, 60, 55, [1095, 900], { bridge: "statue-bridge" }),
    /* 札は丘のふもと（坂の登り口の西）。右下だと手前の売店の屋根の上に浮く */
    plot("hill-fortress", "rock-hilltop", 690, 660, 220, 130, 160, [690, 700], { sign: [650, 770] }),
    plot("white-stairs", "slope", 1240, 560, 160, 116, 110, [1240, 596]),
    plot("mineral-baths", "spring", 1690, 555, 190, 105, 150, [1700, 590]),
    plot("light-bookstore", "old-town-street", 1945, 885, 140, 100, 165, [1945, 919]),
    plot("ferris-wheel", "waterfront-park", 1965, 1450, 150, 70, 205, [1965, 1484]),
    plot("column-theatre", "square-facing", 1140, 1420, 220, 140, 200, [1140, 1456]),
  ],
  /*
   * 空き地と、建物の候補の置き場（WP-A の決定。候補は stream_catalog の一覧、街歩きの配信1回につき1つ）。
   * 地形の種類（`terrainKind`）が合う空き地へ。合う種類が尽きた候補は `reservedFallback` の順に近い種類へ、
   * それも尽きたら `overflowZones` から区画を切り出した（ドリップコーヒーの店も、絵が届いて置く順に入ったので区画を切り出した）
   */
  reservedSites: [
    /*
     * 川に浮かぶ木の帆船（船の食堂）。河口の手前で、西岸に舫って川の上に浮かべる。立つ所と札は西岸の雪の道の上
     * （船の左。船の絵のうしろに隠れない）。前は西岸の雪の上に置かれ、影の船体を岸の木が貫いていた（第4周・デザインの中）
     */
    site("R01", "river", 832, 1432, 120, 60, 110, [700, 1398], "lot-r01", { plot: "river-galleon", sign: [652, 1438] }),
    /* 空き。スコピエの銅像の橋は、川の上の置き場（`plotSites` の statue-bridge）1つに寄せた（統合 2026-12-09） */
    site("R02", "river", 1000, 720, 110, 50, 60, [940, 700], "lot-r02"),
    /* 空き（灯台の形の名所の置き場） */
    /* ペット屋（決定の記録 0061） */
    site("R03", "sea-cape", 600, 1372, 110, 80, 190, [600, 1406], "lot-r03", { facility: "petshop" }),
    /* 行列の食堂。浜の港の食堂（市場の通りの空きが無いので港へ） */
    site("R04", "harbor", 415, 1250, 100, 66, 140, [400, 1284], "lot-r04", { plot: "queue-diner" }),
    /* スパイスとオリーブの大市場。市場の通りの西の続き（旧市街のバザール） */
    site("R05", "bazaar-lane", 420, 830, 110, 70, 150, [420, 864], "lot-r05", { plot: "spice-market" }),
    /* マトカ渓谷の船着き場。滝つぼの西の岩棚（崖と水） */
    site("R06", "lakeside", 915, 466, 110, 70, 140, [915, 505], "lot-r06", { plot: "canyon-boathouse" }),
    /* ヴォドノ山の中腹のクッキー屋台。山すその岩の棚 */
    site("R07", "mountain-shoulder", 1440, 548, 120, 70, 120, [1440, 590], "lot-r07", { plot: "mountain-cookie-stand" }),
    /* 宇宙カプセルの博物館。東の丘の頂（空に近い見晴らし） */
    site("R08", "hilltop", 2180, 655, 140, 90, 160, [2180, 690], "lot-r08", { plot: "space-capsule" }),
    /* はちみつ祭りの屋台。白樺の原（巣箱が似合う） */
    site("R09", "meadow", 1990, 560, 140, 80, 140, [1985, 600], "lot-r09", { plot: "honey-fair" }),
    /* 並木のテラスカフェ。旧市街の並木の通りの北側 */
    site("R10", "old-town-street", 2140, 900, 130, 90, 170, [2140, 934], "lot-r10", { plot: "terrace-cafe" }),
    /* 劇場前のクリスマスマーケット。劇場の庭に面する */
    site("R11", "square-facing", 1330, 1410, 120, 80, 150, [1330, 1444], "lot-r11", { plot: "xmas-market-theatre" }),
    /* サルマーレの食堂。南東の浜（観覧車のとなり。ブカレストの組） */
    site("R12", "beach", 2130, 1400, 130, 70, 140, [2130, 1434], "lot-r12", { plot: "sarmale-diner" }),
    /* 旧市街の冬のテラス食堂。東の岬の見晴らし（旧市街の空きが無いので） */
    site("R13", "sea-cape", 2420, 985, 100, 80, 190, [2420, 1020], "lot-r13", { plot: "oldtown-terrace" }),
    /* 着せ替えの家（広場から近い、街の外れ。あやとグッズの小屋の南） */
    site("R14", "garden-edge", 1545, 1400, 110, 76, 120, [1545, 1434], "lot-r14", { facility: "wardrobe" }),
    /* 石畳の飲み屋通り。東の林の小道の突き当たり（旧市街の空きが無いので） */
    site("R15", "woodland-edge", 2260, 1200, 110, 80, 150, [2260, 1236], "lot-r15", { plot: "cobble-street" }),
  ],
  reservedFallback: {
    river: ["riverbank"],
    riverbank: ["river", "harbor"],
    "sea-cape": ["harbor", "beach"],
    harbor: ["beach", "sea-cape"],
    beach: ["harbor", "waterfront-park"],
    "old-town-street": ["square-facing", "garden-edge"],
    "square-facing": ["old-town-street", "garden-edge"],
    "garden-edge": ["square-facing", "meadow"],
    hilltop: ["mountain-shoulder", "rock-hilltop"],
    "mountain-shoulder": ["hilltop", "lakeside"],
    lakeside: ["riverbank", "mountain-shoulder"],
    meadow: ["garden-edge", "hilltop", "woodland-edge"],
    "bazaar-lane": ["old-town-street"],
    "woodland-edge": ["meadow", "hilltop"],
  },
  overflowZones: [
    { id: "O1", poly: [[2240, 700], [2380, 700], [2380, 800], [2240, 800]], kinds: ["hilltop", "meadow"],
      /*
       * ドリップコーヒーの店。東の丘の肩（宇宙船のカプセルの東）。前は予備として置き場を持たなかったが、建った絵が届いて
       * 置く順（`PLOTS_DRAWN`）に入ったので、置かれると建設の一覧にだけ出て島のどこにも描かれなかった（第3周・配信の高）
       */
      lot: site("O1", "hilltop", 2310, 790, 110, 60, 150, [2310, 824], "lot-c", { plot: "drip-coffee" }) },
    { id: "O2", poly: [[2100, 450], [2220, 450], [2220, 530], [2100, 530]], kinds: ["meadow", "mountain-shoulder"] },
    { id: "O3", poly: [[1860, 990], [1980, 990], [1980, 1070], [1860, 1070]], kinds: ["old-town-street", "square-facing"],
      /* 凱旋門。旧市街の通りの南側（伝説の企画の東）。空き地が足りないので切り出した */
      lot: site("O3", "old-town-street", 1920, 1050, 110, 60, 150, [1920, 1084], "lot-c", { plot: "city-arch" }) },
    { id: "O4", poly: [[1860, 1170], [1980, 1170], [1980, 1250], [1860, 1250]], kinds: ["garden-edge", "waterfront-park"],
      /* ヨーグルトの店。掲示板の東の芝（公園の北）。空き地が足りないので切り出した */
      lot: site("O4", "garden-edge", 1920, 1230, 110, 60, 120, [1920, 1264], "lot-c", { plot: "yogurt-shop" }) },
    { id: "O5", poly: [[1200, 1520], [1420, 1520], [1420, 1600], [1200, 1600]], kinds: ["beach", "square-facing"],
      /*
       * スケート場の大きなクリスマスマーケット（約90店の市。ソフィアの回「入口から迷いこんだ」）。広場から南の通りを下りきった
       * 突き当たりの浜に、島でいちばん大きい名所の一つとして置く（区画の幅 200・絵の幅 280。劇場前の市の約2.2倍で、湯の館に並ぶ。
       * 絵の縮尺は目録の k 0.22 で、金のツリーは主人公の背の約2倍）。南の通りを下りきると、正面に市が開ける。
       * 足元は浜の歩けるふちまで下げる（絵の上の方はツリーと電球の綱だけなので、うしろの小道を歩く人を隠さない）。
       * 立つ所と札は市の東の脇（絵のうしろに隠れない所）
       * 前は 110×60 の小さな区画で、ツリーが主人公とほぼ同じ背の卓上の模型に見えた（第4周・配信の中）
       */
      lot: site("O5", "square-facing", 1310, 1590, 200, 60, 200, [1504, 1594], "lot-a", { plot: "xmas-market-big", sign: [1498, 1568] }) },
  ],
  wardrobe: WARDROBE,
  petShop: PET_SHOP,
  store: STORE,
  /*
   * 島の畑（決定の記録 0066 表1・表2）。砦の丘の北の岬、滝つぼの西の空き地 R06 の西どなり。7区画の菜園が入る空きは
   * 島でここ1か所だけ。区画は幅 48・奥行き 30 の木枠の畝を2列（奥に4つ・手前に3つ）、手前の右の1升はかかし。
   * 門は柵の東の辺で、門の前から市場まで歩いて 1.7 秒。どの区画が `field-N` かは `layout.ts` の `fieldAt` が門の前に近い順に決める
   */
  farm: {
    box: [620, 398, 846, 492],
    beds: [[812, 438], [758, 484], [758, 438], [704, 484], [704, 438], [650, 484], [650, 438]],
    bed: { w: 48, d: 30 },
    gate: [846, 476],
    stand: [862, 486],
    scarecrow: [812, 484],
  },
  residentsWander: [
    { area: "town-square", x: 1430, y: 960, rx: 175, ry: 90, max: 4 },
    { area: "market-lane", x: 790, y: 880, rx: 120, ry: 30, max: 2 },
    { area: "kitchen-courtyard", x: 640, y: 1120, rx: 150, ry: 70, max: 1 },
    { area: "boulevard", x: 1850, y: 930, rx: 200, ry: 25, max: 1 },
    { area: "waterfront-park", x: 1760, y: 1440, rx: 200, ry: 50, max: 2 },
    { area: "theatre-garden", x: 1140, y: 1490, rx: 120, ry: 40, max: 1 },
  ],
  far: { box: [245, 127, 2535, 1630], westLean: 70 },
  ground: [],
  blocks: [],
  decor,
  /* ぶどう棚は門の回廊の口（幅 60）に柱を立てる。柱の内側が道（幅 46）にかからない ±34 */
  posts: { "pergola-winter": [-34, 34], "string-lights-warm": [-42, 42] },
  paths: [
    path("west-street", "cobble-ochre", 54, [[1268, 880], [1180, 878], [1082, 880]]),
    path("boulevard", "cobble-ochre", 60, [[1631, 929], [1790, 925], [1950, 935], [2120, 955], [2300, 966]]),
    path("south-street", "cobble-ochre", 48, [[1425, 1058], [1424, 1150], [1423, 1260], [1426, 1380], [1430, 1452]]),
    path("lower-street", "cobble-grey", 50, [[1424, 1222], [1300, 1228], [1160, 1222], [1060, 1203], [1046, 1200]]),
    path("nw-lane", "cobble-grey", 32, [[1213, 880], [1213, 800], [1216, 700], [1222, 622], [1240, 596]]),
    path("mountain-foot", "packed-snow", 36, [[1222, 622], [1150, 598], [1097, 538]]),
    path("spring-lane", "cobble-grey", 40, [[1830, 930], [1842, 820], [1838, 700], [1820, 640], [1760, 600], [1700, 590]]),
    path("spring-pool", "cobble-grey", 36, [[1820, 640], [1840, 632]]),
    path("shoulder-path", "packed-snow", 32, [[1240, 596], [1330, 606], [1440, 598]]),
    path("meadow-path", "packed-snow", 38, [[1838, 700], [1960, 655], [2080, 690], [2180, 700]]),
    path("meadow-north", "packed-snow", 34, [[1960, 655], [1985, 600]]),
    path("east-cape-path", "packed-snow", 38, [[2300, 966], [2328, 1022], [2420, 1026]]),
    path("east-lane", "packed-snow", 36, [[2120, 955], [2140, 1080], [2160, 1240], [2260, 1240]]),
    path("promenade", "boardwalk", 50, [[1430, 1452], [1560, 1500], [1760, 1512], [1960, 1500], [2140, 1470]]),
    path("goods-lane", "cobble-ochre", 36, [[1424, 1292], [1530, 1292], [1693, 1292], [1760, 1330], [1790, 1395]]),
    path("friends-lane", "cobble-ochre", 32, [[1290, 1030], [1200, 1082], [1130, 1100], [1080, 1150], [1046, 1200]]),
    path("legends-lane", "cobble-ochre", 32, [[1730, 1143], [1640, 1132], [1575, 1030]]),
    path("theatre-walk", "cobble-grey", 40, [[1425, 1440], [1330, 1455], [1220, 1476], [1140, 1480], [1050, 1478], [985, 1500]]),
    path("wb-riverside", "cobble-grey", 44, [[1013, 538], [968, 620], [940, 700], [925, 790], [905, 880], [918, 960], [905, 1060], [890, 1150], [896, 1200], [868, 1255], [850, 1300]]),
    path("riverside-south", "packed-snow", 38, [[850, 1300], [780, 1365], [680, 1402], [600, 1410]]),
    path("market-lane", "cobble-grey", 90, [[905, 880], [820, 868], [740, 865], [665, 868]]),
    path("recipe-lane", "cobble-grey", 44, [[665, 868], [560, 866], [420, 870]]),
    path("han-lane", "cobble-grey", 46, [[665, 868], [655, 912], [640, 952], [640, 1000]]),
    path("han-east", "cobble-grey", 40, [[845, 1110], [896, 1112]]),
    path("beach-lane", "packed-snow", 42, [[418, 1110], [380, 1135], [330, 1136]]),
    path("gate-north", "packed-snow", 40, [[330, 1136], [335, 1050], [365, 960], [420, 870]]),
    path("fortress-south", "packed-snow", 40, [[700, 866], [700, 790], [690, 700]]),
    path("fortress-east", "packed-snow", 38, [[1013, 538], [940, 590], [880, 650], [800, 708], [690, 700]]),
    path("falls-path", "packed-snow", 34, [[968, 620], [930, 540], [915, 505]]),
    /* 滝つぼの西の小道から畑の門の前へ（決定の記録 0066。layout.json の後に足した道） */
    path("farm-lane", "packed-snow", 34, [[930, 540], [880, 512], [862, 492]]),
  ],
  /* 売店の戸口から傘の通りへ出る石畳の口（塗るだけ。歩く網には入れない） */
  aprons: [path("store-mouth", "cobble-grey", 46, [[812, 764], [812, 830]])],
  /* 戸口の前の雪かきした地（家・レシピ屋・着せ替えの家） */
  yards: [...Object.values(TOWN), RECIPE, WARDROBE].map((h) => ({
    x: h.x,
    y: h.y + 16,
    rx: Math.round(h.footprint.w * 0.42),
    ry: 22,
  })),
  /* 木も `decor` に座標で置く（区ごとの数をそろえるため）。いまの描き手の散らす数は 0 */
  trees: { seed: 1634, count: 0, small: 0, rocks: 0, kinds: [], smallKinds: [], clear: [] },
  /* 最初の1枚は引き（interaction.md 1.11）。スマホは W 360〜430 の引きの視野を覆う窓、広い枠は島の外形＋60 */
  poster: {
    phone: { src: "/game/poster/balkans-phone.webp", x0: 830, y0: 0, w: 1075, h: 1800, res: 0.8 },
    wide: { src: "/game/poster/balkans-wide.webp", x0: 185, y0: 67, w: 2410, h: 1623, res: 0.62 },
  },
};
