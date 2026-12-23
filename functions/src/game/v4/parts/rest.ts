/**
 * **島の休む場所の部品**（段3の手直し。`docs/island-game-v4.md` 7章 V-D03-4・V-D05-5・K-75。
 * 移行の文書 表8-1 T-08）。
 *
 * 操作は2つ: 休む（`rest.start`）と、立つ（`rest.stop`）。休んでいるあいだは、スタミナを読むときに
 * 時間の戻り（K-13）に休む速さ（K-75）を足す（`stamina.ts`）。休み始めた時刻だけを書き、量は書かない。
 *
 * - **操作の時点ではスタミナを動かさない**（読んだ値は、休み始めた瞬間も立った瞬間も同じ）。だから
 *   `stamina` は書かない。書いていない操作がスタミナを動かせば、受け口の見張り（`staminaGuard`）が断る
 * - 休むのは島にいるあいだだけ（V-D03-4）。休んでいる人がほかの操作をしたら、その操作を受ける前に
 *   立たせる（`beforeOp`）。読み出し（`me`）と、断った操作では立たせない（断った操作は何も変えない）。
 *   画面が自分から送る「1行を出した」の控え（`story.tip`）でも立たせない（本人は何も押していない）
 * - 上限のときは休み始めない（`full`。休んでも戻らない）。休む場所の置き場は8段目（V-D05-5）
 * - 行動（`events`）を出さない（導入クエストとデイリーに、休む手順・依頼は無い）
 */

import {NEVER4, defineOp, type Part4} from "../engine";
import {restAt, restStart, restStop} from "../stamina";

/** 立たせない操作（休む部品の操作と、本人が押さずに画面が送る控え） */
const REST_OPS: ReadonlySet<string> = new Set([
  "rest.start",
  "rest.stop",
  "story.tip",
]);

const startOp = defineOp<Record<string, never>>({
  type: "rest.start",
  parse: () => ({}),
  run(s, _b, c) {
    const was = restAt(s);
    const why = restStart(s, c.now);
    if (why) return {ok: false, why};
    return {ok: true, got: {resting: true, again: was !== null}};
  },
});

const stopOp = defineOp<Record<string, never>>({
  type: "rest.stop",
  parse: () => ({}),
  run(s, _b, c) {
    if (!restStop(s, c.now)) return {ok: false, why: "not-now"};
    return {ok: true, got: {resting: false}};
  },
});

/** 島の休む場所の部品 */
export const restPart: Part4 = {
  name: "rest",
  ops: [startOp, stopOp],
  beforeOp(s, type, now) {
    if (!REST_OPS.has(type)) restStop(s, now);
  },
  /* 休んで戻る分は、受け口がスタミナの次の1つ（`staminaView`）で数える */
  next: NEVER4,
};
