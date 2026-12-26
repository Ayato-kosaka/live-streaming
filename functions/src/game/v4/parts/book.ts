/**
 * **図鑑と着せ替えの部品**（段10。`docs/island-game-v4.md` 17章 V-E03-1〜V-E03-6・
 * V-A02-1〜V-A02-4、22章 V-H03-1〜V-H03-5。#1771）。
 *
 * 操作は1つ。**スタミナを書かない**（着せ替えはスタミナを使わない。V-D03-3）・始めた1回の中の段の
 * 呼び出しでない（`inPlay` を付けない）・行動を出さない（図鑑の報酬は K-55 の上乗せと着せ替えだけ。
 * V-E03-6。付け替えで導入クエスト・デイリー・島民経験値は進まない）。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `wear.set` | `{item, pet, x?, y?, s?, r?, f?}` | 品1枠とペット1枠を付け替える |
 * | | | （`null` で外す） |
 * | | | 位置と大きさは、いまの決まり `WEAR_RANGE` の中だけ（送らなければ、いまのまま） |
 * | | | 傾き `r` は `WEAR_TILT` の中の度、左右の反転 `f` は真偽（同じく送ったときだけ） |
 *
 * - 品は、図鑑に自分で載せたか、いま手元に1つ以上在る対象（市場で買った品を含む。`book.ts` の `mayHold4`）のうち、
 *   手に持つ絵を持つもの（料理・外食の料理・珍品・名所の写真。`bookview.ts` の `holdArt4`）。どちらでもなければ
 *   `not-dex`、絵が無ければ `no-art` で断る（V-A02-2・決定の記録 0141）
 * - ペットは迎えた子だけ（`no-pet`）。キャラクターの有無で変えない（V-A02-4。口はキャラクターを読まない）
 * - 図鑑に載っている品は、図鑑の記録から描くので、品を売っても食べても外れない。買っただけの品は、手元から
 *   無くなったら外れる（V-A02-3。外すのは `engine.ts` の1か所。ここでは書かない）
 * - 付けた品をキャラクターの札（アラート・住人）へ写す口は、いまの版の `wardrobe.ts`。料理のほかの対象を
 *   受けるように直すのは、切り替えの PR（移行の文書 表2-15）
 *
 * 画面に返す欄 `book`（`bookview.ts` の `bookView4`）は、5つの部の並び（影絵と分母）・全体の数・着せ替え。
 */

import {WEAR_RANGE, WEAR_TILT} from "../../rules.gen";
import {bookView4, wearView4, canWear4, holdArt4, petShown4, turn4}
  from "../bookview";
import {bookKind4, mayHold4} from "../book";
import {isPet} from "../catalog";
import {NEVER4, defineOp, type Part4} from "../engine";

/** 着せ替えの本文（位置と大きさは送ったときだけ変える） */
type WearBody = {
  item: string | null;
  pet: string | null;
  x?: number;
  y?: number;
  s?: number;
  r?: number;
  f?: boolean;
};

/**
 * 範囲の中の数か（送らなければ通す）。
 * @param {unknown} v 値
 * @param {number[]} r 範囲（下・上）
 * @return {boolean} 通すか
 */
function within(v: unknown, r: readonly number[]): boolean {
  return v === undefined ||
    (typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1]);
}

const wearOp = defineOp<WearBody>({
  type: "wear.set",
  parse(b) {
    const item = b.item ?? null;
    const pet = b.pet ?? null;
    if (item !== null &&
      !(typeof item === "string" && bookKind4(item)?.wear)) return null;
    if (pet !== null && !(typeof pet === "string" && isPet(pet))) return null;
    if (!within(b.x, WEAR_RANGE.x) || !within(b.y, WEAR_RANGE.y) ||
      !within(b.s, WEAR_RANGE.s) || !within(b.r, WEAR_TILT)) return null;
    if (b.f !== undefined && typeof b.f !== "boolean") return null;
    return {item, pet,
      ...(b.x !== undefined ? {x: b.x as number} : {}),
      ...(b.y !== undefined ? {y: b.y as number} : {}),
      ...(b.s !== undefined ? {s: b.s as number} : {}),
      ...(b.r !== undefined ? {r: b.r as number} : {}),
      ...(b.f !== undefined ? {f: b.f as boolean} : {})};
  },
  run(s, b) {
    if (b.item !== null) {
      if (!mayHold4(s, b.item)) return {ok: false, why: "not-dex"};
      if (!holdArt4(b.item) || !canWear4(s, b.item)) {
        return {ok: false, why: "no-art"};
      }
    }
    if (b.pet !== null && !petShown4(s, b.pet)) {
      return {ok: false, why: "no-pet"};
    }
    const w = s.wear;
    // ペットの趣味が閉じているあいだは、連れていた子の字を消さずに残す（開けば戻る。V-C09-5 の改め）
    const pet = s.hobbies?.pet ? b.pet : (w?.pet ?? null);
    s.wear = {item: b.item, pet, x: b.x ?? w.x, y: b.y ?? w.y,
      s: b.s ?? w.s};
    Object.assign(s.wear, turn4({r: b.r ?? w.r, f: b.f ?? w.f}));
    return {ok: true, got: {wear: wearView4(s)}};
  },
});

/** 図鑑と着せ替えの部品 */
export const bookPart: Part4 = {
  name: "book",
  ops: [wearOp],
  view: (s, c) => bookView4(s, c.world),
  /* 図鑑と着せ替えは、操作だけで替わる */
  next: NEVER4,
};
