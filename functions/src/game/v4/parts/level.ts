/**
 * **島民レベルの部品**（段2。`docs/island-game-v4.md` 5.2 V-A05-2）。
 *
 * 操作は1つ: 選ぶ段で、美食家か名所写真家を選ぶ（`choose`）。券などの中間の品を使わない。
 * 選ばなかったほうは、次の解放の段で開く（`level.ts` の `syncUnlocks`）。
 *
 * 島民レベル・導入クエスト・デイリーは、どの部品の行動からも同じ受け口（`engine.ts` の
 * `credit`）で進むので、この部品は行動を出さない。
 *
 * **あとの段の担当へ: 操作の部品はこの形で作る。** `defineOp` で `type`・`parse`（形だけ）・
 * `run`（書類の写しを書き換えて `{ok, got, did}` を返す）を書き、`Part4` にまとめて
 * `parts.ts` の並びに1行足す。行動は `did.ts` の `Did4`（名前と対象。
 * 対象の書き忘れは型で落ちる）。名前は K-77 の `ev`（`pick`・`dispatch`・`receiveTrip`・
 * `cook`・`dine`・`photo` など）にそろえる。
 */

import {dayEnd4} from "../day";
import {defineOp, type Part4} from "../engine";
import {choose} from "../level";

const chooseOp = defineOp<{hobby: string}>({
  type: "choose",
  parse: (b) => typeof b.hobby === "string" && b.hobby.length <= 16 ?
    {hobby: b.hobby} : null,
  run(s, b, c) {
    const why = choose(s, b.hobby, c.world, c.now);
    return why ? {ok: false, why} : {ok: true, got: {chose: b.hobby}};
  },
});

/** 島民レベルの部品 */
export const levelPart: Part4 = {
  name: "level",
  ops: [chooseOp],
  /* 今日のデイリーは、日の切れ目で作り直す */
  next: (_s, c) => dayEnd4(c.now),
};
