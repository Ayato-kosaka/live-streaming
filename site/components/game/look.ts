/**
 * **遊ぶ人の姿。** 島を歩くのは、あやとではなく遊んでいる本人。
 *
 * - キャラクターの絵を持っている人 … その絵で歩く。引くのは `/me` と同じ口
 *   （`getMyWardrobe` が本人のキャラクターを引き当てる。絵は島と同じ `charImg`）
 * - 持っていない人 … 旅人4人（仮の絵）から1人を選ぶ。**選んだのはこの端末にだけ残す**
 *   （V1 ではほかの人の姿は見えないので、口に預ける理由がない。#1632 Q2 で変わるかもしれない）
 *
 * 持たせた料理は、どちらの姿にも同じ決まりで重ねる（`lib/held.ts`。枠は絵1枚ぶん）。
 */

import { charBox, charPlace } from "@/content/characterBox";
import { charImg } from "@/lib/charImg";
import { K_TRAVELER, TRAVELERS } from "./art";

export type Look = { kind: "char"; id: string } | { kind: "traveler"; n: number };

/** 島に立てる姿1つ。`h` は絵の枠の背（ワールド単位）、`foot` は足元が枠のどこか（0〜1） */
export type Figure = { src: string; foot: readonly [number, number]; h: number; ar: number };

const KEY = "island-game:look";

/** 選んだ旅人（1〜4）。選んでいなければ null */
export function readTraveler(): number | null {
  try {
    const n = Number(window.localStorage.getItem(KEY));
    return TRAVELERS.some((t) => t.n === n) ? n : null;
  } catch {
    return null;
  }
}

export function saveTraveler(n: number) {
  try {
    window.localStorage.setItem(KEY, String(n));
  } catch {
    /* 残せない端末でも、この回は選んだ姿で歩ける */
  }
}

/** キャラクターの「描かれた部分」の大きさ（ワールド単位。`charPlace` の figure）。旅人の背 60 と並ぶ大きさ */
const CHAR_FIGURE = 46;

export function figureOf(look: Look): Figure {
  if (look.kind === "char") {
    const p = charPlace(look.id, CHAR_FIGURE);
    const ar = charBox(look.id)[4] || 1;
    return { src: charImg(look.id, 256), foot: [-p.x / p.w, -p.y / p.h], h: p.h, ar };
  }
  const t = TRAVELERS.find((x) => x.n === look.n) ?? TRAVELERS[0];
  return { src: t.src, foot: t.foot, h: t.h * K_TRAVELER, ar: t.w / t.h };
}

export const lookKey = (look: Look) => (look.kind === "char" ? `char:${look.id}` : `traveler:${look.n}`);
