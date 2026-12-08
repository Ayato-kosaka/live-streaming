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

import {
  BRIDGE,
  KITCHEN_AT,
  MARKET_AT,
  PATHS,
  PROMENADE_Y,
  RECIPE_AT,
  RIVER,
  SAND,
  SHORE,
  SQUARE,
  WORLD,
  riverY,
  shoreRadius,
} from "./layout";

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

function shorePath(ctx: CanvasRenderingContext2D, inset: number) {
  ctx.beginPath();
  const n = 240;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = shoreRadius(a) - inset;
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

/** 地面を1枚に描いて返す（大きさは `WORLD` × `GROUND_RES`） */
export function paintGround(): HTMLCanvasElement {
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
  ctx.save();
  ctx.filter = "blur(18px)";
  shorePath(ctx, -46);
  ctx.fillStyle = "rgba(160, 232, 226, 0.75)";
  ctx.fill();
  ctx.restore();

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
  shorePath(ctx, 0);
  const sand = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sand.addColorStop(0, "#f8ebc4");
  sand.addColorStop(1, "#f0dcaa");
  ctx.fillStyle = sand;
  ctx.fill();

  /* 草地。上を少し明るく（`island-design.md` 2章「上からの光」） */
  ctx.save();
  ctx.filter = "blur(5px)";
  shorePath(ctx, SAND);
  const grass = ctx.createLinearGradient(0, 120, 0, WORLD.h - 120);
  grass.addColorStop(0, "#b6dc74");
  grass.addColorStop(1, "#9ccb5e");
  ctx.fillStyle = grass;
  ctx.fill();
  ctx.restore();

  /* 草のむら。明るい斑と暗い斑をぼかして散らす（のっぺりさせない） */
  ctx.save();
  shorePath(ctx, SAND + 10);
  ctx.clip();
  ctx.filter = "blur(10px)";
  for (let i = 0; i < 220; i++) {
    const x = 120 + r() * (WORLD.w - 240);
    const y = 100 + r() * (WORLD.h - 200);
    const light = r() < 0.5;
    ctx.globalAlpha = 0.16 + r() * 0.12;
    ellipse(ctx, x, y, 30 + r() * 70, 16 + r() * 34, light ? "#d4ee96" : "#86b94e");
  }
  ctx.filter = "none";
  ctx.globalAlpha = 0.5;
  /* 草の小さな束 */
  for (let i = 0; i < 900; i++) {
    const x = 120 + r() * (WORLD.w - 240);
    const y = 100 + r() * (WORLD.h - 200);
    ellipse(ctx, x, y, 3 + r() * 3, 1.5 + r() * 1.5, r() < 0.5 ? "#8cc055" : "#c8e88a");
  }
  ctx.restore();

  /* 川。土手（砂）→ 水 → まん中の明るい筋 */
  const riverPts: [number, number][] = [];
  for (let x = 0; x <= WORLD.w; x += 40) riverPts.push([x, riverY(x)]);
  ctx.save();
  shorePath(ctx, SAND * 0.4);
  ctx.clip();
  ctx.filter = "blur(4px)";
  stroke(ctx, riverPts, RIVER.half * 2 + 22, "#efdcae");
  ctx.filter = "blur(2px)";
  stroke(ctx, riverPts, RIVER.half * 2, "#5cc4d6");
  stroke(ctx, riverPts, RIVER.half * 0.9, "rgba(150, 226, 232, 0.8)");
  ctx.restore();

  /* 道。ふちを暗く・まん中を明るく、2回重ねてぼかす */
  ctx.save();
  for (const p of PATHS) {
    const [edge, mid] = p.kind === "stone" ? ["#cfc2a6", "#e9e0cb"] : ["#d8bf8a", "#ead8ab"];
    ctx.filter = "blur(3px)";
    stroke(ctx, p.pts, p.w + 10, edge);
    ctx.filter = "blur(1.5px)";
    stroke(ctx, p.pts, p.w, mid);
  }
  ctx.restore();
  /* 石の道に、丸い石だたみを敷く（バルカンの町の道）。輪郭は引かず、明るさの差だけで石を見せる */
  ctx.save();
  /* ぼかしは掛けない（1つずつ掛けると、石の数だけ重い）。小さいので角は立たない */
  for (const p of PATHS) {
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
  ctx.save();
  ctx.filter = "blur(3px)";
  ellipse(ctx, SQUARE.x, SQUARE.y, SQUARE.rx + 14, SQUARE.ry + 12, "#cdbf9f");
  ctx.filter = "blur(1px)";
  const sq = ctx.createLinearGradient(0, SQUARE.y - SQUARE.ry, 0, SQUARE.y + SQUARE.ry);
  sq.addColorStop(0, "#f3ead6");
  sq.addColorStop(1, "#e4d7ba");
  ellipse(ctx, SQUARE.x, SQUARE.y, SQUARE.rx, SQUARE.ry, sq);
  ctx.filter = "none";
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
  ctx.save();
  ctx.filter = "blur(3px)";
  ellipse(ctx, MARKET_AT.x, MARKET_AT.y + 8, 190, 92, "#d8c69c");
  ctx.filter = "blur(1px)";
  ellipse(ctx, MARKET_AT.x, MARKET_AT.y + 8, 176, 82, "#ecdcb4");
  ctx.filter = "none";
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    ellipse(ctx, MARKET_AT.x + Math.cos(a) * 160 * d, MARKET_AT.y + 8 + Math.sin(a) * 72 * d, 7, 4.5, "#d2bd8e");
  }
  ctx.restore();

  /* かまどの広場は石だたみの絵（`layout.ts` の `GROUND`）を敷くので、ここでは描かない。
     絵のふちがぼけた土の上に乗るよう、薄い影だけ */
  ctx.save();
  ctx.filter = "blur(10px)";
  ellipse(ctx, KITCHEN_AT.x, KITCHEN_AT.y + 10, KITCHEN_AT.rx + 30, KITCHEN_AT.ry + 26, "rgba(120, 140, 70, 0.22)");
  ctx.restore();

  /* レシピ屋の前庭・小鳥の足もと・遊歩道 */
  ctx.save();
  ctx.filter = "blur(3px)";
  ellipse(ctx, RECIPE_AT.x, RECIPE_AT.y + 44, 110, 50, "#e6d4a8");
  ellipse(ctx, 1668, 790, 74, 36, "#e6d4a8");
  ctx.restore();
  ctx.save();
  ctx.filter = "blur(2px)";
  ctx.globalAlpha = 0.5;
  for (let x = 560; x <= 1840; x += 236) ellipse(ctx, x, PROMENADE_Y + 40, 82, 40, "#e7dcc4");
  ctx.restore();

  /* 橋の影（橋の絵は描き手が置く） */
  ctx.save();
  ctx.filter = "blur(6px)";
  ellipse(ctx, BRIDGE.x + 6, riverY(BRIDGE.x) + 10, BRIDGE.half + 8, RIVER.half + 6, "rgba(40, 70, 60, 0.18)");
  ctx.restore();

  return cv;
}
