/**
 * **美食家の部品**（段6。`docs/island-game-v4.md` 12章。#1767）。
 *
 * 食事の操作は3つ（V-X08-2: 始める・段ごとに送る・終える。どれも1操作1取引で、同じ番号の2度目は、受け口が
 * 前の結果を返す）。
 *
 * - `gourmet.enter`（`{street, eat}`）: 扉の前に立った店に入る。スタミナ K-12 `dine` を1度だけ払い、
 *   その出現で食べたことにする。終えていない1回があれば、その続き。前の画面は `{street, seat, dish?, at?}` を送る
 *   （`gourmet.ts` の `pickEat`）
 * - `gourmet.answer`（`{i, picked}`）: 1問に、選んだ項目の番号だけを送る。判定はサーバー（V-C05-11）
 * - `gourmet.finish`（`{}`）: 星を決めて、動画素材・図鑑・経験値を付ける。行動 `dine` を出す
 *
 * 食事のほかの操作は2つ。どちらもスタミナに触らない。
 *
 * - `gourmet.peek`（`{street, eat}`）: 開いている店をのぞき、料理を「見かけた」と控える（V-C04-13）
 * - `gourmet.call`（`{street}`）: なに食べよが効いているとき、静かな通りの次の1軒を早く開ける（V-D04-4）
 *
 * どの操作も、いま歩いている通り `street` を送る。出現の通りと食い違えば、閉まっていたときと同じに断る（V-C04-11）。
 *
 * - どの操作も美食家が開いていなければ `locked`（受け口が断る）。スタミナに触るのは `gourmet.enter` だけで、
 *   `stamina: "dine"` を書く（受け口の見張りが、それ以外の動きを断る）
 * - 行動 `dine` は**食事を終えたとき**に出す（導入クエストの「選んだ趣味を遊ぶ」とデイリーの「店で食べる」。
 *   V-C10-4「食事を終えた」）。入っただけ・答えただけ・のぞいただけでは数えない
 * - 島の数え（V-F01-2 の `dine`「終えた外食」）は、数え札を書く段で、この行動から数える（段3の採集と同じ）
 * - 答える・終えるは始めた1回の中の段の呼び出し（`inPlay`）。1日の枠は `game4-act` でなく `game4-play`
 *   （K-63 × `PLAY_CALLS`）で数える（V-X08-2。段5と同じ）。1回の呼び出しは K-34 の問題数 + 1 で、
 *   `PLAY_CALLS` に収まる。ほかの3つは `game4-act`
 *
 * 画面に返す欄 `gourmet`（`gourmet.ts` の `gourmetView`）は、通りの看板・もうすぐ開く店と開いている店・遊んでいる1回の
 * いまの問い。正しい項目は、判定の済んだ問いの分だけ。
 */

import {soonest4} from "../cooldown";
import {defineOp, type Part4} from "../engine";
import {
  STREETS4,
  answerQ,
  callEat4,
  eatTimes4,
  enterShop,
  finishMeal,
  gourmetView,
  peekEat4,
  type EnterReq,
} from "../gourmet";

/**
 * 短い字の欄を読む。
 * @param {unknown} v 値
 * @return {string | undefined | null} 字（無ければ undefined、形が違えば null）
 */
const word = (v: unknown): string | undefined | null =>
  v === undefined ? undefined :
    typeof v === "string" && v.length > 0 && v.length <= 40 ? v : null;

/**
 * 飲食店街の字か。
 * @param {unknown} v 値
 * @return {boolean} 飲食店街なら true
 */
const streetIn = (v: unknown): v is string =>
  typeof v === "string" && STREETS4.some((x) => x.id === v);

const enterOp = defineOp<EnterReq>({
  type: "gourmet.enter",
  hobby: "gourmet",
  stamina: "dine",
  parse: (b) => {
    const {street, seat} = b;
    const eat = word(b.eat);
    const dish = word(b.dish);
    const at = word(b.at);
    if (!streetIn(street) || eat === null || dish === null || at === null) {
      return null;
    }
    if (eat !== undefined) return {street, eat};
    /* 前の画面の形（席の番号で入る） */
    if (typeof seat !== "number" || !Number.isInteger(seat) || seat < 0 ||
      seat > 9) return null;
    return {street, seat, ...(dish ? {dish} : {}), ...(at ? {at} : {})};
  },
  run(s, b, c) {
    const r = enterShop(s, b, c.world.island, c.world.eats, c.now, c.seed,
      c.op);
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
    const r = finishMeal(s, c.world.island, c.now, c.world.eats);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {dined: r},
      did: [{ev: "dine", on: `o:${r.dish}`}]};
  },
});

const peekOp = defineOp<{street: string; eat: string}>({
  type: "gourmet.peek",
  hobby: "gourmet",
  parse: (b) => {
    const eat = word(b.eat);
    return streetIn(b.street) && eat ? {street: b.street, eat} : null;
  },
  run(s, b, c) {
    const r = peekEat4(s, c.world.island, c.world.eats, b, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {peeked: r}};
  },
});

const callOp = defineOp<{street: string}>({
  type: "gourmet.call",
  hobby: "gourmet",
  parse: (b) => streetIn(b.street) ? {street: b.street} : null,
  run(s, b, c) {
    const r = callEat4(s, c.world.island, c.world.eats, b.street, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {called: {street: r.street, at: r.at}}};
  },
});

/** 美食家の部品 */
export const gourmetPart: Part4 = {
  name: "gourmet",
  ops: [enterOp, answerOp, finishOp, peekOp, callOp],
  view: (s, c) => gourmetView(s, c.world.island, c.world.eats, c.now),
  /* 次に気配を見せ始める店と、入れる店が開く・閉まるとき */
  next: (s, c) => soonest4(
    eatTimes4(s, c.world.island, c.world.eats, c.now), c.now),
};
