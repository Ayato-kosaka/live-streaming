/**
 * 島のくらし Ver.4 の**物語**（`docs/island-game-v4-story.md` VS-1〜VS-24。
 * 決定の記録 0083。V-G01-1〜V-G01-4）。
 *
 * - 章の骨組み `STORY` は**画面と共通の取り決め**（手順の id を変えない）。台詞と思い出の場面は
 *   持たない（台本 `tools/game/story/scenario.js` と画面が持つ。VS-24）
 * - メイン（第1話〜）は1つずつ順に進む。次の章は、前の章を終えて、かつその章の段の
 *   趣味が開いていれば始まる（VS-13）。第8話から先は、趣味の代わりに島民レベル（K-82 の `level`）を見る
 *   （VS-27・決定の記録 0107）。第5話は選んだ趣味で `c5g` か `c5p` の一方（VS-14）。
 * - **中身の物語**（決定の記録 0092。VS-19 表4-0。登録は `items.ts`）: レシピ屋で買った・迎えた・布を外した中身の
 *   物語は、始めた順（`story.items`）に、メインと並行に進む。章の id は物語の id（`recipe:<料理>` など）。
 *   ほったらかしパンは手順を書いた中身の物語（表4-1。`STORY` の最後の章）で、ほかの中身は種類ごとの手順の型
 *   （`items.ts` の `itemSteps4`）から章を組む
 * - 手順の種類は id の頭で分ける:
 *   - `k77:<ev>`: 導入クエスト（K-77）の手順。**記録しない。** その行動を「した」かを
 *     `level.ts` の `stepProgress`（`intro.seen`）で読む。`intro.done` は経験値が入ったかで、
 *     K-77 の並びの順と段の関所で遅れるので、物語の進みには使わない
 *   - `play:<行動>`: 趣味を1回やる（第8話から。VS-27）。その手順に来た**あとに**した行動を、ほかの部品の
 *     行動（`did`）から記録する（`noteStory`。`engine.ts` の `credit` が呼ぶ）。画面は送らない
 *   - `choose`: 3つ目の趣味を選んだか（書類の `hobbies` を読むだけ。記録しない）
 *   - `talk:`・`go:`・`memory:`・`tap:`・`open:<画面>`: 画面が送ったら、いまの手順なら記録する
 *     （`tap:` の回数は画面が数え、サーバーは1度記録する。`open:` は画面を開いた）。
 *     `go:` は着いた場所の手順なので、始まっている章のいまの手順が同じ `go:` なら、どれも
 *     同じ書き込みで記録する（第4話とパンの `go:market`）
 *   - `quiz:<id>`: 選んだものが正解のときだけ記録する（正解はここに持つ）
 *   - `wait:<id>`: 直前の手順を記録した時刻＋待ち時間を、サーバーの時計が過ぎていれば記録する
 *   - `own:<食材>:<n>`: 袋にその食材が n 個以上あれば記録する（袋は書かない）
 *   - `own:recipe:<料理>`: 袋に、その料理1皿ぶんの基本の食材（拾う・揺する・掘るで採れるもの）が
 *     そろっていれば記録する（レシピの物語の「集める」。袋は書かない。地域の素材は求めない）
 *   - `wear:<枠>`: 着せ替えの枠（`dish` は品の枠に料理、`pet` はペットの枠に迎えた子）が
 *     付いていれば記録する（書類の `wear` を読むだけ。付け替えは図鑑の部品の `wear.set`）
 *   - `reward:<物語の id>`: 中身を1つ渡して記録する（レシピは `recipes` に足す・ペットは連れて帰る。行き先・料理・
 *     名所は、終えた記録がそのまま「持っている」になる。`items.ts`）
 * - 物語だけの手順は、島民経験値・コイン・袋を動かさない（VS-12・VS-19）。袋に足すのは、レシピを渡す手順に
 *   添える食材（`REWARD_FOODS4`。決定の記録 0115）だけ。島民経験値は K-77 の手順
 *   （`level.ts` の `advanceIntro`）と、第8話から先の話を終えたとき（K-82 の行 `chapterGate`。
 *   付けるのは `engine.ts` の `credit`）に入る
 * - 記録は人ごとの書類の `story.done`。**鍵は `<章>:<手順>`**（同じ手順の id が2つの章に出る。
 *   市場 `go:market` は第4話とパンの両方で、手順の id だけを鍵にすると、パンの市場が第4話の記録で
 *   済んでしまう）。`story` が空の人（いまの遊ぶ人も）は第1話から
 *   始まる（VS-17）
 * - **章を終えた記録**は `story.done["<章>"]`（値は時刻。手順の鍵とぶつからない）。記録のある章は、
 *   あとで骨組みに手順を足しても終えたまま（V-G01-3）。最後の手順が K-77 や `choose` の章は
 *   `story.step` が来ないので、どの `story.step` でも、手順から見て終えていて記録の無い章を、
 *   同じ書き込みでまとめて書く（`sealChapters`）
 * - レシピに食材を添えた記録は **`gift:<物語の id>`**（添える前にレシピだけ
 *   受け取った人へ、1度だけ渡すため。`settleFoods4`）
 * - **初めて起きたときの1行**（VS-26）を出したかも、同じ入れ物 `story.done` に **`tip:<名前>`** と時刻で書く
 *   （1人1回を端末をまたいで守る。新しい欄は作らない）。名前は閉じた表 `TIP_NAMES` だけ。章の id は
 *   `tip` でないので、章の記録（`<章>`・`<章>:<手順>`）とぶつからず、章の数えは鍵を名指しで読むので混ざらない
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。書類（`Life4`）は呼ぶ側が写したものを渡し、
 * ここは書き換えるだけ。待ち時間は VS-20 の値としてここに置く（K に入れない）。
 */

import {addItem4, itemCount4} from "./bag";
import {GATHER_FOODS} from "./gather";
import {saleFoods4} from "./shop";
import {bookKind4, firstDex, mayHold4, type BookPart4} from "./book";
import {giveRecipe, recipe4} from "./cook";
import {
  ITEM_FIXED_STEPS4,
  ITEM_STEPS_BY_ID4,
  chapterGiven4,
  itemDone4,
  itemSteps4,
  itemTime4,
  parseStory4,
  startedItems4,
  storyId4,
  storyOfStep4,
  type Item4,
} from "./items";
import {K} from "./k.gen";
import {
  STAGES,
  chosenOf,
  introSteps,
  levelFloor,
  otherOf,
  residentLevel,
  stepProgress,
} from "./level";
import {dexBonus, gainHobbyXp, hobbyLevel4} from "./mastery";
import {bringPet4} from "./pet";
import {shotLater4, type ShotLater4} from "./photo";
import {HOBBIES4, type Life4} from "./shape";
import {allItemStories4, foodCity4, type Where4} from "./shelf";
import {type WhyOf4} from "./why4";

/* ======================================================= 章の骨組み */

/**
 * 章が始まるのに開いていなければならない趣味（VS-13）。`chosen:` は選ぶ段で選んだ趣味
 * （第5話の分かれ）、`remaining` は選ばなかった残りの趣味。`level` は趣味を見ず、島民レベルが K-82 の
 * その章の `level` に届いているか（第8話から。VS-27）
 */
export type Need4 =
  | "cook"
  | "chosen:gourmet"
  | "chosen:photo"
  | "remaining"
  | "pet"
  | "level";

/** 章1つ */
export type Chapter4 = {
  id: string;
  /** メイン（第1話〜）か、中身の物語か（章の id は物語の id。`items.ts`） */
  kind: "main" | "item";
  /** 段（K-03 の段の番号。段の趣味が開いていないとき、開く島民レベルを出すのに使う） */
  stage: number;
  /** 先に終えている章（どれか1つ。第6話は第5話の2通りのどちらか） */
  after: readonly string[];
  /** 段の趣味（無ければ null） */
  need: Need4 | null;
  /** 手順の id（並びの順） */
  steps: readonly string[];
};

/** **章の骨組み**（物語の仕様 表3-1・表4-1。画面と共通の取り決め。id を変えない） */
export const STORY: readonly Chapter4[] = [
  {id: "c1", kind: "main", stage: 1, after: [], need: null, steps: [
    // 降りた所で拾って掘り、その足で宿のニキに見せに行く（宿へ行くだけの往復を置かない。決定の記録 0115）
    "talk:bird.c1", "memory:c1", "k77:pick", "k77:shake",
    "talk:nextlevel.c1end"]},
  {id: "c2", kind: "main", stage: 1, after: ["c1"], need: null, steps: [
    // 行き先ティラナの場面は、その旅から帰って受け取ったあと（第4話）に見せる
    "talk:takashi.c2", "k77:dispatch", "memory:c2", "talk:takashi.c2end"]},
  {id: "c3", kind: "main", stage: 2, after: ["c2"], need: "cook", steps: [
    // レシピを渡す手順は、遠くにしか無い材料も1皿ぶん添える（`REWARD_FOODS4`）。残りは宿のまわりでそろう
    "talk:chef.c3", "reward:recipe:assassins-pasta",
    "memory:recipe:assassins-pasta.5", "k77:cook",
    "memory:c3", "talk:nextlevel.c3", "k77:eat", "open:book", "wear:dish",
    "memory:recipe:assassins-pasta.8", "talk:chef.c3end"]},
  {id: "c4", kind: "main", stage: 2, after: ["c3"], need: null, steps: [
    // 皿を洗ったら、売店 → 乗り場（帰った旅）→ 市場 → 隣のレシピ屋 → 台所 と島を1周する（決定の記録 0115）。
    // はじめの配りもののレシピ（K-66。始めた人の書類で渡してある）の物語の場面（表4-3。VS-16）は、3つを続けて
    // 見せず、パン好きのフレッドに会ったとき・みんなにふるまったあと・章の終わりに1つずつ置く
    "talk:nextlevel.c4", "tap:dishes", "memory:c4", "k77:sellShop",
    "k77:receiveTrip", "memory:trip:tirana.2", "go:market", "talk:fred.c4",
    "memory:recipe:raisin-walnut-bread.1", "k77:buyRecipe",
    // 料理の回数の手順。id の 40 は画面との取り決めの名前で、回数は K-77 から読む（k77Progress）
    "k77:n:cook:40", "memory:recipe:raisin-walnut-bread.3", "open:level",
    "talk:nextlevel.c4end", "memory:recipe:raisin-walnut-bread.6",
    "choose"]},
  {id: "c5g", kind: "main", stage: 3, after: ["c4"],
    need: "chosen:gourmet", steps: [
      // 美食家の章の始まりにスフラキを渡す（持っている料理が0だと席が全部「準備中」。決定の記録 0094）
      "talk:nextlevel.c5g", "reward:dish:sufllaqe", "memory:dish:sufllaqe.2",
      "go:diner", "k77:media1", "memory:c5g",
      "go:rest", "go:edit", "k77:enqueue", "k77:receiveEdit",
      "talk:takashi.c5", "k77:trip2city", "open:daily",
      "talk:nextlevel.c5end"]},
  {id: "c5p", kind: "main", stage: 3, after: ["c4"],
    need: "chosen:photo", steps: [
      "talk:bird.c5p", "go:tower", "k77:media1", "memory:c5p", "go:rest",
      "go:edit", "k77:enqueue", "k77:receiveEdit", "talk:takashi.c5",
      "k77:trip2city", "open:daily", "talk:bird.c5end"]},
  {id: "c6", kind: "main", stage: 4, after: ["c5g", "c5p"],
    need: "remaining", steps: [
      // 名所写真家を選んだ人は、ここで美食家が開く。第5話で渡していなければスフラキを渡す（`givenElsewhere`）
      "talk:nextlevel.c6", "reward:dish:sufllaqe", "memory:dish:sufllaqe.2",
      "k77:media2", "k77:sellMedia", "open:buffs",
      "k77:cook2", "talk:takashi.c6", "k77:dispatch2", "memory:c6",
      "talk:takashi.c6end"]},
  {id: "c7", kind: "main", stage: 5, after: ["c6"], need: "pet", steps: [
    "talk:bird.c7", "go:store", "go:diner-back", "talk:kitten.c7",
    "memory:c7", "go:petshop", "k77:adoptPet", "k77:petCare", "wear:pet",
    "talk:bird.c7end"]},
  /* 第8話から先（VS-27）: 島民レベルで開く（K-82 に1行）。趣味の行動は `play:`、最後は会話（報酬は章を終えた書き込みで付く） */
  {id: "c8", kind: "main", stage: 5, after: ["c7"], need: "level", steps: [
    "talk:bird.c8", "go:tower", "play:photo", "talk:nextlevel.c8",
    "memory:c8", "talk:bird.c8end"]},
  {id: "c9", kind: "main", stage: 5, after: ["c8"], need: "level", steps: [
    "talk:takashi.c9", "play:dispatch", "talk:nextlevel.c9",
    "memory:c9", "talk:takashi.c9end"]},
  /* ほったらかしパン（表4-1）: 手順を書いた中身の物語。第3話のあとレシピ屋に並び、買うと始まる（VS-20） */
  {id: "recipe:hottarakashi-bread", kind: "item", stage: 2, after: [],
    need: null, steps: ITEM_STEPS_BY_ID4["recipe:hottarakashi-bread"]},
];

/**
 * **レシピを渡す手順に添える食材**（`reward:` の後ろ → 食材 → 数。決定の記録 0115）。第3話のパスタの材料のうち、
 * オリーブとスパイスは島の端にしか実らず、取りに行く往復が、歩くだけの長い時間になっていた。シェフおじが1皿ぶんを
 * 添えて渡し、残り（小麦・トマト）は宿のまわりで拾ってそろう。1人1回（手順は1度しか記録しない）
 */
export const REWARD_FOODS4: Readonly<
  Record<string, Readonly<Record<string, number>>>> = {
    "recipe:assassins-pasta": {olive: 1, spice: 1},
  };

/**
 * **章を移した手順**（いまの鍵 → 前の鍵。決定の記録 0115）。前の章で見た人に、移した先でもう一度見せない
 */
export const MOVED_STEPS4: Readonly<Record<string, string>> = {
  "c4:memory:trip:tirana.2": "c2:memory:trip:tirana.2",
  "c4:memory:recipe:raisin-walnut-bread.1":
    "c3:memory:recipe:raisin-walnut-bread.1",
  "c4:memory:recipe:raisin-walnut-bread.3":
    "c3:memory:recipe:raisin-walnut-bread.3",
  "c4:memory:recipe:raisin-walnut-bread.6":
    "c3:memory:recipe:raisin-walnut-bread.6",
};

const HOUR = 3_600_000;

/**
 * **待つ手順の待ち時間**（VS-20。ほったらかしパンの発酵8時間・二度目2時間。K に入れない）。ほかの物語の
 * 待つ手順（`wait:<物語の id>.<番号>`）の長さは数値の表 K-81（`waitMsOf`）
 */
export const STORY_WAIT_MS: Readonly<Record<string, number>> = {
  ferment: 8 * HOUR,
  rest: 2 * HOUR,
};

/**
 * 待つ手順の長さ（ほったらかしパンは VS-20、ほかは K-81 の分。無ければ null）。
 * @param {string} arg 待つ手順の id の後ろ
 * @return {number | null} ms
 */
export function waitMsOf(arg: string): number | null {
  const fixed = STORY_WAIT_MS[arg];
  if (typeof fixed === "number") return fixed;
  const min = (K["K-81"].min as Readonly<Record<string, number>>)[arg];
  return typeof min === "number" ? min * 60_000 : null;
}

/** 3択の問い（VS-5・表4-1 の水の量）。**正解は画面に返さない** */
export type Quiz4 = {choices: readonly string[]; answer: string};

/** **3択の問い**（ほったらかしパンの水の量。500ml のペットボトルでコップ1杯と3分の1） */
export const STORY_QUIZ: Readonly<Record<string, Quiz4>> = {
  water: {choices: ["250ml", "375ml", "500ml"], answer: "375ml"},
};

/* ======================================================= 手順の種類 */

/** 画面が `story.step` で送って記録する手順の種類 */
export const RECORDED_KINDS = ["talk", "go", "memory", "tap", "quiz", "wait",
  "own", "reward", "open", "wear"] as const;
type Recorded4 = typeof RECORDED_KINDS[number];

/** 手順の種類（`k77` と `choose` は書類を読むだけで記録しない。`play` は行動から記録し、画面は送らない） */
export type StepKind4 = "k77" | "choose" | "play" | Recorded4;

/**
 * 手順の id の種類（頭で分ける）。知らない形なら null。
 * @param {string} step 手順の id
 * @return {StepKind4 | null} 種類
 */
export function kindOf(step: string): StepKind4 | null {
  if (step === "choose") return "choose";
  const i = step.indexOf(":");
  if (i <= 0 || i === step.length - 1) return null;
  const head = step.slice(0, i);
  if (head === "k77" || head === "play") return head;
  return (RECORDED_KINDS as readonly string[]).includes(head) ?
    head as Recorded4 : null;
}

/**
 * 画面が送って記録する手順か。
 * @param {string} step 手順の id
 * @return {boolean} 記録する手順なら true
 */
export function recorded(step: string): boolean {
  const k = kindOf(step);
  return k !== null && k !== "k77" && k !== "choose" && k !== "play";
}

/**
 * 手順の id の頭を除いた残り（`wait:ferment` → `ferment`）。
 * @param {string} step 手順の id
 * @return {string} 残り
 */
function argOf(step: string): string {
  return step.slice(step.indexOf(":") + 1);
}

/**
 * `own:<食材>:<n>` を読む。
 * @param {string} step 手順の id
 * @return {{key: string, n: number} | null} 袋の鍵と個数
 */
export function ownOf(step: string): {key: string; n: number} | null {
  const m = /^own:([a-z0-9-]+):(\d+)$/.exec(step);
  return m ? {key: `m:${m[1]}`, n: Number(m[2])} : null;
}

/**
 * `reward:recipe:<slug>` を読む。
 * @param {string} step 手順の id
 * @return {string | null} レシピの slug
 */
export function rewardOf(step: string): string | null {
  const m = /^reward:recipe:([a-z0-9-]+)$/.exec(step);
  return m ? m[1] : null;
}

/**
 * `reward:<物語の id>` を読む（中身の種類と id）。
 * @param {string} step 手順の id
 * @return {Item4 | null} 中身
 */
export function rewardItemOf(step: string): Item4 | null {
  return step.startsWith("reward:") ? parseStory4(argOf(step)) : null;
}

/**
 * `own:recipe:<slug>` を読む（レシピの物語の「集める」）。
 * @param {string} step 手順の id
 * @return {string | null} レシピの slug
 */
export function ownRecipeOf(step: string): string | null {
  const m = /^own:recipe:([a-z0-9-]+)$/.exec(step);
  return m ? m[1] : null;
}

/**
 * `own:recipe:<slug>` の品がそろっているか（その料理の材料を、レシピの表のまま全部。地域の素材は旅で持ち帰る。
 * 台本の試作の「品をそろえる」。物語の仕様 表4-0）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} slug 料理
 * @return {boolean} そろっていれば true
 */
function hasFoods(s: Life4, island: string, slug: string): boolean {
  const r = recipe4(slug);
  if (!r) return false;
  return Object.entries(r.uses).every(([f, n]) =>
    itemCount4(s, island, `m:${f}`) >= n);
}

/** 着せ替えの品の枠で「料理」と数える図鑑の部（作った料理と、外食の料理。V-E03-1） */
const DISH_PARTS: readonly BookPart4[] = ["cook", "dine"];

/**
 * **`wear:<枠>` が見る着せ替えの枠**（書類の `wear` を読むだけ。書かない）。
 * - `dish`: 品の枠に、手に持てる料理（外食の料理を含む。`book.ts` の `mayHold4`）が付いている
 * - `pet`: ペットの枠に、迎えた子が付いている
 */
export const WEAR_SLOTS: Readonly<Record<string, (s: Life4) => boolean>> = {
  dish: (s) => {
    const k = s.wear?.item;
    if (typeof k !== "string" || !mayHold4(s, k)) return false;
    const part = bookKind4(k)?.part;
    return part !== undefined && DISH_PARTS.includes(part);
  },
  pet: (s) => {
    const p = s.wear?.pet;
    return typeof p === "string" && Array.isArray(s.pets) && s.pets.includes(p);
  },
};

/**
 * 画面が送ってよい手順の id のうち、骨組み `STORY` の章の手順（記録する手順の全部）。中身の物語の型の手順は
 * `isStepId` が型から読む
 */
export const STEP_IDS: ReadonlySet<string> = new Set(
  STORY.flatMap((ch) => ch.steps).filter(recorded));

/**
 * **画面が送ってよい手順か**（骨組みの章の手順と、中身の物語の型の手順。`items.ts`）。
 * @param {string} step 手順の id
 * @return {boolean} 送ってよければ true
 */
export function isStepId(step: string): boolean {
  if (STEP_IDS.has(step) || ITEM_FIXED_STEPS4.has(step)) return recorded(step);
  return storyOfStep4(step) !== null && recorded(step);
}

/* ======================================================= 進みを読む */

/**
 * 章を id で引く。
 * @param {string} id 章
 * @return {Chapter4 | null} 章
 */
export function chapterOf(id: string): Chapter4 | null {
  return STORY.find((ch) => ch.id === id) ?? itemChapter(id);
}

/** 組んだ中身の物語の章（物語の id → 章） */
const ITEM_CHAPTERS = new Map<string, Chapter4>();

/**
 * **中身の物語の章**（種類ごとの手順の型から組む。`items.ts` の `itemSteps4`）。形の違う id なら null。
 * @param {string} id 物語の id
 * @return {Chapter4 | null} 章
 */
export function itemChapter(id: string): Chapter4 | null {
  const fixed = STORY.find((ch) => ch.id === id);
  if (fixed) return fixed.kind === "item" ? fixed : null;
  const got = ITEM_CHAPTERS.get(id);
  if (got) return got;
  const steps = parseStory4(id) ? itemSteps4(id) : [];
  if (!steps.length) return null;
  const ch: Chapter4 = {id, kind: "item", stage: 0, after: [], need: null,
    steps};
  ITEM_CHAPTERS.set(id, ch);
  return ch;
}

/**
 * 記録の鍵（`<章>:<手順>`）。
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @return {string} 鍵
 */
export function doneKey(ch: Chapter4, step: string): string {
  return `${ch.id}:${step}`;
}

/**
 * `story.done` の鍵の時刻（無ければ null）。
 * @param {Life4} s 書類
 * @param {string} key 鍵（`<章>:<手順>` か `<章>`）
 * @return {number | null} 時刻
 */
function timeOf(s: Life4, key: string): number | null {
  const t = s.story?.done?.[key];
  return typeof t === "number" && Number.isFinite(t) ? t : null;
}

/**
 * 手順を記録した時刻（記録していなければ null）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @return {number | null} 時刻
 */
function doneAt(s: Life4, ch: Chapter4, step: string): number | null {
  return ch.kind === "item" ? itemTime4(s, doneKey(ch, step), ch.id) :
    timeOf(s, doneKey(ch, step));
}

/**
 * 章を終えた記録の時刻（`story.done["<章>"]`。無ければ null）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {number | null} 時刻
 */
export function sealedAt(s: Life4, ch: Chapter4): number | null {
  return ch.kind === "item" ? itemTime4(s, ch.id, ch.id) : timeOf(s, ch.id);
}

/**
 * K-77 の手順の進み（`intro.seen` から。K-77 に無い行動なら null）。
 * 回数の条件の手順（`k77:n:<趣味>:<回数>`）は、同じ趣味の回数の条件の行を引き、**回数は K-77 の行から読む**。
 * 骨組みの id は画面との取り決めの名前なので変えない（料理の回数を 2026-12-16 に 40 → 25、
 * 2026-12-20 に 25 → 10 に決め直したとき〈決定の記録 0102〉も、id は `k77:n:cook:40` のまま。
 * 回数は K-77 の `n:cook:10`）。
 * @param {Life4} s 書類
 * @param {string} step `k77:<ev>`
 * @return {{n: number, need: number} | null} 進み
 */
function k77Progress(
  s: Life4,
  step: string,
): {n: number; need: number} | null {
  const ev = argOf(step);
  const rows = introSteps();
  const m = /^n:([a-z]+):\d+$/.exec(ev);
  const row = rows.find((r) => r.ev === ev) ??
    (m ? rows.find((r) => r.ev.startsWith(`n:${m[1]}:`)) : undefined);
  return row ? stepProgress(s, row) : null;
}

/**
 * 章が渡す料理の物語の id（渡す手順 `reward:dish:<料理>` か、
 * その場面 `memory:dish:<料理>.<番号>`。ほかは null）。
 * @param {string} step 手順の id
 * @return {string | null} 物語の id
 */
function givenDishOf(step: string): string | null {
  const m =
    /^(?:reward:(dish:[a-z0-9-]+)|memory:(dish:[a-z0-9-]+)\.\d+)$/.exec(step);
  const story = m ? m[1] ?? m[2] : null;
  const it = story ? parseStory4(story) : null;
  return it && chapterGiven4(it) ? story : null;
}

/**
 * **ほかの章がもう渡した料理の、渡す手順と場面か**（決定の記録 0094）。スフラキは、美食家を選んだ人には第5話、
 * 名所写真家を選んだ人には美食家の開く第6話が渡す。骨組みは両方の章に同じ手順を持ち、料理をもう持っていて、
 * この章では渡していなければ、渡す手順とその場面は済みとして飛ばす（同じ場面を2度見せない・2度渡さない）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @return {boolean} 飛ばすなら true
 */
function givenElsewhere(s: Life4, ch: Chapter4, step: string): boolean {
  if (ch.kind !== "main") return false;
  const story = givenDishOf(step);
  if (!story || !itemDone4(s, story)) return false;
  return timeOf(s, doneKey(ch, `reward:${story}`)) === null;
}

/** 追い越したら戻らせない手順の種類（中身を渡す・品や待ちを確かめる手順は入れない） */
const PASSABLE: ReadonlySet<StepKind4> =
  new Set<StepKind4>(["talk", "go", "memory", "tap", "open"]);

/**
 * **並べ替えの前に進んでいた人が、もう追い越した手順か**（決定の記録 0115）。手順は並びの順にしか記録しないので、
 * 同じ章の後ろの手順に記録が在れば、手前はどれも通り過ぎている。骨組みの手順を足す・動かすたびに、進んでいた人が
 * 手前へ戻されないようにする。章を移した手順（`MOVED_STEPS4`）は、前の章の記録でも済んだとみる
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @return {boolean} 通り過ぎていれば true
 */
function passed(s: Life4, ch: Chapter4, step: string): boolean {
  if (ch.kind !== "main") return false;
  const moved = MOVED_STEPS4[doneKey(ch, step)];
  if (moved !== undefined && timeOf(s, moved) !== null) return true;
  const k = kindOf(step);
  if (k === null || !PASSABLE.has(k)) return false;
  return ch.steps.slice(ch.steps.indexOf(step) + 1)
    .some((x) => timeOf(s, doneKey(ch, x)) !== null);
}

/**
 * 手順が済んでいるか。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @return {boolean} 済んでいれば true
 */
export function stepDone(s: Life4, ch: Chapter4, step: string): boolean {
  const k = kindOf(step);
  if (givenElsewhere(s, ch, step)) return true;
  if (k === "k77") {
    const p = k77Progress(s, step);
    return p !== null && p.n >= p.need;
  }
  if (k === "choose") return chosenOf(s) !== null;
  return doneAt(s, ch, step) !== null || passed(s, ch, step);
}

/**
 * 章のいまの手順（並びの順で、まだ済んでいない最初の1つ。全部済んでいれば null）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {string | null} 手順の id
 */
export function stepNow(s: Life4, ch: Chapter4): string | null {
  return ch.steps.find((st) => !stepDone(s, ch, st)) ?? null;
}

/**
 * 章を終えたか（章の記録がある、または、いまの手順が無い。記録のある章は、あとで手順を
 * 足しても終えたまま。V-G01-3）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {boolean} 終えていれば true
 */
export function chapterDone(s: Life4, ch: Chapter4): boolean {
  return sealedAt(s, ch) !== null || stepNow(s, ch) === null;
}

/** 第8話から先の章の、開く島民レベルと報酬（K-82 の1行） */
export type ChapterGate4 = {level: number; xp: number; coins: number};

/**
 * 章の、開く島民レベルと報酬（K-82。行の無い章〈第7話まで・中身の物語〉は null）。
 * @param {string} id 章
 * @return {ChapterGate4 | null} 行
 */
export function chapterGate(id: string): ChapterGate4 | null {
  const t = K["K-82"] as Readonly<Record<string, ChapterGate4>>;
  return Object.prototype.hasOwnProperty.call(t, id) ? t[id] : null;
}

/**
 * 段の趣味が開いているか（VS-13）。第8話から先は、島民レベルが K-82 の値に届いているか（VS-27）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {boolean} 開いていれば true
 */
function needMet(s: Life4, ch: Chapter4): boolean {
  const need = ch.need;
  if (need === null) return true;
  if (need === "level") {
    const g = chapterGate(ch.id);
    return g !== null && residentLevel(s.residentXp) >= g.level;
  }
  const c = chosenOf(s);
  if (need === "chosen:gourmet") return c === "gourmet";
  if (need === "chosen:photo") return c === "photo";
  if (need === "remaining") return c !== null && !!s.hobbies?.[otherOf(c)];
  return !!s.hobbies?.[need];
}

/**
 * 章が始まっているか（先の章を終えていて、段の趣味が開いている。VS-13）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {boolean} 始まっていれば true
 */
export function chapterOpen(s: Life4, ch: Chapter4): boolean {
  if (ch.kind === "item") return startedKnown4(s).includes(ch.id);
  const before = ch.after.length === 0 || ch.after.some((id) => {
    const a = chapterOf(id);
    return a !== null && chapterDone(s, a);
  });
  return before && needMet(s, ch);
}

/**
 * いまのメインの章（第1話から順に、まだ終えていない最初の1つ。第5話は選んだ趣味のほう。
 * 最後の話まで終えていれば null）。始まっているかは `chapterOpen` で見る。
 * @param {Life4} s 書類
 * @return {Chapter4 | null} 章
 */
export function mainNow(s: Life4): Chapter4 | null {
  const c = chosenOf(s);
  for (const ch of STORY) {
    if (ch.kind !== "main") continue;
    const branch = ch.need === "chosen:gourmet" || ch.need === "chosen:photo";
    if (branch && c !== null && ch.need !== `chosen:${c}`) continue;
    if (!chapterDone(s, ch)) return ch;
  }
  return null;
}

/** 品の表に在る中身の物語（1回だけ組む。章が渡す中身も入れる） */
let KNOWN4: ReadonlySet<string> | null = null;

/**
 * 始めた中身の物語のうち、品の表に在るもの（表から消えた中身は、書類に残し、画面にも進みにも出さない。番号の字が
 * そのまま「買ったもの」に出ていた）。
 * @param {Life4} s 書類
 * @return {string[]} 物語の id（始めた順）
 */
export function startedKnown4(s: Life4): string[] {
  KNOWN4 ??= new Set([...allItemStories4(), ...STORY.map((ch) => ch.id)]);
  const known = KNOWN4;
  return startedItems4(s).filter((id) => {
    const it = parseStory4(id);
    return known.has(id) || (it !== null && chapterGiven4(it));
  });
}

/**
 * 始めた中身の物語の章（始めた順。`story.items`）。
 * @param {Life4} s 書類
 * @return {Chapter4[]} 章
 */
export function itemChapters(s: Life4): Chapter4[] {
  return startedKnown4(s).map(itemChapter)
    .filter((ch): ch is Chapter4 => ch !== null);
}

/**
 * 始まっていて、まだ終えていない章（いまのメインの章と、中身の物語を**始めた順**に。帯はこの並びの頭を出す。VS-3）。
 * @param {Life4} s 書類
 * @return {Chapter4[]} 章
 */
export function openChapters(s: Life4): Chapter4[] {
  const out: Chapter4[] = [];
  const m = mainNow(s);
  if (m && chapterOpen(s, m)) out.push(m);
  for (const ch of itemChapters(s)) {
    if (!chapterDone(s, ch)) out.push(ch);
  }
  return out;
}

/**
 * 章が始まる島民レベル（段の趣味が開くレベル K-03。第8話から先は K-82。始まっていないときに画面に出す。VS-13・VS-27）。
 * @param {Chapter4} ch 章
 * @return {number} 島民レベル
 */
export function levelOfChapter(ch: Chapter4): number {
  const g = ch.need === "level" ? chapterGate(ch.id) : null;
  if (g) return g.level;
  const u = K["K-03"] as Readonly<Record<string, number>>;
  return u[STAGES[Math.max(0, Math.min(STAGES.length, ch.stage) - 1)]];
}

/**
 * 待つ手順の締め切り（直前の手順を記録した時刻＋待ち時間。いまの手順が待つ手順でなければ null）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {number | null} 時刻
 */
export function waitUntil(s: Life4, ch: Chapter4): number | null {
  const st = stepNow(s, ch);
  if (st === null || kindOf(st) !== "wait") return null;
  const ms = waitMsOf(argOf(st));
  const i = ch.steps.indexOf(st);
  const from = i > 0 ? doneAt(s, ch, ch.steps[i - 1]) : null;
  return typeof ms === "number" && from !== null ? from + ms : null;
}

/* ======================================================= 進める */

/**
 * 手順を記録する。
 * @param {Life4} s 書類（書き換える）
 * @param {Chapter4} ch 章
 * @param {string} step 手順の id
 * @param {number} now いま
 */
function mark(s: Life4, ch: Chapter4, step: string, now: number): void {
  s.story = {...s.story,
    done: {...(s.story?.done ?? {}), [doneKey(ch, step)]: now}};
}

/**
 * レシピに添える食材を袋に足し、渡した記録（`gift:<物語の id>`）を書く。
 * @param {Life4} s 書類（書き換える）
 * @param {string} id 渡す中身の物語の id
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {Record<string, number> | undefined} 添えた食材（添えないレシピなら undefined）
 */
function giveFoods(s: Life4, id: string, island: string, now: number):
  Readonly<Record<string, number>> | undefined {
  const foods = REWARD_FOODS4[id];
  if (!foods) return undefined;
  for (const [f, n] of Object.entries(foods)) {
    addItem4(s, island, `m:${f}`, n, now);
  }
  s.story = {...s.story,
    done: {...(s.story?.done ?? {}), [`gift:${id}`]: now}};
  return foods;
}

/**
 * **材料を添える前にレシピだけ受け取っていた人へ、あとから1度だけ渡す**（決定の記録 0115）。添える形にしたので、画面は
 * その材料を島の端へ取りに行く案内をしない。レシピを受け取っていて、添えた記録が無く、まだ1品も作っていない人が対象。
 * 作ったあとの人には渡さない（もう要らない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {boolean} 渡したか
 */
export function settleFoods4(s: Life4, island: string, now: number): boolean {
  const ch = mainNow(s);
  if (!ch || stepNow(s, ch) !== "k77:cook") return false;
  let gave = false;
  for (const id of Object.keys(REWARD_FOODS4)) {
    if (timeOf(s, doneKey(ch, `reward:${id}`)) === null) continue;
    if (timeOf(s, `gift:${id}`) !== null) continue;
    gave = giveFoods(s, id, island, now) !== undefined || gave;
  }
  return gave;
}

/**
 * 手順から見て終えていて、章の記録が無い章に、記録を書く（V-G01-3）。
 * @param {Life4} s 書類（書き換える）
 * @param {number} now いま
 * @return {string[]} 記録を書いた章
 */
export function sealChapters(s: Life4, now: number): string[] {
  const out: string[] = [];
  const items = itemChapters(s);
  for (const ch of [...STORY.filter((c) => c.kind === "main"), ...items]) {
    if (sealedAt(s, ch) !== null || stepNow(s, ch) !== null) continue;
    s.story = {...s.story, done: {...(s.story?.done ?? {}), [ch.id]: now}};
    out.push(ch.id);
  }
  return out;
}

/**
 * **した行動を、物語の趣味の手順（`play:<行動>`）に数える**（VS-27）。始まっている章のいまの手順が、その行動の手順なら
 * 記録する。手順に来る前の行動は数えない（来たあとの1回をしてもらう）。1つの行動で進むのは、章ごとに1手順だけ。
 * @param {Life4} s 書類（書き換える）
 * @param {string} ev 行動の名前（部品が返す `did` の `ev`）
 * @param {number} now いま
 * @return {string[]} 進めた章
 */
export function noteStory(s: Life4, ev: string, now: number): string[] {
  const step = `play:${ev}`;
  const hit = openChapters(s).filter((ch) => stepNow(s, ch) === step);
  for (const ch of hit) mark(s, ch, step, now);
  return hit.map((ch) => ch.id);
}

/** 手順を進めた結果 */
export type Stepped4 = {
  chapter: string;
  step: string;
  /** 開いたレシピ（報酬の手順だけ） */
  recipe?: string;
  /** 渡した中身（報酬の手順だけ。レシピも含む。`items.ts`） */
  item?: Item4;
  /**
   * 報酬の手順で、もう持っていたので渡さなかったレシピ（VU-47。切り替えの前から遊んでいた人のほったらかしパン。
   * 同じものを2度渡さない。画面は「もう作れるね」の一言で終える）
   */
  had?: string;
  /** 一緒に渡した食材（食材 → 数。`REWARD_FOODS4`。レシピを渡す手順だけ） */
  foods?: Readonly<Record<string, number>>;
  /** この手順で章を終えたか */
  finished: boolean;
  /** 章を終えた記録を書いた章（この章と、K-77 や `choose` で終えていた章） */
  sealed: string[];
};

/**
 * **いまの手順を1つ進める**（画面が送る手順だけ。VS-5・VS-6）。断るときは理由を返し、
 * 何も変えない。島民経験値・コインは動かさない（VS-12・VS-19。第8話から先の話を終えた報酬は、`sealed` を見て
 * `engine.ts` が付ける。VS-27）。
 * `go:` は、始まっている章のいまの手順が同じなら、どれも記録する（着いたのは同じ場所）。
 * 同じ書き込みで、終えた章の記録も書く（`sealChapters`）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} step 手順の id
 * @param {string | undefined} pick 3択の問いで選んだもの
 * @param {string} island 章の島（袋を読む）
 * @param {number} now いま（サーバーの時計）
 * @return {Stepped4 | {why: string}} 結果か、断る理由
 */
export function takeStep(
  s: Life4,
  step: string,
  pick: string | undefined,
  island: string,
  now: number,
): Stepped4 | {why: WhyOf4<"story.step">} {
  if (!isStepId(step)) return {why: "bad-request"};
  const ch = openChapters(s).find((x) => stepNow(s, x) === step);
  if (!ch) return {why: "not-now"};
  const k = kindOf(step);
  let recipe: string | undefined;
  let had: string | undefined;
  let item: Item4 | undefined;
  let foods: Readonly<Record<string, number>> | undefined;
  if (k === "quiz") {
    const q = STORY_QUIZ[argOf(step)];
    if (!q || pick === undefined || !q.choices.includes(pick)) {
      return {why: "bad-request"};
    }
    if (pick !== q.answer) return {why: "wrong"};
  } else if (k === "wait") {
    const at = waitUntil(s, ch);
    if (at === null || now < at) return {why: "not-yet"};
  } else if (k === "own") {
    const slug = ownRecipeOf(step);
    if (slug !== null) {
      if (!hasFoods(s, island, slug)) return {why: "no-item"};
    } else {
      const o = ownOf(step);
      if (!o || itemCount4(s, island, o.key) < o.n) return {why: "no-item"};
    }
  } else if (k === "wear") {
    const worn = WEAR_SLOTS[argOf(step)];
    if (!worn) return {why: "bad-request"};
    if (!worn(s)) return {why: "not-worn"};
  } else if (k === "reward") {
    const it = rewardItemOf(step);
    if (!it) return {why: "bad-request"};
    item = it;
    foods = giveFoods(s, argOf(step), island, now);
    if (it.kind === "recipe") {
      // レシピを1つ開く（V-C03-7・VS-15・VS-19）。もう持っていれば渡さず、記録だけ進めて「持っていた」を返す
      // （切り替えの前から遊んでいた人は、いまの版のレシピをそのまま持ち越す。R07。同じものを2度渡さない。VU-47）
      if (giveRecipe(s, it.id)) recipe = it.id;
      else had = it.id;
    } else if (it.kind === "dish" && chapterGiven4(it)) {
      // 章が渡す料理（美食家の章の始まりのスフラキ）: 物語を終えた記録を書き、飲食店街の席に出るようにする
      // （V-C04-7・決定の記録 0094）。もう持っていれば渡さない
      const story = storyId4("dish", it.id);
      if (itemDone4(s, story)) had = it.id;
      else {
        const done = {...(s.story?.done ?? {}), [story]: now};
        s.story = {...s.story, done};
      }
    } else if (it.kind === "pet") {
      // 迎えた子を連れて帰る（V-C09-1。迎えたときにコインを払ってある）。もう連れていれば何もしない
      if (!bringPet4(s, it.id, now)) had = it.id;
      else if (firstDex(s, `p:${it.id}`, now)) {
        gainHobbyXp(s, "pet", dexBonus()); // 図鑑に初めて載った上乗せ（K-55）
      }
    }
    // 行き先・料理・名所は、物語を終えた記録（`story.done[<物語の id>]`）が「持っている」になる（`items.ts`）
  }
  // 着いた場所の手順は、同じ場所を待つほかの章（パンの市場）も同じ書き込みで済む
  const also = k === "go" ?
    openChapters(s).filter((x) => x !== ch && stepNow(s, x) === step) : [];
  mark(s, ch, step, now);
  for (const x of also) mark(s, x, step, now);
  const sealed = sealChapters(s, now);
  return {chapter: ch.id, step, ...(recipe ? {recipe} : {}),
    ...(item ? {item} : {}), ...(had ? {had} : {}),
    ...(foods ? {foods} : {}),
    finished: chapterDone(s, ch), sealed};
}

/* ======================================================= 初めて起きたときの1行 */

/**
 * **初めて起きたときの1行の名前**（VS-26。閉じた表。画面と共通の取り決め。名前を変えない）。
 * - `pick`: 初めて拾った
 * - `hobby:<趣味>`: その趣味のレベルが初めて上がった（趣味ごと。趣味は Ver.4 の5つ `HOBBIES4`）
 * - `petHungry`: 迎えた子が、初めてご飯をあげられるところまでおなかをすかせた
 * - `wearOpen`: キャラクターを持つ人が、初めて着せ替えを開いた
 *
 * 起きたかは画面が決める（口は見ない。出したら `story.tip` を1回送る）。ここは出したかを書くだけ
 */
export const TIP_NAMES: readonly string[] = [
  "pick",
  ...HOBBIES4.map((h) => `hobby:${h}`),
  "petHungry",
  "wearOpen",
];

/** 1行の記録の鍵の頭（章の id にも手順の頭にも無い字） */
const TIP_HEAD = "tip:";

/**
 * 1行の記録の鍵（`tip:<名前>`）。
 * @param {string} name 名前
 * @return {string} 鍵
 */
export function tipKey(name: string): string {
  return `${TIP_HEAD}${name}`;
}

/**
 * 出した1行の名前（閉じた表の順。時刻の入っているものだけ）。
 * @param {Life4} s 書類
 * @return {string[]} 名前
 */
export function tipsOf(s: Life4): string[] {
  return TIP_NAMES.filter((name) => timeOf(s, tipKey(name)) !== null);
}

/** 1行を出したと書いた結果 */
export type Tipped4 = {
  tip: string;
  /** 出したと書いた時刻（前に書いてあれば、そのときの時刻） */
  at: number;
  /** この操作で初めて書いたか（2回目は何も書かない） */
  first: boolean;
};

/**
 * **初めて起きたときの1行を出したと書く**（VS-26。1人1回）。表に無い名前は断り、何も変えない。
 * 前に書いてあれば何も変えない。島民経験値・コイン・袋・スタミナを動かさず、行動も出さない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} name 名前
 * @param {number} now いま（サーバーの時計）
 * @return {Tipped4 | {why: string}} 結果か、断る理由
 */
export function markTip(
  s: Life4,
  name: string,
  now: number,
): Tipped4 | {why: WhyOf4<"story.tip">} {
  if (!TIP_NAMES.includes(name)) return {why: "bad-request"};
  const key = tipKey(name);
  const at = timeOf(s, key);
  if (at !== null) return {tip: name, at, first: false};
  s.story = {...s.story, done: {...(s.story?.done ?? {}), [key]: now}};
  return {tip: name, at: now, first: true};
}

/* ======================================================= 画面に返す形 */

/** 章のいまの手順（画面に返す形） */
export type StoryStep4 = {
  chapter: string;
  step: string;
  /** 待つ手順なら、待ちの締め切りの時刻（サーバーの時計） */
  until: number | null;
  /** K-77 の手順なら、その進み（料理を作る回数の「3/10」） */
  progress?: {n: number; need: number};
  /** 3択の問いなら、選択肢（**正解は返さない**） */
  choices?: readonly string[];
  /**
   * 品をそろえる手順なら、要る食材ごとの数・持っている数・手に入れ方（`store` 売店で買う・`pick` 拾う・`shake` 揺する・
   * `dig` 掘る・`trip` 旅で持ち帰る）。画面は「小麦 1/2（売店で買う・拾う）」と出す（手順の文だけでは、何をいくつ・どこで
   * そろえるかが分からなかった。オーナー 2026-12-20。記録 #398）。足した欄で、前の画面は読まない
   */
  needs?: OwnNeed4[];
  /**
   * 買った中身の物語なら、終えるまでに残っている手順の数（いまの手順を含む）。「あと3つで作れる」と出すため
   * （買った直後に「準備中」とだけ出て、いつ使えるのかが分からなかった。2026-12-22 の点検）
   */
  left?: number;
  /**
   * 名所の物語で、終えてもまだ撮れないなら、その訳（撮れるなら付けない。`photo.ts` の `shotLater4`）。
   * 名所写真家を始める前の人に「撮れるようにする」と言わないため（決定の記録 0146）
   */
  later?: ShotLater4;
};

/** 品をそろえる手順の、要る食材1つ */
export type OwnNeed4 = {
  food: string; n: number; have: number; at: NeedAt4[];
  /** 旅でだけ持ち帰る食材なら、採りに行く街の id（もう行ける街があればそこ） */
  city?: string;
  /** その街に旅歩きのレベルがまだ届いていなければ、要るレベル（市場で買うほうを先に案内する） */
  level?: number;
  /** その街へまだ行けなければ、行き先の在りか（`shelf` ならレシピ屋で買うのが先。`shelf.ts` の `Where4`） */
  trip?: Where4;
};
/** 食材の手に入れ方 */
export type NeedAt4 = "store" | "pick" | "shake" | "dig" | "trip";

/**
 * 食材の手に入れ方（売店で売っているか・採集の場所で採れるか。どちらでもなければ旅で持ち帰る）。
 * @param {string} food 食材
 * @return {NeedAt4[]} 手に入れ方
 */
export function needAt4(food: string): NeedAt4[] {
  const out: NeedAt4[] = [];
  if (saleFoods4().includes(food)) out.push("store");
  for (const g of [...GATHER_FOODS.pick, ...GATHER_FOODS.shake]) {
    if (g.food === food && !out.includes(g.verb)) out.push(g.verb);
  }
  return out.length ? out : ["trip"];
}

/**
 * 品をそろえる手順の、要る食材の一覧（`own:<食材>:<n>` と `own:recipe:<料理>`。読めない手順は null）。
 * @param {Life4} s 書類
 * @param {string} step 手順の id
 * @return {OwnNeed4[] | null} 一覧
 */
export function needsOf4(s: Life4, step: string): OwnNeed4[] | null {
  const slug = ownRecipeOf(step);
  const pairs: [string, number][] = [];
  if (slug !== null) {
    const r = recipe4(slug);
    if (!r) return null;
    pairs.push(...Object.entries(r.uses));
  } else {
    const o = ownOf(step);
    if (!o) return null;
    pairs.push([o.key.slice(2), o.n]);
  }
  return pairs.map(([food, n]) => {
    const at = needAt4(food);
    const c = at.includes("trip") ? foodCity4(s, food) : null;
    return {
      food, n, have: itemCount4(s, "", `m:${food}`), at,
      ...(c ? {city: c.city} : {}),
      ...(c && c.level > hobbyLevel4(s, "travel") ? {level: c.level} : {}),
      ...(c?.where ? {trip: c.where} : {}),
    };
  });
}

/** 画面に返す `story` 欄 */
export type StoryView4 = {
  /** いまのメインの章（最後の話まで終えていれば null） */
  chapter: string | null;
  /** その章が始まっているか（段の趣味が開いていなければ false。VS-13） */
  ready: boolean;
  /** 始まっていなければ、段の趣味が開く島民レベル（VS-13） */
  level: number | null;
  /** いまのメインの章のいまの手順（始まっていなければ null） */
  step: StoryStep4 | null;
  /** 始まっていて、まだ終えていない章と、それぞれのいまの手順 */
  open: StoryStep4[];
  /** 終えた章（中身の物語は、始めて終えたものだけ） */
  done: string[];
  /** 始めた中身の物語（始めた順。終えたものも含む。`items.ts`） */
  items: string[];
  /** 出した「初めて起きたときの1行」の名前（VS-26。`TIP_NAMES` のうち書いてあるもの） */
  tips: string[];
  /**
   * いまのメインの章が「つぎの趣味を選ぶ」（`choose`）の手順で、島民レベルが選ぶ段に届いていなければ、
   * 選べるようになる島民レベル（ほかは null）。このあいだ `ready` は false・`step` は null で、章の待ちと同じに見せる
   * （導入クエストを終えることと島民レベルが上がることを同じにしない。決定の記録 0102）
   */
  chooseAt: number | null;
  /** 島民レベルを待っているなら（`level`）、届くまでにあといくつの島民経験値が要るか（待っていなければ null。VU-43） */
  left: number | null;
};

/**
 * 章のいまの手順を、画面に返す形にする。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {StoryStep4 | null} 手順
 */
function stepView(s: Life4, ch: Chapter4): StoryStep4 | null {
  const st = stepNow(s, ch);
  if (st === null) return null;
  const k = kindOf(st);
  const out: StoryStep4 = {chapter: ch.id, step: st, until: waitUntil(s, ch)};
  if (k === "k77") {
    const p = k77Progress(s, st);
    if (p) out.progress = p;
  }
  if (k === "quiz") {
    const q = STORY_QUIZ[argOf(st)];
    if (q) out.choices = [...q.choices];
  }
  if (k === "own") {
    const needs = needsOf4(s, st);
    if (needs) out.needs = needs;
  }
  if (ch.kind !== "main") out.left = ch.steps.length - ch.steps.indexOf(st);
  const it = parseStory4(ch.id);
  const later = it?.kind === "landmark" ? shotLater4(s, it.id) : null;
  if (later) out.later = later;
  return out;
}

/**
 * 章のいまの手順が「つぎの趣味を選ぶ」で、島民レベルが選ぶ段（K-03 の `choice`）に届いていなければ、その島民レベル。
 * 導入クエストの料理の回数（K-77）を終えても、選ぶ段に要る島民経験値（K-78）にはデイリーで貯める分が残る（決定の記録 0102）。
 * @param {Life4} s 書類
 * @param {Chapter4} ch 章
 * @return {number | null} 選べるようになる島民レベル（待っていなければ null）
 */
export function chooseWait(s: Life4, ch: Chapter4): number | null {
  if (stepNow(s, ch) !== "choose") return null;
  const at = (K["K-03"] as Readonly<Record<string, number>>).choice;
  return residentLevel(s.residentXp) < at ? at : null;
}

/**
 * **画面に返す `story` 欄。**
 * @param {Life4} s 書類
 * @return {StoryView4} 欄
 */
export function storyView(s: Life4): StoryView4 {
  const m = mainNow(s);
  const begun = m !== null && chapterOpen(s, m);
  /* 選ぶ手順が島民レベルを待っているあいだは、章の待ちと同じに見せる（帯は待ちの1行。決定の記録 0102） */
  const chooseAt = m && begun ? chooseWait(s, m) : null;
  const ready = begun && chooseAt === null;
  const open: StoryStep4[] = [];
  for (const ch of openChapters(s)) {
    if (chooseAt !== null && ch === m) continue;
    const v = stepView(s, ch);
    if (v) open.push(v);
  }
  const level = chooseAt ?? (m && !ready ? levelOfChapter(m) : null);
  const left = level === null ? 0 :
    levelFloor(level) - (Number(s.residentXp) || 0);
  return {
    chapter: m ? m.id : null,
    ready,
    level,
    left: left > 0 ? left : null,
    step: m && ready ? stepView(s, m) : null,
    open,
    done: [...STORY.filter((ch) => ch.kind === "main"), ...itemChapters(s)]
      .filter((ch) => chapterDone(s, ch)).map((ch) => ch.id),
    items: startedKnown4(s),
    tips: tipsOf(s),
    chooseAt,
  };
}
