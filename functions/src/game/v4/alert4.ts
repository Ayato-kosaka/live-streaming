/**
 * **配信のアラートに写す札**（段13。`docs/island-game-v4.md` 23章 V-A06-1・V-A02-4・V-C09-4、
 * 移行の文書 VM-21・R55・7章の7。#1774）。
 *
 * 図鑑の段（#1771）の `wear.set` が人ごとの書類に書いた着せ替え（`wear.item`・位置と大きさ・
 * `wear.pet`）から、キャラクターの書類に写す形を決める。**書類を読まない・書かない**（書くのは
 * `serve.ts` の `syncCard4`。本番の行き先で、キャラクターを持つ人の分だけ）。
 *
 * - 品は、手に持てる対象だけ（図鑑に自分で載せたか、いま手元に在る。`bookview.ts` の `canWear4`）。外れた品は
 *   写さない。手元から無くなって外れた取引では、`serve.ts` の `cardPut4` が同じ取引で札も外す（V-A02-3）
 * - ペットは迎えた子だけ。迎えていない子の字は写さない。ペットの趣味が閉じていれば写さない（`petShown4`）
 * - キャラクターの書類に写す欄は `wearing.item`（品の鍵・手に持つ絵・位置と大きさ）と
 *   `wearing.pet`（ペットの id）。無いときは null。**`wearing.dish` は書かない**（いまの版の
 *   アラートが読む欄。切り替えのあとにアラートが新しい2欄を読むまで、いまの絵を保つ。R55）
 */

import {canWear4, holdArt4, petShown4, turn4, type Hold4}
  from "./bookview";
import {type Json} from "./engine";
import {isObj, type Life4} from "./shape";

/** アラートに写す札（人ごとの書類から決めたもの） */
export type Card4 = {
  /** 品の鍵（付けていない・付けられない品なら null） */
  item: string | null;
  /** 手に持つ絵（品が null なら null） */
  hold: Hold4 | null;
  /** 連れているペット（迎えた子だけ） */
  pet: string | null;
  x: number;
  y: number;
  s: number;
  r?: number;
  f?: boolean;
};

/**
 * **アラートに写す札。** 人ごとの書類の着せ替えから、写してよいものだけを残す。
 * @param {Life4} s 人ごとの書類
 * @return {Card4} 札
 */
export function alertCard4(s: Life4): Card4 {
  const w = s.wear ?? {item: null, pet: null, x: 0, y: 0, s: 0};
  const item = typeof w.item === "string" && canWear4(s, w.item) ?
    w.item : null;
  const pet = petShown4(s, w.pet) ? w.pet as string : null;
  return {item, hold: item ? holdArt4(item) : null, pet,
    x: w.x, y: w.y, s: w.s, ...turn4(w)};
}

/** キャラクターの書類の `wearing.item` に写す形 */
export type CardItem4 = {
  key: string;
  hold: Hold4;
  x: number;
  y: number;
  s: number;
  /** 傾き（度）と左右の反転（傾けず返さないなら欄が無い） */
  r?: number;
  f?: boolean;
  at: string;
  by: string;
};

/** キャラクターの書類に書くもの（`update` の点つきの欄） */
export type CardPatch4 = {
  "wearing.item": CardItem4 | null;
  "wearing.pet": string | null;
  updatedAt: string;
};

/**
 * キャラクターの書類に写すかを決める。**品・位置・大きさ・向き・ペットが同じなら書かない**（写した時刻と
 * 写した人は比べない）。`wearing.dish` には触らない（R55）。
 * @param {Json} had キャラクターの書類
 * @param {Life4} s 本人の人ごとの書類
 * @param {string} uid 写す人
 * @param {string} at 写す時刻（ISO の字）
 * @return {CardPatch4 | null} 書くもの（変わらなければ null）
 */
export function planCard4(
  had: Json,
  s: Life4,
  uid: string,
  at: string,
): CardPatch4 | null {
  const card = alertCard4(s);
  const w = isObj(had.wearing) ? had.wearing : {};
  const was = isObj(w.item) ? w.item : null;
  const item: CardItem4 | null = card.item && card.hold ?
    {key: card.item, hold: card.hold, x: card.x, y: card.y, s: card.s,
      ...turn4(card), at, by: uid} : null;
  const sameItem = item === null ? was === null :
    was !== null && was.key === item.key && was.x === item.x &&
    was.y === item.y && was.s === item.s &&
    (was.r ?? 0) === (item.r ?? 0) && (was.f === true) === !!item.f;
  const samePet = (typeof w.pet === "string" ? w.pet : null) === card.pet;
  if (sameItem && samePet) return null;
  return {"wearing.item": item, "wearing.pet": card.pet, updatedAt: at};
}
