/**
 * 島のくらし Ver.4 の**中身の物語の登録**（`docs/island-game-v4-story.md` VS-19・
 * 表4-0・VS-20・VS-21、
 * `docs/island-game-v4.md` V-C02-2・V-C03-7・V-C04-7・V-C09-1・V-F01-1。決定の記録 0092）。
 *
 * 趣味の中身は、どれも物語で増える: クッキング・旅歩き・美食家はレシピ屋で買うと、ペットは迎えると、名所は布を外すと、
 * その中身の物語が始まり、終えると中身が増える。報酬は中身だけ（島民経験値・コインを付けない。VS-19）。
 *
 * ## 物語の id と手順（画面・台本と共通の取り決め。形を変えない）
 *
 * 物語の id は `<種類>:<中身の id>`（`recipe:<レシピの slug>`・`trip:<行き先の id>`・
 * `dish:<料理の id>`・
 * `landmark:<名所の予定地の id>`・`pet:<ペットの id>`）。手順は物語ごとに `itemsteps.ts` の
 * `ITEM_STEPS4`（台本の試作の並びの写し）、無ければ種類ごとの型（`itemSteps4`）。手順の id は
 * `<手順の種類>:<話す相手.>?<物語の id>.<番号>` で物語ごとに別なので、台本
 * （`site/components/game/v4/story/script.ts` の `STEPS`）は手順の id ごとに1つずつ書ける。
 * 歩く手順 `go:<場所>` だけは、章をまたいで同じ場所の手順を共有する（着いたら、同じ場所を待つ章がどれも
 * 進む）。章の題は `CHAPTERS[<物語の id>]`。
 *
 * - **ほったらかしパン**（表4-1）は、前の版の台本の手順の id のまま（`ITEM_STEPS_BY_ID4`）
 * - **章が中身を渡すもの**（`content4.ts` の `CHAPTER_ITEMS4`。はじめの行き先・第3話の暗殺者のパスタ・美食家の章の
 *   始まりのスフラキ）は、その章が物語を兼ね、レシピ屋に並べない（V-C03-7・決定の記録 0094）
 * - 記録は人ごとの書類の `story`: 始めた物語は `story.items` に**始めた順**で積む（帯は、メインの章の次に、この順で
 *   1つだけ出す。VS-3）。手順と、終えた記録は、メインの章と同じ `story.done`（`<物語の id>:<手順>` と
 *   `<物語の id>`）。中身を持っているかは、終えた記録（`story.done[<物語の id>]`）で読む（レシピとペットは、
 *   これまでどおり `recipes`・`pets` の欄）
 * - **切り替えの前から持っていた中身は、物語を見ずに持ったまま**（V-C09-5 の形）: レシピ・ペットは欄のまま、
 *   行き先は移行が終えた記録を書く（`migrate.ts`）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。中身の一覧（どの料理・行き先が在るか）は読まない
 * （`shelf.ts` の `allItemStories4` が読む。ここが一覧を読むと、一覧の側から読み込めなくなる）。
 */

import {CHAPTER_ITEMS4} from "./content4";
import {ITEM_STEPS4} from "./itemsteps";
import {K} from "./k.gen";
import {isObj, type Life4} from "./shape";

/* ======================================================= 種類と id */

/** 中身の種類（表4-0 の5つ） */
export const ITEM_KINDS4 =
  ["recipe", "trip", "dish", "landmark", "pet"] as const;
export type ItemKind4 = typeof ITEM_KINDS4[number];

/** 中身1つ */
export type Item4 = {kind: ItemKind4; id: string};

/** 中身の id の形（料理の slug・行き先・名所・ペットの id。英小文字と数字とハイフン） */
const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/**
 * 種類か。
 * @param {unknown} k 字
 * @return {boolean} 種類なら true
 */
export function isItemKind4(k: unknown): k is ItemKind4 {
  return typeof k === "string" &&
    (ITEM_KINDS4 as readonly string[]).includes(k);
}

/**
 * **物語の id**（`<種類>:<中身の id>`）。
 * @param {ItemKind4} kind 種類
 * @param {string} id 中身の id
 * @return {string} 物語の id
 */
export function storyId4(kind: ItemKind4, id: string): string {
  return `${kind}:${id}`;
}

/**
 * 物語の id を読む（形が違えば null）。
 * @param {string} s 物語の id
 * @return {Item4 | null} 中身
 */
export function parseStory4(s: string): Item4 | null {
  const i = s.indexOf(":");
  if (i <= 0) return null;
  const kind = s.slice(0, i);
  const id = s.slice(i + 1);
  return isItemKind4(kind) && ID_RE.test(id) ? {kind, id} : null;
}

/* ======================================================= 手順の型 */

/**
 * **手順の型を種類ごとに変える物語**（表4-1 のほったらかしパン。手順の id は前の版の台本のまま）。
 * 料理ごとに待つ手順・3択を置くときは、ここに1行足す（手順の種類は `story.ts` の `kindOf` の形だけ。
 * 待ち時間は `STORY_WAIT_MS`、3択は `STORY_QUIZ`）
 */
export const ITEM_STEPS_BY_ID4: Readonly<Record<string, readonly string[]>> = {
  "recipe:hottarakashi-bread": [
    "talk:fred.bread", "memory:bread1", "go:market", "own:flour:2",
    "go:kitchen", "talk:chef.bread", "quiz:water", "tap:knead",
    "wait:ferment", "tap:lid", "memory:bread2", "wait:rest", "tap:bake",
    "memory:bread3", "reward:recipe:hottarakashi-bread"],
};

/**
 * **記録の前の名前**（前の版で物語の id を `bread` と書いていた。試しの書類の記録を読み続けるため。
 * 新しく書くのは新しい名前だけ）
 */
export const ITEM_ALIAS4: Readonly<Record<string, string>> = {
  "recipe:hottarakashi-bread": "bread",
};

/**
 * 物語を持たない中身か（章が渡す中身〈`CHAPTER_ITEMS4`。行き先・レシピ・料理〉と、はじめの配りもののレシピ〈K-66〉。
 * 物語の場面は渡す章の中に置く。VS-4・VS-15・VS-16。料理のスフラキは決定の記録 0094）。
 * @param {Item4} it 中身
 * @return {boolean} 章が渡す中身なら true
 */
export function chapterGiven4(it: Item4): boolean {
  if (it.kind === "recipe") {
    return !!CHAPTER_ITEMS4.recipe[it.id] || it.id === K["K-66"].recipe;
  }
  if (it.kind === "dish") return !!CHAPTER_ITEMS4.dish[it.id];
  return it.kind === "trip" && !!CHAPTER_ITEMS4.trip[it.id];
}

/**
 * **物語の手順**（`ITEM_STEPS_BY_ID4`・`ITEM_STEPS4` に在ればそれ。無ければ種類ごとの型。台本の試作の
 * 種類ごとの並びに合わせる）。章が渡す中身は手順を持たない。
 * @param {string} story 物語の id
 * @return {string[]} 手順の id（形の違う id・章が渡す中身なら空）
 */
export function itemSteps4(story: string): string[] {
  const fixed = ITEM_STEPS_BY_ID4[story] ?? ITEM_STEPS4[story];
  if (fixed) return [...fixed];
  const it = parseStory4(story);
  if (!it || chapterGiven4(it)) return [];
  const S = story;
  switch (it.kind) {
  case "recipe":
    return [`talk:fred.${S}.1`, `memory:${S}.2`, `own:${S}`, "go:kitchen",
      `tap:${S}.5`, `memory:${S}.6`, `reward:${S}`];
  case "trip":
    return [`talk:takashi.${S}.1`, `memory:${S}.2`, `reward:${S}`];
  case "dish":
    return [`talk:nextlevel.${S}.1`, `memory:${S}.2`, `reward:${S}`];
  case "landmark":
    return [`talk:bird.${S}.2`, `memory:${S}.3`, `reward:${S}`];
  default:
    return [`talk:bird.${S}.1`, `memory:${S}.2`, `reward:${S}`];
  }
}

/** 物語の id を手順の id から拾う形 */
const STORY_IN_STEP =
  new RegExp("(?:^|[.:])((?:recipe|trip|dish|landmark|pet):" +
    "[a-z0-9][a-z0-9-]{0,63})(?:\\.\\d+)?$");

/**
 * 手順の id から、その手順を持つ物語の id を拾う（型の手順だけ。`go:kitchen` と、手順を書いた物語の手順は拾わない）。
 * @param {string} step 手順の id
 * @return {string | null} 物語の id
 */
export function storyOfStep4(step: string): string | null {
  const m = STORY_IN_STEP.exec(step);
  if (!m) return null;
  return itemSteps4(m[1]).includes(step) ? m[1] : null;
}

/**
 * 物語の表に書いた手順のうち、物語の id を持たない手順（ほったらかしパンの前の版の id と、章をまたいで
 * 共有する歩く手順）
 */
export const ITEM_FIXED_STEPS4: ReadonlySet<string> = new Set(
  [...Object.values(ITEM_STEPS_BY_ID4), ...Object.values(ITEM_STEPS4)]
    .flat().filter((x) => !STORY_IN_STEP.test(x)));

/* ======================================================= 書類を読む */

/**
 * `story.done` の時刻（前の名前も読む。無ければ null）。
 * @param {Life4} s 書類
 * @param {string} key 鍵（`<物語>` か `<物語>:<手順>`）
 * @param {string} story その鍵の物語の id（前の名前を引く）
 * @return {number | null} 時刻
 */
export function itemTime4(s: Life4, key: string, story: string): number | null {
  const done = isObj(s.story) && isObj(s.story.done) ? s.story.done : {};
  const t = done[key];
  if (typeof t === "number" && Number.isFinite(t)) return t;
  const old = ITEM_ALIAS4[story];
  if (!old) return null;
  const o = done[old + key.slice(story.length)];
  return typeof o === "number" && Number.isFinite(o) ? o : null;
}

/**
 * **中身の物語を終えたか**（終えた記録 `story.done[<物語の id>]`）。
 * @param {Life4} s 書類
 * @param {string} story 物語の id
 * @return {boolean} 終えていれば true
 */
export function itemDone4(s: Life4, story: string): boolean {
  return itemTime4(s, story, story) !== null;
}

/**
 * **始めた中身の物語**（始めた順。終えたものも含む）。前の版の書類（パンの記録が `bread:` の鍵で在る）は、
 * パンの物語を頭に置く。
 * @param {Life4} s 書類
 * @return {string[]} 物語の id
 */
export function startedItems4(s: Life4): string[] {
  const raw = isObj(s.story) && Array.isArray(s.story.items) ?
    s.story.items : [];
  const out: string[] = [];
  for (const x of raw) {
    if (typeof x !== "string" || !parseStory4(x) || out.includes(x)) continue;
    out.push(x);
  }
  const done = isObj(s.story) && isObj(s.story.done) ? s.story.done : {};
  for (const [story, old] of Object.entries(ITEM_ALIAS4)) {
    if (out.includes(story)) continue;
    if (Object.keys(done).some((k) => k === old || k.startsWith(`${old}:`))) {
      out.unshift(story);
    }
  }
  return out;
}

/**
 * 始めたか（終えたものも含む）。
 * @param {Life4} s 書類
 * @param {string} story 物語の id
 * @return {boolean} 始めていれば true
 */
export function itemStarted4(s: Life4, story: string): boolean {
  return startedItems4(s).includes(story);
}

/**
 * **中身の物語を始める**（レシピ屋で買った・迎えた・布を外した。`story.items` の後ろに積む）。
 * もう始めている・終えているときは何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} story 物語の id
 * @return {boolean} 新しく始めたら true
 */
export function startItem4(s: Life4, story: string): boolean {
  if (!parseStory4(story)) return false;
  if (itemDone4(s, story) || itemStarted4(s, story)) return false;
  const items = isObj(s.story) && Array.isArray(s.story.items) ?
    s.story.items.filter((x) => typeof x === "string") : [];
  s.story = {...s.story, done: {...(s.story?.done ?? {})},
    items: [...items, story]};
  return true;
}

/**
 * **レシピ屋に並ぶのを待つ物語**（表4-1・VS-20 と下書きの細部: ほったらかしパンは第3話のあと、アヒージョは
 * パンの物語のあと）。値は、終えていなければならない章か物語の id（`story.done` の鍵）
 */
export const SHELF_AFTER4: Readonly<Record<string, string>> = {
  "recipe:hottarakashi-bread": "c3",
  "recipe:ajillo": "recipe:hottarakashi-bread",
};

/**
 * レシピ屋に並べてよいか（並ぶのを待つ物語の条件。終えた・始めた中身は並べない）。
 * @param {Life4} s 書類
 * @param {string} story 物語の id
 * @return {boolean} 並べてよければ true
 */
export function shelfReady4(s: Life4, story: string): boolean {
  const it = parseStory4(story);
  if (!it || chapterGiven4(it)) return false; // 章が渡す中身は並べない（V-C03-7）
  if (itemStarted4(s, story) || itemDone4(s, story)) return false;
  const after = SHELF_AFTER4[story];
  return !after || itemTime4(s, after, after) !== null;
}
