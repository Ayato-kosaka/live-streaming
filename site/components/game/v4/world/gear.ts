/**
 * **手の物・椅子・頭の上の印を描く。** 絵を1枚も読まない（読めるまで手が空かない）。線と面だけで、島の絵と同じ太い茶のふち。
 * 原点は握る所。向いている側が +x（左を向いたら、入れ物ごと裏返す）。長さは島の単位（主人公の背が 60）
 */

import type { Graphics } from "pixi.js";
import type { Hold4 } from "./stage";

const INK = 0x4a2f1b;
const HAND = 0xffd9b8;

const fist = (g: Graphics, x: number, y: number, r = 4) => g.circle(x, y, r).fill(HAND).stroke({ color: INK, width: 1.4 });

/** 載せる絵の置き場（握る所から）と背。`w` は幅の上限（皿は、両手のあいだに渡る幅にそろえる） */
export const LOAD4: Readonly<Record<Hold4, { x: number; y: number; h: number; w?: number } | null>> = {
  pan: { x: 21, y: -4, h: 15 },
  turner: { x: 25, y: -5, h: 13 },
  camera: null,
  plate: { x: 0, y: 1.5, h: 32, w: 38 },
  broom: null,
};

/** 肩を落とした手（両手を体の前に下げる）に渡る皿の幅 */
export const LOW_PLATE = 25;

/**
 * @param bare 手を描かない（姿の絵に、手が描いてある）
 * @param laden 載せる絵が在る。料理の絵は皿ごと描いてあるので、`plate` の空の皿は描かない（描くと、皿の下にもう1枚の皿が見えた）
 * @param reach 皿を持つ両手の、まん中からの離れ
 */
export function drawGear(g: Graphics, k: Hold4, bare = false, laden = false, reach = 13.4): void {
  g.clear();
  const hand = (...a: [Graphics, number, number, number?]) => void (bare || fist(...a));
  switch (k) {
    case "pan":
      /* 柄 → 縁 → 中 */
      g.roundRect(-3, -2.4, 14, 4.8, 2.4).fill(0x9a5b2c).stroke({ color: INK, width: 1.6 });
      g.ellipse(22, 1.5, 15, 6.6).fill(0x2f343d).stroke({ color: 0x1c2027, width: 1.8 });
      g.ellipse(22, -1, 15, 5.6).fill(0x59616f).stroke({ color: 0x1c2027, width: 1.6 });
      g.ellipse(22, -0.6, 11.4, 3.8).fill(0x3b424d);
      hand(g, 1, 0);
      return;
    case "turner":
      g.roundRect(-3, -1.9, 21, 3.8, 1.9).fill(0x9a5b2c).stroke({ color: INK, width: 1.4 });
      g.poly([17, -3, 31, -7, 33, 6, 17, 3]).fill(0xe3e8ee).stroke({ color: 0x4b5563, width: 1.6, join: "round" });
      for (const x of [22, 25.5, 29]) g.moveTo(x, -2.6).lineTo(x + 0.6, 2.8).stroke({ color: 0x7a8594, width: 1.3 });
      hand(g, 1, 0);
      return;
    case "camera":
      g.roundRect(-9, -8, 20, 15, 3.4).fill(0x3a4150).stroke({ color: 0x1c2027, width: 1.6 });
      g.roundRect(-9, -8, 20, 4.6, 2.4).fill(0xc9d0da);
      g.roundRect(-3, -11.4, 8, 4.4, 1.8).fill(0xc9d0da).stroke({ color: 0x1c2027, width: 1.3 });
      /* 前へ突き出すレンズ */
      g.roundRect(8, -5.6, 9, 11, 2.6).fill(0x232833).stroke({ color: 0x1c2027, width: 1.4 });
      g.ellipse(17, 0, 2.4, 5).fill(0x8fd3ff).stroke({ color: 0x1c2027, width: 1.2 });
      hand(g, -4, 6.4);
      hand(g, 7.4, 7.4, 3.6);
      return;
    case "plate":
      if (!laden) {
        g.ellipse(0, 2.4, 17, 5.6).fill(0xd8cbb4).stroke({ color: INK, width: 1.4 });
        g.ellipse(0, 0, 17, 5.4).fill(0xfffdf6).stroke({ color: INK, width: 1.5 });
        g.ellipse(0, 0, 11.4, 3.2).fill(0xf0e7d6);
      }
      hand(g, -reach, laden ? -1.5 : 3.6, 3.6);
      hand(g, reach, laden ? -1.5 : 3.6, 3.6);
      return;
    case "broom":
      g.roundRect(-2, -26, 4, 42, 2).fill(0xb97a3c).stroke({ color: INK, width: 1.4 });
      g.poly([-5, 14, 5, 14, 10, 27, -10, 27]).fill(0xf0c862).stroke({ color: INK, width: 1.6, join: "round" });
      for (const x of [-5, 0, 5]) g.moveTo(x * 0.5, 17).lineTo(x, 26).stroke({ color: 0xb98520, width: 1.2 });
      hand(g, 0, -9);
      hand(g, 0, 3);
  }
}

/**
 * 椅子。背もたれは体の後ろ、座る面と前の脚は**体の手前**（姿は1枚の立ち絵なので、椅子をぜんぶ後ろに置くと、椅子の上に
 * 立って見えた。座る面を腿の前に通すと、下に足がのぞいて、腰かけて見える）。背もたれは、向いている側の反対
 */
export function drawSeat(back: Graphics, front: Graphics): void {
  back.clear();
  front.clear();
  for (const x of [-19, -9]) back.roundRect(x - 2, -48, 4, 50, 2).fill(0x8a5a2b).stroke({ color: INK, width: 1.4 });
  for (const y of [-45, -34]) back.roundRect(-21, y, 14, 6, 2.6).fill(0xc98a3c).stroke({ color: INK, width: 1.4 });
  for (const x of [-15, 14]) front.roundRect(x - 2.2, -11, 4.4, 13, 1.8).fill(0x8a5a2b).stroke({ color: INK, width: 1.4 });
  front.roundRect(-19, -13.5, 37, 5.4, 2.4).fill(0xb9793a).stroke({ color: INK, width: 1.5 });
  front.roundRect(-18, -18.5, 35, 7, 3.4).fill(0xe5574d).stroke({ color: INK, width: 1.6 });
  front.roundRect(-14, -17.4, 27, 2, 1).fill({ color: 0xffa79b, alpha: 0.8 });
}

/**
 * 頭の上の印。`v` は強さ、`t` は秒。
 * `spark` は開く光の線・`sweat` は飛ぶ汗・`gloom` は垂れる線
 */
export function drawMark(g: Graphics, k: "spark" | "sweat" | "gloom", v: number, t: number, h: number): void {
  g.clear();
  if (v <= 0.02) return;
  g.alpha = v;
  if (k === "spark") {
    for (const a of [-2.35, -Math.PI / 2, -0.79]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r0 = 7 + 3 * v;
      const r1 = r0 + 9 * v;
      const y = -h - 2;
      g.moveTo(c * r0, y + s * r0).lineTo(c * r1, y + s * r1).stroke({ color: INK, width: 5.4, cap: "round" });
      g.moveTo(c * r0, y + s * r0).lineTo(c * r1, y + s * r1).stroke({ color: 0xffd34d, width: 3.2, cap: "round" });
    }
    return;
  }
  if (k === "sweat") {
    for (let i = 0; i < 4; i++) {
      const p = (t * 1.7 + i / 4) % 1;
      const side = i % 2 ? 1 : -1;
      const x = side * (15 + p * 15);
      const y = -h * 0.86 - Math.sin(p * Math.PI) * 13 + p * 9;
      const r = 3.2 * (1 - p * 0.4);
      g.moveTo(x, y - r * 2).quadraticCurveTo(x + r * 1.5, y, x, y + r).quadraticCurveTo(x - r * 1.5, y, x, y - r * 2);
      g.fill({ color: 0x8fd8ff }).stroke({ color: 0x2f7ea8, width: 1.2 });
    }
    return;
  }
  for (let i = 0; i < 3; i++) {
    const x = -9 + i * 9;
    g.moveTo(x, -h - 12).lineTo(x, -h - 12 + 9 + (i === 1 ? 4 : 0)).stroke({ color: 0x5a6480, width: 2.6, cap: "round" });
  }
}
