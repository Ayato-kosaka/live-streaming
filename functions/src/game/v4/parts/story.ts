/**
 * **物語の部品**（`docs/island-game-v4-story.md` VS-5・VS-6・VS-12〜VS-20。決定の記録 0083）。
 *
 * 操作は1つ: `story.step` `{step, pick?}` → いまの手順を1つ進める（`story.ts` の `takeStep`）。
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
 * | `reward:recipe:` | レシピを受け取る | 物語で開くレシピを1つ開く |
 *
 * - K-77 の手順（`k77:`）と `choose` は送らない。ほかの部品の行動と選ぶ段の書類から読む
 * - **行動（`events`）を出さない。** 島民経験値・コイン・袋・スタミナを動かさない（VS-12・VS-19）。
 *   スタミナを書かないので、受け口の見張り（`staminaGuard`）の外の動きは無い
 * - 1つの手順の中で遊ぶ時間は無い（`inPlay` でない）。1日の枠は `game4-act` で数える
 * - 書く先は、ほかの操作と同じ振り分け（切り替えまでは試しの書類 `gameTrial` だけ。VM-38）
 *
 * 画面に返す欄 `story`（`story.ts` の `storyView`）は、いまのメインの章・いまの手順・始まって
 * いる章（パンを含む）と、それぞれのいまの手順・待ちの締め切りの時刻・終えた章。
 */

import {defineOp, type Part4} from "../engine";
import {STEP_IDS, storyView, takeStep} from "../story";

const stepOp = defineOp<{step: string; pick?: string}>({
  type: "story.step",
  parse(b) {
    if (typeof b.step !== "string" || !STEP_IDS.has(b.step)) return null;
    if (b.pick === undefined) return {step: b.step};
    if (typeof b.pick !== "string" || b.pick.length > 16) return null;
    return {step: b.step, pick: b.pick};
  },
  run(s, b, c) {
    const r = takeStep(s, b.step, b.pick, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {story: r}};
  },
});

/** 物語の部品 */
export const storyPart: Part4 = {
  name: "story",
  ops: [stepOp],
  view: (s) => storyView(s),
};
