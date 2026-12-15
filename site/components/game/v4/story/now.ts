/**
 * **いまの手順に合わせて、島のボタンと板の最初の形を決める**（VU-43「次にやることはいつも1つ」。帯・目的地の印・決めるボタンは、
 * いまの手順の1つだけを指す）。純粋な関数だけを置く。描くのは `Isle4.tsx`・`Layer4.tsx`・施設の画面（`screens/place/`）・持ち物。
 *
 * 1. **島の施設のボタンを、いまの手順の場所だけに絞る**（`onlyPlace`）。食べる・図鑑を開く・旅の受け取りの手順で、
 *    島の決めるボタンが「宿の台所で料理する」のまま残っていた（通しのプレイ 2026-12-15）
 * 2. **島に行き先を持たない手順の決めるボタン**（`BOARD_STEP`）。食べるは持ち物の板でする（VU-32）
 * 3. **台所の板の「作る料理」の最初の選び**（`firstDish`）。いまの手順の料理（第3話は教わったばかりの暗殺者のパスタ）。
 *    手順に料理の指定が無ければ、作れる料理のうち最後に教わったもの。パンを最初の料理として見せない（オーナー 2026-12-15）
 * 4. **売店・持ち物の板の最初の札と選び**（`storeStart`・`bagStart`）。売る手順なら「売る」の札で、売る品を選んだ形で開く
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_now_selftest.mjs` がその場で tsc に通して読む）。
 */

import { GUIDE_AT, aimOf, bandStep, kindOf, type Here, type StepNow, type StoryNow } from "./aim";
import { STEPS } from "./script";

/* ======================================================= 1. 島の施設のボタンを絞る */

/**
 * 料理を作る・回数を重ねる手順。材料を買いに行く・拾いに行くので、施設のボタンを絞らない（遊び場をふさがない）。
 * 「料理を40回」は1日がかりの手順で、そのあいだ売店・市場に入れないと材料がそろわない
 */
const ROAM = /^k77:(cook|cook2|n:.+)$/;

/**
 * **島に行き先を持たず、板でする手順**（板の名前と、決めるボタンの字）。行き先の表（`aim.ts` の `GUIDE_AT`）より先に読む。
 * 食べるは持ち物の板の「食べる」でする（VU-32。台所の画面に食べるは無い）
 */
export const BOARD_STEP: Readonly<Record<string, { board: "bag"; act: string }>> = {
  "k77:eat": { board: "bag", act: "持ち物を開く" },
};

/**
 * 帯の手順が板でする手順なら、その板（無ければ null）。
 * @param story 物語の欄
 * @return 板と字
 */
export function boardStepOf(story: StoryNow | null | undefined): { st: StepNow; board: "bag"; act: string } | null {
  const st = story ? bandStep(story) : null;
  if (!st || !Object.hasOwn(BOARD_STEP, st.step)) return null;
  return { st, ...BOARD_STEP[st.step] };
}

/**
 * **島の施設のボタンを、いまの手順の場所だけに絞るか。**
 * - 絞らない（`undefined`）: 帯の手順が無い・話す／歩く／思い出など（島のボタンは `aim.ts` の `isleActFits` がもう外す）・
 *   拾う／揺する・料理を作る・回数を重ねる・待つ・品をそろえる
 * - 施設のボタンを出さない（`null`）: 板でする手順（食べる）・画面を開く・身に付ける（決めるボタンは物語の層が借りる）
 * - その場所だけ（場所の ID）: 1回で済む導入クエストの行動（旅の受け取り・売店で売る・レシピを買う…）
 * @param story 物語の欄
 * @param here いまのようす（第5話の分かれの場所を引くのに使う）
 * @return 絞り
 */
export function onlyPlace(story: StoryNow | null | undefined, here: Pick<Here, "district" | "points">): string | null | undefined {
  const st = story ? bandStep(story) : null;
  if (!story || !st) return undefined;
  if (Object.hasOwn(BOARD_STEP, st.step)) return null;
  const k = kindOf(st.step);
  if (k === "open" || k === "wear") return null;
  if (k !== "guide" || ROAM.test(st.step)) return undefined;
  const ev = st.step.startsWith("k77:") ? st.step.slice("k77:".length) : st.step;
  const to = Object.hasOwn(GUIDE_AT, ev) ? GUIDE_AT[ev] : null;
  /* 拾う・揺するは `isleActFits` が絞る。第5話・第6話の食べ歩き・撮影は、飲食店街のどの店・展望台でもできるので絞らない */
  if (!to || to.startsWith("gather:") || to.startsWith("media:")) return undefined;
  const a = aimOf(st, here, story.done);
  return a && typeof a.route === "string" ? a.route : undefined;
}

/**
 * **島の施設のボタン（遊び場の鍵 `spot`）を、いまの手順の横に出してよいか。**
 * @param only `onlyPlace` の答え
 * @param spot 遊び場の鍵（`kitchen`・`busstop` など）
 * @param spotOf 場所の ID → 遊び場の鍵（`Isle4.tsx` の表）
 * @return 出してよいか
 */
export function spotFits(only: string | null | undefined, spot: string, spotOf: (place: string) => string | undefined): boolean {
  if (only === undefined) return true;
  if (only === null) return false;
  return spotOf(only) === spot;
}

/* ======================================================= 3. 台所の板の最初の選び */

/** 台所の板が読むレシピ（口の `cook.recipes`。`got` は教わった順。0 が最初） */
export type DishPick = { id: string; can: number; got?: number };

/**
 * 始まっている章のいまの手順（帯の手順を先に）が名指す料理（台本の `dish`）。無ければ null。
 * @param story 物語の欄
 * @return 料理の id
 */
export function stepDish(story: StoryNow | null | undefined): string | null {
  if (!story) return null;
  const band = bandStep(story);
  const all = band ? [band, ...story.open.filter((x) => x !== band)] : [...story.open];
  for (const st of all) {
    const s = Object.hasOwn(STEPS, st.step) ? STEPS[st.step] : null;
    if (s && s.kind === "guide" && s.dish) return s.dish;
  }
  return null;
}

/**
 * 教わった順の新しい順（`got` の大きい順。`got` の無い口は、返した並びのまま）。
 * @param recipes レシピ
 * @return 並べ替えた写し
 */
export function newestFirst<T extends DishPick>(recipes: readonly T[]): T[] {
  return [...recipes].sort((a, b) => (b.got ?? -1) - (a.got ?? -1));
}

/**
 * **台所の板の「作る料理」の最初の選び。**
 * 1. いまの手順が料理を名指していて、そのレシピを持っている → その料理
 * 2. 作れる料理（材料がそろう）のうち、最後に教わったもの
 * 3. 作れる料理が無い → 最後に教わったもの
 * @param story 物語の欄
 * @param recipes 持っているレシピ
 * @return 料理の id（レシピが無ければ空）
 */
export function firstDish(story: StoryNow | null | undefined, recipes: readonly DishPick[]): string {
  const named = stepDish(story);
  if (named && recipes.some((r) => r.id === named)) return named;
  const order = newestFirst(recipes);
  return order.find((r) => r.can > 0)?.id ?? order[0]?.id ?? "";
}

/* ======================================================= 4. 売店・持ち物の板の最初の形 */

/** 売店の板で、手順の料理の足りない材料をまとめて選んだ印（品の鍵と重ならない） */
export const SHORT_PICK = "short:dish";

/** 売店の売る欄の1行（`sell4.ts` の `SellRow4` のうち、ここが読む所） */
export type SellPick = { kind: "food" | "dish" | "media"; key: string };

/**
 * **売店の板の最初の札と選び。** 売る手順（第4話「売店で、あまったものを売る」・第6話の素材を売る）なら「売る」の札で、
 * 売る品を選んだ形で開く（画面の下の1つのボタンが「1つ売る」になる。VU-7・VU-43）。あまったものは料理を先に、
 * 素材を売る手順は素材を選ぶ。ほかは「買う」の札で、何も選ばない
 * @param story 物語の欄
 * @param rows 売れる行（並びのまま）
 * @return 札と選び
 */
export function storeStart(
  story: StoryNow | null | undefined,
  rows: readonly SellPick[],
  short: { dish: string } | null = null,
): { tab: "buy" | "sell"; pick: string | null } {
  /* 手順の料理の材料が足りない: 「買う」の札で、足りない分をまとめて買う形（`dishShort`） */
  if (short) return { tab: "buy", pick: SHORT_PICK };
  const st = story ? bandStep(story) : null;
  if (st?.step === "k77:sellShop") return { tab: "sell", pick: (rows.find((r) => r.kind === "dish") ?? rows[0])?.key ?? null };
  if (st?.step === "k77:sellMedia") return { tab: "sell", pick: rows.find((r) => r.kind === "media")?.key ?? null };
  return { tab: "buy", pick: null };
}

/**
 * **持ち物の板の最初の札と選び。** 食べる手順なら「料理」の札で、いちばん上の料理を選んだ形で開く（詳しい板の「食べる」が
 * 一番の操作になる）。ほかは「すべて」で、何も選ばない
 * @param story 物語の欄
 * @param dishes 料理の札の品の鍵（並びのまま）
 * @return 札と選び
 */
export function bagStart(story: StoryNow | null | undefined, dishes: readonly string[]): { tab: "all" | "dish"; pick: string | null } {
  if (boardStepOf(story)?.board === "bag") return { tab: "dish", pick: dishes[0] ?? null };
  return { tab: "all", pick: null };
}

/* ======================================================= 5. 板の中で手順が進んだら、板を閉じるか */

/**
 * **板の中の操作で帯の手順が進んだあと、板を閉じて島に戻すか。**
 * - 次の手順が思い出の場面（旅に出した直後の第2話・食べ歩きの第5話・2度目の旅の第6話）→ 閉じる（場面は島の上に出る）
 * - 終えた手順が、板でする手順（食べる）→ 閉じる（次の手順の帯と決めるボタンが島に出る）
 * - ほか（料理を作り終えた・画面を開いた…）→ 閉じない（遊んでいる板をふさがない）
 * @param prev 操作の前の物語の欄
 * @param next 操作の後の物語の欄
 * @return 閉じるか
 */
export function closeAfter(prev: StoryNow | null | undefined, next: StoryNow | null | undefined): boolean {
  const a = prev ? bandStep(prev) : null;
  const b = next ? bandStep(next) : null;
  if (!a || !b || (a.chapter === b.chapter && a.step === b.step)) return false;
  if (kindOf(b.step) === "memory") return true;
  return Object.hasOwn(BOARD_STEP, a.step);
}

/* ======================================================= 6. 手順の料理の材料が足りないとき */

/** 台所の板が読むレシピのうち、材料まで（口の `cook.recipes`） */
export type DishUses = DishPick & { uses: Readonly<Record<string, number>> };

/**
 * **料理を作る手順が名指す料理の、足りない材料。** 第3話は教わったばかりの暗殺者のパスタを最初に選ぶが、はじめの配りものと
 * 第1話の拾うだけでは材料がそろわない（材料は基本採集と売店でそろえる。物語の仕様 VS-15・表3-1）。そのあいだは、帯・印・
 * 台所の一番の操作が「売店で材料を買う」の1つを指し、売店の板は足りない分をまとめて買う形で開く（VU-43）。
 * 名指しの料理を持っていない・1皿でも作れる・もうコンロで作っている・名指しが無いときは null。
 * @param story 物語の欄
 * @param recipes 持っているレシピ（材料つき）
 * @param have 食材 → 持っている数
 * @param cooking コンロに載っている料理（作っている・できた）
 * @return 料理と、足りない材料（食材・足りない数）
 */
export function dishShort(
  story: StoryNow | null | undefined,
  recipes: readonly DishUses[] | null | undefined,
  have: (food: string) => number,
  cooking: readonly string[] = [],
): { dish: string; short: [string, number][] } | null {
  const id = stepDish(story);
  const r = id ? recipes?.find((x) => x.id === id) : undefined;
  if (!r || r.can > 0 || cooking.includes(r.id)) return null;
  const short = Object.entries(r.uses)
    .map(([f, n]): [string, number] => [f, n - have(f)])
    .filter(([, n]) => n > 0);
  return short.length ? { dish: r.id, short } : null;
}

/* ======================================================= 7. 島に行き先を持たない手順の印（HUD のボタン） */

/** 印を付ける HUD のボタン（`hud4.ts` の `HudButton4` のうち、物語の手順が指すもの） */
export type HudAim = "menu" | "bag" | "daily";

/**
 * **島に行き先を持たない手順の目的地の印**（VU-43「目的地は必ず示す」）。食べるは持ち物のボタン、デイリー依頼はデイリー依頼の
 * ボタン、ほかの画面を開く手順（図鑑はクッキングの画面の図鑑の札。VU-22）・身に付ける・趣味を選ぶはメニューのボタンに印を付ける。
 * 島に行き先のある手順は null（島の上の印と足あと）
 * @param story 物語の欄
 * @return 印を付ける HUD のボタン
 */
export function hudAim(story: StoryNow | null | undefined): HudAim | null {
  const st = story ? bandStep(story) : null;
  if (!st) return null;
  if (boardStepOf(story)?.board === "bag") return "bag";
  if (st.step === "open:daily") return "daily";
  const k = kindOf(st.step);
  if (k === "open" || k === "wear" || st.step === "choose") return "menu";
  return null;
}

/**
 * **レシピ屋の板の最初の選び。** 第4話「レシピを買う」の手順なら、並んでいるうちコインで買える最初のレシピを選んだ形で開く
 * （画面の下の1つのボタンが「買う」。VU-43）。買えるものが無ければ最初のレシピ。ほかの手順は何も選ばない
 * @param story 物語の欄
 * @param shelf 並んでいるレシピ（並びのまま）
 * @param coins 持っているコイン
 * @return 選ぶレシピの id（選ばないなら null）
 */
export function recipeStart(story: StoryNow | null | undefined, shelf: readonly { id: string; price: number }[], coins: number): string | null {
  const st = story ? bandStep(story) : null;
  if (st?.step !== "k77:buyRecipe") return null;
  return (shelf.find((r) => r.price <= coins) ?? shelf[0])?.id ?? null;
}

/**
 * **着せ替えの板の最初の形。** 第3話「作った料理を手に持つ」の手順なら、図鑑に載せた料理のうちいちばん新しいもの（無ければ
 * 外食の料理）を選んだ形で開く（持ち物の「手に持つ」と同じ形。VU-32。札は「手に持つ」になり、見本がその品を持つ）。
 * ほかの手順は何も選ばない（札は「姿」から）
 * @param story 物語の欄
 * @param keys 手に持てる品の鍵（新しい順。料理は `d:`・外食は `o:`）
 * @return 選ぶ品の鍵（選ばないなら null）
 */
export function wearStart(story: StoryNow | null | undefined, keys: readonly string[]): string | null {
  const st = story ? bandStep(story) : null;
  if (st?.step !== "wear:dish") return null;
  return keys.find((k) => k.startsWith("d:")) ?? keys.find((k) => k.startsWith("o:")) ?? null;
}

/**
 * **物語の先生の一言（終えた会話の最後の1行）を、決めるボタンに借りないか。** 帯の手順が板でする手順（食べる）か、島に
 * 行き先を持つ導入クエストの行動・行き先の手順（レシピを買う・市場へ行く…）なら借りない。決めるボタンは、いまの手順の
 * 1つだけ（VU-43）。第4話「レシピを買う」で、レシピ屋の前に立つフレッドの「フレッドと話す」が決めるボタンに残り、
 * レシピ屋に入れなかった（通しのプレイ 2026-12-15）。歩き回る手順（料理を作る・40回）は行き先を1つに決めないので借りる
 * @param story 物語の欄
 * @param here いまのようす
 * @return 借りないか
 */
export function recallOff(story: StoryNow | null | undefined, here: Here): boolean {
  if (!story) return false;
  if (boardStepOf(story)) return true;
  const st = bandStep(story);
  if (!st || ROAM.test(st.step)) return false;
  const k = kindOf(st.step);
  if (k !== "guide" && k !== "go") return false;
  return aimOf(st, here, story.done) !== null;
}

/**
 * **借りかけた決めるボタンを、いまの手順のために返すか。** 帯の手順ではない会話（ほかに始まっている章の会話・終えた会話の
 * 最後の1行）は、`recallOff` が「借りない」と言う手順のあいだ借りない。第4話「レシピを買う」のあいだ、第3話を終えて
 * 始まったパンの章の「フレッドと話す」がレシピ屋の前で決めるボタンを取り、レシピ屋に入れなかった（通しのプレイ
 * 2026-12-15）。帯の手順の会話は返さない。レシピを買ったあと（歩き回る手順）は、パンの章の会話をまた借りる
 * @param story 物語の欄
 * @param here いまのようす
 * @param w 借りかけたもの（`aim.ts` の `wantOf` の答え）
 * @return 返すか
 */
export function wantOff(story: StoryNow | null | undefined, here: Here, w: { kind: string; st?: StepNow } | null): boolean {
  if (!w || !story) return false;
  const side = w.kind === "recall" || (w.kind === "talk" && w.st?.step !== bandStep(story)?.step);
  return side && recallOff(story, here);
}
