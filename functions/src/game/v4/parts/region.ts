/**
 * **章の島を移る部品**（`docs/island-game-v4.md` 24章 V-G04-5・V-G04-4。移行の文書 表8-1 T-14・
 * 表8-10。章の切り替えの手入れ #664）。
 *
 * 操作は1つ: 島を移る（`region.go {island}`）。前の章の島を訪ねる（`away` に書く）か、いまの章の島へ
 * 戻る（`away` を消す）。行き先は `chapter.ts` の並びのうち、いまの章の島と、それより前の章の島だけ
 * （まだ来ていない章の島には行けない。`closed`）。
 *
 * - 訪ねているあいだの島の様子は、口（`serve.ts` の `placeJob4`）が組む。店・名所・採集・数え札・
 *   売り台は訪ねた島、施設の枠はいまの章の島（`awayWorld4`）
 * - 持ち物・コイン・旅・編集・調理・図鑑は人ごとの書類の直下にあり、移っても動かない（U-06）
 * - **スタミナを使わない・行動（`events`）を出さない**（移るだけでは遊びの数えも導入クエストも進まない）
 * - 章が1つしかないあいだ（いまのバルカン）は、行き先はいまの章の島だけ
 */

import {CHAPTER4, awayOf4, pastIslands4} from "../chapter";
import {NEVER4, defineOp, type Part4} from "../engine";

/** 島の名前の形（`site/content/chapters.ts` の slug と同じ） */
const ISLAND_RE = /^[a-z][a-z0-9-]{0,31}$/;

/** 画面に返す形 */
export type RegionView4 = {
  /** いまの章の島 */
  chapter: string;
  /** いま居る島（訪ねていなければ、いまの章の島） */
  here: string;
  /** 訪ねられる前の章の島（章の順） */
  past: string[];
};

const goOp = defineOp<{island: string}>({
  type: "region.go",
  parse: (b) => typeof b.island === "string" && ISLAND_RE.test(b.island) ?
    {island: b.island} : null,
  run(s, b) {
    if (b.island === CHAPTER4) {
      delete s.away;
      return {ok: true, got: {region: {here: CHAPTER4}}};
    }
    if (!pastIslands4().includes(b.island)) return {ok: false, why: "closed"};
    s.away = b.island;
    return {ok: true, got: {region: {here: b.island}}};
  },
});

/** 章の島を移る部品 */
export const regionPart: Part4 = {
  name: "region",
  ops: [goOp],
  view: (s): RegionView4 => ({
    chapter: CHAPTER4,
    here: awayOf4(s.away) ?? CHAPTER4,
    past: pastIslands4(),
  }),
  /* 章の島は、操作だけで替わる */
  next: NEVER4,
};
