/**
 * **ショート編集所の部品**（段8。`docs/island-game-v4.md` 14章 V-B08-1〜V-B08-10・
 * V-F03-1・V-F03-2、23章 V-A06-4。#1769）。中身は `studio.ts`。
 *
 * 操作は3つ（どれも1操作1取引で、同じ番号の2度目は受け口が前の結果を返す）。
 *
 * - `edit.add`（`{items: {<素材の鍵>: <数>}}`）: 素材をまとめて予約の列に入れる（持ち物から出る）。
 *   空いた同時処理枠へすぐ入る。K-42 を超える・持っていない・素材でないなら、何も変えずに断る。行動 `enqueue`
 * - `edit.back`（`{key, n}`）: まだ始まっていない分を列から外して持ち物に戻す。始まったものは戻さない（`started`）
 * - `edit.take`（`{}`）: できた分をまとめてコインに換える。できた1本ごとに行動 `receiveEdit`
 *   （デイリーの「編集を受け取る」・導入クエスト・島の数え `edit` の「できたショート1本」）
 *
 * - **送るのは素材の鍵と数だけ。** 始める時刻・終わる時刻・報酬・付せんの特典の件数は、サーバーの時計と
 *   書類と K から決める（端末は名乗れない）
 * - 趣味にしない（V-B08-1）ので、どの操作も `hobby` を書かない（素材は美食家か名所写真家を開いた人だけが持つ）。
 *   スタミナに触らない（V-D03-3）。始めた1回の中の段の呼び出しでもない（`inPlay` を書かない）
 * - 取引の頭（`settle`）で列を進める: ログアウト中に終わった分をできた分へ移し、その終わる時刻に次を入れる
 *   （V-B08-4）。付せんの印を特典に換えて使う（V-A06-4）
 *
 * 画面に返す欄 `edit`（`studio.ts` の `editView`）。
 */

import {soonest4} from "../cooldown";
import {dayEnd4} from "../day";
import {defineOp, type Part4} from "../engine";
import {K} from "../k.gen";
import {
  addEdit,
  backEdit,
  busyLanes,
  editView,
  isMediaKey4,
  lanesOf,
  settleEdit,
  takeEdit,
} from "../studio";
import {sourceOf4} from "../did";
import {isObj} from "../shape";

/** 1回の `edit.add` で受ける鍵の種類の数の上限（本文の大きさの守り） */
const ADD_KEYS = 64;

/**
 * 数の形（1〜K-42 の整数）。
 * @param {unknown} n 数
 * @return {boolean} 形が合うか
 */
function countOk(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 &&
    n <= K["K-42"];
}

const addOp = defineOp<{items: [string, number][]}>({
  type: "edit.add",
  parse: (b) => {
    if (!isObj(b.items)) return null;
    const items = Object.entries(b.items);
    if (!items.length || items.length > ADD_KEYS) return null;
    for (const [key, n] of items) {
      if (!isMediaKey4(key) || !countOk(n)) return null;
    }
    return {items: items as [string, number][]};
  },
  run(s, b, c) {
    const r = addEdit(s, b.items, lanesOf(c.world), c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {edit: {added: r.n}},
      did: b.items.map(([key]) => ({ev: "enqueue", on: sourceOf4(key)}))};
  },
});

const backOp = defineOp<{key: string; n: number}>({
  type: "edit.back",
  parse: (b) => {
    const key = b.key;
    if (typeof key !== "string" || !isMediaKey4(key) || !countOk(b.n)) {
      return null;
    }
    return {key, n: b.n};
  },
  run(s, b, c) {
    const r = backEdit(s, b.key, b.n, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {edit: {back: r.n}}};
  },
});

const takeOp = defineOp<Record<string, never>>({
  type: "edit.take",
  parse: () => ({}),
  run(s) {
    const r = takeEdit(s);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {edit: {taken: r}},
      did: r.items.flatMap((x) => Array.from({length: x.n},
        () => ({ev: "receiveEdit", on: sourceOf4(x.key)} as const)))};
  },
});

/** ショート編集所の部品 */
export const studioPart: Part4 = {
  name: "edit",
  ops: [addOp, backOp, takeOp],
  settle: (s, now, world) => settleEdit(s, lanesOf(world), now),
  view: (s, c) => editView(s, c.world, c.now),
  /* 次に仕上がる1本・日の切れ目（付箋の特典の、今日の数） */
  next: (s, c) => soonest4([...busyLanes(s.edit).map(([, l]) => l.endsAt),
    dayEnd4(c.now)], c.now),
};
