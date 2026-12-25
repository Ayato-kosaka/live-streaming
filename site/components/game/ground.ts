/**
 * **島のゲーム機能の地面を、1枚の絵に描く。** 海・浜・雪の野・丘・川・道・広場・池と湯。
 *
 * 地面は動かないので、毎フレーム描かない。島に入ったときに1回だけ
 * Canvas に描いて、描き手（`scene.ts`）が板に切って貼る。
 *
 * 描きかたは `docs/island-design.md` 2章の5つ（輪郭線を引かない・明るい・
 * 急な変化を作らない）に合わせる。境目はどれもぼかして重ね、角を作らない。
 * 色は冬のバルカンの見た目の表（調べの記録 balkan-art 4-1・4-2）。起伏は絵の届く前でも読めるように、
 * 丘を北西からの光で明るい面と影の面に塗り分け、尾根に雪を置く（決定の記録 0053・decisions 8章 4-2）。
 */

import type { Geo, RiverPt } from "./layout";
import type { XY } from "./islands/types";

/**
 * 島ぜんぶの地面の、1ワールド単位あたりの画素。第2版（0068）で島が約 6,400×3,500 単位に広がったので 0.5
 * （1 のままだと1枚が 2,200 万画素になり、端末の canvas の上限〈約 1,670 万画素〉を越える）。島ぜんぶの地面は
 * 引き（下限 0.20 px/単位）でしか見えず、近景は細かい板（`scene.ts` の `FINE`）が画面の画素で描き直す
 */
export const GROUND_RES = 0.5;

/** 冬のバルカンの地面の色（balkan-art 4-1・4-2。海は `gameisle.css` の `--gi-sea` と同じ） */
const C = {
  sea: "#3aa8c8",
  shallows: "rgba(160, 228, 232, 0.7)",
  sandTop: "#f2efe8",
  sandBottom: "#e2ddd1",
  snowTop: "#f6f8fc",
  snowBottom: "#e6ecf5",
  snowShadow: "#cdd7ea",
  grass: "#a9c98a",
  tuftDry: "#b5a676",
  tuftStraw: "#cbbf8c",
  shadow: "rgba(74, 85, 120, 0.32)",
  bank: "#e6ecf4",
  water: "#57b6ce",
  waterLight: "#7cccdd",
  waterDark: "#4fafc9",
  ice: "#eef7fb",
  yard: "#e4ded3",
  rim: "#c8bfb0",
  /*
   * 石畳の道の下地（縁の帯と目地の色）。石そのものは `GRANITE`。「ochre」は大通り・町の広場（暖かい花崗岩）、
   * 「grey」は路地・かまどの広場（冷たい花崗岩）。名前は島の定義の `surface` の鍵のまま（黄色い煉瓦はやめた）
   */
  ochre: { edge: "#c8bfb0", mid: "#83786a", stones: ["#c6b9a2", "#bcae96"], joint: "#83786a" },
  grey: { edge: "#c4c1ba", mid: "#7a7771", stones: ["#c4c0b8", "#b9b5ad"], joint: "#7a7771" },
  snowPath: { edge: "#d8cfc0", mid: "#e9e4da", rut: "#d3c9b8" },
  squareTop: "#857a6c",
  squareBottom: "#7f7466",
  lawn: "#eef2f8",
  /** 丘の岩（北の山は灰青の岩、城の丘は蜂蜜色の岩、東の丘は雪の原） */
  rock: { "rock-snow-ridge": "#a3abbd", "rock-knoll": "#d6b680", "snow-meadow-knoll": "#eef2f8" } as Record<string, string>,
  cliff: { "rock-snow-ridge": "#6f7893", "rock-knoll": "#9a7443", "snow-meadow-knoll": "#c9d3e6" } as Record<string, string>,
} as const;

/**
 * 石畳・敷石の石1枚の大きさ（単位）。主人公の横幅（約41単位。G-134 の「人ぶん」）の 1/4〜1/3 の 10.5〜13.5 に
 * そろえる（オーナーに見せる前の確かめ 2026-12-09「広場の石畳の1枚が頭ほどある」。黄色い煉瓦は 13 だった）。
 * 近景は細かい板（`scene.ts` の `FINE`）が画面の画素で描き直すので、ここの数がそのまま画面の石の大きさになる
 */
const STONE = { min: 10.5, max: 13.5 } as const;

/**
 * **東ヨーロッパの旧市街の石畳**（花崗岩の角石。`docs/island-design.md` 2章「島の道と広場は、東ヨーロッパの旧市街の石畳にする」）。オーナー 2026-12-10
 * 「黄色の丸のレゴみたいな道がダサい。東ヨーロッパ感をもっとリアルに出して欲しい」。
 * ベオグラード・ソフィア・スコピエの旧市街の、灰〜茶の花崗岩の角石を暗い目地で並べた形にする。
 * 暖（大通り・町の広場。扇の敷き方）と冷（路地・かまどの広場・橋のたもと。列の敷き方）の2つ。
 * 明るさは島の絵（明るい冬の絵）に合わせて実物より少し上げ、彩度は実物どおり低く保つ（黄色に寄せない）
 */
type Granite = { joint: string; tones: readonly string[]; odd: readonly string[]; curb: string; curbUnder: string };
const GRANITE: { warm: Granite; cool: Granite; old: Granite } = {
  warm: {
    joint: "#83786a",
    tones: ["#cbbea7", "#c1b39b", "#d4c8b3", "#b8aa92", "#c6b89f", "#bfb4a2", "#cfc4b0"],
    odd: ["#a69780", "#dad4c8", "#b0a99d", "#b79f84"],
    curb: "#ddd7cb",
    curbUnder: "#8f8778",
  },
  cool: {
    joint: "#7a7771",
    tones: ["#c7c4bd", "#bcb8b0", "#d0cdc6", "#b3afa7", "#c1bcb3", "#c6c0b5"],
    odd: ["#a29e97", "#dcdad6", "#b8ae9e", "#aab0b4"],
    curb: "#dbd8d2",
    curbUnder: "#8d8a83",
  },
  /* 旧市街の路地と市場の通り（Ver.4）。広場の暖と並べて同じ街に見え、家の色が映える、少し灰に寄せた石 */
  old: {
    joint: "#857d73",
    tones: ["#c4bcae", "#b9b0a2", "#cec7ba", "#aea698", "#bfb6a6", "#c8c2b7"],
    odd: ["#9c9488", "#d9d5cc", "#b7a48d", "#a8a59f"],
    curb: "#dbd6cb",
    curbUnder: "#8c857a",
  },
};

/** 石の中の粒（花崗岩のつぶつぶ）の置き場を決める、乱数の順に触らない値（0〜1） */
function grain(x: number, y: number, k: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

/** 四隅 `P` の四角を、角だけ丸めて道にする（すり減った角石）。`dx`・`dy` だけずらして描く */
function worn(ctx: CanvasRenderingContext2D, P: readonly XY[], dx: number, dy: number) {
  const k = 0.22;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = P[i];
    const pv = P[(i + 3) % 4];
    const nx = P[(i + 1) % 4];
    const sx = a[0] + (pv[0] - a[0]) * k + dx;
    const sy = a[1] + (pv[1] - a[1]) * k + dy;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(a[0] + dx, a[1] + dy, a[0] + (nx[0] - a[0]) * k + dx, a[1] + (nx[1] - a[1]) * k + dy);
  }
  ctx.closePath();
}

/** 四隅 `P` を、まん中 (`cx`,`cy`) へ `d` だけ寄せる（石の上の面・つやの面） */
function inset(P: readonly XY[], cx: number, cy: number, d: number): XY[] {
  return P.map(([px, py]) => {
    const l = Math.hypot(cx - px, cy - py) || 1;
    const f = Math.min(0.45, (d * 1.41) / l);
    return [px + (cx - px) * f, py + (cy - py) * f] as XY;
  });
}

/**
 * 角石1つ。四隅を少しずつずらした四角の角を丸め（すり減った石）、右下の目地へ落ちる影、縁が目地へ丸く落ちる面取り
 * （縁を少し暗く・上の面は石の色・左上につや）、石の中に花崗岩の粒（近景の細かい板だけ）、ときどき目地に残った雪を置く。
 * 光は北西から（丘の塗りと同じ）。面取りとつやは画面で 1px を超える板だけ（引きの絵では溶けて、うるさくならない）。
 * 前の版は石を左上にずらした白い写しを下に敷いていて、石ごとに白い縁取りが出た（ボタンのように見えた）のでやめた。
 * **乱数は描く前に決まった数だけ引く**（範囲の外で描かなくても、島ぜんぶの絵と近景の板が同じ石になる）
 */
function stone(ctx: CanvasRenderingContext2D, rs: () => number, x: number, y: number, w: number, h: number, ang: number, g: Granite) {
  const j: number[] = [];
  for (let i = 0; i < 8; i++) j.push((rs() - 0.5) * 0.9);
  const pick = rs();
  const odd = rs();
  const lit = rs();
  const snow = rs();
  const corner = rs();
  if (outside(x, y, w, w)) return;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const hw = w / 2;
  const hh = h / 2;
  const P: XY[] = (
    [
      [-hw + j[0], -hh + j[1]],
      [hw + j[2], -hh + j[3]],
      [hw + j[4], hh + j[5]],
      [-hw + j[6], hh + j[7]],
    ] as XY[]
  ).map(([u, v]) => [x + u * c - v * s, y + u * s + v * c] as XY);
  const tone = odd < 0.09 ? g.odd[Math.floor(pick * g.odd.length)] : g.tones[Math.floor(pick * g.tones.length)];
  /*
   * 目地へ落ちる影（右下）。近景の板だけ（引きの絵では石が 5px ほどで影は見えず、細かい明暗だけが増えて
   * 表紙の止まった1枚が重くなる。2026-12-10 に測って、影を引きで描かないほうに決めた）
   */
  if (RES >= 1) {
    ctx.globalAlpha = 0.42;
    worn(ctx, P, 0.5, 0.75);
    ctx.fillStyle = "#4a4238";
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  worn(ctx, P, 0, 0);
  ctx.fillStyle = tone;
  ctx.fill();
  if (RES >= 1) {
    /* 面取り: 縁を暗くしてから、上の面（少し左上へ寄せた内側）を石の色で塗り直す。右下の縁がいちばん太く残る */
    ctx.globalAlpha = 0.17;
    ctx.fillStyle = "#2e2924";
    ctx.fill();
    ctx.globalAlpha = 1;
    worn(ctx, inset(P, x, y, 0.85), -0.25, -0.35);
    ctx.fillStyle = tone;
    ctx.fill();
    /* つや（石のまるい頭。左上） */
    ctx.globalAlpha = 0.09 + lit * 0.08;
    worn(ctx, inset(P, x, y, 2.1), -0.6, -0.8);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  /* 花崗岩の粒（近景の細かい板だけ。小さく・薄く） */
  if (RES >= 1.5) {
    for (let k = 0; k < 4; k++) {
      const gu = (grain(x, y, k) - 0.5) * w * 0.6;
      const gv = (grain(y, x, k + 7) - 0.5) * h * 0.5;
      const dark = grain(x + k, y, 3) < 0.6;
      ctx.fillStyle = dark ? "rgba(74, 66, 58, 0.17)" : "rgba(255, 255, 255, 0.3)";
      const sz = 0.3 + grain(x, y + k, 5) * 0.3;
      ctx.fillRect(x + gu * c - gv * s, y + gu * s + gv * c, sz, sz);
    }
  }
  /* 目地に残った雪（石の角のひとつに、小さな白。引きでは点にしかならないので近景だけ） */
  if (snow < 0.07 && RES >= 1) {
    const q = P[Math.floor(corner * 4)];
    ctx.globalAlpha = 0.85;
    ellipse(ctx, q[0], q[1] + 0.4, 1.9, 1.0, "#f6f8fb");
    ctx.globalAlpha = 1;
  }
}

/**
 * 扇の敷き方の寸法（単位）。弓のふくらみは扇の幅の 0.2（端で石が約 39° 傾く。前の 0.3 は端が 50° を超え、
 * 列どうしが重なって石が積み木のように乱れた）。石は弓に沿って**弧の長さで**等しく割る（前は横の幅で割っていて、
 * 端ほど石の間が開いた）。目地は石の 1 割（実物の角石は 10cm に目地 1cm）
 */
const FAN = { bow: 0.2, rowH: 10, long: 12, gap: 1.15 } as const;

/**
 * 弓なりの列に石を並べる（扇の敷き方。中欧・東欧の旧市街に多い「弓形の敷き」）。`u` は列の向き、`v` は列を横切る向き。
 * 扇の幅 `F` ごとに弓だけふくらんだ列を `rowH` おきに重ね、1列おきに石を半分ずらす。石の長い辺は弓に沿わせ、
 * 短い辺は列の間（弓が傾くほど狭い）に合わせる。`keep(x, y, u, vo)` が描くかどうか（道の形・広場の楕円の内か）を決める
 */
function fanRows(
  ctx: CanvasRenderingContext2D,
  rs: () => number,
  rows: { u0: number; u1: number },
  cells: { v0: number; F: number; n: number },
  axes: { tx: number; ty: number; nx: number; ny: number; ox: number; oy: number },
  keep: (x: number, y: number, u: number, vo: number) => boolean,
  g: Granite,
) {
  const { F } = cells;
  const bow = F * FAN.bow;
  const slope = (v: number) => (-8 * bow * v) / (F * F);
  /* 弓の弧の長さの表（v → 弧の長さ）。石を弧の長さで等しく割る */
  const N = 48;
  const vs: number[] = [];
  const ls: number[] = [0];
  for (let i = 0; i <= N; i++) vs.push(-F / 2 + (F * i) / N);
  for (let i = 1; i <= N; i++) ls.push(ls[i - 1] + (F / N) * Math.hypot(1, slope((vs[i - 1] + vs[i]) / 2)));
  const L = ls[N];
  const vAt = (d: number) => {
    let i = 1;
    while (i < N && ls[i] < d) i++;
    return vs[i - 1] + ((vs[i] - vs[i - 1]) * (d - ls[i - 1])) / (ls[i] - ls[i - 1]);
  };
  const per = Math.max(2, Math.round(L / FAN.long));
  const step = L / per;
  /* 偶数の列はそろえて、奇数の列は半分ずらす（扇の両端は半分の石） */
  const even: [number, number][] = [];
  for (let k = 0; k < per; k++) even.push([vAt(step * (k + 0.5)), step]);
  const oddRow: [number, number][] = [[vAt(step / 4), step / 2]];
  for (let k = 1; k < per; k++) oddRow.push([vAt(step * k), step]);
  oddRow.push([vAt(L - step / 4), step / 2]);
  for (let u0 = rows.u0 - bow, row = 0; u0 < rows.u1 + 1; u0 += FAN.rowH, row++) {
    for (let ci = 0; ci < cells.n; ci++) {
      const vc = cells.v0 + F * (ci + 0.5);
      for (const [v, sw] of row % 2 ? oddRow : even) {
        const hv = rs();
        const q = (2 * v) / F;
        const u = u0 + bow * (1 - q * q);
        if (u < rows.u0 || u > rows.u1) continue;
        const vo = vc + v;
        const x = axes.ox + axes.tx * u + axes.nx * vo;
        const y = axes.oy + axes.ty * u + axes.ny * vo;
        if (!keep(x, y, u, vo)) continue;
        const sl = slope(v);
        const cosT = 1 / Math.hypot(1, sl);
        const ang = Math.atan2(axes.ny + axes.ty * sl, axes.nx + axes.tx * sl);
        stone(ctx, rs, x, y, sw - FAN.gap, (FAN.rowH * cosT - FAN.gap) * (0.95 + hv * 0.05), ang, g);
      }
    }
  }
}

/**
 * 道の目地の帯（石を並べる下地）。端は `caps` が true の所だけ丸く（行き止まり・ほかの道の端どうし）、false の所は
 * まっすぐ切る（ほかの道の途中に入る T 字の交わり。`trimEnds`）。曲がり角は丸く
 */
function jointBand(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number, color: string, caps: readonly [boolean, boolean]) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = w;
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.stroke();
  const last = pts.length - 1;
  if (caps[0]) ellipse(ctx, pts[0][0], pts[0][1], w / 2, w / 2, color);
  if (caps[1]) ellipse(ctx, pts[last][0], pts[last][1], w / 2, w / 2, color);
}

/**
 * 道の区間ごとに、石を置いてよい所を決める。区間の内（`0〜len`）と、丸い端・曲がり角の半円の内。
 * まっすぐ切った端（T 字の交わり）では、石の半分ぶん手前で止める（交わる道の石に掛からない）
 */
function segmentKeep(len: number, R: number, capLo: boolean, capHi: boolean) {
  return (_x: number, _y: number, u: number, vo: number) => {
    if (u < 0) return capLo ? Math.hypot(u, vo) <= R : false;
    if (u > len) return capHi ? Math.hypot(u - len, vo) <= R : false;
    if (!capLo && u < 4.5) return false;
    if (!capHi && u > len - 4.5) return false;
    return true;
  };
}

/** 大通りの石畳（扇の敷き方）。目地の色を下に塗り、道の幅を扇の数で割って弓なりの列を重ねる。端は `caps` */
function fanPath(ctx: CanvasRenderingContext2D, rs: () => number, pts: readonly XY[], w: number, g: Granite, caps: readonly [boolean, boolean]) {
  jointBand(ctx, pts, w - 4, g.joint, caps);
  const inner = w - 7;
  const n = Math.max(1, Math.round(inner / 54));
  const R = inner / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) continue;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    /* 曲がり角（区間のつなぎ目）は両方の区間が半円まで敷く */
    const lo = i > 0 || caps[0];
    const hi = i < pts.length - 2 || caps[1];
    fanRows(
      ctx,
      rs,
      { u0: lo ? -R : 0, u1: hi ? len + R : len },
      { v0: -inner / 2, F: inner / n, n },
      { tx, ty, nx: -ty, ny: tx, ox: ax, oy: ay },
      segmentKeep(len, R, lo, hi),
      g,
    );
  }
}

/** 楕円の広場の石畳（扇の敷き方。扇は広場のまん中にそろえる） */
function fanField(ctx: CanvasRenderingContext2D, rs: () => number, cx: number, cy: number, rx: number, ry: number, g: Granite) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = g.joint;
  ctx.fill();
  const F = 56;
  const n = Math.ceil(rx / F) * 2 + 2;
  const inEllipse = (x: number, y: number) => ((x - cx) / (rx + 8)) ** 2 + ((y - cy) / (ry + 8)) ** 2 <= 1;
  fanRows(ctx, rs, { u0: -ry, u1: ry }, { v0: -F * (n / 2), F, n }, { tx: 0, ty: 1, nx: 1, ny: 0, ox: cx, oy: cy }, inEllipse, g);
  ctx.restore();
}

/** 道の形（`trimEnds` の入力）。島の定義の道と、店の戸口の口 */
type Lane = { pts: readonly XY[]; w: number; surface?: string };

/**
 * 道の端が**ほかの道の途中**（端ではない所）に入っていれば、その道の縁（目地の帯の端）まで下げて、まっすぐ切る（T 字の交わり）。
 * 交わる所は通り抜ける道の石だけになり、入ってくる道は縁で止まる（旧市街の交差点の敷き方）。前は入ってくる道の丸い端が
 * 通り抜ける道の上に半円の目地で乗り、引きで暗い「（」の印に見えた（2026-12-10 の石畳の作り直しで見つけた）。
 * ほかの道の端どうしが会う所・行き止まりは丸い端のまま（`caps` が true）
 */
function trimEnds(p: Lane, all: readonly Lane[]): { pts: XY[]; caps: [boolean, boolean] } {
  const pts = p.pts.map(([x, y]) => [x, y] as XY);
  const caps: [boolean, boolean] = [true, true];
  if (pts.length < 2) return { pts, caps };
  for (const end of [0, 1] as const) {
    const i = end === 0 ? 0 : pts.length - 1;
    const [ex, ey] = p.pts[i];
    const [nbx, nby] = p.pts[end === 0 ? 1 : p.pts.length - 2];
    const dl = Math.hypot(ex - nbx, ey - nby) || 1;
    const dx = (ex - nbx) / dl;
    const dy = (ey - nby) / dl;
    let back = 0;
    for (const q of all) {
      if (q === p || q.pts.length < 2) continue;
      for (let k = 0; k < q.pts.length - 1; k++) {
        const [ax, ay] = q.pts[k];
        const [bx, by] = q.pts[k + 1];
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 1) continue;
        const tx = (bx - ax) / L;
        const ty = (by - ay) / L;
        const t = (ex - ax) * tx + (ey - ay) * ty;
        if (t < (k === 0 ? q.w / 2 : 0) || t > (k === q.pts.length - 2 ? L - q.w / 2 : L)) continue;
        const h = (ex - ax) * -ty + (ey - ay) * tx;
        if (Math.abs(h) > q.w / 2) continue;
        const dn = dx * -ty + dy * tx;
        if (Math.abs(dn) < 0.3) continue;
        const side = Math.sign((nbx - ax) * -ty + (nby - ay) * tx) || 1;
        const sBack = (h - side * ((q.w - 4) / 2)) / dn;
        if (sBack > 0 && sBack < dl - 1) back = Math.max(back, sBack);
      }
    }
    if (back > 0) {
      pts[i] = [ex - dx * back, ey - dy * back];
      caps[end] = false;
    }
  }
  return { pts, caps };
}

/** 湯だまりを塗るか（蛇口の絵が届くまで塗らない。上の `paintAll` の湯だまりの注記） */
const SPRING_POOL = false;

/** 種つきの乱数（毎回同じ島になる） */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shorePath(ctx: CanvasRenderingContext2D, geo: Geo, inset: number) {
  const SHORE = geo.def.shore;
  ctx.beginPath();
  /* 浜の線は 1,440 の折れ線（入り江と岬の結び目 72 のあいだも、近景で角が見えない細かさ） */
  const n = 1440;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = geo.shoreRadius(a) - inset;
    const x = SHORE.cx + Math.sin(a) * r;
    const y = SHORE.cy - Math.cos(a) * r * SHORE.squash;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function stroke(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.stroke();
}

/**
 * いま描いている範囲と解像度。島ぜんぶを 1px/単位で描くときは範囲なし。近景の細かい板（`paintGround` の `region`）は
 * 同じ手続きを範囲の中だけ高い解像度で描く。乱数は範囲の外でも同じ順に引く（板ごとに同じ島になる）
 */
let RES: number = GROUND_RES;
let CLIP: Box | null = null;
/** 範囲の外の小さな形は塗らない（板1枚を描く手間を、島ぜんぶを描く手間より小さくする） */
const outside = (x: number, y: number, mx: number, my: number) =>
  !!CLIP && (x + mx < CLIP.x || x - mx > CLIP.x + CLIP.w || y + my < CLIP.y || y - my > CLIP.y + CLIP.h);

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  if (outside(x, y, rx, ry)) return;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function polyPath(ctx: CanvasRenderingContext2D, poly: readonly XY[]) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

type Box = { x: number; y: number; w: number; h: number };
/** 楕円を囲む範囲 */
const ebox = (x: number, y: number, rx: number, ry: number): Box => ({ x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 });
/** 折れ線を囲む範囲（`stroke` の曲線は点の外へ出ない） */
function lineBox(pts: readonly XY[], pad: number): Box {
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

/**
 * **ぼかした形は、その範囲だけの下書きに描いて、ぼかしを1回だけ掛けてから貼る。**
 *
 * `ctx.filter = "blur()"` のまま形を塗ると、ぼかしは1回ごとに**地面の絵ぜんぶ**に掛かる。
 * 草のむら 220個を1つずつぼかしていたときは、GPU で描かない Chrome で島が動き出すまで 17秒かかった（実測）。
 * `box` の範囲だけの下書きに描けば、ぼかしは下書きの大きさぶんで済む。
 * `scale` < 1 は下書きを粗くする（大きくぼかす物だけ。ぼかしたあとなので粗さは見えない）
 */
function soft(ctx: CanvasRenderingContext2D, blur: number, whole: Box, draw: (c: CanvasRenderingContext2D) => void, scale = 1) {
  const pad = Math.ceil(blur * 3);
  let box = whole;
  if (CLIP) {
    /* 範囲の外は描かない。ぼかしが範囲の中へにじむぶん（pad）だけ外まで描く */
    const x = Math.max(whole.x, CLIP.x - pad);
    const y = Math.max(whole.y, CLIP.y - pad);
    const r = Math.min(whole.x + whole.w, CLIP.x + CLIP.w + pad);
    const b = Math.min(whole.y + whole.h, CLIP.y + CLIP.h + pad);
    if (r <= x || b <= y) return;
    box = { x, y, w: r - x, h: b - y };
  }
  const x0 = Math.floor(box.x - pad);
  const y0 = Math.floor(box.y - pad);
  const k = scale * RES;
  const pw = Math.max(1, Math.ceil((box.w + pad * 2) * k));
  const ph = Math.max(1, Math.ceil((box.h + pad * 2) * k));
  const a = document.createElement("canvas");
  a.width = pw;
  a.height = ph;
  const ac = a.getContext("2d")!;
  ac.scale(k, k);
  ac.translate(-x0, -y0);
  draw(ac);
  const b = document.createElement("canvas");
  b.width = pw;
  b.height = ph;
  const bc = b.getContext("2d")!;
  bc.filter = `blur(${blur * k}px)`;
  bc.drawImage(a, 0, 0);
  ctx.drawImage(b, x0, y0, pw / k, ph / k);
  a.width = a.height = b.width = b.height = 0;
}

/**
 * 川の帯（中心線の左右へ幅の半分 + `pad` ずらした多角形）。線の太さが一定の `stroke` では、
 * 河口へ向かって広がる川を描けないので、法線でずらした点で囲む
 */
function bandPath(ctx: CanvasRenderingContext2D, pts: readonly RiverPt[], pad: number, k = 1) {
  const L: XY[] = [];
  const R: XY[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const h = (pts[i].w / 2) * k + pad;
    L.push([pts[i].x + nx * h, pts[i].y + ny * h]);
    R.push([pts[i].x - nx * h, pts[i].y - ny * h]);
  }
  ctx.beginPath();
  L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
}

/** 楕円の中に石を散らす（広場・中庭） */
function ellipseCobbles(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number, rx: number, ry: number, n: number, stones: readonly string[], joint: string) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const px = x + Math.cos(a) * rx * d;
    const py = y + Math.sin(a) * ry * d;
    ctx.globalAlpha = 0.35 + r() * 0.3;
    ellipse(ctx, px, py + 1.2, STONE.min / 2 + 0.85, 4, joint);
    ellipse(ctx, px, py, STONE.min / 2 + 0.05, 3.4, stones[r() < 0.5 ? 0 : 1]);
  }
  ctx.globalAlpha = 1;
}

/** 近景の細かい板の範囲（ワールド単位）と解像度（px/単位） */
export type GroundRegion = { x: number; y: number; w: number; h: number; res: number };

/**
 * 地面を1枚に描いて返す。`region` が無ければ島ぜんぶを `GROUND_RES` で（大きさは `world` × `GROUND_RES`）、
 * 在ればその範囲だけを `region.res` で描く（近景の細かい板。`scene.ts` が歩く先の近くだけ描いて重ねる）。
 * どちらも同じ手続き・同じ乱数の順なので、板は島ぜんぶの絵と同じ形のまま細かくなる
 */
export function paintGround(geo: Geo, region?: GroundRegion): HTMLCanvasElement {
  const g = steps(geo, region);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** `paintGround` の割れ目つき。`next()` のたびに大きさと切り抜きを合わせ、渡す前に戻す（割れ目のあいだに別の板を描いても混ざらない） */
function* steps(geo: Geo, region?: GroundRegion): Generator<number, HTMLCanvasElement, void> {
  const g = paintAll(geo, region);
  for (;;) {
    RES = region?.res ?? GROUND_RES;
    CLIP = region ? { x: region.x, y: region.y, w: region.w, h: region.h } : null;
    let r!: IteratorResult<number, HTMLCanvasElement>;
    try {
      r = g.next();
    } finally {
      RES = GROUND_RES;
      CLIP = null;
    }
    if (r.done) return r.value;
    yield r.value;
  }
}

/**
 * 島ぜんぶの地面を、割れ目をはさみながら描く（`slice.ts`）。1回で描くと 4 倍に絞った端末で 2〜3 秒メインスレッドを止める。
 * 描く中身と乱数の順は `paintGround` と同じ
 */
export async function paintGroundAsync(geo: Geo, tick: (id: number) => Promise<void>): Promise<HTMLCanvasElement> {
  const g = steps(geo);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
    await tick(r.value);
  }
}

function* paintAll(geo: Geo, region?: GroundRegion): Generator<number, HTMLCanvasElement, void> {
  const { def } = geo;
  const WORLD = def.world;
  const SHORE = def.shore;
  const SAND = def.sand;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((region?.w ?? WORLD.w) * RES);
  cv.height = Math.ceil((region?.h ?? WORLD.h) * RES);
  const ctx = cv.getContext("2d")!;
  ctx.scale(RES, RES);
  if (region) ctx.translate(-region.x, -region.y);
  const r = rng(1466);
  /** 近景の作り込みの乱数（前からの絵の乱数の順を変えないため、別の種） */
  const r2 = rng(2612);
  const all: Box = { x: 0, y: 0, w: WORLD.w, h: WORLD.h };

  /* 海。浅瀬の外は平らな一色（引きの枠の外の色 `--gi-sea` と継ぎ目を作らない。interaction.md 1.4） */
  yield 619;
  ctx.fillStyle = C.sea;
  yield 621;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  /* 浅瀬（浜のまわりの明るい帯）。ぼかして重ねる */
  yield 625;
  soft(
    ctx,
    18,
    all,
    (c) => {
      shorePath(c, geo, -46);
      c.fillStyle = C.shallows;
      c.fill();
    },
    0.25,
  );
  /* 波のきらめき。浅瀬のまわりだけに小さな楕円を薄く */
  yield 638;
  ctx.save();
  yield 640;
  ctx.globalAlpha = 0.2;
  yield 642;
  for (let i = 0; i < 140; i++) {
    yield 644;
    const a = r() * Math.PI * 2;
    const rr = geo.shoreRadius(a) + 20 + r() * 110;
    const x = SHORE.cx + Math.sin(a) * rr;
    const y = SHORE.cy - Math.cos(a) * rr * SHORE.squash;
    ellipse(ctx, x, y, 10 + r() * 14, 2 + r() * 2, "#ffffff");
  }
  yield 650;
  ctx.restore();

  /* 浜（小石の混じった冬の浜） */
  yield 654;
  shorePath(ctx, geo, 0);
  yield 656;
  const sand = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  yield 658;
  sand.addColorStop(0, C.sandTop);
  yield 660;
  sand.addColorStop(1, C.sandBottom);
  yield 662;
  ctx.fillStyle = sand;
  yield 664;
  ctx.fill();
  yield 666;
  ctx.save();
  yield 668;
  shorePath(ctx, geo, 0);
  yield 670;
  ctx.clip();
  yield 672;
  ctx.globalAlpha = 0.35;
  yield 674;
  for (let i = 0; i < 520; i++) {
    yield 677;
    const a = r() * Math.PI * 2;
    const rr = geo.shoreRadius(a) - r() * SAND;
    ellipse(ctx, SHORE.cx + Math.sin(a) * rr, SHORE.cy - Math.cos(a) * rr * SHORE.squash, 1.6 + r() * 2.2, 1 + r() * 1.2, r() < 0.5 ? "#c9c2b4" : "#b7ae9e");
  }
  yield 680;
  ctx.restore();

  /* 雪の野。上を少し明るく（`island-design.md` 2章「上からの光」） */
  yield 684;
  soft(
    ctx,
    5,
    all,
    (c) => {
      shorePath(c, geo, SAND);
      const snow = c.createLinearGradient(0, 120, 0, WORLD.h - 120);
      snow.addColorStop(0, C.snowTop);
      snow.addColorStop(1, C.snowBottom);
      c.fillStyle = snow;
      c.fill();
    },
    0.5,
  );

  /* 雪のむら（青い影の斑）。ぼかして散らす（のっぺりさせない）。雪の解けた所の薄緑の斑は、近景でしみ・カビに見えたのでやめた
     （第3周・デザインの高）。乱数の並びは変えない（ほかの散らしの位置がずれないように、引く数はそのまま） */
  yield 702;
  ctx.save();
  yield 704;
  shorePath(ctx, geo, SAND + 10);
  yield 706;
  ctx.clip();
  yield 708;
  soft(
    ctx,
    10,
    all,
    (c) => {
      for (let i = 0; i < 200; i++) {
        const x = 120 + r() * (WORLD.w - 240);
        const y = 100 + r() * (WORLD.h - 200);
        const grass = r() < 0.22;
        c.globalAlpha = grass ? 0.14 + r() * 0.1 : 0.16 + r() * 0.12;
        const rx = 30 + r() * 70;
        const ry = 14 + r() * 30;
        if (!grass) ellipse(c, x, y, rx, ry, C.snowShadow);
      }
    },
    0.25,
  );
  /*
   * 雪から出た草の小さな束。前は薄緑と麦わら色の小さな楕円で、近景でしみの点に見えた（第4周）。草は `snowFloor` の
   * 草の先（葉を描く）に任せ、ここは乱数の順を変えないために引くだけ
   */
  yield 730;
  for (let i = 0; i < 520; i++) {
    yield 734;
    const x = 120 + r() * (WORLD.w - 240);
    const y = 100 + r() * (WORLD.h - 200);
    if (geo.inBank(x, y)) continue;
    r();
    r();
    r();
  }
  /* 下の吹きだまりは、前からこの薄さ（草の束の 0.45 を引き継いで）で重ねていた。見た目を変えないため同じ薄さで */
  yield 740;
  ctx.globalAlpha = 0.45;
  /*
   * 雪の吹きだまり（近景の作り込み）。白い盛り上がりの下（南）に青い影を置いて、平らな雪の野に起伏を出す。
   * 道・広場はこのあとに塗るので、上に乗ったぶんは消える
   */
  yield 746;
  soft(
    ctx,
    2.5,
    all,
    (c) => {
      for (let i = 0; i < 420; i++) {
        const x = 140 + r2() * (WORLD.w - 280);
        const y = 120 + r2() * (WORLD.h - 240);
        const rx = 10 + r2() * 26;
        const ry = rx * (0.28 + r2() * 0.12);
        c.globalAlpha = 0.32;
        ellipse(c, x + 1.5, y + ry * 0.7, rx * 0.95, ry * 0.8, C.snowShadow);
        c.globalAlpha = 0.95;
        ellipse(c, x, y, rx, ry, "#fbfcff");
      }
      c.globalAlpha = 1;
    },
    0.5,
  );
  yield 766;
  snowFloor(ctx, geo, WORLD.w, WORLD.h);
  yield 768;
  ctx.restore();

  /* 丘。北西からの光で明るい面と影の面（青みの灰）に分け、崖（入れない丘）は南のふちを濃く、尾根と頂に雪 */
  yield 772;
  for (const h of def.hills) {
    yield 777;
    const box = lineBox(h.poly, 4);
    const base = C.rock[h.kind] ?? C.snowTop;
    const cliff = C.cliff[h.kind] ?? C.snowShadow;
    /*
     * 北の山は、多角形を塗った板に見えないよう別の描き方（`paintMountain`）。当たりの形は多角形のまま。
     * 落ちる影は敷かない（裾は雪の斜面で地面に溶かす。影を敷くと裾に一直線の帯が出た）
     */
    if (h.kind === "rock-snow-ridge" || h.kind === "rock-knoll") {
      /* 城の岩の丘（川の西）も同じ雪の岩山。前は砂の色の板1枚で、雪の島に土の山が置いてあるように見えた（2026-12-22） */
      paintMountain(ctx, h.poly);
      continue;
    }
    /* 角の立った多角形のまま塗ると、裾が定規で切った線になる。角を3回落として、丘の丸い形にする */
    const round = roundOff(h.poly, 3);
    /*
     * 落ちる影。丘の背（height）に比例して南東へずらした形を、丘の下に青みの灰で敷く。見下ろしの絵で「高さ」を
     * 読ませるいちばん効く手で、雪の原の丘（地の色とほぼ同じ白）も、これで地面から浮いて見える（decisions 8章 4-2）
     */
    {
      const sx = h.height * 0.08;
      const sy = h.height * 0.12;
      soft(ctx, 7, { x: box.x + sx, y: box.y + sy, w: box.w, h: box.h }, (c) => {
        c.save();
        c.translate(sx, sy);
        polyPath(c, round);
        c.fillStyle = C.shadow;
        c.fill();
        c.restore();
      });
    }
    soft(ctx, 3, box, (c) => {
      polyPath(c, round);
      c.fillStyle = base;
      c.fill();
      const g = c.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
      g.addColorStop(0, "rgba(255, 255, 255, 0.55)");
      g.addColorStop(0.5, "rgba(255, 255, 255, 0)");
      g.addColorStop(1, C.shadow);
      c.fillStyle = g;
      c.fill();
    });
    if (h.blocks) {
      /* 崖のふち。南を向いた辺（下り）だけ、内側に濃い帯をぼかして入れる */
      soft(ctx, 4, box, (c) => {
        c.save();
        polyPath(c, h.poly);
        c.clip();
        for (let i = 0; i < h.poly.length; i++) {
          const [ax, ay] = h.poly[i];
          const [bx, by] = h.poly[(i + 1) % h.poly.length];
          /* 多角形は時計回り（北のふちを東へ、南のふちを西へ）。西へ向かう辺が南向きの崖で、カメラに見える */
          if (bx - ax >= 0) continue;
          stroke(c, [[ax, ay], [bx, by]], 16, cliff);
        }
        c.restore();
      });
    }
    /* 城の丘の頂（平ら）は、雪の積もった明るい面 */
    if (h.open?.top) {
      const top = h.open.top;
      soft(ctx, 5, lineBox(top, 4), (c) => {
        polyPath(c, top);
        c.fillStyle = "rgba(246, 248, 252, 0.85)";
        c.fill();
      });
    }
    /* 尾根の雪。北のふちに沿って白い帯、頂は白い丸 */
    soft(ctx, 6, box, (c) => {
      c.save();
      polyPath(c, round);
      c.clip();
      for (let i = 0; i < round.length; i++) {
        const [ax, ay] = round[i];
        const [bx, by] = round[(i + 1) % round.length];
        if (bx - ax > 0) stroke(c, [[ax, ay + 10], [bx, by + 10]], 26, "rgba(255, 255, 255, 0.9)");
      }
      c.restore();
    });
  }
  /* 斜面の段（坂の向きに垂直な短い線を並べる） */
  yield 851;
  ctx.save();
  yield 853;
  for (const s of def.slopes) {
    yield 859;
    const [ax, ay] = s.from;
    const [bx, by] = s.to;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 8) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const n = Math.max(3, Math.round(len / 18));
    const half = Math.min(60, 20 + s.rise * 0.3);
    ctx.globalAlpha = 0.4;
    for (let i = 1; i < n; i++) {
      yield 870;
      const t = i / n;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      ctx.beginPath();
      ctx.moveTo(x - nx * half, y - ny * half);
      ctx.lineTo(x + nx * half, y + ny * half);
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = C.snowShadow;
      ctx.stroke();
    }
  }
  yield 877;
  ctx.restore();

  /* 川。雪の土手 → 水 → 氷のふち → まん中の明るい筋。河口は海へ広げる（浜で切らない） */
  yield 881;
  if (geo.riverPath.length > 1) {
    yield 889;
    const pts = geo.riverPath;
    yield 891;
    const last = pts[pts.length - 1];
    yield 893;
    const prev = pts[pts.length - 2];
    yield 895;
    const len = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
    yield 897;
    const dir = { x: (last.x - prev.x) / len, y: (last.y - prev.y) / len };
    yield 899;
    const mouth: RiverPt[] = [...pts, { x: last.x + dir.x * 140, y: last.y + dir.y * 140, w: last.w * 1.8 }];
    yield 901;
    const bank = def.river?.bank ?? 18;
    yield 903;
    const rb = lineBox(
      mouth.map((p) => [p.x, p.y] as XY),
      Math.max(...mouth.map((p) => p.w)) + bank,
    );
    yield 908;
    ctx.save();
    yield 910;
    shorePath(ctx, geo, -40);
    yield 912;
    ctx.clip();
    yield 914;
    soft(ctx, 4, rb, (c) => {
      bandPath(c, mouth, bank);
      c.fillStyle = C.bank;
      c.fill();
    });
    yield 920;
    soft(ctx, 2, rb, (c) => {
      bandPath(c, mouth, 3);
      c.fillStyle = C.ice;
      c.fill();
      bandPath(c, mouth, 0);
      const g = c.createLinearGradient(0, rb.y, 0, rb.y + rb.h);
      g.addColorStop(0, C.waterLight);
      g.addColorStop(1, C.water);
      c.fillStyle = g;
      c.fill();
      bandPath(c, mouth, 0, 0.35);
      c.fillStyle = "rgba(124, 204, 221, 0.75)";
      c.fill();
    });
    /* 流れの白い筋（短い線を少しだけ） */
    yield 936;
    ctx.globalAlpha = 0.5;
    yield 938;
    for (let i = 2; i < pts.length - 2; i += 3) {
      yield 940;
      const p = pts[i];
      const q = pts[i + 1];
      const o = (r() - 0.5) * p.w * 0.5;
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / l;
      const ny = (q.x - p.x) / l;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * o, p.y + ny * o);
      ctx.lineTo(q.x + nx * o, q.y + ny * o);
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.strokeStyle = C.ice;
      ctx.stroke();
    }
    yield 955;
    ctx.restore();

    /*
     * 寄っても川が平らな一色に見えないように（あやと 2026-12-09「寄った時のマップが雑すぎます」）。
     * 岸ぎわの深い色 → 流れに沿ったさざ波 → 岸に寄った薄氷のかけら → 光の粒。乱数は別の種で、1つにつき
     * 同じ数だけ引く（範囲の外で塗らないものも引く。板ごとに同じ川になり、前からの絵の乱数の順も変えない）
     */
    yield 963;
    {
      yield 965;
      const rw = rng(3907);
      yield 967;
      ctx.save();
      yield 969;
      shorePath(ctx, geo, -40);
      yield 971;
      ctx.clip();
      yield 973;
      bandPath(ctx, mouth, 0);
      yield 975;
      ctx.clip();
      yield 977;
      bandPath(ctx, mouth, 0);
      yield 979;
      ctx.lineJoin = "round";
      yield 981;
      ctx.lineWidth = 12;
      yield 983;
      ctx.strokeStyle = "rgba(47, 138, 170, 0.22)";
      yield 985;
      ctx.stroke();
      yield 987;
      ctx.lineWidth = 5;
      yield 989;
      ctx.strokeStyle = "rgba(38, 118, 152, 0.26)";
      yield 991;
      ctx.stroke();
      yield 993;
      ctx.lineCap = "round";
      yield 995;
      for (let i = 0; i < pts.length - 1; i++) {
        yield 997;
        const p = pts[i];
        const q = pts[i + 1];
        const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const tx = (q.x - p.x) / l;
        const ty = (q.y - p.y) / l;
        const n = Math.max(1, Math.round((l * (p.w + q.w)) / 2 / 260));
        for (let j = 0; j < n; j++) {
          yield 1005;
          const t = rw();
          const side = rw() * 2 - 1;
          const kind = rw();
          const len = 3 + rw() * 5;
          const jit = [rw(), rw(), rw(), rw(), rw()];
          const w = p.w + (q.w - p.w) * t;
          const cx = p.x + (q.x - p.x) * t - ty * side * w * 0.44;
          const cy = p.y + (q.y - p.y) * t + tx * side * w * 0.44;
          if (outside(cx, cy, 14, 14)) continue;
          if (kind < 0.6) {
            /* さざ波: 流れに沿って少し反った短い弧。白は明るい面、青はくぼみ */
            const bow = (jit[0] - 0.5) * 3.2;
            ctx.beginPath();
            ctx.moveTo(cx - tx * len, cy - ty * len);
            ctx.quadraticCurveTo(cx - ty * bow, cy + tx * bow, cx + tx * len, cy + ty * len);
            ctx.lineWidth = 1 + jit[1] * 0.7;
            ctx.strokeStyle = kind < 0.34 ? "rgba(255, 255, 255, 0.62)" : "rgba(44, 132, 166, 0.28)";
            ctx.stroke();
          } else if (kind < 0.82 && Math.abs(side) > 0.55) {
            /* 薄氷のかけら: 岸に寄った小さな多角形（影を少しずらして敷く） */
            const rr = 1.8 + jit[0] * 3.2;
            const face = [0, 1, 2, 3, 4].map((k): XY => {
              const a = (k / 5) * Math.PI * 2 + jit[1];
              const d = rr * (0.7 + jit[(k + 2) % 5] * 0.5);
              return [cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d * 0.75];
            });
            ctx.save();
            ctx.translate(0.6, 0.9);
            polyPath(ctx, face);
            ctx.fillStyle = "rgba(38, 118, 152, 0.3)";
            ctx.fill();
            ctx.restore();
            polyPath(ctx, face);
            ctx.fillStyle = "rgba(244, 250, 253, 0.92)";
            ctx.fill();
          } else {
            /* 光の粒 */
            ellipse(ctx, cx, cy, 0.8 + jit[2] * 1.1, 0.45, "rgba(255, 255, 255, 0.85)");
          }
        }
      }
      yield 1047;
      ctx.restore();
    }

    /* 滝（崖の白い筋）と滝つぼ（地形の当たりと同じ横長の楕円） */
    yield 1052;
    const wf = def.river?.waterfall;
    yield 1054;
    if (wf) {
      yield 1056;
      const [tx, ty] = wf.top;
      yield 1058;
      const { x: px, y: py, r: pr } = wf.pool;
      yield 1060;
      soft(ctx, 3, lineBox([[tx, ty], [px, py]], pr + 10), (c) => {
        c.globalAlpha = 0.85;
        for (const o of [-12, -5, 2, 9]) stroke(c, [[tx + o * 0.6, ty], [px + o, py - pr * 0.4]], 5, "#ffffff");
        c.globalAlpha = 1;
        ellipse(c, px, py, pr + 4, pr * 0.65 + 3, C.ice);
        ellipse(c, px, py, pr, pr * 0.65, C.waterDark);
        ellipse(c, px - pr * 0.2, py - 2, pr * 0.55, pr * 0.3, "rgba(255, 255, 255, 0.55)");
      });
    }
  }

  /* 道。surface ごとの色。ふちを暗く・まん中を明るく、2回重ねてぼかす（浜の外へは塗らない） */
  yield 1025;
  ctx.save();
  yield 1027;
  shorePath(ctx, geo, SAND * 0.3);
  yield 1029;
  ctx.clip();
  /*
   * 道と石の広場の外の雪の縁（近景の作り込み）。道より先に塗るので、ほかの道が交わる所では道の面が上に乗り、
   * 雪の帯が道を横切らない
   */
  yield 1035;
  for (const p of [...def.paths, ...(def.aprons ?? [])]) {
    yield 1085;
    if (p.surface === "boardwalk") continue;
    soft(ctx, 2.5, lineBox(p.pts, p.w / 2 + 14), (c) => {
      for (const side of [-1, 1]) {
        c.globalAlpha = 0.5;
        stroke(c, offsetLine(p.pts, side * (p.w / 2 + 3)), 3, C.snowShadow);
        c.globalAlpha = 0.92;
        stroke(c, offsetLine(p.pts, side * (p.w / 2 + 7)), 8, "#fbfcff");
      }
      c.globalAlpha = 1;
    });
  }
  yield 1048;
  for (const a of def.areas) {
    yield 1099;
    if (a.surface === "snow-lawn") continue;
    soft(ctx, 3, ebox(a.x, a.y, a.rx + 24, a.ry + 22), (c) => {
      c.beginPath();
      c.ellipse(a.x, a.y, a.rx + 13, a.ry + 12, 0, 0, Math.PI * 2);
      c.lineWidth = 9;
      c.strokeStyle = "rgba(251, 252, 255, 0.92)";
      c.stroke();
    });
  }
  /*
   * 芝の面の草の株（近景の作り込み）。道より先に塗る（水辺の公園を通る板の遊歩道の上に草が生えない。第4周）
   */
  yield 1062;
  for (const a of def.areas) {
    yield 1114;
    if (a.surface !== "snow-lawn") continue;
    for (let i = 0; i < Math.round((a.rx * a.ry) / 260); i++) {
      yield 1117;
      const t = r2() * Math.PI * 2;
      const d = Math.sqrt(r2()) * 0.95;
      tuft(ctx, r2, a.x + Math.cos(t) * a.rx * d, a.y + Math.sin(t) * a.ry * d);
    }
  }
  /*
   * 道と面は、下になる種類から塗る（雪 → 板 → 灰の石畳 → 黄土の煉瓦）。交わる所では上の道が下の道を切り、
   * 灰の石と半透明の灰の帯が黄色い煉瓦の上に散らない（第3周・デザインの高「道の交わりが汚れに見える」）
   */
  /* 店の戸口の石畳の口（`aprons`）も道と同じ塗りで描く（歩く網には入れない） */
  yield 1076;
  const paths = [...def.paths, ...(def.aprons ?? [])].sort((a, b) => surfaceRank(a.surface) - surfaceRank(b.surface));
  yield 1078;
  const areas = [...def.areas].sort((a, b) => surfaceRank(a.surface) - surfaceRank(b.surface));
  yield 1080;
  /* Ver.4 の島の広場の扇の石畳は、街並みの面といっしょに `paintTown` が縁ごと塗る（ここでは下のにじみだけ） */
  const inTown = (sf?: string) => TOWN_SURFACE.has(sf ?? "") || (!!def.townRules && sf === "cobble-ochre");
  paths.forEach((p, i) => {
    const s = inTown(p.surface) ? "packed-snow" : (p.surface ?? (p.kind === "stone" ? "cobble-grey" : "packed-snow"));
    /* 板張りの遊歩道はぼかさない（縁は板の切り口と濃い線。第4周・デザインの高） */
    if (s === "boardwalk") {
      paintBoardwalk(ctx, p.pts, p.w, 7300 + i);
      return;
    }
    const [edge, mid] =
      s === "cobble-ochre"
        ? [C.ochre.edge, C.ochre.mid]
        : s === "cobble-grey"
          ? [C.grey.edge, C.grey.mid]
          : [C.snowPath.edge, C.snowPath.mid];
    const pb = lineBox(p.pts, p.w / 2 + 6);
    if (s === "cobble-ochre" || s === "cobble-grey") {
      /*
       * 石畳の道の下地も、石の帯と同じ端（`trimEnds`）で切る。丸い端のままだと、交わる雪の道・板の遊歩道の上に
       * 下地の暗い丸が石の無いまま出た（2026-12-10 の石畳の作り直しで、T 字の端を切ったときに見つけた）
       */
      const { pts, caps } = trimEnds(p, paths);
      soft(ctx, 3, pb, (c) => jointBand(c, pts, p.w + 8, edge, caps));
      soft(ctx, 1.5, pb, (c) => jointBand(c, pts, p.w, mid, caps));
      return;
    }
    soft(ctx, 3, pb, (c) => stroke(c, p.pts, p.w + 8, edge));
    soft(ctx, 1.5, pb, (c) => stroke(c, p.pts, p.w, mid));
  });
  /*
   * 石畳の石・雪の轍（板の目は遊歩道の描き手の中）。石は道ごとに別の種の乱数で敷く（道を足し引きしても、
   * ほかの道の石とほかの散らしが動かない）
   */
  yield 1112;
  paths.forEach((p, i) => {
    if (inTown(p.surface) || (p.surface !== "cobble-ochre" && p.surface !== "cobble-grey")) return;
    const { pts, caps } = trimEnds(p, paths);
    if (p.surface === "cobble-ochre") fanPath(ctx, rng(5101 + i * 17), pts, p.w, GRANITE.warm, caps);
    else settPath(ctx, rng(5303 + i * 17), pts, p.w, caps);
  });
  yield 1119;
  for (const p of paths) {
    yield 1173;
    if (p.surface === "packed-snow") {
      /* 轍の溝2本（踏み固めた雪の道） */
      ctx.globalAlpha = 0.55;
      for (const k of [-0.22, 0.22]) {
        yield 1178;
        const off: XY[] = p.pts.map(([x, y], i) => {
          const a = p.pts[Math.max(0, i - 1)];
          const b = p.pts[Math.min(p.pts.length - 1, i + 1)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [x - ((b[1] - a[1]) / l) * p.w * k, y + ((b[0] - a[0]) / l) * p.w * k];
        });
        stroke(ctx, off, 3, C.snowPath.rut);
      }
      ctx.globalAlpha = 1;
    }
  }
  /* 雪の道の踏み跡（近景の作り込み） */
  yield 1137;
  for (const p of def.paths) footprints(p.surface === "packed-snow" ? ctx : null, r2, p.pts, p.w);
  yield 1139;
  ctx.restore();

  /* 桟橋（冒険の入口の先。海の上の板の道）。杭・縄の手すり・板の厚み・先の足場（`paintPier`） */
  yield 1143;
  {
    yield 1199;
    const { from, to, w } = def.errand.pier;
    yield 1201;
    /* 桟橋の無い島（Ver.4。冒険の入口を撤去した。VU-59）は描かない */
    if (w > 0 && !def.noErrand) paintPier(ctx, from, to, w);
  }

  /* 面（広場・橋のたもと・劇場の庭・ハンの中庭・水辺の公園） */
  yield 1150;
  areas.forEach((a, ai) => {
    const box = ebox(a.x, a.y, a.rx + 14, a.ry + 12);
    if (a.surface === "snow-lawn") {
      /*
       * 芝の面の薄緑の楕円と灰の楕円は、近景でしみに見えたのでやめた（第4周・デザインの高）。
       * 乱数の順をほかの散らしと変えないため、引く数はそのまま
       */
      for (let i = 0; i < 24 * 4; i++) r();
      /* 草の株は道より先に塗った（上の「芝の面の草の株」） */
      return;
    }
    /* 街並みの面は `paintTown` が縁ごとまとめて塗る。ここでは塗らず、乱数の順だけそろえる（下に塗った石の輪が、
       広場の外へ暗くにじんでいた。レビュー 2026-12-22） */
    if (inTown(a.surface)) {
      for (let i = 0; i < Math.round((a.rx * a.ry) / 115) * 4; i++) r();
      return;
    }
    const ochre = a.surface === "cobble-ochre";
    soft(ctx, 3, box, (c) => ellipse(c, a.x, a.y, a.rx + 12, a.ry + 10, ochre ? C.rim : C.grey.edge));
    soft(ctx, 1, box, (c) => {
      if (ochre) {
        const g = c.createLinearGradient(0, a.y - a.ry, 0, a.y + a.ry);
        g.addColorStop(0, C.squareTop);
        g.addColorStop(1, C.squareBottom);
        ellipse(c, a.x, a.y, a.rx, a.ry, g);
      } else ellipse(c, a.x, a.y, a.rx, a.ry, C.grey.mid);
    });
    const st = ochre ? C.ochre : C.grey;
    /* 乱数の順をそろえるため、前の散らした石も描く（敷石の下に隠れる） */
    ellipseCobbles(ctx, r, a.x, a.y, a.rx - 8, a.ry - 6, Math.round((a.rx * a.ry) / 115), st.stones, st.joint);
    /*
     * 敷石（近景の作り込み）。町の広場は暖かい花崗岩の扇の敷き方（大通りと同じ柄）、灰の面は冷たい花崗岩の角石。
     * 目地の色の上に、石ごとに色をゆらして置く。縁は縁石の輪と、外の雪の盛り上がり
     */
    const ra = rng(5507 + ai * 31);
    if (ochre) fanField(ctx, ra, a.x, a.y, a.rx - 2, a.ry - 2, GRANITE.warm);
    else {
      /*
       * 灰の面は大きさのそろわない石（`setts`）。道の石（`settPath`）と同じ色・同じ大きさで、道から広場へ柄が続く。
       * 前に重ねていた半透明のにじみ（目地色と白の楕円）は、貼り紙のような別の柄の円に見えたのでやめた（第4周・デザインの高）
       */
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, a.rx - 2, a.ry - 2, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, a.rx - 2, a.ry - 2, 0, 0, Math.PI * 2);
      ctx.fillStyle = GREY_JOINT;
      ctx.fill();
      ctx.globalAlpha = 1;
      /*
       * 大きな石の広場（かまどの広場）は大きさのそろわない敷石と、まん中に石の輪の模様。道が交わるだけの小さな面
       * （橋のたもと）は、道の石と同じ並べ方（`settField`）にして、道から続く1つの柄にする
       */
      const plaza = a.rx >= 150;
      if (plaza) {
        setts(ctx, ra, a.x, a.y, a.rx - 2, a.ry - 2);
        medallion(ctx, a.x, a.y, Math.min(66, a.rx * 0.3), a.ry / a.rx + 0.02);
      } else settField(ctx, ra, a.x, a.y, a.rx - 2, a.ry - 2);
      /* 縁に寄せた雪の吹きだまり（掃いた雪が縁石の内に残る）。人の行き交う小さな面には置かない */
      const nDrift = plaza ? Math.round((a.rx + a.ry) / 12) : 0;
      for (let i = 0; i < nDrift; i++) {
        const t = r2() * Math.PI * 2;
        const d = 0.84 + r2() * 0.1;
        const rx = 7 + r2() * 15;
        const ry = rx * (0.32 + r2() * 0.1);
        const x = a.x + Math.cos(t) * a.rx * d;
        const y = a.y + Math.sin(t) * a.ry * d;
        ctx.globalAlpha = 0.45;
        ellipse(ctx, x + 1, y + ry * 0.55, rx, ry * 0.8, C.snowShadow);
        ctx.globalAlpha = 1;
        ellipse(ctx, x, y, rx, ry, "#f8fafd");
        ellipse(ctx, x - rx * 0.3, y - ry * 0.3, rx * 0.4, ry * 0.35, "#ffffff");
      }
      ctx.restore();
    }
    if (ochre && def.centerpiece) {
      /* ツリーのまわりの人の集まる輪（半径 90）。石の輪を2重に敷いて、空けておく所と分かるように */
      const cp = def.centerpiece;
      ctx.save();
      ctx.globalAlpha = 0.6;
      for (const k of [1, 0.62]) {
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y + 8, 90 * k, 90 * k * 0.56, 0, 0, Math.PI * 2);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = "#6f6558";
        ctx.stroke();
      }
      ctx.restore();
    }
  });

  /*
   * 縁石と、解けて濡れた縁（近景の作り込み）。別の層に描き、どの道のまん中（芯）にも掛かる所を消してから重ねる。
   * 道が交わる所・広場に道が入る所で、縁石が道を横切らない
   */
  yield 1242;
  layer(ctx, all, (c) => {
    const lanes = [...def.paths, ...(def.aprons ?? [])];
    for (const p of lanes) {
      if (inTown(p.surface) || (p.surface !== "cobble-ochre" && p.surface !== "cobble-grey")) continue;
      if (CLIP && !hits(lineBox(p.pts, p.w))) continue;
      const ochre = p.surface === "cobble-ochre";
      /* 縁石も T 字の交わりでは交わる道の縁で止める（石の帯と同じ `trimEnds`） */
      const { pts } = trimEnds(p, lanes);
      for (const side of [-1, 1]) {
        c.globalAlpha = 0.2;
        stroke(c, offsetLine(pts, side * (p.w / 2 - 5)), 7, ochre ? C.ochre.joint : C.grey.joint);
        c.globalAlpha = 1;
        const gr = ochre ? GRANITE.warm : GRANITE.cool;
        curb(c, offsetLine(pts, side * (p.w / 2 - 1)), gr.curb, gr.curbUnder);
      }
    }
    for (const a of def.areas) {
      if (a.surface === "snow-lawn" || inTown(a.surface)) continue;
      if (CLIP && !hits(ebox(a.x, a.y, a.rx + 8, a.ry + 8))) continue;
      const ochre = a.surface === "cobble-ochre";
      const gr = ochre ? GRANITE.warm : GRANITE.cool;
      curbRing(c, a.x, a.y, a.rx, a.ry, gr.curb, gr.curbUnder);
    }
    c.globalCompositeOperation = "destination-out";
    for (const p of [...def.paths, ...(def.aprons ?? [])]) {
      if (p.surface === "boardwalk") continue;
      stroke(c, p.pts, Math.max(8, p.w - 18), "#000000");
    }
    /* 広場の中を通る道の縁石も消す（広場の石の上を縁石の線が横切っていた。広場の縁の輪は残す） */
    for (const a of def.areas) {
      if (a.surface !== "cobble-ochre" && a.surface !== "cobble-grey") continue;
      ellipse(c, a.x, a.y, a.rx - 9, a.ry - 7, "#000000");
    }
    c.globalCompositeOperation = "source-over";
  });

  /*
   * 戸口の前の雪かきした地。Ver.4 の島（`townRules`）では街並みの石より先に塗る（後に塗ると、歩道と石畳の縁を土の楕円が
   * 切って見えた。レビュー 2026-12-22）。いまの島は前と同じ順
   */
  const yards = function* (): Generator<number, void, void> {
    for (const y of def.yards) {
      yield 1401;
      const yb = ebox(y.x, y.y, y.rx + 8, y.ry + 6);
      soft(ctx, 4, yb, (c) => ellipse(c, y.x, y.y, y.rx + 6, y.ry + 4, C.yard));
      /* 雪かきした地のふちの土と枯れ草（近景の作り込み） */
      soft(ctx, 2, yb, (c) => {
        c.beginPath();
        c.ellipse(y.x, y.y, y.rx + 2, y.ry + 1, 0, 0, Math.PI * 2);
        c.lineWidth = 3;
        c.strokeStyle = "rgba(150, 128, 98, 0.35)";
        c.stroke();
      });
      for (let i = 0; i < 16; i++) {
        yield 1413;
        const t = r2() * Math.PI * 2;
        tuft(ctx, r2, y.x + Math.cos(t) * (y.rx + 3), y.y + Math.sin(t) * (y.ry + 2));
      }
    }
  };
  if (def.townRules) yield* yards();

  /* 街並みの地面（Ver.4 の島。車道・歩道と縁石・横断歩道・不ぞろいの石畳・階段・公園の砂利。VU-50・VU-51） */
  yield 1334;
  paintTown(ctx, def);

  /* 池（氷）と湯だまり */
  yield 1280;
  if (def.pond) {
    yield 1338;
    const p = def.pond;
    yield 1340;
    const box = ebox(p.x, p.y, p.rx + 10, p.ry + 8);
    yield 1342;
    soft(ctx, 3, box, (c) => ellipse(c, p.x, p.y, p.rx + 6, p.ry + 5, C.bank));
    yield 1344;
    soft(ctx, 1.5, box, (c) => {
      const g = c.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry);
      g.addColorStop(0, "#dff0f6");
      g.addColorStop(1, "#bfe0ec");
      ellipse(c, p.x, p.y, p.rx, p.ry, g);
      ellipse(c, p.x - p.rx * 0.25, p.y - p.ry * 0.25, p.rx * 0.45, p.ry * 0.25, "rgba(255, 255, 255, 0.6)");
    });
    /* スケートの跡 */
    yield 1353;
    ctx.save();
    yield 1355;
    ctx.globalAlpha = 0.4;
    yield 1357;
    for (let i = 0; i < 6; i++) {
      yield 1359;
      ctx.beginPath();
      ctx.ellipse(p.x + (r() - 0.5) * p.rx * 0.6, p.y + (r() - 0.5) * p.ry * 0.5, p.rx * (0.3 + r() * 0.3), p.ry * (0.2 + r() * 0.3), 0, r() * 6, r() * 6 + 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
    yield 1366;
    ctx.restore();
  }
  /*
   * 湯だまりは塗らない（第4周・配信の低「館の前に蛇口が無く、縁の無い水色の池が道の上にある。言葉と絵が食い違う」）。
   * 配信の見どころは温泉の蛇口で、蛇口の絵（spring-tap）が届いたら館の前に置く（art_requests.md）。湯の当たり（`layout.ts`）はそのまま
   */
  yield 1308;
  if (def.hotSpring && SPRING_POOL) {
    yield 1375;
    const s = def.hotSpring;
    yield 1377;
    const box = ebox(s.x, s.y, s.r + 14, s.r + 12);
    yield 1379;
    soft(ctx, 2, box, (c) => {
      ellipse(c, s.x, s.y, s.r + 9, s.r * 0.65 + 7, C.grey.edge);
      ellipse(c, s.x, s.y, s.r, s.r * 0.65, C.waterLight);
      ellipse(c, s.x - s.r * 0.2, s.y - 2, s.r * 0.5, s.r * 0.25, "rgba(255, 255, 255, 0.5)");
    });
  }

  /*
   * かまど8口の台座（灰の石の輪）。絵にしないで、かまどの置き場（`stoveAt`）に塗る（目録 assets.md 表7）。
   * Ver.4 の島（並べ方の決まり `townRules` を持つ島）は V3 のかまどの輪を描かない（コンロは宿の中庭の飾り）ので、台座も塗らない
   */
  yield 1320;
  for (const at of def.townRules ? [] : Object.values(geo.stoveAt)) {
    yield 1390;
    const box = ebox(at.x, at.y, 34, 20);
    soft(ctx, 1.5, box, (c) => {
      ellipse(c, at.x, at.y, 30, 17, C.grey.edge);
      ellipse(c, at.x, at.y - 1, 23, 12, C.grey.mid);
    });
  }

  if (!def.townRules) yield* yards();
  /* 戸口の段と足ふきマット、家の角の雪の吹きだまり（近景の作り込み）。家の足元の線（y）が戸口 */
  /* 売店とペット屋も、街の家と同じ戸口の段とマットにそろえる（売店は石畳の口の上） */
  yield 1349;
  for (const h of [...Object.values(def.town), def.recipe, def.wardrobe, def.store, def.petShop]) {
    yield 1422;
    if (!h) continue;
    const sw = Math.min(46, h.footprint.w * 0.34);
    /* 絵の扉の前（`stand` の x。Ver.4 の島の絵は扉がまん中に無い建物がある。前は建物のまん中に敷き、扉の無い壁の前にマットが在った） */
    const dx = doorMatX(def, h);
    const box = ebox(h.x, h.y + 8, h.footprint.w / 2 + 30, 26);
    if (outside(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2)) continue;
    {
      const c = ctx;
      c.globalAlpha = 0.35;
      rrect(c, dx - sw / 2 + 1, h.y - 1 + 3, sw, 9, 3, "#6d6a78");
      c.globalAlpha = 1;
      rrect(c, dx - sw / 2, h.y - 2, sw, 9, 3, "#d4cfc5");
      rrect(c, dx - sw / 2 + 1.5, h.y - 2, sw - 3, 3.5, 2, "#ebe7df");
      rrect(c, dx - 13, h.y + 9, 26, 9, 2.5, "#9c4a3a");
      rrect(c, dx - 11, h.y + 10.6, 22, 5.8, 2, "#c4694f");
      c.globalAlpha = 0.6;
      for (const o of [-6, 0, 6]) rrect(c, dx + o - 1, h.y + 10.6, 2, 5.8, 1, "#e8b58f");
      c.globalAlpha = 1;
    }
    soft(ctx, 3, box, (c) => {
      for (const side of [-1, 1]) {
        const x = h.x + side * (h.footprint.w / 2 - 4);
        c.globalAlpha = 0.35;
        ellipse(c, x + 2, h.y + 6, 24, 8, C.snowShadow);
        c.globalAlpha = 0.95;
        ellipse(c, x, h.y + 2, 26, 9, "#fbfcff");
      }
      c.globalAlpha = 1;
    });
  }

  /* 初日から在る橋の影（橋の絵は描き手が置く。建つと開く橋は、建つ前の姿の絵が影を持つ） */
  yield 1381;
  for (const b of geo.bridges) {
    yield 1455;
    if (!b.dayOne) continue;
    const [[ax, ay], [bx, by]] = b.ends;
    const cx = (ax + bx) / 2 + 6;
    const cy = (ay + by) / 2 + 10;
    /* 両岸のたもと（石畳の上）には掛けない。水の上の橋の下にだけ落とす */
    const rx = Math.max(20, Math.hypot(bx - ax, by - ay) / 2 - 36);
    const ry = b.artW / 2 + 4;
    soft(ctx, 6, ebox(cx, cy, rx, ry), (c) => ellipse(c, cx, cy, rx, ry, "rgba(40, 60, 90, 0.2)"));
  }

  return cv;
}

/** 塗る順（小さいほど下）。黄土の煉瓦の広場と道がいちばん上 */
function surfaceRank(s: string | undefined): number {
  return s === "cobble-ochre" ? 4 : s === "cobble-grey" ? 3 : s === "boardwalk" ? 2 : s === "snow-lawn" ? 0 : 1;
}

/** 折れ線を、進む向きの左右へ d だけずらす（縁石・雪の縁・轍） */
function offsetLine(pts: readonly XY[], d: number): XY[] {
  return pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / l) * d, y + ((b[0] - a[0]) / l) * d];
  });
}

/** 角の丸い四角を塗る */
function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number, fill: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** 縁石の列（下に影の線、上に石の明るい面。目地は破線の切れ目） */
function curb(ctx: CanvasRenderingContext2D, pts: readonly XY[], face: string, under: string) {
  ctx.save();
  ctx.setLineDash([9, 1.6]);
  ctx.globalAlpha = 0.55;
  stroke(
    ctx,
    pts.map(([x, y]) => [x, y + 1.4] as XY),
    4.4,
    under,
  );
  ctx.globalAlpha = 1;
  stroke(ctx, pts, 3.6, face);
  ctx.restore();
}

/** 楕円の面のふちの縁石の輪 */
function curbRing(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, face: string, under: string) {
  ctx.save();
  ctx.setLineDash([11, 1.8]);
  ctx.beginPath();
  ctx.ellipse(x, y + 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = under;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = face;
  ctx.stroke();
  ctx.restore();
}

/** 雪から出た枯れ草の株（短い葉を3〜4本） */
function tuft(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number) {
  const n = 3 + Math.floor(r() * 2);
  const col = r() < 0.5 ? C.tuftDry : C.tuftStraw;
  const hgt = 4 + r() * 4;
  if (outside(x, y, 8, 10)) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = col;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.38;
    ctx.beginPath();
    ctx.moveTo(x + (i - (n - 1) / 2) * 1.2, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * hgt * 0.5, y + Math.sin(a) * hgt * 0.6, x + Math.cos(a) * hgt, y + Math.sin(a) * hgt);
    ctx.stroke();
  }
  ctx.restore();
}

/** 雪の道の踏み跡（左右の足を交互に、道のまん中の少し脇に）。ctx が null なら乱数だけ引く */
function footprints(ctx: CanvasRenderingContext2D | null, r: () => number, pts: readonly XY[], w: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const o = (r() - 0.5) * w * 0.3;
    if (!ctx) continue;
    ctx.globalAlpha = 0.3;
    for (let d = 6, k = 0; d < len; d += 9, k++) {
      const side = k % 2 ? 3 : -3;
      ellipse(ctx, ax + ((bx - ax) * d) / len + nx * (o + side), ay + ((by - ay) * d) / len + ny * (o + side), 2.2, 1.4, C.snowPath.rut);
    }
    ctx.globalAlpha = 1;
  }
}

/** 範囲（`CLIP`）に掛かるか。範囲なしならいつも掛かる */
const hits = (b: Box) => !CLIP || !(b.x > CLIP.x + CLIP.w || b.x + b.w < CLIP.x || b.y > CLIP.y + CLIP.h || b.y + b.h < CLIP.y);

/** 描いている範囲と同じ大きさの別の層に描いてから重ねる（層の中で一部を消してから重ねたいとき） */
function layer(ctx: CanvasRenderingContext2D, all: Box, draw: (c: CanvasRenderingContext2D) => void) {
  const b = CLIP ?? all;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(b.w * RES);
  cv.height = Math.ceil(b.h * RES);
  const c = cv.getContext("2d")!;
  c.scale(RES, RES);
  c.translate(-b.x, -b.y);
  draw(c);
  ctx.drawImage(cv, b.x, b.y, b.w, b.h);
  cv.width = cv.height = 0;
}

/** 点の列を、中点を通る2次曲線でなめらかに結んだ閉じた道（雪の冠の丸い縁） */
function smoothClosed(ctx: CanvasRenderingContext2D, pts: readonly XY[]) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}

/** 多角形の角を落とす（各辺の 1/4 と 3/4 の点でつなぎ直すのを `times` 回） */
function roundOff(poly: readonly XY[], times: number): XY[] {
  let p = poly.slice() as XY[];
  for (let t = 0; t < times; t++)
    p = p.flatMap(([ax, ay], i): XY[] => {
      const [bx, by] = p[(i + 1) % p.length];
      return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]];
    });
  return p;
}

/**
 * **北の山**（旧市街の奥の高台）。第4周の描き方（峰ごとに明るい面と影の面を縦に並べる）は、全景で「灰色の板の並び」に
 * 見えた（まとめ役の所見 2026-12-16）。雪の積もった岩山を、**横に重なる岩の段**（石垣の段・崖の層）で描く。
 * 当たり（入れない地面）は多角形のまま。
 *
 * 1. ふちのゆらぎ — 多角形の辺を約 22 単位ごとに切り、尾根と裾を少しずつ揺らす（定規で引いた線に見せない）
 * 2. 地は雪の斜面 — 上ほど空気の青み、下ほど白い。尾根のふちに青みの影を引いて、奥の雪原から形を浮かせる
 * 3. 岩の段 — 裾から尾根へ 4 段。段ごとに切れ切れの岩の帯（長さ 120〜420・間 40〜150）を、上の段ほど短く・薄く・青みに寄せて
 *    重ねる。帯は正面に横の層と縦の割れ目、上に雪の庇とつらら、下に落ちる影。奥の段から描き、手前の段が上に重なる
 * 4. 峰の雪の冠 — 尾根の高い角に、丸い縁の冠（光の側は白、影の側は薄い青）
 * 5. 裾 — 下のふちを雪の斜面でぼかしてなじませ、ふちの上に吹きだまりを並べて一直線を切る（裾の林は飾りのモミ）
 *
 * 乱数は別の種で、範囲（近景の板）の外でも同じ数だけ引く（板ごとに同じ山になる）。描く前に全部の段を決めてから描く
 */
function paintMountain(ctx: CanvasRenderingContext2D, poly: readonly XY[]) {
  const rm = rng(4421);
  const n = poly.length;
  const outline: XY[] = [];
  const ridge: XY[] = [];
  const foot: XY[] = [];
  /* 多角形は時計回り。東へ向かう辺が北のふち（尾根）、西へ向かう辺が南のふち（裾）。裾の点が1本に続くよう、尾根の終わりから回る */
  const isNorth = (i: number) => poly[(i + 1) % n][0] - poly[i][0] > 0;
  let s0 = 0;
  for (let i = 0; i < n; i++) if (!isNorth(i) && isNorth((i + n - 1) % n)) s0 = i;
  for (let m = 0; m < n; m++) {
    const i = (s0 + m) % n;
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const k = Math.max(1, Math.round(len / 22));
    const north = isNorth(i);
    const amp = north ? 7 : 9;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const o = j === 0 ? 0 : (rm() - 0.5) * 2 * amp;
      const q: XY = [ax + (bx - ax) * t + nx * o, ay + (by - ay) * t + ny * o];
      outline.push(q);
      (north ? ridge : foot).push(q);
    }
  }
  const top = Math.min(...poly.map((p) => p[1]));
  const bottom = Math.max(...poly.map((p) => p[1]));
  const x0 = Math.min(...poly.map((p) => p[0]));
  const x1 = Math.max(...poly.map((p) => p[0]));
  const box = lineBox(poly, 40);
  /* 縦の線 x で、多角形の南のふち（いちばん下の交わり）と北のふち（いちばん上の交わり）の y */
  const edgeAt = (x: number, pick: (a: number, b: number) => number, none: number) => {
    let yb = Number.NaN;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[(i + 1) % n];
      if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
      const y = ay + ((by - ay) * (x - ax)) / (bx - ax);
      yb = Number.isNaN(yb) ? y : pick(yb, y);
    }
    return Number.isNaN(yb) ? none : yb;
  };
  const southAt = (x: number) => edgeAt(x, Math.max, bottom);
  const northAt = (x: number) => edgeAt(x, Math.min, top);
  /* 頂は、尾根のいちばん高い所から 60 単位までの角。両隣より高い角（主峰）は冠を大きく */
  const peaks = poly
    .map((p, i) => ({ x: p[0], y: p[1], main: p[1] < poly[(i + n - 1) % n][1] && p[1] < poly[(i + 1) % n][1] }))
    .filter((p) => p.y < top + 60)
    .sort((a, b) => a.x - b.x);
  const jit = peaks.map(() => Array.from({ length: 4 }, () => rm()));

  /* 岩の段を先に全部決める（範囲の外でも同じ数だけ引く） */
  type Band = { pts: XY[]; h: number; tier: number; cracks: [number, number][]; drips: [number, number][] };
  const TIERS = 4;
  const bands: Band[] = [];
  for (let t = 0; t < TIERS; t++) {
    let x = x0 + 30 + rm() * 90;
    while (x < x1 - 80) {
      const len = Math.max(120, 150 + rm() * 270 - t * 40);
      const gap = 40 + rm() * 110;
      const xa = x;
      const xb = Math.min(x1 - 40, x + len);
      if (xb - xa < 80) break;
      const f = 0.14 + t * 0.2;
      const pts: XY[] = [];
      for (let px = xa; px <= xb + 0.1; px += (xb - xa) / Math.max(2, Math.round((xb - xa) / 22))) {
        const sy = southAt(px);
        const ny = northAt(px);
        pts.push([px, sy - (sy - ny) * f + (rm() - 0.5) * 8]);
      }
      const h = (34 - t * 5) * (0.8 + rm() * 0.4);
      const cracks: [number, number][] = [];
      for (let c = xa + 14 + rm() * 30; c < xb - 10; c += 26 + rm() * 34) cracks.push([c, (rm() - 0.5) * 6]);
      const drips: [number, number][] = [];
      for (let c = xa + 10 + rm() * 40; c < xb - 10; c += 40 + rm() * 70) drips.push([c, 4 + rm() * 7]);
      bands.push({ pts, h, tier: t, cracks, drips });
      x = xb + gap;
    }
  }

  ctx.save();
  polyPath(ctx, outline);
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, "#d9e0ec");
  g.addColorStop(0.5, "#e9eef6");
  g.addColorStop(1, "#f5f7fb");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();

  /* 雪の斜面のうねり（段のあいだの吹きだまりの影。横に長い楕円をうすく） */
  for (const b of bands) {
    const [mx, my] = b.pts[Math.floor(b.pts.length / 2)];
    ellipse(ctx, mx, my - 18, (b.pts[b.pts.length - 1][0] - b.pts[0][0]) * 0.6, 22, "rgba(176, 190, 220, 0.16)");
  }

  /* 岩の段（奥の段から） */
  const ROCK_TOP = ["#a3a9b8", "#a9b0c0", "#b2b9c9", "#bcc3d2"];
  const ROCK_BOT = ["#7a8193", "#838a9d", "#8f97a9", "#9ba3b5"];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let t = TIERS - 1; t >= 0; t--) {
    for (const b of bands) {
      if (b.tier !== t) continue;
      const bb = lineBox(b.pts, b.h + 20);
      if (!hits(bb)) continue;
      const face: XY[] = [...b.pts, ...b.pts.slice().reverse().map(([x, y], i) => [x, y + b.h * (0.86 + 0.14 * Math.sin(i * 1.7))] as XY)];
      /* 下に落ちる影 */
      ctx.save();
      ctx.translate(3, 8);
      polyPath(ctx, face);
      ctx.fillStyle = "rgba(70, 82, 118, 0.2)";
      ctx.fill();
      ctx.restore();
      /* 正面 */
      const ys = b.pts.map((p) => p[1]);
      const fg = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + b.h);
      fg.addColorStop(0, ROCK_TOP[t]);
      fg.addColorStop(1, ROCK_BOT[t]);
      polyPath(ctx, face);
      ctx.fillStyle = fg;
      ctx.fill();
      /* 横の層（上に光・下に影） */
      for (const k of [0.38, 0.68]) {
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + b.h * k) : ctx.moveTo(x, y + b.h * k)));
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = "rgba(52, 58, 84, 0.26)";
        ctx.stroke();
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + b.h * k - 2) : ctx.moveTo(x, y + b.h * k - 2)));
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.stroke();
      }
      /* 縦の割れ目（段ごとに互い違い） */
      const yOf = (x: number) => {
        for (let i = 1; i < b.pts.length; i++) if (x <= b.pts[i][0]) return b.pts[i - 1][1] + ((b.pts[i][1] - b.pts[i - 1][1]) * (x - b.pts[i - 1][0])) / (b.pts[i][0] - b.pts[i - 1][0] || 1);
        return b.pts[b.pts.length - 1][1];
      };
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(48, 54, 80, 0.3)";
      b.cracks.forEach(([cx, tilt], i) => {
        const y = yOf(cx);
        const a = i % 2 ? 0.38 : 0.08;
        ctx.beginPath();
        ctx.moveTo(cx, y + b.h * a + 2);
        ctx.lineTo(cx + tilt, y + b.h * (a + 0.3));
        ctx.stroke();
      });
      /* 雪の庇（上のふち）と、その下の青い影・つらら */
      stroke(ctx, b.pts.map(([x, y]) => [x, y + 4] as XY), 4, "rgba(140, 152, 190, 0.5)");
      stroke(ctx, b.pts.map(([x, y]) => [x, y - 3] as XY), 13, "#f7f9fd");
      for (const [dx, dl] of b.drips) {
        const y = yOf(dx);
        ellipse(ctx, dx, y + 3 + dl * 0.4, 3.2, dl * 0.6, "#f7f9fd");
      }
    }
  }

  /* 尾根のふち（奥の雪原から形を浮かせる青みの縁と、白い雪の帯） */
  if (ridge.length > 1) {
    stroke(ctx, ridge.map(([x, y]) => [x, y + 16] as XY), 5, "rgba(150, 162, 194, 0.4)");
    stroke(ctx, ridge.map(([x, y]) => [x, y + 6] as XY), 14, "rgba(250, 252, 255, 0.95)");
  }
  /* 峰の雪の冠（丸い縁。影の側は薄い青、光の側は白） */
  peaks.forEach((pk, i) => {
    const j = jit[i];
    const { x, y } = pk;
    const cw = pk.main ? 56 : 40;
    const chh = pk.main ? 40 : 30;
    ctx.save();
    ctx.translate(1.5, 3);
    ellipse(ctx, x, y + chh * 0.35, cw, chh * 0.55, "rgba(70, 82, 120, 0.18)");
    ctx.restore();
    ellipse(ctx, x, y + chh * 0.3, cw, chh * 0.55, "#d3dbea");
    ellipse(ctx, x - cw * 0.18 + (j[0] - 0.5) * 6, y + chh * 0.22, cw * 0.78, chh * 0.45, "#fbfcff");
  });

  /* 裾の雪の斜面。下のふちを雪の色でぼかし、地面の雪とつなぐ（範囲は山の中だけ） */
  if (foot.length > 1) {
    soft(ctx, 8, box, (c) => stroke(c, foot.map(([x, y]) => [x, y - 2] as XY), 30, "rgba(240, 244, 250, 0.9)"), 0.5);
  }
  ctx.restore();

  /* 尾根の外の影（山の北の雪原に、山の形をうすく落とす。奥の雪原と山の白が溶けない） */
  if (ridge.length > 1) stroke(ctx, ridge.map(([x, y]) => [x, y - 4] as XY), 6, "rgba(150, 162, 194, 0.35)");

  /* 裾の吹きだまり。ふちの上に並べて一直線を切る（青い影 → 白い盛り上がり） */
  for (let x = x0 + 18; x < x1 - 18; ) {
    const px = x + (rm() - 0.5) * 14;
    const rx = 12 + rm() * 34;
    const ry = rx * (0.26 + rm() * 0.1);
    const py = southAt(px) - 12 + rm() * 24;
    const skip = rm() < 0.25;
    x += 24 + rm() * 30;
    if (skip) continue;
    ctx.globalAlpha = 0.42;
    ellipse(ctx, px + 2, py + ry * 0.55, rx * 0.96, ry * 0.85, C.snowShadow);
    ctx.globalAlpha = 1;
    ellipse(ctx, px, py, rx, ry, "#f8fafd");
    ellipse(ctx, px - rx * 0.25, py - ry * 0.35, rx * 0.45, ry * 0.3, "#ffffff");
  }
}

/** 板の色（桟橋・遊歩道。1枚ずつゆらす） */
const PLANK = ["#c99a62", "#c09058", "#d0a46c", "#b88853", "#c7965c"];

/**
 * **桟橋**（第4周・デザインの高「端の丸い黄土色の棒に横線だけ。へらか定規に見える」）。
 * 板の先は四角、板は1枚ずつ色をゆらして間に濃い目地、両側に杭と縄の手すり、先に四角い足場、
 * 足場の前の面に板の厚みと水に立つ杭、水には真下の影（ぼかさない）。ポケ森の寄りの桟橋（杭と縁の厚み）が手本
 */
function paintPier(ctx: CanvasRenderingContext2D, from: XY, to: XY, w: number) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const tx = (to[0] - from[0]) / len;
  const ty = (to[1] - from[1]) / len;
  const nx = -ty;
  const ny = tx;
  const hw = w / 2;
  const at = (d: number, o: number): XY => [from[0] + tx * d + nx * o, from[1] + ty * d + ny * o];
  const quad = (d0: number, d1: number, o0: number, o1: number): XY[] => [at(d0, o0), at(d1, o0), at(d1, o1), at(d0, o1)];
  const pw = hw * 1.7;
  const p0 = len - 4;
  const p1 = len - 4 + w * 1.25;
  const deck = quad(0, len, -hw, hw);
  const plat = quad(p0, p1, -pw, pw);
  const rp = rng(5281);

  /* 水に落ちる影（真下へずらす。ぼかさない） */
  ctx.save();
  ctx.translate(6, 10);
  for (const q of [deck, plat]) {
    polyPath(ctx, q);
    ctx.fillStyle = "rgba(20, 62, 92, 0.24)";
    ctx.fill();
  }
  ctx.restore();
  /* 板の下の杭が水に立つ所（輪の波） */
  ctx.lineWidth = 1.2;
  for (let d = 30; d < p1; d += 20) {
    const o = d > p0 ? pw : hw;
    for (const s of [-1, 1]) {
      const [x, y] = at(d, s * (o + 2));
      if (outside(x, y, 8, 8)) continue;
      ctx.beginPath();
      ctx.ellipse(x, y + 7, 5, 1.8, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.stroke();
    }
  }
  /* 板の厚み（下の面）と、足場の前に立つ杭 */
  ctx.save();
  ctx.translate(0, 5);
  for (const q of [deck, plat]) {
    polyPath(ctx, q);
    ctx.fillStyle = "#6f5034";
    ctx.fill();
  }
  ctx.restore();
  for (const o of [-pw + 3, 0, pw - 3]) {
    const [x, y] = at(p1, o);
    if (outside(x, y, 10, 20)) continue;
    rrect(ctx, x - 3, y + 2, 6, 14, 1.5, "#5e4128");
    rrect(ctx, x - 3, y + 2, 2, 14, 1, "#7d5a38");
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.stroke();
  }
  /* 板。目地の色を下に塗り、1枚ずつ色をゆらして置く。釘の点を両端に */
  for (const q of [deck, plat]) {
    polyPath(ctx, q);
    ctx.fillStyle = "#8a6a45";
    ctx.fill();
  }
  const plank = (q: XY[], tone: string, cx: number, cy: number) => {
    if (outside(cx, cy, pw + 4, pw + 4)) return;
    polyPath(ctx, q);
    ctx.fillStyle = tone;
    ctx.fill();
  };
  for (let d = 0; d < len - 4; d += 8.2) {
    const tone = PLANK[Math.floor(rp() * PLANK.length)];
    const [cx, cy] = at(d + 3.5, 0);
    plank(quad(d, Math.min(len - 4, d + 7), -hw + 1, hw - 1), tone, cx, cy);
    for (const s of [-1, 1]) {
      const [x, y] = at(d + 3.5, s * (hw - 4));
      if (!outside(x, y, 2, 2)) ellipse(ctx, x, y, 0.9, 0.7, "#6e5133");
    }
  }
  /* 足場の板は向きを変える（桟橋の板と直角） */
  for (let o = -pw + 1; o < pw - 1; o += 8.2) {
    const tone = PLANK[Math.floor(rp() * PLANK.length)];
    const [cx, cy] = at((p0 + p1) / 2, o + 3.5);
    plank(quad(p0 + 1, p1 - 1, o, Math.min(pw - 1, o + 7)), tone, cx, cy);
  }
  /* 縁の板（両側の濃い線） */
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#7a5a38";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    const a = at(0, s * (hw - 0.5));
    const b = at(p0, s * (hw - 0.5));
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  polyPath(ctx, plat);
  ctx.stroke();
  ctx.restore();
  /* 手すりの杭と縄。桟橋の両側に約 20 単位おき、足場の四隅にも */
  const posts: XY[][] = [[], []];
  [-1, 1].forEach((s, k) => {
    for (let d = 10; d < p0; d += 20) posts[k].push(at(d, s * (hw - 2)));
    posts[k].push(at(p0 + 2, s * (pw - 2)), at(p1 - 2, s * (pw - 2)));
  });
  const postTop = ([x, y]: XY): XY => [x, y - 9];
  ctx.lineCap = "round";
  for (const side of posts) {
    for (let i = 0; i < side.length - 1; i++) {
      const a = postTop(side[i]);
      const b = postTop(side[i + 1]);
      if (outside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) / 2 + 6, Math.abs(a[1] - b[1]) / 2 + 6)) continue;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2 + 4;
      for (const [lw, col] of [
        [2.2, "#7d6440"],
        [1.2, "#dcc89c"],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(mx, my, b[0], b[1]);
        ctx.lineWidth = lw;
        ctx.strokeStyle = col;
        ctx.stroke();
      }
    }
    for (const [x, y] of side) {
      if (outside(x, y, 6, 12)) continue;
      ctx.globalAlpha = 0.35;
      ellipse(ctx, x + 1.5, y + 1.5, 3.2, 1.4, "#3d2c1c");
      ctx.globalAlpha = 1;
      rrect(ctx, x - 2.2, y - 9, 4.4, 10, 1.2, "#7a5534");
      rrect(ctx, x - 2.2, y - 9, 1.6, 10, 0.8, "#9a7046");
      ellipse(ctx, x, y - 9, 2.3, 1.1, "#b8895a");
    }
  }
}

/**
 * **遊歩道（板張り）**（第4周・デザインの高「縁が 5〜10px ぼけた茶色のにじみ。汚れの帯」）。
 * ぼかさない。縁は板の切り口と濃い線、影は真下に 3〜4 単位、板は1枚ずつ色をゆらして目地を見せる。両端は四角に切る
 */
function paintBoardwalk(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number, seed: number) {
  const rb = rng(seed);
  const hw = w / 2;
  const L = offsetLine(pts, -hw);
  const R = offsetLine(pts, hw);
  const band: XY[] = [...L, ...[...R].reverse()];
  ctx.save();
  ctx.translate(0, 4);
  polyPath(ctx, band);
  ctx.fillStyle = "rgba(70, 82, 116, 0.28)";
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(0, 2.4);
  polyPath(ctx, band);
  ctx.fillStyle = "#6f5034";
  ctx.fill();
  ctx.restore();
  polyPath(ctx, band);
  ctx.fillStyle = "#8a6a45";
  ctx.fill();
  ctx.save();
  polyPath(ctx, band);
  ctx.clip();
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const at = (d: number, o: number): XY => [ax + tx * d - ty * o, ay + ty * d + tx * o];
    for (let d = -4; d < len + 4; d += 8.2) {
      const tone = PLANK[Math.floor(rb() * PLANK.length)];
      const lift = rb();
      const [cx, cy] = at(d + 3.5, 0);
      if (outside(cx, cy, hw + 6, hw + 6)) continue;
      polyPath(ctx, [at(d, -hw - 2), at(d + 7, -hw - 2), at(d + 7, hw + 2), at(d, hw + 2)]);
      ctx.fillStyle = tone;
      ctx.fill();
      /* 板の上の縁を少し明るく（光は上から） */
      ctx.globalAlpha = 0.18 + lift * 0.14;
      polyPath(ctx, [at(d, -hw - 2), at(d + 1.4, -hw - 2), at(d + 1.4, hw + 2), at(d, hw + 2)]);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  /* 縁の板（濃い線）と、縁に沿った杭の頭 */
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = "#6f5034";
  for (const side of [L, R]) {
    ctx.beginPath();
    side.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
  for (const side of [L, R]) {
    for (let i = 0; i < side.length - 1; i++) {
      const [ax, ay] = side[i];
      const [bx, by] = side[i + 1];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      for (let d = 20; d < len - 10; d += 56) {
        const x = ax + ((bx - ax) * d) / len;
        const y = ay + ((by - ay) * d) / len;
        if (outside(x, y, 4, 4)) continue;
        rrect(ctx, x - 2.4, y - 2.4, 4.8, 4.8, 1, "#5e4128");
        rrect(ctx, x - 2.4, y - 2.4, 4.8, 1.6, 0.8, "#8f6a43");
      }
    }
  }
}

/** 冷たい花崗岩の目地（かまどの広場・橋のたもと・路地。`GRANITE.cool` と同じ） */
const GREY_JOINT = GRANITE.cool.joint;

/**
 * 灰の広場の敷石（第4周・デザインの高「同じ大きさの灰色の四角の碁盤。浴室のタイル」）。
 * 列ごとに高さを少し変え、石の幅を4種から選んで並べる（目地は自然にずれる）。石は角石の描き手（`stone`）
 */
function setts(ctx: CanvasRenderingContext2D, r: () => number, cx: number, cy: number, rx: number, ry: number) {
  const gap = 1.6;
  const widths = [STONE.min, 11.5, 12.5, STONE.max];
  let y = cy - ry;
  while (y < cy + ry) {
    const bh = 8 + Math.floor(r() * 3) * 0.8;
    let x = cx - rx - r() * 12;
    while (x < cx + rx) {
      const sw = widths[Math.floor(r() * widths.length)];
      stone(ctx, r, x + sw / 2, y + bh / 2, sw, bh, 0, GRANITE.cool);
      x += sw + gap;
    }
    y += bh + gap;
  }
}

/** 道の石と同じ大きさ・同じ間で、向きをそろえずに敷く（道が交わる小さな面） */
function settField(ctx: CanvasRenderingContext2D, r: () => number, cx: number, cy: number, rx: number, ry: number) {
  for (let y = cy - ry, row = 0; y < cy + ry + 6; y += 11.4, row++) {
    for (let x = cx - rx + (row % 2 ? 6.5 : 0); x < cx + rx + 6; x += 13) {
      const sw = STONE.min + r() * 1.2;
      const sh = [8.4, 9.8][r() < 0.5 ? 0 : 1];
      stone(ctx, r, x, y, sw, sh, (r() - 0.5) * 0.06, GRANITE.cool);
    }
  }
}

/**
 * かまどの広場のまん中の円の模様（石を輪に敷く。町の広場の黄色い輪と同じ作り）。外の輪は濃い石で縁取り、
 * 中ほどに暖かい花崗岩の輪を1本入れて、町の広場と同じ島の作りに見せる
 */
function medallion(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, squash: number) {
  if (outside(cx, cy, R + 8, (R + 8) * squash)) return;
  ellipse(ctx, cx, cy, R + 5, (R + 5) * squash, GREY_JOINT);
  const rings: [number, string, string][] = [];
  for (let rr = R, k = 0; rr > 9; rr -= 10.5, k++) {
    rings.push(k === 0 ? [rr, "#b9b1a2", "#b2aa9b"] : k === 2 ? [rr, "#cdbc9e", "#c3b090"] : k % 2 ? [rr, "#ddd7cc", "#d4cdc0"] : [rr, "#cfc8bb", "#c7c0b2"]);
  }
  rings.forEach(([rr, a, b], ri) => {
    const count = Math.max(6, Math.round((Math.PI * 2 * rr) / 10.5));
    const sw = (Math.PI * 2 * rr) / count - 1.6;
    for (let k = 0; k < count; k++) {
      const t = ((k + (ri % 2 ? 0.5 : 0)) / count) * Math.PI * 2;
      const px = cx + Math.cos(t) * rr;
      const py = cy + Math.sin(t) * rr * squash;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, squash + (1 - squash) * Math.abs(Math.sin(t)) * 0.4);
      ctx.rotate(t + Math.PI / 2);
      ctx.fillStyle = k % 2 ? a : b;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -4.2, sw, 8.4, 2);
      ctx.fill();
      ctx.restore();
    }
  });
  ellipse(ctx, cx, cy, 9, 9 * squash, "#d8d1c4");
  ellipse(ctx, cx - 2, cy - 1.5, 4, 4 * squash, "#ebe7df");
}

/**
 * 路地の石畳。冷たい花崗岩の角石を、道を横切る列に半分ずつずらして敷く（旧市街の路地の並べ方）。
 * 広場の敷石（`setts`）と同じ色・同じ大きさで、道から広場へ柄が続く（第4周・デザインの高）。端は `caps`（`fanPath` と同じ）
 */
function settPath(ctx: CanvasRenderingContext2D, r: () => number, pts: readonly XY[], w: number, caps: readonly [boolean, boolean]) {
  jointBand(ctx, pts, w - 4, GREY_JOINT, caps);
  const R = w / 2 - 4;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const ang = Math.atan2(ny, nx);
    const lo = i > 0 || caps[0];
    const hi = i < pts.length - 2 || caps[1];
    const keep = segmentKeep(len, R, lo, hi);
    for (let d = lo ? -10.6 * Math.ceil(R / 10.6) : 5, row = 0; d < (hi ? len + R : len); d += 10.6, row++) {
      const shift = row % 2 ? 6.2 : 0;
      for (let o = -w / 2 + 6 + shift; o < w / 2 - 4; o += 12.4) {
        const sw = STONE.min + r() * 1.6;
        const sh = 8.2 + r() * 1.2;
        const x = ax + ((bx - ax) * d) / len + nx * o + (r() - 0.5) * 0.8;
        const y = ay + ((by - ay) * d) / len + ny * o + (r() - 0.5) * 0.8;
        if (!keep(x, y, d, o)) continue;
        stone(ctx, r, x, y, sw, sh, ang + (r() - 0.5) * 0.05, GRANITE.cool);
      }
    }
  }
}

/**
 * **雪の野の手前**（第4周・デザインの高「建物の無い所が白一色で広い」。冬の地面は手本の画面の水準に合わせる）。
 * 風の筋（小さな起伏）・小さな雪だまり・雪から出た小石と草の先・人と鳥の足あとの列を、種つき乱数で散らす。
 * 道・広場・川・山はこのあとに塗るので、上に乗ったぶんは消える
 */
function snowFloor(ctx: CanvasRenderingContext2D, geo: Geo, W: number, H: number) {
  const rs = rng(6113);
  const pick = () => [140 + rs() * (W - 280), 120 + rs() * (H - 240)] as const;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.lineCap = "round";
  /* 風の筋（白い山と青いくぼみを1組にした短い弧） */
  for (let i = 0; i < 1100; i++) {
    const [x, y] = pick();
    const l = 6 + rs() * 12;
    const bow = 1 + rs() * 2;
    if (outside(x, y, l + 2, 5)) continue;
    ctx.beginPath();
    ctx.moveTo(x - l, y + 1.2);
    ctx.quadraticCurveTo(x, y + 1.2 - bow, x + l, y + 1.7);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(176, 190, 218, 0.34)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - l * 0.8, y);
    ctx.quadraticCurveTo(x, y - bow, x + l * 0.8, y + 0.5);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.stroke();
  }
  /* 小さな雪だまり（青い影の上に白い盛り上がりと光） */
  for (let i = 0; i < 700; i++) {
    const [x, y] = pick();
    const rx = 3 + rs() * 6;
    const ry = rx * (0.42 + rs() * 0.12);
    ctx.globalAlpha = 0.5;
    ellipse(ctx, x + 0.8, y + ry * 0.6, rx, ry * 0.8, C.snowShadow);
    ctx.globalAlpha = 1;
    ellipse(ctx, x, y, rx, ry, "#ffffff");
    ellipse(ctx, x - rx * 0.3, y - ry * 0.35, rx * 0.35, ry * 0.3, "#fdfeff");
  }
  /* 雪から出た小石（下半分を雪に埋めて、上に光の点） */
  for (let i = 0; i < 520; i++) {
    const [x, y] = pick();
    const rx = 1.4 + rs() * 2;
    const tone = ["#8f8a84", "#a39a8c", "#7d7a80", "#9b9384"][Math.floor(rs() * 4)];
    if (geo.inBank(x, y)) continue;
    ellipse(ctx, x, y, rx, rx * 0.7, tone);
    ellipse(ctx, x - rx * 0.3, y - rx * 0.3, rx * 0.35, rx * 0.22, "rgba(255, 255, 255, 0.7)");
    ellipse(ctx, x, y + rx * 0.55, rx * 1.25, rx * 0.4, "#f8fafd");
  }
  /* 雪から出た草の先 */
  for (let i = 0; i < 420; i++) {
    const [x, y] = pick();
    tuft(ctx, rs, x, y);
  }
  /* 足あとの列（人は左右交互・鳥は小さな三つ指） */
  for (let i = 0; i < 46; i++) {
    let [x, y] = pick();
    let a = rs() * Math.PI * 2;
    const bird = rs() < 0.35;
    const steps = 12 + Math.floor(rs() * 18);
    const step = bird ? 5 : 9;
    for (let k = 0; k < steps; k++) {
      a += (rs() - 0.5) * 0.5;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step * 0.7;
      const side = k % 2 ? 2.6 : -2.6;
      const px = x - Math.sin(a) * side;
      const py = y + Math.cos(a) * side * 0.7;
      if (outside(px, py, 4, 4) || geo.inBank(px, py)) continue;
      if (bird) {
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = "rgba(150, 160, 186, 0.6)";
        for (const t of [-0.6, 0, 0.6]) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a + t) * 2.4, py + Math.sin(a + t) * 1.8);
          ctx.stroke();
        }
      } else {
        ctx.globalAlpha = 0.42;
        ellipse(ctx, px, py, 2.1, 1.3, C.snowPath.rut);
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();
}

/* ================================================================ 街並みの地面（VU-50・VU-51） */

/**
 * 街並みの地面の色。車道は冷たい灰のアスファルト、歩道は明るい敷石、縁石は白い花崗岩、旧市街の路地は大きさの
 * そろわない丸い石、階段は段板と影、公園は砂利。冬の明るい絵に合わせて実物より少し明るく、彩度は低く保つ
 */
/** 街並みの面（`paintTown` が塗る種類） */
const TOWN_SURFACE: ReadonlySet<string> = new Set(["asphalt", "sidewalk", "cobble-rough", "steps", "gravel"]);

const TOWN_C = {
  asphalt: "#646870",
  asphaltWear: "#71757c",
  mark: "#ecebe4",
  walk: "#d3cec4",
  walkJoint: "#bdb7ac",
  /** 敷石の石ごとの明るさのゆらぎ（明るい石・暗い石） */
  walkLight: "#dcd8cf",
  walkDark: "#cac5ba",
  walkRim: "#a49e93",
  curb: "#eeebe4",
  curbUnder: "#8b877f",
  step: "#cdc6b8",
  stepEdge: "#f1ede5",
  stepShadow: "#8a8276",
  gravel: "#dcd2c0",
  gravelDots: ["#bfb39e", "#ece5d7", "#a99c86", "#cfc3ad"],
} as const;

type TownLane = { pts: readonly XY[]; w: number; surface?: string };

/** 折れ線を、間 step ごとの点（位置・向き・法線）に刻む */
function* along(pts: readonly XY[], step: number): Generator<{ x: number; y: number; dx: number; dy: number }> {
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    const dx = (bx - ax) / len;
    const dy = (by - ay) / len;
    for (let t = carry; t < len; t += step) yield { x: ax + dx * t, y: ay + dy * t, dx, dy };
    carry = (step - ((len - carry) % step)) % step;
  }
}

/** 2つの線分の交わり（無ければ null） */
function crossAt(a: XY, b: XY, c: XY, d: XY): XY | null {
  const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
  return t >= -0.02 && t <= 1.02 && u >= -0.02 && u <= 1.02 ? [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])] : null;
}

/** 2本の道の端どうしが付いた所か（曲がり角の続き。交わりではないので横断歩道を描かない） */
function jointed(p: { pts: readonly XY[] }, q: { pts: readonly XY[] }, c: XY): boolean {
  const atEnd = (r: readonly XY[]) => [r[0], r[r.length - 1]].some(([x, y]) => Math.hypot(x - c[0], y - c[1]) < 8);
  return atEnd(p.pts) && atEnd(q.pts);
}

/** 横断歩道（交わりから外へ d の所に、車道の幅いっぱいの白い縞） */
function zebra(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, road: number) {
  const nx = -dy;
  const ny = dx;
  ctx.fillStyle = TOWN_C.mark;
  for (let k = -road / 2 + 8; k <= road / 2 - 8; k += 15) {
    ctx.beginPath();
    const cx = x + nx * k;
    const cy = y + ny * k;
    const hl = 14;
    const hw = 4;
    ctx.moveTo(cx - dx * hl - nx * hw, cy - dy * hl - ny * hw);
    ctx.lineTo(cx + dx * hl - nx * hw, cy + dy * hl - ny * hw);
    ctx.lineTo(cx + dx * hl + nx * hw, cy + dy * hl + ny * hw);
    ctx.lineTo(cx - dx * hl + nx * hw, cy - dy * hl + ny * hw);
    ctx.closePath();
    ctx.fill();
  }
}

/** 旧市街の角石の列の間（単位）と、列のうねり（高さと波の長さ） */
const SETT = { row: 10.4, gap: 1.2, min: 10.5, max: 17, wave: 2.6, len: 34 } as const;

/**
 * 旧市街の石畳（路地・市場の通り・中庭）。**石の目は島の座標に固定した1枚の柄**で、道と広場のどこを切っても同じ石が続く
 * （歩道の `slabs` と同じ考え）。前は道と広場ごとに平らな丸い石を並べていて、つなぎ目で石が途中で切れ、重なる所は二重に
 * なった。広場の角石と並べると別の島の地面に見えた（レビュー 2026-12-22）。石は広場と同じ `stone`（影・面取り・つや・残り雪）で、
 * 長さをそろえず、列をゆるくうねらせる（長く踏まれた旧市街の道）。乱数は石ごとの種で、見えている範囲に左右されない
 */
function oldSetts(ctx: CanvasRenderingContext2D, all: Box, within: (x: number, y: number) => boolean, g: Granite) {
  const b = CLIP ?? all;
  const r0 = Math.floor((b.y - 12) / SETT.row);
  const r1 = Math.ceil((b.y + b.h + 12) / SETT.row);
  for (let row = r0; row <= r1; row++) {
    const rr = rng(77003 + row * 911);
    let x = -rr() * SETT.max;
    for (let k = 0; x < b.x + b.w + SETT.max; k++) {
      const w = SETT.min + rr() * (SETT.max - SETT.min);
      const cx = x + w / 2;
      x += w;
      if (cx < b.x - SETT.max) continue;
      const cy = (row + 0.5) * SETT.row + SETT.wave * Math.sin(cx / SETT.len) + SETT.wave * 0.7 * Math.sin(cx / 91 + 1.3);
      if (!within(cx, cy)) continue;
      const ang = Math.atan((SETT.wave / SETT.len) * Math.cos(cx / SETT.len));
      const rs = rng(Math.imul(row + 7, 73856093) ^ Math.imul(k + 3, 19349663));
      stone(ctx, rs, cx, cy, w - SETT.gap, SETT.row - SETT.gap, ang, g);
    }
  }
}

/** `stroke` が塗る曲線（中点を通る2次曲線）を、細かい折れ線にする。石の柄・階段の目・破線を、塗った帯の曲がりに沿わせる */
function curve(pts: readonly XY[]): XY[] {
  const out: XY[] = [[pts[0][0], pts[0][1]]];
  let [px, py] = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const [cx, cy] = pts[i];
    const mx = (cx + pts[i + 1][0]) / 2;
    const my = (cy + pts[i + 1][1]) / 2;
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      out.push([u * u * px + 2 * u * t * cx + t * t * mx, u * u * py + 2 * u * t * cy + t * t * my]);
    }
    px = mx;
    py = my;
  }
  const last = pts[pts.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

/** 折れ線の両端を、外へ d だけ伸ばす（丸い端の中まで石を敷くため） */
function stretch(pts: readonly XY[], d: number): XY[] {
  const out = pts.map(([x, y]): XY => [x, y]);
  const push = (i: number, k: number) => {
    const l = Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]) || 1;
    out[i] = [pts[i][0] + ((pts[i][0] - pts[k][0]) / l) * d, pts[i][1] + ((pts[i][1] - pts[k][1]) / l) * d];
  };
  if (pts.length < 2) return out;
  push(0, 1);
  push(pts.length - 1, pts.length - 2);
  return out;
}

/** 点と線分の距離 */
function segDist(x: number, y: number, [ax, ay]: XY, [bx, by]: XY) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** 道の曲線の上で、その点にいちばん近い所と向き */
function onCurve(pts: readonly XY[], x: number, y: number) {
  const c = curve(pts);
  let best = { x, y, dx: 1, dy: 0 };
  let d0 = Infinity;
  for (let i = 1; i < c.length; i++) {
    const [ax, ay] = c[i - 1];
    const dx = c[i][0] - ax;
    const dy = c[i][1] - ay;
    const l2 = dx * dx + dy * dy;
    if (!l2) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    const d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d >= d0) continue;
    d0 = d;
    const l = Math.sqrt(l2);
    best = { x: ax + t * dx, y: ay + t * dy, dx: dx / l, dy: dy / l };
  }
  return best;
}

/** 端を丸めない帯（`stroke` は丸い端で塗る） */
function flat(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number, color: string) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = w;
  ctx.lineCap = "butt";
  ctx.strokeStyle = color;
  ctx.stroke();
}

/**
 * 歩道の敷石の目（1枚 26×18 単位。段ごとに半分ずらす）。島の座標から決めるので、どの板・どの道から塗っても同じ所に
 * 同じ石が来る（重ねて塗っても濃くならない）
 */
function slabs(ctx: CanvasRenderingContext2D, box: Box) {
  const W = 26;
  const H = 18;
  const b = CLIP;
  const x0 = Math.max(box.x, b ? b.x - W : -Infinity);
  const y0 = Math.max(box.y, b ? b.y - H : -Infinity);
  const x1 = Math.min(box.x + box.w, b ? b.x + b.w + W : Infinity);
  const y1 = Math.min(box.y + box.h, b ? b.y + b.h + H : Infinity);
  for (let j = Math.floor(y0 / H); j * H < y1; j++) {
    const off = j & 1 ? W / 2 : 0;
    for (let i = Math.floor((x0 - off) / W); i * W + off < x1; i++) {
      const g = grain(i, j, 3);
      ctx.fillStyle = g < 0.2 ? TOWN_C.walkLight : g > 0.84 ? TOWN_C.walkDark : TOWN_C.walk;
      ctx.fillRect(i * W + off, j * H, W, H);
      ctx.fillStyle = TOWN_C.walkJoint;
      ctx.fillRect(i * W + off, j * H, W, 1.1);
      ctx.fillRect(i * W + off, j * H, 1.1, H);
    }
  }
}

/**
 * 砂利の粒。丸い小石を寝かせて散らし、8つに1つは大きめで、下に影・上に照りを持つ（四角い点を等しく散らすと、近景で画面の
 * ざらつきに見えた。飲食店街の店の前がこの道になった。VU-103）
 */
function gravelDots(ctx: CanvasRenderingContext2D, r: () => number, inside: (x: number, y: number) => boolean, box: Box, n: number) {
  for (let i = 0; i < n; i++) {
    const x = box.x + r() * box.w;
    const y = box.y + r() * box.h;
    if (!inside(x, y)) continue;
    const big = i % 8 === 0;
    const w = big ? 2.2 + r() * 1.3 : 0.7 + r() * 0.8;
    const h = w * (0.6 + r() * 0.2);
    const c = TOWN_C.gravelDots[i % TOWN_C.gravelDots.length];
    if (big) {
      ellipse(ctx, x + 0.3, y + h * 0.45, w, h, "rgba(120, 100, 74, 0.28)");
      ellipse(ctx, x, y, w, h, i % 16 ? "#cdc1ab" : "#e6decd");
      ellipse(ctx, x - w * 0.25, y - h * 0.3, w * 0.5, h * 0.4, "rgba(255, 255, 255, 0.45)");
    } else ellipse(ctx, x, y, w, h, c);
  }
}

/** 角の丸い四角の道（塗る前に呼ぶ） */
function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  const r = Math.min(rad, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * 植え込みの帯（低い生け垣。上に雪、手前の面に濃い影で厚みを見せる）。`pts` は帯の中心の折れ線
 */
function hedge(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number) {
  stroke(ctx, pts.map(([x, y]) => [x + 1, y + 5] as XY), w + 2, "rgba(40, 52, 70, 0.28)");
  stroke(ctx, pts, w, "#3d6a4e");
  stroke(ctx, pts.map(([x, y]) => [x, y + w * 0.22] as XY), w * 0.5, "#2f5640");
  stroke(ctx, pts.map(([x, y]) => [x, y - w * 0.22] as XY), w * 0.55, "#f6f8fc");
}

/** 戸口の段とマットのまん中の x（絵の扉の前＝立つ所の x。前の島の家は扉がまん中） */
export const doorMatX = (def: Pick<Geo["def"], "townRules">, h: { x: number; stand: XY }): number => (def.townRules ? h.stand[0] : h.x);

/** 駐車場の枠1つの幅と奥行き（単位）。止まっているワゴン（横から見た絵。`art.ts` の `parked-van-*`）が1台入る */
const STALL_W = 124;
const STALL_D = 50;
/** 駐車場に止まっているワゴンの絵（3色。屋根に雪） */
const VANS = ["parked-van-a", "parked-van-b", "parked-van-c"];
/**
 * 駐車場の枠（`paintLots` の白い線と、`lotProps` の止まっている車が同じ決まりで引く）
 * @param q 区画の矩形（`lotRect`）
 * @return 枠の左の x と奥の y
 */
export function lotStalls(q: { x0: number; y0: number; x1: number; y1: number }): { x: number; y: number }[] {
  const k = Math.max(1, Math.floor((q.x1 - q.x0 - 40) / STALL_W));
  const sx = q.x0 + (q.x1 - q.x0 - k * STALL_W) / 2;
  const rows = q.y1 - q.y0 > 150 ? [q.y0 + 10, q.y1 - 14 - STALL_D] : [q.y0 + 10];
  return rows.flatMap((y) => Array.from({ length: k }, (_, i) => ({ x: sx + i * STALL_W, y })));
}

/**
 * 予定地の足元の空き区画の形（`paintLots` と、島の定義の飾り `v4/island4.ts` の `lotDecor` が同じ決まりで引く）。
 * 新市街の予定地を x の順に並べ、偶数番目が小さな公園・奇数番目が駐車場。旧市街は中庭の菜園。町の外は null
 * @param def 島の定義
 * @return 予定地の id → 形
 */
export function lotKinds(def: Pick<Geo["def"], "paths" | "plotSites">): Map<string, "park" | "parking" | "garden"> {
  const zoneOf = (street: string | undefined) => def.paths.find((p) => p.id === street)?.zone ?? null;
  const out = new Map<string, "park" | "parking" | "garden">();
  const fresh = def.plotSites.filter((p) => zoneOf(p.street) === "new").sort((a, b) => a.x - b.x || a.y - b.y);
  fresh.forEach((p, i) => out.set(p.id, i % 2 === 0 ? "park" : "parking"));
  for (const p of def.plotSites) if (zoneOf(p.street) === "old") out.set(p.id, "garden");
  return out;
}

/**
 * 空き区画の矩形（予定地の足元の奥のふちから、通りの歩道の手前まで）。`lotKinds` と同じく、島の定義の飾りも引く
 * @param site 予定地
 * @param streetEdge 通りの北のふちの y（無ければ戸口の 30 手前）
 * @return 矩形
 */
export function lotRect(site: { x: number; y: number; w: number; d: number }, streetEdge: number | null): { x0: number; y0: number; x1: number; y1: number } {
  const edge = streetEdge ?? site.y + 30;
  return { x0: site.x - site.w / 2 + 6, x1: site.x + site.w / 2 - 6, y0: site.y - site.d - 4, y1: Math.max(site.y + 8, Math.min(site.y + 34, edge - 8)) };
}

/**
 * 空き区画の木・ベンチ・街灯（`paintLots` の地面の上に立つ絵）。島の定義の飾りには入れない: 予定地の足元に立つので、
 * 名所が置かれたら描き手が消す（`scene.ts` の `lotDecor`）。飾りの決まり（足元が建物・予定地の足元に乗らない。
 * `tools/sprites/gamedef.mjs`）は、残り続ける飾りのためのもの。当たりは `lotBlocks`（名所が置かれたら外す）
 * @param def 島の定義（道と名所の予定地）
 * @return 予定地ごとの絵と足元
 */
export function lotProps(def: Pick<Geo["def"], "paths" | "plotSites">): { site: string; art: string; x: number; y: number; flip: boolean }[] {
  const out: { site: string; art: string; x: number; y: number; flip: boolean }[] = [];
  const kinds = lotKinds(def);
  for (const site of def.plotSites) {
    const kind = kinds.get(site.id);
    if (!kind) continue;
    const st = def.paths.find((p) => p.id === site.street);
    const edge = st && st.pts.length ? Math.min(...st.pts.map((q) => q[1])) - st.w / 2 : null;
    const { x0, y0, x1, y1 } = lotRect(site, edge);
    const at = (art: string, x: number, y: number, flip = false) => out.push({ site: site.id, art, x, y, flip });
    const cx = (x0 + x1) / 2;
    if (kind === "park") {
      const cy = y0 + (y1 - y0) * 0.46;
      at("tree-fir-snow", x0 + 30, y0 + 34);
      at("tree-berry-snow", x1 - 30, y0 + 36, true);
      at("tree-berry-snow", x0 + 34, y1 - 14);
      at("tree-fir-snow", x1 - 32, y1 - 12, true);
      at("bench-snow", cx - 78, cy + 12);
      at("bench-snow", cx + 78, cy + 12, true);
      at("lamp-gas-snow", cx + 22, y1 - 6);
    } else if (kind === "parking") {
      at("lamp-gas-snow", x0 + 10, y1 - 6);
      at("lamp-gas-snow", x1 - 10, y1 - 6);
      /* 止まっている車。枠を1つおきに空け、色を順に替える */
      lotStalls({ x0, y0, x1, y1 }).forEach((s, i) => {
        if (i % 2 === 0) at(VANS[(i / 2) % VANS.length], s.x + STALL_W / 2, s.y + STALL_D - 6, (i / 2) % 2 === 1);
      });
    } else {
      at("tree-berry-snow", x0 + 22, y0 + 26);
    }
  }
  return out;
}

/** 空き区画の立ち物の、足元の当たりの半径（単位）。車は横に長いので、当たりは `lotBlocks` が3つの円に分ける */
const LOT_R: Readonly<Record<string, number>> = { "bench-snow": 16, "lamp-gas-snow": 8, "tree-berry-snow": 14 };
/**
 * **空き区画の、通れない所**（木・ベンチ・街灯・止まっている車・植え込み・花壇・菜園の畝）。前は空き区画の物に当たりが無く、
 * 畝と植え込みの上を歩けた（第3周）。名所が置かれたら描き手が外す（`scene.ts` の `lotObs`。飾りを消すのと同じ所）
 * @param def 島の定義（道と名所の予定地）
 * @return 予定地ごとの円
 */
export function lotBlocks(def: Pick<Geo["def"], "paths" | "plotSites">): { site: string; x: number; y: number; r: number }[] {
  const out: { site: string; x: number; y: number; r: number }[] = [];
  const kinds = lotKinds(def);
  for (const o of lotProps(def)) {
    if (VANS.includes(o.art)) for (const dx of [-36, 0, 36]) out.push({ site: o.site, x: o.x + dx, y: o.y - 10, r: 18 });
    else out.push({ site: o.site, x: o.x, y: o.y, r: LOT_R[o.art] ?? 18 });
  }
  for (const site of def.plotSites) {
    const kind = kinds.get(site.id);
    if (!kind || kind === "parking") continue;
    const st = def.paths.find((p) => p.id === site.street);
    const edge = st && st.pts.length ? Math.min(...st.pts.map((q) => q[1])) - st.w / 2 : null;
    const { x0, y0, x1, y1 } = lotRect(site, edge);
    /** 帯（幅 `2r`）を、すき間の無い円の並びにする */
    const band = (ax: number, ay: number, bx: number, by: number, r: number) => {
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * 2) / (r * 1.7)));
      for (let i = 0; i <= n; i++) out.push({ site: site.id, x: ax + ((bx - ax) * i) / n, y: ay + ((by - ay) * i) / n, r });
    };
    if (kind === "garden") {
      for (const b of lotBeds({ x0, y0, x1, y1 })) band(b.x + b.h / 2, b.y + b.h / 2, b.x + b.w - b.h / 2, b.y + b.h / 2, b.h / 2);
    } else {
      const cy = y0 + (y1 - y0) * 0.46;
      const fr = Math.min(58, (y1 - y0) * 0.32) * 0.45;
      band((x0 + x1) / 2 - fr * 0.4, cy, (x0 + x1) / 2 + fr * 0.4, cy, fr * 0.7);
      band(x0 + 14, y0 + 12, x1 - 14, y0 + 12, 9);
      band(x0 + 12, y0 + 18, x0 + 12, y1 - 18, 9);
      band(x1 - 12, y0 + 18, x1 - 12, y1 - 18, 9);
    }
  }
  return out;
}

/** 中庭の菜園の畝の矩形（`paintLots` の土と、`lotBlocks` の当たりが同じ決まりで引く） */
function lotBeds(q: { x0: number; y0: number; x1: number; y1: number }): { x: number; y: number; w: number; h: number }[] {
  const h = q.y1 - q.y0;
  const n = Math.max(1, Math.min(3, Math.floor((h - 24) / 30)));
  const w = Math.min(q.x1 - q.x0 - 40, 260);
  return Array.from({ length: n }, (_, i) => ({ x: (q.x0 + q.x1) / 2 - w / 2, y: q.y0 + 16 + i * ((h - 34) / n), w, h: Math.min(20, (h - 34) / n - 6) }));
}

/**
 * **街の中の空き区画**（VU-54「町の中の空きは、家・中庭・広場で埋める」）。名所の予定地は、置かれるまで何も描かない
 * （`scene.ts` の `bare`）ので、地面が雪の白い四角のまま残った（まとめ役の所見 2026-12-16）。予定地の足元から通りの手前までを、
 * 地区に合う地面で塗る（`lotKinds`）。地面なので、名所が置かれても建っても、その絵の下に隠れる。木・ベンチ・街灯は島の定義の
 * 飾り（`lot:<予定地>` の区。描き手が、予定地が置かれたら消す）
 * - 新市街の小さな公園: 雪の芝・奥と両脇の植え込み・通りから入る砂利の小道と丸い広場・まん中の花壇
 * - 新市街の駐車場: 縁石・アスファルト・白い区画線・止まった車・隅に寄せた雪
 * - 旧市街の中庭の菜園: 低い石の縁・雪をかぶった畝（木の枠と芽）
 * 町の外（丘の原・川・城の丘）の予定地は塗らない（雪の原のまま）
 */
function paintLots(ctx: CanvasRenderingContext2D, def: Geo["def"]) {
  const kinds = lotKinds(def);
  for (const site of def.plotSites) {
    const kind = kinds.get(site.id);
    if (!kind) continue;
    const street = def.paths.find((p) => p.id === site.street)!;
    const edge = street.pts.length ? Math.min(...street.pts.map((q) => q[1])) - street.w / 2 : null;
    const { x0, y0, x1, y1 } = lotRect(site, edge);
    const box = { x: x0 - 10, y: y0 - 10, w: x1 - x0 + 20, h: y1 - y0 + 24 };
    if (!hits(box)) continue;
    /* 乱数は区画ごとの種（近景の板ごとに描いても、同じ区画は同じ絵） */
    const r = rng(9071 + Math.round(site.x) * 7 + Math.round(site.y));
    const w = x1 - x0;
    const h = y1 - y0;
    const cx = (x0 + x1) / 2;
    if (kind === "garden") {
      /* 中庭の菜園: 低い石の縁（手前に厚み）と、雪をかぶった畝を横に並べる */
      roundRectPath(ctx, x0 + 2, y0 + 6, w - 4, h - 4, 12);
      ctx.fillStyle = "rgba(120, 134, 170, 0.25)";
      ctx.fill();
      roundRectPath(ctx, x0, y0, w, h - 4, 12);
      ctx.fillStyle = "#d9cfbd";
      ctx.fill();
      roundRectPath(ctx, x0 + 5, y0 + 5, w - 10, h - 16, 9);
      ctx.fillStyle = "#f3f5fa";
      ctx.fill();
      for (const { y: by, w: bw, h: bh } of lotBeds({ x0, y0, x1, y1 })) {
        roundRectPath(ctx, cx - bw / 2, by, bw, bh, 5);
        ctx.fillStyle = "#bb9b7a";
        ctx.fill();
        /*
         * 枠の中は土。雪は枠の奥の縁にだけ残し、冬の菜っ葉（キャベツ・ケール）が並んで見えるように。
         * 土は雪の白と並ぶので、黒い土（#5e4331）では引きの画で濃い縞に見えた（2026-12-16 受入）。湿った明るい土にする
         */
        roundRectPath(ctx, cx - bw / 2 + 3, by + 2, bw - 6, bh - 5, 4);
        ctx.fillStyle = "#93765e";
        ctx.fill();
        roundRectPath(ctx, cx - bw / 2 + 2, by - 1, bw - 4, 6, 3);
        ctx.fillStyle = "#fbfcff";
        ctx.fill();
        for (let x = cx - bw / 2 + 12; x < cx + bw / 2 - 8; x += 15 + r() * 5) {
          const kale = r() < 0.35;
          const y = by + bh * 0.5;
          ellipse(ctx, x, y + 1, 6, 4.2, kale ? "#3f6b48" : "#4f8f4e");
          ellipse(ctx, x - 1, y - 0.5, 3.8, 2.6, kale ? "#6f5a8e" : "#8cc47a");
          ellipse(ctx, x + 1.5, y - 2.2, 1.8, 1, "#ffffff");
        }
      }
      continue;
    }
    if (kind === "parking") {
      roundRectPath(ctx, x0, y0, w, h, 10);
      ctx.fillStyle = TOWN_C.curb;
      ctx.fill();
      roundRectPath(ctx, x0 + 5, y0 + 5, w - 10, h - 10, 8);
      ctx.fillStyle = TOWN_C.asphalt;
      ctx.fill();
      /* 枠の線（奥と両わき。車は描き手が絵で立てる。`lotProps`。前は上から見た平らな図形の車を地面に塗っていて、車に見えなかった） */
      ctx.strokeStyle = TOWN_C.mark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of lotStalls({ x0, y0, x1, y1 })) {
        ctx.moveTo(s.x, s.y + STALL_D);
        ctx.lineTo(s.x, s.y);
        ctx.lineTo(s.x + STALL_W, s.y);
        ctx.lineTo(s.x + STALL_W, s.y + STALL_D);
      }
      ctx.stroke();
      /* 隅に寄せた雪の山 */
      for (const [ex, ey] of [[x0 + 14, y1 - 12], [x1 - 14, y0 + 14]] as XY[]) {
        ellipse(ctx, ex + 2, ey + 3, 20, 9, C.snowShadow);
        ellipse(ctx, ex, ey, 19, 9, "#fbfcff");
      }
      continue;
    }
    /* 小さな公園 */
    roundRectPath(ctx, x0, y0, w, h, 16);
    ctx.fillStyle = TOWN_C.curb;
    ctx.fill();
    roundRectPath(ctx, x0 + 4, y0 + 4, w - 8, h - 8, 13);
    const lawn = ctx.createLinearGradient(0, y0, 0, y1);
    lawn.addColorStop(0, "#e8eef7");
    lawn.addColorStop(1, "#f6f8fc");
    ctx.fillStyle = lawn;
    ctx.fill();
    /* 芝の上の吹きだまりの影（雪の起伏） */
    for (let i = 0; i < 5; i++) ellipse(ctx, x0 + 30 + r() * (w - 60), y0 + 24 + r() * (h - 48), 26 + r() * 20, 7 + r() * 4, "rgba(176, 190, 220, 0.22)");
    /* 通り（手前）から入る小道と、まん中の丸い広場（砂利） */
    const cy = y0 + h * 0.46;
    const pr = Math.min(58, h * 0.32);
    stroke(ctx, [[cx, y1 + 2], [cx, cy]], 26, TOWN_C.curbUnder);
    stroke(ctx, [[cx, y1 + 2], [cx, cy]], 22, TOWN_C.gravel);
    ellipse(ctx, cx, cy, pr + 3, pr * 0.62 + 3, TOWN_C.curbUnder);
    ellipse(ctx, cx, cy, pr, pr * 0.62, TOWN_C.gravel);
    gravelDots(ctx, r, (px, py) => ((px - cx) / pr) ** 2 + ((py - cy) / (pr * 0.62)) ** 2 <= 1 || (Math.abs(px - cx) < 11 && py > cy), { x: cx - pr, y: cy - pr, w: pr * 2, h: y1 - cy + pr }, Math.round((pr * pr * 2) / 40));
    /* まん中の丸い花壇（植え込みの輪・雪・赤い実と黄色い花） */
    const fr = pr * 0.45;
    ellipse(ctx, cx + 1, cy + 4, fr + 5, fr * 0.6 + 4, "rgba(40, 52, 70, 0.22)");
    ellipse(ctx, cx, cy, fr + 4, fr * 0.6 + 3, "#2f5640");
    ellipse(ctx, cx, cy - 2, fr, fr * 0.6, "#f6f8fc");
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ellipse(ctx, cx + Math.cos(a) * fr * 0.62, cy - 2 + Math.sin(a) * fr * 0.36, 3.2, 2.6, i % 3 ? "#c8343c" : "#e8b23a");
    }
    /* 奥と両脇の植え込み（通りの側は開ける） */
    hedge(ctx, [[x0 + 14, y0 + 12], [x1 - 14, y0 + 12]], 14);
    hedge(ctx, [[x0 + 12, y0 + 18], [x0 + 12, y1 - 18]], 12);
    hedge(ctx, [[x1 - 12, y0 + 18], [x1 - 12, y1 - 18]], 12);
  }
}

/** 石垣の石の色（石灰岩と砂岩。冬の明るい絵に合わせて少し明るく） */
const WALL_STONE = ["#d6cbb6", "#cbbfa8", "#ded5c2", "#c2b59d", "#d1c5ae"];

/**
 * **旧市街の段の石垣**（VU-48「斜面を段々に上がる家並み」・VU-50「斜面と城壁の名残・階段」）。旧市街の等高線の路地
 * （東西に長い `lane`）の南のふち（段の下り）に、正面が見える石垣を積む。路地はそれぞれ1つの段の上で、下の段の家並みの
 * 屋根越しに石垣が見え、石段（`steps`。あとで塗る）が石垣を切って上り下りする。全景で旧市街が平らな板の並びに見えた
 * （まとめ役の所見 2026-12-16）のを、段々の丘に見せる。石は路地ごとの種で、範囲の外でも同じ数だけ引く
 */
function terraceWalls(ctx: CanvasRenderingContext2D, def: Geo["def"]) {
  const H = 30;
  for (const p of def.paths) {
    if (p.zone !== "old" || p.grade !== "lane" || p.surface !== "cobble-rough") continue;
    const xs = p.pts.map((q) => q[0]);
    if (Math.max(...xs) - Math.min(...xs) < 800) continue;
    const r = rng(9400 + Math.round(p.pts[0][0] + p.pts[0][1]));
    const top = offsetLine(p.pts, p.w / 2 + 2);
    /* 石の並び（3段。段ごとに幅をゆらし、目地をずらす） */
    const stones: { x: number; y: number; w: number; row: number; c: string }[] = [];
    for (let row = 0; row < 3; row++) {
      let x = top[0][0] - (row % 2) * 9;
      while (x < top[top.length - 1][0]) {
        const w = 14 + r() * 16;
        stones.push({ x, y: 0, w, row, c: WALL_STONE[Math.floor(r() * WALL_STONE.length)] });
        x += w + 1.5;
      }
    }
    const box = lineBox(top, H + 24);
    if (!hits(box)) continue;
    const yAt = (x: number) => {
      for (let i = 1; i < top.length; i++) if (x <= top[i][0]) return top[i - 1][1] + ((top[i][1] - top[i - 1][1]) * (x - top[i - 1][0])) / (top[i][0] - top[i - 1][0] || 1);
      return top[top.length - 1][1];
    };
    const face: XY[] = [...top, ...top.slice().reverse().map(([x, y]) => [x, y + H] as XY)];
    /* 石垣の下に落ちる影（下の段の地面に、青みの帯をぼかして） */
    soft(ctx, 6, { x: box.x, y: box.y + H, w: box.w, h: 40 }, (c) => stroke(c, top.map(([x, y]) => [x, y + H + 8] as XY), 18, "rgba(120, 134, 170, 0.38)"));
    polyPath(ctx, face);
    ctx.fillStyle = "#9d927f";
    ctx.fill();
    ctx.save();
    polyPath(ctx, face);
    ctx.clip();
    const rowH = (H - 4) / 3;
    for (const st of stones) {
      if (st.x + st.w < box.x || st.x > box.x + box.w) continue;
      const y = yAt(st.x + st.w / 2) + 4 + st.row * rowH;
      roundRectPath(ctx, st.x, y + 0.6, st.w, rowH - 1.4, 3);
      ctx.fillStyle = st.c;
      ctx.fill();
      /* 石の上の光と下の影 */
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(st.x + 2, y + 1.2, st.w - 4, 1.6);
      ctx.fillStyle = "rgba(70, 60, 48, 0.2)";
      ctx.fillRect(st.x + 2, y + rowH - 3, st.w - 4, 1.4);
    }
    /* 下へいくほど暗く（段の高さ） */
    const sh = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    sh.addColorStop(0, "rgba(60, 54, 70, 0)");
    sh.addColorStop(1, "rgba(60, 54, 70, 0.22)");
    ctx.fillStyle = sh;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.restore();
    /* 笠石と、その上の雪 */
    stroke(ctx, top.map(([x, y]) => [x, y + 3] as XY), 6, "#e3dccd");
    stroke(ctx, top.map(([x, y]) => [x, y + 1] as XY), 5, "#f8fafd");
  }
}

/**
 * **街並みの地面**（Ver.4 の島。VU-50・VU-51）。画像でなく型で塗る。
 * - 車道（`asphalt`）: 両側に歩道の帯（道の幅の 16%）と白い縁石、まん中に破線、アスファルト同士が交わる所の
 *   すべての腕に横断歩道
 * - 歩道（`sidewalk`）: 敷石の目地の格子。面（広場・車寄せ）も同じ
 * - 不ぞろいの石畳（`cobble-rough`）: 旧市街の路地と市場の通り。長さのそろわない角石を、島の座標の1枚の柄で
 * - 階段（`steps`）: 段板の明るい縁と影を 12 ごとに
 * - 公園の砂利（`gravel`）: 砂色の下地に粒
 */
function paintTown(ctx: CanvasRenderingContext2D, def: Geo["def"]) {
  const paths: TownLane[] = def.paths;
  const town = TOWN_SURFACE;
  if (!paths.some((p) => town.has(p.surface ?? "")) && !def.areas.some((a) => town.has(a.surface ?? ""))) return;
  const asph = paths.filter((p) => p.surface === "asphalt");
  const walkW = (p: TownLane) => Math.round(p.w * 0.16);
  const visible = (p: TownLane) => hits(lineBox(p.pts, p.w / 2 + 10));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* 空き区画（名所の予定地の足元。置かれるまで白い四角に見えないように） */
  paintLots(ctx, def);
  /* 旧市街の段の石垣（路地の南のふち。石段はあとで塗って石垣を切る） */
  terraceWalls(ctx, def);
  /*
   * 石を敷いた面は、**種類ごとに「外まわりの縁 → 面 → 石の柄」の順で、道と広場をまとめて塗る**（レビュー 2026-12-22）。
   * 前は道と広場を1つずつ縁ごと塗っていたので、広場に道が入る所・歩道が広場を通る所で、縁の線と目地の柄が
   * 途中でまっすぐ切れていた。まとめて塗れば、縁は外まわりにだけ残り、柄は道から広場へ続く
   */
  const areasOf = (sf: string) => def.areas.filter((a) => a.surface === sf && hits(ebox(a.x, a.y, a.rx + 8, a.ry + 8)));
  const pathsOf = (sf: string) => paths.filter((p) => p.surface === sf && visible(p));
  const vis = asph.filter(visible);
  /** 縁の幅（面の外へ出る分） */
  const RIM = 3.5;
  const union = (c: CanvasRenderingContext2D, ps: readonly TownLane[], as: readonly { x: number; y: number; rx: number; ry: number }[], pad: number, color: string) => {
    for (const p of ps) stroke(c, p.pts, p.w + pad * 2, color);
    for (const a of as) ellipse(c, a.x, a.y, a.rx + pad, a.ry + pad, color);
  };
  /* 砂利（公園と小道） */
  {
    const ps = pathsOf("gravel");
    const as = areasOf("gravel");
    union(ctx, ps, as, RIM, TOWN_C.curbUnder);
    union(ctx, ps, as, 0, TOWN_C.gravel);
    for (const p of ps) {
      const b = lineBox(p.pts, p.w / 2);
      gravelDots(ctx, rng(9100 + Math.round(b.x)), () => true, b, Math.round((b.w * b.h) / 60));
    }
    for (const a of as) {
      const b = ebox(a.x, a.y, a.rx, a.ry);
      gravelDots(ctx, rng(9300 + Math.round(a.x)), (x, y) => ((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 <= 1, b, Math.round((b.w * b.h) / 50));
    }
  }
  /* 階段の道。路地と小さな広場より先に塗る（石段は路地と路地のあいだに在り、路地は踊り場として石畳が続く。
     前は石段が路地の上をまたぎ、丸い端が路地の向こうへ出ていた） */
  for (const p of pathsOf("steps")) {
    flat(ctx, p.pts, p.w + 10, TOWN_C.stepShadow);
    flat(ctx, p.pts, p.w, TOWN_C.step);
    ctx.lineCap = "butt";
    for (const q of along(curve(p.pts), 12)) {
      for (const [off, col, lw] of [[0, TOWN_C.stepEdge, 2.4], [3, TOWN_C.stepShadow, 2]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        const x = q.x + q.dx * off;
        const y = q.y + q.dy * off;
        ctx.moveTo(x + q.dy * (p.w / 2 - 2), y - q.dx * (p.w / 2 - 2));
        ctx.lineTo(x - q.dy * (p.w / 2 - 2), y + q.dx * (p.w / 2 - 2));
        ctx.stroke();
      }
    }
    ctx.lineCap = "round";
  }
  /* 旧市街の石畳（路地と小さな広場） */
  {
    const ps = pathsOf("cobble-rough");
    const as = areasOf("cobble-rough");
    if (ps.length + as.length) {
      union(ctx, ps, as, RIM, TOWN_C.curbUnder);
      layer(ctx, { x: 0, y: 0, w: def.world.w, h: def.world.h }, (c) => {
        c.lineCap = "round";
        c.lineJoin = "round";
        const g = GRANITE.old;
        union(c, ps, as, 0, g.joint);
        c.globalCompositeOperation = "source-atop";
        const lines = ps.map((p) => ({ pts: curve(p.pts), r: p.w / 2 + 8 }));
        const within = (x: number, y: number) =>
          as.some((q) => ((x - q.x) / (q.rx + 8)) ** 2 + ((y - q.y) / (q.ry + 8)) ** 2 <= 1) || lines.some((l) => l.pts.slice(1).some((e, i) => segDist(x, y, l.pts[i], e) <= l.r));
        oldSetts(c, { x: 0, y: 0, w: def.world.w, h: def.world.h }, within, g);
      });
    }
  }
  /*
   * 歩道の敷石（歩道の道・広場・大通りの両わきの帯）。敷石の目は島の座標にそろえた1枚の柄なので、
   * どの向きの道と広場が重なっても目がずれない。石ごとに明るさを少しゆらす
   */
  {
    const ps = [...pathsOf("sidewalk"), ...vis];
    const as = areasOf("sidewalk");
    if (ps.length + as.length) {
      union(ctx, ps, as, RIM - 0.5, TOWN_C.walkRim);
      layer(ctx, { x: 0, y: 0, w: def.world.w, h: def.world.h }, (c) => {
        c.lineCap = "round";
        c.lineJoin = "round";
        union(c, ps, as, 0, TOWN_C.walk);
        c.globalCompositeOperation = "source-atop";
        for (const p of ps) slabs(c, lineBox(p.pts, p.w / 2));
        for (const a of as) slabs(c, ebox(a.x, a.y, a.rx, a.ry));
      });
    }
  }
  /*
   * 広場の扇の石畳（暖かい花崗岩）。広場と南の口を1つの形にして、扇の柄を広場のまん中にそろえて端から端まで続ける。
   * 縁は外まわりの縁石だけ。広場に入る歩道はこの下にもぐる。ツリーのまわりに石の輪の模様
   */
  {
    /* 目地は大通りの石畳より明るく（広い面では暗い網に見える） */
    const warm: Granite = { ...GRANITE.warm, joint: "#978b7a" };
    const ps = pathsOf("cobble-ochre");
    const as = areasOf("cobble-ochre");
    if (ps.length + as.length) {
      const all = def.areas.filter((a) => a.surface === "cobble-ochre");
      const lanes = paths.filter((p) => p.surface === "cobble-ochre");
      const shape = (c: CanvasRenderingContext2D, pad: number, color: string) => {
        for (const p of ps) flat(c, p.pts, p.w + pad * 2, color);
        for (const a of as) ellipse(c, a.x, a.y, a.rx + pad, a.ry + pad, color);
      };
      shape(ctx, 7, warm.curbUnder);
      shape(ctx, 5.5, warm.curb);
      const bs = [...all.map((a) => ebox(a.x, a.y, a.rx, a.ry)), ...lanes.map((p) => lineBox(p.pts, p.w / 2))];
      const x0 = Math.min(...bs.map((b) => b.x));
      const x1 = Math.max(...bs.map((b) => b.x + b.w));
      const y0 = Math.min(...bs.map((b) => b.y));
      const y1 = Math.max(...bs.map((b) => b.y + b.h));
      const cx = all[0]?.x ?? (x0 + x1) / 2;
      const F = 56;
      /* 柄のまん中は広場に置くので、列は遠い側のはしまで足りる数にする（西の飲食店の通りまで石が届くように） */
      const n = Math.ceil(Math.max(cx - x0, x1 - cx) / F) * 2 + 2;
      const within = (x: number, y: number) =>
        all.some((a) => ((x - a.x) / (a.rx + 8)) ** 2 + ((y - a.y) / (a.ry + 8)) ** 2 <= 1) ||
        lanes.some((p) => p.pts.slice(1).some((b, i) => segDist(x, y, p.pts[i], b) <= p.w / 2 + 8));
      layer(ctx, { x: 0, y: 0, w: def.world.w, h: def.world.h }, (c) => {
        shape(c, 0, warm.joint);
        c.globalCompositeOperation = "source-atop";
        fanRows(c, rng(9500), { u0: y0, u1: y1 }, { v0: -F * (n / 2), F, n }, { tx: 0, ty: 1, nx: 1, ny: 0, ox: cx, oy: 0 }, within, warm);
        const cp = def.centerpiece;
        if (cp) for (const k of [1, 0.62]) {
          c.beginPath();
          c.ellipse(cp.x, cp.y + 8, 90 * k, 90 * k * 0.56, 0, 0, Math.PI * 2);
          c.lineWidth = 5;
          c.strokeStyle = warm.curb;
          c.stroke();
        }
      });
    }
  }
  /* 車道: 縁石 → アスファルト（交わりで混ざるよう、層ごとに全部の道を塗る） */
  for (const p of vis) stroke(ctx, p.pts, p.w - walkW(p) * 2 + 6, TOWN_C.curb);
  for (const p of vis) stroke(ctx, p.pts, p.w - walkW(p) * 2 + 2, TOWN_C.curbUnder);
  for (const p of vis) stroke(ctx, p.pts, p.w - walkW(p) * 2, TOWN_C.asphalt);
  ctx.globalAlpha = 0.35;
  for (const p of vis) stroke(ctx, p.pts, (p.w - walkW(p) * 2) * 0.42, TOWN_C.asphaltWear);
  ctx.globalAlpha = 1;
  /* まん中の破線。交わりと横断歩道の手前・道の端で止める（前は横断歩道の縞の上を線が通っていた） */
  for (const p of vis) {
    const cuts: XY[] = [];
    let reach = 0;
    for (const q of asph) {
      if (p === q) continue;
      for (let i = 1; i < p.pts.length; i++) {
        for (let j = 1; j < q.pts.length; j++) {
          const c = crossAt(p.pts[i - 1], p.pts[i], q.pts[j - 1], q.pts[j]);
          if (!c || jointed(p, q, c)) continue;
          cuts.push(c);
          reach = Math.max(reach, q.w / 2 + 6 + 14 + 16);
        }
      }
    }
    const ends = [p.pts[0], p.pts[p.pts.length - 1]];
    ctx.strokeStyle = TOWN_C.mark;
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (const q of along(curve(p.pts), 44)) {
      if (cuts.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < reach + 12) || ends.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < 40)) continue;
      ctx.beginPath();
      ctx.moveTo(q.x - q.dx * 12, q.y - q.dy * 12);
      ctx.lineTo(q.x + q.dx * 12, q.y + q.dy * 12);
      ctx.stroke();
    }
  }
  /* 交わり: 交わる道の車道を塗り直して破線を消し、すべての腕に横断歩道 */
  for (const p of asph) {
    for (const q of asph) {
      if (p === q) continue;
      for (let i = 1; i < p.pts.length; i++) {
        for (let j = 1; j < q.pts.length; j++) {
          const c = crossAt(p.pts[i - 1], p.pts[i], q.pts[j - 1], q.pts[j]);
          if (!c || jointed(p, q, c) || !hits(ebox(c[0], c[1], p.w, p.w))) continue;
          const [ax, ay] = p.pts[i - 1];
          const [bx, by] = p.pts[i];
          const len = Math.hypot(bx - ax, by - ay) || 1;
          const dx = (bx - ax) / len;
          const dy = (by - ay) / len;
          const road = p.w - walkW(p) * 2;
          /* 交点は折れ線どうしで出すので、曲がる道では車道のまん中から少しずれる。円は擦れた帯が消えるだけの大きさにし（車道の幅
             いっぱいだと縁石と歩道にはみ出した）、横断歩道は曲線の上に載せ直す（縞が1本、歩道に乗り上げていた） */
          const rub = (q.w / 2 - walkW(q)) * 0.72;
          ellipse(ctx, c[0], c[1], rub, rub, TOWN_C.asphalt);
          const out = q.w / 2 + 6;
          for (const sgn of [-1, 1]) {
            const x = c[0] + dx * out * sgn;
            const y = c[1] + dy * out * sgn;
            const t = ((x - ax) * dx + (y - ay) * dy) / len;
            const firstOrLast = (i === 1 && sgn < 0) || (i === p.pts.length - 1 && sgn > 0);
            if (firstOrLast && (t < 0 || t > 1)) continue;
            const on = onCurve(p.pts, x, y);
            zebra(ctx, on.x, on.y, on.dx, on.dy, road);
          }
        }
      }
    }
  }
  ctx.restore();
}
