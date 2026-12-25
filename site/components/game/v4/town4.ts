/**
 * **Ver.4 の街並みの建物と採集の置き物を、型と色で描く**（VU-52〜VU-58）。
 *
 * 絵（`art.json`）が届くまでの仮の絵。一般住宅は旧市街8型・新市街7型 × 色4つ（左右の裏返しは描き手の外で）、
 * 施設は1つずつ（隊商宿・塔・浴場・あずまや・バスターミナル・事務所・カフェ・塗った集合住宅・市場の店）、
 * 採集の置き物は「実っている姿」と「採ったあとの姿」の2つ。描く鍵は `island4.ts` の `TOWN_DRAWN`。
 * 注文書は `.claude/skills/chatgpt-image/game/town4.json`（届いたら目録に入れ、ここから外す）。
 *
 * 1単位を `PX` 画素で描いた canvas を返す（足元のまん中が下のふちのまん中）。同じ型・色・大きさは使い回す。
 */

/** 1単位の画素（近景で 1 単位 ≒ 1.3px。テクスチャの量を抑えるため、これより上げない。ADR 0076 の上限） */
export const TOWN_PX = 1.25;

type Ctx = CanvasRenderingContext2D;

const WALL_OLD = [
  ["#e7c98f", "#d9b878"],
  ["#c9dbe6", "#b4c9d6"],
  ["#f1ece2", "#ddd6c9"],
  ["#e9c1b8", "#d9aaa0"],
] as const;
const WALL_NEW = [
  ["#efe4cf", "#ddd0b8"],
  ["#cfe0cf", "#b9cfba"],
  ["#e8c98c", "#d6b475"],
  ["#d9dde3", "#c3c8d0"],
] as const;
const ROOF = "#b8573c";
const ROOF_DARK = "#8e3f2b";
const SNOW = "#fbfcff";
const SNOW_SHADE = "#dfe6f2";
const STONE = "#a99f90";
const STONE_DARK = "#81786c";
const TIMBER = "#5b4332";
const GLASS = "#f6d58a";
const GLASS_DARK = "#4d5a6e";

const cache = new Map<string, HTMLCanvasElement>();

/** 種つきの乱数（型ごとに同じ絵） */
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

function rect(c: Ctx, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

/** 雪の帽子（上のふちに沿って、丸いこぶの白） */
function snowCap(c: Ctx, x0: number, x1: number, y: number, t: number) {
  c.fillStyle = SNOW_SHADE;
  c.fillRect(x0, y, x1 - x0, t * 0.9);
  c.fillStyle = SNOW;
  c.beginPath();
  c.moveTo(x0, y + t * 0.5);
  for (let x = x0; x <= x1; x += t * 1.6) c.quadraticCurveTo(x + t * 0.8, y - t * 0.55, Math.min(x1, x + t * 1.6), y + t * 0.2);
  c.lineTo(x1, y + t * 0.6);
  c.lineTo(x0, y + t * 0.6);
  c.closePath();
  c.fill();
}

/** 寄棟の瓦屋根（台形）と雪 */
function hipRoof(c: Ctx, x0: number, x1: number, base: number, h: number, over: number) {
  c.fillStyle = ROOF;
  c.beginPath();
  c.moveTo(x0 - over, base);
  c.lineTo(x0 + (x1 - x0) * 0.22, base - h);
  c.lineTo(x1 - (x1 - x0) * 0.22, base - h);
  c.lineTo(x1 + over, base);
  c.closePath();
  c.fill();
  c.strokeStyle = ROOF_DARK;
  c.lineWidth = 1;
  for (let y = base - h + 5; y < base; y += 5) {
    c.beginPath();
    c.moveTo(x0 - over, y);
    c.lineTo(x1 + over, y);
    c.stroke();
  }
  snowCap(c, x0 + (x1 - x0) * 0.2, x1 - (x1 - x0) * 0.2, base - h - 2, Math.max(4, h * 0.22));
  rect(c, x0 - over, base - 2, x1 - x0 + over * 2, 3, ROOF_DARK);
}

/** 窓（明かり・格子・雪の窓台） */
function win(c: Ctx, x: number, y: number, w: number, h: number, lit: boolean, arch = false) {
  c.fillStyle = TIMBER;
  c.beginPath();
  if (arch) {
    c.moveTo(x - 1, y + h + 1);
    c.lineTo(x - 1, y + w / 2);
    c.arc(x + w / 2, y + w / 2, w / 2 + 1, Math.PI, 0);
    c.lineTo(x + w + 1, y + h + 1);
  } else c.rect(x - 1, y - 1, w + 2, h + 2);
  c.fill();
  c.fillStyle = lit ? GLASS : GLASS_DARK;
  c.beginPath();
  if (arch) {
    c.moveTo(x, y + h);
    c.lineTo(x, y + w / 2);
    c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    c.lineTo(x + w, y + h);
  } else c.rect(x, y, w, h);
  c.fill();
  rect(c, x + w / 2 - 0.5, y, 1, h, TIMBER);
  rect(c, x - 2, y + h, w + 4, 2, SNOW);
}

/** 戸口（木の扉と雪のひさし） */
function door(c: Ctx, cx: number, base: number, w: number, h: number, color = TIMBER) {
  rect(c, cx - w / 2 - 2, base - h - 2, w + 4, h + 2, STONE_DARK);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(cx - w / 2, base);
  c.lineTo(cx - w / 2, base - h + w / 2);
  c.arc(cx, base - h + w / 2, w / 2, Math.PI, 0);
  c.lineTo(cx + w / 2, base);
  c.fill();
  rect(c, cx + w / 4, base - h / 2, 1.6, 1.6, GLASS);
}

/** 石積みの帯（旧市街の1階） */
function stoneBand(c: Ctx, x0: number, x1: number, top: number, base: number, r: () => number) {
  rect(c, x0, top, x1 - x0, base - top, STONE);
  c.strokeStyle = STONE_DARK;
  c.lineWidth = 0.8;
  for (let y = top; y < base; y += 5) {
    const off = (Math.round((y - top) / 5) % 2) * 4;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.stroke();
    for (let x = x0 + off; x < x1; x += 7 + r() * 4) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, Math.min(base, y + 5));
      c.stroke();
    }
  }
}

/** 旧市街の家（石の1階・張り出した漆喰の2階・寄棟の瓦屋根） */
function oldHome(c: Ctx, W: number, H: number, type: number, tint: number) {
  const r = rng(101 + type * 7 + tint);
  const [wall, shade] = WALL_OLD[tint % 4];
  const roofH = H * 0.24;
  const base = H;
  const g1 = H * 0.34;
  const bodyTop = roofH + 2;
  const over = W * (type % 2 ? 0.05 : 0.03);
  stoneBand(c, W * 0.06, W * 0.94, base - g1, base, r);
  rect(c, W * 0.06 - over, bodyTop, W * 0.88 + over * 2, base - g1 - bodyTop, wall);
  rect(c, W * 0.06 - over, base - g1 - 4, W * 0.88 + over * 2, 4, shade);
  /* 張り出しの持ち送り（木の腕） */
  for (const x of [0.12, 0.5, 0.88]) {
    c.fillStyle = TIMBER;
    c.beginPath();
    c.moveTo(W * x - 2, base - g1);
    c.lineTo(W * x + 2, base - g1);
    c.lineTo(W * x, base - g1 + 8);
    c.fill();
  }
  if (type === 3 || type === 7) for (const x of [0.06, 0.5, 0.94]) rect(c, W * x - over - 1.5, bodyTop, 3, base - g1 - bodyTop, TIMBER);
  hipRoof(c, W * 0.06 - over, W * 0.94 + over, bodyTop + 2, roofH, 4);
  rect(c, W * (type % 3 ? 0.7 : 0.28), bodyTop - roofH * 0.7, 6, roofH * 0.7, STONE_DARK);
  rect(c, W * (type % 3 ? 0.7 : 0.28) - 1, bodyTop - roofH * 0.7 - 2, 8, 3, SNOW);
  const n = W > 120 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const wx = W * (0.18 + (0.64 * (i + 0.5)) / n) - 6;
    win(c, wx, bodyTop + (base - g1 - bodyTop) * 0.28, 12, 16, r() < 0.6, type === 4);
    if (type === 1 || type === 6) {
      rect(c, wx - 3, bodyTop + (base - g1 - bodyTop) * 0.28, 3, 16, "#3f6b4f");
      rect(c, wx + 12, bodyTop + (base - g1 - bodyTop) * 0.28, 3, 16, "#3f6b4f");
    }
  }
  if (type === 2) {
    rect(c, W * 0.25, base - g1 - 10, W * 0.5, 2.5, TIMBER);
    for (let x = W * 0.25; x <= W * 0.75; x += 4) rect(c, x, base - g1 - 10, 1.2, 8, TIMBER);
  }
  door(c, W / 2, base, 14, 26);
  win(c, W * 0.2, base - g1 * 0.72, 10, 12, r() < 0.5);
  win(c, W * 0.8 - 10, base - g1 * 0.72, 10, 12, r() < 0.5);
  /* 小物（ベンチ・鉢・薪） */
  rect(c, W * 0.12, base - 7, 16, 3, TIMBER);
  rect(c, W * 0.13, base - 4, 2, 4, TIMBER);
  rect(c, W * 0.12 + 13, base - 4, 2, 4, TIMBER);
  c.fillStyle = "#9b5a3c";
  c.fillRect(W * 0.8, base - 8, 8, 8);
  c.fillStyle = "#4e7a4c";
  c.beginPath();
  c.arc(W * 0.8 + 4, base - 9, 5, 0, Math.PI * 2);
  c.fill();
}

/** 新市街の集合住宅（4〜5階・そろった窓の列・1階の店か玄関・軒の蛇腹） */
function newHome(c: Ctx, W: number, H: number, type: number, tint: number) {
  const r = rng(301 + type * 11 + tint);
  const [wall, shade] = WALL_NEW[tint % 4];
  const floors = type % 2 ? 5 : 4;
  const top = type === 6 ? H * 0.16 : H * 0.06;
  const base = H;
  rect(c, 0, top, W, base - top, wall);
  rect(c, 0, base - H * 0.2, W, H * 0.2, shade);
  if (type === 6) {
    c.fillStyle = "#6f7680";
    c.beginPath();
    c.moveTo(-2, top + 2);
    c.lineTo(W * 0.06, top - H * 0.1);
    c.lineTo(W * 0.94, top - H * 0.1);
    c.lineTo(W + 2, top + 2);
    c.fill();
    for (let x = W * 0.15; x < W * 0.85; x += W * 0.18) win(c, x, top - H * 0.08, 9, 10, r() < 0.5);
    snowCap(c, W * 0.06, W * 0.94, top - H * 0.1 - 2, 5);
  }
  if (type === 7) {
    rect(c, W * 0.82, top - H * 0.12, W * 0.18, H * 0.14, wall);
    c.fillStyle = "#6f7680";
    c.beginPath();
    c.moveTo(W * 0.8, top - H * 0.12);
    c.lineTo(W * 0.91, top - H * 0.22);
    c.lineTo(W * 1.0, top - H * 0.12);
    c.fill();
  }
  rect(c, -3, top - 4, W + 6, 6, shade);
  snowCap(c, -3, W + 3, top - 7, 6);
  const fh = (base - H * 0.2 - top - 6) / floors;
  const cols = Math.max(3, Math.round(W / 46));
  for (let f = 0; f < floors; f++) {
    const y = top + 6 + f * fh;
    rect(c, 0, y + fh - 2, W, 1.5, shade);
    for (let i = 0; i < cols; i++) {
      const x = (W / cols) * (i + 0.5) - 7;
      win(c, x, y + fh * 0.2, 14, fh * 0.55, r() < 0.55, type === 2 && f === 0);
      if ((type === 1 || type === 4) && f > 0 && i % 2 === 0) {
        rect(c, x - 4, y + fh * 0.75, 22, 2, "#2f3237");
        for (let k = 0; k < 22; k += 3) rect(c, x - 4 + k, y + fh * 0.6, 1, fh * 0.15, "#2f3237");
      }
      if (type === 5 && i % 3 === 1) rect(c, x - 3, y + fh * 0.15, 20, fh * 0.65, "rgba(0,0,0,0.08)");
    }
  }
  if (type === 3) for (let i = 0; i <= cols; i++) rect(c, (W / cols) * i - 2, top, 4, base - H * 0.2 - top, shade);
  /* 1階: 玄関と店の窓・ひさし */
  const g = H * 0.2;
  for (let i = 0; i < cols; i++) {
    const x = (W / cols) * (i + 0.5);
    if (i === Math.floor(cols / 2)) door(c, x, base, 16, g * 0.75, "#4a3a2c");
    else win(c, x - 10, base - g * 0.8, 20, g * 0.6, true);
  }
  rect(c, W * 0.1, base - g - 4, W * 0.8, 4, ["#7a2e2e", "#2f5d4a", "#2e4a7a", "#7a5a2e"][tint % 4]);
}

/** 隊商宿（2階の回廊・1階の石のアーチ。中庭は正面の南） */
function han(c: Ctx, W: number, H: number) {
  const r = rng(51);
  const roofH = H * 0.2;
  const g1 = H * 0.4;
  stoneBand(c, 0, W, H - g1, H, r);
  for (let i = 0; i < 5; i++) {
    const x = (W / 5) * (i + 0.5);
    c.fillStyle = "#3b3128";
    c.beginPath();
    c.moveTo(x - 16, H);
    c.lineTo(x - 16, H - g1 * 0.55);
    c.arc(x, H - g1 * 0.55, 16, Math.PI, 0);
    c.lineTo(x + 16, H);
    c.fill();
    if (i !== 2) win(c, x - 7, H - g1 * 0.62, 14, 14, true, true);
  }
  rect(c, -4, roofH, W + 8, H - g1 - roofH, "#f3eee4");
  for (let x = 0; x <= W; x += W / 10) rect(c, x - 1.5, roofH, 3, H - g1 - roofH, TIMBER);
  rect(c, -4, H - g1 - 12, W + 8, 3, TIMBER);
  for (let x = -4; x <= W + 4; x += 5) rect(c, x, H - g1 - 12, 1.4, 10, TIMBER);
  for (let i = 0; i < 6; i++) win(c, (W / 6) * (i + 0.5) - 6, roofH + 10, 12, 14, r() < 0.7);
  hipRoof(c, -4, W + 4, roofH + 2, roofH, 6);
}

/** 名所写真家の塔（石の角塔・上に開いた展望の階・ピラミッドの屋根） */
function tower(c: Ctx, W: number, H: number) {
  const r = rng(61);
  const top = H * 0.16;
  stoneBand(c, W * 0.15, W * 0.85, top + H * 0.14, H, r);
  rect(c, W * 0.1, top, W * 0.8, H * 0.15, "#cfc6b6");
  for (let i = 0; i < 3; i++) {
    const x = W * 0.1 + (W * 0.8 * (i + 0.5)) / 3;
    c.fillStyle = "#2f3a4d";
    c.beginPath();
    c.moveTo(x - 7, top + H * 0.14);
    c.lineTo(x - 7, top + H * 0.05);
    c.arc(x, top + H * 0.05, 7, Math.PI, 0);
    c.lineTo(x + 7, top + H * 0.14);
    c.fill();
  }
  rect(c, W * 0.47, top + H * 0.06, 6, 3, "#c9a24a");
  c.fillStyle = "#4a5160";
  c.beginPath();
  c.moveTo(W * 0.04, top);
  c.lineTo(W * 0.5, 2);
  c.lineTo(W * 0.96, top);
  c.fill();
  snowCap(c, W * 0.2, W * 0.8, top * 0.55, 4);
  for (let y = top + H * 0.25; y < H * 0.8; y += H * 0.16) win(c, W * 0.44, y, 8, 12, r() < 0.5, true);
  door(c, W / 2, H, 14, 26);
}

/** 浴場（低い石の建物・小さな丸屋根・湯気） */
function hammam(c: Ctx, W: number, H: number) {
  const r = rng(71);
  const body = H * 0.55;
  stoneBand(c, 0, W, H - body, H, r);
  for (const [x, rad] of [[0.25, 0.16], [0.55, 0.22], [0.82, 0.13]] as const) {
    c.fillStyle = "#b9b0a2";
    c.beginPath();
    c.arc(W * x, H - body, W * rad * 0.6, Math.PI, 0);
    c.fill();
    c.fillStyle = SNOW;
    c.beginPath();
    c.arc(W * x, H - body - 1, W * rad * 0.6, Math.PI * 1.15, Math.PI * 1.85);
    c.lineTo(W * x, H - body);
    c.fill();
    rect(c, W * x - 2, H - body - W * rad * 0.6 - 3, 4, 4, GLASS);
  }
  c.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(W * 0.55 + Math.sin(i) * 6, H - body - W * 0.16 - 8 - i * 9, 5 + i, 0, Math.PI * 2);
    c.fill();
  }
  door(c, W / 2, H, 22, body * 0.7, "#6b4a35");
  win(c, W * 0.15, H - body * 0.7, 12, 14, true, true);
  win(c, W * 0.85 - 12, H - body * 0.7, 12, 14, true, true);
}

/** 公園のあずまや（八角の柱・緑の金属の屋根） */
function gazebo(c: Ctx, W: number, H: number) {
  rect(c, W * 0.05, H - 8, W * 0.9, 8, "#cfc8bb");
  for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) rect(c, W * x - 2, H * 0.4, 4, H * 0.6 - 8, "#f4f4f0");
  rect(c, W * 0.15, H - 22, W * 0.7, 4, TIMBER);
  c.fillStyle = "#3d6b58";
  c.beginPath();
  c.moveTo(0, H * 0.42);
  c.quadraticCurveTo(W * 0.5, -H * 0.02, W, H * 0.42);
  c.fill();
  snowCap(c, W * 0.18, W * 0.82, H * 0.14, 6);
  rect(c, W * 0.5 - 1, 0, 2, H * 0.12, "#c9a24a");
  c.fillStyle = GLASS;
  c.beginPath();
  c.arc(W * 0.5, H * 0.5, 4, 0, Math.PI * 2);
  c.fill();
}

/** バスターミナル（屋根つきの乗り場・ガラスの待合・止まっている丸いバス） */
function terminal(c: Ctx, W: number, H: number) {
  rect(c, W * 0.06, H * 0.38, W * 0.5, H * 0.62, "#bcd3df");
  for (let x = W * 0.08; x < W * 0.54; x += 16) rect(c, x, H * 0.38, 2, H * 0.62, "#e9f0f4");
  rect(c, W * 0.06, H * 0.36, W * 0.5, 4, "#4b5563");
  rect(c, 0, H * 0.3, W, 8, "#d34f3a");
  snowCap(c, 0, W, H * 0.3 - 3, 5);
  for (const x of [0.04, 0.3, 0.6, 0.96]) rect(c, W * x - 2, H * 0.3 + 8, 4, H * 0.7 - 8, "#5d6672");
  /* 丸いバス */
  const bx = W * 0.6;
  const bw = W * 0.36;
  const bh = H * 0.32;
  c.fillStyle = "#f2b84b";
  c.beginPath();
  c.roundRect(bx, H - bh - 6, bw, bh, 10);
  c.fill();
  for (let x = bx + 8; x < bx + bw - 14; x += 16) win(c, x, H - bh + 2, 11, bh * 0.35, true);
  for (const x of [bx + bw * 0.22, bx + bw * 0.78]) {
    c.fillStyle = "#2d2f33";
    c.beginPath();
    c.arc(x, H - 6, 6, 0, Math.PI * 2);
    c.fill();
  }
  /* 絵だけの行き先の板 */
  rect(c, W * 0.12, H * 0.08, W * 0.3, H * 0.2, "#2f4d6b");
  c.strokeStyle = "#f2b84b";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(W * 0.15, H * 0.22);
  c.quadraticCurveTo(W * 0.27, H * 0.1, W * 0.39, H * 0.2);
  c.stroke();
}

/** 塗った集合住宅（ティラナ。大きな色の面） */
function tirana(c: Ctx, W: number, H: number) {
  newHome(c, W, H, 4, 3);
  const cols = ["rgba(240,128,48,0.75)", "rgba(40,180,170,0.7)", "rgba(246,206,60,0.75)"];
  c.globalCompositeOperation = "multiply";
  rect(c, 0, H * 0.06, W * 0.38, H * 0.5, cols[0]);
  rect(c, W * 0.38, H * 0.3, W * 0.34, H * 0.5, cols[1]);
  rect(c, W * 0.72, H * 0.06, W * 0.28, H * 0.42, cols[2]);
  c.globalCompositeOperation = "source-over";
}

/** 1階に店の入った新市街の建物（カフェ・編集所） */
function shopBlock(c: Ctx, W: number, H: number, kind: "cafe" | "studio") {
  newHome(c, W, H, kind === "cafe" ? 2 : 3, kind === "cafe" ? 0 : 3);
  const g = H * 0.2;
  rect(c, W * 0.08, H - g, W * 0.84, g, kind === "cafe" ? "#3b2f2a" : "#2c3440");
  rect(c, W * 0.1, H - g * 0.85, W * 0.8, g * 0.7, GLASS);
  if (kind === "cafe") {
    for (let x = W * 0.06; x < W * 0.94; x += 12) rect(c, x, H - g - 10, 6, 10, "#b8433a");
    for (let x = W * 0.06 + 6; x < W * 0.94; x += 12) rect(c, x, H - g - 10, 6, 10, "#f4efe6");
    for (const x of [0.2, 0.5, 0.8]) {
      c.fillStyle = "#2f3237";
      c.beginPath();
      c.ellipse(W * x, H - 10, 7, 2.5, 0, 0, Math.PI * 2);
      c.fill();
      rect(c, W * x - 1, H - 10, 2, 10, "#2f3237");
    }
  } else {
    rect(c, W * 0.35, H - g * 0.7, W * 0.3, g * 0.45, "#1f2a38");
    rect(c, W * 0.38, H - g * 0.65, W * 0.24, g * 0.35, "#7fb6e0");
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(W * 0.2, H - g * 0.5, 8, 0, Math.PI * 2);
    c.stroke();
  }
}

/** 市場の通りの1階の店（低い石と木・板戸・銅の鍋） */
function bazaarShop(c: Ctx, W: number, H: number, type: number) {
  const r = rng(81 + type);
  stoneBand(c, 0, W, H * 0.3, H, r);
  rect(c, W * 0.08, H * 0.5, W * 0.84, H * 0.5, "#3b2c22");
  rect(c, W * 0.1, H * 0.52, W * 0.8, H * 0.3, GLASS);
  for (let x = W * 0.12; x < W * 0.88; x += 10) rect(c, x, H * 0.52, 1.5, H * 0.3, TIMBER);
  rect(c, W * 0.1, H * 0.82, W * 0.8, 5, TIMBER);
  for (const x of [0.25, 0.45, 0.65]) {
    c.fillStyle = "#b86b3c";
    c.beginPath();
    c.arc(W * x, H * 0.8, 5, Math.PI, 0);
    c.fill();
  }
  if (type === 1) {
    c.fillStyle = "rgba(255,255,255,0.5)";
    c.beginPath();
    c.arc(W * 0.3, H * 0.4, 6, 0, Math.PI * 2);
    c.fill();
  }
  hipRoof(c, -4, W + 4, H * 0.3, H * 0.28, 8);
}

/** 町の門（石のアーチ1つ）・城壁の跡 */
function gate(c: Ctx, W: number, H: number) {
  const r = rng(91);
  stoneBand(c, 0, W, H * 0.1, H, r);
  c.fillStyle = "#c9d6e4";
  c.beginPath();
  c.moveTo(W * 0.28, H);
  c.lineTo(W * 0.28, H * 0.45);
  c.arc(W * 0.5, H * 0.45, W * 0.22, Math.PI, 0);
  c.lineTo(W * 0.72, H);
  c.fill();
  snowCap(c, 0, W, H * 0.08, 6);
}
function wall(c: Ctx, W: number, H: number) {
  const r = rng(93);
  stoneBand(c, 0, W, H * 0.25, H, r);
  c.fillStyle = "rgba(0,0,0,0)";
  for (let x = 0; x < W; x += 14) rect(c, x, H * 0.12, 8, H * 0.14, STONE);
  snowCap(c, 0, W, H * 0.1, 4);
}

/* ---------------------------------------------------------------- 採集の置き物 */

/** 置き物の大きさ（単位。幅・背） */
export const GATHER_SIZE: Record<string, [number, number]> = {
  olive: [70, 100],
  hive: [64, 52],
  /* 香辛料は袋が3つ並ぶ横に長い絵。実っている姿と採ったあとの姿で背が違うので、幅のほうでそろえる（`scene.ts` の採集の置き物） */
  spice: [96, 54],
  /* 粉ひきの臼と粉の袋。臼が主人公の胸の高さ（前は背 92 の小屋で、扉が主人公の腰までしか無く、おもちゃの家に見えた。第3周） */
  mill: [100, 62],
  rack: [74, 64],
  /* 菜園と畑は、雪をかぶった木枠の区画（背は主人公の胸の下まで。前は 40 と 24 で、苗だけが石畳から生えて見えた） */
  crop: [76, 52],
  plot: [76, 52],
};
/** 菜園と畑の、木枠と土の絵の鍵。作物の絵（`crop-*`）はこの上に重ねる */
export const PLOT_BED = "farm-plot-empty";

/** 町の門と城壁（飾りとして置く物）の幅と背（単位。目録 `town4.json` の world） */
export const PROP_SIZE4: Record<string, [number, number]> = {
  "city-gate": [120, 170],
  "city-wall": [160, 90],
};

/** 置き物の鍵から型（`gather-olive-ripe`・`crop-tomato-grow`・`farm-plot-empty`） */
export function gatherShape(key: string): { shape: string; ripe: boolean; food: string } {
  if (key === "farm-plot-empty") return { shape: "plot", ripe: false, food: "" };
  const m = /^crop-([a-z]+)-(ripe|grow)$/.exec(key);
  if (m) return { shape: m[1] === "tomato" || m[1] === "paprika" ? "crop" : "plot", ripe: m[2] === "ripe", food: m[1] };
  const g = /^gather-([a-z]+)-(ripe|idle)$/.exec(key);
  return { shape: g?.[1] ?? "crop", ripe: g?.[2] === "ripe", food: g?.[1] ?? "" };
}

const FOOD_COLOR: Record<string, string> = {
  tomato: "#e0442f",
  paprika: "#d9341f",
  potato: "#c89b5e",
  carrot: "#ee7d22",
  onion: "#d7a35a",
  garlic: "#f1ece0",
};

function gatherPaint(c: Ctx, W: number, H: number, key: string) {
  const { shape, ripe, food } = gatherShape(key);
  const soil = "#7a5b40";
  if (shape === "plot" || shape === "crop") {
    c.fillStyle = soil;
    c.beginPath();
    c.ellipse(W / 2, H - 8, W / 2 - 2, 8, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 3; i++) rect(c, W * 0.15 + i * W * 0.25, H - 12, W * 0.15, 2, "#5e4330");
    if (shape === "crop") {
      for (const x of [0.25, 0.5, 0.75]) {
        rect(c, W * x - 1, H * 0.2, 2, H * 0.7, "#8a6a45");
        c.fillStyle = "#4f8a46";
        c.beginPath();
        c.arc(W * x, H * 0.45, 8, 0, Math.PI * 2);
        c.fill();
        if (ripe) {
          c.fillStyle = FOOD_COLOR[food] ?? "#e0442f";
          for (const [dx, dy] of [[-4, 2], [4, 6], [0, -4]]) {
            c.beginPath();
            c.arc(W * x + dx, H * 0.45 + dy, 3.4, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    } else if (ripe) {
      for (const x of [0.25, 0.5, 0.75]) {
        c.fillStyle = "#5d9a4f";
        for (const a of [-0.5, 0, 0.5]) {
          c.beginPath();
          c.ellipse(W * x + a * 6, H - 18, 2.5, 8, a, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = FOOD_COLOR[food] ?? "#c89b5e";
        c.beginPath();
        c.arc(W * x, H - 9, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
    return;
  }
  if (shape === "olive") {
    rect(c, W * 0.46, H * 0.45, W * 0.08, H * 0.55, "#7d6a52");
    c.fillStyle = "#8aa37c";
    c.beginPath();
    c.ellipse(W / 2, H * 0.35, W * 0.45, H * 0.3, 0, 0, Math.PI * 2);
    c.fill();
    snowCap(c, W * 0.2, W * 0.8, H * 0.06, 5);
    if (ripe) {
      c.fillStyle = "#4b2b4f";
      for (let i = 0; i < 16; i++) {
        c.beginPath();
        c.arc(W * (0.15 + ((i * 37) % 70) / 100), H * (0.2 + ((i * 53) % 35) / 100), 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#e9dcc4";
      c.beginPath();
      c.ellipse(W / 2, H - 4, W * 0.45, 4, 0, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  if (shape === "hive") {
    for (const x of [0.05, 0.53]) {
      rect(c, W * x, H * 0.35, W * 0.42, H * 0.65, "#d9b26a");
      rect(c, W * x - 2, H * 0.3, W * 0.42 + 4, 5, "#8a6a45");
      rect(c, W * x + W * 0.15, H - 6, W * 0.12, 3, "#3b2c22");
      snowCap(c, W * x - 2, W * x + W * 0.44, H * 0.26, 4);
    }
    if (ripe) {
      rect(c, W * 0.6, H * 0.1, W * 0.28, H * 0.3, "#f2b23a");
      c.fillStyle = "#2f2a20";
      for (const [x, y] of [[0.2, 0.15], [0.35, 0.08], [0.9, 0.05]]) {
        c.beginPath();
        c.arc(W * x, H * y, 1.6, 0, Math.PI * 2);
        c.fill();
      }
    }
    return;
  }
  if (shape === "spice") {
    rect(c, W * 0.05, H * 0.2, W * 0.9, 3, TIMBER);
    rect(c, W * 0.05, H * 0.55, W * 0.9, 3, TIMBER);
    for (const x of [0.05, 0.93]) rect(c, W * x, H * 0.2, 3, H * 0.8, TIMBER);
    const sacks = ripe ? ["#c8361f", "#d9a03a", "#6f8a3a", "#a0522d"] : ["#cbbfa8", "#cbbfa8"];
    sacks.forEach((col, i) => {
      const x = W * (0.12 + i * 0.21);
      c.fillStyle = "#d8c9a8";
      c.beginPath();
      c.roundRect(x, H * 0.62, W * 0.18, H * 0.38, 4);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x + W * 0.09, H * 0.64, W * 0.08, 3, 0, 0, Math.PI * 2);
      c.fill();
    });
    return;
  }
  if (shape === "mill") {
    rect(c, W * 0.1, H * 0.3, W * 0.6, H * 0.7, "#c9b48f");
    for (let x = W * 0.1; x < W * 0.7; x += 6) rect(c, x, H * 0.3, 1, H * 0.7, "#a68f69");
    hipRoof(c, W * 0.08, W * 0.72, H * 0.3, H * 0.22, 4);
    door(c, W * 0.4, H, 14, H * 0.4, "#6b4a35");
    c.fillStyle = "#8c8a86";
    c.beginPath();
    c.arc(W * 0.84, H - 12, 12, 0, Math.PI * 2);
    c.fill();
    if (ripe) {
      for (const x of [0.58, 0.7]) {
        c.fillStyle = "#f3efe4";
        c.beginPath();
        c.roundRect(W * x, H - 18, 10, 18, 4);
        c.fill();
      }
    }
    return;
  }
  /* 干し棚 */
  rect(c, W * 0.08, H * 0.1, 3, H * 0.9, TIMBER);
  rect(c, W * 0.9, H * 0.1, 3, H * 0.9, TIMBER);
  rect(c, W * 0.06, H * 0.1, W * 0.88, 3, TIMBER);
  for (let i = 0; i < 6; i++) {
    const x = W * (0.16 + i * 0.13);
    rect(c, x, H * 0.12, 1, H * 0.6, "#c9b48f");
    if (ripe) {
      c.fillStyle = "#cf2a1b";
      for (let y = H * 0.18; y < H * 0.7; y += 6) {
        c.beginPath();
        c.ellipse(x, y, 2.4, 3.6, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}

/**
 * 建物・置き物を描いた canvas（足元のまん中が下のふちのまん中）。鍵が描けない物なら null。
 * @param kind 鍵（`home-old-3`・`han`・`gather-olive-ripe` など）
 * @param w 幅（単位）
 * @param h 背（単位）
 * @param tint 色の番号（一般住宅だけ）
 */
export function paintTown4(kind: string, w: number, h: number, tint = 0): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${kind}:${Math.round(w)}:${Math.round(h)}:${tint}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const pad = 8;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil((w + pad * 2) * TOWN_PX);
  cv.height = Math.ceil((h + pad) * TOWN_PX);
  const c = cv.getContext("2d");
  if (!c) return null;
  c.scale(TOWN_PX, TOWN_PX);
  c.translate(pad, pad);
  const hh = h - pad;
  const old = /^home-old-(\d)$/.exec(kind);
  const nw = /^home-new-(\d)$/.exec(kind);
  const shop = /^shop-old-(\d)$/.exec(kind);
  if (old) oldHome(c, w, hh, Number(old[1]), tint);
  else if (nw) newHome(c, w, hh, Number(nw[1]), tint);
  else if (shop) bazaarShop(c, w, hh, Number(shop[1]));
  else if (kind === "han") han(c, w, hh);
  else if (kind === "tower") tower(c, w, hh);
  else if (kind === "hammam") hammam(c, w, hh);
  else if (kind === "gazebo") gazebo(c, w, hh);
  else if (kind === "bus-terminal") terminal(c, w, hh);
  else if (kind === "tirana-block") tirana(c, w, hh);
  else if (kind === "cafe-block") shopBlock(c, w, hh, "cafe");
  else if (kind === "office-studio") shopBlock(c, w, hh, "studio");
  else if (kind === "city-gate") gate(c, w, hh);
  else if (kind === "city-wall") wall(c, w, hh);
  else if (kind.startsWith("gather-") || kind.startsWith("crop-") || kind === "farm-plot-empty") gatherPaint(c, w, hh, kind);
  else return null;
  /* 接地の影 */
  c.globalCompositeOperation = "destination-over";
  c.fillStyle = "rgba(60,70,90,0.18)";
  c.beginPath();
  c.ellipse(w / 2, hh, w * 0.55, 6, 0, 0, Math.PI * 2);
  c.fill();
  cache.set(key, cv);
  return cv;
}
