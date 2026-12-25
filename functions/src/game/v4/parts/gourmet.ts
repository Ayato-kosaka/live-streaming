/**
 * **美食家の部品**（段6。`docs/island-game-v4.md` 12章。#1767）。
 *
 * 操作は3つ（V-X08-2: 始める・段ごとに送る・終える。どれも1操作1取引で、同じ番号の2度目は受け口が前の結果を返す）。
 *
 * - `gourmet.enter`（`{street, seat, dish?, at?}`）: 空きのある店に入る。スタミナ K-12 `dine` を
 *   1度だけ払い、席を使う。終えていない1回があれば、その続き
 * - `gourmet.answer`（`{i, picked}`）: 1問に、選んだ項目の番号だけを送る。判定はサーバー（V-C05-11）
 * - `gourmet.finish`（`{}`）: 星を決めて、動画素材・図鑑・経験値を付ける。行動 `dine` を出す
 *
 * - どの操作も美食家が開いていなければ `locked`（受け口が断る）。スタミナに触るのは `gourmet.enter` だけで、
 *   `stamina: "dine"` を書く（受け口の見張りが、それ以外の動きを断る）
 * - 行動 `dine` は**食事を終えたとき**に出す（導入クエストの「選んだ趣味を遊ぶ」とデイリーの「店で食べる」。
 *   V-C10-4「食事を終えた」）。入っただけ・答えただけでは数えない
 * - 島の数え（V-F01-2 の `dine`「終えた外食」）は、数え札を書く段で、この行動から数える（段3の採集と同じ）
 * - 答える・終えるは始めた1回の中の段の呼び出し（`inPlay`）。1日の枠は `game4-act` でなく `game4-play`
 *   （K-63 × `PLAY_CALLS`）で数える（V-X08-2。段5と同じ）。1回の呼び出しは K-34 の問題数 + 1 で、
 *   `PLAY_CALLS` に収まる。入店は始める呼び出しなので `game4-act`
 *
 * 取引の頭（`settle`）で、空いた席に出ている料理を書類に決める（`holdSeats4`。V-C04-3）。
 *
 * 画面に返す欄 `gourmet`（`gourmet.ts` の `gourmetView`）は、飲食店街の席（空きあり・準備中）と、遊んでいる1回の
 * いまの問い。正しい項目は、判定の済んだ問いの分だけ。
 */

import {soonest4} from "../cooldown";
import {defineOp, type Part4} from "../engine";
import {
  STREETS4,
  answerQ,
  backAtOf,
  enterShop,
  finishMeal,
  gourmetView,
  holdSeats4,
  seatCount,
  seatTimes,
  streetsOf4,
  type EnterReq,
} from "../gourmet";

const enterOp = defineOp<EnterReq>({
  type: "gourmet.enter",
  hobby: "gourmet",
  stamina: "dine",
  parse: (b) => {
    const seat = b.seat;
    if (typeof b.street !== "string" ||
      !STREETS4.some((x) => x.id === b.street) ||
      typeof seat !== "number" || !Number.isInteger(seat) || seat < 0 ||
      seat >= seatCount()) {
      return null;
    }
    if (b.dish !== undefined &&
      (typeof b.dish !== "string" || b.dish.length > 40)) {
      return null;
    }
    if (b.at !== undefined &&
      (typeof b.at !== "string" || b.at.length > 40)) {
      return null;
    }
    return {street: b.street, seat,
      ...(typeof b.dish === "string" ? {dish: b.dish} : {}),
      ...(typeof b.at === "string" ? {at: b.at} : {})};
  },
  run(s, b, c) {
    const r = enterShop(s, b, c.world.island, c.uid, c.now, c.seed, c.op);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {entered: {resumed: r.resumed, id: r.play.id}}};
  },
});

const answerOp = defineOp<{i: number; picked: number[]}>({
  type: "gourmet.answer",
  hobby: "gourmet",
  inPlay: true,
  parse: (b) => {
    const i = b.i;
    const picked = b.picked;
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i > 31 ||
      !Array.isArray(picked) || picked.length > 16 ||
      !picked.every((x) => typeof x === "number" && Number.isInteger(x))) {
      return null;
    }
    return {i, picked: picked as number[]};
  },
  run(s, b, c) {
    const r = answerQ(s, b.i, b.picked, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {answered: {i: r.step.i,
      pts: Number(r.step.judge) || 0, already: r.already}}};
  },
});

const finishOp = defineOp<Record<string, never>>({
  type: "gourmet.finish",
  hobby: "gourmet",
  inPlay: true,
  parse: () => ({}),
  run(s, _b, c) {
    const r = finishMeal(s, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {dined: r},
      did: [{ev: "dine", on: `o:${r.dish}`}]};
  },
});

/** 美食家の部品 */
export const gourmetPart: Part4 = {
  name: "gourmet",
  ops: [enterOp, answerOp, finishOp],
  /* 席に出ている料理を、操作が書類を動かす前に決める（食べ終える・レベルが上がる、で見えている店を替えない） */
  settle: (s, now, world) => holdSeats4(s, world.island, s.uid, now),
  view: (s, c) => gourmetView(s, c.world.island, c.uid, c.now),
  /* 次に空く席 */
  next: (s, c) => s.hobbies?.gourmet ?
    soonest4(streetsOf4(c.world.island).flatMap((st) =>
      seatTimes(s.local?.[c.world.island], st.id).map(backAtOf)), c.now) : null,
};
