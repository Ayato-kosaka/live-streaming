/**
 * **物語の部品**（`docs/island-game-v4-story.md` VS-5・VS-6・VS-12〜VS-20。決定の記録 0083）。
 *
 * 操作は2つ: `story.step` `{step, pick?}` → いまの手順を1つ進める（`story.ts` の `takeStep`）。
 * `story.tip` `{tip}` → 初めて起きたときの1行（VS-26）を出したと書く（`story.ts` の `markTip`。1人1回）。
 *
 * | 手順 | 画面が送るとき | サーバーが見るもの |
 * | --- | --- | --- |
 * | `talk:`・`go:`・`memory:` | 話した・着いた・見た | いまの手順か（`go:` は同じ場所を待つ章をどれも） |
 * | `open:<画面>` | 画面を開いた（図鑑・島民レベル・デイリー・アプリの棚） | いまの手順か |
 * | `tap:` | 決まった回数押した（回数は画面が数える） | いまの手順か |
 * | `quiz:` | 3択で選んだ（`pick` は選択肢の字） | 正解か |
 * | `wait:` | 待ち終えた | 直前の手順の時刻＋待ち時間を、サーバーの時計が過ぎたか |
 * | `own:` | 品をそろえた | 袋の個数（袋は書かない） |
 * | `wear:<枠>` | 着せ替えで付けた（付け替えは `wear.set`） | 枠に料理・迎えた子が付いているか（`not-worn`） |
 * | `reward:recipe:` | レシピを受け取る | 物語で開くレシピを1つ開く（第3話は遠くの材料も1皿ぶん添える） |
 *
 * - K-77 の手順（`k77:`）・趣味の手順（`play:`）・`choose` は送らない。ほかの部品の行動と選ぶ段の書類から読む
 * - **行動（`events`）を出さない。** 島民経験値・コイン・袋・スタミナを動かさない（VS-12・VS-19）。袋に足すのは、
 *   レシピに添える食材だけ（決定の記録 0115）。第8話から先の話を
 *   終えた報酬（K-82。VS-27）だけは、終えた記録を書いた章を `sealed` で受け口に渡し、
 *   `engine.ts` の `credit` が付ける。
 *   スタミナを書かないので、受け口の見張り（`staminaGuard`）の外の動きは無い
 * - 1つの手順の中で遊ぶ時間は無い（`inPlay` でない）。1日の枠は `game4-act` で数える
 * - `story.tip` の名前は閉じた表（`TIP_NAMES`）だけ。表に無い名前は形で断る（何も書かず、1日の枠も使わない）。
 *   書いてあれば何もしないで通す（2台目の端末・送り直し）。起きたかは見ない（画面が決める。書くのは出したかだけ）
 * - 書く先は、ほかの操作と同じ振り分け（切り替えまでは試しの書類 `gameTrial` だけ。VM-38）
 *
 * 画面に返す欄 `story`（`story.ts` の `storyView`）は、いまのメインの章・いまの手順・始まって
 * いる章（パンを含む）と、それぞれのいまの手順・待ちの締め切りの時刻・終えた章・出した1行の名前（`tips`）。
 */

import {soonest4} from "../cooldown";
import {defineOp, type Part4} from "../engine";
import {
  TIP_NAMES, isStepId, markTip, openChapters, settleFoods4, storyView,
  takeStep, waitUntil,
} from "../story";

const stepOp = defineOp<{step: string; pick?: string}>({
  type: "story.step",
  parse(b) {
    // 章の手順と、中身の物語の手順（`items.ts`。決定の記録 0092）
    if (typeof b.step !== "string" || b.step.length > 128 ||
      !isStepId(b.step)) return null;
    if (b.pick === undefined) return {step: b.step};
    if (typeof b.pick !== "string" || b.pick.length > 16) return null;
    return {step: b.step, pick: b.pick};
  },
  run(s, b, c) {
    const r = takeStep(s, b.step, b.pick, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {story: r}, sealed: r.sealed};
  },
});

const tipOp = defineOp<{tip: string}>({
  type: "story.tip",
  parse: (b) => typeof b.tip === "string" && TIP_NAMES.includes(b.tip) ?
    {tip: b.tip} : null,
  run(s, b, c) {
    const r = markTip(s, b.tip, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {tip: r}};
  },
});

/** 物語の部品 */
export const storyPart: Part4 = {
  name: "story",
  ops: [stepOp, tipOp],
  settle: (s, now, world) => settleFoods4(s, world.island, now),
  view: (s) => storyView(s),
  /* 「少し待つ」手順が終わる時刻 */
  next: (s, c) => soonest4(openChapters(s).map((ch) => waitUntil(s, ch)),
    c.now),
};
