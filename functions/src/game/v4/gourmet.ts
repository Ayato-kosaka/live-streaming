/**
 * 島のくらし Ver.4 の**美食家**（`docs/island-game-v4.md` 12章
 * V-C04-1〜V-C04-10・V-C05-1〜V-C05-11、16章 V-C10-2 の美食家の行・18章 V-E01-4。段6。#1767）。
 *
 * ## 1回の流れ（V-X08-2: 始める・段ごとに送る・終える の3つの操作。どれも1操作1取引）
 *
 * 1. **入る**（`enterShop`）: 開いている店の、どの出現に入るかを送る。入店は無料で、コイン・食材を使わない。
 *    スタミナを K-12 の `dine` だけ使い、その出現で食べたことにする（V-C04-5）。
 *    `stamina.ts` の `beginPaid` で**新しい1回のときだけ1度払う**。終えていない1回があれば、
 *    どの店を押しても同じ1回の続きになる（店じまいしたあとでも続けられる。V-C04-6・V-X08-4）
 * 2. **答える**（`answerQ`）: 1問ずつ、選んだ項目の番号だけを送る。判定はここ（V-C05-11）。判定の済んだ問いは
 *    `play.ts` の `stepPlay` が保ち、同じ問いの2度目は前の判定を返すだけ（V-C04-6・V-X08-4）
 * 3. **終える**（`finishMeal`）: 合計の点から星を決め（K-35。習熟度の星の上限 K-52 で頭打ち）、動画素材
 *    `v:<料理>:<星>` を1つ・図鑑の外食 `o:<料理>` と最高品質・美食家の経験値（K-38。初めての料理は K-55 を足す）を
 *    同じ取引で付ける（V-C04-7・V-C04-9・VM-10）。全部まちがえても星1（V-C05-4）
 *
 * ## 正しい項目はサーバーだけが持つ（V-C05-11・V-X08-1）
 *
 * 問いと選択肢の並び・正しい項目は、入ったときにサーバーの種（`Ctx4.seed`）で決めて `play.gourmet.plan` に置く
 * （表1-7。画面に返さない）。画面に返すのは、いま出す問いの字と選択肢の字だけ（`gourmetView`）。
 * 正しい項目の番号は、**その問いを答えて判定したあとにだけ**返す（「先に渡さない」。答え合わせの見せ方のため）。
 * 在庫は `quiz.gen.ts`（島の画面の写し `quizStock.ts` から、道具 `functions/tools/v4quiz.mjs` で
 * 写したもの）。
 *
 * ## どの店に入れるか（V-C04-2〜V-C04-5・V-C04-12〜V-C04-14・決定の記録 0147）
 *
 * 店が何を・いつ・どこに出すかは、時刻表（`timetable.ts`）だけが決める。時刻表は遊ぶ人のことを受け取らないので、
 * レシピを持っていない料理も同じように現れ、持っている料理に差し替わらない。ここが足すのは、人によって違う次の5つだけ。
 *
 * - **入れるか**: その料理のレシピを持っている・いま開いている・その出現でまだ食べていない・スタミナが足りる。
 *   入った出現は `local.{島}.ate` に控え、その店じまいまで、同じ1軒には2度入れない
 * - **珍しい店が長く待つ**: 習熟度の分だけ、その人の目でだけ遅く閉まる（K-37。`staySec4`）
 * - **戸を押さえる**: 店の前に居る人のために、閉まったあと K-15 の `holdSec`（と、電波の遅れの `graceSec`）は入店を受ける
 * - **はじめの1軒**（`firstEat4`）: 章の食事の手順がいまの手順で、まだ1度も食べていない人にだけ、章の料理の店を1軒足す
 * - **なに食べよ**（`callEat4`）: 静かな通りで、次に来る1軒を、その人にだけ早く開ける。どの店が来るかは時刻表のまま
 *
 * 入れない店は、のぞける（`peekEat4`）。料理を「見かけた」と `met` に控えるだけで、コイン・経験値・品は付けない。
 *
 * 前の画面（席の番号で入る）には、その人が入れる店だけを前の形の席に当てて返し、前の形の入店も受ける
 * （`seatsOf`・`pickEat`）。前の画面からの呼び出しが7日続けて0件になったら外す（V-F01-6）。
 *
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `doDine`・`quizStar`）と同じ式。突き合わせは
 * `functions/selftest/game_v4_gourmet_selftest.mjs` の SIM-1〜SIM-4。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, localOf} from "./bag";
import {firstDex} from "./book";
import {activeBuff, spendBuff} from "./buff";
import {CHAPTER_ITEMS4} from "./content4";
import {K} from "./k.gen";
import {itemDone4, storyId4} from "./items";
import {introNext, mediaOf4} from "./level";
import {dexBonus, gainHobbyXp, hobbyLevel4} from "./mastery";
import {endPlay, stepPlay, type StepOut} from "./play";
import {
  QUIZ_DISHES4,
  QUIZ_STOCK4,
  type QuizDish4,
  type QuizQ4,
} from "./quiz.gen";
import {beginPaid, canPay, staminaCost} from "./stamina";
import {rng} from "./seed";
import {isObj, type Life4, type Local4, type Play4} from "./shape";
import {
  RARITY4,
  SCENT4,
  SHOP_OF4,
  STREETS4,
  castOf4,
  dishOf,
  servable,
  shopAt4,
  stockOf4,
  streetOf,
  streetsOf4,
  type Rarity4,
  type Scent4,
  type Street4,
} from "./streets";
import {eatOf4, eats4, type Eat4} from "./timetable";
import {type WhyOf4} from "./why4";

export * from "./streets";

/* ======================================================= 習熟度と星 */

/**
 * 美食家の習熟度（K-51 の表で読む。趣味の習熟度の部品 `mastery.ts` の1本）。
 * @param {Life4} s 書類
 * @return {number} レベル
 */
export function gourmetLevel(s: Life4): number {
  return hobbyLevel4(s, "gourmet");
}

/**
 * 星の上限（K-52。K-53 を超えない。V-E01-4）。
 * @param {number} lv 習熟度
 * @return {number} 上限
 */
export function starCapOf(lv: number): number {
  let cap = 1;
  for (const [at, c] of K["K-52"].capByLevel) if (lv >= at) cap = c;
  return Math.min(cap, K["K-53"]);
}

/**
 * **合計の点から星**（K-35。試算の `quizStar` と同じ区切り）。区切りは K-34 の満点（問題の数 × 正しい項目の数）
 * のときの値で、満点が違う1回は比で読む。いちばん低くて星1（V-C05-4）。習熟度の上限で頭打ち（V-C05-3）。
 * @param {number} pts 合計の点
 * @param {number} max その1回の満点
 * @param {number} lv 始めたときの習熟度
 * @return {number} 星
 */
export function quizStar4(pts: number, max: number, lv: number): number {
  const z = K["K-34"];
  const full = z.questions * z.correct;
  const scale = full > 0 && max > 0 ? max / full : 1;
  let star = 1;
  K["K-35"].starAt.forEach((at, i) => {
    if (pts >= at * scale - 1e-9) star = i + 1;
  });
  return Math.max(1, Math.min(star, starCapOf(lv)));
}

/**
 * 食事1回の美食家の経験値（K-38。図鑑に初めて載った料理は K-55 を足す。V-C04-9・V-C10-4）。
 * @param {number} star 星
 * @param {boolean} first 初めて記録した料理か
 * @return {number} 経験値
 */
export function dineXp(star: number, first: boolean): number {
  const x = K["K-38"];
  return x.base + x.perStar * (star - 1) + (first ? dexBonus() : 0);
}

/**
 * **編集所の1本の処理時間**（ms。K-44。美食家の習熟度で短くなる。V-B08-5・V-F03-1 の個人の能力）。
 * 試算の `editSec` と同じ式。編集所の段（8段目）は、1本を枠に入れたときの値をこの関数で読む。
 * @param {number} lv 美食家の習熟度（開いていない人は 1）
 * @return {number} 時間
 */
export function editMs4(lv: number): number {
  const e = K["K-44"];
  const cut = Math.min(e.cutMax, e.cutPerLevel * (Math.max(1, lv) - 1));
  return e.baseMin * 60_000 * (1 - cut);
}

/* ======================================================= レシピ */

/**
 * **持っている料理**（レシピ屋で買って、物語 `dish:<料理>` を終えた料理。章が渡す料理〈スフラキ〉は、渡す手順が
 * 同じ終えた記録を書く。V-C04-7。決定の記録 0092・0094）。入れる店を決めるだけで、出る店は決めない。
 * @param {Life4} s 書類
 * @return {Set<string>} 料理
 */
export function ownedDishes4(s: Life4): Set<string> {
  return new Set(QUIZ_DISHES4.map((d) => d.id).filter((id) => owns4(s, id)));
}

/**
 * その料理のレシピを持っているか。
 * @param {Life4} s 書類
 * @param {string} dish 料理
 * @return {boolean} 持っていれば true
 */
export const owns4 = (s: Life4, dish: string): boolean =>
  itemDone4(s, storyId4("dish", dish));

/**
 * 重みで1つ選ぶ（試算の `pick` と同じ: 0 以上 1 未満の x を重みの合計に掛け、並びの頭から引いていく）。
 * @param {number[]} ws 重み
 * @param {number} x 0 以上 1 未満
 * @return {number} 選んだ番号
 */
export function pickIndex(ws: readonly number[], x: number): number {
  const tot = ws.reduce((a, w) => a + w, 0);
  let y = x * tot;
  for (let i = 0; i < ws.length; i++) {
    if (y < ws[i]) return i;
    y -= ws[i];
  }
  return ws.length - 1;
}

/* ======================================================= その人に見える店 */

/** はじめの1軒の番号（時刻表の番号と重ならない） */
export const FIRST_EAT4 = "first";

/** その人に見える店1つ。`closeAt` は、珍しい店が長く待つ分を足した時刻（閉めない店は null） */
export type Shop4 = Omit<Eat4, "closeAt"> & {
  closeAt: number | null;
  /** その出現で、もう食べた（その人にはもう閉まっている） */
  ate: boolean;
  /** はじめの1軒（V-C04-14） */
  first?: true;
  /** なに食べよで早く来た1軒（V-D04-4） */
  early?: true;
};

const SEC = 1000;

/**
 * **珍しい店が、その人を長く待つ秒**（K-37。珍しい料理がレシピ屋に並ぶ習熟度から、1つ上がるごと）。
 * @param {Rarity4} rarity 希少度
 * @param {number} lv 美食家の習熟度
 * @return {number} 秒
 */
export function staySec4(rarity: Rarity4 | undefined, lv: number): number {
  const g = K["K-37"];
  if (rarity !== "rare") return 0;
  return Math.min(g.stayMaxSec,
    Math.max(0, g.stayPerLevelSec * (lv - g.unlockLv.rare)));
}

/**
 * 店の前に居る人のために戸を押さえる長さ（ms。電波の遅れの分を足す。画面は `holdSec` までを見せる）。
 * @return {number} 長さ
 */
export const holdMs4 = (): number =>
  (K["K-15"].holdSec + K["K-15"].graceSec) * SEC;

/**
 * 「近いうち」と匂わせ始めてから、開くまでの長さ（ms。K-15 の `soonMin` と、火を入れる `litSec`。V-C04-15）。
 * @return {number} 長さ
 */
export const soonMs4 = (): number =>
  (K["K-15"].soonMin * 60 + K["K-15"].litSec) * SEC;

/**
 * 匂わせる範囲より余分に先まで返す長さ（ms）。このあいだに続けて現れる店を、1回の読み直しにまとめる（`eatTimes4`）。
 * これより先の時刻表は返さない。
 */
export const BATCH4 = 3 * 60 * SEC;

/**
 * その出現で、もう食べたか（控えは、その店じまいまで持つ）。
 * @param {Local4 | undefined} l 人×島の待ち
 * @param {string} id 出現の番号
 * @return {boolean} 食べていれば true
 */
const ateOf = (l: Local4 | undefined, id: string): boolean =>
  typeof l?.ate?.[id] === "number";

/**
 * 出現を食べたことにする。店じまいを過ぎた控えは、ここで捨てる（同じ番号は2度と現れない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {Eat4[]} list 出現
 * @param {number} now いま
 */
function eatUp(
  s: Life4,
  island: string,
  list: readonly Eat4[],
  now: number,
): void {
  const l = localOf(s, island);
  const spare = K["K-37"].stayMaxSec * SEC + holdMs4();
  l.ate = Object.fromEntries([
    ...Object.entries(l.ate ?? {}).filter(([, until]) => until > now),
    ...list.map((e) => [e.id, e.closeAt + spare]),
  ]);
}

/**
 * **はじめの1軒**（V-C04-14・物語の仕様 VS-14-2）。美食家の章の食事の手順がいまの手順で、まだ1度も店で食べていない
 * 人にだけ、章が渡した料理の店が開き、食べ終えるまで閉めない。きっかけは章の手順だけで、ほかの店を差し替えない。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @return {Shop4 | null} 店（その人でなければ null）
 */
export function firstEat4(s: Life4, island: string): Shop4 | null {
  if (!s.hobbies?.gourmet || !firstMeal4(s)) return null;
  const step = introNext(s);
  if (!step || mediaOf4(s, step.ev) !== "gourmet") return null;
  const dish = Object.keys(CHAPTER_ITEMS4.dish)[0];
  const d = dish ? dishOf(dish) : null;
  const st = d && streetOf(d);
  if (!st || !streetsOf4(island).some((x) => x.id === st.id)) return null;
  return {id: FIRST_EAT4, street: st.id, dish, at: shopAt4(dish), openAt: 0,
    closeAt: null, ate: false, first: true};
}

/** なに食べよで早く来た1軒の控え（`buffs.nanitabeyo.early`） */
type Early4 = {id: string; street: string; openAt: number; closeAt: number};

/**
 * 早く来た1軒の控えを読む（食べた・店じまいした控えは無いのと同じ）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {Early4 | null} 控え
 */
function earlyOf(s: Life4, now: number): Early4 | null {
  const b = activeBuff(s, "nanitabeyo") ? s.buffs.nanitabeyo : undefined;
  const e = (b as {early?: unknown} | undefined)?.early;
  if (!isObj(e) || typeof e.id !== "string" || typeof e.street !== "string" ||
    typeof e.openAt !== "number" || typeof e.closeAt !== "number") return null;
  return e.closeAt + holdMs4() > now ? e as Early4 : null;
}

/**
 * **その通りで、その人に見える店**（開く順）。時刻表の店に、その人だけの分（食べたか・長く待つ分・はじめの1軒・早く来た
 * 1軒）を足す。時刻表に在る店を消したり、別の料理にしたりはしない。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {Street4} st 飲食店街
 * @param {number} from いつから
 * @param {number} to いつまで
 * @return {Shop4[]} 店
 */
export function shopsOf4(
  s: Life4,
  island: string,
  seed: string | undefined,
  st: Street4,
  from: number,
  to: number,
): Shop4[] {
  const l = s.local?.[island];
  const lv = gourmetLevel(s);
  const early = earlyOf(s, from);
  const first = firstEat4(s, island);
  const back = K["K-37"].stayMaxSec * SEC;
  const list = eats4(seed, island, st, from - back, to).map((e): Shop4 => ({
    ...e, closeAt: e.closeAt + staySec4(RARITY4[e.dish], lv) * SEC,
    ate: ateOf(l, e.id)}))
    .filter((e) => Number(e.closeAt) > from && e.id !== early?.id &&
      /* はじめの1軒と同じ所の店は、その1軒として見せる（同じ戸口に2軒を重ねない） */
      !(first && first.at === e.at));
  const src = early && early.street === st.id ?
    eatOf4(seed, island, early.id) : null;
  if (early && src && early.openAt < to) {
    list.push({...src, openAt: early.openAt, closeAt: early.closeAt,
      ate: ateOf(l, src.id), early: true});
  }
  if (first && first.street === st.id) list.push(first);
  return list.sort((a, b) => a.openAt - b.openAt);
}

/**
 * いま開いているか（`hold` は、戸を押さえている分まで開いているとみる。入店とのぞくだけが使う）。
 * @param {Shop4} e 店
 * @param {number} now いま
 * @param {boolean} hold 戸を押さえている分も入れるか
 * @return {boolean} 開いていれば true
 */
export function isOpen4(e: Shop4, now: number, hold = false): boolean {
  if (e.ate) return false;
  const slack = hold ? K["K-15"].graceSec * SEC : 0;
  return e.openAt - slack <= now &&
    (e.closeAt === null || now < e.closeAt + (hold ? holdMs4() : 0));
}

/**
 * その通りで、いま開いている店。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {Street4} st 飲食店街
 * @param {number} now いま
 * @param {boolean} hold 戸を押さえている分も入れるか
 * @return {Shop4[]} 店
 */
export function openNow4(
  s: Life4,
  island: string,
  seed: string | undefined,
  st: Street4,
  now: number,
  hold = false,
): Shop4[] {
  const wide = holdMs4();
  return shopsOf4(s, island, seed, st, now - wide, now + wide)
    .filter((e) => isOpen4(e, now, hold));
}

/** その日のうちに会えるかを数える、いちばん遠い先（これより先まで時刻表を引かない） */
const MEET_AHEAD = 24 * 3600 * SEC;

/**
 * **これから、その通りで入れる店に会う回数**（V-G02-5。`most` 回まで数えたら止める）。デイリーが、終えられない依頼を
 * 出さないために読む。店を増やす・早めることはしない。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {Street4} st 飲食店街
 * @param {number} now いま
 * @param {number} end いつまで
 * @param {number} most 数える上限
 * @return {number} 回数
 */
export function meets4(
  s: Life4,
  island: string,
  seed: string | undefined,
  st: Street4,
  now: number,
  end: number,
  most: number,
): number {
  const own = ownedDishes4(s);
  if (!castOf4(st).some((d) => own.has(d.id))) return 0;
  const till = Math.min(end, now + MEET_AHEAD);
  const step = 3600 * SEC;
  const seen = new Set<string>();
  for (let t = now; t < till && seen.size < most; t += step) {
    for (const e of shopsOf4(s, island, seed, st, t,
      Math.min(till, t + step))) {
      if (!e.ate && own.has(e.dish)) seen.add(e.id);
    }
  }
  return Math.min(most, seen.size);
}

/* ======================================================= なに食べよ（V-D04-4） */

/** 次の1軒を探す、いちばん遠い先（静かな間の最長より長い） */
const CALL_AHEAD = 90 * 60 * SEC;

/**
 * **なに食べよで、次に来る1軒を早く開ける**（V-D04-4）。1軒も開いていない通りでだけ効き、その通りの時刻表の次の1軒に、
 * その人にだけすぐ火を入れる。レシピを持っているかは見ない（どの店が来るかは時刻表のまま）。回数はここでは減らず、
 * その店に入ったときに1つ減る。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {string} street 飲食店街
 * @param {number} now いま
 * @return {Shop4 | {why: string}} 早く来た店か、断る理由
 */
export function callEat4(
  s: Life4,
  island: string,
  seed: string | undefined,
  street: string,
  now: number,
): Shop4 | {why: WhyOf4<"gourmet.call">} {
  const st = streetsOf4(island).find((x) => x.id === street);
  if (!st) return {why: "bad-request"};
  const b = activeBuff(s, "nanitabeyo");
  if (!b || b.left < 1) return {why: "no-item"};
  if (earlyOf(s, now)) return {why: "active"};
  const lit = K["K-15"].litSec * SEC;
  const coming = shopsOf4(s, island, seed, st, now, now + CALL_AHEAD)
    .filter((e) => !e.ate);
  /* 開いている店か、もう火の入った店が在れば、早める用が無い */
  if (coming.some((e) => e.openAt - lit <= now)) return {why: "not-now"};
  const next = coming[0];
  if (!next || next.closeAt === null) return {why: "not-now"};
  const openAt = now + lit;
  const own = openAt + (next.closeAt - next.openAt);
  /* 早く来た店が閉まるころに元の時刻が来るなら、閉めずにそのまま開けておく */
  const closeAt = own + K["K-15"].gapSec * SEC >= next.openAt ?
    next.closeAt : own;
  const early: Early4 = {id: next.id, street, openAt, closeAt};
  s.buffs = {...s.buffs, nanitabeyo: {...b, early}};
  return {...next, openAt, closeAt, early: true};
}

/**
 * いま食べている1回の店（前の版で始めた1回は、所を持たないので、その料理の店）。
 * @param {Play4} p 1回
 * @return {string} 出る所
 */
export function playAt4(p: Play4): string {
  const plan = planOf(p);
  return plan.at || `shop:${SHOP_OF4[plan.dish] ?? plan.dish}`;
}

/* ======================================================= 出題（V-C05-1・5） */

/** 1問の選択肢（`ok` は**画面に返さない**） */
export type Opt4 = {t: string; ok: boolean};

/** 出題1つ（`play.gourmet.plan.qs`） */
export type PlanQ4 = {qid: string; kind: "A" | "B"; q: string; hint: string;
  opts: Opt4[]};

/** 1回の中身（`play.gourmet.plan`） */
export type GourmetPlan = {
  dish: string;
  street: string;
  /** どの出現に入ったか（時刻表の番号か `FIRST_EAT4`。前の版で始めた1回には無い） */
  eat?: string;
  /** 始めたときの習熟度（星の上限はこの値で読む） */
  lv: number;
  /** 入った所（`shop:<店>`・`cart:<置き場>`。離れて戻った人が、同じ店にもどれる） */
  at?: string;
  /** はじめての1軒（易しい問い・時間を数えない。V-C05-12） */
  easy?: true;
  qs: PlanQ4[];
};

/**
 * 並びをかき混ぜた写し（試作の `run.ts` の `shuffle` と同じ。引く順は種で決まる）。
 * @param {T[]} xs 並び
 * @param {Function} r 乱数
 * @return {T[]} 写し
 */
export function shuffle4<T>(xs: readonly T[], r: () => number): T[] {
  const out = xs.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * 配信そのもの（議事録・配信の事実）を根拠に持つ問題か。無ければ、ガイドや島の中身の説明を聞く問題。
 * @param {QuizQ4} q 問題
 * @return {boolean} 配信の問題か
 */
export const fromStream4 = (q: QuizQ4): boolean =>
  q.src.some((x) => x.file.startsWith("streams/"));

/**
 * 配信の問題を前へ（それぞれの中の並びは変えない）。店に入って思い出すのは、配信で起きたことと本人の言葉。
 * ガイドの説明を聞く問題は、配信の問題が足りないときだけ、うしろに出す。
 * @param {QuizQ4[]} qs 問題
 * @return {QuizQ4[]} 並べ直した問題
 */
const streamFirst = (qs: QuizQ4[]): QuizQ4[] =>
  [...qs.filter(fromStream4), ...qs.filter((q) => !fromStream4(q))];

/** はじめての1軒の問い（選択肢の数と、正しい項目の数） */
const EASY4 = {choices: 3, correct: 1} as const;

/** はじめての1軒の問い1つ。`id` は在庫の問い（正誤は在庫に在る事実だけを使う）、`ok` は正しい項目、`no` はちがう項目 */
export type FirstQ4 = {id: string; q: string; hint: string; ok: string;
  no: readonly [string, string]};

/**
 * **はじめての1軒の問い**（V-C05-12）。物語で受け取る最初の料理は、目の前の皿を見れば（値段は皿の大きさと世間の
 * 相場で）答えられる3問を、1つを選ぶ文で持つ。在庫の問いは「ぜんぶ選ぶ」ための文で、その回の雑談を聞く問い
 * （翌日の予定・宿の友達）もあり、配信を見ていない人には答えようがなかった。表に無い料理は、在庫の料理の問い
 * （A）だけから出す
 */
export const FIRST_MEAL4: Readonly<Record<string, readonly FirstQ4[]>> = {
  sufllaqe: [
    {id: "sufllaqe-a1", q: "包みから、はみ出しているのは？",
      hint: "黄色くて、細長い。包みの中には、レタスとチキンも入っていました。",
      ok: "フライドポテト", no: ["ご飯", "えび"]},
    {id: "sufllaqe-a2", q: "たっぷりかかった白いソースは、何のソース？",
      hint: "牛乳から作る、白くてすこしすっぱいもの。",
      ok: "ヨーグルト", no: ["しょうゆ", "チョコレート"]},
    {id: "sufllaqe-b3", q: "この大きさで、いくらぐらいだった？",
      hint: "日本のファストフードと、同じぐらいの値段でした。",
      ok: "540円ぐらい", no: ["50円ぐらい", "5400円ぐらい"]},
  ],
};

/**
 * **出す問題と選択肢の並びを決める**（試作の `quiz.ts` の `quizPlan` と同じ決まり）。
 * 本人がその料理で直近に解いた問題（K-36 `avoidRecent`）を避け、足りなければ古く解いたものから足す。
 * A と B が両方在れば両方を1問以上入れる。選択肢は正しい項目から K-34 `correct` 個・誤りの項目から残りを引いて混ぜる。
 * どちらの種類も配信の問題を先に引き、出す順も配信の問題が先。
 * @param {number} seed サーバーの種
 * @param {string} dish 料理
 * @param {string[]} recent その料理で直近に解いた問題（古い順）
 * @param {QuizQ4[]} stock 在庫
 * @param {boolean} easy はじめての1軒か（V-C05-12）。皿を見れば分かる問い（`FIRST_MEAL4`。無い料理は在庫の
 *   1番から、料理の問いだけ）にし、どの問いも、選択肢は3つ・正しい項目は1つにする
 * @return {PlanQ4[]} 出題
 */
export function makePlan(
  seed: number,
  dish: string,
  recent: readonly string[],
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
  easy = false,
): PlanQ4[] {
  const z = easy ? {...K["K-34"], ...EASY4} : K["K-34"];
  const avoidN = K["K-36"].avoidRecent;
  const r = rng(seed);
  const all = stockOf4(dish, stock);
  const first = easy ? FIRST_MEAL4[dish] : undefined;
  if (first && first.every((f) => all.some((q) => q.id === f.id))) {
    return first.map((f) => ({qid: f.id,
      kind: all.find((q) => q.id === f.id)?.kind ?? "A",
      q: f.q, hint: f.hint,
      opts: shuffle4([{t: f.ok, ok: true},
        ...f.no.map((t) => ({t, ok: false}))], r)}));
  }
  /* 表に無い料理は、皿そのものの問い（A）だけから。足りなければ、在庫の全部から */
  const dishOnly = easy ? all.filter((q) => q.kind === "A") : all;
  const pool = dishOnly.length >= z.questions ? dishOnly : all;
  const avoid = new Set(avoidN > 0 ? recent.slice(-avoidN) : []);
  const fresh = streamFirst(shuffle4(pool.filter((q) => !avoid.has(q.id)), r));
  const stale = pool.filter((q) => avoid.has(q.id))
    .sort((a, b) => recent.lastIndexOf(a.id) - recent.lastIndexOf(b.id));
  const order = [...fresh, ...stale];
  const n = Math.min(z.questions, order.length);
  const picked: QuizQ4[] = [];
  const plate = easy ? pool.find((q) => q.id === `${dish}-a1`) : undefined;
  if (plate) picked.push(plate);
  if (n >= 2) {
    for (const kind of ["A", "B"] as const) {
      if (picked.some((x) => x.kind === kind)) continue;
      const q = fresh.find((x) => x.kind === kind && !picked.includes(x));
      if (q) picked.push(q);
    }
  }
  for (const q of order) {
    if (picked.length < n && !picked.includes(q)) picked.push(q);
  }
  const rest = streamFirst(shuffle4(picked.filter((q) => q !== plate), r));
  return [...(plate ? [plate] : []), ...rest].map((q) => {
    const nr = Math.min(Math.max(1, z.correct), q.right.length);
    const nw = Math.min(Math.max(1, z.choices - nr), q.wrong.length);
    const opts: Opt4[] = [
      ...(easy ? q.right : shuffle4(q.right, r)).slice(0, nr)
        .map((t) => ({t, ok: true})),
      ...shuffle4(q.wrong, r).slice(0, nw).map((t) => ({t, ok: false})),
    ];
    return {qid: q.id, kind: q.kind, q: q.q, hint: q.hint,
      opts: shuffle4(opts, r)};
  });
}

/**
 * その料理で直近に解いた問題（古い順）。
 * @param {Life4} s 書類
 * @param {string} dish 料理
 * @return {string[]} 問題の id
 */
export function recentOf(s: Life4, dish: string): string[] {
  const xs = s.quizRecent?.[dish];
  return Array.isArray(xs) ? xs.filter((x) => typeof x === "string") : [];
}

/**
 * 1回の中身を読む（形の違うものは空の中身）。
 * @param {Play4 | undefined} p 1回
 * @return {GourmetPlan} 中身
 */
export function planOf(p: Play4 | undefined): GourmetPlan {
  const plan = (p?.plan ?? {}) as Partial<GourmetPlan>;
  return {
    dish: String(plan.dish ?? ""),
    street: String(plan.street ?? ""),
    ...(typeof plan.eat === "string" ? {eat: plan.eat} : {}),
    lv: Number(plan.lv) || 1,
    ...(typeof plan.at === "string" ? {at: plan.at} : {}),
    ...(plan.easy ? {easy: true as const} : {}),
    qs: Array.isArray(plan.qs) ? plan.qs : [],
  };
}

/**
 * まだ1度も店で食べ終えていないか（図鑑の外食が空）。
 * @param {Life4} s 書類
 * @return {boolean} はじめての1軒なら true
 */
export const firstMeal4 = (s: Life4): boolean =>
  !Object.keys(s.dex ?? {}).some((k) => k.startsWith("o:"));

/* ======================================================= 入る */

/**
 * 入る要求（本文）。いまの画面は、いま歩いている通り `street` と、扉の前に立った店の出現の番号 `eat` を送る。
 * 前の画面は `eat` を持たず、`dish`・`at`・席の番号 `seat` を送る
 */
export type EnterReq = {street: string; eat?: string; seat?: number;
  dish?: string; at?: string};

/**
 * **送られた店を、いま開いている店から引く**（閉まっている・ほかの通りの店・もう食べた店は null）。
 *
 * 画面が「いま歩いている」と言う通りと、出現の通りが食い違えば入れない（V-C04-11）。前の画面の形は、その通りでいま
 * 入れる店のうち、押した料理の店（料理を送らない形は、席の番号の順）にする。どちらも、入れる店が増えることは無い。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {EnterReq} req 本文
 * @param {number} now いま
 * @return {Shop4 | null} 店
 */
export function pickEat(
  s: Life4,
  island: string,
  seed: string | undefined,
  req: EnterReq,
  now: number,
): Shop4 | null {
  const street = streetsOf4(island).find((x) => x.id === req.street);
  if (!street) return null;
  const open = openNow4(s, island, seed, street, now, true);
  if (req.eat !== undefined) return open.find((e) => e.id === req.eat) ?? null;
  const mine = open.filter((e) => owns4(s, e.dish));
  if (req.dish === undefined) return mine[req.seat ?? 0] ?? null;
  const same = mine.filter((e) => e.dish === req.dish);
  return same.find((e) => e.at === req.at) ?? same[0] ?? null;
}

/**
 * **開いている店に入る**（V-C04-5・V-C04-12）。終えていない1回があれば、その続き（`resumed`。払わない。店じまいした
 * あとでも続けられる。V-C04-6）。新しい1回は、その店がいま開いていて、まだその出現で食べていないか → レシピを
 * 持っているか → 1日に始めた回数（K-63）→ スタミナが足りるか、の順に見る。断るときは何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {EnterReq} req 本文
 * @param {string} island 章の島
 * @param {string | undefined} eats 島の種（時刻表）
 * @param {number} now いま
 * @param {number} seed サーバーの種（出題を決める。画面に返さない）
 * @param {string} op 操作の番号（1回の番号にする）
 * @param {QuizQ4[]} stock 在庫
 * @return {{play: Play4, resumed: boolean} | {why: string}} 1回か、断る理由
 */
export function enterShop(
  s: Life4,
  req: EnterReq,
  island: string,
  eats: string | undefined,
  now: number,
  seed: number,
  op: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): {play: Play4; resumed: boolean} | {why: WhyOf4<"gourmet.enter">} {
  if (!streetsOf4(island).some((x) => x.id === req.street)) {
    return {why: "bad-request"};
  }
  const e = s.play?.gourmet ? null : pickEat(s, island, eats, req, now);
  if (!s.play?.gourmet) {
    if (!e) return {why: "gone"};
    if (!owns4(s, e.dish)) return {why: "no-recipe"};
  }
  return beginPaid<"gone">(s, "gourmet", "dine", now, () => {
    if (!e) return {why: "gone"};
    const easy = firstMeal4(s);
    const qs = makePlan(seed >>> 0, e.dish, recentOf(s, e.dish), stock,
      easy);
    if (!qs.length) return {why: "gone"};
    const src = e.first ? null : eatOf4(eats, island, e.id);
    if (src) eatUp(s, island, [src], now);
    /* なに食べよの回数は、早く来た店に入ったときだけ減る（V-D04-4。入れない店が来ても減らない） */
    if (e.early) spendBuff(s, "nanitabeyo");
    const plan: GourmetPlan = {dish: e.dish, street: e.street, eat: e.id,
      lv: gourmetLevel(s), at: e.at, ...(easy ? {easy: true as const} : {}),
      qs};
    return {id: op, seed: seed >>> 0, plan, paid: {eat: e.id}};
  });
}

/* ======================================================= のぞく（V-C04-13） */

/** のぞいた結果（`got.peeked`） */
export type Peeked4 = {
  /** 店の料理（窓ごしの一皿と、配信の日） */
  dish: DishView4;
  /** はじめて見かけた */
  first: boolean;
};

/**
 * **開いている店をのぞく**（レシピの無い店でもできる。スタミナを使わず、店も閉まらない）。料理を「見かけた」と控える
 * だけで、コイン・経験値・品は付けない。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {object} req いま歩いている通りと、出現の番号
 * @param {number} now いま
 * @return {Peeked4 | {why: string}} 見かけた料理か、断る理由
 */
export function peekEat4(
  s: Life4,
  island: string,
  seed: string | undefined,
  req: {street: string; eat: string},
  now: number,
): Peeked4 | {why: WhyOf4<"gourmet.peek">} {
  const e = pickEat(s, island, seed, req, now);
  const d = e && dishOf(e.dish);
  if (!d) return {why: "gone"};
  const first = !met4(s, d.id);
  if (typeof s.met?.[d.id] !== "number") s.met = {...s.met, [d.id]: now};
  return {dish: dishView(d), first};
}

/**
 * その料理に会ったことがあるか（見かけた・食べた）。
 * @param {Life4} s 書類
 * @param {string} dish 料理
 * @return {boolean} 会っていれば true
 */
export const met4 = (s: Life4, dish: string): boolean =>
  typeof s.met?.[dish] === "number" || !!s.dex?.[`o:${dish}`];

/* ======================================================= 答える */

/**
 * 選んだ項目の番号を読む（重ならない整数で、選択肢の数の中）。形が違えば null。
 * @param {unknown} input 入力
 * @param {number} n 選択肢の数
 * @return {number[] | null} 番号
 */
export function parsePicked(input: unknown, n: number): number[] | null {
  if (!Array.isArray(input) || input.length > n) return null;
  const seen = new Set<number>();
  for (const x of input) {
    if (!Number.isInteger(x) || x < 0 || x >= n || seen.has(x)) return null;
    seen.add(x);
  }
  return [...seen];
}

/**
 * **1問の段階の点**（K-35: 選んだ正しい項目 +1・選んだ誤りの項目 −1。0 より下げず、正しい項目の数より上げない。
 * V-C05-3。試作の `questionPts` と同じ）。
 * @param {Opt4[]} opts 選択肢
 * @param {number[]} picked 選んだ番号
 * @return {number} 点
 */
export function questionPts(
  opts: readonly {ok: boolean}[],
  picked: readonly number[],
): number {
  let right = 0;
  let wrong = 0;
  for (const i of picked) {
    if (opts[i]?.ok) right++;
    else wrong++;
  }
  const max = opts.filter((o) => o.ok).length;
  return Math.min(max, Math.max(0, right - wrong));
}

/**
 * **1問に答える**（段を1つ送る）。判定の済んだ問いは前の判定を返すだけ。問いは順に1つずつ。
 * @param {Life4} s 書類（書き換える）
 * @param {number} i 問いの番号
 * @param {unknown} picked 選んだ番号
 * @param {number} now いま
 * @return {StepOut} 結果
 */
export function answerQ(
  s: Life4,
  i: number,
  picked: unknown,
  now: number,
): StepOut {
  const total = planOf(s.play?.gourmet).qs.length;
  return stepPlay(s, "gourmet", i, picked, now, total, (plan, j, input) => {
    const q = planOf({plan} as Play4).qs[j];
    if (!q) return null;
    const pk = parsePicked(input, q.opts.length);
    return pk ? String(questionPts(q.opts, pk)) : null;
  });
}

/* ======================================================= 終える */

/** 食事を終えた結果（`got.dined`） */
export type Dined4 = {
  dish: string;
  star: number;
  pts: number;
  max: number;
  /** 入った美食家の経験値 */
  xp: number;
  /** 図鑑に初めて載った */
  first: boolean;
  /** 手に入れた動画素材の鍵（`v:<料理>:<星>`） */
  item: string;
};

/**
 * **食事を終える**（VM-10）。全部の問いが判定済みのときだけ。星・動画素材・図鑑と最高品質・経験値・
 * 直近に解いた問題を同じ取引で付け、1回を外す。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {number} now いま
 * @param {string} eats 島の種（時刻表。はじめの1軒の灯りを落とすときに読む）
 * @return {Dined4 | {why: string}} 結果か、断る理由
 */
export function finishMeal(
  s: Life4,
  island: string,
  now: number,
  eats?: string,
): Dined4 | {why: WhyOf4<"gourmet.finish">} {
  const p = s.play?.gourmet;
  if (!p) return {why: "no-play"};
  const plan = planOf(p);
  if (!plan.qs.length || p.steps.length < plan.qs.length) {
    return {why: "not-done"};
  }
  const pts = p.steps.reduce((a, st) => a + (Number(st.judge) || 0), 0);
  const max = plan.qs.reduce((a, q) =>
    a + q.opts.filter((o) => o.ok).length, 0);
  const star = quizStar4(pts, max, plan.lv);
  endPlay(s, "gourmet");
  if (plan.eat === FIRST_EAT4) {
    /* はじめの1軒は、食べ終えると灯りが落ちる。同じ所で時刻表の店が開いていても、その人には閉まった店にする */
    const wide = K["K-15"].litSec * SEC;
    eatUp(s, island, STREETS4.filter((x) => x.id === plan.street)
      .flatMap((st) => eats4(eats, island, st, now, now + wide))
      .filter((e) => e.at === plan.at), now);
  }
  const item = `v:${plan.dish}:${star}`;
  addItem4(s, island, item, 1, now);
  const key = `o:${plan.dish}`;
  /* 図鑑と最高品質の入口は `book.ts` の1本（段10） */
  const first = firstDex(s, key, now, star);
  /* 経験値の入口は趣味の習熟度の部品の1本（`mastery.ts`。段4） */
  const xp = gainHobbyXp(s, "gourmet", dineXp(star, first)).xp;
  const avoidN = K["K-36"].avoidRecent;
  const seen = [...recentOf(s, plan.dish), ...plan.qs.map((q) => q.qid)];
  s.quizRecent = {...s.quizRecent,
    [plan.dish]: avoidN > 0 ? seen.slice(-avoidN) : []};
  return {dish: plan.dish, star, pts, max, xp, first, item};
}

/* ======================================================= 画面に返す形 */

/** 画面に返す店と料理（出典つき。V-C04-8） */
export type DishView4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  rarity: Rarity4;
};

/** 看板の面（V-C04-13: まだ会っていない・会った・レシピを持っている） */
export type Face4 = "new" | "met" | "own";

/** 店の看板1枚。まだ会っていない料理は、何の店かを返さない */
export type SignView4 = {at: string; face: Face4;
  dish: {id: string; name: string} | null};

/** 画面に返す店1つ（火を入れる少し前から、残り香が消えるまで。時刻は ms で、画面が灯りと煙にして見せる） */
export type EatView4 = {
  id: string;
  street: string;
  at: string;
  face: Face4;
  /** 店の料理（会ったことがあるか、レシピを持っている料理だけ。まだなら null で、のぞくと分かる） */
  dish: DishView4 | null;
  /** 気配（V-C04-11・V-C04-15。珍しさと匂いの種類） */
  rarity: Rarity4;
  scent: Scent4;
  /** 火を入れる・開く・店じまいの時刻（食べ終えるまで閉めない店は、店じまいが null） */
  litAt: number;
  openAt: number;
  closeAt: number | null;
  /** レシピを持っていて入れる店か */
  own: boolean;
  /** この出現で、もう食べた（その人にはもう閉まっている） */
  ate: boolean;
  first?: true;
  early?: true;
};

/** 前の画面に返す席（その人が、いま入れる店だけを当てる） */
export type SeatView4 = {
  seat: number;
  free: boolean;
  /** 前の画面が準備中の時刻を出す欄。店は時刻表で現れるので、いつも null */
  backAt: number | null;
  dish: DishView4 | null;
  at: string | null;
};

/** 持っている料理1つ（レシピ屋で買って受け取った料理と、章が渡した料理） */
export type OwnDish4 = {
  id: string;
  name: string;
  /** 店の名前 */
  shop: string;
  photo: string;
  /** 出る飲食店街（`STREETS4` の id と名前） */
  street: string;
  streetName: string;
  /** 食べたことがある（図鑑の外食に載っている） */
  eaten: boolean;
  /** 前の画面が読む2つの欄（いま出ている席・次に空く時刻。いつかは言わないので、時刻はいつも null） */
  seat: number | null;
  backAt: number | null;
};

/** 画面に返す1回（正しい項目は、判定の済んだ問いの分だけ） */
export type PlayView4 = {
  id: string;
  startedAt: number;
  dish: DishView4 & {intro: string; memory: string};
  /** どの出現か（前の版で始めた1回は空の字） */
  eat: string;
  /** 入った所（`EatView4` の `at` と同じ形） */
  at: string;
  total: number;
  steps: {i: number; pts: number; picked: number[]; right: number[]}[];
  /** いま出す問い（全部答えたら null）。`pick` は、当てはまる項目の数（1つか、ぜんぶ選ぶかを画面が言うため） */
  next: {i: number; kind: "A" | "B"; q: string; hint: string;
    opts: string[]; pick: number} | null;
};

/** 画面に返す美食家の欄 */
export type GourmetView4 = {
  open: boolean;
  level: number;
  /** 星の上限 */
  cap: number;
  /** 入店で使うスタミナ（K-12） */
  cost: number;
  canPay: boolean;
  /** 編集所の1本の処理時間（分。K-44。いまの習熟度で） */
  editMin: number;
  /** 1問の制限時間（秒。K-34。画面が数える）。はじめての1軒は 0（数えない。V-C05-12） */
  sec: number;
  /** 飲食店街ごとの、看板（顔ぶれの順）と、前の画面が読む席 */
  streets: {id: string; name: string; signs: SignView4[];
    seats: SeatView4[]}[];
  /** もうすぐ火が入る店・開いている店・閉まったばかりの店（通りの順・開く順） */
  shops: EatView4[];
  /** 持っている料理（通りの順。`OwnDish4`） */
  dishes: OwnDish4[];
  play: PlayView4 | null;
};

/**
 * 画面に返す店と料理。
 * @param {QuizDish4} d 料理
 * @return {DishView4} 形
 */
function dishView(d: QuizDish4): DishView4 {
  return {id: d.id, name: d.name, shop: d.shop, city: d.city, date: d.date,
    v: d.v, photo: d.photo, card: d.card, rarity: RARITY4[d.id] ?? "common"};
}

/**
 * 画面に返す1回。
 * @param {Play4} p 1回
 * @return {PlayView4 | null} 形
 */
function playView(p: Play4): PlayView4 | null {
  const plan = planOf(p);
  const d = dishOf(plan.dish);
  if (!d) return null;
  const i = p.steps.length;
  const q = plan.qs[i];
  return {
    id: p.id,
    startedAt: p.startedAt,
    dish: {...dishView(d), intro: d.intro, memory: d.memory},
    eat: plan.eat ?? "",
    at: playAt4(p),
    total: plan.qs.length,
    steps: p.steps.map((st) => {
      const opts = plan.qs[st.i]?.opts ?? [];
      return {
        i: st.i,
        pts: Number(st.judge) || 0,
        picked: Array.isArray(st.input) ? (st.input as number[]) : [],
        right: opts.flatMap((o, j) => (o.ok ? [j] : [])),
      };
    }),
    next: q ? {i, kind: q.kind, q: q.q, hint: q.hint,
      opts: q.opts.map((o) => o.t),
      pick: q.opts.filter((o) => o.ok).length} : null,
  };
}

/**
 * 看板の面。開いている・閉まっているとは関係しない（V-C04-13）。
 * @param {Life4} s 書類
 * @param {string} dish 料理
 * @return {Face4} 面
 */
const faceOf = (s: Life4, dish: string): Face4 =>
  owns4(s, dish) ? "own" : met4(s, dish) ? "met" : "new";

/**
 * 画面に返す店。
 * @param {Life4} s 書類
 * @param {Shop4} e 店
 * @return {EatView4} 形
 */
function eatView(s: Life4, e: Shop4): EatView4 {
  const d = dishOf(e.dish);
  const face = faceOf(s, e.dish);
  return {id: e.id, street: e.street, at: e.at, face,
    dish: d && face !== "new" ? dishView(d) : null,
    rarity: RARITY4[e.dish] ?? "common", scent: SCENT4[e.dish] ?? "stew",
    litAt: e.openAt - K["K-15"].litSec * SEC, openAt: e.openAt,
    closeAt: e.closeAt, own: face === "own", ate: e.ate,
    ...(e.first ? {first: true as const} : {}),
    ...(e.early ? {early: true as const} : {})};
}

/** 前の画面が読む席の数 */
const OLD_SEATS = 2;

/**
 * 前の画面が読む席（いま入れる店を頭から当て、残りは準備中にする）。
 * @param {Shop4[]} mine いま入れる店
 * @return {SeatView4[]} 席
 */
const seatsOf = (mine: readonly Shop4[]): SeatView4[] =>
  Array.from({length: OLD_SEATS}, (_, seat) => {
    const e = mine[seat];
    const d = e ? dishOf(e.dish) : null;
    return {seat, free: !!d, backAt: null, dish: d ? dishView(d) : null,
      at: d ? e.at : null};
  });

/**
 * **画面に返す美食家の欄**（正しい項目・種・まだ匂わせてもいない先の店は返さない）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {number} now いま
 * @return {GourmetView4} 形
 */
export function gourmetView(
  s: Life4,
  island: string,
  seed: string | undefined,
  now: number,
): GourmetView4 {
  const lv = gourmetLevel(s);
  const open = !!s.hobbies?.gourmet;
  const p = s.play?.gourmet;
  const here = open ? streetsOf4(island) : [];
  const past = Math.max(holdMs4(), K["K-15"].scentSec * SEC);
  const ahead = soonMs4() + BATCH4;
  const streets = here.map((st) => ({
    id: st.id,
    name: st.name,
    signs: castOf4(st).filter((d) => servable(d.id)).map((d): SignView4 => {
      const face = faceOf(s, d.id);
      return {at: shopAt4(d.id), face,
        dish: face === "new" ? null : {id: d.id, name: d.name}};
    }),
    seats: seatsOf(openNow4(s, island, seed, st, now)
      .filter((e) => owns4(s, e.dish))),
  }));
  return {
    open,
    level: lv,
    cap: starCapOf(lv),
    cost: staminaCost("dine"),
    canPay: canPay(s, "dine", now),
    editMin: editMs4(lv) / 60_000,
    sec: (p ? planOf(p).easy : firstMeal4(s)) ? 0 : K["K-34"].secPerQuestion,
    streets,
    shops: here.flatMap((st) => shopsOf4(s, island, seed, st, now - past,
      now + ahead)).map((e) => eatView(s, e)),
    dishes: streets.flatMap((st) => ownIn(s, st)),
    play: p ? playView(p) : null,
  };
}

/**
 * **次に読み直す時刻**: まだ返していない店が、匂わせ始める所（`soonMs4`）まで来たとき。返すのはそれより `BATCH4` だけ
 * 先までなので、続けて現れる店は1回の読み直しにまとまる。開く・閉まるは、返した時刻から画面が自分で見せる（そのたびに
 * 読むと、画面を開いたままの人が1時間に60回あまり読む）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string | undefined} seed 島の種
 * @param {number} now いま
 * @return {number[]} 時刻
 */
export function eatTimes4(
  s: Life4,
  island: string,
  seed: string | undefined,
  now: number,
): number[] {
  if (!s.hobbies?.gourmet) return [];
  const seen = now + soonMs4() + BATCH4;
  return streetsOf4(island).flatMap((st) =>
    shopsOf4(s, island, seed, st, seen, seen + CALL_AHEAD)
      .filter((e) => e.openAt >= seen).map((e) => e.openAt - soonMs4()));
}

/**
 * その通りに出る、持っている料理（`OwnDish4`）。
 * @param {Life4} s 書類
 * @param {object} st 画面に返す通り
 * @return {OwnDish4[]} 料理の表の順
 */
function ownIn(
  s: Life4,
  st: {id: string; name: string; seats: SeatView4[]},
): OwnDish4[] {
  return QUIZ_DISHES4
    .filter((d) => owns4(s, d.id) && streetOf(d)?.id === st.id &&
      servable(d.id))
    .map((d) => ({id: d.id, name: d.name, shop: d.shop, photo: d.photo,
      street: st.id, streetName: st.name, eaten: !!s.dex?.[`o:${d.id}`],
      seat: st.seats.find((x) => x.dish?.id === d.id)?.seat ?? null,
      backAt: null}));
}
