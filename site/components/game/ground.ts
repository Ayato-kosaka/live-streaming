/**
 * **遊ぶ島の地面を、1枚の絵に描く。** 海・砂浜・草・川・道・広場。
 *
 * 地面は動かないので、毎フレーム描かない。島に入ったときに1回だけ
 * Canvas に描いて、描き手（`scene.ts`）が板に切って貼る。
 *
 * 描きかたは `docs/island-design.md` 2章の5つ（輪郭線を引かない・明るい・
 * 急な変化を作らない）に合わせる。境目はどれもぼかして重ね、角を作らない。
 * 色は表紙の島の地面（`components/isle/IsleGround.tsx`）に寄せた。
 */

import type { Geo } from "./layout";

/** 1ワールド単位あたりの画素。地面は細かい絵を持たないので、1 で足りる */
export const GROUND_RES = 1;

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

function stroke(ctx: CanvasRenderingContext2D, pts: [number, number][], w: number, color: string) {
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

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

type Box = { x: number; y: number; w: number; h: number };
/** 楕円を囲む範囲 */
const ebox = (x: number, y: number, rx: number, ry: number): Box => ({ x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 });
/** 折れ線を囲む範囲（`stroke` の曲線は点の外へ出ない） */
function lineBox(pts: [number, number][], pad: number): Box {
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

/**
 * **ぼかした形は、その範囲だけの下書きに描いて、ぼかしを1回だけ掛けてから貼る。**
 *
 * `ctx.filter = "blur()"` のまま形を塗ると、ぼかしは1回ごとに**地面の絵ぜんぶ**（2400×2000）に掛かる。
 * 草のむら 220個を1つずつぼかしていたときは、GPU で描かない Chrome で島が動き出すまで 17秒かかった（実測）。
 * `box` の範囲だけの下書きに描けば、ぼかしは下書きの大きさぶんで済む。
 * `scale` < 1 は下書きを粗くする（大きくぼかす物だけ。ぼかしたあとなので粗さは見えない）
 */
function soft(ctx: CanvasRenderingContext2D, blur: number, box: Box, draw: (c: CanvasRenderingContext2D) => void, scale = 1) {
  const pad = Math.ceil(blur * 3);
  const x0 = Math.floor(box.x - pad);
  const y0 = Math.floor(box.y - pad);
  const k = scale * GROUND_RES;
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

/** 地面を1枚に描いて返す（大きさは `world` × `GROUND_RES`） */
export function paintGround(geo: Geo): HTMLCanvasElement {
  const { def, riverY } = geo;
  const WORLD = def.world;
  const SHORE = def.shore;
  const SAND = def.sand;
  const SQUARE = def.square;
  const MARKET_AT = def.market;
  const KITCHEN_AT = def.kitchen;
  const cv = document.createElement("canvas");
  cv.width = WORLD.w * GROUND_RES;
  cv.height = WORLD.h * GROUND_RES;
  const ctx = cv.getContext("2d")!;
  ctx.scale(GROUND_RES, GROUND_RES);
  const r = rng(1466);

  /* 海。沖ほど深く、浜に寄るほど明るい */
  const sea = ctx.createRadialGradient(SHORE.cx, SHORE.cy, 600, SHORE.cx, SHORE.cy, 1500);
  sea.addColorStop(0, "#6fd0dc");
  sea.addColorStop(0.55, "#4fbcd0");
  sea.addColorStop(1, "#3aa8c8");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  /* 浅瀬（砂浜のまわりの明るい帯）。ぼかして重ねる */
  const all: Box = { x: 0, y: 0, w: WORLD.w, h: WORLD.h };
  soft(
    ctx,
    18,
    all,
    (c) => {
      shorePath(c, geo, -46);
      c.fillStyle = "rgba(160, 232, 226, 0.75)";
      c.fill();
    },
    0.25,
  );

  /* 波のきらめき。小さな楕円を薄く */
  ctx.save();
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 160; i++) {
    const x = r() * WORLD.w;
    const y = r() * WORLD.h;
    ellipse(ctx, x, y, 10 + r() * 14, 2 + r() * 2, "#ffffff");
  }
  ctx.restore();

  /* 砂浜 */
  shorePath(ctx, geo, 0);
  const sand = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sand.addColorStop(0, "#f8ebc4");
  sand.addColorStop(1, "#f0dcaa");
  ctx.fillStyle = sand;
  ctx.fill();

  /* 草地。上を少し明るく（`island-design.md` 2章「上からの光」） */
  soft(
    ctx,
    5,
    all,
    (c) => {
      shorePath(c, geo, SAND);
      const grass = c.createLinearGradient(0, 120, 0, WORLD.h - 120);
      grass.addColorStop(0, "#b6dc74");
      grass.addColorStop(1, "#9ccb5e");
      c.fillStyle = grass;
      c.fill();
    },
    0.5,
  );

  /* 草のむら。明るい斑と暗い斑をぼかして散らす（のっぺりさせない） */
  ctx.save();
  shorePath(ctx, geo, SAND + 10);
  ctx.clip();
  soft(
    ctx,
    10,
    all,
    (c) => {
      for (let i = 0; i < 220; i++) {
        const x = 120 + r() * (WORLD.w - 240);
        const y = 100 + r() * (WORLD.h - 200);
        const light = r() < 0.5;
        c.globalAlpha = 0.16 + r() * 0.12;
        ellipse(c, x, y, 30 + r() * 70, 16 + r() * 34, light ? "#d4ee96" : "#86b94e");
      }
    },
    0.25,
  );
  ctx.globalAlpha = 0.5;
  /* 草の小さな束 */
  for (let i = 0; i < 900; i++) {
    const x = 120 + r() * (WORLD.w - 240);
    const y = 100 + r() * (WORLD.h - 200);
    ellipse(ctx, x, y, 3 + r() * 3, 1.5 + r() * 1.5, r() < 0.5 ? "#8cc055" : "#c8e88a");
  }
  ctx.restore();

  /* 川。土手（砂）→ 水 → まん中の明るい筋 */
  const RIVER = def.river;
  if (RIVER) {
    const riverPts: [number, number][] = [];
    for (let x = 0; x <= WORLD.w; x += 40) riverPts.push([x, riverY(x)]);
    const rb = lineBox(riverPts, RIVER.half + 11);
    ctx.save();
    shorePath(ctx, geo, SAND * 0.4);
    ctx.clip();
    soft(ctx, 4, rb, (c) => stroke(c, riverPts, RIVER.half * 2 + 22, "#efdcae"));
    soft(ctx, 2, rb, (c) => {
      stroke(c, riverPts, RIVER.half * 2, "#5cc4d6");
      stroke(c, riverPts, RIVER.half * 0.9, "rgba(150, 226, 232, 0.8)");
    });
    ctx.restore();
  }

  /* 道。ふちを暗く・まん中を明るく、2回重ねてぼかす */
  for (const p of def.paths) {
    const [edge, mid] = p.kind === "stone" ? ["#cfc2a6", "#e9e0cb"] : ["#d8bf8a", "#ead8ab"];
    const pb = lineBox(p.pts, p.w / 2 + 5);
    soft(ctx, 3, pb, (c) => stroke(c, p.pts, p.w + 10, edge));
    soft(ctx, 1.5, pb, (c) => stroke(c, p.pts, p.w, mid));
  }
  /* 石の道に、丸い石だたみを敷く（バルカンの町の道）。輪郭は引かず、明るさの差だけで石を見せる */
  ctx.save();
  /* ぼかしは掛けない（1つずつ掛けると、石の数だけ重い）。小さいので角は立たない */
  for (const p of def.paths) {
    if (p.kind !== "stone") continue;
    for (let i = 0; i < p.pts.length - 1; i++) {
      const [ax, ay] = p.pts[i];
      const [bx, by] = p.pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let d = 0; d < len; d += 11) {
        const row = Math.round(d / 11) % 2 ? 5.5 : 0;
        for (let o = -p.w / 2 + 7 + row; o < p.w / 2 - 6; o += 12) {
          const x = ax + ((bx - ax) * d) / len + nx * o + (r() - 0.5) * 2;
          const y = ay + ((by - ay) * d) / len + ny * o + (r() - 0.5) * 2;
          ctx.globalAlpha = 0.5 + r() * 0.3;
          ellipse(ctx, x, y + 1.2, 5.4, 3.6, "#cdbb94");
          ellipse(ctx, x, y, 4.6, 3, r() < 0.5 ? "#f4ead2" : "#ebdcb9");
        }
      }
    }
  }
  ctx.restore();

  /* 広場。石だたみの輪を重ねる */
  const sqBox = ebox(SQUARE.x, SQUARE.y, SQUARE.rx + 14, SQUARE.ry + 12);
  soft(ctx, 3, sqBox, (c) => ellipse(c, SQUARE.x, SQUARE.y, SQUARE.rx + 14, SQUARE.ry + 12, "#cdbf9f"));
  soft(ctx, 1, sqBox, (c) => {
    const sq = c.createLinearGradient(0, SQUARE.y - SQUARE.ry, 0, SQUARE.y + SQUARE.ry);
    sq.addColorStop(0, "#f3ead6");
    sq.addColorStop(1, "#e4d7ba");
    ellipse(c, SQUARE.x, SQUARE.y, SQUARE.rx, SQUARE.ry, sq);
  });
  ctx.save();
  ctx.globalAlpha = 0.45;
  for (const k of [0.42, 0.7, 0.92]) {
    ctx.beginPath();
    ctx.ellipse(SQUARE.x, SQUARE.y, SQUARE.rx * k, SQUARE.ry * k, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#d4c4a0";
    ctx.stroke();
  }
  ctx.restore();

  /* 市場の通り（丸い石だたみ） */
  const mkBox = ebox(MARKET_AT.x, MARKET_AT.y + 8, 190, 92);
  soft(ctx, 3, mkBox, (c) => ellipse(c, MARKET_AT.x, MARKET_AT.y + 8, 190, 92, "#d8c69c"));
  soft(ctx, 1, mkBox, (c) => ellipse(c, MARKET_AT.x, MARKET_AT.y + 8, 176, 82, "#ecdcb4"));
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    ellipse(ctx, MARKET_AT.x + Math.cos(a) * 160 * d, MARKET_AT.y + 8 + Math.sin(a) * 72 * d, 7, 4.5, "#d2bd8e");
  }
  ctx.restore();

  /* かまどの広場は石だたみの絵（`layout.ts` の `GROUND`）を敷くので、ここでは描かない。
     絵のふちがぼけた土の上に乗るよう、薄い影だけ */
  {
    const [rx, ry] = [KITCHEN_AT.rx + 30, KITCHEN_AT.ry + 26];
    soft(ctx, 10, ebox(KITCHEN_AT.x, KITCHEN_AT.y + 10, rx, ry), (c) => ellipse(c, KITCHEN_AT.x, KITCHEN_AT.y + 10, rx, ry, "rgba(120, 140, 70, 0.22)"), 0.5);
  }

  /* 前庭（レシピ屋・冒険の入口・予定地の区画）。土をぼかして敷く */
  for (const y of def.yards) {
    const yb = ebox(y.x, y.y, y.rx + 8, y.ry + 6);
    soft(ctx, 4, yb, (c) => ellipse(c, y.x, y.y, y.rx + 8, y.ry + 6, "#d9c497"));
    soft(ctx, 2, yb, (c) => ellipse(c, y.x, y.y, y.rx, y.ry, "#e8d7ae"));
  }

  /* 橋の影（橋の絵は描き手が置く） */
  if (def.bridge && RIVER) {
    const [bx, by, rx, ry] = [def.bridge.x + 6, riverY(def.bridge.x) + 10, def.bridge.half + 8, RIVER.half + 6];
    soft(ctx, 6, ebox(bx, by, rx, ry), (c) => ellipse(c, bx, by, rx, ry, "rgba(40, 70, 60, 0.18)"));
  }

  return cv;
}
