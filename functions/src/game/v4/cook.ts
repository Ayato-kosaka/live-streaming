/**
 * 島のくらし Ver.4 の**クッキング**（`docs/island-game-v4.md` 11章 V-C03-1〜V-C03-13・
 * 16章のクッキングの行・18章 V-E01-3〜V-E01-6。段5。#1766。島のコンロで作る形は
 * 決定の記録 0082・移行の文書 表8-1 の T-06）。
 *
 * ## レシピ（V-C03-7。中身の表）
 *
 * - レシピは、配信で実際に作った料理だけ。**いまの料理の表（`rules.gen.ts` の `GAME_RECIPES`）を
 *   そのまま読む**（料理の id は いまの slug。毎週料理が足されても、ここを直さずに並ぶ）
 * - どの都市の素材も、少なくとも1皿が使う（BAL-09）。旅歩きの中身（`content4.ts`）の `DISH_SWAPS4` で、
 *   いまの料理の材料をその都市の素材に替え（例: ビリヤニのミルク → ブルガリアのヨーグルト）、いまの表に
 *   使う皿が無い都市には `NEW_DISHES4` の1皿（配信で作った料理。段は表に書いた値）を表の後ろに足す
 * - **レシピが開く習熟度**（`tier`。1〜6。K-68 の合図の数と K-33 の値段の段）は、いまのレシピ屋に並ぶ
 *   クッキングのレベル（`recipeLevel`。いまの G-113 の形）をそのまま使い、K-33 の段の数で頭を打つ。
 *   レシピに「難しさ」の段は置かない（V-C03-6）
 * - 材料は食材だけ（V-C03-1「食材をコンロに入れ」）。いまの表の「添える料理」（アヒージョのパン）は読まない
 * - 最初のレシピ（V-B04-3）は、K-66 の `recipe` が名指す料理（いまはレーズンとくるみのパン。小麦2・はちみつ1。
 *   拾う食材だけ）。いまの版の表の `starter` の印（ほったらかしパン）は読まない（物語の仕様 VS-16。いまの版の
 *   表は切り替えまで触らない）
 * - **どのレシピにも物語がある**（V-C03-7・物語の仕様 VS-19。決定の記録 0092）: レシピ屋で買う（K-33）と、
 *   そのレシピの物語（`recipe:<料理>`。`items.ts`）が始まり、物語の最後の手順で `giveRecipe` が開く
 * - **章が渡すレシピ**（`content4.ts` の `CHAPTER_ITEMS4.recipe`。第3話の暗殺者のパスタ）は、章が物語を兼ね、
 *   レシピ屋に並べず、コインで買えない（VS-15）。ほったらかしパンは第3話のあと並ぶ（VS-20。`items.ts` の
 * `SHELF_AFTER4`）
 * - レシピ屋に並ぶ幅は、クッキングの習熟度で決まる（開く習熟度 ≦ レベル。いまの G-113 の形）。値段は K-33
 *
 * ## 島のコンロの1品（V-C03-1〜V-C03-6・V-C03-8・V-C03-11・V-X08）
 *
 * コンロは島に並べて置き、1台に1品ずつ入れる（はじめ1台。K-70）。1品は時間をかけて進み（K-68）、
 * ときどき合図が出る。**合図が出ているうちに1回押せば成功、1つ逃すと失敗**（V-C03-3・V-C03-4）。
 * 押した時刻の精度は判定しない。**星は押す上手さでは決めず、習熟度で決まる確率（K-71）で、
 * 終える取引で決める**（V-C03-5）。式は数値の試算（`tools/game/v4sim/sim.mjs` の `signalsOf`・
 * `dishSec`・`signalTimes`・`signalWindow`・`stovesOf`・`cookStar`）と同じ
 * （自己テスト SIM-1）。
 *
 * **判定はサーバーが行う**（V-X08-1）: 合図の数と出る時刻・猶予・習熟度は始めたときにサーバーが決めて
 * 1品（`play.cook.<コンロの番号>.plan`）に持ち、画面は「合図が出た」と「押した、調理の時計の時刻」だけを
 * 送る。押した時刻が合図の出ているあいだなら「押せた」、過ぎていれば「逃した」。画面の言う判定や星は読まない。
 *
 * **調理の時計**（`cookClock`）は、始めた時刻・押した合図から、サーバーの時計で進める。合図はサーバーが
 * ひとりでには出さず、島にいる画面が `cook.show` で出す。島を離れているあいだ（ほかの画面・ログアウト）は
 * 合図が出ないので、時計は次の合図の手前（K-80 の `holdMs`）で止まって待ち、戻ってから合図が出る
 * （V-C03-11）。合図が残っていなければ1品の長さまで進んで、できあがる。出ていた合図は、離れたら・ほかの端末で
 * 開いたら・締め切り（出た時刻 + 猶予 + 通信の幅）まで画面が何も言ってこなければ引っ込め、手前から出し直す（VM-10）。
 *
 * ## 料理の値打ち（V-C03-13・V-E01-5・V-B07-3）
 *
 * 売値は数値の試算（`tools/game/v4sim/sim.mjs` の `dishValue`）と同じ式: K-56 × 材料の買い取り値
 * （K-57: 基本の食材 `basic`・地域の素材 `regional`）× 星の倍率（K-54）。基本の食材は基本採集で出る
 * 食材（`gather.ts` の `GATHER_FOODS`）で、それ以外（鶏肉・ミルクとチーズ・お米と、都市でしか出ない素材）は
 * 地域の素材として読む。
 * 食べた戻りは段3の `eatGain`（K-14）に材料の数を渡す。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。試作の台で確かめた
 * 止まる位置・出すのが早すぎるときの幅・通信の幅は K-80（2026-12-13 に、この本に置いていた値を、
 * 値を変えずに K に移した。画面の試作の `COOK_HOLD_MS` は K-80 の `holdMs` の写し）。
 */

import {GAME_RECIPES, recipeLevel} from "../rules.gen";
import {addItem4} from "./bag";
import {food4, level4} from "./catalog";
import {
  CHAPTER_ITEMS4,
  DISH_SWAPS4,
  NEW_DISHES4,
  PET_FOOD4,
} from "./content4";
import {GATHER_FOODS} from "./gather";
import {shelfReady4, storyId4} from "./items";
import {K} from "./k.gen";
import {type World4} from "./level";
import {hobbyLevel4} from "./mastery";
import {starCap, starMult} from "./quality";
import {rng} from "./seed";
import {type Life4, type Play4} from "./shape";
import {foodTravelLevel4} from "./travel";

/* ======================================================= レシピ */

/** Ver.4 のレシピ1つ */
export type Recipe4 = {
  /** 料理（いまの slug） */
  id: string;
  /** レシピが開く習熟度（1〜K-33 の段の数。K-68 の合図の数と K-33 の値段を決める） */
  tier: number;
  /** 食材 → 個数（1皿ぶん） */
  uses: Readonly<Record<string, number>>;
  /** 最初のレシピ（はじめの配りもの。K-66 の `recipe`。V-B04-3） */
  starter: boolean;
  /**
   * 章が渡すレシピか（V-C03-7。`content4.ts` の `CHAPTER_ITEMS4.recipe` の第3話の暗殺者のパスタと、
   * はじめの配りもののレシピ〈K-66〉。`items.ts` の `chapterGiven4`）。印のあるレシピは渡す章が物語を
   * 兼ね、レシピ屋に並ばず、コインで買えない。ほかのレシピは、買うと物語が始まる（`items.ts`）
   */
  story: boolean;
  /**
   * ペットのご飯にできるか（V-C08-7。`content4.ts` の `PET_FOOD4`。印の無い料理は
   * できない。段9）
   */
  pet: boolean;
};

/** 段の数（K-33 の値段の段。K-68 の合図の数の段と同じ長さ） */
const TIERS = K["K-33"].byTier.length;

/** 最初のレシピの料理（K-66 の `recipe`。V-B04-3） */
const STARTER: string = K["K-66"].recipe;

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
  starter: r.slug === STARTER,
  story: !!CHAPTER_ITEMS4.recipe[r.slug] || r.slug === STARTER,
  pet: PET_FOOD4[r.slug]?.ok === true,
})).concat(NEW_DISHES4.map((d) => ({
  id: d.id,
  tier: Math.min(TIERS, Math.max(1, d.tier)),
  uses: {...d.uses},
  starter: d.id === STARTER,
  story: !!CHAPTER_ITEMS4.recipe[d.id] || d.id === STARTER,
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
 * 最初のレシピ（はじめの配りもの。K-66 の `recipe` が名指す料理。V-B04-3）。
 * @return {Recipe4 | null} レシピ（表に無ければ null）
 */
export function starterRecipe(): Recipe4 | null {
  return recipe4(STARTER);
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

/* ======================================================= コンロの1品 */

/** 合図の判定（押せた・逃した。V-C03-3） */
export type Grade = "hit" | "miss";
const GRADES: readonly Grade[] = ["hit", "miss"];

/** 始めたときに決めた中身（`play.cook.<コンロの番号>.plan`。表1-7） */
export type CookPlan = {
  recipe: string;
  /** レシピが開く習熟度（K-68 の合図の数を決める） */
  tier: number;
  /** 合図の数（K-68） */
  n: number;
  /** 1品の長さ（調理の時計の ms。K-68） */
  durMs: number;
  /** 合図ごとの、出る時刻（調理の時計の ms）。**出す段になるまで画面に返さない** */
  at: number[];
  /** 始めたときのクッキングの習熟度（猶予と星を決める） */
  lv: number;
  /** 合図が出ているあいだ（押せる猶予の ms。K-69。始めたときの習熟度で広げた値） */
  grace: number;
  /** 覚えているあいだの1品か（K-84・V-C03-14）。猶予が長く、焦げたら材料を返す */
  learn?: true;
  /**
   * 前の決まりで火にかけた、覚えているあいだの1品（決定の記録 0123。0135 でやめた）。合図は押すまで消えず、離れても
   * 「逃した」にしない。**新しい1品には付けない**（付いている1品は、始めたときの決まりのまま終える）
   */
  calm?: true;
};

/**
 * そのレシピの合図の数（K-68 `signalsByLevel`。レシピが開く習熟度で増える。試算の `signalsOf`）。
 * @param {number} tier レシピが開く習熟度
 * @return {number} 合図の数
 */
export function signalsOf(tier: number): number {
  const by = K["K-68"].signalsByLevel;
  const i = Math.min(by.length - 1, Math.max(0, Math.round(tier) - 1));
  return Math.max(1, Math.round(by[i]));
}

/**
 * 1品の長さ（K-68。レシピが開く習熟度ごと。やさしい料理ほど早くできる。試算の `dishSec` を ms にしたもの）。
 * @param {number} tier レシピが開く習熟度
 * @return {number} ms
 */
export function dishMs(tier: number): number {
  const by = K["K-68"].secByLevel;
  const i = Math.min(by.length - 1, Math.max(0, Math.round(tier) - 1));
  return Math.round(by[i] * 1000);
}

/**
 * 合図が出ているあいだ（押せる猶予。K-69。試算の `signalWindow` を ms にして丸めたもの）。Lv1 で `baseSec`、
 * Lv2 で `widenLv2`、Lv10 で `widenLv10` だけ広がり、そのあいだは等しく伸びる（V-C03-3）。
 * @param {number} lv クッキングの習熟度
 * @return {number} ms
 */
export function graceMs(lv: number): number {
  const w = K["K-69"];
  const widen = lv <= 1 ? 0 :
    w.widenLv2 + (w.widenLv10 - w.widenLv2) * Math.min(1, (lv - 2) / 8);
  return Math.round(w.baseSec * (1 + widen) * 1000);
}

/**
 * 合図の出る時刻（試算の `signalTimes` を ms にしたもの: 1品の長さを合図の数 + 1 に等しく割った区切り）。
 * 種で動かさない（どの料理も同じ操作。V-C03-6）。
 * @param {number} n 合図の数
 * @param {number} durMs 1品の長さ
 * @return {number[]} 時刻
 */
export function signalTimes(n: number, durMs: number): number[] {
  return Array.from({length: n},
    (_, j) => Math.round((durMs * (j + 1)) / (n + 1)));
}

/**
 * **料理の星**（K-71。試算の `cookStar` と同じ式）。Lv1 の配分から、習熟度が1つ上がるごとに星4・星5 を
 * `highPerLevel` ずつ増やし、星1 をその2倍減らす。引いた数 `x`（0 以上 1 未満）で配分を上から読み、
 * 習熟度の星の上限（K-52・V-E01-4）で頭打ちにする（V-C03-5）。押す上手さは使わない。
 * @param {number} lv 始めたときの習熟度
 * @param {number} x 引いた数
 * @return {number} 星
 */
export function cookStar(lv: number, x: number): number {
  const c = K["K-71"];
  const d = c.starDist.slice();
  const up = c.highPerLevel * (lv - 1);
  d[3] += up;
  d[4] += up;
  d[0] -= 2 * up;
  let star = 1;
  for (let i = 0; i < 5; i++) {
    if (x < d[i]) {
      star = i + 1;
      break;
    }
    x -= d[i];
    star = i + 1;
  }
  return Math.min(star, starCap(lv));
}

/**
 * 1品の星を、始めたときの種で引く（種は画面に返さないので、始めたあとで引き直せない。V-X08-4）。
 * @param {number} lv 始めたときの習熟度
 * @param {number} seed 種
 * @return {number} 星
 */
export function starOfSeed(lv: number, seed: number): number {
  return cookStar(lv, rng(seed)());
}

/**
 * 1品の中身を作る（材料は呼ぶ側が使う）。
 * @param {Recipe4} r レシピ
 * @param {number} lv クッキングの習熟度
 * @param {number | null} made 覚えているあいだ（導入クエストの「料理を10回」を終えるまで）に、もう作った品の数。
 *   合図を1つだけ、すぐに出し、猶予を延ばす。2品目からは火の時間も短い（K-84・V-C03-14）。覚え終えていれば null
 * @return {CookPlan} 中身
 */
export function makePlan(
  r: Recipe4, lv: number, made: number | null = null,
): CookPlan {
  if (made !== null) {
    const k = K["K-84"];
    return {recipe: r.id, tier: r.tier, n: 1,
      durMs: made ? Math.round(k.againSec * 1000) : dishMs(r.tier), lv,
      grace: Math.round(graceMs(lv) * k.graceTimes),
      at: [Math.round(k.signalSec * 1000)], learn: true};
  }
  const n = signalsOf(r.tier);
  const durMs = dishMs(r.tier);
  return {recipe: r.id, tier: r.tier, n, durMs, at: signalTimes(n, durMs),
    lv, grace: graceMs(lv)};
}

/**
 * 書類の1品の中身を読む（形が違えば null。前の形の中身も null）。
 * @param {Play4} p 1品
 * @return {CookPlan | null} 中身
 */
export function planOf(p: Play4): CookPlan | null {
  const x = p.plan as Partial<CookPlan>;
  if (typeof x.recipe !== "string" || !Array.isArray(x.at) ||
    typeof x.n !== "number" || x.at.length !== x.n ||
    typeof x.durMs !== "number" || typeof x.grace !== "number" ||
    typeof x.lv !== "number") return null;
  return x as CookPlan;
}

/**
 * 合図を1つでも逃したか（逃したら失敗。そのあとの合図は出さない。V-C03-4）。
 * @param {Play4} p 1品
 * @return {boolean} 逃したか
 */
export function failedOf(p: Play4): boolean {
  return p.steps.some((x) => x.judge === "miss");
}

/**
 * 最後に判定の済んだ合図（無ければ始めたとき）の、調理の時計の時刻とサーバーの時刻。押せた合図は
 * 押した時刻（合図の出ているあいだに限る）、逃した合図は出ていたあいだの終わり。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @return {{clock: number, at: number}} 時刻
 */
function anchorOf(p: Play4, plan: CookPlan): {clock: number; at: number} {
  const last = p.steps[p.steps.length - 1];
  if (!last) return {clock: 0, at: p.startedAt};
  const t = (last.input as {t?: unknown} | null)?.t;
  const from = plan.at[last.i];
  if (plan.calm) {
    // 覚えているあいだは、押すまで待つあいだも火は通る（ゆっくり押しても、できあがりは遅れない）。実際に過ぎた時間は超えない
    const past = last.at - p.startedAt + K["K-80"].earlyMs;
    const at = typeof t === "number" ? Math.min(plan.durMs, past, t) : from;
    return {clock: Math.max(from, at), at: last.at};
  }
  const end = from + plan.grace;
  const clock = last.judge === "hit" && typeof t === "number" ?
    Math.min(end, Math.max(from, t)) : end;
  return {clock, at: last.at};
}

/**
 * **調理の時計**（ms）。サーバーの時計 `now` で見積もる。合図が出ていれば、出た時刻からの経過。
 * 出ていなければ、最後に判定の済んだ合図から進め、次の合図の手前（K-80 の `holdMs`）で止める
 * （`hold` が false なら止めない。合図を出してよいかを見るときに使う）。合図が残っていなければ
 * 1品の長さで止める（V-C03-11）。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 * @param {boolean} hold 次の合図の手前で止めるか
 * @return {number} 時刻
 */
export function cookClock(p: Play4, plan: CookPlan, now: number, hold = true):
  number {
  const i = p.steps.length;
  if (p.shownAt !== null && i < plan.n) {
    return plan.at[i] + Math.max(0, now - p.shownAt);
  }
  const a = anchorOf(p, plan);
  const raw = a.clock + Math.max(0, now - a.at);
  const left = !failedOf(p) && i < plan.n;
  const near = Math.max(a.clock, plan.at[i] - K["K-80"].holdMs);
  const stop = left ? (hold ? near : Infinity) : plan.durMs;
  return Math.min(raw, stop);
}

/**
 * 1品が終えられるか（逃して失敗したか、全部の合図を押せて1品の長さまで進んだ）。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 * @return {boolean} 終えられるか
 */
export function doneOf(p: Play4, plan: CookPlan, now: number): boolean {
  if (failedOf(p)) return true;
  return p.steps.length >= plan.n &&
    cookClock(p, plan, now) >= plan.durMs - K["K-80"].earlyMs;
}

/**
 * 押し終えた1品が、終えられるようになる時刻（合図が残っている・もう終えられるなら null）。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 * @return {number | null} 時刻
 */
export function doneAtOf(p: Play4, plan: CookPlan, now: number):
  number | null {
  if (p.steps.length < plan.n || doneOf(p, plan, now)) return null;
  return now + plan.durMs - K["K-80"].earlyMs - cookClock(p, plan, now);
}

/**
 * 押した入力の判定（形が違えば null）。`t` は押した、調理の時計の時刻（ms）。`null` は押さずに
 * 過ぎた（逃した）。合図の出ているあいだ（出た時刻から猶予まで）なら押せた。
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
  if (plan.calm) return t === null || Number.isFinite(t) ? "hit" : null;
  if (t === null) return "miss";
  if (typeof t !== "number" || !Number.isFinite(t)) return null;
  return t >= plan.at[i] && t <= plan.at[i] + plan.grace ? "hit" : "miss";
}

/**
 * 出した合図の締め切り（サーバーの時計。出した時刻 + 猶予 + 通信の幅）。
 * 過ぎても画面が何も言ってこなければ、次の取引の頭で引っ込める（V-X08-4・VM-10）。
 * @param {object} plan 1品の中身
 * @param {number} _i 合図
 * @param {number} shownAt 出した時刻
 * @return {number | null} 締め切り
 */
export function cookDeadline(plan: Play4["plan"], _i: number, shownAt: number):
  number | null {
  const x = plan as Partial<CookPlan>;
  if (typeof x.grace !== "number" || x.calm) return null;
  return shownAt + x.grace + K["K-80"].netMs;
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
 * 島に並んだコンロの台数（K-70・V-C03-8。試算の `stovesOf`）。島の様子に `stoveTier`（共同クエストで
 * 開いたコンロの段。0 から。共同クエストの段が足す）が無ければ、はじめの台数（K-70 の最初の段）。
 * @param {World4} world 島の様子
 * @return {number} 台数
 */
export function stovesOpen(world: World4): number {
  const by = K["K-70"].byTier;
  const t = Number((world as World4 & {stoveTier?: unknown}).stoveTier);
  const tier = Number.isInteger(t) && t >= 0 ? t : 0;
  return by[Math.min(tier, by.length - 1)];
}

/**
 * 島の書類の `open` から、共同クエストで開いたコンロの段（0 から。V-F02-1・T-13）。K-60 の
 * 「コンロ2」は `stove-2` で、K-70 の2つ目の段（2台）。開いた `stove-<n>`（2 以上）の数を段とする
 * （いまのかまど `stove-2`〜`stove-5` も同じ id のまま。移行の R43）。段の外は `stovesOpen` が頭打ちにする。
 * @param {Readonly<Record<string, unknown>> | null | undefined} open 島の `open`
 * @return {number} 段
 */
export function stoveTierOf(
  open: Readonly<Record<string, unknown>> | null | undefined,
): number {
  const got = new Set<number>();
  for (const id of Object.keys(open ?? {})) {
    const m = /^stove-(\d{1,3})$/.exec(id);
    if (m && Number(m[1]) >= 2) got.add(Number(m[1]));
  }
  return got.size;
}

/** コンロの台数のいちばん多い段（K-70） */
export const STOVES_MAX = Math.max(...K["K-70"].byTier);

/**
 * レシピの値段（K-33）。
 * @param {Recipe4} r レシピ
 * @return {number} コイン
 */
export function recipePrice4(r: Recipe4): number {
  return K["K-33"].byTier[r.tier - 1];
}

/**
 * そのレシピの材料を全部そろえるのに要る旅歩きのレベル（`foodTravelLevel4` のいちばん高いもの）。
 * @param {Recipe4} r レシピ
 * @return {number} レベル
 */
export function recipeTravel4(r: Recipe4): number {
  return Math.max(1, ...Object.keys(r.uses).map(foodTravelLevel4));
}

/**
 * レシピ屋にいま並ぶレシピ（持っていない・章が渡すレシピでない・開く習熟度がクッキングの習熟度以下。V-C03-7）。
 * **材料の採れる街に旅歩きのレベルが届いていないレシピは、届くまで並べない**（買った物語が「材料をそろえる」で止まり、
 * コインを払ったまま何日も進めなかった）。
 * 物語を始めた（買った）レシピと、並ぶのを待つレシピ（ほったらかしパンは第3話のあと。`items.ts` の `SHELF_AFTER4`）は
 * 並べない。
 * @param {Life4} s 書類
 * @return {Recipe4[]} 並び（開く習熟度の低い順、同じ段は表の順）
 */
export function shelf(s: Life4): Recipe4[] {
  const lv = cookLevel(s);
  const own = new Set(s.recipes ?? []);
  // 章が渡すレシピ（印のあるレシピ）と、並ぶのを待つ物語は `shelfReady4` が外す
  const trip = hobbyLevel4(s, "travel");
  return RECIPES4.filter((r) => !own.has(r.id) && r.tier <= lv &&
    recipeTravel4(r) <= trip)
    .filter((r) => shelfReady4(s, storyId4("recipe", r.id)))
    .sort((a, b) => a.tier - b.tier);
}

/**
 * **物語の最後の手順で、レシピを1つ開く**（V-C03-7・物語の仕様 VS-15・VS-19・VS-20。物語の手順
 * `reward:recipe:<料理>` から呼ぶ。章が渡すレシピも、レシピ屋で買ったレシピの物語も同じ口）。書類のレシピの欄
 * （`recipes`）に足すだけで、コイン・袋・島民経験値・趣味の経験値・行動の数えには触らない（物語の報酬はレシピだけ）。
 * 画面とサーバーを知らない純粋な関数で、書類は呼ぶ側が写したものを渡す。
 * - もう持っている（2回目・いまの版から持ち越した）ときは何も変えない
 * - 表に無い料理は開かない
 * @param {Life4} s 書類（新しく開いたときだけ `recipes` を書き換える）
 * @param {string} id 料理
 * @return {boolean} 新しく開いたら true（持っていた・表に無ければ false）
 */
export function giveRecipe(s: Life4, id: string): boolean {
  const r = recipe4(id);
  if (!r) return false;
  const own = Array.isArray(s.recipes) ? s.recipes : [];
  if (own.includes(r.id)) return false;
  s.recipes = [...own, r.id];
  return true;
}

/* ======================================================= はじめの配りもの */

/**
 * **はじめの配りもののうち、最初のレシピと材料**（V-B04-3・K-66）。コインは段2が渡す。
 * 材料は K-66 の `pick`・`shake` の数を、最初のレシピの拾う食材・揺する掘る食材に、1皿の割合で順に配る
 * （いまの最初のレシピはレーズンとくるみのパン〈小麦2・はちみつ1〉なので、K-66 の `pick` 9 は小麦6・
 * はちみつ3 で、3皿ぶん）。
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
