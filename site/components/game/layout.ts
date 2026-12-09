/**
 * **遊ぶ島の地形と遊び場の決まり（全部の島で同じ）。** 置き場そのものは島ごとの定義
 * （`islands/*.ts`）が持ち、ここは定義から「歩ける所・遊び場・かまどと予定地の置き場」を組む。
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
 *
 * ## 地形（0053。interaction.md 6.2）
 *
 * 川は山から海への折れ線（4分割の Catmull-Rom で細かくした点で当たりを見る）、橋は何本でも。
 * 歩けるのは「陸か桟橋」で、水の上は開いている橋の板の上だけ、崖の丘・池・湯だまり・家と予定地の足元は入れない。
 * 置き場が `layout.json` と合っているか・歩いて着くかは `tools/sprites/gamedef.mjs` が表で確かめる。
 */

import { FIELDS, PLOTS, STOVES } from "@/content/game";
import { hasPlotArt } from "./art";
import { AYATO_H_PX, AYATO_W } from "@/lib/ayatoArt";
import type { SpotId } from "@/components/island/layout";
import type { HouseDef, IslandDef, PlotSite, Pt, Rect, XY } from "./islands/types";

/** あやとの背（ワールド単位）。表紙の島と同じ */
export const AVATAR_H = 60;
/** 歩く速さ（ワールド単位/秒）。表紙の島と同じ */
export const WALK_SPEED = 252;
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
/** 寄りで、画面の横幅に主人公が何人ぶん入るか（表紙の島の `ACROSS_PHONE` と同じ） */
export const ACROSS = 5.6;
/** @deprecated 横長の画面で縦に見せる世界（段 1 のとき）。寄せ引きの段と一緒に消える。代わりは `SPAN_H_NEAR` */
export const SPAN_H = 520;
/** これより幅の狭い枠は「スマホ」（横幅で倍率を決める）。広い枠は縦も見る */
export const PHONE_MAX = 640;
/**
 * カメラの物差し。「画面の横幅に主人公が何人ぶん入るか」の**主人公の横幅**（ワールド単位）。
 * 遊ぶ人の姿は人によって違うので、姿では決めない。表紙の島のあやと（背 60）の横幅で固定する
 */
export const FIGURE_W = (AVATAR_H * AYATO_W) / AYATO_H_PX;

/*
 * ---------------------------------------------------------------- 0053 の引きと寄り（interaction.md 1.4〜1.6・2章・4章）
 *
 * **カメラ・札・会話の数は、ここの1か所に置く**（G-82・decisions 2章）。引きの並べかた（`farLayout.ts`）は
 * ここを import せず、`farIn()` が `FarIn.k` に詰めて渡す（`FAR_BOOT` に入る関数は外の名前を読めないため）。
 */
/** 寄りで、広い枠の縦に見せる世界（ワールド単位）。1280×688 であやと 約147px（k ≈ 0.26。decisions 2章） */
export const SPAN_H_NEAR = 280;
/** 焦点の建物の屋根を入れるため、足元を下げてよい上限（持ち上げ。interaction.md 1.5） */
export const NEAR_LIFT_MAX = 0.8;
/** 会話中の足元の割合。板が下3割を覆うので、2人を上の6割に置く（interaction.md 4.7） */
export const FOOT_TALK = 0.5;
/** 寄りの札（Pixi・軒）の字の大きさ（画面の px で一定。interaction.md 1.5） */
export const SIGN_PX_NEAR = { phone: 16, wide: 17 } as const;
/** 引きの倍率の下限（px/単位）。これより引かない */
export const FAR_MIN = 0.4;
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
  leadLine: 24,
  /** 遊びの場所の小さい札（広い枠だけ）の字と高さ */
  placePx: 13,
  placeH: 24,
} as const;
/** 引きのよけ（札・家の絵が HUD に掛かるときに動かす px。step きざみで max まで） */
export const FAR_NUDGE = { step: 2, max: 398 } as const;
/** 住人と話せる近さ（単位。`hypot(dx, dy·1.4)`） */
export const TALK_REACH = 56;
/** 引き↔寄りの切り替えの長さ（ミリ秒。動きを減らす設定では 0） */
export const TRANSITION_MS = 400;
/** A* の格子（単位）。24 だと幅 32 の北の歩み板に格子の中心が乗らないことがある */
export const CELL = 16;

/** 寄りの倍率（px/単位）。スマホは横幅で、広い枠は縦も見る（interaction.md 1.5） */
export function sNear(W: number, H: number): number {
  const byW = W / (FIGURE_W * ACROSS);
  return W < PHONE_MAX ? byW : Math.min(byW, H / SPAN_H_NEAR);
}

/** これより近づいたら、その遊び場の札（大きいボタン1つ）が出る */
export const REACH = 112;
/** かまどの広場は広いので、広場の中ならどこでも */
export const REACH_KITCHEN = 230;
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
   * 右（+1）か左（−1）か（`walkDistance` が川のどちら側かを見るのに使う）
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
  /** 遠い点は距離を測らずに「川の外」と答える（`riverBox` の外） */
  const nearRiver = (x: number, y: number) =>
    !!riverBox && x >= riverBox[0] && y >= riverBox[1] && x <= riverBox[2] && y <= riverBox[3];
  const inPool = (x: number, y: number, pad = 0) =>
    !!pool && ((x - pool.x) / (pool.r + pad)) ** 2 + ((y - pool.y) / (pool.r * POOL_RY + pad)) ** 2 < 1;
  /** 水の中か（滝つぼも水。橋の下も水——歩けるかは `walkable` が橋と合わせて見る） */
  function inRiver(x: number, y: number): boolean {
    if (inPool(x, y)) return true;
    if (!nearRiver(x, y)) return false;
    const r = riverDist(x, y);
    return r.d < r.w / 2;
  }
  /** 岸の雪の土手を含めて川か（木と飾りを避ける） */
  function inBank(x: number, y: number): boolean {
    if (inPool(x, y, bank)) return true;
    if (!nearRiver(x, y)) return false;
    const r = riverDist(x, y);
    return r.d < r.w / 2 + bank;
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
    ...sites.map((s) => ({
      id: `plot:${s.id}`,
      r: [s.x - s.w / 2, s.y - s.d, s.x + s.w / 2, s.y] as Rect,
      ...(s.bridge ? { plot: s.id } : {}),
    })),
    ...(kitchen.colonnade ?? []).map((c) => ({ id: c.id, r: c.foot })),
    /* 畑の柵の中は歩けない（家の足元と同じ。区画を押すと門の前まで歩く。決定の記録 0066 段2） */
    ...(def.farm ? [{ id: "farm", r: def.farm.box }] : []),
  ];
  const inFoot = (x: number, y: number) =>
    feet.some((f) => x > f.r[0] && x < f.r[2] && y > f.r[1] && y < f.r[3] && !(f.plot && open[f.plot]));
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
      return { x: Math.round(kitchen.x + Math.cos(a) * 190), y: Math.round(kitchen.y + 4 + Math.sin(a) * 112) };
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
   * 2点のあいだを、川は開いている橋で渡るとして歩く遠さ（ワールド単位。物をよける回り道は数えない）。
   * 川のどちら側かは、最寄りの区間の向き（`riverDist().side`）で見る
   */
  function walkDistance(a: Pt, b: Pt): number {
    const straight = Math.hypot(a.x - b.x, a.y - b.y);
    if (!riverPath.length) return straight;
    const sa = riverDist(a.x, a.y).side;
    const sb = riverDist(b.x, b.y).side;
    if (sa === sb) return straight;
    let best = Infinity;
    for (const br of bridges) {
      if (!isOpen(br)) continue;
      const [e0, e1] = br.ends;
      const [ea, eb] = riverDist(e0[0], e0[1]).side === sa ? [e0, e1] : [e1, e0];
      const d = Math.hypot(a.x - ea[0], a.y - ea[1]) + Math.hypot(ea[0] - eb[0], ea[1] - eb[1]) + Math.hypot(eb[0] - b.x, eb[1] - b.y);
      best = Math.min(best, d);
    }
    return best;
  }

  /**
   * 歩く遠さの表（秒）。数を書き写さずに、置き場からその場で数える。
   * 決め（8秒・15秒・30秒）を超えていないかを、確かめる道具がこれを読む。
   */
  function walkPlan() {
    const sec = (d: number) => Math.round((d / WALK_SPEED) * 10) / 10;
    const sq = { x: def.square.x, y: def.square.y };
    const play = spots.filter((s) => s.kind !== "town");
    const fromSquare = Object.fromEntries(play.map((s) => [s.id, sec(walkDistance(sq, s))]));
    const at = (id: string) => spotById(id)!;
    const loop = sec(
      walkDistance(at("market"), at("kitchen")) + walkDistance(at("kitchen"), at("recipe")) + walkDistance(at("recipe"), at("market")),
    );
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * Math.PI * 2;
      const r = shoreRadius(a) - sand * 0.45;
      const x = shore.cx + Math.sin(a) * r;
      const y = shore.cy - Math.cos(a) * r * shore.squash;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const across = sec(Math.max(maxX - minX, walkDistance({ x: shore.cx, y: minY }, { x: shore.cx, y: maxY })));
    return { fromSquare, loop, across, spawnToKitchen: sec(walkDistance(def.spawn, at("kitchen"))) };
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
    walkDistance,
    walkPlan,
  };
}

/** 家の足元 [左, 上, 右, 下]（足元は y − d .. y、戸口は南の y） */
function footOf(h: HouseDef): Rect {
  return [h.x - h.footprint.w / 2, h.y - h.footprint.d, h.x + h.footprint.w / 2, h.y];
}
