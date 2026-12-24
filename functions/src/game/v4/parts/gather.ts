/**
 * **基本採集の部品**（段3。`docs/island-game-v4.md` 6章・7章。#1764）。
 *
 * 操作は1つ: 出ている採集ポイントを1つ押して採る（`gather`。本文は `{point}` だけ）。
 * ミニゲーム・道具・耐久を持たない（V-D01-7・V-D02-1）。どの趣味が開いていなくても採れる
 * （基本採集は最初から。趣味ではない）。
 *
 * - 行動は `pick`（拾う）か `shake`（揺する・掘る）。導入クエストの「初めて拾う」「初めて揺する・掘る」と、
 *   デイリーの「素材の採集」に数える（V-D01-6）。趣味の経験値は生まない
 * - 揺する・掘るはスタミナを K-12 だけ使う。この操作は `stamina: "shake"` を書くので、受け口の見張り
 *   （`stamina.ts` の `staminaGuard`）はそれ以外の動きを断る
 * - 共同クエストの数え（V-F01-2 の「採った1回」）は、数え札を書く段で、この行動から数える
 *
 * 画面に返す欄 `gather` は、出ているポイント（場所・食材・使うスタミナ）と、戻りを待つ数だけ。
 * 出ていないポイントの場所は返さない（戻ってから出す）。
 */

import {soonest4} from "../cooldown";
import {defineOp, type Part4} from "../engine";
import {gatherView, parsePoint, pointsOf, takePoint} from "../gather";

const gatherOp = defineOp<{point: string}>({
  type: "gather",
  stamina: "shake",
  parse: (b) => typeof b.point === "string" && parsePoint(b.point) ?
    {point: b.point} : null,
  run(s, b, c) {
    const r = takePoint(s, b.point, c.world.island, c.uid, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {gathered: r},
      did: [{ev: r.kind, on: `m:${r.food}`}]};
  },
});

/** 基本採集の部品 */
export const gatherPart: Part4 = {
  name: "gather",
  ops: [gatherOp],
  view: (s, c) => gatherView(s, c.world.island, c.uid, c.now),
  /* 次に戻るポイント */
  next: (s, c) => soonest4(pointsOf(s, c.world.island, c.uid, c.now)
    .map((x) => (x.wait > 0 ? c.now + x.wait : null)), c.now),
};
