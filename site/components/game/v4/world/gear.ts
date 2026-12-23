/**
 * **手の物・椅子・頭の上の印を描く。** 絵を1枚も読まない（読めるまで手が空かない）。線と面だけで、島の絵と同じ太い茶のふち。
 * 原点は握る所。向いている側が +x（左を向いたら、入れ物ごと裏返す）。長さは島の単位（主人公の背が 60）
 */

import type { Graphics } from "pixi.js";
import type { Hold4 } from "./stage";

const INK = 0x4a2f1b;
const HAND = 0xffd9b8;

const hand = (g: Graphics, x: number, y: number, r = 4) => g.circle(x, y, r).fill(HAND).stroke({ color: INK, width: 1.4 });

/** 載せる絵の置き場（握る所から）と背 */
export const LOAD4: Readonly<Record<Hold4, { x: number; y: number; h: number } | null>> = {
  pan: { x: 21, y: -4, h: 15 },
  turner: { x: 25, y: -5, h: 13 },
  camera: null,
  plate: { x: 0, y: -3, h: 24 },
  broom: null,
};

export function drawGear(g: Graphics, k: Hold4): void {
  g.clear();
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
      g.ellipse(0, 2.4, 17, 5.6).fill(0xd8cbb4).stroke({ color: INK, width: 1.4 });
      g.ellipse(0, 0, 17, 5.4).fill(0xfffdf6).stroke({ color: INK, width: 1.5 });
      g.ellipse(0, 0, 11.4, 3.2).fill(0xf0e7d6);
      hand(g, -13.4, 3.6, 3.6);
      hand(g, 13.4, 3.6, 3.6);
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
 * 椅子と、座った脚。**体の手前に描く**（姿は1枚の立ち絵なので、後ろに椅子を置くと、椅子の上に立って見えた）。
 * 樽の腰掛けが立ち絵の脚を隠し、前へ折った膝を描く。向いている側が +x
 * @param stool 腰掛けも描くか（置き物の椅子に座るときは、膝だけ）
 */
export function drawSeat(g: Graphics, stool: boolean): void {
  g.clear();
  if (stool) {
    g.poly([-16, -15, 16, -15, 14, 2, -14, 2]).fill(0xb9793a).stroke({ color: INK, width: 1.8, join: "round" });
    for (const x of [-7, 0, 7]) g.moveTo(x, -13).lineTo(x * 0.9, 1).stroke({ color: 0x8a5a2b, width: 1.1 });
    g.rect(-15, -8, 30, 3).fill(0x7c8694);
    g.ellipse(0, -16, 17.5, 5.6).fill(0xe5574d).stroke({ color: INK, width: 1.7 });
    g.ellipse(-2, -17.4, 12, 2.6).fill({ color: 0xff8d7f, alpha: 0.8 });
  }
  /* 膝 → すね → 靴（手前と奥の2本） */
  for (const [x, y, c] of [[-3, -1.5, 0x23232c], [2, 0, 0x33333f]] as const) {
    g.moveTo(x - 3, -19 + y).quadraticCurveTo(x + 14, -21 + y, x + 14, -8 + y).stroke({ color: INK, width: 10, cap: "round", join: "round" });
    g.moveTo(x - 3, -19 + y).quadraticCurveTo(x + 14, -21 + y, x + 14, -8 + y).stroke({ color: c, width: 7.4, cap: "round", join: "round" });
    g.ellipse(x + 17, -4 + y, 6.4, 3.8).fill(0xfffdf6).stroke({ color: INK, width: 1.5 });
  }
}

/** 頭を抱える手（`w` は姿の横幅・`h` は背） */
export function drawHands(g: Graphics, w: number, h: number): void {
  g.clear();
  const x = Math.min(15, w * 0.36);
  hand(g, -x, -h * 0.83, 5);
  hand(g, x, -h * 0.83, 5);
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
