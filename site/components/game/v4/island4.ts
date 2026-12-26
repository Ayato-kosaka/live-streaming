/**
 * **島のくらし Ver.4 の島の定義（バルカンの章）。**（`docs/island-game-v4-screens.md` 12章 VU-48〜VU-59）
 *
 * いまの島（`islands/balkans.ts`）を写さず、Ver.4 の島として1から書いた（VU-49）。いまの島と同じなのは、世界の広さ・
 * 岸の形（72 の半径）・砂浜の幅・北の山と岩の丘の外形だけ（島の大きさと岸の形は保つ決まり）。
 *
 * ## 3つの地区（VU-48。境目は x の線でなく、地形と道で見せる）
 *
 * - **旧市街**（北の山すそから西の川までの斜面。プロヴディフ・スコピエのオールド・バザール）: 斜面の等高線に沿って曲がる
 *   細い路地3本（`old-lane-1〜3`。幅 60）を、南北の石段（`steps-*`）がつなぐ段々の家並み。川沿いに市場の通り
 *   （チャルシヤ `bazaar`）と石の橋。市場の通りから川沿いの路地（`river-lane`）が南へ下り、新市街の公園へ抜ける
 * - **境目の広場**（斜面のすそ。ウィーンのリング・ソフィアの旧市街を囲む大通り）: 旧市街を南と東から回る並木の環状の大通り
 *   （`ring`）と、その南に面した広場（ツリー）。広場の北の辺に隊商宿（宿と台所。中庭の口が環状の大通りに開く）、
 *   その東の石段の上に名所写真家の塔（広場を見下ろす）、南の辺のまん中は島の外へ出る大通りが入る口で、口の西に乗り場の
 *   バスターミナル、東に売店（VU-57 の改め。乗り場→宿・宿→売店は歩いて 5 秒）。サイトの入口は広場のまわり
 * - **新市街**（南の平地から海まで。ソフィアの大通り・ブカレストのカレア・ヴィクトリエイ）: 東西の大通り2本（`boulevard`・
 *   `seafront`）と南北の大通り3本の格子に、街区を前庭 40・間 100 で詰める。公園（あずまや）と、その向かいに
 *   大通りのカフェとペットの家、東にショート編集所
 * - **町の外**: 川の西の畑と岩の丘の城、北東の丘の原（養蜂の巣箱）、東の外れの粉ひきの臼と畑、南の海沿いのオリーブの林。
 *   森（木の群）は町の外だけ（VU-54）
 *
 * ## 並べ方（VU-52・VU-53）
 *
 * 建物はどれも南の通りに正面を向ける（絵は南向きの1面）。旧市街は北へ上がる段々の路地ごとに、間隔 0〜30・前庭 0〜20 で
 * 小さな家（背 220〜300）を詰め、足元の線は路地の曲がりに沿わせる。新市街は前庭 40・間隔 100 にそろえ、街区（背 300〜400）を
 * 長く並べる。一般住宅（`homes`）は型と壁の色と左右と小物を、隣どうしで同じ組にならないように種から選ぶ（VU-55）。
 * 決まりに合っているかは `node tools/sprites/gamedef.mjs --def site/components/game/v4/district.ts:ISLAND4` が数える。
 */

import type {
  AreaDef,
  BridgeDef,
  GatherSpotDef,
  HeightBand,
  HillDef,
  HomeDef,
  HouseDef,
  IslandDef,
  PathDef,
  PlotSite,
  PropDef,
  Rect,
  RoadGrade,
  Surface,
  TerrainKind,
  TownRule,
  TownZone,
  XY,
} from "../islands/types";

/* ---------------------------------------------------------------- 物差し */
/** 道の幅（G-135・VU-50）。環状の大通り 170・新市街の大通り 160・南北の大通り 150・路地 84・旧市街の細い路地と石段 60 */
const W_RING = 170;
const W_AV = 160;
const W_AV2 = 150;
const W_ALLEY = 84;
/** 川沿いの大通り（川の土手とカフェのあいだ） */
const W_RIVER = 150;
const W_LANE = 60;
/** 新市街の前庭と間隔（G-134 の幅にそろえる。VU-53） */
const NEW_YARD = 40;
const NEW_GAP = 100;
/** 立つ所は戸口の前（新市街 34・旧市街は路地が細いので 26） */
const STAND_NEW = 34;
const STAND_OLD = 26;
/**
 * **絵に描いてある扉の、建物のまん中からのずれ**（単位。東が正。表に無い建物の扉はまん中）。
 *
 * 施設に入る所（決めるボタンが出る点・行き方の行き先・自動で歩く先）は、いつも絵の扉の前に置く（`stand4`）。前は建物の
 * まん中か、秒の要件に合わせた建物の外の点に置いていて、売店は扉から左上へ 325 離れた歩道（乗り場の主の立つ所の隣）、乗り場も
 * 同じ歩道、ペットの家は 155 東の角が入口だった。建物の前に立っても何も出ない（利用者の付箋 2026-12-22）。
 * 値は書き出した島の絵で測った（倍率2で建物の正面を撮り、扉のまん中を読む）。絵を差し替えたら測り直す
 */
export const DOOR_DX4: Readonly<Record<string, number>> = {
  /* 平屋の西の端の両開きの扉（まん中は待合室の窓） */
  "bus-terminal": -111,
  "pet-shop": 32,
  "recipe-shop": 41,
  "office-studio": -60,
  "shop-skopje-1": -84,
  "shop-skopje-2": -52,
  "tirana-block": -46,
  /* 街の入口の家（鍵は絵） */
  "residents-ohrid-house": -16,
  "cooked-dishes-mehana": -23,
  "apps-workshop": -31,
};
/**
 * 絵の扉の前の立つ所
 * @param id 建物（`DOOR_DX4` の鍵）
 * @param x 建物のまん中
 * @param door 戸口の y
 * @param off 戸口から立つ所まで
 * @return 立つ所
 */
const stand4 = (id: string, x: number, door: number, off: number): XY => [x + (DOOR_DX4[id] ?? 0), door + off];

/** 地区ごとの並べ方の決まり（VU-53）。旧市街は足元の線を路地に沿って揺らしてよい（align を数えない） */
export const TOWN_RULES: Record<TownZone, TownRule> = {
  old: { yard: { min: 0, max: 20, spread: null }, gap: { min: 0, max: 30, spread: null }, align: null },
  new: { yard: { min: 20, max: 60, spread: 4 }, gap: { min: 80, max: 125, spread: 8 }, align: 2 },
};

/** 種つきの乱数（同じ島はいつも同じ並び） */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------- 道の中心（東西の通りの y・南北の通りの x） */
/** 環状の大通り（川の橋のたもとから、旧市街の南のすそを東へ、東で北へ折れて山すその原へ） */
const RING: XY[] = [
  [1700, 2200],
  [1960, 2090],
  [2240, 1935],
  [2480, 1810],
  [2700, 1770],
  [4700, 1770],
  [4930, 1660],
  [5070, 1460],
  [5130, 1210],
  [5148, 976],
];
/** 環状の大通りの北の端の、木を回る車回し（まん中・横の半径・縦の半径）。前は車道が丘の手前の雪の中で丸く切れていた */
const TURN = { x: 5150, y: 865, rx: 80, ry: 66 } as const;
const Y_RING = 1770;
/** 新市街の大通り（東西）。北が島の外へ出る大通り、南が海沿いの大通り */
const Y_BLVD = 2450;
const Y_SEA = 2830;
/** 川沿いの大通りの x（東西の大通りの西の端） */
const WEST_END = 1656;
/** 新市街の東の通り（広場の東の口から東の街区の前へ） */
const Y_EAST = 2100;
/**
 * 南北の大通り（新市街の格子）。西・まん中（広場の南の口から島の外へ出る大通りへ。乗り場と売店がこの口の両わき）・東
 */
const X_B1 = 2520;
const X_B2 = 3420;
const X_B3 = 4880;
/** 旧市街の市場の通り（チャルシヤ） */
const Y_BAZAAR = 1510;
/** 川沿いの路地（市場の通りから旧市街のすそを南へ下り、島の外へ出る大通りを渡って公園へ）の x */
const X_RIVER_LANE = 2120;

/**
 * **斜面の等高線**（旧市街の路地はこれに沿って曲がる。VU-50）。山すその斜面のうねり（幅 1,400 で ±16）と、
 * 西の川へ下がる肩（x 2,350 から西へ最大 34）。3本の路地は同じ等高線を段ごとにずらすので、間の家並みの奥行きはどこでもそろう
 */
const contour = (x: number) => 16 * Math.sin((2 * Math.PI * (x - 1700)) / 1400) + 34 * Math.max(0, (2350 - x) / 650);
/** 等高線の路地（x0〜x1 を 100 ごとに、基準の y から等高線に沿わせる） */
const contourLane = (x0: number, x1: number, base: number): XY[] => {
  const out: XY[] = [];
  for (let x = x0; x < x1; x += 100) out.push([x, Math.round(base + contour(x))]);
  out.push([x1, Math.round(base + contour(x1))]);
  return out;
};
/** 旧市街の路地（下の路地は境目の広場の北、斜面の路地、いちばん高い路地は山すそ） */
const LANE1: XY[] = contourLane(2700, 4990, 1384);
const LANE2: XY[] = contourLane(1640, 5040, 1192);
const LANE3: XY[] = contourLane(1760, 5060, 990);

/** 折れ線の x での y（東西の通り） */
function yAt(pts: readonly XY[], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    if (x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax || 1);
  }
  return pts[pts.length - 1][1];
}

/* ---------------------------------------------------------------- 道 */
const path = (id: string, grade: RoadGrade, surface: Surface, pts: XY[], w: number, zone?: TownZone): PathDef => ({
  id,
  grade,
  surface,
  w,
  pts,
  kind: surface === "packed-snow" || surface === "gravel" || surface === "boardwalk" ? "dirt" : "stone",
  ...(zone ? { zone } : {}),
});

/** 石段（旧市街の南北の路地）。上の路地から下の通りのふちまで */
const steps = (id: string, x: number, top: number, bottom: number): PathDef => path(id, "lane", "steps", [[x, top], [x, bottom]], W_LANE, "old");

/* ---------------------------------------------------------------- 広場（境目の広場） */
/**
 * 広場は環状の大通りの南に面する（北の辺に隊商宿の中庭の口、南の辺のまん中に島の外へ出る大通りが入る口。VU-57）。
 * 南北を詰めて、宿の口から乗り場・売店まで歩いて 5 秒に収める
 */
const SQUARE = { x: 3420, y: 1960, rx: 440, ry: 105 } as const;

/* ---------------------------------------------------------------- 建物の作り手 */
/**
 * 家1軒（入口・施設。絵の鍵は目録）。足元のまん中 x・戸口 y・幅・奥行き・背
 */
const house = (street: string, x: number, y: number, w: number, d: number, h: number, art: string, sign: HouseDef["signAnchor"] = "roof", stand = STAND_NEW): HouseDef => ({
  x,
  y,
  h,
  art,
  footprint: { w, d },
  stand: stand4(art, x, y, stand),
  signAnchor: sign,
  nearSignAnchorY: sign === "below" ? y + 4 : y - 130,
  sprite: "hut-home",
  street,
});
const plot = (street: string, id: string, terrainKind: TerrainKind, x: number, y: number, w: number, d: number, h: number, extra: Partial<PlotSite> = {}): PlotSite => ({
  id,
  terrainKind,
  x,
  y,
  w,
  d,
  h,
  stand: [x, y + (extra.stand ? 0 : STAND_NEW)],
  before: `${id}:plan`,
  built: `${id}:built`,
  street,
  ...extra,
});
/** 型で描く施設の建物（VU-57） */
const facility = (id: string, zone: TownZone, kind: string, street: string, x: number, y: number, w: number, d: number, h: number, band: HeightBand, spot?: string, stand = STAND_NEW): HomeDef => ({
  id,
  role: "facility",
  zone,
  kind,
  x,
  y,
  h,
  footprint: { w, d },
  stand: stand4(id, x, y, stand),
  street,
  band,
  tint: 0,
  ...(spot ? { spot } : {}),
});

/* ---------------------------------------------------------------- 境目の広場（サイトの入口9軒） */
/** 左のふち x0 から、幅 ws を隙間 gap で並べたまん中の x */
function row(x0: number, ws: number[], gap = NEW_GAP): number[] {
  const out: number[] = [];
  let x = x0;
  for (const w of ws) {
    out.push(x + w / 2);
    x += w + gap;
  }
  return out;
}
/** 環状の大通りの北側の戸口 y（北の家並みと隊商宿の中庭の口） */
const N_DOOR = Y_RING - W_RING / 2 - NEW_YARD;
/** 島の外へ出る大通りの北側の戸口 y（南の家並み・乗り場・売店） */
const S_DOOR = Y_BLVD - W_AV / 2 - NEW_YARD;
/** 東の通りの北側の戸口 */
const EAST_DOOR = Y_EAST - W_ALLEY / 2 - NEW_YARD;
/** 広場の西の路地（広場の西の辺から西の南北の大通りへ）の y と、北側の戸口 */
const Y_SQUARE_W = 2110;
const SQW_DOOR = Y_SQUARE_W - W_ALLEY / 2 - NEW_YARD;

/**
 * 北の家並み（環状の大通りの北側。正面は広場へ）。西から 城壁の門の石段・住人の家・隊商宿の中庭・塔の石段・
 * ティラナの塗った集合住宅（飲食店街 s1 の1階）・配信の時計塔・歩いた国の隊商宿
 */
const FRIENDS_X = 2895;
const TIRANA_W = 240;
const [TIRANA_X, STREAMS_X, MAP_X] = row(3610, [TIRANA_W, 150, 280]);
/**
 * 南の家並み（島の外へ出る大通りの北側。背は広場に向く）。広場の南の口（まん中の南北の大通り）の西に乗り場の
 * バスターミナル、東に売店。その外に、伝説の円堂（西）・グッズ・リクエストの板（東）
 */
const TERMINAL_W = 300;
/*
 * 乗り場の絵は横に長い（第3便 I3。幅が背の約2.5倍）ので、区画（`LOT_W4`）の東の縁を南北の大通りの縁にそろえて西へ広げる。
 * 足元（幅 300）は大通りの縁から 60 あけ、名所の予定地との間は新市街の間 100 のまま
 */
const TERMINAL_X = X_B2 - W_AV2 / 2 - 60 - TERMINAL_W / 2;
const STORE_W = 310;
/*
 * 売店の絵は背から決めると幅 534 で、南北の大通りへ西に 75 はみ出し、乗り場の主の立つ所を隠した（受入 2026-12-16）。
 * 足元を細くして（340 → 310）東へ寄せ、区画（`LOT_W4`）を大通りの縁から東どなりの絵の手前までにする。東どなりとの間は 100 のまま
 */
const STORE_X = X_B2 + W_AV2 / 2 + 50 + STORE_W / 2;
const LEGENDS_X = TERMINAL_X - TERMINAL_W / 2 - NEW_GAP - 125;
const [GOODS_X, BOARD_X] = row(STORE_X + STORE_W / 2 + NEW_GAP, [320, 310]);
/**
 * 島に降り立つ所（広場の南の口の西の歩道。バスを降りた所で、広場も建物の背も見える）。乗り場の入口はここではなく、
 * バスターミナルの扉の前（`TERMINAL_STAND`）
 */
const LANDING: XY = [X_B2 - W_AV2 / 2 + 20, 2105];
/** 乗り場の入口（バスターミナルの扉の前） */
const TERMINAL_STAND: XY = stand4("bus-terminal", TERMINAL_X, S_DOOR, STAND_NEW);
/** 東の通りの北側（広場の東の口の外）: 料理の思い出の食堂・アプリの工房 */
const [KITCHEN_X, APPS_X] = row(3960, [300, 300]);

const TOWN: IslandDef["town"] = {
  friends: house("ring", FRIENDS_X, N_DOOR, 170, 150, 320, "residents-ohrid-house", "below"),
  streams: house("ring", STREAMS_X, N_DOOR, 150, 150, 330, "streams-clock-tower"),
  map: house("ring", MAP_X, N_DOOR, 280, 170, 330, "walked-countries-han"),
  kitchen: house("east-street", KITCHEN_X, EAST_DOOR, 300, 140, 300, "cooked-dishes-mehana"),
  apps: house("east-street", APPS_X, EAST_DOOR, 300, 140, 280, "apps-workshop"),
  /* 伝説の円堂の背は 274（前は 300 で、円屋根が北どなり（広場の西の路地）の「あやとのこと」の戸口に立つ主人公の 39% を隠した。
     276 で 0.9% かかり、270 では絵の中くらいの写しが1単位 5.5px を超える。決定の記録 0096） */
  legends: house("boulevard", LEGENDS_X, S_DOOR, 250, 150, 274, "legends-rotunda"),
  about: house("square-w", 2755, SQW_DOOR, 300, 130, 290, "about-ayato-house"),
  goods: house("boulevard", GOODS_X, S_DOOR, 320, 150, 270, "goods-xmas-chalet"),
  board: house("boulevard", BOARD_X, S_DOOR, 310, 70, 270, "requests-board", "below"),
};

/* ---------------------------------------------------------------- 広場の北の辺: 隊商宿（宿と台所。VU-57） */
/** 隊商宿の中庭の口（環状の大通りの北のふち）。中庭をはさんで北に宿の棟 */
const INN_X = 3260;
const INN_DOOR = 1540;
const INN_W = 340;
const INN_D = 100;
const INN_H = 285;
/** 宿の中庭（台所。コンロを並べる）。宿の棟の正面の南。南は環状の大通りへ開く */
const COURT = { x: INN_X, y: 1615, rx: 200, ry: 72 } as const;
/**
 * **中庭のコンロの置き場**（K-70・V-C03-8。`district.ts` の `STOVES4` がこの並び）。中庭の口（宿の立つ所）から近い順に、
 * はじめの1台（K-70 の段1）は口の西わきの前の列、共同クエストで増える台は、口の東わきの前の列・奥の列の西・奥の列の東・中庭の両はしの順。
 * 奥の列は前の列の絵の上のふちより奥に置き、前のコンロの絵が奥に立つ人を隠さない。まん中（口から宿の戸口への通り道）は空ける
 */
const STOVE_SLOTS: XY[] = (
  [
    [-75, 45],
    [75, 45],
    [-80, -35],
    [100, -35],
    [-165, 5],
    [165, 5],
  ] as XY[]
).map(([dx, dy]) => [COURT.x + dx, COURT.y + dy]);
/** はじめから開いているコンロの数（K-70 の段1）。島の絵は、遊ぶ人の段を受けるまでこの数を開いた姿で描く */
const STOVES_OPEN_AT_START = 1;
/** 宿の立つ所は中庭の口（環状の大通りの北の歩道。広場から見える） */
export const INN: HouseDef = { ...house("inn-court", INN_X, INN_DOOR, INN_W, INN_D, INN_H, "han"), stand: [INN_X, 1700] };

/* ---------------------------------------------------------------- 旧市街の市場の通り（チャルシヤ） */
const BAZAAR_X0 = 1720;
const BAZAAR_X1 = 2790;
const BAZAAR_DOOR = Y_BAZAAR - W_ALLEY / 2 - 8;
/** レシピ屋（市場の通りの北側の東のはし。城壁の門の石段の西どなりで、門を下りれば宿の中庭。いまの絵） */
const RECIPE: HouseDef = { ...house("bazaar", 2610, BAZAAR_DOOR, 210, 150, 290, "recipe-shop"), stand: stand4("recipe-shop", 2610, BAZAAR_DOOR, STAND_OLD + 8) };
/** スコピエの1階の店（飲食店街 s2）。市場の通りの北側の西のはし、石段の両わき（石段を上がると浴場の中庭。V-D05-5） */
const SKOPJE_SHOPS: [number, number][] = [
  [1850, 130],
  [2075, 150],
];
/**
 * 料理通りの奥の店（境目の広場の飲食店街＝ティラナの塗った集合住宅の1階の西の店）の前の立つ所（物語の第7話で子猫が待つ所）。
 * 物語の料理通りはティラナの通り（決定の記録 0094 の 5。`district.ts` の `EATS_STORY`）
 */
const EAT_BACK: XY = [TIRANA_X - 55, N_DOOR + STAND_NEW];
/** 市場（屋台は通りの北のふちに並ぶ。立つ所は通りの上） */
const MARKET_X = 2400;
/** 市場の札の x（屋台の並びの西の端と、スコピエの東の店の焼き場のあいだ）と、市場の石の橋の東のたもと（市場の通りの西の端） */
const MARKET_SIGN_X = MARKET_X - 240;
const MARKET_BRIDGE_E = 1752;
/**
 * **市場の通りの南は家を置かず、中庭にする**（決定の記録 0096・`docs/island-design.md` 2章「主人公が立つ所は、手前の物に隠さない」）。
 * 市場の通りの南のふち（1,552）と旧市街のすその路地の北のふち（1,710〜1,740）のあいだは奥行き約 160 しか無く、旧市街の家
 * （背 220〜300）を置くと、屋根が市場の通りの北側の戸口に立つ主人公の下半分と、通りそのものを隠した（受入の撮影 2026-12-16
 * `pc-new-scale-bazaar-w`。焼き場の西の戸口で 62%）。家の並びは種の順を崩さないように組んでから外す（`HOMES`）。中庭の西に
 * 旧市街の休む場所（ベンチ2つと井戸）を置く
 */
const BAZAAR_YARD = { x: 2065, y: 1632, rx: 230, ry: 56 } as const;
/** 旧市街の休む場所（市場の通りの南の中庭の西。スコピエの店の向かいで、飲食店街から歩いてすぐ） */
const REST_OLD_AT: XY = [1950, 1632];

/* ---------------------------------------------------------------- 新市街 */
/** 売店（広場の南の口の東。いまの絵）。扉はまん中 */
const STORE: HouseDef = house("boulevard", STORE_X, S_DOOR, STORE_W, 150, 270, "discount-store");
/** 公園（砂利。あずまや）。島の外へ出る大通りの南、川沿いの路地の続きの小道が抜ける */
const PARK: AreaDef = { id: "park", x: 1990, y: 2640, rx: 290, ry: 100, surface: "gravel" };
/**
 * 公園のあずまや（新市街の休む場所）の x。前は公園のまん中（1990）で、飲食店の並びを西の1軒と東の3軒に割っていた。西のはしへ
 * 寄せて、並びを1本の通りにする（V-D05-10）
 */
const GAZEBO_X = 1816;
const SEA_DOOR = Y_SEA - W_AV / 2 - NEW_YARD;
/** 大通りのカフェ（公園の向かいの西の角）と、ペットの家（公園の北東の角の向かい。川沿いの路地の東の角） */
/*
 * カフェの絵は横に長い（第3便 I3。幅が背の約2倍の2階建て）ので、区画（`LOT_W4`）を川沿いの路地の縁から川沿いの大通りの縁まで広げる。
 * 足元の幅 320 は、ペットの家との間を新市街の間の上限 125 の内に保つ
 */
const CAFE_X = 1923;
/*
 * ペットの家の立つ所は扉の前。前は料理通りから 15 秒の内に入れるために、建物の 155 東の角（扉の見えない歩道）へ寄せていた。
 * 歩く秒より、扉の前に立ったら入れることを先にする（利用者の付箋 2026-12-22。VU-57 の表の秒を改めた）
 */
const PET_X = X_RIVER_LANE + W_LANE / 2 + 10 + 125;
const PET_SHOP: HouseDef & { site: string } = { ...house("boulevard", PET_X, S_DOOR, 250, 160, 280, "pet-shop"), stand: stand4("pet-shop", PET_X, S_DOOR, STAND_NEW), site: "park" };

/**
 * 名所写真家の塔（旧市街のすその段の上。宿の棟とティラナの集合住宅のあいだの石段を上がった所で、広場を見下ろす。VU-57）と
 * 浴場（斜面の路地の西）の x。塔の石段の下（環状の大通りの北の歩道）が境目の広場の休む場所
 */
const TOWER_X = 3550;
const TOWER_W = 100;
/** 塔の戸口の y（石段の上の段）。塔の立つ所は環状の大通りの帯（中心から 190）の外で、旧市街 */
const TOWER_DOOR = 1545;
const HAMMAM_X = 2110;
const HAMMAM_W = 220;
/** 石段の x（市場の通りの西・城壁の門・宿の西・塔・北の家並みのあいだ・東の角・東の端） */
const STEP_X = { w: 1960, gate: 2760, innW: 3020, tower: 3462, mid: 3820, ne: 4560, far: 5020 };

/* ---------------------------------------------------------------- 通りの小さな飲食店（V-D05-10） */
/**
 * **小さな店8軒**（1軒に1つの料理）。島の定義には**閉まった姿**（`<絵>-shut`。同じ輪郭・同じ足元）で建て、開いた姿は近景の
 * 美食家の層が上に重ねる（全景と表紙で、どの店が開いているかを先に言わない）。背は絵の寸法 × 0.1818
 * - 広場の北東のふち（環状の大通りの南。ティラナの店の向かい）に2軒
 * - 市場の通りの南の中庭（旧市街の裏通り）に2軒
 * - 公園に4軒（公園を南北に抜ける小道の、西に2軒・東に2軒。軒を寄せて1本の通りにする。扉の右に寄った店と左に寄った店を、扉どうしが
 *   隣り合わない順に並べる）
 */
type EatShopRow = { id: string; name: string; x: number; /** 絵の扉のまん中の、`x` からの東西のずれ（絵の幅は背から決まる。`gamev4_door_selftest.mjs` が絵と突き合わせる） */ door: number; y: number; h: number; w: number; street: string };
export const EAT_SHOPS_SMALL: readonly EatShopRow[] = [
  { id: "byrek", name: "ティラナのパン屋", x: 3690, door: 20, y: 1888, h: 94.9, w: 84, street: "eats-ring" },
  { id: "gjelltore", name: "大衆食堂ジェルトレ", x: 3790, door: 21, y: 1888, h: 102, w: 84, street: "eats-ring" },
  { id: "doner", name: "ハムザ・ドネル", x: 2082, door: -22, y: 1660, h: 98.9, w: 80, street: "eats-old" },
  { id: "chorba", name: "旧市街の裏通りの食堂", x: 2240, door: -22, y: 1660, h: 94.5, w: 84, street: "eats-old" },
  { id: "mekitsa", name: "揚げパン専門店", x: 1935, door: -28, y: 2632, h: 107.6, w: 84, street: "eats-park" },
  { id: "banitsa", name: "パン屋フレバー", x: 2028, door: 21, y: 2632, h: 95.8, w: 84, street: "eats-park" },
  { id: "musaka", name: "女性市場の食堂", x: 2212, door: -23, y: 2632, h: 100.4, w: 84, street: "eats-park" },
  { id: "papanasi", name: "パパナシの店", x: 2305, door: 23, y: 2632, h: 93.2, w: 84, street: "eats-park" },
];
/** 小さな店の前の、公園の通りの y（あずまやの東から、南北の大通りの歩道まで続く） */
const EATS_PARK_Y = 2672;
/**
 * **屋台の置き場**（飲食店街の外。`back` は通りの奥・坂の上・橋のたもとで、珍しい料理だけが出る）。屋台は出ているあいだだけ
 * 近景に描く。立つ所は足元の 34 手前。手前の屋台は、台所・乗り場・売店・市場・塔のあいだを行き来する道の脇に置く（用事の途中で、
 * たまたま目に入る。252通りの行き来で数えて、1つの屋台を1〜3割が見る。前の置き場は多くが1割に届かなかった）。口の表（`functions/src/game/v4/gourmet.ts` の `CARTS4`）と同じ id
 */
export const EAT_CARTS: readonly { id: string; street: string; at: XY; back?: true }[] = [
  { id: "ring-1", street: "s1", at: [3300, 1920] },
  { id: "ring-2", street: "s1", at: [2060, 1870], back: true },
  { id: "old-1", street: "s2", at: [2220, 1810] },
  { id: "old-2", street: "s2", at: [2500, 1570] },
  { id: "old-3", street: "s2", at: [1480, 2230], back: true },
  { id: "new-1", street: "s3", at: [3420, 2320] },
  { id: "new-2", street: "s3", at: [2640, 2330] },
  { id: "new-3", street: "s3", at: [4340, 2330] },
  { id: "new-4", street: "s3", at: [5300, 2060] },
  { id: "new-5", street: "s3", at: [5400, 1190], back: true },
];
/** 店と屋台の、足元から立つ所まで */
export const EAT_STAND = 34;

/* ---------------------------------------------------------------- 施設の建物（型で描く。VU-57） */
const FACILITIES: HomeDef[] = [
  /* 隊商宿（宿。中庭は正面の南） */
  { ...facility("inn-han", "old", "han", "inn-court", INN_X, INN_DOOR, INN_W, INN_D, INN_H, "facility", "inn"), stand: INN.stand },
  /* 名所写真家の塔（旧市街のすその段の上。背 450〜600・上に開いた展望の階） */
  facility("tower", "old", "tower", "tower-terrace", TOWER_X, TOWER_DOOR, TOWER_W, 90, 540, "tower", "tower", STAND_OLD),
  /* 浴場（斜面の路地）。前庭の中庭は市場の通りの店の背に隠れるので、旧市街の休む場所は市場の通りの南の中庭に置く（決定の記録 0096） */
  facility("hammam", "old", "hammam", "old-lane-2", HAMMAM_X, Math.round(yAt(LANE2, HAMMAM_X) - W_LANE / 2 - 8), HAMMAM_W, 95, 260, "old", "rest-oldtown", STAND_OLD),
  /* スコピエの1階の店（飲食店街 s2）。東の店の背は 250（前は 260 で、屋根が北どなりの浴場の戸口に立つ主人公の足にかかった。決定の記録 0096） */
  ...SKOPJE_SHOPS.map(([x, w], i) => facility(`shop-skopje-${i + 1}`, "old", `shop-old-${i + 1}`, "bazaar", x, BAZAAR_DOOR, w, 110, 240 + i * 10, "old", i ? `eat:oldtown:${i + 1}` : "eat:oldtown", STAND_OLD + 8)),
  /* ティラナの塗った集合住宅（飲食店街 s1 の1階。環状の大通りの北側、塔の石段の東どなり） */
  facility("tirana-block", "new", "tirana-block", "ring", TIRANA_X, N_DOOR, TIRANA_W, 160, 330, "new", "eat:ring"),
  /* ショート編集所（新市街の大通りの事務所の1階）。東の南北の大通りの東どなり */
  facility("office-studio", "new", "office-studio", "boulevard", X_B3 + W_AV2 / 2 + 50 + 130, S_DOOR, 260, 150, 340, "new", "seedShed"),
  /* 大通りのカフェ（飲食店街 s3。ソフィアとブカレスト）。公園の向かい（休む場所のあずまやから歩いてすぐ。V-D05-5） */
  facility("cafe-block", "new", "cafe-block", "boulevard", CAFE_X, S_DOOR, 320, 110, 350, "new", "eat:newtown"),
  /* バスターミナル（乗り場）。立つ所は扉の前 */
  { ...facility("bus-terminal", "new", "bus-terminal", "boulevard", TERMINAL_X, S_DOOR, TERMINAL_W, 150, 300, "facility", "busstop"), stand: TERMINAL_STAND },
  /* 公園のあずまや（休む場所） */
  facility("gazebo", "new", "gazebo", "park-path", GAZEBO_X, PARK.y - 10, 130, 70, 190, "pavilion", "rest-newtown", 44),
  /* 通りの小さな飲食店（閉まった姿で建てる） */
  ...EAT_SHOPS_SMALL.map((r) => facility(`eat-${r.id}`, "old", `eat-${r.id}-shut`, r.street, r.x, r.y, r.w, 38, r.h, "stand", `eat:${r.id}`, EAT_STAND)),
];

/**
 * **施設の区画の幅**（施設の id → 描く絵の幅の上限。単位。施設の建物は `HomeDef.id`、売店は描き手の家の id）。描き手は絵を定義の背（`h`）に合わせて縮めるので（`art.ts` の
 * `town4Art`）、絵の縦横の比が目録の注文より横に長いと、区画からはみ出して隣の建物と通りに重なる（第3便 I3 の描き直しで、
 * カフェは 737・乗り場は 776 に広がり、川沿いの路地とペットの家・南北の大通りと売店に重なった。2026-12-16）。
 * ここに在る施設は、絵の幅がこの幅を超えるとき、この幅に収まるまで縮める（背が低くなる）。区画は、両どなりの建物と通りの縁のあいだ。
 * 絵の幅が区画に収まるかは `functions/selftest/game_v4_district_selftest.mjs` が数える
 */
export const LOT_W4: Readonly<Record<string, number>> = {
  /* 川沿いの大通りの縁から川沿いの路地の縁まで */
  "cafe-block": 322,
  /* 名所の予定地の足元の東の縁の 45 東から、南北の大通りの縁の 5 手前まで（絵の左右の透明な余白も道に掛けない） */
  "bus-terminal": 410,
  /* 公園のまん中から、川沿いの路地の続きの砂利の小道の縁まで */
  gazebo: 170,
  /* 売店（家。描き手の家の id）。南北の大通りの縁から、東どなりのクリスマスの小屋の絵の手前まで */
  store: 400,
};

/* ---------------------------------------------------------------- 名所の予定地（G-84。地区の街の形に合わせて置き直した） */
const L3D = (x: number) => Math.round(yAt(LANE3, x) - W_LANE / 2 - 8);
const L2D = (x: number) => Math.round(yAt(LANE2, x) - W_LANE / 2 - 8);
const L1D = (x: number) => Math.round(yAt(LANE1, x) - W_LANE / 2 - 8);
/**
 * 旧市街の石段の x と、その石段が抜ける家並み（路地の北側の列）。石段は上の路地で終わるので、上の路地の北側は切らない
 */
const STAIRS: { x: number; lanes: ("old-lane-1" | "old-lane-2" | "old-lane-3" | "bazaar")[] }[] = [
  { x: STEP_X.w, lanes: ["old-lane-2", "bazaar"] },
  { x: STEP_X.gate, lanes: ["old-lane-2", "old-lane-1"] },
  { x: STEP_X.innW, lanes: [] },
  { x: STEP_X.mid, lanes: ["old-lane-2", "old-lane-1"] },
  { x: STEP_X.ne, lanes: ["old-lane-2", "old-lane-1"] },
  { x: STEP_X.far, lanes: ["old-lane-1"] },
];
/** 路地ごとの東西のはし */
const LANE_SPAN: Record<"old-lane-1" | "old-lane-2" | "old-lane-3", [number, number]> = {
  "old-lane-3": [1770, 5040],
  "old-lane-2": [1745, 5000],
  "old-lane-1": [2730, 4975],
};
type OldLane = keyof typeof LANE_SPAN;
const laneDoor = (lane: OldLane, x: number) => (lane === "old-lane-1" ? L1D(x) : lane === "old-lane-2" ? L2D(x) : L3D(x));
/** 石段の幅の切れ目（石段の両わきに 8 の間） */
const stairCut = (x: number): [number, number] => [x - W_LANE / 2 - 8, x + W_LANE / 2 + 8];
/**
 * 路地の空いた区間に名所を、望む x（`near`）のいちばん近くに詰める（旧市街の間隔 12）
 * @param lane 路地
 * @param taken 先に決まった建物の幅（施設）
 * @param wants 名所（id・地形・幅・背・望む x）
 */
/** 名所の両わきの間（旧市街の間隔 0〜30 の中） */
const PACK_GAP = 10;
function packLane(lane: OldLane, taken: [number, number][], wants: [string, TerrainKind, number, number, number][]): PlotSite[] {
  let free = freeSpans(LANE_SPAN[lane][0], LANE_SPAN[lane][1], [...STAIRS.filter((st) => st.lanes.includes(lane)).map((st) => stairCut(st.x)), ...taken], 1);
  const out: PlotSite[] = [];
  for (const [id, kind, w, h, near] of wants) {
    let best: { x: number; i: number } | null = null;
    free.forEach(([a, b], i) => {
      if (b - a < w + 2 * PACK_GAP) return;
      const x = Math.min(Math.max(near, a + PACK_GAP + w / 2), b - PACK_GAP - w / 2);
      if (!best || Math.abs(x - near) < Math.abs(best.x - near)) best = { x, i };
    });
    if (!best) throw new Error(`${lane} に ${id}（幅 ${w}）の置き場が無い`);
    const { x, i } = best as { x: number; i: number };
    const y = laneDoor(lane, x);
    out.push(plot(lane, id, kind, Math.round(x), y, w, 90, h, { stand: [Math.round(x), y + STAND_OLD] }));
    const [a, b] = free[i];
    free = [...free.slice(0, i), [a, x - w / 2 - PACK_GAP] as [number, number], [x + w / 2 + PACK_GAP, b] as [number, number], ...free.slice(i + 1)].filter(([p, q]) => q - p > 0);
  }
  return out;
}
const hammamCut: [number, number] = [HAMMAM_X - HAMMAM_W / 2 - 10, HAMMAM_X + HAMMAM_W / 2 + 10];
const OLD_PLOTS: PlotSite[] = [
  /* いちばん高い路地（山すそ）: 滝つぼの船着き場・白い大階段・クッキー屋台・湯の館 */
  ...packLane("old-lane-3", [], [
    ["canyon-boathouse", "lakeside", 380, 300, 2000],
    ["white-stairs", "slope", 300, 340, 2450],
    ["mountain-cookie-stand", "mountain-shoulder", 330, 300, 2900],
    ["mineral-baths", "spring", 520, 320, 4650],
  ]),
  /* 斜面の路地: 香辛料の市・石畳の通り・コーヒー・門・行列の食堂・光の本屋 */
  ...packLane("old-lane-2", [hammamCut], [
    ["spice-market", "bazaar-lane", 520, 300, 2150],
    ["cobble-street", "old-town-street", 380, 300, 2900],
    ["drip-coffee", "old-town-street", 230, 300, 3300],
    ["city-arch", "old-town-street", 280, 340, 3650],
    ["queue-diner", "old-town-street", 330, 300, 4200],
    ["light-bookstore", "old-town-street", 270, 340, 4600],
  ]),
  /* 下の路地（境目の広場の北）: テラスのカフェ・ヨーグルトの店・テラス */
  ...packLane("old-lane-1", [], [
    ["terrace-cafe", "old-town-street", 380, 300, 3850],
    ["yogurt-shop", "old-town-street", 300, 300, 4300],
    ["oldtown-terrace", "old-town-street", 330, 300, 3150],
  ]),
];
/* 滝つぼの船着き場の立つ所は、区画の真ん中から西へ 40（真南の路地の浴場の屋根の端が、真ん中に立つ主人公の足元にかかった。決定の記録 0096） */
const BOATHOUSE_STAND_DX = -40;
const PLOT_SITES: PlotSite[] = [
  ...OLD_PLOTS.map((p) => (p.id === "canyon-boathouse" ? { ...p, stand: [p.stand[0] + BOATHOUSE_STAND_DX, p.stand[1]] as XY } : p)),
  /* 川の西: 岩の丘の城。川: 銅像の橋（公園の西から畑へ渡る）・川に舫った帆船 */
  plot("fortress-trail", "hill-fortress", "rock-hilltop", 700, 1170, 470, 200, 330),
  plot("bridge:statue-bridge", "statue-bridge", "river", 1300, 2705, 360, 100, 300, { bridge: "statue-bridge", stand: [1530, 2645] }),
  plot("galleon-quay", "river-galleon", "river", 760, 2940, 480, 110, 320, { stand: [760, 2986], sign: [1020, 2994] }),
  /* 海沿いの大通り: 円柱の劇場・観覧車・劇場前の市・スケート場の大きな市 */
  /* 円柱の劇場の背は 355（前は 380 で、屋根の端が北の大通りの伝説の円堂の戸口に立つ主人公の頭にかかった。決定の記録 0096） */
  plot("seafront", "column-theatre", "square-facing", X_B1 + W_AV2 / 2 + 60 + 210, SEA_DOOR, 420, 170, 346),
  /* 売店・グッズの店の扉の前（この並びの北）に立つ人を隠さないよう、背の低い2つの市を西、いちばん背の高い観覧車を東の外れに
     置く（前は観覧車が売店の真南で、売店の入口を扉の前へ移すと輪が足元に掛かった。2026-12-22） */
  plot("seafront", "xmas-market-big", "beach", X_B2 + W_AV2 / 2 + 30 + 210, SEA_DOOR, 420, 170, 340),
  plot("seafront", "xmas-market-theatre", "square-facing", X_B2 + W_AV2 / 2 + 30 + 420 + NEW_GAP + 180, SEA_DOOR, 360, 160, 300),
  plot("seafront", "ferris-wheel", "waterfront-park", X_B3 + W_AV2 / 2 + 60 + 295, SEA_DOOR, 390, 170, 480),
  /* 新市街の東の通り: サルマーレの食堂（ブカレストの大通りの食堂） */
  plot("east-street", "sarmale-diner", "old-town-street", X_B3 + W_AV2 / 2 + 60 + 165, EAST_DOOR, 330, 150, 300),
  /* 北東の丘の原: はちみつ祭り・宇宙カプセル */
  plot("meadow-road", "honey-fair", "meadow", 5480, 1150 - W_ALLEY / 2 - NEW_YARD, 500, 180, 300),
  plot("meadow-road", "space-capsule", "hilltop", 5980, 1150 - W_ALLEY / 2 - NEW_YARD, 300, 190, 320),
];

/* ---------------------------------------------------------------- 道の表 */
/** 塔の石段の下（環状の大通りの北の歩道）の y */
const RING_N = Y_RING - W_RING / 2 + 6;
const PATHS: PathDef[] = [
  /* 境目: 環状の大通り（並木・車道と歩道） */
  path("ring", "avenue", "asphalt", RING, W_RING, "new"),
  /* 新市街の東西の大通り（北は島の外へ出る大通り。広場の南の口から南北の大通りで入る） */
  path("boulevard", "avenue", "asphalt", [[WEST_END + 12, Y_BLVD], [5700, Y_BLVD]], W_AV, "new"),
  path("seafront", "avenue", "asphalt", [[1790, Y_SEA], [5560, Y_SEA]], W_AV, "new"),
  /*
   * 川沿いの大通り（町の橋のたもとから南へ、島の外へ出る大通りを渡って海沿いの大通りへ）と、東の外れで2本の大通りをつなぐ曲がり角、
   * 環状の大通りの北の端の車回し。前は大通りの5つの端が何も無い雪の中で丸く切れ、橋を東へ渡ると正面がカフェの裏だった（第3周）。
   * 車道の端は、必ずほかの車道に付ける（`site/selftest/gamev4_town_selftest.mjs`）
   */
  path("riverside", "avenue", "asphalt", [RING[0], [1682, 2250], [1662, 2360], [WEST_END, 2500], [WEST_END, 2640], [1668, 2732], [1698, 2788], [1742, 2821], [1790, Y_SEA]], W_RIVER, "new"),
  path("east-bend", "avenue", "asphalt", [[5700, Y_BLVD], [5765, 2462], [5800, 2510], [5805, 2600], [5780, 2710], [5712, 2790], [5640, 2822], [5560, Y_SEA]], W_AV, "new"),
  path("ring-turn", "alley", "asphalt", Array.from({ length: 13 }, (_, i): XY => [Math.round(TURN.x + TURN.rx * Math.sin((i / 6) * Math.PI)), Math.round(TURN.y + TURN.ry * Math.cos((i / 6) * Math.PI))]), W_ALLEY, "new"),
  /* 新市街の東の通り（広場の東の口から東の街区の前へ、東の外れの畑と粉ひきの臼まで） */
  path("east-street", "alley", "sidewalk", [[SQUARE.x + SQUARE.rx - 30, SQUARE.y + 30], [3940, Y_EAST], [5820, Y_EAST]], W_ALLEY, "new"),
  /* 広場の西の路地（広場の西の辺から西の南北の大通りへ） */
  path("square-w", "alley", "sidewalk", [[X_B1, Y_SQUARE_W], [2930, Y_SQUARE_W], [SQUARE.x - SQUARE.rx + 30, SQUARE.y + 35]], W_ALLEY, "new"),
  /* 南北の大通り（西は環状の大通りから海へ。まん中は広場の南の口から。東は環状の大通りの東の角から） */
  path("avenue-w", "avenue", "asphalt", [[X_B1, Math.round(yAt(RING, X_B1))], [X_B1, Y_SEA]], W_AV2, "new"),
  /* まん中の大通りは島の外へ出る大通りで終わり、そこから広場までは人の歩く石畳（広場の南の口）。前は車道が広場まで入り、
     島に降りて最初に見えるのが灰色の車道だった（レビュー 2026-12-22） */
  path("square-mouth", "avenue", "cobble-ochre", [[X_B2, SQUARE.y + 190], [X_B2, Y_BLVD - W_AV / 2]], W_AV2, "new"),
  path("avenue-c", "avenue", "asphalt", [[X_B2, Y_BLVD], [X_B2, Y_SEA]], W_AV2, "new"),
  path("avenue-e", "avenue", "asphalt", [[X_B3, 1700], [X_B3, Y_SEA]], W_AV2, "new"),
  /* 旧市街: 市場の通り・3本の路地（等高線に沿って曲がる） */
  path("bazaar", "alley", "cobble-rough", [[1590, Y_BAZAAR], [BAZAAR_X1, Y_BAZAAR]], W_ALLEY, "old"),
  path("old-lane-2", "lane", "cobble-rough", LANE2, W_LANE, "old"),
  /* 西の端は川の土手の手前で止める（端の丸みが土手に乗っていた） */
  path("old-lane-3", "lane", "cobble-rough", [[1802, Math.round(yAt(LANE3, 1802))], ...LANE3.slice(1)], W_LANE, "old"),
  path("old-lane-1", "lane", "cobble-rough", LANE1, W_LANE, "old"),
  /* 石段: 市場の通り → 路地 → いちばん高い路地。環状の大通りの北の家並みのあいだからも上がる */
  steps("steps-w", STEP_X.w, yAt(LANE3, STEP_X.w), Y_BAZAAR),
  steps("steps-gate", STEP_X.gate, yAt(LANE3, STEP_X.gate), yAt(RING, STEP_X.gate) - W_RING / 2 + 6),
  steps("steps-inn-w", STEP_X.innW, yAt(LANE1, STEP_X.innW), RING_N),
  steps("steps-tower", STEP_X.tower, yAt(LANE1, STEP_X.tower), RING_N),
  steps("steps-mid", STEP_X.mid, yAt(LANE3, STEP_X.mid), yAt(LANE1, STEP_X.mid)),
  steps("steps-ne", STEP_X.ne, yAt(LANE3, STEP_X.ne), RING_N),
  /* 塔の前の段（塔の石段の中ほどから東へ。広場を見下ろす） */
  path("tower-terrace", "lane", "cobble-rough", [[STEP_X.tower, TOWER_DOOR + 35], [TOWER_X + 60, TOWER_DOOR + 35]], W_LANE, "old"),
  steps("steps-far-e", STEP_X.far, yAt(LANE2, STEP_X.far), yAt(RING, STEP_X.far) - 30),
  /* 宿の戸口の前（中庭の北のふち）と、中庭の口から環状の大通りへ */
  path("inn-court", "lane", "cobble-rough", [[COURT.x - 40, INN_DOOR + 35], [COURT.x + 40, INN_DOOR + 35]], W_LANE, "old"),
  path("inn-gate", "lane", "cobble-rough", [[COURT.x, INN_DOOR + 35], [COURT.x, RING_N]], W_LANE, "old"),
  /* 旧市街のすそ: 川沿いの路地（市場の通りから南へ。環状の大通りと島の外へ出る大通りを渡り、公園の小道へ続く）と、
     市場の通りの西の橋のたもとから川沿いを下りて川沿いの路地へ出るすその路地 */
  /* 市場の通りの南の中庭では、裏通りの2軒の店のあいだへ少し東に寄る */
  path("river-lane", "lane", "cobble-rough", [[X_RIVER_LANE, Y_BAZAAR], [X_RIVER_LANE + 38, 1602], [X_RIVER_LANE + 38, 1690], [X_RIVER_LANE, 1770], [X_RIVER_LANE, Y_BLVD]], W_LANE, "old"),
  path("old-lane-0", "lane", "cobble-rough", [[1770, Y_BAZAAR + 30], [1790, 1740], [X_RIVER_LANE, 1770], [2330, yAt(RING, 2330) - W_RING / 2 + 6]], W_LANE, "old"),
  /* 町の外: 川の西の畑の道（環状の大通りの橋から北の城の丘へ・南の帆船の船着き場へ） */
  path("west-road", "alley", "packed-snow", [[1450, 2200], [1150, 2140]], W_ALLEY),
  path("fortress-trail", "lane", "packed-snow", [[700, 1240], [1000, 1220], [1606, 1205]], W_LANE),
  path("galleon-quay", "alley", "boardwalk", [[730, 3020], [1000, 3020], [1240, 2950], [1420, 2880], [1700, Y_SEA]], W_ALLEY),
  path("field-lane", "alley", "packed-snow", [[1150, 2140], [1110, 2470], [1150, 2578]], W_ALLEY),
  /* 銅像の橋の東のたもとから公園へ */
  path("statue-walk", "alley", "gravel", [[1486, 2640], [PARK.x - PARK.rx + 20, 2660]], W_ALLEY, "new"),
  /* 町の外: 北東の丘の原の道（環状の大通りの北の端から東へ） */
  path("meadow-road", "alley", "packed-snow", [[5140, 1150], [6040, 1150]], W_ALLEY),
  /* 海沿いの大通りの南の歩道のふちがオリーブの林（浜の小道は置かない。大通りの南の歩道から揺する） */

  /* 公園の小道（砂利。川沿いの路地の続きで、島の外へ出る大通りから海沿いの大通りへ。あずまやの前を東西に） */
  path("park-walk", "alley", "gravel", [[X_RIVER_LANE, Y_BLVD + W_AV / 2 - 4], [X_RIVER_LANE, Y_SEA - W_AV / 2 + 4]], 76, "new"),
  /* あずまやの前から、飲食店の通りへ入る道 */
  path("park-path", "alley", "gravel", [[GAZEBO_X - 56, EATS_PARK_Y + 14], [1890, EATS_PARK_Y + 14]], 70, "new"),
  /* 小さな飲食店の前の細い道（広場の北東のふち・市場の通りの南の中庭・公園の小道の両わき。
     並べ方は旧市街の決まり〈前庭 0〜20・間 0〜30〉で、軒を寄せて並べる） */
  path("eats-ring", "lane", "cobble-ochre", [[3640, 1926], [3840, 1926]], W_LANE, "old"),
  path("eats-old", "lane", "cobble-rough", [[2036, 1700], [2290, 1700]], W_LANE, "old"),
  /* 公園の飲食店の通り（あずまやの東から、南北の大通りの歩道まで。店の前は石畳にして、公園の砂利と見分ける） */
  path("eats-park", "lane", "cobble-ochre", [[1890, EATS_PARK_Y], [X_B1 - W_AV2 / 2 + 4, EATS_PARK_Y]], W_LANE, "old"),
];

/* ---------------------------------------------------------------- 面（広場・中庭・小さな広場） */
const AREAS: AreaDef[] = [
  { id: "town-square", x: SQUARE.x, y: SQUARE.y, rx: SQUARE.rx, ry: SQUARE.ry, surface: "cobble-ochre" },
  { id: "kitchen-courtyard", x: COURT.x, y: COURT.y, rx: COURT.rx, ry: COURT.ry, surface: "cobble-rough" },
  /* 境目の広場の休む場所（塔の石段の下の東の小さな前庭。ティラナの店の西どなりで、広場を見下ろす） */
  { id: "rest-ring", x: TOWER_X, y: 1650, rx: 55, ry: 26, surface: "sidewalk" },
  /*
   * 旧市街の休む場所（市場の通りの南の中庭の西）。前は浴場の前の中庭（斜面の路地の南）で、市場の通りの店の背に 99.9% 隠れていた
   * （決定の記録 0096）。市場の通りの南の中庭（家を置かない）も同じ石の面
   */
  { id: "rest-oldtown", x: REST_OLD_AT[0], y: REST_OLD_AT[1], rx: 95, ry: 32, surface: "cobble-rough" },
  { id: "bazaar-yard", ...BAZAAR_YARD, surface: "cobble-rough" },
  /* 旧市街の小さな広場（石段と路地の出会う所） */
  { id: "old-square-w", x: 2650, y: Math.round(yAt(LANE2, 2650) + 62), rx: 86, ry: 38, surface: "cobble-rough" },
  { id: "old-square-c", x: STEP_X.mid, y: Math.round(yAt(LANE2, STEP_X.mid) + 64), rx: 80, ry: 36, surface: "cobble-rough" },
  /* 市場の裏庭（香辛料の棚）と、旧市街のすその菜園の中庭 */
  /* 店の前の庭・市場の庭・市場の通りのあいだに残っていた、角の立った細い雪を石畳で埋める */
  { id: "bazaar-join", x: 2052, y: 1596, rx: 222, ry: 72, surface: "cobble-rough" },
  { id: "market-join", x: 2230, y: 1562, rx: 150, ry: 56, surface: "cobble-rough" },
  { id: "market-yard", x: 2440, y: 1590, rx: 220, ry: 60, surface: "cobble-rough" },
  { id: "old-garden", x: 1990, y: 1880, rx: 150, ry: 48, surface: "cobble-rough" },
  /* 公園と、乗り場の車寄せ（広場の南の口） */
  PARK,
  { id: "terminal-apron", x: X_B2, y: LANDING[1] + 45, rx: 200, ry: 130, surface: "cobble-ochre" },
  /* 東の外れの粉ひきの臼の前庭 */
  { id: "mill-yard", x: 5760, y: 2190, rx: 140, ry: 50, surface: "packed-snow" },
];

/* ---------------------------------------------------------------- 一般住宅（VU-55） */
/** 型ごとの背の帯・幅（型の絵の形に合わせた並べ方の数） */
const OLD_KINDS = 8;
const NEW_KINDS = 7;
const EXTRAS: NonNullable<HomeDef["extras"]>[number][] = ["chimney", "pots", "laundry", "bike"];

type Slot = { street: string; zone: TownZone; x0: number; x1: number; door: (x: number) => number };
/**
 * 海沿いの大通りの北側の家並みの背の上の端（単位）。背中が北の島の外へ出る大通りに向き、背が戸口から北の大通りの北側の立つ所
 * （戸口の前 34）までの 346 を超えると、屋根がその立つ所に立つ主人公にかかる（前は背 365 の家が、リクエストの板の戸口で 8%。
 * 決定の記録 0096）。新市街の街区の背の帯 300〜400（VU-53）の内で、ここまでに縮める（種の順は変えない）
 */
const SEA_H_MAX = 345;
/** 家の入らない細い隙間の中庭（`fillHomes` が足す） */
const INFILL: AreaDef[] = [];
/**
 * 通りの北側の空いた区間 [x0, x1] を一般住宅で埋める。旧市街は幅 96〜150・間隔 4〜26・前庭 4〜18 を路地の曲がりに沿って、
 * 新市街は幅 230〜300・間隔 100・前庭 40 でそろえて並べる。隣どうしに同じ（型・色）の組を置かない
 */
function fillHomes(slots: Slot[], seed: number): HomeDef[] {
  const turn = { old: 0, new: 0 };
  const r = rng(seed);
  const out: HomeDef[] = [];
  let n = 0;
  for (const s of slots) {
    const old = s.zone === "old";
    const len = s.x1 - s.x0;
    /* 区間いっぱいに詰める: 旧市街は幅 96〜150 を間 4〜26 で、新市街は幅 240 を目安に間 100 で、区間の両はしに合わせて割る（VU-53） */
    const count = old ? Math.max(1, Math.round((len + 15) / 138)) : Math.max(1, Math.floor((len + NEW_GAP) / (240 + NEW_GAP)));
    const gaps = Array.from({ length: count - 1 }, () => (old ? 4 + Math.round(r() * 22) : NEW_GAP));
    const raw = Array.from({ length: count }, () => (old ? 96 + r() * 54 : 1));
    const room = len - gaps.reduce((p, q) => p + q, 0);
    const k = room / raw.reduce((p, q) => p + q, 0);
    const ws = raw.map((w) => Math.floor(w * k));
    if (ws.some((w) => w < (old ? 70 : 220))) {
      /* 家の入らない細い隙間は中庭にする（VU-54。町の中の空きは家・中庭・広場で埋める） */
      if (old && len > 8) INFILL.push({ id: `court:${s.street}:${Math.round(s.x0)}`, x: Math.round((s.x0 + s.x1) / 2), y: Math.round(s.door(s.x0) - 50), rx: Math.max(6, Math.round(len / 2)), ry: 44, surface: "cobble-rough" });
      continue;
    }
    let x = s.x0;
    ws.forEach((w, i) => {
      const cx = x + w / 2;
      /*
       * 型は地区ごとに歩幅 3 で巡らせる（旧市街 8・新市街 7 と互いに素なので、どの型も出て、隣どうしは型が違う。
       * 同じ型・同じ色の家が隣り合わない。VU-55）。色は乱数
       */
      const kinds = old ? OLD_KINDS : NEW_KINDS;
      const kind = `home-${old ? "old" : "new"}-${1 + ((turn[old ? "old" : "new"]++ * 3) % kinds)}`;
      const tint = Math.floor(r() * 4);
      const yard = old ? 4 + Math.round(r() * 14) : NEW_YARD;
      const door = Math.round(s.door(cx) - yard);
      const h = old ? 220 + Math.round(r() * 80) : 300 + Math.round(r() * (s.street === "seafront" ? SEA_H_MAX - 300 : 100));
      const d = old ? 78 + Math.round(r() * 24) : 140 + Math.round(r() * 20);
      const extras = EXTRAS.filter(() => r() < 0.35);
      n += 1;
      out.push({
        id: `home:${n}`,
        role: "home",
        zone: s.zone,
        kind,
        x: Math.round(cx),
        y: door,
        h,
        footprint: { w, d },
        stand: [Math.round(cx), door + (old ? STAND_OLD - 6 : STAND_NEW)],
        street: s.street,
        band: old ? "old" : "new",
        tint,
        ...(r() < 0.5 ? { flip: true } : {}),
        ...(extras.length ? { extras } : {}),
      });
      x += w + (gaps[i] ?? 0);
    });
  }
  return out;
}

/** 通りのふち（北側）の y */
const edgeOf = (pts: readonly XY[], w: number) => (x: number) => yAt(pts, x) - w / 2;
const L2E = edgeOf(LANE2, W_LANE);
const L3E = edgeOf(LANE3, W_LANE);
const L1E = edgeOf(LANE1, W_LANE);
const BZE = () => Y_BAZAAR - W_ALLEY / 2;
const BVE = () => Y_BLVD - W_AV / 2;
const SEE = () => Y_SEA - W_AV / 2;
const EAE = () => Y_EAST - W_ALLEY / 2;

/** 建物の左右のふち（区間を空けるため） */
const span = (x: number, w: number, pad = 0): [number, number] => [x - w / 2 - pad, x + w / 2 + pad];
/** 区間 [x0, x1] から、建物と石段の幅 cuts を除いた残り */
function freeSpans(x0: number, x1: number, cuts: [number, number][], min = 96): [number, number][] {
  const out: [number, number][] = [];
  let x = x0;
  for (const [a, b] of [...cuts].sort((p, q) => p[0] - q[0])) {
    if (b <= x) continue;
    if (a > x && a - x >= min) out.push([x, a]);
    x = Math.max(x, b);
  }
  if (x1 - x >= min) out.push([x, x1]);
  return out;
}

const cutsOn = (street: string, pad: number): [number, number][] => [
  ...PLOT_SITES.filter((p) => p.street === street).map((p) => span(p.x, p.w, pad)),
  ...FACILITIES.filter((f) => f.street === street).map((f) => span(f.x, f.footprint.w, pad)),
];
const OLD_PAD = 12;
const NEW_PAD = NEW_GAP;
const laneSlots = (lane: OldLane, door: (x: number) => number): Slot[] =>
  freeSpans(LANE_SPAN[lane][0], LANE_SPAN[lane][1], [...STAIRS.filter((st) => st.lanes.includes(lane)).map((st) => stairCut(st.x)), ...cutsOn(lane, OLD_PAD)], 8).map(
    ([a, b]): Slot => ({ street: lane, zone: "old", x0: a, x1: b, door }),
  );

/** 旧市街のすその路地の北側のふち */
const OL0 = PATHS.find((p) => p.id === "old-lane-0")!.pts.slice(1);
const L0E = edgeOf(OL0, W_LANE);
/** 町の入口と店の建物（施設の型の外）の幅。並べる区間から除く */
const townOn = (street: string, pad: number): [number, number][] =>
  [...Object.values(TOWN), STORE, PET_SHOP, RECIPE].filter((h) => h.street === street).map((h) => span(h.x, h.footprint.w, pad));
const avenueCuts = (pad: number): [number, number][] => [X_B1, X_B2, X_B3].map((x) => span(x, W_AV2, pad));
const SLOTS: Slot[] = [
  ...laneSlots("old-lane-3", L3E),
  ...laneSlots("old-lane-2", L2E),
  ...laneSlots("old-lane-1", L1E),
  /* 市場の通りの北側（スコピエの店とレシピ屋のあいだ。市場の屋台の後ろ） */
  ...freeSpans(BAZAAR_X0 + 100, STEP_X.gate - W_LANE / 2 - 8, [...townOn("bazaar", OLD_PAD), ...cutsOn("bazaar", OLD_PAD), ...STAIRS.filter((st) => st.lanes.includes("bazaar")).map((st) => stairCut(st.x))]).map(
    ([a, b]): Slot => ({ street: "bazaar", zone: "old", x0: a, x1: b, door: BZE }),
  ),
  /* 旧市街のすその路地の北側（川沿いの路地の両わき） */
  ...freeSpans(1830, 2300, [stairCut(X_RIVER_LANE)], 8).map(([a, b]): Slot => ({ street: "old-lane-0", zone: "old", x0: a, x1: b, door: L0E })),
  /* 新市街: 島の外へ出る大通りの北側（広場の南の口から東西へ、街区を前庭 40・間 100 で詰める） */
  ...freeSpans(1700, 5640, [...townOn("boulevard", NEW_PAD), ...cutsOn("boulevard", NEW_PAD), ...avenueCuts(NEW_PAD - 40), span(X_RIVER_LANE, W_LANE, 20)], 230).map(
    ([a, b]): Slot => ({ street: "boulevard", zone: "new", x0: a, x1: b, door: BVE }),
  ),
  /* 新市街: 海沿いの大通りの北側（名所のあいだ） */
  ...freeSpans(1520, 5700, [[1480, PARK.x + PARK.rx + 20], ...avenueCuts(NEW_PAD - 40), ...cutsOn("seafront", NEW_PAD)], 230).map(
    ([a, b]): Slot => ({ street: "seafront", zone: "new", x0: a, x1: b, door: SEE }),
  ),
  /* 新市街: 東の通りの北側（東の街区） */
  ...freeSpans(3960, 5700, [...townOn("east-street", NEW_PAD), ...avenueCuts(NEW_PAD - 40), ...cutsOn("east-street", NEW_PAD)], 230).map(
    ([a, b]): Slot => ({ street: "east-street", zone: "new", x0: a, x1: b, door: EAE }),
  ),
];

/**
 * 一般住宅（型で描く。種 1404）。旧市街のすその路地の北側（市場の通りの南）の家は、組んでから外す（`BAZAAR_YARD`。決定の記録 0096）。
 * 区間ごと外すと種の順と型の巡りがずれ、新市街の家並みまで型・色・背が変わるので、並べる区間は残す
 */
const HOMES: HomeDef[] = [...FACILITIES, ...fillHomes(SLOTS, 1404).filter((h) => h.street !== "old-lane-0")];

/* ---------------------------------------------------------------- 採集の場所（VU-58。土地の使い方のまとまりごと） */
/**
 * 採集の場所の表。並びの番号が口の場所の番号（`functions/src/game/v4/gather.ts` の `SPOT_FOODS` と同じ並び・同じ食材）。
 * `at` は遊ぶ人が立って採る点（道か面の上）、`x`・`y` は置き物の足元
 */
export type GatherRow4 = Omit<GatherSpotDef, "ripe" | "idle"> & { food: string };
/**
 * 置き物の足元を、立つ点から何単位奥に置くか。背のある置き物（粉ひきの臼・巣箱）は深めに置く: 浅いと、北から来た主人公が
 * 置き物の絵の中（足元の線の奥）で「着いた」ことになり、小屋に隠れたまま採っていた（レビュー 2026-12-22。着く近さは
 * `scene.ts` の `ARRIVE_STOP` 48 で、縦は 1.4 倍に測るので、35 より奥なら絵の裏では着かない）
 */
const BEHIND: Record<GatherRow4["group"], number> = { mill: 40, hive: 36, olive: 26, garden: 30, rack: 36, spice: 32, field: 28 };
const g = (kind: "pick" | "shake", spot: number, group: GatherRow4["group"], food: string, at: XY, foot: XY = [at[0], at[1] - BEHIND[group]]): GatherRow4 => ({
  kind,
  spot,
  group,
  food,
  at,
  x: foot[0],
  y: foot[1],
});
/*
 * **採集の置き物と、遊ぶ人が立って採る所は、手前の建物の絵に隠れない所に置く**（受入の審査 2026-12-16
 * `phone-story-c3-cook-band`: トマトの畑が乗り場の屋根の上に見え、採りに行くと主人公が屋根の中に入った）。
 * 足元の線が手前の家・施設の絵の矩形が、置き物の矩形にも、立つ所の主人公の矩形（横 ±16・足元から上 6〜62）にも
 * 掛からない。隠れなくても、手前の屋根のすぐ上に置くと屋根に乗って見えるので、置き物と立つ足元の前に地面を 40 以上見せる。
 * 手前の物は、一般住宅・施設・街の入口の家（`town`）と、名所の区画（建てば描く。まだ建っていなくても、建った日に隠れる）。旧市街の路地は南の家並みの屋根に隠れるので、家並みのすきまに置く。`gamev4_walkview_selftest` の gather が見る
 */
/** 路地の上の y（拾う所は路地の上に立って採る） */
const onLane = (lane: readonly XY[], x: number, dy = 8): XY => [x, Math.round(yAt(lane, x) + dy)];
export const GATHER_ROWS4: GatherRow4[] = [
  /* 拾う 0・2・4: 旧市街の家の中庭の菜園（トマト）。すその菜園の中庭・下の路地・いちばん高い路地の東 */
  g("pick", 0, "garden", "tomato", [1900, 1880]),
  /*
   * 拾う 1: 市場の裏の粉ひきの臼（小麦粉。市場の通りから環状の大通りへ下りる庭）。台所から歩いて約5秒。
   * **小麦粉とはちみつの場所を、料理の使う量に合わせて増やし、台所のそばに置いた**（口の `SPOT_FOODS` の注記。
   * 導入クエストの「料理を40回」の分析 2026-12-16: 小麦粉とはちみつが島の端の3か所ずつにしかなく、1皿 約5分かかった）。
   * 城壁の門と名残の壁の南の前（門をくぐって環状の大通りへ出たところ）。前は門の北（2,715・1,630）で、門と壁が拾う主人公の
   * 88% を隠した。門の北のほかの点も、門と壁の絵の背にかかる（決定の記録 0096）。次は門のま下（2,720）で、小屋の屋根に門の柱が
   * 刺さって見えた。門の西どなりの壁の前へ寄せても、足元が門の足元（1,679）より奥だと、門の石積みの袖（絵の幅 267）が小屋の東半分を
   * 縦に断ち切った（レビュー 2026-12-22）ので、門と
   * となりの並木（1,694）より手前（1,695）に立てる
   */
  g("pick", 1, "mill", "flour", [2558, 1734], [2590, 1695]),
  g("pick", 2, "garden", "tomato", [2682, 1491]),
  g("pick", 3, "garden", "paprika", [4160, 1391], [4152, 1361]),
  g("pick", 4, "garden", "tomato", [4820, 1411]),
  /*
   * 拾う 5・6: 宿の前の広場の粉ひきの臼（小麦粉）、7: 同じ広場の巣箱（はちみつ）。宿の中庭の口から環状の大通りを渡った
   * 広場の北のふち（ツリーの両わき）で、台所から歩いて 3〜4 秒。前は旧市街の上の路地（トマト・パプリカの干し棚）で、
   * 名所の区画が建つと隠れた（`gamev4_walkview_selftest` の既知の残り。名所の後ろには置かない）
   */
  g("pick", 5, "mill", "flour", [3260, 1905]),
  g("pick", 6, "mill", "flour", [3570, 1930]),
  g("pick", 7, "hive", "honey", [3120, 1905]),
  /* 拾う 8〜10: 市場の通りの脇と裏庭（香辛料の袋と棚） */
  g("pick", 8, "spice", "spice", [1800, 1735]),
  g("pick", 9, "spice", "spice", [2380, 1615]),
  g("pick", 10, "spice", "spice", [1552, 1219]),
  /* 拾う 11〜13: 森の縁の養蜂の巣箱（北東の丘の原・川の西） */
  g("pick", 11, "hive", "honey", [5319, 1117]),
  g("pick", 12, "hive", "honey", [5887, 1243]),
  g("pick", 13, "hive", "honey", [1000, 1300]),
  /*
   * 拾う 14〜16: 新市街の外れの粉ひきの臼（東の通りの東の端と、島の外へ出る大通りの東の端）。15 は 14 の粉ひきの臼の絵（足元が 67 手前）の
   * 東どなり。前は x 5,800 で、14 の小屋の屋根が 15 で拾う主人公の脚にかかった（決定の記録 0096）
   */
  g("pick", 14, "mill", "flour", [5751, 2233]),
  g("pick", 15, "mill", "flour", [5830, 2140], [5830, 2110]),
  g("pick", 16, "mill", "flour", [5660, 2575]),
  /* 拾う 17・19: 境目と旧市街の中庭の菜園（トマト。広場の南西の角で乗り場のそば。VU-43・下の路地のまん中）／18: パプリカの干し棚（北の家並みの東のはし） */
  g("pick", 17, "garden", "tomato", [3200, 1990]),
  g("pick", 18, "rack", "paprika", [4650, 1662]),
  g("pick", 19, "garden", "tomato", [3888, 1395], [3891, 1365]),
  /* 揺する 0〜3: 南の海沿いの大通りの南の歩道のふちのオリーブの林 */
  g("shake", 0, "olive", "olive", [2250, Y_SEA + 118], [2250, Y_SEA + 103]),
  g("shake", 1, "olive", "olive", [3350, Y_SEA + 118], [3350, Y_SEA + 103]),
  g("shake", 2, "olive", "olive", [4250, Y_SEA + 118], [4250, Y_SEA + 103]),
  g("shake", 3, "olive", "olive", [1880, Y_SEA + 118], [1880, Y_SEA + 103]),
  /* 掘る 4〜7: 町の外れの畑（川の西・東の外れ・南東の海沿い）。5 は道から 60 の内（地区の配置の D-3） */
  g("shake", 4, "field", "potato", [1060, 2300]),
  g("shake", 5, "field", "carrot", [1160, 2340]),
  g("shake", 6, "field", "onion", [5860, 2200], [5888, 2172]),
  g("shake", 7, "field", "garlic", [5480, Y_SEA + 118]),
  /*
   * 掘る 8〜9: 新市街と境目の集合住宅の家庭菜園（島の外へ出る大通りの北のふちの前庭・広場の西の角で宿のそば）。
   * 8 は前は海沿いの名所のあいだで、島の外へ出る大通りの東のまん中から、いちばん近い採集まで 12 秒を超えた（地区の配置の D-6）。
   * 9 は広場の西の角の街灯の東どなりで、街灯の足元より 10 手前。前は 1,905（街灯の足元より 15 奥）で、街灯の柱が掘る主人公の
   * 胸から足までにかかった。東や西へ寄せると、試算の歩く秒が変わって待ちのバランス（BAL-02）の端が落ちた（決定の記録 0096）
   */
  g("shake", 8, "field", "potato", [4290, 2360]),
  g("shake", 9, "field", "carrot", [2960, 1930], [2968, 1902]),
];
/** 採集の置き物の絵（実っている姿・採ったあとの姿）。食材ごと。絵が届くまでは畑と作物の絵で仮に描く */
const GATHER_ART: Record<string, [string, string]> = {
  tomato: ["crop-tomato-ripe", "crop-tomato-grow"],
  paprika: ["crop-paprika-ripe", "crop-paprika-grow"],
  potato: ["crop-potato-ripe", "farm-plot-empty"],
  carrot: ["crop-carrot-ripe", "farm-plot-empty"],
  onion: ["crop-onion-ripe", "farm-plot-empty"],
  garlic: ["crop-garlic-ripe", "farm-plot-empty"],
  olive: ["gather-olive-ripe", "gather-olive-idle"],
  honey: ["gather-hive-ripe", "gather-hive-idle"],
  spice: ["gather-spice-ripe", "gather-spice-idle"],
  flour: ["gather-mill-ripe", "gather-mill-idle"],
};
/** パプリカの干し棚は棚の絵（菜園のパプリカと分ける） */
const RACK_ART: [string, string] = ["gather-rack-ripe", "gather-rack-idle"];
const GATHER_SPOTS: GatherSpotDef[] = GATHER_ROWS4.map((r0, i) => {
  const [ripe, idle] = r0.group === "rack" ? RACK_ART : GATHER_ART[r0.food];
  return { kind: r0.kind, spot: r0.spot, at: r0.at, x: r0.x, y: r0.y, group: r0.group, ripe, idle, ...(i % 2 ? { flip: true } : {}) };
});

/* ---------------------------------------------------------------- 町の外形（森は外だけ。VU-54） */
/** 旧市街（川の東の岸・山すそ・環状の大通りの北のふち）。境目の広場と新市街（環状の大通りから海沿いの大通りの南のふちまで） */
const TOWN_AREA: XY[][] = [
  [
    [1700, 900],
    [4450, 880],
    [5000, 930],
    [5180, 960],
    [5200, 1220],
    [5130, 1500],
    [4960, 1740],
    [4700, 1880],
    [2700, 1880],
    [2300, 2050],
    [1720, 2320],
    [1660, 1700],
  ],
  [
    [1600, 2250],
    [2300, 1980],
    [2700, 1820],
    [4720, 1820],
    [5000, 1700],
    [5400, 1900],
    [6060, 1980],
    [6060, 2620],
    [5800, 2930],
    [1420, 2930],
    [1420, 2560],
  ],
];

/* ---------------------------------------------------------------- 飾り（街灯・ベンチ・並木・広場のツリーの脇・屋台・停留所） */
const DECOR_R4: Record<string, number> = {
  "tree-linden-lights": 14,
  "tree-fir-snow": 18,
  "tree-fir-plain": 18,
  "tree-fir-lights": 18,
  "tree-birch-snow": 14,
  "tree-poplar-winter": 12,
  "tree-cypress-snow": 12,
  "tree-walnut-bare": 20,
  "tree-berry-snow": 14,
  "tree-olive-snow": 16,
  "lamp-gas-snow": 8,
  "bench-snow": 18,
  "rest-bench": 18,
  "market-stall-veg-v4": 22,
  "market-stall-dairy-honey-v4": 22,
  "market-stall-bakery-v4": 22,
  "eatery-bazaar": 0,
  "pergola-winter": 0,
  "eatery-newtown": 0,
  "eatery-oldtown": 0,
  "errand-coach-v4": 0,
  "city-gate": 0,
  "city-wall": 22,
  "courtyard-well": 16,
  "court-stove-open": 0,
  "court-stove-closed": 0,
  "npc-kittens": 0,
  "flower-box": 6,
  "chestnut-cart": 26,
  snowman: 12,
  "pot-fir": 9,
  cheshma: 16,
};
const prop = (zone: string, art: string, x: number, y: number, flip = false, spot?: string): PropDef => ({
  art,
  x: Math.round(x),
  y: Math.round(y),
  r: DECOR_R4[art] ?? 0,
  zone,
  ...(flip ? { flip: true } : {}),
  ...(spot ? { spot } : {}),
});

/** 並木（環状の大通りの両がわの歩道のふち。間 110） */
function rowTrees(pts: readonly XY[], off: number, step: number, art: string, zone: string, skip: (x: number, y: number) => boolean): PropDef[] {
  const out: PropDef[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let t = step / 2; t < len; t += step) {
      for (const sgn of [-1, 1]) {
        const x = ax + ((bx - ax) * t) / len + nx * off * sgn;
        const y = ay + ((by - ay) * t) / len + ny * off * sgn;
        if (!skip(x, y)) out.push(prop(zone, art, x, y, out.length % 2 === 1));
      }
    }
  }
  return out;
}

/**
 * 市場の屋台（通りの北のふち。スコピエの店とレシピ屋の前を空ける）。屋台は幕の下を主人公がくぐれる背（主人公の約 1.9 倍・幅 116〜142。
 * 決定の記録 0095）なので、幕の端を 12 ずつ重ねて並べ、レシピ屋の脇に立つフレッド（x 2556）とレシピ屋の戸口の前を空ける。
 * 札は並びの西の端と、スコピエの東の店の焼き場のあいだ
 */
const STALLS: PropDef[] = [
  prop("market", "market-stall-veg-v4", MARKET_X - 174, Y_BAZAAR - 20, false, "market"),
  prop("market", "market-stall-dairy-honey-v4", MARKET_X - 63, Y_BAZAAR - 18, false, "market"),
  prop("market", "market-stall-bakery-v4", MARKET_X + 70, Y_BAZAAR - 20, true, "market"),
];
/**
 * 飲食店街の店構えの小物（1階の店の前に置く。VU-57）。大きさは主人公の背を物差しにした比（`art.ts` の `H4`。決定の記録 0095）で、
 * どれも店の戸口（家の x のまん中の左右 16）と、後ろの建物の1階の戸口・窓にかからない所に置く。
 * - 焼き場の2軒（幅の狭い焼き台の小屋。幅 53）: 店の戸口の x から外へ 50。戸口に立つ主人公（左右 21）の外どなりで、西は市場の橋
 *   （たもとから橋の絵の幅の半分 55 の内に足元を置かない）、東は市場の札（左右 8）の手前に収まる。足元は店の前庭の 20 手前（30 では
 *   西の足元が橋のたもとに近すぎる）。前は戸口の左右 40 に置き、2軒とも戸口に半分かかっていた
 * - テラス席（戸口の無い看板とテラス席。幅 91〜95）: 飲食店街の東の立つ所（`EAT_FRONTS`）に立つ主人公（幅 42）の東どなり。
 *   ティラナの集合住宅は店の窓の東、カフェは東の窓の前（テラス席の背は窓の下の縁より低く見える）
 */
const EATERY_FRONT: PropDef[] = [
  prop("eats-oldtown", "eatery-bazaar", SKOPJE_SHOPS[0][0] - 50, BAZAAR_DOOR + 20),
  prop("eats-oldtown", "eatery-bazaar", SKOPJE_SHOPS[1][0] + 50, BAZAAR_DOOR + 20, true),
  prop("eats-ring", "eatery-newtown", TIRANA_X + 128, N_DOOR + 36),
  prop("eats-newtown", "eatery-oldtown", CAFE_X + 127, S_DOOR + 34),
  /* 小さな店の並びの向かい（テラス席・街灯・花の鉢）。店が閉まっていても、飲食店の通りに見せる。立つ所に立つ主人公より背の低い物か、
     左右 21 の外に置く */
  prop("eats-park", "eatery-oldtown", 1982, EATS_PARK_Y + 62),
  prop("eats-park", "eatery-newtown", 2259, EATS_PARK_Y + 62, true),
  /* 通りの入口の門（公園の小道の北と南。くぐって入る） */
  prop("eats-park", "pergola-winter", X_RIVER_LANE, 2552),
  prop("eats-park", "pergola-winter", X_RIVER_LANE, EATS_PARK_Y + 72),
  prop("lamps", "lamp-gas-snow", 1886, EATS_PARK_Y + 54),
  prop("lamps", "lamp-gas-snow", 2072, EATS_PARK_Y + 42),
  prop("lamps", "lamp-gas-snow", 2168, EATS_PARK_Y + 42),
  prop("lamps", "lamp-gas-snow", 2354, EATS_PARK_Y + 42),
  prop("eats-park", "flower-box", 1884, 2636),
  prop("eats-park", "flower-box", 2358, 2636),
  prop("eats-row", "eatery-newtown", 3752, 1994),
  prop("lamps", "lamp-gas-snow", 3880, 1972),
  prop("eats-row", "flower-box", 3636, 1890),
  prop("eats-row", "flower-box", 3844, 1892, true),
  prop("lamps", "lamp-gas-snow", 2304, 1734),
  prop("eats-old", "flower-box", 2296, 1656),
];

/**
 * 乗り場の前に停めるバス（Ver.4 の絵 `errand-coach-v4`。背は主人公の約 2.2 倍・長さ 330。`art.ts` の `H4`。決定の記録 0095）。
 * 島の外へ出る大通りの車道の、乗り場の建物の前に停める（車体の上の端が、乗り場の扉の前に立つ人の足元より下に見える所。`gamev4_heroview_selftest.mjs`）。
 * 車体の当たりは、車体の長さに並べた円（足元の楕円。縦は描き手の物差しで半分）で、北の歩道（大通りの縁から 26）と南の車線の
 * 端は空ける。前の端（東）と南北の大通りの縁のあいだに、主人公が立てる
 */
const COACH: XY = [TERMINAL_X, Y_BLVD + 41];
const COACH_BLOCKS: { x: number; y: number; r: number }[] = Array.from({ length: 7 }, (_, i) => ({ x: COACH[0] - 112 + i * 42, y: COACH[1] - 22, r: 46 }));

/* ---------------------------------------------------------------- 島の定義を組む */

const HILLS: HillDef[] = [
  {
    id: "north-mountain",
    kind: "rock-snow-ridge",
    height: 240,
    blocks: true,
    poly: [
      [1760, 880], [1640, 850], [1600, 700], [1700, 560], [1900, 500], [2100, 420], [2300, 410], [2600, 360], [2900, 380],
      [3200, 345], [3500, 380], [3800, 370], [4100, 420], [4300, 530], [4420, 620], [4420, 800], [4300, 850], [4100, 862], [3900, 858], [3600, 866],
      [3300, 860], [3000, 866], [2700, 862], [2400, 868], [2100, 872], [1900, 878],
    ],
  },
  { id: "fortress-knoll", kind: "rock-knoll", height: 90, blocks: true, poly: [[420, 1150], [400, 1000], [460, 870], [600, 790], [780, 780], [930, 850], [990, 980], [970, 1128], [850, 1166], [700, 1180], [550, 1170]] },
  /* 東の丘は、頂（足元の線から 95 上）まで岸の内に収める。前は岸の外の海の上へ出て、全景で白い台形が海に浮いて見えた（レビュー 2026-12-22） */
  { id: "east-hill", kind: "snow-meadow-knoll", height: 95, blocks: false, poly: [[5300, 1060], [5325, 960], [5390, 890], [5490, 905], [5590, 975], [5660, 1060]] },
];

const BRIDGES: BridgeDef[] = [
  /* 環状の大通りの橋（川の西の畑へ）・市場の通りの石の橋・斜面の路地の丸木橋（岩の丘の城へ） */
  { id: "town-bridge", x: 1555, y: 2200, ends: [[1440, 2200], [1700, 2200]], artW: 170, walkW: W_AV, dayOne: true },
  { id: "market-bridge", x: 1668, y: Y_BAZAAR, ends: [[1580, Y_BAZAAR], [MARKET_BRIDGE_E, Y_BAZAAR]], artW: 110, walkW: W_ALLEY, dayOne: true },
  { id: "north-footbridge", x: 1684, y: 1205, ends: [[1606, 1205], [1762, 1205]], artW: 80, walkW: W_LANE, dayOne: true },
  { id: "statue-bridge", x: 1300, y: 2650, ends: [[1180, 2640], [1460, 2640]], artW: 100, walkW: W_ALLEY, dayOne: false, plot: "statue-bridge" },
];

/** 森（木の群）を置く候補の範囲（町の外。中は `TREES` が種つきで埋める） */
const WOODS: Rect[] = [
  [1600, 120, 4500, 470],
  [400, 2950, 1450, 3400],
  [300, 300, 1600, 2700],
  [4420, 300, 6300, 1100],
  [5200, 1100, 6300, 2000],
  [5900, 2000, 6300, 2700],
  [1400, 3000, 6000, 3400],
];

function base(): IslandDef {
  return {
    key: "balkans",
    world: { w: 6440, h: 3480 },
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
    /* 川は北の山の滝つぼから、旧市街の西のふちを南へ下り、新市街の西で西へ折れて海へ */
    river: {
      points: [
        { x: 1700, y: 985, w: 60 },
        { x: 1690, y: 1150, w: 70 },
        { x: 1680, y: 1350, w: 78 },
        { x: 1668, y: 1550, w: 86 },
        { x: 1650, y: 1750, w: 94 },
        { x: 1620, y: 1950, w: 102 },
        { x: 1570, y: 2150, w: 110 },
        { x: 1500, y: 2350, w: 118 },
        { x: 1400, y: 2540, w: 130 },
        { x: 1270, y: 2700, w: 148 },
        { x: 1080, y: 2800, w: 168 },
        { x: 840, y: 2850, w: 190 },
        { x: 560, y: 2870, w: 210 },
        { x: 300, y: 2878, w: 230 },
        { x: 60, y: 2885, w: 260 },
      ],
      bank: 18,
      waterfall: { top: [1712, 880], pool: { x: 1700, y: 958, r: 46 } },
    },
    bridges: BRIDGES,
    hills: HILLS,
    slopes: [],
    areas: [...AREAS, ...INFILL],
    pond: null,
    hotSpring: null,
    centerpiece: { x: SQUARE.x, y: SQUARE.y - 40, w: 124, h: 230, r: 50, art: "xmas-tree-plaza" },
    square: SQUARE,
    /* 初めて降りる所は、バスターミナルのわきの歩道（広場の南の口。VU-42・VU-57） */
    spawn: { x: LANDING[0], y: LANDING[1] + 20 },
    town: TOWN,
    recipe: RECIPE,
    market: {
      x: MARKET_X,
      y: Y_BAZAAR,
      len: 300,
      w: W_ALLEY,
      stand: [MARKET_X, Y_BAZAAR + 18],
      stalls: STALLS.map((p) => [p.x, p.y] as XY),
      sign: [MARKET_SIGN_X, Y_BAZAAR - 6],
    },
    /* 宿の台所（中庭）。立つ所は宿の戸口の前。東西の口は中庭の両はし */
    kitchen: {
      x: COURT.x,
      y: COURT.y,
      rx: COURT.rx,
      ry: COURT.ry,
      gate: [INN_X, RING_N - 10],
      east: [COURT.x + COURT.rx, COURT.y],
      west: [COURT.x - COURT.rx, COURT.y],
      stand: [INN_X, COURT.y + 35],
    },
    /* 野鳥冒険は外した（VU-59）。欄は型のために残し、桟橋の幅を 0 にして歩けなくする。描き手は `noErrand` で描かない */
    errand: { x: LANDING[0], y: LANDING[1], stand: LANDING, posts: [LANDING, LANDING], pier: { from: LANDING, to: LANDING, w: 0 } },
    noErrand: true,
    plotSites: PLOT_SITES,
    reservedSites: [],
    reservedFallback: {},
    overflowZones: [],
    /* きせかえ小屋は外した（VU-59） */
    wardrobe: null,
    petShop: PET_SHOP,
    store: STORE,
    /* ショート編集所（事務所の1階。絵は型で描く `office-studio`）。種の小屋・動物病院・鶏小屋・畑は外した（VU-59） */
    seedShed: { ...house("boulevard", HOMES.find((h) => h.id === "office-studio")!.x, S_DOOR, 260, 150, 340, "office-studio"), stand: HOMES.find((h) => h.id === "office-studio")!.stand },
    vet: null,
    coop: null,
    farm: null,
    inn: INN,
    residentsWander: [
      /* はじめの2人は、降り立つ点のそばに立つ */
      { area: "town-square", x: SQUARE.x, y: SQUARE.y + 40, rx: 340, ry: 110, max: 2 },
      /* 料理通りの店の前を行き来する人（通りに1人ずつ。V-C04-15 のひとことを言う）。人数を減らす端末でも居るように、先に割り当てる。
         縦に持ったスマホの画は横に狭いので、店の並びの横でなく、扉の前より手前を小さく歩く */
      { area: "eats-ring", x: 3750, y: 1985, rx: 60, ry: 40, max: 1 },
      { area: "eats-old", x: 2050, y: 1585, rx: 60, ry: 45, max: 1 },
      { area: "eats-park", x: 2120, y: EATS_PARK_Y + 63, rx: 60, ry: 30, max: 1 },
      { area: "town-square", x: SQUARE.x, y: SQUARE.y + 40, rx: 340, ry: 110, max: 1 },
      { area: "bazaar", x: MARKET_X, y: Y_BAZAAR + 10, rx: 300, ry: 20, max: 1 },
      { area: "kitchen-courtyard", x: COURT.x, y: COURT.y + 10, rx: 120, ry: 30, max: 1 },
      { area: "boulevard", x: 4000, y: Y_BLVD + 50, rx: 600, ry: 20, max: 1 },
      { area: "old-lane-2", x: 3300, y: yAt(LANE2, 3300) + 8, rx: 500, ry: 10, max: 1 },
    ],
    /* 伝説の円堂の札は足元に出す（すぐ北に「あやとのこと」の家が在り、屋根の上に札の入る隙間が無い） */
    far: { box: [280, 240, 6260, 3440], westLean: 0, below: ["legends"] },
    ground: [],
    blocks: COACH_BLOCKS,
    decor: [],
    posts: { "pergola-winter": [-40, 40], "string-lights-warm": [-42, 42], "city-gate": [-46, 46] },
    paths: PATHS,
    yards: [...Object.values(TOWN), RECIPE, STORE, PET_SHOP].map((h) => ({ x: h.x, y: h.y + 16, rx: Math.round(h.footprint.w * 0.42), ry: 22 })),
    trees: { seed: 1404, count: 0, small: 0, rocks: 0, kinds: [], smallKinds: [], clear: [] },
    /* 地区（VU-48）。入口は広場の真ん中から歩く秒（G-133 の 6〜15 秒）を数える点。旧市街は城壁の門を上がった下の路地、
       新市街は環状の大通りから西の南北の大通りへ入る角。境目の広場は広場そのもの（秒を数えない） */
    districts: [
      { id: "oldtown", box: [1640, 860, 5200, 1960], entrance: [STEP_X.gate, 1420], spots: ["kitchen", "recipe", "market", "inn"] },
      { id: "newtown", box: [1400, 1860, 6060, 3020], entrance: [X_B1, 2010], spots: ["store", "petshop", "seedShed"] },
      { id: "ring", box: [1700, 1560, 5150, 2420], entrance: [SQUARE.x, SQUARE.y], spots: Object.keys(TOWN).map((k) => `town:${k}`) },
    ],
    woods: WOODS,
    homes: HOMES,
    townRules: TOWN_RULES,
    townArea: TOWN_AREA,
    gatherSpots: GATHER_SPOTS,
    /* 最初の1枚の窓。スマホは、街が横幅いっぱいに入る全景（幅 320〜430 のどれでも世界の x 2,550〜4,740）に余白を足した範囲 */
    poster: {
      phone: { src: "/game/poster/balkans-phone.webp", x0: 2520, y0: 0, w: 2260, h: 3480, res: 0.49 },
      wide: { src: "/game/poster/balkans-wide.webp", x0: 0, y0: 0, w: 6440, h: 3480, res: 0.33 },
    },
  };
}

/* ---------------------------------------------------------------- 当たりの見積もり（木と飾りを置く前に、置ける所を数える） */
const segD = (x: number, y: number, [ax, ay]: XY, [bx, by]: XY) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const nearPath = (x: number, y: number, pad: number) => PATHS.some((p) => p.pts.slice(1).some((b, i) => segD(x, y, p.pts[i], b) < p.w / 2 + pad));
const inArea = (x: number, y: number, pad: number) => [...AREAS, ...INFILL].some((a) => ((x - a.x) / (a.rx + pad)) ** 2 + ((y - a.y) / (a.ry + pad)) ** 2 <= 1);
const footRects: Rect[] = [
  ...[...Object.values(TOWN), RECIPE, STORE, PET_SHOP].map((h): Rect => [h.x - h.footprint.w / 2, h.y - h.footprint.d, h.x + h.footprint.w / 2, h.y]),
  ...HOMES.map((h): Rect => [h.x - h.footprint.w / 2, h.y - h.footprint.d, h.x + h.footprint.w / 2, h.y]),
  ...PLOT_SITES.map((p): Rect => [p.x - p.w / 2, p.y - p.d, p.x + p.w / 2, p.y]),
];
/** 建物の足元と、その前（戸口から道まで。木で正面をふさがない） */
const inFoot = (x: number, y: number, pad: number) => footRects.some((r) => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad + 40);
const inPoly = (x: number, y: number, poly: readonly XY[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const nearGather = (x: number, y: number, pad: number) => GATHER_SPOTS.some((s) => Math.hypot(s.x - x, s.y - y) < pad || Math.hypot(s.at[0] - x, s.at[1] - y) < pad);

/** 塔の石段の下の休む場所のベンチの、まん中からの左右（単位。ベンチの端が、まん中に立つ主人公の枠の左右 21 にかからない） */
const REST_RING_BENCH = 56;
/** 主人公の絵の枠（左右の幅の半分・足元から上の背。`layout.ts` の `FIGURE_W`・`AVATAR_H`） */
const HERO_HALF = 21;
/**
 * 木の絵の幅と、足元から上の背（単位。`art.ts` の縮尺 × 目録 `art.json` の寸法を切り上げた）。並木と森の木を、主人公が立つ所の
 * 手前から抜くときに使う（`hidesStand`）
 */
const TREE_BOX: Readonly<Record<string, [number, number]>> = {
  "tree-olive-snow": [132, 158],
  "tree-berry-snow": [138, 158],
  "tree-cypress-snow": [62, 158],
  "tree-poplar-winter": [68, 235],
  "tree-linden-lights": [154, 190],
  "tree-fir-snow": [131, 173],
  "tree-fir-plain": [131, 173],
  "tree-fir-lights": [129, 173],
  "tree-birch-snow": [124, 188],
  "tree-walnut-bare": [224, 204],
};
/**
 * **主人公が立つ所**（店と施設と街の入口の家の戸口・飲食店街の店の前・市場・宿の台所・コンロ・休む場所のまん中・乗り場と降り立つ点・
 * 採集の場所）。並木と森の木はこの手前に立てない（決定の記録 0096）。物語の場所の点と NPC の立ち位置を含めた全部が手前の物に
 * 隠れないかは `site/selftest/gamev4_heroview_selftest.mjs` が絵の不透明な所で数える
 */
function heroStands(): XY[] {
  return [
    ...[...Object.values(TOWN), RECIPE, STORE, PET_SHOP, INN].map((h) => h.stand),
    ...FACILITIES.map((f) => f.stand),
    ...Object.values(EAT_FRONTS).flat(),
    EAT_BACK,
    [MARKET_X, Y_BAZAAR + 18],
    [INN_X, COURT.y + 35],
    ...STOVE_SLOTS,
    REST_OLD_AT,
    [TOWER_X, 1650],
    [REST_NEW.x, REST_NEW.y],
    LANDING,
    [LANDING[0], LANDING[1] + 20],
    ...Object.values(EAT_DOORS).flat(),
    ...EAT_CARTS.map((c): XY => [c.at[0], c.at[1] + EAT_STAND]),
    ...GATHER_ROWS4.map((r) => r.at),
    ...PLOT_SITES.map((p) => p.stand),
  ];
}
/** 木の絵の矩形が、立つ所に立つ主人公の枠にかかるか（足元が主人公より手前で、背が主人公の足元より上へ届き、左右が重なる） */
function hidesStand(o: PropDef, stands: readonly XY[]): boolean {
  const b = TREE_BOX[o.art];
  return !!b && stands.some(([sx, sy]) => o.y > sy && o.y - b[1] < sy && Math.abs(o.x - sx) < b[0] / 2 + HERO_HALF);
}

/**
 * 飾りを置く。並木・街灯・ベンチ・屋台・店構えの小物・城壁の門と名残、町の外の森（種つき）。
 * @param geo 地形（川・崖・陸の当たり。`makeGeo` を受ける。島の定義のファイルから地形の組み立てを呼ばないため）
 */
export type Geo4 = { onLand: (x: number, y: number, inset?: number) => boolean; inBank: (x: number, y: number) => boolean; inCliff: (x: number, y: number) => boolean };
function decorOf(geo: Geo4 | null): PropDef[] {
  const free = (x: number, y: number, pad: number) =>
    !nearPath(x, y, pad) && !inArea(x, y, pad) && !inFoot(x, y, pad) && !nearGather(x, y, pad + 40) && (!geo || (geo.onLand(x, y, 90) && !geo.inBank(x, y) && !geo.inCliff(x, y)));
  const placed: PropDef[] = [];
  const clearOf = (x: number, y: number, r: number) => placed.every((p) => Math.hypot(p.x - x, p.y - y) > (p.r ?? 0) + r + 18);
  /* 並木: 環状の大通りの両がわ（歩道のふちの外）。広場の前と石段の口は空ける */
  /* 広場の前と宿の中庭の口（宿の棟から広場まで）は木を置かない（中庭の人と、口から広場への見通しをふさがない） */
  const open = [Math.min(SQUARE.x - SQUARE.rx, COURT.x - COURT.rx) - 60, Math.max(SQUARE.x + SQUARE.rx, COURT.x + COURT.rx) + 60];
  const ringTrees = rowTrees(RING, W_RING / 2 + 22, 118, "tree-linden-lights", "street-trees", (x, y) => !free(x, y, 6) || !clearOf(x, y, 14) || inPoly(x, y, [[open[0], 1500], [open[1], 1500], [open[1], 2200], [open[0], 2200]]));
  placed.push(...ringTrees);
  /* 新市街の大通りの並木（南の歩道のふち。島の外へ出る大通り・海沿いの大通り）。乗り場の前に停めたバスの前（車体の当たりの幅）は
     空ける（並木がバスの車体と窓の段を隠さない。抜くのは2本なので、ほかの木の左右の向きは変わらない） */
  const busFront = (x: number, y: number) => y > COACH[1] && y - COACH[1] < 120 && COACH_BLOCKS.some((b) => Math.abs(x - b.x) < b.r);
  for (const y0 of [Y_BLVD + W_AV / 2 + 20, Y_SEA + W_AV / 2 + 20]) {
    for (let x = 1760; x < 5900; x += 150) {
      if (free(x, y0, 4) && clearOf(x, y0, 14) && !busFront(x, y0)) placed.push(prop("street-trees", "tree-cypress-snow", x, y0, placed.length % 2 === 1));
    }
  }
  /* 街灯（広場の東西の角・市場の通り） */
  for (const [x, y] of [
    /* 西の街灯は、にんじんの畑（掘る 9。x 2960）と巣箱（拾う 7。x 3120）のあいだの奥。前は畑のま上で、にんじんが柱に隠れた */
    [SQUARE.x - SQUARE.rx + 48, SQUARE.y - 76],
    [SQUARE.x + SQUARE.rx + 25, SQUARE.y - 40],
    [1980, Y_BAZAAR + 52],
    [2280, Y_BAZAAR + 52],
  ] as XY[])
    placed.push(prop("lamps", "lamp-gas-snow", x, y));
  /* 広場のベンチと水飲み場 */
  placed.push(
    prop("town-square", "bench-snow", SQUARE.x - 240, SQUARE.y + 60),
    prop("town-square", "bench-snow", SQUARE.x + 240, SQUARE.y + 60, true),
    prop("town-square", "cheshma", SQUARE.x - 330, SQUARE.y),
  );
  /*
   * 降り立つ点のまわりの冬の市（島に降りて最初に見える1枚）。スマホの近景に入るのは、降り立つ点から左右 82・奥へ 174・手前へ 107 だけ
   * なので、色のある物をその中に置く: 左の奥に電飾の樅、右の奥に焼き栗の屋台、左の手前に雪だるま。
   * まん中は空ける。樅は、奥の広場のツリーと重ならない側（西）で、奥の採集の場所に立つ人を隠さない所に置く
   */
  placed.push(
    prop("landing", "tree-fir-lights", LANDING[0] - 65, LANDING[1] - 17),
    prop("landing", "chestnut-cart", LANDING[0] + 76, LANDING[1] - 38),
    prop("landing", "snowman", LANDING[0] - 74, LANDING[1] + 26),
    prop("landing", "pot-fir", LANDING[0] - 122, LANDING[1] - 30),
    prop("landing", "pot-fir", LANDING[0] + 160, LANDING[1] - 30),
    prop("landing", "lamp-gas-snow", LANDING[0] - 124, LANDING[1] + 40),
    prop("landing", "lamp-gas-snow", LANDING[0] + 234, LANDING[1] + 40),
  );
  /*
   * 休む場所のベンチ（市場の通りの南の中庭・塔の石段の下・公園のあずまやの脇）。ベンチと井戸は、休む場所のまん中に立つ主人公の
   * 手前（足元が南）で主人公の絵の枠（左右 21）にかからない所に置く（決定の記録 0096）。旧市街の井戸は奥（北）に置く（前は
   * まん中の 20 手前で、主人公の足から腰までを隠す置き場だった）。塔の下のベンチは左右 45 から 56 へ（端が主人公の脚にかかった）
   */
  const restOld = AREAS.find((a) => a.id === "rest-oldtown")!;
  placed.push(prop("rest-oldtown", "rest-bench", restOld.x - 70, restOld.y + 6), prop("rest-oldtown", "rest-bench", restOld.x + 70, restOld.y + 6, true), prop("rest-oldtown", "courtyard-well", restOld.x, restOld.y - 34));
  const restRing = AREAS.find((a) => a.id === "rest-ring")!;
  placed.push(prop("rest-ring", "rest-bench", restRing.x - REST_RING_BENCH, restRing.y + 6), prop("rest-ring", "rest-bench", restRing.x + REST_RING_BENCH, restRing.y + 6, true));
  placed.push(prop("rest-newtown", "rest-bench", GAZEBO_X - 52, PARK.y + 86), prop("rest-newtown", "rest-bench", GAZEBO_X + 52, PARK.y + 86, true));
  /* 公園の木（赤い実の木。小道と面のふちを避ける） */
  for (const [dx, dy] of [[-268, -46], [-96, -66], [395, -40], [120, 130], [-70, 130]] as XY[]) {
    const x = PARK.x + dx;
    const y = PARK.y + dy;
    if (!nearPath(x, y, 16) && clearOf(x, y, 14)) placed.push(prop("park", "tree-berry-snow", x, y, dx > 0));
  }
  /* 市場の屋台・飲食店街の店構え・バスターミナルのバス */
  /* 宿の中庭のコンロ（はじめの段の数だけ開いた姿、残りは布をかぶせた姿。押すと宿の台所へ） */
  STOVE_SLOTS.forEach(([x, y], i) => placed.push(prop("kitchen-stoves", i < STOVES_OPEN_AT_START ? "court-stove-open" : "court-stove-closed", x, y, i % 2 === 1, "kitchen")));
  /* 子猫2匹（第7話。料理通りの奥の店の前。戸口の東の脇の軒下に座らせ、通りと遊ぶ人の立つ所はあける） */
  placed.push(prop("story-kittens", "npc-kittens", EAT_BACK[0] + 34, N_DOOR + 6));
  /* バスは乗り場の建物の前（島の外へ出る大通り）に停まる */
  placed.push(...STALLS, ...EATERY_FRONT, prop("terminal", "errand-coach-v4", COACH[0], COACH[1]));
  /* 城壁の門（市場の通りの東の端の石段の口。環状の大通りから旧市街へ入る門）と名残の壁 */
  const gateX = STEP_X.gate;
  placed.push(prop("gate", "city-gate", gateX, yAt(RING, gateX) - W_RING / 2 - 6));
  placed.push(prop("gate", "city-wall", 2650, yAt(RING, 2650) - W_RING / 2 - 30), prop("gate", "city-wall", 1850, yAt(RING, 1850) - W_RING / 2 - 30));
  /* 北の山（旧市街の奥の高台）の岩の段の上のモミ。山は入れない地面なので当たりは要らないが、段の上に点々と立てて
     「雪の積もった岩山」に見せる（灰色の板の並びに見えた。まとめ役の所見 2026-12-16）。種つき */
  {
    const rf = rng(4423);
    /* 段の上（裾から 0.14・0.34・0.54 の高さ。`ground.ts` の `paintMountain` の段と同じ割合）の少し上に立てる */
    const MTN_S = 866;
    const MTN_N = 390;
    for (let x = 1840; x < 4280; x += 150 + rf() * 110) {
      const f = [0.14, 0.34, 0.54][Math.floor(rf() * 3)];
      const y = MTN_S - (MTN_S - MTN_N) * f - 8 - rf() * 14;
      placed.push(prop("mountain-firs", "tree-fir-plain", x + (rf() - 0.5) * 40, y, rf() < 0.5));
    }
  }
  /* 車回しのまん中の樅 */
  placed.push(prop("street-trees", "tree-fir-lights", TURN.x, TURN.y));
  /* 町の外の道ばた: 川を渡る道の終わりの水くみ場と、丘・畑・城の道のひと休み（ベンチと雪だるま） */
  placed.push(
    prop("outskirts", "cheshma", 1090, 2596),
    prop("outskirts", "snowman", 1040, 2420),
    prop("outskirts", "rest-bench", 868, 1290),
    prop("outskirts", "snowman", 930, 1302, true),
    prop("outskirts", "rest-bench", 5640, 1226),
    prop("outskirts", "snowman", 5706, 1236),
  );
  /* 町の外の森（種つき。木は道・面・建物の足元と前・川・崖・採集の場所を避ける） */
  const r = rng(77);
  /* 森の樅は飾りの無い木（`tree-fir-plain`）。リボンと電球の樅は街の中だけ（第3周: 飾り付きのツリーが野原に並んでいた） */
  const KINDS = ["tree-fir-plain", "tree-fir-plain", "tree-birch-snow", "tree-poplar-winter", "tree-walnut-bare", "tree-fir-plain"];
  for (const [x0, y0, x1, y1] of WOODS) {
    for (let y = y0; y < y1; y += 118) {
      for (let x = x0; x < x1; x += 132) {
        const tx = x + (r() - 0.5) * 70;
        const ty = y + (r() - 0.5) * 60;
        if (TOWN_AREA.some((p) => inPoly(tx, ty, p))) continue;
        if (!free(tx, ty, 22) || !clearOf(tx, ty, 18)) continue;
        if (r() < 0.12) continue;
        const art = ty > 3000 && tx > 1500 ? "tree-olive-snow" : KINDS[Math.floor(r() * KINDS.length)];
        placed.push(prop("woods", art, tx, ty, r() < 0.5));
      }
    }
  }
  /*
   * 主人公が立つ所の手前の並木と森の木を抜く（決定の記録 0096。前は採集の場所 11 か所・レシピ屋の戸口で、手前の木の枝が主人公の
   * 3〜100% を隠した）。組み終えてから抜くので、ほかの木の置き場と種の順は変わらない
   */
  const stands = heroStands();
  return placed.filter((o) => !hidesStand(o, stands));
}

/**
 * Ver.4 の島の定義を組む。森の木は川・崖・陸の当たり（`geo`）で避ける。地形の組み立て（`layout.ts`）がこの定義を読むので、
 * 先に木の無い定義で地形を組み、その当たりで木を置いて、もう一度定義を返す（`district.ts` が2回呼ぶ）
 * @param geo 地形の当たり（無ければ川・崖を避けない）
 * @return 定義
 */
export function makeIsland4(geo: Geo4 | null = null): IslandDef {
  const d = base();
  d.decor = decorOf(geo);
  return d;
}

/* ---------------------------------------------------------------- 地区と場所の数（`district.ts` が読む） */
export const PLAZA = SQUARE;
export const RING_PATH: readonly XY[] = RING;
export const TOWN_AREAS: readonly (readonly XY[])[] = TOWN_AREA;
export const COURTYARD = COURT;
export const STOVES_AT: readonly XY[] = STOVE_SLOTS;
export const TERMINAL_AT: XY = TERMINAL_STAND;
/** 島に降り立つ所（案内鳥のそば） */
export const LANDING_AT: XY = LANDING;
export const TOWER_AT: XY = FACILITIES.find((f) => f.id === "tower")!.stand;
/** 展望の塔の扉の足元（絵の上） */
export const TOWER_DOOR4: XY = [TOWER_X, TOWER_DOOR];
export const FACILITY_HOMES: readonly HomeDef[] = FACILITIES;
export const OLD_GATE: XY = [STEP_X.gate, yAt(RING, STEP_X.gate)];
export const NEW_CROSS: XY = [X_B1, Y_BLVD];
/** 飲食店街ごとの、店の扉の前（決めるボタン・行き方の行き先。店が2軒の通りは2つ） */
export const EAT_DOORS: Readonly<Record<"oldtown" | "ring" | "newtown", readonly XY[]>> = {
  oldtown: SKOPJE_SHOPS.map(([x], i) => stand4(`shop-skopje-${i + 1}`, x, BAZAAR_DOOR, STAND_OLD + 8)),
  ring: [stand4("tirana-block", TIRANA_X, N_DOOR, STAND_NEW)],
  newtown: [stand4("cafe-block", CAFE_X, S_DOOR, STAND_NEW)],
};
export const EAT_FRONTS = { oldtown: SKOPJE_SHOPS.map(([x]) => [x, BAZAAR_DOOR + STAND_OLD + 8] as XY), ring: [-55, 55].map((dx) => [TIRANA_X + dx, N_DOOR + STAND_NEW] as XY), newtown: [-60, 60].map((dx) => [CAFE_X + dx, S_DOOR + STAND_NEW] as XY) };
export const REST_OLD = AREAS.find((a) => a.id === "rest-oldtown")!;
export const REST_RING = AREAS.find((a) => a.id === "rest-ring")!;
export const REST_NEW: AreaDef = { id: "rest-newtown", x: GAZEBO_X, y: PARK.y + 40, rx: 90, ry: 50, surface: "gravel" };
export const MARKET_STREET_Y = Y_BAZAAR;

/**
 * **型で描く絵の鍵**（画像の目録 `art.json` に無く、`town4.ts` が型と色で描くもの）。一般住宅・施設の建物・町の門と壁・
 * 採集の置き物の「実っている姿」と「採ったあとの姿」。絵が届いたら目録に入れて、ここから外す（仮の絵の一覧は報告に出す）
 */
export const TOWN_DRAWN: readonly string[] = [
  ...new Set([
    ...HOMES.map((h) => h.kind),
    ...GATHER_SPOTS.flatMap((g0) => [g0.ripe, g0.idle]).filter((k) => k.startsWith("gather-")),
    "city-gate",
    "city-wall",
  ]),
];
