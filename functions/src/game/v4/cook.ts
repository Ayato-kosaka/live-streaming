/**
 * 島のくらし Ver.4 の**クッキング**（`docs/island-game-v4.md` 11章 V-C03-1〜V-C03-13・
 * 16章のクッキングの行・18章 V-E01-3〜V-E01-6。段5。#1766）。
 *
 * ## レシピ（V-C03-7。中身の表）
 *
 * - レシピは、配信で実際に作った料理だけ。**いまの料理の表（`rules.gen.ts` の `GAME_RECIPES`）を
 *   そのまま読む**（料理の id は いまの slug。毎週料理が足されても、ここを直さずに並ぶ）
 * - どの都市の素材も、少なくとも1皿が使う（BAL-09）。旅歩きの中身（`content4.ts`）の `DISH_SWAPS4` で、
 *   いまの料理の材料をその都市の素材に替え（例: ビリヤニのミルク → ブルガリアのヨーグルト）、いまの表に
 *   使う皿が無い都市には `NEW_DISHES4` の1皿（配信で作った料理。段は表に書いた値）を表の後ろに足す
 * - 難しさの段（1〜6。K-27 の合図の数と K-33 の値段の段）は、いまのレシピ屋に並ぶクッキングのレベル
 *   （`recipeLevel`。いまの G-113 の形）をそのまま使い、K-33 の段の数で頭を打つ
 * - 材料は食材だけ（V-C03-1「食材をコンロに入れ」）。いまの表の「添える料理」（アヒージョのパン）は読まない
 * - 最初のレシピ（V-B04-3）は、いまの表で `starter` の1品（ほったらかしパン。小麦だけ）。K-66 の
 *   `recipe` は試算の仮の id（`R01`）で、実装はこの1品として読む
 * - レシピ屋に並ぶ幅は、クッキングの習熟度で決まる（段 ≦ レベル。いまの G-113 の形）。値段は K-33
 *
 * ## 調理の1回（V-C03-1〜V-C03-6・V-C03-8・V-C03-11・V-X08）
 *
 * 判定の式は試作（`site/components/game/v4/cook.ts`）の純粋な関数を写したもの: 合図の並び
 * （`planSignals`）・判定の幅（`windows`）・判定（`judgeDt`）・出来と星（`cookOutcome`）。
 * **判定はサーバーが行う**（V-X08-1）: 合図の並び・判定の幅・習熟度は始めたときにサーバーが決めて
 * 1回（`play.cook.plan`）に持ち、画面は「その合図を押した、遊んでいる時間の時刻」だけを送る。
 * サーバーが差から「ちょうど・間に合った・逃した」を付け、星を決める。画面の言う判定や星は読まない。
 *
 * 1回の呼び出しは `始める（材料を使う）→ 合図を出した → 押した（判定）→ … → 終える` で、
 * 合図を出した時刻をサーバーの時計で控え（`play.ts` の `markShown`）、締め切り（出した時刻 +
 * 押すまでの長さ + 間に合った幅 + 通信の幅）を過ぎたら、次の取引の頭で「逃した」にする（VM-10）。
 *
 * ## 料理の値打ち（V-C03-13・V-E01-5・V-B07-3）
 *
 * 売値は数値の試算（`tools/game/v4sim/sim.mjs` の `dishValue`）と同じ式: K-56 × 材料の買い取り値
 * （K-57: 基本の食材 `basic`・地域の素材 `regional`）× 星の倍率（K-54）。基本の食材は基本採集で出る
 * 食材（`gather.ts` の `GATHER_FOODS`）で、それ以外（鶏肉・ミルクとチーズ・お米と、都市でしか出ない素材）は
 * 地域の素材として読む。
 * 食べた戻りは段3の `eatGain`（K-14）に材料の数を渡す。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。K に無い試作の
 * 値（合図が見えてから押すまでの長さなど）は `COOK_PROTO` の1か所に置く（PR の依頼事項）。
 */

import {GAME_RECIPES, recipeLevel} from "../rules.gen";
import {addItem4} from "./bag";
import {food4, level4} from "./catalog";
import {DISH_SWAPS4, NEW_DISHES4, PET_FOOD4} from "./content4";
import {rng} from "./daily";
import {GATHER_FOODS} from "./gather";
import {K} from "./k.gen";
import {type World4} from "./level";
import {starCap, starMult} from "./quality";
import {type Life4, type Play4} from "./shape";

/* ======================================================= 試作の値 */

/**
 * **K に無い、試作の値**（`site/components/game/v4/k.ts` の `COOK_K.leadMs` と、`cook.ts` の
 * `planSignals` の頭と終わりの空き）と、通信の幅。数値の仕様に足すかは PR の依頼事項。
 * - `leadMs`: 合図が見えてから、押す時刻まで（試作の既定 1200）
 * - `headMs`・`tailMs`: 1回の頭と終わりの、合図を置かない空き（試作 2500・2000。頭には `leadMs`、
 *   終わりには Lv1 の「間に合った」の幅を足す）
 * - `netMs`: 出した合図の締め切りに足す、通信の幅（押してから届くまで。判定には使わない）
 */
export const COOK_PROTO = {
  leadMs: 1200, headMs: 2500, tailMs: 2000, netMs: 5000,
} as const;

/* ======================================================= レシピ */

/** Ver.4 のレシピ1つ */
export type Recipe4 = {
  /** 料理（いまの slug） */
  id: string;
  /** 難しさの段（1〜K-33 の段の数） */
  tier: number;
  /** 食材 → 個数（1皿ぶん） */
  uses: Readonly<Record<string, number>>;
  /** 最初のレシピ（はじめの配りもの。V-B04-3） */
  starter: boolean;
  /**
   * ペットのご飯にできるか（V-C08-7。`content4.ts` の `PET_FOOD4`。印の無い料理は
   * できない。段9）
   */
  pet: boolean;
};

/** 段の数（K-33 の値段の段。K-27 の合図の数の段と同じ長さ） */
const TIERS = K["K-33"].byTier.length;

/**
 * いまの料理の表から、食材だけを Ver.4 の食材 id で読む。
 * @param {object} uses いまの材料
 * @return {Record<string, number>} 食材 → 個数
 */
function foodsOf(uses: Readonly<Record<string, number | undefined>>):
  Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(uses)) {
    const f = food4(id);
    if (f && typeof n === "number" && n > 0) out[f] = (out[f] ?? 0) + n;
  }
  return out;
}

/**
 * 料理の材料を、その都市の素材に替える（`DISH_SWAPS4`。`instead` の数が足りなければ、その分は足すだけ）。
 * @param {string} id 料理
 * @param {Record<string, number>} uses 材料（書き換える）
 * @return {Record<string, number>} 材料
 */
function swapCityFoods(id: string, uses: Record<string, number>):
  Record<string, number> {
  for (const w of DISH_SWAPS4) {
    if (w.dish !== id) continue;
    if (w.instead) {
      const left = (uses[w.instead] ?? 0) - w.n;
      if (left > 0) uses[w.instead] = left;
      else delete uses[w.instead];
    }
    uses[w.food] = (uses[w.food] ?? 0) + w.n;
  }
  return uses;
}

/**
 * **Ver.4 のレシピの表**（いまの料理の表の並びのまま、材料を都市の素材に替えたもの。後ろに足す料理）
 */
export const RECIPES4: readonly Recipe4[] = GAME_RECIPES.map((r) => ({
  id: r.slug,
  tier: Math.min(TIERS, Math.max(1, recipeLevel(r.slug))),
  uses: swapCityFoods(r.slug, foodsOf(r.uses)),
  starter: !!r.starter,
  pet: PET_FOOD4[r.slug]?.ok === true,
})).concat(NEW_DISHES4.map((d) => ({
  id: d.id,
  tier: Math.min(TIERS, Math.max(1, d.tier)),
  uses: {...d.uses},
  starter: false,
  pet: PET_FOOD4[d.id]?.ok === true,
})));

const BY_ID = new Map(RECIPES4.map((r) => [r.id, r]));

/**
 * レシピを引く。
 * @param {string} id 料理
 * @return {Recipe4 | null} レシピ
 */
export function recipe4(id: string): Recipe4 | null {
  return BY_ID.get(id) ?? null;
}

/**
 * 最初のレシピ（はじめの配りもの。K-66・V-B04-3）。
 * @return {Recipe4 | null} レシピ
 */
export function starterRecipe(): Recipe4 | null {
  return RECIPES4.find((r) => r.starter) ?? null;
}

/**
 * 1皿の材料の数（食べた戻り K-14 の「材料の数」）。
 * @param {Recipe4} r レシピ
 * @return {number} 数
 */
export function ingredientCount(r: Recipe4): number {
  return Object.values(r.uses).reduce((a, n) => a + n, 0);
}

/* ======================================================= 食材の分け方 */

const PICK = new Set(GATHER_FOODS.pick.map((f) => f.food));
const SHAKE = new Set(GATHER_FOODS.shake.map((f) => f.food));

/**
 * 食材の分け方（K-57 の買い取り値の列）: 基本採集で出る食材は `basic`、それ以外は `regional`。
 * @param {string} food 食材
 * @return {"basic" | "regional"} 分け方
 */
export function foodClass(food: string): "basic" | "regional" {
  return PICK.has(food) || SHAKE.has(food) ? "basic" : "regional";
}

/** 数値の試算のレシピの形（`content.mjs` の `RECIPES` と同じ欄） */
export type RecipeShape = {pick: number; shake: number; reg: number};

/**
 * 試算のレシピの形に読む（拾う食材・揺する掘る食材・地域の素材の数）。
 * @param {Recipe4} r レシピ
 * @return {RecipeShape} 形
 */
export function shapeOf(r: Recipe4): RecipeShape {
  const out = {pick: 0, shake: 0, reg: 0};
  for (const [f, n] of Object.entries(r.uses)) {
    if (PICK.has(f)) out.pick += n;
    else if (SHAKE.has(f)) out.shake += n;
    else out.reg += n;
  }
  return out;
}

/* ======================================================= 値打ち */

/**
 * 食材1つの売店の買い取り値（K-57）。
 * @param {string} food 食材
 * @return {number} コイン
 */
export function foodValue(food: string): number {
  return K["K-57"].buyback[foodClass(food)];
}

/**
 * 星1 の料理の値打ちの元（試算の `dishBase` と同じ: K-56 × 材料の買い取り値の合計）。
 * @param {Recipe4} r レシピ
 * @return {number} 値打ち（丸める前）
 */
export function dishBase(r: Recipe4): number {
  const sh = shapeOf(r);
  const bb = K["K-57"].buyback;
  return K["K-56"].factor *
    (bb.basic * (sh.pick + sh.shake) + bb.regional * sh.reg);
}

/**
 * 料理1皿の売店の買い取り値（試算の `dishValue` と同じ: 値打ちの元 × K-54 を丸める）。
 * @param {Recipe4} r レシピ
 * @param {number} star 星
 * @return {number} コイン
 */
export function dishValue(r: Recipe4, star: number): number {
  return Math.round(dishBase(r) * starMult(star));
}

/* ======================================================= 調理の1回 */

/** 合図の判定 */
export type Grade = "perfect" | "ok" | "miss";
const GRADES: readonly Grade[] = ["perfect", "ok", "miss"];

/** 判定の幅（± ms） */
export type Win = {perfect: number; ok: number};

/** 始めたときに決めた中身（`play.cook.plan`。表1-7） */
export type CookPlan = {
  recipe: string;
  /** 皿数（V-C03-8） */
  plates: number;
  tier: number;
  /** 合図の数（K-27） */
  n: number;
  /** 1回の長さ（遊んでいる時間の ms。K-27） */
  durMs: number;
  /** 合図ごとの、押す時刻（遊んでいる時間の ms）。**出す段になるまで画面に返さない** */
  at: number[];
  /** 始めたときのクッキングの習熟度（判定の幅と星の上限を決める） */
  lv: number;
  /** 判定の幅（K-28。始めたときの習熟度で広げた値） */
  win: Win;
  /** 合図が見えてから押す時刻まで（`COOK_PROTO.leadMs`） */
  lead: number;
};

/**
 * レシピの難しさの合図の数（K-27 `signalsByTier`）。
 * @param {number} tier 段
 * @return {number} 合図の数
 */
export function signalsOf(tier: number): number {
  const by = K["K-27"].signalsByTier;
  const i = Math.min(by.length - 1, Math.max(0, Math.round(tier) - 1));
  return Math.max(1, Math.round(by[i]));
}

/**
 * 1回の長さ（K-27: 土台 + 合図1つあたり × 合図の数。遊んでいる時間の ms）。
 * @param {number} n 合図の数
 * @return {number} ms
 */
export function cookDurMs(n: number): number {
  const k = K["K-27"];
  return Math.round((k.baseSec + k.secPerSignal * n) * 1000);
}

/**
 * 判定の幅（K-28: Lv1 の幅を、習熟度が1つ上がるごとに `widenPerLevel` ずつ広げる。V-C03-3）。
 * @param {number} lv クッキングの習熟度
 * @return {Win} 幅
 */
export function windows(lv: number): Win {
  const k = K["K-28"];
  const f = 1 + k.widenPerLevel * (Math.max(1, lv) - 1);
  return {perfect: k.windowMs.perfect * f, ok: k.windowMs.ok * f};
}

/**
 * 差 dt（押した時刻 − 合図の時刻。ms）の判定。
 * @param {number} dt 差
 * @param {Win} w 幅
 * @return {Grade} 判定
 */
export function judgeDt(dt: number, w: Win): Grade {
  const a = Math.abs(dt);
  if (a <= w.perfect) return "perfect";
  if (a <= w.ok) return "ok";
  return "miss";
}

/**
 * 合図の並び（試作の `planSignals` と同じ式）。はじめと終わりを空け、残りを合図の数で等しく割って、
 * 区画の真ん中から少しずらす。種が同じなら同じ並び（V-C03-11: 引き直さない）。
 * @param {number} seed 種
 * @param {number} n 合図の数
 * @param {number} durMs 1回の長さ
 * @return {number[]} 押す時刻
 */
export function planSignals(seed: number, n: number, durMs: number): number[] {
  const r = rng(seed);
  const head = COOK_PROTO.headMs + COOK_PROTO.leadMs;
  const tail = COOK_PROTO.tailMs + K["K-28"].windowMs.ok;
  const slot = Math.max(1, durMs - head - tail) / n;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(Math.round(head + slot * (i + 0.5) + (r() - 0.5) * slot * 0.5));
  }
  return out;
}

/**
 * 1回の中身を作る（材料は呼ぶ側が使う）。
 * @param {Recipe4} r レシピ
 * @param {number} plates 皿数
 * @param {number} lv クッキングの習熟度
 * @param {number} seed 種
 * @return {CookPlan} 中身
 */
export function makePlan(
  r: Recipe4,
  plates: number,
  lv: number,
  seed: number,
): CookPlan {
  const n = signalsOf(r.tier);
  const durMs = cookDurMs(n);
  return {recipe: r.id, plates, tier: r.tier, n, durMs,
    at: planSignals(seed, n, durMs), lv, win: windows(lv),
    lead: COOK_PROTO.leadMs};
}

/**
 * 書類の1回の中身を読む（形が違えば null）。
 * @param {Play4} p 1回
 * @return {CookPlan | null} 中身
 */
export function planOf(p: Play4): CookPlan | null {
  const x = p.plan as Partial<CookPlan>;
  if (typeof x.recipe !== "string" || !Array.isArray(x.at) ||
    typeof x.n !== "number" || x.at.length !== x.n || !x.win ||
    typeof x.lead !== "number" || typeof x.lv !== "number") return null;
  return x as CookPlan;
}

/** 出来（K-30）と星 */
export type CookOutcome = {
  failed: boolean;
  perfect: number;
  ok: number;
  miss: number;
  /** (2×ちょうど + 間に合った) ÷ (2×合図の数) */
  score: number;
  /** 星（失敗なら null）。習熟度の上限（K-52）で頭打ち */
  star: number | null;
};

/**
 * **出来と星**（試算の `cookOutcome` の後半と同じ式）。逃した数が K-29 に**届いたら**失敗
 * （V-C03-4。K-29 の「失敗になる、逃した合図の数」）。成功なら、出来（K-30 `score`）が `starAt` の
 * 各段以上で星を上げ、習熟度の星の上限（K-52・V-E01-4）で頭打ちにする（V-C03-5）。
 * @param {string[]} judges 判定の済んだ合図
 * @param {number} n 合図の数
 * @param {number} lv 始めたときの習熟度
 * @return {CookOutcome} 出来
 */
export function cookOutcome(judges: readonly string[], n: number, lv: number):
  CookOutcome {
  let perfect = 0;
  let ok = 0;
  let miss = 0;
  for (const g of judges) {
    if (g === "perfect") perfect++;
    else if (g === "ok") ok++;
    else miss++;
  }
  const score = (2 * perfect + ok) / (2 * Math.max(1, n));
  const failed = miss >= K["K-29"];
  if (failed) return {failed, perfect, ok, miss, score, star: null};
  const at = K["K-30"].starAt;
  let star = 1;
  for (let i = 0; i < at.length; i++) if (score >= at[i]) star = i + 1;
  return {failed, perfect, ok, miss, score, star: Math.min(star, starCap(lv))};
}

/**
 * 1回が失敗に届いているか（逃した数が K-29 以上。そのあとの合図は出さない）。
 * @param {Play4} p 1回
 * @return {boolean} 届いているか
 */
export function failedOf(p: Play4): boolean {
  return p.steps.filter((x) => x.judge === "miss").length >= K["K-29"];
}

/**
 * 1回が終えられるか（失敗に届いたか、全部の合図の判定が済んだ）。
 * @param {Play4} p 1回
 * @param {CookPlan} plan 中身
 * @return {boolean} 終えられるか
 */
export function doneOf(p: Play4, plan: CookPlan): boolean {
  return failedOf(p) || p.steps.length >= plan.n;
}

/**
 * 押した入力の判定（形が違えば null）。`t` は押した、遊んでいる時間の時刻（ms）。`null` は押さずに
 * 過ぎた・出ているあいだに離れた（逃した）。
 * @param {CookPlan} plan 中身
 * @param {number} i 合図
 * @param {unknown} input 入力
 * @return {Grade | null} 判定
 */
export function judgeInput(
  plan: CookPlan,
  i: number,
  input: unknown,
): Grade | null {
  if (typeof input !== "object" || input === null) return null;
  const t = (input as {t?: unknown}).t;
  if (t === null) return "miss";
  if (typeof t !== "number" || !Number.isFinite(t)) return null;
  return judgeDt(t - plan.at[i], plan.win);
}

/**
 * 出した合図の締め切り（サーバーの時計。出した時刻 + 押すまで + 間に合った幅 + 通信の幅）。
 * 過ぎたら次の取引の頭で「逃した」にする（V-X08-4・VM-10）。
 * @param {object} plan 1回の中身
 * @param {number} _i 合図
 * @param {number} shownAt 出した時刻
 * @return {number | null} 締め切り
 */
export function cookDeadline(plan: Play4["plan"], _i: number, shownAt: number):
  number | null {
  const x = plan as Partial<CookPlan>;
  if (typeof x.lead !== "number" || !x.win || typeof x.win.ok !== "number") {
    return null;
  }
  return shownAt + x.lead + x.win.ok + COOK_PROTO.netMs;
}

/**
 * 続きから戻る、遊んでいる時間の時刻（最後に判定の済んだ合図の、押した時刻か、逃した合図の幅の終わり）。
 * まだ出ていない合図は、戻ってから出す（V-X08-4: 離れているあいだ、時間を進めない）。
 * @param {Play4} p 1回
 * @param {CookPlan} plan 中身
 * @return {number} 時刻
 */
export function resumeClock(p: Play4, plan: CookPlan): number {
  const last = p.steps[p.steps.length - 1];
  if (!last) return 0;
  const t = (last.input as {t?: unknown} | null)?.t;
  return typeof t === "number" ? t : plan.at[last.i] + plan.win.ok;
}

/**
 * 判定の字が知っているものか。
 * @param {string} g 字
 * @return {boolean} 知っているか
 */
export function isGrade(g: string): g is Grade {
  return (GRADES as readonly string[]).includes(g);
}

/* ======================================================= 経験値 */

/**
 * 成功した調理1回のクッキングの経験値（K-32。星が高いほど多い）と、初めて図鑑に載ったときの
 * 上乗せ（K-55）。V-C03-10。
 * @param {number} star 星
 * @param {boolean} first 初めて作った料理か
 * @return {number} 経験値
 */
export function cookXp(star: number, first: boolean): number {
  const k = K["K-32"];
  return k.base + k.perStar * (star - 1) + (first ? Number(K["K-55"]) : 0);
}

/**
 * クッキングの習熟度（K-51）。
 * @param {Life4} s 書類
 * @return {number} レベル
 */
export function cookLevel(s: Life4): number {
  return level4(Number(s.xp?.cook) || 0);
}

/* ======================================================= コンロとレシピ屋 */

/**
 * 開いたコンロの数（同時に作れる皿数の上限。K-31・V-C03-8）。島の様子に `stoves`（共同クエストで
 * 開いたコンロの数。共同クエストの段が足す）が無ければ、はじめのコンロの数（K-31 の最初の段）。
 * @param {World4} world 島の様子
 * @return {number} 数
 */
export function stovesOpen(world: World4): number {
  const tiers = K["K-31"].tiers;
  const max = Math.max(...tiers);
  const n = Number((world as World4 & {stoves?: unknown}).stoves);
  return Number.isInteger(n) && n >= 1 ? Math.min(max, n) : tiers[0];
}

/**
 * レシピの値段（K-33）。
 * @param {Recipe4} r レシピ
 * @return {number} コイン
 */
export function recipePrice4(r: Recipe4): number {
  return K["K-33"].byTier[r.tier - 1];
}

/**
 * レシピ屋にいま並ぶレシピ（持っていない・段がクッキングの習熟度以下。V-C03-7）。
 * @param {Life4} s 書類
 * @return {Recipe4[]} 並び（段の低い順、同じ段は表の順）
 */
export function shelf(s: Life4): Recipe4[] {
  const lv = cookLevel(s);
  const own = new Set(s.recipes ?? []);
  return RECIPES4.filter((r) => !own.has(r.id) && r.tier <= lv)
    .sort((a, b) => a.tier - b.tier);
}

/* ======================================================= はじめの配りもの */

/**
 * **はじめの配りもののうち、最初のレシピと材料**（V-B04-3・K-66）。コインは段2が渡す。
 * 材料は K-66 の `pick`・`shake` の数を、最初のレシピの拾う食材・揺する掘る食材に、1皿の割合で順に配る
 * （いまの最初のレシピは小麦だけなので、小麦が K-66 の `pick` 個）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島（持ち物の置き場。U-06）
 * @param {number} now いま
 */
export function giveStarter(s: Life4, island: string, now: number): void {
  const r = starterRecipe();
  if (!r) return;
  const own = s.recipes ?? [];
  if (!own.includes(r.id)) s.recipes = [...own, r.id];
  const g = K["K-66"];
  for (const [n, set] of [[g.pick, PICK], [g.shake, SHAKE]] as const) {
    const row: string[] = [];
    for (const [f, k] of Object.entries(r.uses)) {
      if (set.has(f)) for (let j = 0; j < k; j++) row.push(f);
    }
    if (!row.length) continue;
    const give: Record<string, number> = {};
    for (let j = 0; j < n; j++) {
      const f = row[j % row.length];
      give[f] = (give[f] ?? 0) + 1;
    }
    for (const [f, k] of Object.entries(give)) {
      addItem4(s, island, `m:${f}`, k, now);
    }
  }
}
