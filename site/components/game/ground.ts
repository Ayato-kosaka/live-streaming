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

/** 1ワールド単位あたりの画素。地面は細かい絵を持たないので、1 で足りる */
export const GROUND_RES = 1;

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
  tuftGreen: "#8fb872",
  tuftStraw: "#cbbf8c",
  shadow: "rgba(74, 85, 120, 0.32)",
  bank: "#e6ecf4",
  water: "#57b6ce",
  waterLight: "#7cccdd",
  waterDark: "#4fafc9",
  ice: "#eef7fb",
  yard: "#e4ded3",
  rim: "#bdb6aa",
  ochre: { edge: "#c99a3e", mid: "#e7be5c", stones: ["#edc76a", "#e2b550"], joint: "#b98b3c" },
  grey: { edge: "#a9a39a", mid: "#cfcac0", stones: ["#dad5cc", "#c4beb3"], joint: "#9e978c" },
  snowPath: { edge: "#d8cfc0", mid: "#e9e4da", rut: "#d3c9b8" },
  board: { edge: "#8a6a45", mid: "#c79a62", line: "#9c7448" },
  squareTop: "#ebc566",
  squareBottom: "#ddaf4c",
  lawn: "#eef2f8",
  /** 丘の岩（北の山は灰青の岩、城の丘は蜂蜜色の岩、東の丘は雪の原） */
  rock: { "rock-snow-ridge": "#a3abbd", "rock-knoll": "#d6b680", "snow-meadow-knoll": "#eef2f8" } as Record<string, string>,
  cliff: { "rock-snow-ridge": "#6f7893", "rock-knoll": "#9a7443", "snow-meadow-knoll": "#c9d3e6" } as Record<string, string>,
} as const;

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
  const n = 240;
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

/** 道の上に石を敷く（輪郭は引かず、明るさの差だけで石を見せる。ぼかしは掛けない——小さいので角は立たない） */
function cobbles(
  ctx: CanvasRenderingContext2D,
  r: () => number,
  pts: readonly XY[],
  w: number,
  stones: readonly string[],
  joint: string,
) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let d = 0; d < len; d += 11) {
      const row = Math.round(d / 11) % 2 ? 5.5 : 0;
      for (let o = -w / 2 + 7 + row; o < w / 2 - 6; o += 12) {
        const x = ax + ((bx - ax) * d) / len + nx * o + (r() - 0.5) * 2;
        const y = ay + ((by - ay) * d) / len + ny * o + (r() - 0.5) * 2;
        ctx.globalAlpha = 0.72 + r() * 0.25;
        ellipse(ctx, x, y + 1.2, 5.4, 3.6, joint);
        ellipse(ctx, x, y, 4.6, 3, stones[r() < 0.5 ? 0 : 1]);
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** 楕円の中に石を散らす（広場・中庭） */
function ellipseCobbles(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number, rx: number, ry: number, n: number, stones: readonly string[], joint: string) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const px = x + Math.cos(a) * rx * d;
    const py = y + Math.sin(a) * ry * d;
    ctx.globalAlpha = 0.35 + r() * 0.3;
    ellipse(ctx, px, py + 1.2, 5.6, 3.6, joint);
    ellipse(ctx, px, py, 4.8, 3, stones[r() < 0.5 ? 0 : 1]);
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
  RES = region?.res ?? GROUND_RES;
  CLIP = region ? { x: region.x, y: region.y, w: region.w, h: region.h } : null;
  try {
    return paintAll(geo, region);
  } finally {
    RES = GROUND_RES;
    CLIP = null;
  }
}

function paintAll(geo: Geo, region?: GroundRegion): HTMLCanvasElement {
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
  ctx.fillStyle = C.sea;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  /* 浅瀬（浜のまわりの明るい帯）。ぼかして重ねる */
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
  ctx.save();
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 140; i++) {
    const a = r() * Math.PI * 2;
    const rr = geo.shoreRadius(a) + 20 + r() * 110;
    const x = SHORE.cx + Math.sin(a) * rr;
    const y = SHORE.cy - Math.cos(a) * rr * SHORE.squash;
    ellipse(ctx, x, y, 10 + r() * 14, 2 + r() * 2, "#ffffff");
  }
  ctx.restore();

  /* 浜（小石の混じった冬の浜） */
  shorePath(ctx, geo, 0);
  const sand = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sand.addColorStop(0, C.sandTop);
  sand.addColorStop(1, C.sandBottom);
  ctx.fillStyle = sand;
  ctx.fill();
  ctx.save();
  shorePath(ctx, geo, 0);
  ctx.clip();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 520; i++) {
    const a = r() * Math.PI * 2;
    const rr = geo.shoreRadius(a) - r() * SAND;
    ellipse(ctx, SHORE.cx + Math.sin(a) * rr, SHORE.cy - Math.cos(a) * rr * SHORE.squash, 1.6 + r() * 2.2, 1 + r() * 1.2, r() < 0.5 ? "#c9c2b4" : "#b7ae9e");
  }
  ctx.restore();

  /* 雪の野。上を少し明るく（`island-design.md` 2章「上からの光」） */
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
  ctx.save();
  shorePath(ctx, geo, SAND + 10);
  ctx.clip();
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
  /* 雪から出た草の小さな束 */
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 520; i++) {
    const x = 120 + r() * (WORLD.w - 240);
    const y = 100 + r() * (WORLD.h - 200);
    if (geo.inBank(x, y)) continue;
    ellipse(ctx, x, y, 2.5 + r() * 3, 1.2 + r() * 1.4, r() < 0.5 ? C.tuftGreen : C.tuftStraw);
  }
  /*
   * 雪の吹きだまり（近景の作り込み）。白い盛り上がりの下（南）に青い影を置いて、平らな雪の野に起伏を出す。
   * 道・広場はこのあとに塗るので、上に乗ったぶんは消える
   */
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
  ctx.restore();

  /* 丘。北西からの光で明るい面と影の面（青みの灰）に分け、崖（入れない丘）は南のふちを濃く、尾根と頂に雪 */
  for (const h of def.hills) {
    const box = lineBox(h.poly, 4);
    const base = C.rock[h.kind] ?? C.snowTop;
    const cliff = C.cliff[h.kind] ?? C.snowShadow;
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
        polyPath(c, h.poly);
        c.fillStyle = C.shadow;
        c.fill();
        c.restore();
      });
    }
    soft(ctx, 3, box, (c) => {
      polyPath(c, h.poly);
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
      polyPath(c, h.poly);
      c.clip();
      for (let i = 0; i < h.poly.length; i++) {
        const [ax, ay] = h.poly[i];
        const [bx, by] = h.poly[(i + 1) % h.poly.length];
        if (bx - ax > 0) stroke(c, [[ax, ay + 10], [bx, by + 10]], 26, "rgba(255, 255, 255, 0.9)");
      }
      c.restore();
    });
  }
  /*
   * 北の山の峰。尾根（北のふち）の頂ごとに、西の明るい面と東の影の面を三角に塗り分け、頂に雪の冠を置く。
   * 平らな灰色の板に見えないよう、峰の筋で「山」と読ませる（起伏の絵が届くまでの陰影。decisions 8章 4-2）
   */
  {
    const mountain = def.hills.find((h) => h.kind === "rock-snow-ridge");
    if (mountain) {
      const poly = mountain.poly;
      const n = poly.length;
      /* 縦の線 x で、多角形の南のふち（いちばん下の交わり）の y */
      const southAt = (x: number) => {
        let yb = -Infinity;
        for (let i = 0; i < n; i++) {
          const [ax, ay] = poly[i];
          const [bx, by] = poly[(i + 1) % n];
          if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
          yb = Math.max(yb, ay + ((by - ay) * (x - ax)) / (bx - ax));
        }
        return yb;
      };
      /* 頂の場所は定義に持たないので、尾根のいちばん高い所から 60 単位までの角を頂とする */
      const top = Math.min(...poly.map((p) => p[1]));
      const peaks = poly.filter(([, py]) => py < top + 60);
      const pbox = lineBox(poly, 4);
      soft(ctx, 2, pbox, (c) => {
        c.save();
        polyPath(c, poly);
        c.clip();
        for (const [x, y] of peaks) {
          const yb = southAt(x);
          if (!Number.isFinite(yb)) continue;
          const w = Math.max(60, (yb - y) * 0.75);
          /* 東の影の面 */
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + w, yb + 24);
          c.lineTo(x + 4, yb + 24);
          c.closePath();
          c.fillStyle = "rgba(74, 85, 120, 0.22)";
          c.fill();
          /* 西の明るい面 */
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - 4, yb + 24);
          c.lineTo(x - w * 0.8, yb + 24);
          c.closePath();
          c.fillStyle = "rgba(255, 255, 255, 0.18)";
          c.fill();
        }
        c.restore();
      });
      /* 雪の冠（ぎざぎざの縁。ぼかした丸だと霞んで見える） */
      soft(ctx, 1.5, pbox, (c) => {
        c.save();
        polyPath(c, poly);
        c.clip();
        for (const [x, y] of peaks) {
          c.beginPath();
          c.moveTo(x - 70, y + 18);
          c.lineTo(x, y - 4);
          c.lineTo(x + 70, y + 22);
          c.lineTo(x + 46, y + 44);
          c.lineTo(x + 26, y + 34);
          c.lineTo(x + 8, y + 62);
          c.lineTo(x - 12, y + 38);
          c.lineTo(x - 34, y + 50);
          c.lineTo(x - 50, y + 32);
          c.closePath();
          c.fillStyle = "rgba(255, 255, 255, 0.92)";
          c.fill();
        }
        c.restore();
      });
    }
  }
  /* 斜面の段（坂の向きに垂直な短い線を並べる） */
  ctx.save();
  for (const s of def.slopes) {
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
  ctx.restore();

  /* 川。雪の土手 → 水 → 氷のふち → まん中の明るい筋。河口は海へ広げる（浜で切らない） */
  if (geo.riverPath.length > 1) {
    const pts = geo.riverPath;
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const len = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
    const dir = { x: (last.x - prev.x) / len, y: (last.y - prev.y) / len };
    const mouth: RiverPt[] = [...pts, { x: last.x + dir.x * 140, y: last.y + dir.y * 140, w: last.w * 1.8 }];
    const bank = def.river?.bank ?? 18;
    const rb = lineBox(
      mouth.map((p) => [p.x, p.y] as XY),
      Math.max(...mouth.map((p) => p.w)) + bank,
    );
    ctx.save();
    shorePath(ctx, geo, -40);
    ctx.clip();
    soft(ctx, 4, rb, (c) => {
      bandPath(c, mouth, bank);
      c.fillStyle = C.bank;
      c.fill();
    });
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
    ctx.globalAlpha = 0.5;
    for (let i = 2; i < pts.length - 2; i += 3) {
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
    ctx.restore();

    /*
     * 寄っても川が平らな一色に見えないように（あやと 2026-12-09「寄った時のマップが雑すぎます」）。
     * 岸ぎわの深い色 → 流れに沿ったさざ波 → 岸に寄った薄氷のかけら → 光の粒。乱数は別の種で、1つにつき
     * 同じ数だけ引く（範囲の外で塗らないものも引く。板ごとに同じ川になり、前からの絵の乱数の順も変えない）
     */
    {
      const rw = rng(3907);
      ctx.save();
      shorePath(ctx, geo, -40);
      ctx.clip();
      bandPath(ctx, mouth, 0);
      ctx.clip();
      bandPath(ctx, mouth, 0);
      ctx.lineJoin = "round";
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(47, 138, 170, 0.22)";
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(38, 118, 152, 0.26)";
      ctx.stroke();
      ctx.lineCap = "round";
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i];
        const q = pts[i + 1];
        const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const tx = (q.x - p.x) / l;
        const ty = (q.y - p.y) / l;
        const n = Math.max(1, Math.round((l * (p.w + q.w)) / 2 / 260));
        for (let j = 0; j < n; j++) {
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
      ctx.restore();
    }

    /* 滝（崖の白い筋）と滝つぼ（地形の当たりと同じ横長の楕円） */
    const wf = def.river?.waterfall;
    if (wf) {
      const [tx, ty] = wf.top;
      const { x: px, y: py, r: pr } = wf.pool;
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
  ctx.save();
  shorePath(ctx, geo, SAND * 0.3);
  ctx.clip();
  /*
   * 道と石の広場の外の雪の縁（近景の作り込み）。道より先に塗るので、ほかの道が交わる所では道の面が上に乗り、
   * 雪の帯が道を横切らない
   */
  for (const p of def.paths) {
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
  for (const a of def.areas) {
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
   * 道と面は、下になる種類から塗る（雪 → 板 → 灰の石畳 → 黄土の煉瓦）。交わる所では上の道が下の道を切り、
   * 灰の石と半透明の灰の帯が黄色い煉瓦の上に散らない（第3周・デザインの高「道の交わりが汚れに見える」）
   */
  const paths = [...def.paths].sort((a, b) => surfaceRank(a.surface) - surfaceRank(b.surface));
  const areas = [...def.areas].sort((a, b) => surfaceRank(a.surface) - surfaceRank(b.surface));
  for (const p of paths) {
    const s = p.surface ?? (p.kind === "stone" ? "cobble-grey" : "packed-snow");
    const [edge, mid] =
      s === "cobble-ochre"
        ? [C.ochre.edge, C.ochre.mid]
        : s === "cobble-grey"
          ? [C.grey.edge, C.grey.mid]
          : s === "boardwalk"
            ? [C.board.edge, C.board.mid]
            : [C.snowPath.edge, C.snowPath.mid];
    const pb = lineBox(p.pts, p.w / 2 + 6);
    soft(ctx, 3, pb, (c) => stroke(c, p.pts, p.w + 8, edge));
    soft(ctx, 1.5, pb, (c) => stroke(c, p.pts, p.w, mid));
  }
  /* 石畳の石・雪の轍・板の目 */
  for (const p of paths) {
    if (p.surface === "cobble-ochre") cobbles(ctx, r, p.pts, p.w, C.ochre.stones, C.ochre.joint);
    else if (p.surface === "cobble-grey") cobbles(ctx, r, p.pts, p.w, C.grey.stones, C.grey.joint);
    else if (p.surface === "packed-snow") {
      /* 轍の溝2本（踏み固めた雪の道） */
      ctx.globalAlpha = 0.55;
      for (const k of [-0.22, 0.22]) {
        const off: XY[] = p.pts.map(([x, y], i) => {
          const a = p.pts[Math.max(0, i - 1)];
          const b = p.pts[Math.min(p.pts.length - 1, i + 1)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [x - ((b[1] - a[1]) / l) * p.w * k, y + ((b[0] - a[0]) / l) * p.w * k];
        });
        stroke(ctx, off, 3, C.snowPath.rut);
      }
      ctx.globalAlpha = 1;
    } else if (p.surface === "boardwalk") boards(ctx, p.pts, p.w);
  }
  /* 雪の道の踏み跡（近景の作り込み） */
  for (const p of def.paths) footprints(p.surface === "packed-snow" ? ctx : null, r2, p.pts, p.w);
  ctx.restore();

  /* 桟橋（冒険の入口の先。海の上の板の道）。影 → 板 */
  {
    const { from, to, w } = def.errand.pier;
    const pts: XY[] = [from, to];
    soft(ctx, 5, lineBox(pts, w), (c) => stroke(c, [[from[0] + 6, from[1] + 8], [to[0] + 6, to[1] + 8]], w + 6, "rgba(30, 70, 100, 0.3)"));
    stroke(ctx, pts, w, C.board.mid);
    boards(ctx, pts, w);
  }

  /* 面（広場・橋のたもと・劇場の庭・ハンの中庭・水辺の公園） */
  for (const a of areas) {
    const box = ebox(a.x, a.y, a.rx + 14, a.ry + 12);
    if (a.surface === "snow-lawn") {
      soft(ctx, 6, box, (c) => ellipse(c, a.x, a.y, a.rx + 6, a.ry + 4, C.lawn), 0.5);
      ctx.save();
      ctx.globalAlpha = 0.18;
      for (let i = 0; i < 24; i++) {
        const t = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 0.85;
        ellipse(ctx, a.x + Math.cos(t) * a.rx * d, a.y + Math.sin(t) * a.ry * d, 12 + r() * 18, 5 + r() * 6, C.grass);
      }
      ctx.restore();
      /* 雪から出た草の株（近景の作り込み） */
      for (let i = 0; i < Math.round((a.rx * a.ry) / 260); i++) {
        const t = r2() * Math.PI * 2;
        const d = Math.sqrt(r2()) * 0.95;
        tuft(ctx, r2, a.x + Math.cos(t) * a.rx * d, a.y + Math.sin(t) * a.ry * d);
      }
      continue;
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
    ellipseCobbles(ctx, r, a.x, a.y, a.rx - 8, a.ry - 6, Math.round((a.rx * a.ry) / 95), st.stones, st.joint);
    /*
     * 敷石（近景の作り込み）。黄土の広場はソフィアの黄色い煉瓦（横長の目地ずらし）、灰の面は四角い石。
     * 目地の色の上に、石ごとに色をゆらして置く。縁は縁石の輪と、外の雪の盛り上がり
     */
    paving(ctx, r2, a.x, a.y, a.rx - 2, a.ry - 2, ochre);
    soft(ctx, 9, box, (c) => {
      c.save();
      c.beginPath();
      c.ellipse(a.x, a.y, a.rx, a.ry, 0, 0, Math.PI * 2);
      c.clip();
      for (let i = 0; i < 14; i++) {
        const t = r2() * Math.PI * 2;
        const d = Math.sqrt(r2()) * 0.9;
        c.globalAlpha = 0.07 + r2() * 0.06;
        ellipse(c, a.x + Math.cos(t) * a.rx * d, a.y + Math.sin(t) * a.ry * d, 20 + r2() * 40, 8 + r2() * 16, r2() < 0.55 ? st.joint : "#ffffff");
      }
      c.restore();
    });
    if (ochre && def.centerpiece) {
      /* ツリーのまわりの人の集まる輪（半径 90）。石の輪を2重に敷いて、空けておく所と分かるように */
      const cp = def.centerpiece;
      ctx.save();
      ctx.globalAlpha = 0.55;
      for (const k of [1, 0.62]) {
        ctx.beginPath();
        ctx.ellipse(cp.x, cp.y + 8, 90 * k, 90 * k * 0.56, 0, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = C.ochre.joint;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /*
   * 縁石と、解けて濡れた縁（近景の作り込み）。別の層に描き、どの道のまん中（芯）にも掛かる所を消してから重ねる。
   * 道が交わる所・広場に道が入る所で、縁石が道を横切らない
   */
  layer(ctx, all, (c) => {
    for (const p of def.paths) {
      if (p.surface !== "cobble-ochre" && p.surface !== "cobble-grey") continue;
      if (CLIP && !hits(lineBox(p.pts, p.w))) continue;
      const ochre = p.surface === "cobble-ochre";
      for (const side of [-1, 1]) {
        c.globalAlpha = 0.2;
        stroke(c, offsetLine(p.pts, side * (p.w / 2 - 5)), 7, ochre ? C.ochre.joint : C.grey.joint);
        c.globalAlpha = 1;
        curb(c, offsetLine(p.pts, side * (p.w / 2 - 1)), ochre ? "#efe4c8" : "#e4e0d8", "#9a9284");
      }
    }
    for (const a of def.areas) {
      if (a.surface === "snow-lawn") continue;
      if (CLIP && !hits(ebox(a.x, a.y, a.rx + 8, a.ry + 8))) continue;
      const ochre = a.surface === "cobble-ochre";
      curbRing(c, a.x, a.y, a.rx, a.ry, ochre ? "#efe4c8" : "#e4e0d8", "#9a9284");
    }
    c.globalCompositeOperation = "destination-out";
    for (const p of def.paths) {
      if (p.surface === "boardwalk") continue;
      stroke(c, p.pts, Math.max(8, p.w - 18), "#000000");
    }
    c.globalCompositeOperation = "source-over";
  });

  /* 池（氷）と湯だまり */
  if (def.pond) {
    const p = def.pond;
    const box = ebox(p.x, p.y, p.rx + 10, p.ry + 8);
    soft(ctx, 3, box, (c) => ellipse(c, p.x, p.y, p.rx + 6, p.ry + 5, C.bank));
    soft(ctx, 1.5, box, (c) => {
      const g = c.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry);
      g.addColorStop(0, "#dff0f6");
      g.addColorStop(1, "#bfe0ec");
      ellipse(c, p.x, p.y, p.rx, p.ry, g);
      ellipse(c, p.x - p.rx * 0.25, p.y - p.ry * 0.25, p.rx * 0.45, p.ry * 0.25, "rgba(255, 255, 255, 0.6)");
    });
    /* スケートの跡 */
    ctx.save();
    ctx.globalAlpha = 0.4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x + (r() - 0.5) * p.rx * 0.6, p.y + (r() - 0.5) * p.ry * 0.5, p.rx * (0.3 + r() * 0.3), p.ry * (0.2 + r() * 0.3), 0, r() * 6, r() * 6 + 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
    ctx.restore();
  }
  if (def.hotSpring) {
    const s = def.hotSpring;
    const box = ebox(s.x, s.y, s.r + 14, s.r + 12);
    soft(ctx, 2, box, (c) => {
      ellipse(c, s.x, s.y, s.r + 9, s.r * 0.65 + 7, C.grey.edge);
      ellipse(c, s.x, s.y, s.r, s.r * 0.65, C.waterLight);
      ellipse(c, s.x - s.r * 0.2, s.y - 2, s.r * 0.5, s.r * 0.25, "rgba(255, 255, 255, 0.5)");
    });
  }

  /* かまど8口の台座（灰の石の輪）。絵にしないで、かまどの置き場（`stoveAt`）に塗る（目録 assets.md 表7） */
  for (const at of Object.values(geo.stoveAt)) {
    const box = ebox(at.x, at.y, 34, 20);
    soft(ctx, 1.5, box, (c) => {
      ellipse(c, at.x, at.y, 30, 17, C.grey.edge);
      ellipse(c, at.x, at.y - 1, 23, 12, C.grey.mid);
    });
  }

  /* 戸口の前の雪かきした地 */
  for (const y of def.yards) {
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
      const t = r2() * Math.PI * 2;
      tuft(ctx, r2, y.x + Math.cos(t) * (y.rx + 3), y.y + Math.sin(t) * (y.ry + 2));
    }
  }
  /* 戸口の段と足ふきマット、家の角の雪の吹きだまり（近景の作り込み）。家の足元の線（y）が戸口 */
  for (const h of [...Object.values(def.town), def.recipe, ...(def.wardrobe ? [def.wardrobe] : [])]) {
    if (!h) continue;
    const sw = Math.min(46, h.footprint.w * 0.34);
    const box = ebox(h.x, h.y + 8, h.footprint.w / 2 + 30, 26);
    if (outside(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2)) continue;
    {
      const c = ctx;
      c.globalAlpha = 0.35;
      rrect(c, h.x - sw / 2 + 1, h.y - 1 + 3, sw, 9, 3, "#6d6a78");
      c.globalAlpha = 1;
      rrect(c, h.x - sw / 2, h.y - 2, sw, 9, 3, "#d4cfc5");
      rrect(c, h.x - sw / 2 + 1.5, h.y - 2, sw - 3, 3.5, 2, "#ebe7df");
      rrect(c, h.x - 13, h.y + 9, 26, 9, 2.5, "#9c4a3a");
      rrect(c, h.x - 11, h.y + 10.6, 22, 5.8, 2, "#c4694f");
      c.globalAlpha = 0.6;
      for (const o of [-6, 0, 6]) rrect(c, h.x + o - 1, h.y + 10.6, 2, 5.8, 1, "#e8b58f");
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
  for (const b of geo.bridges) {
    if (!b.dayOne) continue;
    const [[ax, ay], [bx, by]] = b.ends;
    const cx = (ax + bx) / 2 + 6;
    const cy = (ay + by) / 2 + 10;
    const rx = Math.hypot(bx - ax, by - ay) / 2 + 6;
    const ry = b.artW / 2 + 4;
    soft(ctx, 6, ebox(cx, cy, rx, ry), (c) => ellipse(c, cx, cy, rx, ry, "rgba(40, 60, 90, 0.2)"));
  }

  return cv;
}

/** 板の目（道の向きに直角の線） */
/** 塗る順（小さいほど下）。黄土の煉瓦の広場と道がいちばん上 */
function surfaceRank(s: string | undefined): number {
  return s === "cobble-ochre" ? 4 : s === "cobble-grey" ? 3 : s === "boardwalk" ? 2 : s === "snow-lawn" ? 0 : 1;
}

function boards(ctx: CanvasRenderingContext2D, pts: readonly XY[], w: number) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) continue;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    for (let d = 4; d < len; d += 9) {
      const x = ax + ((bx - ax) * d) / len;
      const y = ay + ((by - ay) * d) / len;
      ctx.beginPath();
      ctx.moveTo(x - nx * (w / 2 - 3), y - ny * (w / 2 - 3));
      ctx.lineTo(x + nx * (w / 2 - 3), y + ny * (w / 2 - 3));
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = C.board.line;
      ctx.stroke();
    }
  }
  ctx.restore();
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

/**
 * 楕円の面に敷石を並べる。目地の色を下に塗り、石を1つずつ色をゆらして置く。
 * 黄土は横長の煉瓦を半分ずつずらし、灰は四角い石を少しずつずらす
 */
function paving(ctx: CanvasRenderingContext2D, r: () => number, cx: number, cy: number, rx: number, ry: number, ochre: boolean) {
  const [bw, bh] = ochre ? [13, 6.5] : [8.5, 7];
  const gap = ochre ? 1.3 : 1.5;
  const tones = ochre ? ["#efca6e", "#e6bc58", "#f3d47f", "#ddb04e", "#e9c262"] : ["#d8d3c9", "#cdc7bb", "#e0dcd4", "#c4beb2", "#d3cdc2"];
  const joint = ochre ? "#c79a45" : "#a59e92";
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = joint;
  ctx.fill();
  ctx.globalAlpha = 1;
  let row = 0;
  for (let y = cy - ry; y < cy + ry; y += bh + gap, row++) {
    const shift = ochre ? (row % 2 ? (bw + gap) / 2 : 0) : (r() - 0.5) * 3;
    for (let x = cx - rx - shift; x < cx + rx; x += bw + gap) {
      const t = tones[Math.floor(r() * tones.length)];
      const lift = r();
      if (outside(x + bw / 2, y + bh / 2, bw, bh)) continue;
      ctx.fillStyle = t;
      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 1.6);
      ctx.fill();
      /* 上の縁を明るく（光は上から） */
      ctx.globalAlpha = 0.25 + lift * 0.2;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 1, y + 0.6, bw - 2, 1.2);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** 雪から出た枯れ草の株（短い葉を3〜4本） */
function tuft(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number) {
  const n = 3 + Math.floor(r() * 2);
  const col = r() < 0.5 ? C.tuftGreen : C.tuftStraw;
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
