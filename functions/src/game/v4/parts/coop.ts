/**
 * **共同クエストと島の発展の部品**（段13。`docs/island-game-v4.md` 20章 V-F01-1〜V-F01-3・
 * V-F02-1〜V-F02-5、23章 V-A06-1・V-G07-1・V-G07-2・V-G03-1。#1774）。
 *
 * **操作を持たない。** 共同クエストは遊べば自然に進む数えだけで作り、届ける（納品する）操作を置かない
 * （V-F01-2）。数えるのは受け口の1か所（`engine.ts` の `act4` → `coop.ts` の `tallyOf4`）で、口
 * （`serve.ts`）が同じ取引で島の数え札に足す。スタミナを書かない・始めた1回の中の段の呼び出しも無い。
 *
 * 画面に返す欄 `coop`:
 * - `rows`・`counts`: 島の発展の板（名所・旅枠・コンロ・同時処理枠の、いまの数・次の数・次までの進み）。
 *   口が島の書類から読んだときだけ（`serve.ts` の `worldOf4`）。**人を指す字は返さない**（V-G07-1）
 * - `card`: 投げ銭のアラートに写す着せ替え（`alert4.ts` の `alertCard4`。品とペット）。写すのは
 *   キャラクターを持つ人だけで、切り替えの前は写さない（V-A06-1・VM-38）
 */

import {alertCard4} from "../alert4";
import {NEVER4, type Part4} from "../engine";

/** 共同クエストと島の発展の部品 */
export const coopPart: Part4 = {
  name: "coop",
  ops: [],
  view: (s, c) => ({
    ...(c.world.coop ?? {rows: [], plots: [], counts: null}),
    card: alertCard4(s),
  }),
  /* 島のみんなの数えは、ほかの人の遊びで増える（時刻では決まらない） */
  next: NEVER4,
};
