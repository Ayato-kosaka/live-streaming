/**
 * **中身の物語の台本の引き方**（決定の記録 0092・物語の仕様 VS-19 表4-0・VS-21・VS-24）。
 *
 * 趣味の中身（レシピ・行き先・料理・名所・ペット）は、どれも物語で増える。物語の id は `<種類>:<中身の id>`
 * （`recipe:<slug>`・`trip:<id>`・`dish:<id>`・`landmark:<名所の予定地の id>`・`pet:<id>`）、手順の id は
 * サーバーの `functions/src/game/v4/itemsteps.ts`（物語ごと）と `items.ts`（種類ごとの型）が決める。
 *
 * **台本を書く先**（台本担当が写す先。形はメインの章と同じ）:
 * - 手順ごとの台詞と思い出の場面: `script.ts` の `STEPS[<手順の id>]`（`StepScript` の形。話す手順は `talk`、
 *   思い出の場面は `memory`、押す手順〈こねる・コンロで作る・食べる〉は `tap`、待つ手順は `wait`、材料をそろえる
 *   手順は `own`、受け取る手順は `reward`〈`recipe` に中身の名前〉。歩く手順 `go:<場所>` はメインの章と共有で、
 *   章ごとの一言は `by[<物語の id>]`）
 * - 章の題: `script.ts` の `CHAPTERS[<物語の id>]`
 *
 * 台本がまだ無い手順は、ここが**送るだけの手順**に置き換える（台詞・思い出の場面は作らない。VS-24）。
 * 足りない台本の数は自己テスト `site/selftest/story_items_selftest.mjs` が数える。
 */

import { CHAPTERS, NPCS, STEPS, chapterLabel, type StepScript, type Who } from "./script";

/** 前の版の章の id（ほったらかしパンは `bread` で台本を書いてある） */
export const STORY_ALIAS: Readonly<Record<string, string>> = { "recipe:hottarakashi-bread": "bread" };

/**
 * 台本の章ごとの一言（`by`）・題を引くときの章の id（前の版の名前で書いてあれば、その名前）。
 * @param id 章の id
 * @return 台本の章の id
 */
export function scriptChapter(id: string): string {
  return STORY_ALIAS[id] ?? id;
}

/** 種類ごとの章の呼び名（題の台本が無いとき） */
const KIND_WORD: Readonly<Record<string, string>> = {
  recipe: "レシピの物語",
  trip: "旅の物語",
  dish: "料理の物語",
  landmark: "名所の物語",
  pet: "ペットの物語",
};

/** 手順の id に入っている物語の id（サーバーの `items.ts` の `STORY_IN_STEP` と同じ形） */
const STORY_IN_STEP = /(?:^|[.:])((?:recipe|trip|dish|landmark|pet):[a-z0-9][a-z0-9-]{0,63})(?:\.\d+)?$/;

/**
 * 手順の id から物語の id を拾う（中身の物語の手順でなければ null）。
 * @param step 手順の id
 * @return 物語の id
 */
export function storyOfStep(step: string): string | null {
  return STORY_IN_STEP.exec(step)?.[1] ?? null;
}

/**
 * 中身の物語の章か。
 * @param id 章の id
 * @return 中身の物語なら true
 */
export function isItemStory(id: string): boolean {
  return Object.hasOwn(KIND_WORD, id.split(":")[0] ?? "") && id.includes(":");
}

/**
 * **章の題**（台本の `CHAPTERS`。前の版の名前も読む。中身の物語で題の台本が無ければ種類の呼び名）。
 * @param id 章の id
 * @return 題
 */
export function storyLabel(id: string): string {
  if (Object.hasOwn(CHAPTERS, id)) return chapterLabel(id);
  const old = STORY_ALIAS[id];
  if (old && Object.hasOwn(CHAPTERS, old)) return chapterLabel(old);
  return isItemStory(id) ? KIND_WORD[id.split(":")[0]] : chapterLabel(id);
}

const isWho = (x: string): x is Who => Object.hasOwn(NPCS, x);

/**
 * **手順の台本**（`STEPS` に在ればそれ。中身の物語の手順で台本がまだ無ければ、送るだけの手順）。
 * @param step 手順の id
 * @return 台本（知らない手順なら null）
 */
export function stepOf(step: string): StepScript | null {
  if (Object.hasOwn(STEPS, step)) return STEPS[step];
  const story = storyOfStep(step);
  if (!story) return null;
  const head = step.slice(0, step.indexOf(":"));
  switch (head) {
    case "talk": {
      const who = step.slice(5, step.indexOf("."));
      return { kind: "tap", act: `${isWho(who) ? NPCS[who].name : NPCS.bird.name}と話す`, label: "話す", taps: 1 };
    }
    case "memory":
      return { kind: "tap", act: "思い出を見る", label: "見る", taps: 1 };
    case "tap":
      return { kind: "tap", act: "手を動かす", label: "押す", taps: 5 };
    case "wait":
      return { kind: "wait", act: "できあがるのを待つ", label: "待つ", ready: "そろそろ、できたころです。" };
    case "own":
      return { kind: "own", act: "材料をそろえる", lack: "材料がまだそろっていません。そろえてから、もう一度押してください。" };
    case "reward":
      return { kind: "reward", act: "受け取る", recipe: storyLabel(story) };
    default:
      return null;
  }
}
