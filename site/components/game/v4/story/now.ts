/**
 * **いまの手順に合わせて、島のボタンと板の最初の形を決める**（VU-43「次にやることはいつも1つ」。帯・目的地の印・決めるボタンは、
 * いまの手順の1つだけを指す）。純粋な関数だけを置く。描くのは `Isle4.tsx`・`Layer4.tsx`・施設の画面（`screens/place/`）・持ち物。
 *
 * 1. **島の施設のボタンは絞らない**（VU-43 の注。物語の手順は案内であってふさぎではない。前の `onlyPlace`・`spotFits` は
 *    施設を手順の場所1つに絞り、料理の回数の手順のあいだレシピ屋に入れなかった。オーナー 2026-12-20）
 * 2. **島に行き先を持たない手順の決めるボタン**（`BOARD_STEP`）。食べるは持ち物の板でする（VU-32）
 * 3. **台所の板の「作る料理」の最初の選び**（`firstDish`）。いまの手順の料理（第3話は教わったばかりの暗殺者のパスタ）。
 *    手順に料理の指定が無ければ、作れる料理のうち最後に教わったもの。パンを最初の料理として見せない（オーナー 2026-12-15）
 * 4. **売店・持ち物の板の最初の札と選び**（`storeStart`・`bagStart`）。売る手順なら「売る」の札で、売る品を選んだ形で開く
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_now_selftest.mjs` がその場で tsc に通して読む）。
 */

import { COOKING, actOf, aimOf, bandStep, kindOf, type Aim, type Here, type StepNow, type StoryNow } from "./aim";
import { SAY4 } from "../say4";
import { stepOf } from "./items";
import { waitLeft } from "./left";
import { sellRows4, type SellIn4 } from "../sell4";
import { GATHER4, ISLAND4, placeOf } from "../district";

/* ======================================================= 1. 島に行き先を持たない手順 */

/** 料理を作る・回数を重ねる手順（`wantOff` が読む） */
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
    const s = stepOf(st.step);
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
 * 2. いまの手順か、まだのデイリー依頼が名指す料理（`opt.asked`。`quest4.ts` の `askedFirst4`）。材料が足りず、ほかに作れる
 *    料理があるときは選ばない（印は付いている。押せない品を選んだ形で開かない）
 * 3. 作れる料理（材料がそろう）のうち、最後に教わったもの
 * 4. 作れる料理が無い → 採集だけでそろう料理のうち最後に教わったもの（`gatherable` を渡したとき。帯と印が、その料理の
 *    足りない食材の採集の場所を指す。`dishShort`）。それも無ければ最後に教わったもの
 * @param story 物語の欄
 * @param recipes 持っているレシピ
 * @param gatherable 採集で出る食材か（渡さなければ 4 の前半を飛ばす）
 * @return 料理の id（レシピが無ければ空）
 */
export function firstDish(story: StoryNow | null | undefined, recipes: readonly (DishPick & { uses?: Readonly<Record<string, number>> })[], opt?: GatherOpt): string {
  const named = stepDish(story);
  if (named && recipes.some((r) => r.id === named)) return named;
  const order = newestFirst(recipes);
  const made = order.find((r) => r.can > 0)?.id;
  const asked = recipes.find((r) => r.id === opt?.asked);
  if (asked && (asked.can > 0 || !made)) return asked.id;
  if (made) return made;
  const near = opt ? gatherDish(recipes, opt)?.id : undefined;
  return near ?? order[0]?.id ?? "";
}

/** 足りない食材のポイントが島に1つも出ていないときに、足りない数に足す重み（出ている食材でそろう料理を先にする） */
const OFF_ISLE = 1000;

/** 採集でそろえる料理を選ぶときの手がかり */
export type GatherOpt = {
  /** 採集で出る食材か（口の `gather.have` の鍵） */
  gatherable: (food: string) => boolean;
  /** 食材 → 持っている数（渡さなければ 0） */
  have?: (food: string) => number;
  /** 何皿分をそろえるか（並べて使えるコンロの数。既定 1） */
  batch?: number;
  /** その食材の採集ポイントが、いま島に出ているか（渡さなければ出ているとみる） */
  out?: (food: string) => boolean;
  /** 手順か依頼が名指す料理（台所の最初の選びだけが使う） */
  asked?: string;
};

/**
 * **採集だけでそろう料理のうち、`batch` 皿分の足りない材料がいちばん少ないもの**（同じなら最後に教わったもの）。
 * 第4話の料理の課題（回数は K-77）で、遠くの食材を何度も採りに行かせない（材料の少ない皿を、開いているコンロの数だけ並べる）。
 * 足りない食材のうち、いま島にポイントが1つも出ていないもの（`opt.out`）は、1つにつき `OFF_ISLE` 個足りないとみる
 * （出ている食材でそろう料理を先に選ぶ。小麦のポイントが島に無いあいだ、パンを選び続けて止まっていた。通しのプレイ 2026-12-16）
 * @param recipes 持っているレシピ（材料つき）
 * @param opt 手がかり
 * @return 料理（無ければ undefined）
 */
export function gatherDish<R extends DishPick & { uses?: Readonly<Record<string, number>> }>(recipes: readonly R[], opt: GatherOpt): R | undefined {
  const have = opt.have ?? (() => 0);
  const b = Math.max(1, opt.batch ?? 1);
  let best: R | undefined;
  let bestN = Infinity;
  /* いま島にポイントの無い食材が足りない料理は後に回す（その食材の実りを待たせない。まとめ役の決定 2026-12-16 の1） */
  const out = opt.out ?? (() => true);
  for (const r of newestFirst(recipes)) {
    if (!onlyGather(r.uses, opt.gatherable)) continue;
    const n = Object.entries(r.uses ?? {}).reduce((a, [f, k]) => {
      const lack = Math.max(0, k * b - have(f));
      return a + lack + (lack > 0 && !out(f) ? OFF_ISLE : 0);
    }, 0);
    if (n < bestN) {
      best = r;
      bestN = n;
    }
  }
  return best;
}

/** 材料が全部、採集で出る食材か（材料の無いレシピは false） */
function onlyGather(uses: Readonly<Record<string, number>> | undefined, gatherable: (food: string) => boolean): boolean {
  const fs = Object.keys(uses ?? {});
  return fs.length > 0 && fs.every(gatherable);
}

/* ======================================================= 4. 売店・持ち物の板の最初の形 */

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
export function storeStart(story: StoryNow | null | undefined, rows: readonly SellPick[]): { tab: "buy" | "sell"; pick: string | null } {
  /* 物語の手順で売店の品を買わせない（物語の仕様 表3-1 の注「第3話の材料と第7話の売店は、寄るだけの手順」）。足りない材料は採集へ（`dishShort`） */
  const st = story ? bandStep(story) : null;
  if (st?.step === "k77:sellShop") return { tab: "sell", pick: (rows.find((r) => r.kind === "dish") ?? rows[0])?.key ?? null };
  if (st?.step === "k77:lack:sell") return { tab: "sell", pick: (rows.find((r) => r.kind === "dish") ?? rows[0])?.key ?? null };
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
 * - 次の手順が思い出の場面（旅に出た直後の第2話・食べ歩きの第5話・2度目の旅の第6話）→ 閉じる（場面は島の上に出る）
 * - 終えた手順が、板でする手順（食べる）→ 閉じる（次の手順の帯と決めるボタンが島に出る）
 * - 終えた手順が、建物に入って済んだ歩く手順 → 閉じない（入った店で、これから買い物をする）
 * - 終えた手順が、着せ替え（料理を手に持つ・子を連れて歩く）→ 閉じない（着た姿を見て、選び直せる。思い出は、本人が閉じたあとに
 *   出る）。押した瞬間に板が消え、何を着たのか見えなかった（2026-12-23）
 * - ほか（料理を作り終えた・画面を開いた…）→ 閉じない（遊んでいる板をふさがない）
 * @param prev 操作の前の物語の欄
 * @param next 操作の後の物語の欄
 * @return 閉じるか
 */
export function closeAfter(prev: StoryNow | null | undefined, next: StoryNow | null | undefined): boolean {
  const a = prev ? bandStep(prev) : null;
  /* 口の答えは追う物語を持たないので、前の欄の選びを当てて比べる（`follow.ts`） */
  const b = next ? bandStep(prev?.follow && !next.follow ? { ...next, follow: prev.follow } : next) : null;
  if (!a || !b || (a.chapter === b.chapter && a.step === b.step)) return false;
  /* 建物に入って済んだ歩く手順（`aim.ts` の `enteredGo`）のあとは閉じない。入った店で買い物をする前に板が閉じる */
  if (a.step.startsWith("go:") || a.step.startsWith("wear:")) return false;
  if (kindOf(b.step) === "memory") return true;
  return Object.hasOwn(BOARD_STEP, a.step);
}

/* ======================================================= 6. 手順の料理の材料が足りないとき */

/** 台所の板が読むレシピのうち、材料まで（口の `cook.recipes`） */
export type DishUses = DishPick & { uses: Readonly<Record<string, number>> };

/**
 * 足りない材料（材料の並びのまま）。物語の手順・依頼のカード・台所が、同じ数え方で言う
 * @param uses 1皿の材料
 * @param have 食材 → 持っている数
 * @param batch 何皿分か
 * @return 食材と足りない数（足りていれば空）
 */
export function dishLack4(uses: Readonly<Record<string, number>>, have: (food: string) => number, batch = 1): [string, number][] {
  return Object.entries(uses)
    .map(([f, n]): [string, number] => [f, n * batch - have(f)])
    .filter(([, n]) => n > 0);
}

/** 料理を作る物語の手順（第3話の作る・第4話の料理の課題（回数は K-77）・第6話の2つ目のレシピ）。名指しの料理が無い手順は採集だけでそろう料理を見る */
const COOK_STEP = COOKING;

/**
 * **料理を作る物語の手順で、作る料理の足りない材料。** 物語の手順では売店・市場の品を買わせない（物語の仕様 表3-1 の注。
 * パスタの材料は、小麦粉・トマト・スパイスを拾い、オリーブを揺すってそろう。まとめ役の決定 2026-12-16）。足りないあいだは、
 * 帯・目的地の印・台所の板の一言が、足りない食材の採集の場所を指す（`gatherLead`。VU-43）。
 * - 手順が料理を名指す（第3話のパスタ）: その料理。持っていない・1皿でも作れる・もうコンロで作っているときは null
 * - 名指しが無い料理の手順（第4話の料理の課題（回数は K-77））: コンロが空で、コンロの数（`batch`）だけ並べられる料理がまだ無いとき、採集だけで
 *   そろう料理のうち足りない材料のいちばん少ないもの（`gatherDish`）の、`batch` 皿分の足りない材料。足りない食材のポイントが
 *   どれも出ていなければ、1皿でも作れるなら null（いまある分を作りに行く）。`opt` を渡さなければ見ない
 * - 料理の手順でない・物語の欄が無い: null（物語の外の自由な料理は、ここで案内しない）
 * @param story 物語の欄
 * @param recipes 持っているレシピ（材料つき）
 * @param have 食材 → 持っている数
 * @param cooking コンロに載っている料理（作っている・できた）
 * @param opt 採集でそろえる手がかり（名指しの無い手順だけが使う）
 * @return 料理と、足りない材料（食材・足りない数）
 */
export function dishShort(
  story: StoryNow | null | undefined,
  recipes: readonly DishUses[] | null | undefined,
  have: (food: string) => number,
  cooking: readonly string[] = [],
  opt?: GatherOpt,
): { dish: string; short: [string, number][] } | null {
  const id = stepDish(story);
  let r: DishUses | undefined;
  let b = 1;
  if (id) {
    r = recipes?.find((x) => x.id === id);
    if (!r || r.can > 0 || cooking.includes(r.id)) return null;
  } else {
    const st = story ? bandStep(story) : null;
    b = Math.max(1, opt?.batch ?? 1);
    if (!st || !COOK_STEP.test(st.step) || !opt || !recipes || cooking.length || recipes.some((x) => x.can >= b)) return null;
    r = gatherDish(recipes, { ...opt, have });
    if (!r) return null;
  }
  const short = dishLack4(r.uses, have, b);
  if (!short.length) return null;
  /* 名指しの無い手順: 足りない食材がどれも島に出ていなければ、いまある分（1皿でも）を作りに行く */
  if (!id && opt?.out && !short.some(([f]) => opt.out!(f)) && recipes?.some((x) => x.can > 0)) return null;
  return { dish: r.id, short };
}

/** 出ている採集ポイント（口の `gather.points` のうち、ここが読む所） */
export type GatherPoint = { kind: string; spot: number; food: string; verb: string };

/** 手順の料理の材料を読む口の欄（口の `me` のうち、ここが読む所。`api4.ts` を読まない） */
export type ShortView = {
  story?: StoryNow | null;
  bag?: { items: readonly { key: string; n: number }[] } | null;
  gather?: { have?: Readonly<Record<string, unknown>> | null; points: readonly GatherPoint[]; canShake?: boolean } | null;
};
/** 台所の欄（口の `cook` のうち、ここが読む所。`useStoves4.ts` の `cookOf4`） */
export type ShortCook = { recipes?: readonly DishUses[] | null; row?: readonly { play?: { recipe: string } | null }[] | null; stoves?: number } | null | undefined;

/**
 * **いまの手順の料理の足りない材料**（`dishShort` に口の欄をそのまま渡す。物語の層の帯・印と、島の画面の「いまやること」・
 * 行き方の「採集の場所」が同じ答えを使う）。いま採れるポイント（`reachable`）だけを「出ている」とみる
 * @param v 口の `me`
 * @param cook 台所の欄
 * @return `dishShort` の答え
 */
export function shortNow(v: ShortView, cook: ShortCook): { dish: string; short: [string, number][] } | null {
  const reach = reachable(v.gather);
  return dishShort(
    v.story,
    cook?.recipes,
    (f) => v.bag?.items.find((x) => x.key === `m:${f}`)?.n ?? 0,
    (cook?.row ?? []).flatMap((r) => (r.play ? [r.play.recipe] : [])),
    {
      gatherable: (f) => Object.hasOwn(v.gather?.have ?? {}, f),
      batch: cook?.stoves ?? 1,
      out: (f) => reach.some((p) => p.food === f),
    },
  );
}

/**
 * **いま要る食材**（手順の料理の足りない材料の食材。足りない数の多い順ではなく、レシピの材料の並びのまま）。
 * 採集の案内（`aim.ts` の `aimOf` の `Here.need`・`nearestGatherAt`）は、この食材のポイントへ導く。料理の課題の見直しで
 * 採集のポイントを食材ごとに割り当て直した（小麦粉 6・はちみつ 4。台所の近く）ので、食材を問わず宿に近いポイントへ
 * 引くと、小麦粉が要るのにトマトの菜園へ行かせることがある。決まらなければ空（そのときだけ、食材を問わず近いもの）
 * @param short `dishShort` の答え
 * @return 食材
 */
export function needFoods(short: { short: readonly [string, number][] } | null | undefined): string[] {
  return short?.short.map(([f]) => f) ?? [];
}

/** 採る動きの言い方（島の決めるボタンと同じ） */
export const VERB_JA: Readonly<Record<string, string>> = { pick: "拾う", shake: "揺する", dig: "掘る" };

/**
 * **足りない材料を、どの採集ポイントで採るか。** 足りない食材のどれかが採れるポイントのうち、**いま立っている所にいちばん近い
 * もの**の食材と、その食材のポイントだけ（目的地の印は、そのうちいちばん近いもの。`aim.ts` の `aimOf` に、このポイントだけを
 * 渡す。オーナー 2026-12-16 #384 の12「採集の行き方を押すと何をすればよいか分からない」。前は足りない食材の並びの順で、遠い
 * ポイントを先に指すことがあった）。`dist` を渡さなければ、足りない食材の並びの順の最初。
 * **どの足りない食材のポイントも出ていなければ、いま出ているポイントのうちいちばん近いもの**（`any: true`。採ったポイントは
 * 空いた所へ移るので、拾うほど足りない食材が出る見込みが上がる。V-D01-3）。「また実るのを待つ」とは言わない（待っても明けない
 * 並びがある。20か所に14個が出ていて、足りない食材の場所が全部空いていると、どのポイントもその食材にならない。まとめ役の
 * 決定 2026-12-16 の1・4）。ポイントが1つも出ていないときだけ `points` が空
 * @param short `dishShort` の答え
 * @param points 出ている採集ポイント
 * @param dist ポイントまでの遠さ（渡さなければ並びの最初をいちばん近いとみる）
 * @return 足りない食材・採る食材と動き・ポイント・足りない食材と別のポイントを指すか
 */
export function gatherLead<P extends GatherPoint>(
  short: { short: readonly [string, number][] } | null | undefined,
  points: readonly P[],
  dist?: (p: P) => number,
): { food: string; verb: string | null; points: P[]; need: string; any: boolean } | null {
  if (!short?.short.length) return null;
  const d = dist ?? (() => 0);
  const needs = short.short.map(([f]) => f);
  const fit = points.filter((p) => needs.includes(p.food));
  if (fit.length) {
    /* 近さが同じなら、足りない食材の並びの順（`dist` が無いときは並びの順の最初） */
    const rank = (p: P) => needs.indexOf(p.food);
    const best = fit.reduce((a, b) => (d(b) < d(a) || (d(b) === d(a) && rank(b) < rank(a)) ? b : a));
    const f = best.food;
    return { food: f, verb: best.verb, points: fit.filter((p) => p.food === f), need: f, any: false };
  }
  const need = needs[0];
  if (!points.length) return { food: need, verb: null, points: [], need, any: true };
  const p = points.reduce((a, b) => (d(b) < d(a) ? b : a));
  return { food: p.food, verb: p.verb, points: [p], need, any: true };
}

/**
 * 採集ポイントまでの遠さ（縦は 1.4 倍に縮めて測る。島の上の置き場は `district.ts` の `GATHER4`。置き場の無いポイントは無限に遠い）。
 * @param p ポイント
 * @param x 測る所
 * @param y 測る所
 * @return 遠さ
 */
export function pointDist(p: { kind: string; spot: number }, x: number, y: number): number {
  const at = (GATHER4 as Readonly<Record<string, readonly (readonly [number, number])[]>>)[p.kind]?.[p.spot];
  return at ? Math.hypot(at[0] - x, (at[1] - y) * 1.4) : Infinity;
}

/**
 * **いちばん近い採集ポイントの点**（行き方の「採集の場所」の行き先。オーナー 2026-12-16 #384 の12「採集の行き方を押すと何を
 * すればよいか分からない」。前は乗り場のそばの決まった1点へ引き、そこに実りが無いと何もできなかった）。
 * いま要る食材（`need`。`needFoods`）が決まっていれば、その食材のポイントのうちいちばん近いもの（出ていなければ、食材を問わず）
 * @param points いま採れるポイント（`reachable`）
 * @param x 測る所
 * @param y 測る所
 * @param need いま要る食材（渡さなければ食材を問わない）
 * @return 点（ポイントが無ければ null）
 */
export function nearestGatherAt(points: readonly { kind: string; spot: number; food?: string }[], x: number, y: number, need: readonly string[] = []): [number, number] | null {
  const fit = need.length ? points.filter((p) => p.food !== undefined && need.includes(p.food)) : [];
  return nearestOf(fit.length ? fit : points, x, y);
}

/** いちばん近いポイントの点（無ければ null） */
function nearestOf(points: readonly { kind: string; spot: number }[], x: number, y: number): [number, number] | null {
  let best: [number, number] | null = null;
  let bd = Infinity;
  for (const p of points) {
    const at = (GATHER4 as Readonly<Record<string, readonly (readonly [number, number])[]>>)[p.kind]?.[p.spot];
    const d = pointDist(p, x, y);
    if (at && d < bd) {
      bd = d;
      best = [at[0], at[1]];
    }
  }
  return best;
}

/**
 * 場所（行き方の ID）からの採集ポイントの遠さ（台所の板が、島に戻ったときの帯と同じポイントを指す）。場所が無ければ undefined
 * @param place 場所の ID
 * @return 遠さの関数
 */
export function distFrom(place: string): ((p: { kind: string; spot: number }) => number) | undefined {
  const at = placeOf(place)?.at;
  return at ? (p) => pointDist(p, at[0], at[1]) : undefined;
}

/**
 * **いま採れるポイント**（揺する・掘るは元気を使う。元気が足りないあいだは数えない。K-12・口の `gather.canShake`）。
 * 案内（`gatherLead`）と「出ているか」（`GatherOpt.out`）は、これだけを見る（揺せないオリーブの木へ案内しない）
 * @param gather 口の `gather`
 * @return ポイント
 */
export function reachable<P extends { kind: string }>(gather: { points: readonly P[]; canShake?: boolean } | null | undefined): P[] {
  return (gather?.points ?? []).filter((p) => p.kind !== "shake" || gather?.canShake !== false);
}

/**
 * 採集ポイントのうち、その点にいちばん近いもの。
 * @param points ポイント（1つ以上）
 * @param x 点
 * @param y 点
 * @return いちばん近いポイント
 */
export function nearestPoint<P extends { kind: string; spot: number }>(points: readonly P[], x: number, y: number): P {
  return points.reduce((a, b) => (pointDist(b, x, y) < pointDist(a, x, y) ? b : a));
}

/** 採れるポイントが1つも無いあいだの帯（待てば必ず明ける待ち。K-09） */
export const LEAD_WAIT = "島の実りが戻るのを待つ";

/**
 * 帯の1行（足りない食材を採る）。**スマホ縦で1行に収める**: いちばん近い採れるポイントの「（食材）を（動き）」だけ
 * （オーナー 2026-12-16 #384 の12。前の「〜を拾うと、空いた所に新しい実りが出る」は2行に折れ、何をすればよいかが読めなかった。
 * 仕組みは帯に書かない。§6）。足りない食材と別のポイントを指すとき（`any`）も同じ形（採ると空いた所に実りが出る）。
 * 採れるポイントが島に1つも無いとき（全部が戻りを待っている）だけ待つ形（`LEAD_WAIT`。ポイントは K-09 のあとに必ず1つずつ
 * 戻るので、待てば明ける）
 * @param lead `gatherLead` の答え
 * @param name 食材の名前
 * @return 帯の字
 */
export function leadBand(lead: { food: string; verb: string | null; any: boolean }, name: (food: string) => string): string {
  if (!lead.verb) return LEAD_WAIT;
  return SAY4[lead.verb as "pick" | "shake" | "dig"]({ name: name(lead.food) });
}

/** 採れる言い方（補足の「〜できます」の形） */
const CAN_JA: Readonly<Record<string, string>> = { pick: "拾えます", shake: "揺すれます", dig: "掘れます" };

/**
 * **帯の補足（足りない食材を採る）**（#1934・`docs/island-standards.md` §36.19「どこで・何を・いくつ」）。帯の字は「（食材）を
 * （動き）」の1行だけなので、補足に、いくつ要るかと、どこで採るか（採集の場所の印）を出す（スマホ縦で、右の数「2/10」と並んでも1行に収める。帯の字が何を採るかを言う）。前は採集の案内に替えた帯は
 * 補足を出さず、第4話の料理の課題の「あまいものを拾う 2/10」で、字だけでは次に何をすればよいか分からなかった。
 * 足りない食材と別のポイントを指すとき（`any`）は、そこで採ると空いた所に実りが出ることを言う（台所の板の `leadLine` と同じ）。
 * 採れるポイントが1つも無いあいだ（待つ帯）は、待つ手順の補足と同じ言い方
 * @param lead `gatherLead` の答え
 * @param short `dishShort` の答え（足りない数）
 * @param name 食材の名前
 * @return 補足
 */
export function leadHint(
  lead: { food: string; verb: string | null; need: string; any: boolean },
  short: { short: readonly [string, number][] } | null | undefined,
  name: (food: string) => string,
): string {
  if (!lead.verb) return "待つあいだも、島で遊べます";
  const n = short?.short.find(([f]) => f === lead.need)?.[1] ?? 1;
  if (!lead.any) return `あと${n}つ。印の所で${CAN_JA[lead.verb] ?? "拾えます"}`;
  return `${name(lead.need)}あと${n}つ。印で採ると出ます`;
}

/** 元気が満タンで食べられないあいだの帯の補足（揺する・掘るのポイントへ案内する。`eatFull`） */
export const FULL_HINT = "印のところでできます";

/** 撮れる名所が0のあいだの帯「〈名所〉の布を外す」の補足（布をかぶった名所の前で、決めるボタンが「布を外す」になる） */
export const VEIL_HINT = "名所の前で「布を外す」を押す";

/** 行ける街が1つのあいだの帯「レシピ屋で行き先を買う」の補足（レシピ屋の棚の名前。`RecipeShop4.tsx`） */
export const TRIP_HINT = "「旅歩きの行き先」の棚で買えます";

/**
 * 台所の板の1行（足りない食材を採る）。帯と同じ1つを指す
 * @param lead `gatherLead` の答え
 * @param name 食材の名前
 * @return 板の1行
 */
export function leadLine(lead: { food: string; verb: string | null; need: string; any: boolean }, name: (food: string) => string): string {
  if (!lead.verb) return `${name(lead.need)}が足りないよ。島の実りが戻るまで、少し待とう`;
  const v = VERB_JA[lead.verb] ?? "拾う";
  if (!lead.any) return `${name(lead.need)}が足りないよ。島で${v}とそろうよ`;
  return `${name(lead.need)}が足りないよ。${name(lead.food)}を${v}と、空いた所に新しい実りが出るよ`;
}

/**
 * **物語の「自分の分も食べる」の手順で、元気が満タンか。** 満タンのときは食べる操作を断る（V-D03-6「上限のときは食べる操作を
 * 断る」。決まりは変えない）。手順で詰まらないよう、そのあいだは帯・印が、元気を使う採集（揺する・掘る。K-12）を指し、
 * 持ち物の板は「おなかをすかせてから」の一言を出す（まとめ役の決定 2026-12-16）。
 * @param story 物語の欄
 * @param stamina 元気（口の `stamina`）
 * @return 満タンで食べられないか
 */
export function eatFull(story: StoryNow | null | undefined, stamina: { v: number; max: number } | null | undefined): boolean {
  return boardStepOf(story)?.board === "bag" && !!stamina && stamina.v >= stamina.max;
}

/* ======================================================= 7. 島に行き先を持たない手順の印（HUD のメニューのボタンと、メニューの項目） */

/** 印を付ける HUD のボタン（`hud4.ts` の `HudButton4`。右上はメニューだけ。#384） */
export type HudAim = "menu";

/**
 * **島に行き先を持たない手順の目的地の印**（VU-43「目的地は必ず示す」・VS-3-1）。右上はメニューのボタンだけなので
 * （オーナー 2026-12-16 #384「持ち物・デイリー依頼のボタンは不要」）、食べる（持ち物）・デイリー依頼・画面を開く・身に付ける・
 * 趣味を選ぶの手順は、どれもメニューのボタンに印を付ける。メニューの中のどの項目かは `menuAim`。
 * 島に行き先のある手順は null（島の上の印と足あと）
 * @param story 物語の欄
 * @param full 食べる手順で元気が満タンか（`eatFull`）
 * @return 印を付ける HUD のボタン
 */
export function hudAim(story: StoryNow | null | undefined, full = false): HudAim | null {
  const st = story ? bandStep(story) : null;
  if (!st) return null;
  /* 満タンで食べられないあいだは、持ち物に印を付けない（島の採集の場所を指す。`eatFull`） */
  if (boardStepOf(story)?.board === "bag") return full ? null : "menu";
  if (st.step === "open:daily") return "menu";
  const k = kindOf(st.step);
  if (k === "open" || k === "wear" || st.step === "choose") return "menu";
  return null;
}

/** メニューの中で印を付ける項目（`Menu4.tsx` の `Tile4` のうち、物語の手順が指すもの） */
export type MenuAim = "bag" | "daily" | "level" | "wear" | "cook";

/**
 * **メニューの中の目的地の印**（VS-3-1）。メニューのボタンに印が付いている手順（`hudAim`）で、メニューを開いたときに
 * どの項目を押すかを同じ印で示す。食べるは持ち物・デイリー依頼はデイリー依頼・島民レベルは島民レベル・身に付けるは着せ替え・
 * 図鑑はクッキング（図鑑はクッキングの画面の札。VU-22）。趣味を選ぶ・アプリの棚（売店）は1つの項目に決まらないので印を出さない
 * @param story 物語の欄
 * @param full 食べる手順で元気が満タンか（`eatFull`）
 * @return 印を付ける項目（無ければ null）
 */
export function menuAim(story: StoryNow | null | undefined, full = false): MenuAim | null {
  if (hudAim(story, full) !== "menu") return null;
  if (boardStepOf(story)?.board === "bag") return "bag";
  const st = story ? bandStep(story) : null;
  if (!st) return null;
  const MENU_OF: Readonly<Record<string, MenuAim>> = { "open:daily": "daily", "open:level": "level", "open:book": "cook" };
  if (Object.hasOwn(MENU_OF, st.step)) return MENU_OF[st.step];
  if (kindOf(st.step) === "wear") return "wear";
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
 * **着せ替えの板を「いっしょに歩く子」の札で開くか。** 第7話「迎えた子を連れて歩く」（`wear:pet`）の手順だけ。前は「姿」の札で開き、
 * 子を選ぶところが見えなかった（第3話の料理は、選んだ形で開く。`wearStart`。記録 #408）。子は自分で選ぶ
 * @param story 物語の欄
 * @return その札で開くか
 */
export function wearPetFirst(story: StoryNow | null | undefined): boolean {
  return (story ? bandStep(story) : null)?.step === "wear:pet";
}

/**
 * **物語の先生の一言（終えた会話の最後の1行）を、決めるボタンに借りないか。** 帯の手順が板でする手順（食べる）か、島に
 * 行き先を持つ導入クエストの行動・行き先の手順（レシピを買う・市場へ行く…）なら借りない。決めるボタンは、いまの手順の
 * 1つだけ（VU-43）。第4話「レシピを買う」で、レシピ屋の前に立つフレッドの「フレッドと話す」が決めるボタンに残り、
 * レシピ屋に入れなかった（通しのプレイ 2026-12-15）。料理を作る手順（パスタ・料理の課題）のあいだも借りない（決めるボタンは
 * 「料理を作る」の1つ。まとめ役の決定 2026-12-16 の3）
 * @param story 物語の欄
 * @param here いまのようす
 * @return 借りないか
 */
export function recallOff(story: StoryNow | null | undefined, here: Here): boolean {
  if (!story) return false;
  if (boardStepOf(story)) return true;
  const st = bandStep(story);
  if (st && COOKING.test(st.step)) return true;
  if (!st || ROAM.test(st.step)) return false;
  const k = kindOf(st.step);
  if (k !== "guide" && k !== "go") return false;
  return aimOf(st, here, story.done) !== null;
}

/**
 * **借りかけた決めるボタンを、いまの手順のために返すか。** 帯の手順ではない会話（ほかに始まっている章の会話・終えた会話の
 * 最後の1行）は、`recallOff` が「借りない」と言う手順のあいだ借りない（ほかの章の会話は、そのうち帯の行き先に着いているあいだだけ）。第4話「レシピを買う」のあいだ、第3話を終えて
 * 始まったパンの章の「フレッドと話す」がレシピ屋の前で決めるボタンを取り、レシピ屋に入れなかった（通しのプレイ
 * 2026-12-15）。帯の手順の会話は返さない。レシピを買ったあと（歩き回る手順）は、パンの章の会話をまた借りる
 * @param story 物語の欄
 * @param here いまのようす
 * @param w 借りかけたもの（`aim.ts` の `wantOf` の答え）
 * @return 返すか
 */
export function wantOff(story: StoryNow | null | undefined, here: Here, w: { kind: string; st?: StepNow } | null): boolean {
  if (!w || !story) return false;
  if (w.kind === "recall") return recallOff(story, here);
  if (w.kind !== "talk" || w.st?.step === bandStep(story)?.step) return false;
  /* ほかの章の会話（チュートリアルのあいだに買ったレシピの物語のフレッドなど）は、帯の行き先に着いているあいだだけ返す。
     行き先を持つ手順のあいだずっと返すと、料理40回の手順のあいだ買ったレシピの物語を始められず、レシピが開かなかった
     （オーナー 2026-12-20「チュートリアル中も操作は一通りできないと困る」「レシピを買っても解放できない」） */
  if (!recallOff(story, here)) return false;
  const st = bandStep(story);
  const a = st ? aimOf(st, here, story.done) : null;
  return a !== null && here.near(a.at);
}

/* ======================================================= 8. 撮る手順で、撮れる名所が0のとき（布の所へ） */

/** 口の名所写真家の欄のうち、ここが読む所（`photo.ts` の `photoView`。`screens/place/fields4.ts` の `Tower4View`） */
export type PhotoNow = { ready: boolean; pool?: number; veils?: readonly { id: string; state: "veil" | "story" }[] };

/**
 * 名所が1つも建っていない島で、撮る手順を待つあいだの帯の補足（VS-14。U-11 のご回答 C）。撮る手順は名所が建つまで進まないので、
 * なぜ進まないかと、どこで進みを見られるか（撮る趣味の画面の島クエスト）を言う。前は補足が「展望の塔でできます」のままで、
 * 塔に行っても「まだ、遠くに何も見えない」と出るだけだった（字だけの通しのプレイ 2026-12-21）
 */
export const LANDMARK_WAIT = "名所を建てています。建つと撮れます（進みはメニューの「名所写真家」の島クエストで見られます）";

/** 同じあいだの帯の1行（展望台へは行かせない。行っても「まだ、遠くに何も見えない」と出るだけ） */
export const LANDMARK_WAIT_BAND = "島に名所が建つのを待つ";

/**
 * 同じあいだの帯の1行。いま建てている名所の名前で言う（どれも建て始めていなければ `LANDMARK_WAIT_BAND`）。
 * @param name いちばん早く建つ名所の名前
 * @return 1行
 */
export const landmarkBand = (name: string | null): string => (name ? `${name}の完成を待つ` : LANDMARK_WAIT_BAND);

/**
 * **島の名所を撮る手順か**: 第5話〈名所写真家〉の `media1`・第5話で美食家を選んだ人の第6話の `media2`・第8話から先の
 * `play:photo`（VS-27）
 * @param st 帯の手順
 * @param done 終えた章
 * @return 撮る手順か
 */
export function shoots(st: StepNow, done: readonly string[]): boolean {
  return (st.step === "k77:media1" && st.chapter === "c5p") || (st.step === "k77:media2" && done.includes("c5g")) || st.step === "play:photo";
}

/**
 * **撮る手順が、島に名所が建つのを待っているか**（VS-14）。帯の手順が名所写真家で撮る手順（`shoots`）で、口の
 * 名所写真家の欄が「島に名所が建っていない」（`ready` が偽）と言うとき
 * @param story 物語の欄
 * @param photo 口の名所写真家の欄
 * @return 待っているか
 */
export function landmarkWait(story: StoryNow | null | undefined, photo: PhotoNow | null | undefined): boolean {
  const st = story ? bandStep(story) : null;
  if (!story || !st || !photo || photo.ready) return false;
  return shoots(st, story.done);
}

/** 撮れる名所が0で、布をかぶった名所へ案内するときの帯の1行 */
export const veilText = (name: string): string => `${name}の布を外す`;

/** 案内の先: 布をかぶった名所（名所の予定地の id と立つ点）か、布を外した名所の物語の次の手順 */
export type VeilLead = { kind: "veil"; id: string; at: [number, number] } | { kind: "step"; st: StepNow };

/**
 * **撮る手順で、撮れる名所が0のときの案内**（V-F01-1・決定の記録 0092。オーナーの指摘 ⑫「何をすればよいか分からない」）。
 * 帯の手順が名所写真家で撮る手順（`shoots`）で、島に名所が
 * 建っているのに撮れる名所（口の `pool`。本人が布を外して物語を終えた名所）が0なら、展望台では撮れない（`no-landmark`）。
 * 展望台を指したままにせず、帯・印・「いまやること」は次の1つを指す（VU-43「次にやることはいつも1つ」）:
 * - 布を外して物語の途中の名所があれば、その物語の次の手順（物語の続きは帯から進める。`Isle4.tsx` の予定地を押したとき）
 * - なければ、布をかぶった名所のうち建つ順の頭の1つ（押すと「布を外す」が出る区画の、立つ点）
 * 名所が1つも建っていない島（VS-14。展望台で待つ）・撮れる名所がある・口が `pool` を返さない・撮る手順でないときは null。
 * @param story 物語の欄
 * @param photo 口の名所写真家の欄
 * @return 案内の先（無ければ null）
 */
export function veilLead(story: StoryNow | null | undefined, photo: PhotoNow | null | undefined): VeilLead | null {
  const st = story ? bandStep(story) : null;
  if (!story || !st || !photo?.ready || photo.pool !== 0) return null;
  if (!shoots(st, story.done)) return null;
  const veils = photo.veils ?? [];
  for (const v of veils) {
    const next = v.state === "story" ? story.open.find((x) => x.chapter === `landmark:${v.id}`) : undefined;
    if (next) return { kind: "step", st: next };
  }
  for (const v of veils) {
    const at = v.state === "veil" ? ISLAND4.plotSites.find((p) => p.id === v.id)?.stand : undefined;
    if (at) return { kind: "veil", id: v.id, at: [at[0], at[1]] };
  }
  return null;
}

/**
 * 案内の先の帯の1行（布の所は名所の名前で、物語の続きはその手順の一言）。
 * @param v 案内の先
 * @param name 名所の名前を引く口
 * @return 1行
 */
export function veilBand(v: VeilLead, name: (id: string) => string): string {
  return v.kind === "veil" ? veilText(name(v.id)) : (actOf(v.st) ?? "");
}

/**
 * 案内の先の行き先（布の所は立つ点、物語の続きはその手順の行き先）。
 * @param v 案内の先
 * @param here いまのようす
 * @param done 終えた章
 * @return 行き先（無ければ null）
 */
export function veilAim(v: VeilLead, here: Pick<Here, "district" | "points" | "need">, done: readonly string[] = []): Aim | null {
  return v.kind === "veil" ? { route: v.at, at: v.at } : aimOf(v.st, here, done);
}

/* ======================================================= 9. 2つ目の街へ旅に出る手順で、行ける街が1つのとき（レシピ屋へ） */

/**
 * 口の旅歩きの欄のうち、ここが読む所（`api4.ts` の `Travel4` の `cities` と `trips`。`open` は持っていて、旅歩きのレベルも届いて
 * いる街。`trips` は待っている荷物）
 */
export type TravelNow = { cities: readonly { id: string; open: boolean }[]; trips?: readonly { ready: boolean; endsAt: number }[] | null; slots?: number };

/**
 * **待っている旅の荷物のうち、いちばん早く届く時刻**（1つでも届いている・待っている荷物が無いなら null）。荷物の受け取りの手順で、
 * 残り時間を言うのに使う（VU-66）
 * @param travel 口の旅歩きの欄
 * @param now いま
 * @return 時刻
 */
export function tripBack(travel: TravelNow | null | undefined, now: number): number | null {
  const trips = travel?.trips ?? [];
  if (!trips.length || trips.some((t) => t.ready || t.endsAt <= now)) return null;
  return Math.min(...trips.map((t) => t.endsAt));
}

/** 行ける街が1つで、レシピ屋へ案内するときの帯の1行（乗り場の影絵を押したときの知らせ「レシピ屋で行き先を買うと行けます」と同じ言葉） */
export const TRIP_BAND = "レシピ屋で行き先を買う";

/** 案内の先: レシピ屋（行き先の棚から買う）か、買った行き先の物語の次の手順 */
export type TripLead = { kind: "shop" } | { kind: "step"; st: StepNow };

/**
 * **2つ目の街へ旅に出る手順で、行ける街が1つのときの案内**（V-C02-2・決定の記録 0092・物語の仕様 表4-4 の注「スコピエを含む
 * ほかの行き先はレシピ屋で買う」）。帯の手順が第5話の `k77:trip2city` で、乗り場で選べる街（口の `open`）が1つ以下なら、乗り場では
 * 2つ目の街へ出せない（ほかの街は影絵で、選んであるのは行ったことのあるティラナ）。乗り場を指したままにせず、帯・印・「いまやること」・
 * 物語の求める施設（`Isle4.tsx` の `askedId`）は次の1つを指す（VU-43「次にやることはいつも1つ」。撮れる名所が0のときの `veilLead` と同じ形）:
 * - レシピ屋で買って、物語の途中の行き先があれば、その物語の次の手順（乗り場のタカシおじさんと話す・思い出を見る…。表4-4）
 * - なければ、レシピ屋（行き先の棚から買う）
 * 選べる街が2つ以上・口が旅の欄を返さない・ほかの手順のときは null（乗り場のまま）。
 * 長い回（2026-12-16・版 609dd33c）は、乗り場でティラナへ出して1つの旅枠をふさぎ、施設のボタンが乗り場だけに絞られていて
 * レシピ屋にも入れず、第5話のこの手順で止まった
 * @param story 物語の欄
 * @param travel 口の旅歩きの欄
 * @return 案内の先（無ければ null）
 */
export function tripLead(story: StoryNow | null | undefined, travel: TravelNow | null | undefined): TripLead | null {
  const st = story ? bandStep(story) : null;
  if (!story || st?.step !== "k77:trip2city" || !travel) return null;
  if (travel.cities.filter((c) => c.open).length >= 2) return null;
  const next = story.open.find((x) => x.chapter.startsWith("trip:"));
  return next ? { kind: "step", st: next } : { kind: "shop" };
}

/**
 * 案内の先の帯の1行（レシピ屋は `TRIP_BAND`、物語の続きはその手順の一言）。
 * @param v 案内の先
 * @return 1行
 */
export function tripBand(v: TripLead): string {
  return v.kind === "shop" ? TRIP_BAND : (actOf(v.st) ?? TRIP_BAND);
}

/**
 * 案内の先の行き先（レシピ屋はその場所、物語の続きはその手順の行き先）。
 * @param v 案内の先
 * @param here いまのようす
 * @param done 終えた章
 * @return 行き先（無ければ null）
 */
export function tripAim(v: TripLead, here: Pick<Here, "district" | "points" | "need">, done: readonly string[] = []): Aim | null {
  if (v.kind === "step") return aimOf(v.st, here, done);
  const p = placeOf("recipe");
  return p ? { route: "recipe", at: p.at } : null;
}

/**
 * **レシピ屋の板の最初の選び（行き先）。** レシピ屋へ案内しているとき（`tripLead` がレシピ屋）だけ、行き先の棚のうちコインで買える
 * 最初の街を選んだ形で開く（画面の下の1つのボタンが「買う」。第4話の `recipeStart` と同じ形）。買えるものが無ければ最初の街
 * @param story 物語の欄
 * @param travel 口の旅歩きの欄
 * @param shelf 並んでいる行き先（並びのまま）
 * @param coins 持っているコイン
 * @return 選ぶ街の id（選ばないなら null）
 */
export function tripStart(
  story: StoryNow | null | undefined,
  travel: TravelNow | null | undefined,
  shelf: readonly { id: string; price: number }[],
  coins: number,
): string | null {
  if (tripLead(story, travel)?.kind !== "shop") return null;
  return (shelf.find((r) => r.price <= coins) ?? shelf[0])?.id ?? null;
}

/* ======================================================= 10. なでる手順で、迎えた子がまだ家に来ていないとき（その子の物語へ） */

/** 口のペットの欄のうち、ここが読む所（`fields4.ts` の `PetHouse4View` の `pets`。連れて帰った子だけが入る） */
export type PetNow = { pets: readonly unknown[] };

/**
 * **なでる手順で、迎えた子がまだ家にいないときの案内**（V-C09-1・物語の仕様 VS-19 表4-0）。迎えるとその子の物語が始まり、終えると連れて
 * 帰る。それまでペットの家に「うちの子」は無く、なでるボタンも出ない。第7話の帯が「迎えた子をなでる／ペットの家でできます」の
 * ままで、ペットの家に入っても何もできなかった（字だけのプレイ 2026-12-22。記録 #408）。帯・印・「いまやること」は、その子の
 * 物語の次の手順を指す（VU-43「次にやることはいつも1つ」。`veilLead`・`tripLead` と同じ形）。
 * 家に1匹でもいる（前から遊んでいる人）・口がペットの欄を返さない・ほかの手順のときは null
 * @param story 物語の欄
 * @param pet 口のペットの欄
 * @return 迎えた子の物語の次の手順（無ければ null）
 */
export function petLead(story: StoryNow | null | undefined, pet: PetNow | null | undefined): StepNow | null {
  const st = story ? bandStep(story) : null;
  if (!story || st?.step !== "k77:petCare" || !pet || pet.pets.length) return null;
  return story.open.find((x) => x.chapter.startsWith("pet:")) ?? null;
}

/**
 * 帯の手順の代わりに物語の続きの手順（布を外した名所・買った行き先・迎えた子の物語）を指すあいだの、物語の欄。決めるボタンを
 * 借りる判断もその手順を帯の手順として見る（追う物語を選んでいても、物が無くて先にすることを指していても、続きの手順が先）
 * @param story 物語の欄
 * @param next 続きの手順（無ければ null）
 * @return 物語の欄
 */
export function ledStory<S extends StoryNow>(story: S | null, next: StepNow | null | undefined): S | null {
  return story && next ? { ...story, lack: { st: next, why: "" } } : story;
}

/* ======================================================= 11. 物が無くて、帯の手順ができないとき（VU-67） */

/** コンロに載っている1品のうち、できあがりの時刻を見積もるのに読む所（`useStoves4.ts` の `CookPlay4`） */
export type PotNow = { durMs: number; clock: number; next: unknown; failed?: boolean; done: boolean };
/** コンロの並び */
export type PotRow = readonly { play?: PotNow | null }[] | null | undefined;

/**
 * **火にかけた料理が、できあがる時刻**（コンロ1台に1つ）。できている品は `seen`、合図がまだ残っている品は null（島にいるあいだ、
 * 鍋は合図の手前で待っていて、できあがらない。K-80）、こげた品は `seen`（片づけに行ける）
 * @param row 口のコンロの並び
 * @param seen その並びを受け取った時刻（口の `clock` は、そのときの調理の時計）
 * @return 時刻
 */
export function potsAt(row: PotRow, seen: number): (number | null)[] {
  return (row ?? []).flatMap((r) => (r.play ? [r.play.done || r.play.failed ? seen : r.play.next ? null : seen + Math.max(0, r.play.durMs - r.play.clock)] : []));
}

/**
 * できあがった料理（こげていないもの）が、受け取られずにコンロに載っているか。片づけるだけの鍋は「受け取る」と言わない
 * @param row 口のコンロの並び
 * @param seen その並びを受け取った時刻
 * @param now いま
 * @return 載っているか
 */
export function dishReady(row: PotRow, seen: number, now: number): boolean {
  return dishesUp((row ?? []).filter((r) => !r.play?.failed), seen, now) > 0;
}

/**
 * できあがって、まだ受け取っていない料理の数（島の知らせと、台所の前の決めるボタンが読む）
 * @param row 口のコンロの並び
 * @param seen その並びを受け取った時刻
 * @param now いま
 * @return 数
 */
export function dishesUp(row: PotRow, seen: number, now: number): number {
  return potsAt(row, seen).filter((t) => t !== null && t <= now).length;
}

/** 口の欄のうち、ここが読む所（`api4.ts` の `View4`。読み込みの順でどれが無くてもよい） */
export type LackView = Omit<SellIn4, "cook"> & {
  /** 台所の欄（売れる料理と、火にかけた料理のでき上がり） */
  cook?: NonNullable<SellIn4["cook"]> & { row?: PotRow };
  coins?: number;
  bag?: { items: readonly { tab: string; n: number }[] } | null;
  hobbies?: readonly { id: string; open: boolean }[] | null;
  /** 編集所の欄（持っている素材と、編集中の枠・できた分） */
  edit?: { media: readonly { n: number }[]; busy?: readonly { endsAt: number }[]; done?: { n: number } } | null;
  shelf?: { cook: readonly { price: number }[]; travel: readonly { price: number }[] } | null;
  travel?: TravelNow | null;
  pet?: { price: number | null } | null;
  stamina?: { v: number } | null;
  /** 1回に使うスタミナ（店で食べる・名所を撮る） */
  gourmet?: { cost?: number; play?: unknown } | null;
  photo?: { cost?: number; play?: unknown } | null;
};

/** 棚のいちばん安い値（空なら 0。売り切れは帯の手順のまま） */
const cheap = (rows: readonly { price: number }[] | null | undefined) => (rows?.length ? Math.min(...rows.map((r) => r.price)) : 0);

/**
 * 帯の手順に要る物が手もとに無いなら、先にすること1つ（あれば null）。何が無いか（`why`）を添える
 * @param st 手順
 * @param v 口の欄
 * @param now いま（荷物の届く時刻・料理のできる時刻と比べる）
 * @param seen 口の欄を受け取った時刻
 * @param done 終えた章（第6話の「もう1つの趣味」がどちらかを決める）
 * @return 先にする手順と、足りないもの
 */
function lackOf(st: StepNow, v: LackView, now: number, seen: number, done: readonly string[]): { step: string; chapter?: string; why: string } | null {
  /** コインが足りなければ、売店で売る（「買う」と書かない。売店の「買う」の札と取り違える） */
  const coin = (price: number | null | undefined, what: string) => {
    const n = (price ?? 0) - (v.coins ?? Infinity);
    return n > 0 ? { step: "k77:lack:sell", why: `${what}まで、あと${n}コイン` } : null;
  };
  /** 素材が無ければ、店で食べる（必ず動画の素材が1つ手に入る）。美食家が開いていない人は名所を撮る */
  const media = (what: string) => {
    if (!v.edit || v.edit.media.some((x) => x.n > 0)) return null;
    const dine = !!v.hobbies?.find((h) => h.id === "gourmet")?.open;
    return { ...(dine ? { step: "k77:lack:dine" } : { step: "k77:media1", chapter: "c5p" }), why: `${what}素材が、手もとにありません` };
  };
  /** 食べる・撮る分のスタミナが足りなければ、先に休む */
  const tired = (which: "gourmet" | "photo") => {
    const n = v.stamina && !v[which]?.play ? (v[which]?.cost ?? 0) - v.stamina.v : 0;
    return n > 0 ? { step: "k77:lack:rest", why: `スタミナがあと${n}で、${which === "gourmet" ? "食べられます" : "撮れます"}` } : null;
  };
  /** 旅の枠がふさがっていれば: 届いた荷物を受け取るか、届くまで島で拾う（乗り場へ行っても「出発」が無い） */
  const away = () => {
    const trips = v.travel?.trips ?? [];
    if (!v.travel?.slots || trips.length < v.travel.slots) return null;
    const left = waitLeft(tripBack(v.travel, now), now);
    return left ? { step: "k77:lack:wait", why: `荷物が届くまで、${left}` } : { step: "k77:lack:trip", why: "" };
  };
  switch (st.step) {
    case "k77:lack:dine":
      return tired("gourmet");
    case "k77:media1":
      return tired(st.chapter === "c5p" ? "photo" : "gourmet");
    case "k77:media2":
      return done.includes("c5g") ? tired("photo") : done.includes("c5p") ? tired("gourmet") : null;
    case "play:photo":
      return tired("photo");
    case "k77:dispatch":
    case "k77:dispatch2":
      return away();
    case "k77:eat":
      return v.bag && !v.bag.items.some((x) => x.tab === "dish" && x.n > 0) ? { step: "k77:cook", why: "食べる料理が、手もとにありません" } : null;
    case "k77:enqueue":
      return media("編集所に入れる");
    case "k77:sellMedia":
      return media("売る");
    case "k77:cook":
    case "k77:cook2":
    case "k77:n:cook:40": {
      /* 火にかけて島に戻った: できあがるまで台所を指さず、島で拾うを指す（拾ったものは次の料理になる）。料理の回数の手順は、
         空いたコンロがあれば次の1品を作りに行ける */
      const row = v.cook?.row ?? [];
      /* できた料理が待っている: 「料理を作る」と言わず、受け取りを言う（知らせを見逃した人が、もう1品作るのだと読んだ） */
      if (dishReady(row, seen, now)) return { step: "k77:lack:dish", why: "" };
      const pots = potsAt(row, seen);
      if (!pots.length || pots.some((t) => t === null || t <= now)) return null;
      if (st.step !== "k77:cook" && row.some((r) => !r.play)) return null;
      const left = waitLeft(Math.min(...(pots as number[])), now);
      return left ? { step: "k77:lack:wait", why: `料理ができるまで、${left}` } : null;
    }
    case "k77:receiveTrip": {
      /* 荷物がまだ届かない: 乗り場へ行かせて待たせず、島で拾うを指す（拾ったものは、次の「売店で売る」と料理に使う） */
      const left = waitLeft(tripBack(v.travel, now), now);
      return left ? { step: "k77:lack:wait", why: `荷物が届くまで、${left}` } : null;
    }
    case "k77:receiveEdit": {
      /* 編集がまだできない: 編集所の前で待たせない（旅の荷物と同じ） */
      const ends = v.edit?.done?.n ? [] : (v.edit?.busy ?? []).map((x) => x.endsAt);
      const left = ends.length ? waitLeft(Math.min(...ends), now) : null;
      return left ? { step: "k77:lack:wait", why: `編集ができるまで、${left}` } : null;
    }
    case "k77:sellShop":
    case "k77:lack:sell":
      return v.cook && v.shop && !sellRows4(v).length ? { step: "k77:lack:pick", why: "売れるものが、手もとにありません" } : null;
    case "k77:buyRecipe":
      return coin(cheap(v.shelf?.cook), "レシピ");
    case "k77:trip2city":
      return v.travel && v.travel.cities.filter((c) => c.open).length < 2 ? coin(cheap(v.shelf?.travel), "次の行き先") : away();
    case "k77:adoptPet":
      return coin(v.pet?.price, "ペット");
    default:
      return null;
  }
}

/**
 * **物が無くてできない帯の手順を、先にすることに替える**（VU-67）。料理を売り切った人の「自分の分も食べて」、素材を売った人の
 * 「編集所に素材を入れる」、コインの無い人の「レシピを1つ買う」は、指す場所へ行っても何もできず、次に何をするかも出なかった
 * （記録 #409）。帯・印・決めるボタン・「いまやること」・売店の最初の札が同じ1つを指すよう、島の画面が物語の欄に1回だけ足す
 * @param story 物語の欄（追う物語を当てたあと。`follow.ts` の `withFollow`）
 * @param v 口の欄
 * @param now いま（荷物の届く時刻・料理のできる時刻と比べる）
 * @param seen 口の欄を受け取った時刻
 * @return 物語の欄（替えるものが無ければそのまま）
 */
export function withLack<S extends StoryNow>(story: S | null | undefined, v: LackView | null | undefined, now: number = Date.now(), seen: number = now): S | null {
  if (!story || !v) return story ?? null;
  const st0 = bandStep(story);
  if (!st0) return story;
  let st = st0;
  let why = "";
  /* 先にすることにも物が要ることがある（コインが無い → 売る → 売れるものが無い → 拾う） */
  for (let i = 0; i < 3; i++) {
    const next = lackOf(st, v, now, seen, story.done);
    if (!next) break;
    why ||= next.why;
    st = { chapter: next.chapter ?? st0.chapter, step: next.step, until: null };
  }
  return st === st0 ? story : { ...story, lack: { st, why } };
}
