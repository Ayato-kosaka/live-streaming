/**
 * 島の応援の配信エフェクト（`effects.ts`）の部品。粒・光・ハート・雪・虹…を**1回だけ**描いて持ち、毎コマは
 * `drawImage` で置くだけにする（グラデーション・影・ぼかしを毎コマ作らない。重いのはそちら）。
 *
 * 部品は CSS px の `SPRITE_RES` 倍で描く。置く側（front 1.5 倍・back 1.25 倍）より細かいので、縮めて置いても粗くならない。
 * 開いたときには何も描かない（エフェクトが走り出した最初のコマで描く）。
 */

export const SPRITE_RES = 2;

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
const cache = new Map<string, HTMLCanvasElement>();

function make(key: string, w: number, h: number, draw: Draw, res = SPRITE_RES): HTMLCanvasElement {
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w * res));
  cv.height = Math.max(1, Math.ceil(h * res));
  const c = cv.getContext("2d");
  if (c) {
    c.scale(res, res);
    draw(c, w, h);
  }
  cache.set(key, cv);
  return cv;
}

/** `#RRGGBB` → `rgba(r,g,b,a)` */
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** 光の点（芯は白、まわりがその色でにじむ） */
export const glow = (color: string) =>
  make(`glow${color}`, 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.16, rgba(color, 0.95));
    g.addColorStop(0.42, rgba(color, 0.32));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });

/** 四つ角のきらめき（細い十字の光＋小さく45度の十字＋芯のにじみ） */
export const sparkle = (color: string) =>
  make(`sparkle${color}`, 64, 64, (c) => {
    const halo = c.createRadialGradient(32, 32, 0, 32, 32, 16);
    halo.addColorStop(0, rgba(color, 0.55));
    halo.addColorStop(1, rgba(color, 0));
    c.fillStyle = halo;
    c.fillRect(0, 0, 64, 64);
    const star = (r: number, rot: number, a: number) => {
      c.save();
      c.translate(32, 32);
      c.rotate(rot);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.35, rgba(color, 0.85 * a));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -r);
      c.quadraticCurveTo(0, 0, r, 0);
      c.quadraticCurveTo(0, 0, 0, r);
      c.quadraticCurveTo(0, 0, -r, 0);
      c.quadraticCurveTo(0, 0, 0, -r);
      c.fill();
      c.restore();
    };
    star(32, 0, 1);
    star(15, Math.PI / 4, 0.8);
  });

/** 五つの角の星（金の塗り・白い照り・細い縁。明るい地でも形が分かるように縁を付ける） */
export const star5 = (top: string, bottom: string) =>
  make(`star5${top}${bottom}`, 64, 64, (c) => {
    const path = () => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 11.5 : 26;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = 32 + Math.cos(a) * r;
        const y = 33 + Math.sin(a) * r;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
    };
    c.lineJoin = "round";
    c.shadowColor = rgba(top, 0.9);
    c.shadowBlur = 7;
    const g = c.createLinearGradient(0, 8, 0, 58);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    path();
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = 2.4;
    c.strokeStyle = "rgba(255,255,255,0.9)";
    path();
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.beginPath();
    c.ellipse(25, 25, 5, 3, -0.6, 0, Math.PI * 2);
    c.fill();
  });

/** ハート（ステッカー風に白い縁・照り・外のにじみ） */
export const heart = (top: string, bottom: string, halo: string) =>
  make(`heart${top}${bottom}`, 64, 64, (c) => {
    const path = () => {
      c.beginPath();
      c.moveTo(32, 55);
      c.bezierCurveTo(10, 41, 3, 27, 11, 16);
      c.bezierCurveTo(19, 6, 30, 9, 32, 20);
      c.bezierCurveTo(34, 9, 45, 6, 53, 16);
      c.bezierCurveTo(61, 27, 54, 41, 32, 55);
      c.closePath();
    };
    c.shadowColor = halo;
    c.shadowBlur = 9;
    const g = c.createLinearGradient(0, 8, 0, 56);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    c.fillStyle = g;
    path();
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = 2.6;
    c.strokeStyle = "rgba(255,255,255,0.92)";
    path();
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.78)";
    c.beginPath();
    c.ellipse(20, 20, 6, 3.6, -0.7, 0, Math.PI * 2);
    c.fill();
  });

/** 雪の結晶（6本の腕に小枝。淡い水色のにじみ） */
export const flake = () =>
  make("flake", 64, 64, (c) => {
    c.translate(32, 32);
    c.strokeStyle = "rgba(255,255,255,0.97)";
    c.lineWidth = 2.6;
    c.lineCap = "round";
    c.shadowColor = "rgba(150,205,255,0.95)";
    c.shadowBlur = 6;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -25);
      for (const d of [10, 17]) {
        const s = d === 10 ? 7 : 5;
        c.moveTo(0, -d);
        c.lineTo(-s, -d - s);
        c.moveTo(0, -d);
        c.lineTo(s, -d - s);
      }
      c.stroke();
      c.rotate(Math.PI / 3);
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(0, 0, 3, 0, Math.PI * 2);
    c.fill();
  });

/** ぼけの玉（中が平らで縁が少し明るい。奥の雪・光の精のまわり） */
export const bokeh = (color: string) =>
  make(`bokeh${color}`, 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgba(color, 0.5));
    g.addColorStop(0.68, rgba(color, 0.42));
    g.addColorStop(0.84, rgba(color, 0.62));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });

/** 流れ星の尾（右端が頭。左へ細く消える） */
export const streak = (color: string) =>
  make(`streak${color}`, 256, 16, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.65, rgba(color, 0.42));
    g.addColorStop(0.95, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.globalAlpha = 0.28;
    c.beginPath();
    c.ellipse(128, 8, 128, 7, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.ellipse(128, 8, 128, 1.7, 0, 0, Math.PI * 2);
    c.fill();
  });

/** 光の輪（後光） */
export const ring = (color: string) =>
  make(`ring${color}`, 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.6, rgba(color, 0));
    g.addColorStop(0.79, rgba(color, 0.5));
    g.addColorStop(0.85, "rgba(255,255,255,0.62)");
    g.addColorStop(0.91, rgba(color, 0.32));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

/** 後ろからの光の筋（左の真ん中が根もと。外へ広がって消える） */
export const ray = (color: string) =>
  make(
    `ray${color}`,
    256,
    64,
    (c) => {
      const g = c.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, rgba(color, 0));
      g.addColorStop(0.07, rgba(color, 0.6));
      g.addColorStop(0.45, rgba(color, 0.22));
      g.addColorStop(1, rgba(color, 0));
      c.fillStyle = g;
      for (const [w, a] of [
        [30, 0.35],
        [18, 0.6],
        [8, 1],
      ] as const) {
        c.globalAlpha = a;
        c.beginPath();
        c.moveTo(0, 32);
        c.lineTo(256, 32 - w);
        c.lineTo(256, 32 + w);
        c.closePath();
        c.fill();
      }
    },
    1
  );

/** 花びら（先に小さな切れ込み。照り付き） */
export const petal = (a: string, b: string) =>
  make(`petal${a}${b}`, 40, 26, (c) => {
    const g = c.createLinearGradient(0, 0, 40, 26);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.shadowColor = rgba(a, 0.8);
    c.shadowBlur = 4;
    c.beginPath();
    c.moveTo(3, 13);
    c.quadraticCurveTo(18, -2, 37, 9);
    c.lineTo(33, 13);
    c.lineTo(37, 17);
    c.quadraticCurveTo(18, 28, 3, 13);
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.beginPath();
    c.ellipse(16, 10, 7, 2.2, -0.2, 0, Math.PI * 2);
    c.fill();
  });

/** オーロラの幕（縦の光の筋がゆらぐ帯）。大きいので CSS px のまま（1倍）で描く。幅・高さは箱から */
export const aurora = (color: string, w: number, h: number, seed: number) =>
  make(
    `aurora${color}${Math.round(w)}x${Math.round(h)}s${seed}`,
    w,
    h,
    (c) => {
      c.globalCompositeOperation = "lighter";
      for (let x = 0; x < w; x += 3) {
        const u = x / w;
        const top = h * (0.18 + 0.12 * Math.sin(u * Math.PI * 2 * 1.3 + seed) + 0.05 * Math.sin(u * Math.PI * 2 * 3.7 + seed * 2));
        const len = h * (0.42 + 0.18 * Math.sin(u * Math.PI * 2 * 2.1 + seed * 3));
        const a = 0.16 + 0.22 * (0.5 + 0.5 * Math.sin(x * 0.11 + seed * 5)) * (0.5 + 0.5 * Math.sin(x * 0.031 + seed));
        const edge = Math.min(1, u / 0.12, (1 - u) / 0.12);
        const g = c.createLinearGradient(0, top, 0, top + len);
        g.addColorStop(0, rgba(color, 0));
        g.addColorStop(0.25, rgba(color, a * edge));
        g.addColorStop(0.55, rgba(color, a * 0.6 * edge));
        g.addColorStop(1, rgba(color, 0));
        c.fillStyle = g;
        c.fillRect(x, top, 4, len);
      }
    },
    1
  );

const RAINBOW = ["#FF4D6D", "#FF9A3C", "#FFE14D", "#5EE37A", "#4FC3FF", "#5B7CFF", "#B26BFF"];

/** 虹の半円（中心が下の真ん中）。半径と幅は CSS px。帯の縁はにじませる */
export const rainbow = (r: number, band: number) =>
  make(
    `rainbow${Math.round(r)}x${Math.round(band)}`,
    2 * r + 40,
    r + 40,
    (c, w) => {
      const cx = w / 2;
      const cy = r + 20;
      const step = band / RAINBOW.length;
      c.lineCap = "round";
      c.globalAlpha = 0.2;
      c.strokeStyle = "#ffffff";
      c.lineWidth = band * 1.7;
      c.beginPath();
      c.arc(cx, cy, r - band / 2, Math.PI, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 0.86;
      c.shadowBlur = 6;
      RAINBOW.forEach((col, i) => {
        c.shadowColor = col;
        c.strokeStyle = col;
        c.lineWidth = step + 1.2;
        c.beginPath();
        c.arc(cx, cy, r - step * (i + 0.5), Math.PI, Math.PI * 2);
        c.stroke();
      });
    },
    1.5
  );

export const RAINBOW_COLORS = RAINBOW;
