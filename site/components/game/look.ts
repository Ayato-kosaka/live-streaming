/**
 * **遊ぶ人の姿。**（`docs/island-game.md` G-28、決定の記録 0051 決定2）
 *
 * - 描いたキャラクターを持っている人 … その絵で歩く。引くのは `/me` と同じ口
 *   （`getMyWardrobe` が本人のキャラクターを引き当てる。絵は島と同じ `charImg`）。
 *   持たせた料理を重ねられるのは、この人たちだけ（`lib/held.ts`）
 * - 持っていない人・ログインしていない人 … いまの表紙の島と同じく、**あやとの決まった姿**で歩く。
 *   選ぶ板は作らない（キャラクターは投げ銭のお礼なので、遊びのために配らない）
 */

import { charBox, charPlace } from "@/content/characterBox";
import { charImg } from "@/lib/charImg";

export type Look = { kind: "char"; id: string } | { kind: "ayato" };

/** 島に立てる絵1枚の姿。`h` は絵の枠の背（ワールド単位）、`foot` は足元が枠のどこか（0〜1） */
export type Figure = { kind: "char"; src: string; foot: readonly [number, number]; h: number; ar: number } | { kind: "ayato" };

/** キャラクターの「描かれた部分」の大きさ（ワールド単位。`charPlace` の figure）。あやとの背 60 と並ぶ大きさ */
const CHAR_FIGURE = 46;

export function figureOf(look: Look): Figure {
  if (look.kind === "ayato") return { kind: "ayato" };
  const p = charPlace(look.id, CHAR_FIGURE);
  const ar = charBox(look.id)[4] || 1;
  return { kind: "char", src: charImg(look.id, 256), foot: [-p.x / p.w, -p.y / p.h], h: p.h, ar };
}

export const lookKey = (look: Look) => (look.kind === "char" ? `char:${look.id}` : "ayato");
