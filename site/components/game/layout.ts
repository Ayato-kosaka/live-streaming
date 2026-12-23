/**
 * **遊ぶ島の地形と遊び場の決まり（全部の島で同じ）。** 置き場そのものは島ごとの定義
 * （`islands/*.ts`）が持ち、ここは定義から「歩ける所・遊び場・かまどと予定地の置き場」を組む。
 *
 * ## 数の単位
 *
 * ワールド単位（あやとの背が 60）。**歩く速さは 110 単位/秒**（背の 1.83 倍/秒。G-132・決定の記録 0068）。
 * 建物は背の 4.5〜5.5 倍（G-130）。歩く遠さは**秒**で決めた（G-133。`WALK_SEC`）:
 *
 * | 決め | 秒 | ここ（`walkPlan()` が道の網の上の最短で数える） |
 * | --- | --- | --- |
 * | 広場の真ん中 → 各地区の入口 | 6〜15 | `walkPlan().districts` |
 * | 地区の中の施設どうし（立つ所から立つ所） | 5 以内 | `walkPlan().inDistrict` |
 * | 広場の真ん中 → どの名所の予定地 | 40 以内 | `walkPlan().landmarks` |
 * | 島の端から端（道の網のいちばん遠い2点） | 60 以内 | `walkPlan().across` |
 *
 * 字（名前）は持たない——街の9つは `components/island/layout.ts` の `PLACES`、
 * かまどと予定地は `content/game.ts` の `STOVES`・`PLOTS` が名前の持ち主。
 *
 * ## 地形（0053。interaction.md 6.2）
 *
 * 川は山から海への折れ線（4分割の Catmull-Rom で細かくした点で当たりを見る）、橋は何本でも。
 * 歩けるのは「陸か桟橋」で、水の上は開いている橋の板の上だけ、崖の丘・池・湯だまり・家と予定地の足元は入れない。
 * 置き場が `layout.json` と合っているか・歩いて着くかは `tools/sprites/gamedef.mjs` が表で確かめる。
 */

import { FIELDS, PLOTS, STOVES } from "@/content/game";
import { hasGameArt, hasPlotArt } from "./art";
import { AYATO_H_PX, AYATO_W } from "@/lib/ayatoArt";
import type { SpotId } from "@/components/island/layout";
import type { HouseDef, IslandDef, PlotSite, Pt, Rect, XY } from "./islands/types";

/** あやとの背（ワールド単位）。表紙の島と同じ */
export const AVATAR_H = 60;
/**
 * 歩く速さ（ワールド単位/秒。G-132）。背の 1.83 倍/秒（背を 1.7m とすると約 3.1m/秒）。走るボタンは置かない。
 * ジョイスティック・押して歩く・キーボード・ほかの人の歩き・ペットが同じ数を読む
 */
export const WALK_SPEED = 110;
/** 歩く時間の決め（秒。G-133）。確かめる道具（`tools/sprites/gamedef.mjs`）と決まりの面がこの数を読む */
export const WALK_SEC = {
  /** 広場の真ん中 → 各地区の入口（近すぎても詰まって見えるので下限も持つ） */
  district: [6, 15],
  /** 地区の中の施設どうし（立つ所から立つ所） */
  inDistrict: 5,
  /** 降りる所（広場の真ん中）→ どの名所の予定地 */
  landmark: 40,
  /** 島の端から端（道の網のいちばん遠い2点） */
  across: 60,
} as const;
/**
 * 建物の背（ワールド単位。G-130）。家と施設は主人公の背の 4.5〜5.5 倍、名所は 300〜600（大きい名所は家の2倍まで）。
 * 絵はこの背に合わせて描く（`art.ts` の `townArt`・`plotArt`。絵の縮尺は背から決まる）
 */
export const BUILD_H = { house: [270, 330], landmark: [300, 600] } as const;
/** 木と街灯の背の帯（主人公の背の倍。G-130）。木 2.5〜4 倍・街灯 1.5 倍前後 */
export const PROP_H = { tree: [2.5, 4], lamp: [1.3, 1.7] } as const;
/** 絵の細かさの下限（1 ワールド単位あたりの px。G-130）。幅 292 の家なら 2,920px 以上 */
export const ART_PX_PER_UNIT = 10;
/**
 * 街並みの数（G-134〜G-137）。「人ぶん」は主人公の横幅（約 41 単位）
 * - yard … 前庭の奥行き（戸口から道のふち）と、同じ通りの中の差の上限
 * - gap … 同じ通りの隣り合う建物の足元の隙間と、同じ通りの中の差の上限
 * - align … 同じ通りの足元の道側のふちの差の上限
 * - road … 道の格ごとの幅
 * - emptySquare … 空き地の正方形（これが1つも入らない）・升
 */
export const STREET = {
  yard: { min: 20, max: 60, spread: 4 },
  gap: { min: 80, max: 125, spread: 8 },
  align: 2,
  road: { avenue: [150, 180], alley: [70, 100], lane: [50, 70] },
  emptySquare: 240,
  emptyCell: 20,
} as const;
/*
 * カメラの物差し（描き手 `scene.ts` と、表紙の止まった1枚 `GameIsland.tsx` が同じ数を読む）。
 * 止まった1枚は CSS で同じ位置に置くので、ここを変えたら絵を焼き直す（`tools/sprites/gameposter.mjs`）
 */
/**
 * 主人公の足元が、画面の縦のどこに居るか（0 が上ふち）。上の帯と下の指の両方から離す（interaction.md 1.5）。
 * 0.62 にしたのは、寄りで家の屋根と札を上に入れ、下の「島をながめる」の指から足元を離すため。
 * 最初の1枚は引きの窓（`IslandDef.poster`）に替わったので、この数で1枚を置き直すことはない
 */
export const FOOT = 0.62;
/**
 * 寄りで、スマホの画面の横幅に主人公が何人ぶん入るか（G-131。帯 3.6〜4.0）。
 * 3.8 から 4.0 へ（倍率 0.95 倍・見える広さ約 5% 増。決定の記録 0073。オーナー 2026-12-11「歩く時の視点を0.95倍くらいに広く」）
 */
export const ACROSS = 4.0;
/** @deprecated 横長の画面で縦に見せる世界（段 1 のとき）。寄せ引きの段と一緒に消える。代わりは `SPAN_H_NEAR` */
export const SPAN_H = 520;
/** これより幅の狭い枠は「スマホ」（横幅で倍率を決める）。広い枠は縦も見る */
export const PHONE_MAX = 640;
/**
 * カメラの物差し。「画面の横幅に主人公が何人ぶん入るか」の**主人公の横幅**（ワールド単位）。
 * 遊ぶ人の姿は人によって違うので、姿では決めない。表紙の島のあやと（背 60）の横幅で固定する
 */
export const FIGURE_W = (AVATAR_H * AYATO_W) / AYATO_H_PX;
/**
 * 近景の2段（G-131。オーナー 2026-12-09「寄りの場合に二段階ズーム切り替えボタン欲しい。大は今の感じ、小は縦長スマホで
 * 家が横幅全体見えて両端に0.3家くらい見えるイメージ」。記録 #362）。
 * 「大」（ちかく。歩く）は `sNear` のまま。「小」（見わたす。歩かずカメラだけ動く。G-144）は、スマホの画面の横幅に
 * **家1軒 × 黄金比**（1.618 = 家1軒 + 両端に 0.31 軒ずつ）を映す。白銀比（1.414）だと両端 0.21 軒で、言われた 0.3 軒に
 * 届かないので採らない。広い枠も同じ比で引く
 */
export type NearZoom = "big" | "small";
/** 住宅の代表の幅（単位）。島の住宅・施設16軒の描いた幅の中央値 299（2026-12-09 実測。`art.json` の縦横比 × 背）を丸めた値 */
export const HOUSE_W = 300;
/** 黄金比 */
export const GOLDEN = 1.618;
/**
 * 近景の「小」で、画面に映す世界の広さを「大」の何倍にするか（= 家の幅 × 黄金比 ÷ 主人公 4.0 人ぶん。約 2.93）。
 * 小が映す広さ（家1軒 × 黄金比）は大の倍率に寄らない。大を広げたぶん、この比が小さくなる
 */
export const NEAR_SMALL_K = (HOUSE_W * GOLDEN) / (FIGURE_W * ACROSS);

/*
 * ---------------------------------------------------------------- 0053 の引きと寄り（interaction.md 1.4〜1.6・2章・4章）
 *
 * **カメラ・札・会話の数は、ここの1か所に置く**（G-82・decisions 2章）。引きの並べかた（`farLayout.ts`）は
 * ここを import せず、`farIn()` が `FarIn.k` に詰めて渡す（`FAR_BOOT` に入る関数は外の名前を読めないため）。
 */
/**
 * 寄りで、広い枠の縦に見せる世界（ワールド単位。G-131）。主人公が画面の縦の約 0.19、家1軒（300）が縦に収まる。
 * 前は 200 で、主人公が縦の 0.30 を占め、家の戸口に立つと屋根も名前の札も画面の外、行き先はいつも見えなかった（2026-12-23）
 */
export const SPAN_H_NEAR = 320;
/** 寄りで、広い枠の倍率の下限（px/単位）。横に寝かせたスマホ（縦 390 前後）で、人が小さくなりすぎない */
export const NEAR_MIN_S = 1.6;
/** 会話中の足元の割合。板が下3割を覆うので、2人を上の6割に置く（interaction.md 4.7） */
export const FOOT_TALK = 0.5;
/** 引きの倍率の下限（px/単位。G-131）。建物2倍で、0.20 でも家は約 60px */
export const FAR_MIN = 0.2;
/**
 * スマホで、街の9軒が横幅に入らない島（Ver.4 の島は東西 2,080 単位）を、入るまで引くときの下限（G-82「スマホでは街の9軒が
 * ぜんぶ入る」）。390 で 0.18 前後・360 で 0.16 前後・320 で 0.145 前後になる
 */
export const FAR_MIN_PHONE = 0.14;
/** 広い枠で島ぜんぶを入れるときの外周の余白（8%） */
export const FAR_MARGIN = 1.08;
/** スマホの引きで、川と石の橋を入れるために西へ寄せる上限（単位）。島ごとの値は `IslandDef.far.westLean` */
export const FAR_WEST_LEAN = 70;
/** 引きで、島の幅が枠に入るかを測るときに残す px（interaction.md 1.4 の EDGE） */
export const FAR_EDGE = 16;
/** 引きの札の字（px）。入らない枠だけ floor まで下げる */
export const SIGN_PX_FAR = { phone: 14, wide: 15, floor: 13 } as const;
/** 引きの札の高さ（px） */
export const PLATE_H = { phone: 26, wide: 28 } as const;
/** 引きの札の置きかた（px。interaction.md 2.1〜2.3） */
export const FAR_PLATE = {
  /** 札の幅 = max(minW, 字数 × 字 + pad) */
  minW: 48,
  pad: 16,
  /** 押せる面の縦 */
  tapH: 48,
  /** 札どうし・HUD・枠のふち・ほかの絵との間（これ未満は当たり） */
  gap: 4,
  hudGap: 2,
  edge: 8,
  artGap: 2,
  /** 屋根の上・足元の下に空ける間 */
  lift: 4,
  /** 札のまん中から家の札の点までの長さの上限と、引き出し線を引く長さ */
  maxLead: 108,
  /** 札が、どの絵にも掛からない所を探してよい長さ。近くに無ければ札の無い建物の屋根に掛け、札の付いた家には artLap まで掛ける */
  nearLead: 34,
  artLap: 18,
  stray: 20,
  leadLine: 24,
  /** 遊びの場所の小さい札（広い枠だけ）の字と高さ */
  placePx: 13,
  placeH: 24,
} as const;
/** 引きのよけ（札・家の絵が HUD に掛かるときに動かす px。step きざみで max まで） */
export const FAR_NUDGE = { step: 2, max: 398 } as const;
/** 住人と話せる近さ（単位。`hypot(dx, dy·1.4)`） */
export const TALK_REACH = 56;
/**
 * **体1つ分**（足元どうし。縦は 1.4 倍で測る）。主人公と住人の絵が重ならない幅（`scene.ts` の `KEEPER_SIDE` と同じ 44）。
 * 住人は、話す相手（決めるボタンの的）になっても、立ち止まった主人公のこの内には立たない。前は的になった住人だけ空ける
 * 距離に縛らなかったので、主人公の上へ歩いてきて同じ位置に重なり、2人が1人に見えた（受入の審査 2026-12-16。
 * `phone-story-c1-folk`）。話す近さ `TALK_REACH` より小さいので、よけたあとも「話す」は出たまま
 */
export const BODY_GAP = 44;
/** 足元どうしの近さ（縦は 1.4 倍。話す近さ・空ける距離と同じ物差し） */
export const footDist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, (ay - by) * 1.4);
/**
 * 主人公の体1つ分の内に居る相手が、よけて立つ点。主人公の左右の横（相手が居た側を先に。`ok` が通す方）で、
 * 足元から `BODY_GAP` より少し外・`TALK_REACH` の内。左右ともふさがっていれば主人公の奥（北）。内に居なければ null
 * @param fx 相手の足元
 * @param fy 相手の足元
 * @param mx 主人公の足元
 * @param my 主人公の足元
 * @param ok 立ってよい点か（歩ける・通れない物から空いている・車道でない）
 * @return よけて立つ点（よけなくてよい・よける所が無いなら null）
 */
export function asideOf(fx: number, fy: number, mx: number, my: number, ok: (x: number, y: number) => boolean): { x: number; y: number } | null {
  if (footDist(fx, fy, mx, my) >= BODY_GAP) return null;
  const d = BODY_GAP + 4;
  const first = fx >= mx ? 1 : -1;
  const pts = [
    { x: mx + first * d, y: my - 2 },
    { x: mx - first * d, y: my - 2 },
    { x: mx, y: my - d / 1.4 },
  ];
  return pts.find((p) => ok(p.x, p.y)) ?? null;
}
/** 大通り（`asphalt`）の両がわの歩道の帯の幅（道の幅に対する割合。`ground.ts` の `paintTown` が塗る `p.w * 0.16` と同じ） */
export const SIDEWALK_K = 0.16;
/** 点から折れ線までの近さ */
function lineDist(x: number, y: number, pts: readonly (readonly [number, number])[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const dx = pts[i][0] - ax;
    const dy = pts[i][1] - ay;
    const L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
/**
 * その点が大通りの**車道**の上か（歩道の帯と縁石を除いた、まん中のアスファルト）。住人は車道を行き先・家に選ばない
 * （受入の審査 2026-12-16「住人が車道に立つ」。降り立つ点のまわりの輪は、歩ける所の3割が車道だった）
 * @param def 島の定義
 * @param x 足元
 * @param y 足元
 * @return 車道の上か
 */
export function onCarriage(def: Pick<IslandDef, "paths">, x: number, y: number): boolean {
  return def.paths.some((p) => p.surface === "asphalt" && lineDist(x, y, p.pts) < p.w / 2 - Math.round(p.w * SIDEWALK_K));
}
/** 引き↔寄りの切り替えの長さ（ミリ秒。動きを減らす設定では 0） */
export const TRANSITION_MS = 400;
/** A* の格子（単位）。24 だと幅 32 の北の歩み板に格子の中心が乗らないことがある */
export const CELL = 16;

/** 寄りの倍率（px/単位）。スマホは横幅で、広い枠は縦も見る（interaction.md 1.5） */
export function sNear(W: number, H: number): number {
  const byW = W / (FIGURE_W * ACROSS);
  return W < PHONE_MAX ? byW : Math.min(byW, Math.max(NEAR_MIN_S, H / SPAN_H_NEAR));
}

/** 畑の柵の当たりの厚み（単位。辺の線から内と外へ、この半分ずつ）。G-150 */
export const FARM_FENCE_T = 16;
/** 畑の門の通れる幅の半分（単位）。主人公の横幅（約 30）が門の柱に掛からずに通れる */
export const FARM_GATE_HALF = 34;
/**
 * 畑の柵の当たり（G-150）。柵の4辺を細い矩形にして返し、門（`gate`）が乗る辺だけは門の幅を空ける。
 * 柵の中は当たりを持たないので、畝の上を歩ける（区画に近づくと、決めるボタンがその区画に効く）
 */
export function farmFence(f: { box: Rect; gate: XY }): Rect[] {
  const [x0, y0, x1, y1] = f.box;
  const [gx, gy] = f.gate;
  const h = FARM_FENCE_T / 2;
  const G = FARM_GATE_HALF;
  /* 辺ごとに、門がその辺の上に在れば2つに割る */
  const across = (y: number): Rect[] =>
    Math.abs(gy - y) < 2 ? [[x0 - h, y - h, gx - G, y + h], [gx + G, y - h, x1 + h, y + h]] : [[x0 - h, y - h, x1 + h, y + h]];
  const down = (x: number): Rect[] =>
    Math.abs(gx - x) < 2 ? [[x - h, y0 - h, x + h, gy - G], [x - h, gy + G, x + h, y1 + h]] : [[x - h, y0 - h, x + h, y1 + h]];
  return [...across(y0), ...across(y1), ...down(x0), ...down(x1)];
}

/** これより近づいたら、その遊び場の札（大きいボタン1つ）が出る */
export const REACH = 112;
/** かまどの広場は広いので、広場の中ならどこでも（立つ所は北の門の内。南のふちまで 260） */
export const REACH_KITCHEN = 290;
/**
 * 畑は点ではなく柵の外形から測る（決定の記録 0066 段3）。外形から 60 単位の内で決めるボタンを出す。
 * 柵の西の端の区画は門の前から 217 離れていて、点からの `REACH` では柵の南を歩く人に札が出ない
 */
export const REACH_FARM = 60;

/** 遊び場（押せば札が開くもの）の種類。着せ替えの家は decisions2 1-7（板をつなぐのは包み D） */
export type SpotKind = "town" | "market" | "recipe" | "kitchen" | "errand" | "plot" | "wardrobe" | "petshop" | "store" | "farm";

export type Spot = {
  /** 遊び場の鍵。街は `town:<SpotId>`、予定地は `plot:<id>` */
  id: string;
  kind: SpotKind;
  /** 近づいたかを測る点（入口の前の立つ所） */
  x: number;
  y: number;
  /** 街の入口なら、どの軒か */
  town?: SpotId;
  /** 予定地なら、どの予定地か */
  plot?: string;
};

/** 道の網の升（単位。G-133 の歩く秒・G-137 の空き地の升と同じ 20） */
export const ROAD_CELL = 20;

/** 建物1つ（家・施設・名所の予定地）。街並みの決まり（G-134）と歩く秒を数える道具が読む */
export type Building = {
  id: string;
  /** home は Ver.4 の島の型で描く建物（一般住宅と新しい施設の建物。`IslandDef.homes`） */
  kind: "house" | "facility" | "landmark" | "home";
  /** 高さの帯（Ver.4 の島の型で描く建物だけ。VU-52） */
  band?: import("./islands/types").HeightBand;
  /** 属する通り（`PathDef.id`） */
  street: string | null;
  /** 戸口の点（足元の正面のまん中） */
  door: XY;
  foot: Rect;
  stand: XY;
  h: number;
};

/** 細かくした川の点（中心と、その所の川幅） */
export type RiverPt = { x: number; y: number; w: number };
/** 橋1本（初日の橋・予定地が建つと開く橋・空き地に割り当てた橋をまとめた形） */
export type GeoBridge = { id: string; ends: [XY, XY]; artW: number; walkW: number; dayOne: boolean; plot?: string };

export type Geo = ReturnType<typeof makeGeo>;

/**
 * 折れ線を Catmull-Rom で n 分割して細かくする（川を角の無い曲がりにするため。interaction.md 6.2）。
 * 川幅は元の2点のあいだを線形に補う（曲線の上で幅が波打たないように）
 */
export function subdivideRiver(pts: readonly RiverPt[], n = 4): RiverPt[] {
  if (pts.length < 2) return pts.slice();
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const out: RiverPt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), w: p1.w + (p2.w - p1.w) * t });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

/** 点が多角形の中か（偶奇） */
function inPoly(x: number, y: number, poly: readonly XY[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
/** 点から線分への距離 */
function segDist(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}
/** 点から矩形 [左, 上, 右, 下] への距離（中なら 0）。縦は `sy` 倍して測る（近景の近さは縦を 1.4 倍に見る） */
export function rectDist(x: number, y: number, r: Rect, sy = 1): number {
  const dx = Math.max(r[0] - x, 0, x - r[2]);
  const dy = Math.max(r[1] - y, 0, y - r[3]);
  return Math.hypot(dx, dy * sy);
}
/** 点から折れ線への距離 */
export function polyDist(x: number, y: number, pts: readonly XY[]): number {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  return d;
}

/** 定義1つから、歩ける所・遊び場・置き場を組む（PlayLayer が毎回の描画で組み直すので、組むのは軽く） */
export function makeGeo(def: IslandDef) {
  const { shore, sand, river, kitchen } = def;

  /** 島の輪郭の半径（中心からの角度 a ラジアン。北が 0、時計回り） */
  function shoreRadius(a: number): number {
    const n = shore.radii.length;
    const t = (((a / (Math.PI * 2)) * n) % n + n) % n;
    const i = Math.floor(t);
    const f = t - i;
    const r0 = shore.radii[i];
    const r1 = shore.radii[(i + 1) % n];
    const s = f * f * (3 - 2 * f);
    return r0 + (r1 - r0) * s;
  }
  /** その点が、陸（砂浜の内側から `inset` だけ入った所）か */
  function onLand(x: number, y: number, inset = 0): boolean {
    const dx = x - shore.cx;
    const dy = (y - shore.cy) / shore.squash;
    const a = Math.atan2(dx, -dy);
    return Math.hypot(dx, dy) <= shoreRadius(a) - inset;
  }

  /* ---- 川（折れ線） ---- */
  /** 細かくした中心線（源から河口へ）。地面の絵（`ground.ts`）もこの点で塗る */
  const riverPath: RiverPt[] = river ? subdivideRiver(river.points, 4) : [];
  const bank = river?.bank ?? 0;
  const pool = river?.waterfall?.pool ?? null;
  /** 滝つぼは横に広い楕円（地面の絵と同じ形）。縦の半径は r の 0.65 */
  const POOL_RY = 0.65;
  /* 川から遠い点は、線分を1本ずつ見ないで先に帰す（歩けるかは 1 フレームに何度も聞かれる） */
  const riverBox = (() => {
    if (!riverPath.length) return null;
    const m = Math.max(...riverPath.map((p) => p.w)) / 2 + bank + 2;
    return [
      Math.min(...riverPath.map((p) => p.x)) - m,
      Math.min(...riverPath.map((p) => p.y)) - m,
      Math.max(...riverPath.map((p) => p.x)) + m,
      Math.max(...riverPath.map((p) => p.y)) + m,
    ];
  })();
  /**
   * 川の中心線への最短距離 `d` と、その所の川幅 `w`（線形補間）。`i` は最寄りの区間、`side` は流れに向かって
   * 右（+1）か左（−1）か
   */
  function riverDist(x: number, y: number): { d: number; w: number; i: number; side: number } {
    let best = { d: Infinity, w: 0, i: -1, side: 0 };
    for (let i = 0; i < riverPath.length - 1; i++) {
      const a = riverPath[i];
      const b = riverPath[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const px = a.x + dx * t;
      const py = a.y + dy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < best.d) best = { d, w: a.w + (b.w - a.w) * t, i, side: Math.sign(dx * (y - a.y) - dy * (x - a.x)) || 1 };
    }
    return best;
  }
  /** 川のいちばん広い所の幅の半分 */
  const riverHalf = riverPath.length ? Math.max(...riverPath.map((p) => p.w)) / 2 : 0;
  /**
   * 川の中心線から「その所の川幅の半分 + `pad`」より近いか（`riverDist` で測って比べるのと同じ答え）。
   * 線分を囲む箱が「いちばん広い川幅の半分 + `pad`」より遠い線分は、測らずに飛ばす——最寄りがそこなら、
   * どの線分からも川幅の半分より遠く、答えは必ず「外」になる
   */
  function withinRiver(x: number, y: number, pad: number): boolean {
    const reach = riverHalf + pad;
    let d = Infinity;
    let half = 0;
    for (let i = 0; i < riverPath.length - 1; i++) {
      const a = riverPath[i];
      const b = riverPath[i + 1];
      if ((a.x < b.x ? a.x : b.x) - x > reach || x - (a.x > b.x ? a.x : b.x) > reach || (a.y < b.y ? a.y : b.y) - y > reach || y - (a.y > b.y ? a.y : b.y) > reach) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      const e = Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
      if (e < d) {
        d = e;
        half = (a.w + (b.w - a.w) * t) / 2;
      }
    }
    return d < half + pad;
  }
  /** 遠い点は距離を測らずに「川の外」と答える（`riverBox` の外） */
  const nearRiver = (x: number, y: number) =>
    !!riverBox && x >= riverBox[0] && y >= riverBox[1] && x <= riverBox[2] && y <= riverBox[3];
  const inPool = (x: number, y: number, pad = 0) =>
    !!pool && ((x - pool.x) / (pool.r + pad)) ** 2 + ((y - pool.y) / (pool.r * POOL_RY + pad)) ** 2 < 1;
  /** 水の中か（滝つぼも水。橋の下も水——歩けるかは `walkable` が橋と合わせて見る） */
  function inRiver(x: number, y: number): boolean {
    if (inPool(x, y)) return true;
    return nearRiver(x, y) && withinRiver(x, y, 0);
  }
  /** 岸の雪の土手を含めて川か（木と飾りを避ける） */
  function inBank(x: number, y: number): boolean {
    if (inPool(x, y, bank)) return true;
    return nearRiver(x, y) && withinRiver(x, y, bank);
  }
  /** @deprecated 東西の正弦の川の中心線（0053 の前）。折れ線の川には無いので、いつも島の外を返す。使う所が無くなったら消す */
  const riverY = (_x: number) => -1e9;

  /* ---- 予定地（いま在る `PLOTS` のぶん）と、橋 ---- */
  /* 建った絵がまだ無い予定地は島に出さない（一覧では足場の絵。統合 2026-12-09） */
  const known = new Set(PLOTS.filter((p) => hasPlotArt(p.id)).map((p) => p.id));
  /**
   * 描いて遊び場にする予定地。`plotSites` に、空き地（とはみ出しの区画）のうち割り当てた候補が `PLOTS` に入ったものを足す。
   * 空き地は `PLOTS` に行が入るまで描かない（`reservedRule.drawing`）——毎週の1行の足し算で、置き場がひとりでに決まる
   */
  const sites: PlotSite[] = [
    ...def.plotSites.filter((p) => hasPlotArt(p.id)),
    ...[...def.reservedSites, ...def.overflowZones.flatMap((z) => (z.lot ? [z.lot] : []))]
      .filter((s) => s.plot && known.has(s.plot) && !def.plotSites.some((p) => p.id === s.plot))
      .map(
        (s): PlotSite => ({
          id: s.plot!,
          terrainKind: s.terrainKind,
          x: s.x,
          y: s.y,
          w: s.w,
          d: s.d,
          h: s.hMax,
          stand: s.stand,
          before: `${s.plot}:plan`,
          built: `${s.plot}:built`,
          ...(s.bridge ? { bridge: s.bridge.id } : {}),
          ...(s.sign ? { sign: s.sign } : {}),
        }),
      ),
  ];
  /** 橋ぜんぶ（初日の橋・予定地の橋・空き地に割り当てた橋） */
  const bridges: GeoBridge[] = [
    ...def.bridges.map((b) => ({ id: b.id, ends: b.ends, artW: b.artW, walkW: b.walkW, dayOne: b.dayOne, plot: b.plot })),
    ...def.reservedSites
      .filter((s) => s.bridge && s.plot && !def.bridges.some((b) => b.id === s.bridge!.id))
      .map((s) => ({ ...s.bridge!, dayOne: false, plot: s.plot })),
  ];
  /** 建った予定地（`setOpen` で受ける）。橋の開け閉めに使う */
  let open: Record<string, boolean> = {};
  /** 建った予定地を受け、渡れる橋を替える（`scene.setView` から呼ぶ）。描き手は替わったら道さがしの升を組み直す */
  function setOpen(built: Record<string, boolean>) {
    open = { ...built };
  }
  /** その橋をいま渡れるか（初日の橋か、予定地が建った橋） */
  const isOpen = (b: GeoBridge) => b.dayOne || (!!b.plot && !!open[b.plot]);
  /** その予定地が建っているか（建った橋の予定地は、足元を歩ける。`grid.ts` が読む） */
  const isBuilt = (plot: string) => !!open[plot];
  /** 開いている橋の板の帯の上か。両端を結ぶ線から walkW/2 以内 */
  function onBridge(x: number, y: number): boolean {
    for (const b of bridges) {
      if (!isOpen(b)) continue;
      const [[ax, ay], [bx, by]] = b.ends;
      if (segDist(x, y, ax, ay, bx, by) < b.walkW / 2) return true;
    }
    return false;
  }
  /** 冒険の入口の桟橋の上か（海へ出ている板も歩ける） */
  const pier = def.errand.pier;
  const onPier = (x: number, y: number) => segDist(x, y, pier.from[0], pier.from[1], pier.to[0], pier.to[1]) < pier.w / 2;

  /* ---- 歩けない所 ---- */
  /** 丘の崖（`blocks`）。城の丘は頂（`open.top`）と上る道（`open.paths` の道幅の内）だけ歩ける */
  const hillBlocks = def.hills
    .filter((h) => h.blocks)
    .map((h) => {
      const xs = h.poly.map((p) => p[0]);
      const ys = h.poly.map((p) => p[1]);
      const trails = (h.open?.paths ?? [])
        .map((id) => def.paths.find((p) => p.id === id))
        .filter((p): p is IslandDef["paths"][number] => !!p);
      return { h, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], trails };
    });
  function inCliff(x: number, y: number): boolean {
    for (const { h, box, trails } of hillBlocks) {
      if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) continue;
      if (!inPoly(x, y, h.poly)) continue;
      if (h.open?.top && inPoly(x, y, h.open.top)) return false;
      if (trails.some((p) => polyDist(x, y, p.pts) < p.w / 2)) return false;
      return true;
    }
    return false;
  }
  /** 家・予定地・回廊の足元 [左, 上, 右, 下]。橋の予定地は、建つまでだけ（建つと板の上を歩く） */
  const feet: { id: string; r: Rect; plot?: string }[] = [
    ...Object.entries(def.town).map(([id, h]) => ({ id: `town:${id}`, r: footOf(h) })),
    { id: "recipe", r: footOf(def.recipe) },
    ...(def.wardrobe ? [{ id: "wardrobe", r: footOf(def.wardrobe) }] : []),
    ...(def.petShop ? [{ id: "petshop", r: footOf(def.petShop) }] : []),
    ...(def.store ? [{ id: "store", r: footOf(def.store) }] : []),
    /* 第2版の新しい施設は、絵が届いてから足元を持つ（描いていない建物に当たると、見えない壁になる） */
    ...newFacilities(def).filter(([, h]) => hasGameArt(h.art)).map(([id, h]) => ({ id, r: footOf(h) })),
    ...sites.map((s) => ({
      id: `plot:${s.id}`,
      r: [s.x - s.w / 2, s.y - s.d, s.x + s.w / 2, s.y] as Rect,
      ...(s.bridge ? { plot: s.id } : {}),
    })),
    ...(kitchen.colonnade ?? []).map((c) => ({ id: c.id, r: c.foot })),
    /* 型で描く建物（Ver.4 の島の一般住宅と新しい施設の建物。VU-55〜VU-57）。絵の有る無しにかかわらず足元を持つ（描き手が型から描く） */
    ...(def.homes ?? []).map((h) => ({ id: h.id, r: footOf(h) })),
    /* 畑は柵の4辺だけが当たり。柵の中（畝の上も）は歩ける・門の幅は空ける（G-150。0066 段2 の「柵の中は歩けない」を改めた） */
    ...(def.farm ? farmFence(def.farm).map((r) => ({ id: "farm", r })) : []),
  ];
  /* 歩けるかは1コマに何度も聞かれ、足元は100近くある。1つごとに関数を呼ばない */
  const inFoot = (x: number, y: number) => {
    for (const f of feet) {
      const r = f.r;
      if (x > r[0] && x < r[2] && y > r[1] && y < r[3] && !(f.plot && open[f.plot])) return true;
    }
    return false;
  };
  const pond = def.pond;
  const inPond = (x: number, y: number) => !!pond && ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1;
  const spring = def.hotSpring;
  /** 湯だまり（地面の絵と同じ横長の楕円） */
  const inSpring = (x: number, y: number) =>
    !!spring && ((x - spring.x) / spring.r) ** 2 + ((y - spring.y) / (spring.r * POOL_RY)) ** 2 < 1;

  /**
   * 歩いてよい所か（飾りの当たりは描き手が別に見る）:
   * 陸か桟橋 ∧（水の外 ∨ 開いた橋の上）∧ 崖の外 ∧ 池と湯の外 ∧ 家と予定地の足元の外
   */
  function walkable(x: number, y: number): boolean {
    if (!onLand(x, y, sand * 0.45) && !onPier(x, y)) return false;
    if (inRiver(x, y) && !onBridge(x, y)) return false;
    if (inCliff(x, y) || inPond(x, y) || inSpring(x, y)) return false;
    return !inFoot(x, y);
  }

  /* ---- 置き場と遊び場 ---- */
  /** かまどの広場の入口（北の回廊のまん中の口）。ぶどう棚をくぐって入る */
  const kitchenGate = { x: kitchen.gate[0], y: kitchen.gate[1] };
  /**
   * かまどの置き場。**広場のまん中を空けて、輪に並べる**（まん中が遊ぶ人の立つ所）。
   * `STOVES` の並び（開く順）で、**入口に近い口から**開く。同じ近さなら輪の角度の順（東の口が先。並べ替えは安定）。
   * 開いていない口も布をかけて置いてある
   */
  const stoveAt: Record<string, Pt> = (() => {
    const ring = Array.from({ length: STOVES.length }, (_, i) => {
      const a = -Math.PI / 2 + Math.PI / STOVES.length + (i * Math.PI * 2) / STOVES.length;
      /* 輪の半径は広場の楕円の 0.8 倍（広場の大きさに合わせる。前は 190・112 の決め打ち） */
      return { x: Math.round(kitchen.x + Math.cos(a) * kitchen.rx * 0.8), y: Math.round(kitchen.y + 4 + Math.sin(a) * kitchen.ry * 0.8) };
    });
    ring.sort((a, b) => Math.hypot(a.x - kitchenGate.x, a.y - kitchenGate.y) - Math.hypot(b.x - kitchenGate.x, b.y - kitchenGate.y));
    return Object.fromEntries(STOVES.map((s, i) => [s.id, ring[i]]));
  })();
  /**
   * 畑の区画の置き場（`FIELDS` の id → 足元のまん中の x と前のふちの y）。**門の前に近い区画から開く**
   * （かまどの輪の `stoveAt` と同じ決まり。決定の記録 0066 表2）。同じ近さなら定義の順（並べ替えは安定）
   */
  const fieldAt: Record<string, Pt> = (() => {
    const f = def.farm;
    if (!f) return {};
    const [sx, sy] = f.stand;
    const beds = f.beds.map(([x, y]) => ({ x, y }));
    beds.sort((a, b) => Math.hypot(a.x - sx, a.y - sy) - Math.hypot(b.x - sx, b.y - sy));
    return Object.fromEntries(FIELDS.slice(0, beds.length).map((u, i) => [u.id, beds[i]]));
  })();
  /** 畑の柵の外形からの近さ（近景の近さと同じく縦を 1.4 倍。柵の中は 0）。無い島は無限 */
  const farmDist = (x: number, y: number) => (def.farm ? rectDist(x, y, def.farm.box, 1.4) : Infinity);
  /** 予定地の足元（前のまん中）。描き手がこの点に「建つ前」「建った」の絵を置く */
  const plotAt: Record<string, Pt> = Object.fromEntries(sites.map((s) => [s.id, { x: s.x, y: s.y }]));
  /** @deprecated 予定地の格子の余り。0053 では空き地を割り当てるまで描かないので、いつも空。統合の最後に消す */
  const spareLots: Pt[] = [];

  const spots: Spot[] = [
    ...(Object.entries(def.town) as [SpotId, HouseDef][]).map(([id, h]) => ({
      id: `town:${id}`,
      kind: "town" as const,
      town: id,
      x: h.stand[0],
      y: h.stand[1],
    })),
    { id: "market", kind: "market", x: def.market.stand[0], y: def.market.stand[1] },
    { id: "recipe", kind: "recipe", x: def.recipe.stand[0], y: def.recipe.stand[1] },
    { id: "kitchen", kind: "kitchen", x: kitchen.stand[0], y: kitchen.stand[1] },
    /* 冒険の入口は、門をくぐった桟橋の手前 */
    { id: "errand", kind: "errand", x: def.errand.stand[0], y: def.errand.stand[1] },
    ...sites.map((s) => ({ id: `plot:${s.id}`, kind: "plot" as const, plot: s.id, x: s.stand[0], y: s.stand[1] })),
    ...(def.wardrobe ? [{ id: "wardrobe", kind: "wardrobe" as const, x: def.wardrobe.stand[0], y: def.wardrobe.stand[1] }] : []),
    ...(def.petShop ? [{ id: "petshop", kind: "petshop" as const, x: def.petShop.stand[0], y: def.petShop.stand[1] }] : []),
    /* 売店（市場の買い取り台。`keepers.ts`） */
    ...(def.store ? [{ id: "store", kind: "store" as const, x: def.store.stand[0], y: def.store.stand[1] }] : []),
    /* 島の畑（立つ所は門の前。近さは柵の外形から測る `farmDist`。決定の記録 0066 段4） */
    ...(def.farm ? [{ id: "farm", kind: "farm" as const, x: def.farm.stand[0], y: def.farm.stand[1] }] : []),
  ];
  const spotById = (id: string) => spots.find((s) => s.id === id);

  /**
   * 建物（家・施設・名所の予定地）の一覧。街並みの決まり（G-134）と歩く秒（G-133）を数える道具が読む。
   * `door` は戸口の点（足元の正面のまん中）、`foot` は足元の矩形、`stand` は立つ所
   */
  function buildings(): Building[] {
    const out: Building[] = [];
    const one = (id: string, kind: "house" | "facility", h: HouseDef) =>
      out.push({ id, kind, street: h.street ?? null, door: [h.x, h.y], foot: footOf(h), stand: h.stand, h: h.h });
    for (const [id, h] of Object.entries(def.town)) one(`town:${id}`, "house", h);
    one("recipe", "facility", def.recipe);
    if (def.store) one("store", "facility", def.store);
    if (def.petShop) one("petshop", "facility", def.petShop);
    if (def.wardrobe) one("wardrobe", "facility", def.wardrobe);
    /* 型で描く施設の建物（`homes` の `spot`）と同じ施設は、型の建物の1軒として数える（足元を2重に数えない） */
    for (const [id, h] of newFacilities(def)) if (!(def.homes ?? []).some((x) => x.spot === id)) one(id, "facility", h);
    for (const h of def.homes ?? []) out.push({ id: h.id, kind: "home", band: h.band, street: h.street, door: [h.x, h.y], foot: footOf(h), stand: h.stand, h: h.h });
    /* 名所は、絵の有る無しにかかわらず置き場ぜんぶ（絵が届いた日に、並びを崩さずに建つ） */
    for (const p of def.plotSites)
      out.push({ id: `plot:${p.id}`, kind: "landmark", street: p.street ?? null, door: [p.x, p.y], foot: [p.x - p.w / 2, p.y - p.d, p.x + p.w / 2, p.y], stand: p.stand, h: p.h });
    for (const r of def.reservedSites)
      out.push({
        id: `plot:${r.plot ?? r.id}`,
        kind: "landmark",
        street: r.street ?? null,
        door: [r.x, r.y],
        foot: [r.x - r.w / 2, r.y - r.d, r.x + r.w / 2, r.y],
        stand: r.stand,
        h: r.hMax,
      });
    return out;
  }

  /**
   * **道の網**（G-133 の「道の網の上の最短」）。島を `ROAD_CELL` 単位の升に切り、道（`paths` の幅の内）・広場（`areas`）・
   * 開いている橋の板の上のうち、歩ける升だけをつなぐ。戸口・立つ所は、いちばん近い道の升へまっすぐ歩いてから網に乗る。
   * 道具が数えるだけなので、描き手は呼ばない（升を組むのに数十ミリ秒かかる）
   */
  function roadNet() {
    const C = ROAD_CELL;
    const GW = Math.ceil(def.world.w / C);
    const GH = Math.ceil(def.world.h / C);
    const road = new Uint8Array(GW * GH);
    const ctr = (i: number) => (i + 0.5) * C;
    for (let j = 0; j < GH; j++) {
      for (let i = 0; i < GW; i++) {
        const x = ctr(i);
        const y = ctr(j);
        if (!walkable(x, y)) continue;
        const onPath = def.paths.some((p) => polyDist(x, y, p.pts) <= p.w / 2);
        const onArea = !onPath && def.areas.some((a) => ((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 <= 1);
        if (onPath || onArea || onBridge(x, y)) road[j * GW + i] = 1;
      }
    }
    /** 点から網へ乗る升と、そこまでの距離（いちばん近い道の升。`reach` 単位より遠ければ null） */
    function entry(x: number, y: number, reach = 240): { c: number; d: number } | null {
      const r = Math.ceil(reach / C);
      const ci = Math.floor(x / C);
      const cj = Math.floor(y / C);
      let best: { c: number; d: number } | null = null;
      for (let j = Math.max(0, cj - r); j <= Math.min(GH - 1, cj + r); j++) {
        for (let i = Math.max(0, ci - r); i <= Math.min(GW - 1, ci + r); i++) {
          if (!road[j * GW + i]) continue;
          const d = Math.hypot(ctr(i) - x, ctr(j) - y);
          if (d <= reach && (!best || d < best.d)) best = { c: j * GW + i, d };
        }
      }
      return best;
    }
    const STEP: [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2],
    ];
    /** 網の上の最短（ダイクストラ。8 方向）。from の升からの距離の表 */
    function field(from: number[], start: number[] = from.map(() => 0)): Float64Array {
      const dist = new Float64Array(GW * GH).fill(Infinity);
      /* 二分ヒープ（升の数が多いので、配列を毎回並べ替えない） */
      const hd: number[] = [];
      const hc: number[] = [];
      const swap = (a: number, b: number) => {
        [hd[a], hd[b]] = [hd[b], hd[a]];
        [hc[a], hc[b]] = [hc[b], hc[a]];
      };
      const push = (d: number, c: number) => {
        hd.push(d);
        hc.push(c);
        let k = hd.length - 1;
        while (k > 0) {
          const p = (k - 1) >> 1;
          if (hd[p] <= hd[k]) break;
          swap(p, k);
          k = p;
        }
      };
      const pop = (): [number, number] => {
        const top: [number, number] = [hd[0], hc[0]];
        const ld = hd.pop()!;
        const lc = hc.pop()!;
        if (hd.length) {
          hd[0] = ld;
          hc[0] = lc;
          let k = 0;
          for (;;) {
            const l = k * 2 + 1;
            const r = l + 1;
            let m = k;
            if (l < hd.length && hd[l] < hd[m]) m = l;
            if (r < hd.length && hd[r] < hd[m]) m = r;
            if (m === k) break;
            swap(m, k);
            k = m;
          }
        }
        return top;
      };
      from.forEach((c, n) => {
        dist[c] = Math.min(dist[c], start[n]);
        push(dist[c], c);
      });
      while (hd.length) {
        const [d, c] = pop();
        if (d > dist[c]) continue;
        const i = c % GW;
        const j = (c / GW) | 0;
        for (const [di, dj, w] of STEP) {
          const ni = i + di;
          const nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
          const n = nj * GW + ni;
          if (!road[n]) continue;
          /* 斜めは、角の2升も道のときだけ（建物の角を斜めに抜けない） */
          if (di && dj && (!road[j * GW + ni] || !road[nj * GW + i])) continue;
          const nd = d + w * C;
          if (nd < dist[n]) {
            dist[n] = nd;
            push(nd, n);
          }
        }
      }
      return dist;
    }
    /** 2点のあいだの網の上の最短（単位）。網に乗れなければ Infinity */
    function between(a: XY, b: XY): number {
      const ea = entry(a[0], a[1]);
      const eb = entry(b[0], b[1]);
      if (!ea || !eb) return Infinity;
      return field([ea.c], [ea.d])[eb.c] + eb.d;
    }
    /** 網のいちばん遠い2点（二度の掃き出し）。島の端から端 */
    function across(from: XY): { d: number; a: XY; b: XY } {
      const e = entry(from[0], from[1]);
      if (!e) return { d: Infinity, a: from, b: from };
      const far = (f: Float64Array) => {
        let c = -1;
        for (let k = 0; k < f.length; k++) if (f[k] < Infinity && (c < 0 || f[k] > f[c])) c = k;
        return c;
      };
      const a = far(field([e.c]));
      const fa = field([a]);
      const b = far(fa);
      return { d: fa[b], a: [ctr(a % GW), ctr((a / GW) | 0)], b: [ctr(b % GW), ctr((b / GW) | 0)] };
    }
    return { GW, GH, cell: C, road, entry, field, between, across };
  }

  /** 地区の遊び場の鍵 → 立つ所（新しい施設は `seedShed`・`vet`・`coop` の鍵で） */
  function standOf(id: string): XY | null {
    const s = spotById(id);
    if (s) return [s.x, s.y];
    const f = newFacilities(def).find(([k]) => k === id);
    return f ? f[1].stand : null;
  }

  /**
   * 歩く秒の表（G-133）。数を書き写さずに、置き場からその場で道の網の上の最短で数える。
   * 決めの秒（`WALK_SEC`）を超えていないかは、確かめる道具（`gamedef.mjs`）がこれを読んで見る。
   * 地区の中は、組ごとの秒（`pairs`）・いちばん遠い組（`worst`）・隣どうしの鎖のいちばん長い1歩（`chain`。
   * どの施設からも 5 秒以内に次の施設へ行けるか。最小全域木のいちばん長い辺）を返す
   */
  function walkPlan() {
    const net = roadNet();
    const sec = (d: number) => Math.round((d / WALK_SPEED) * 10) / 10;
    const sq: XY = [def.square.x, def.square.y];
    const e0 = net.entry(sq[0], sq[1]);
    const fromSq = e0 ? net.field([e0.c], [e0.d]) : null;
    const fromSquare = (p: XY) => {
      const e = net.entry(p[0], p[1]);
      return e && fromSq ? fromSq[e.c] + e.d : Infinity;
    };
    const districts = Object.fromEntries((def.districts ?? []).map((d) => [d.id, sec(fromSquare(d.entrance))]));
    const inDistrict = Object.fromEntries(
      (def.districts ?? [])
        .filter((d) => d.id !== "town")
        .map((d) => {
          const pts = d.spots.map((id) => [id, standOf(id)] as const).filter((q): q is readonly [string, XY] => !!q[1]);
          const pairs: { a: string; b: string; s: number }[] = [];
          for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) pairs.push({ a: pts[i][0], b: pts[j][0], s: sec(net.between(pts[i][1], pts[j][1])) });
          const worst = pairs.reduce<(typeof pairs)[number] | null>((m, p) => (!m || p.s > m.s ? p : m), null);
          /* 鎖: プリム法で、つながった組の中のいちばん長い1歩 */
          const inTree = new Set<string>(pts.length ? [pts[0][0]] : []);
          let chain = 0;
          while (inTree.size < pts.length) {
            let best: (typeof pairs)[number] | null = null;
            for (const p of pairs) if (inTree.has(p.a) !== inTree.has(p.b) && (!best || p.s < best.s)) best = p;
            if (!best) {
              chain = Infinity;
              break;
            }
            chain = Math.max(chain, best.s);
            inTree.add(best.a);
            inTree.add(best.b);
          }
          return [d.id, { pairs, worst, chain }];
        }),
    );
    const landmarks = Object.fromEntries(buildings().filter((b) => b.kind === "landmark").map((b) => [b.id, sec(fromSquare(b.stand))]));
    const a = net.across(sq);
    return { districts, inDistrict, landmarks, across: sec(a.d), acrossEnds: [a.a, a.b] as [XY, XY] };
  }

  return {
    def,
    shoreRadius,
    onLand,
    riverY,
    riverPath,
    riverDist,
    inRiver,
    inBank,
    bridges,
    isOpen,
    isBuilt,
    onBridge,
    onPier,
    setOpen,
    inCliff,
    inPond,
    inSpring,
    feet,
    walkable,
    kitchenGate,
    stoveAt,
    fieldAt,
    farmDist,
    sites,
    plotAt,
    spareLots,
    spots,
    spotById,
    buildings,
    roadNet,
    walkPlan,
  };
}

/** 第2版の新しい施設（G-136）と Ver.4 の宿。[遊び場の鍵, 家]。欄の無い島は空 */
export function newFacilities(def: IslandDef): [string, HouseDef][] {
  const out: [string, HouseDef][] = [];
  if (def.seedShed) out.push(["seedShed", def.seedShed]);
  if (def.vet) out.push(["vet", def.vet]);
  if (def.coop) out.push(["coop", def.coop]);
  if (def.inn) out.push(["inn", def.inn]);
  return out;
}

/** 家の足元 [左, 上, 右, 下]（足元は y − d .. y、戸口は南の y） */
export function footOf(h: { x: number; y: number; footprint: { w: number; d: number } }): Rect {
  return [h.x - h.footprint.w / 2, h.y - h.footprint.d, h.x + h.footprint.w / 2, h.y];
}

/** 通れない円（縦は 2 倍に測るので、見た目は縦の半径が `r` の半分の楕円） */
export type Round = { x: number; y: number; r: number };
/**
 * 建物の足元の円。**足元の矩形から1つもはみ出さない**（`w` × `d`、前のふちが `y`）。
 * 前は正面へ最大 28 ふくらんでいて、ふくらみと矩形の角に主人公が挟まり、正面に沿って斜めに歩くと、76 棟のうち 68 棟の前で
 * ぴたりと止まった（宿の中庭 (3330,1541)。レビュー 2026-12-23・記録 #425）
 */
export function footRounds(x: number, y: number, w: number, d: number): Round[] {
  const r = Math.min(72, w * 0.46, d);
  const out = [{ x, y: y - r / 2, r }];
  /* 奥行きのある家は奥にもう1つ（家のうしろへ入りこまない） */
  if (d > r) out.push({ x, y: y - d + r / 2, r });
  return out;
}

/** 正面から当たったときに、横へ回り込む先を探す長さ（単位）と、その先で前へ進めるかを見る長さ */
const ROUND_LOOK = 34;
const ROUND_AHEAD = 6;
/**
 * **スティックで歩く1歩。** 進めるならそのまま、壁なら壁に沿って滑り、円なら外へ押し出す。それでも進めないときは、
 * 進む向きの左右 `ROUND_LOOK` の内に抜けられる所があれば、近いほうへ少しずつ寄る（木や立て札の真正面・建物の角で止まらない）。
 * 抜けられる所が無い（広い壁に真っすぐ向かっている）なら、その場に残る
 * @param dx 進む向き（長さ1）
 * @param step この1歩の長さ
 * @param go 抜け道を探すか（自動で歩く道は、詰まったら道を引き直すので探さない）
 */
export function walkStep(
  x: number,
  y: number,
  dx: number,
  dy: number,
  step: number,
  rounds: readonly Round[],
  walkable: (x: number, y: number) => boolean,
  go = true,
): { x: number; y: number } {
  let nx = x + dx * step;
  let ny = y + dy * step;
  if (!walkable(nx, ny)) {
    if (walkable(nx, y)) ny = y;
    else if (walkable(x, ny)) nx = x;
    else {
      nx = x;
      ny = y;
    }
  }
  for (const o of rounds) {
    const ax = nx - o.x;
    const ay = (ny - o.y) * 2;
    const d = Math.hypot(ax, ay);
    if (d < o.r && d > 0.001) {
      nx = o.x + (ax / d) * o.r;
      ny = o.y + (ay / d) * o.r * 0.5;
    }
  }
  if (!walkable(nx, ny)) {
    nx = x;
    ny = y;
  }
  if (!go || Math.hypot(nx - x, ny - y) >= step * 0.3) return { x: nx, y: ny };
  const near = rounds.filter((o) => Math.abs(o.x - x) < o.r + 60 && Math.abs(o.y - y) < o.r + 60);
  const free = (a: number, b: number) => walkable(a, b) && near.every((o) => Math.hypot(a - o.x, (b - o.y) * 2) >= o.r - 0.01);
  /** 横へ `s` の側に寄って、前が空くまでの長さ。途中がふさがっていれば無限 */
  const gap = (s: number): number => {
    for (let k = 2; k <= ROUND_LOOK; k += 2) {
      const a = x - dy * s * k;
      const b = y + dx * s * k;
      if (!free(a, b)) return Infinity;
      if (free(a + dx * ROUND_AHEAD, b + dy * ROUND_AHEAD)) return k;
    }
    return Infinity;
  };
  const r = gap(1);
  const l = gap(-1);
  if (r === Infinity && l === Infinity) return { x: nx, y: ny };
  /* 円に押されて少し横へずれていたら、同じ側へ（左右を行き来して、その場で震えない） */
  const slip = (nx - x) * -dy + (ny - y) * dx;
  const side = Math.abs(slip) > step * 0.01 ? Math.sign(slip) : 0;
  const s = side > 0 && r < Infinity ? 1 : side < 0 && l < Infinity ? -1 : r <= l ? 1 : -1;
  const q = Math.min(step * 0.7, Math.min(r, l));
  const a = x - dy * s * q;
  const b = y + dx * s * q;
  return free(a, b) ? { x: a, y: b } : { x: nx, y: ny };
}

/** 決めるボタンの的の候補。`q` は近さ ÷ 届く距離（1 未満で届く）、`led` は案内（行き方・物語の印）の行き先か */
export type SpotNear = { id: string; q: number; led: boolean };
/** この割合より近い遊び場は、案内の行き先が届いていても先にする（その扉の真ん前に立っている） */
const SPOT_AT_DOOR = 0.12;
/**
 * **決めるボタンの的を1つ選ぶ。** 案内の行き先が届く距離に在れば、ほかの遊び場のほうが近くてもそれを選ぶ。
 * 前は近いほうを選んでいて、レシピ屋のとなりのトマトの畑へ着いても「レシピ屋に入る」が出た（記録 #425）。
 * ほかの遊び場の扉の真ん前に立っているときだけは、その遊び場（案内のあいだ、となりの店に入れなくならない）
 */
export function pickSpot<T extends SpotNear>(list: readonly T[]): T | null {
  let best: T | null = null;
  let led: T | null = null;
  for (const s of list) {
    if (!best || s.q < best.q) best = s;
    if (s.led && (!led || s.q < led.q)) led = s;
  }
  if (!led || !best || (best !== led && best.q < SPOT_AT_DOOR && led.q > SPOT_AT_DOOR)) return best;
  return led;
}
