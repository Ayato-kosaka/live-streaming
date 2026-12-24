/**
 * 島のくらし Ver.4 の**スタミナ**（`docs/island-game-v4.md` 7章 V-D03-1〜V-D03-9。段3。#1764）。
 *
 * - 上限は島民レベル1で K-11、レベルが上がるごとに K-74 ずつ増える（V-D03-1。`cooldown.ts` の
 *   `staminaMax`）。レベルが上がった瞬間に満タンにはしない（`pinStamina`）。書類の `stamina` は
 *   「ある時点の値と、その時刻」だけを持ち、読むたびに K-13 で戻して上限で止める（V-D03-4・V-D06-3）
 * - **減るのは3つの行動だけ**（V-D03-2）: 力の要る採集（`shake`）・美食家の入店（`dine`）・
 *   名所写真家の撮影の機会（`photo`）。量は K-12。歩く・拾う・作る・食べる・旅・編集・売り買い・
 *   図鑑・ペットは使わない（V-D03-3）。足りないときは、その3つだけを `stamina` で断る（V-D03-5）
 * - 戻る道は、料理を食べる（K-14。V-D03-6）・島の休む場所で休む（K-75）・時間（K-13）の3つだけ。
 *   コイン・ジュエル・広告で戻さない（V-D03-8）。時間短縮も効かない（V-D06-6。ここの関数には進める量の
 *   引数が無い）
 * - **休む（V-D03-4・K-75）**: 休み始めた時刻（`rest.at`）だけを書き、休んでいるあいだは、時間の戻り
 *   （K-13）に K-75 の速さを**足して読む**（数値の試算 `doRest` と同じ足し算）。立つと（`restStop`）、
 *   読んだ値を `stamina` に書いて `rest` を消す。休むのは島にいるあいだだけなので、ほかの操作を
 *   受けたら、その前に立たせる（`parts/rest.ts` の `beforeOp`）。離れたまま戻らなかったときも、
 *   休んで戻る分は「K-75 の速さで 0 から上限まで戻る時間」で止める（休み続けた人より多く戻らない）
 *
 * ## あとの段がスタミナを使う形
 *
 * - **ミニゲームの1回（美食家の入店・名所写真家の撮影の機会）は `beginPaid`**。`play.ts` の
 *   `beginPlay` を包み、**新しい1回を作るときに1度だけ払う**。続きから戻ったとき・同じ操作の番号の
 *   2度目・取引の頭の片付けでは払わない（V-X08-4「スタミナは続きで重ねて使わない」）
 * - ミニゲームの無い行動（力の要る採集）は `payStamina`
 * - 料理を食べる操作（クッキングの段）は `eatGain` と `eatStamina`
 * - 操作の部品は、スタミナに触るなら `defineOp` に `stamina`（使う行動か `eat`）を書く。書いていない
 *   操作がスタミナを動かしたら、受け口（`engine.ts` の `act4`）が `staminaGuard` で断る。
 *   **スタミナの減る行動・戻る行動を、部品の書き忘れで増やさない**ため
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {
  meterAdd,
  meterNextAt,
  meterRead,
  meterUse,
  staminaRule,
  type Meter,
  type MeterRule,
} from "./cooldown";
import {K} from "./k.gen";
import {residentLevel} from "./level";
import {beginPlay, type Fresh, type PlaySlot} from "./play";
import {type Life4, type Play4} from "./shape";
import {type Why4} from "./why4";

/** スタミナを使う行動（V-D03-2。K-12 の鍵のうち、拾う採集を除く3つ） */
export type StaminaAct = "shake" | "dine" | "photo";
export const STAMINA_ACTS: readonly StaminaAct[] = ["shake", "dine", "photo"];

/**
 * 操作がスタミナに触る形（`engine.ts` の `OpDef4.stamina`）。使う行動か、料理を食べる（`eat`）。
 * 書いていない操作はスタミナを動かせない
 */
export type StaminaUse = StaminaAct | "eat";

/**
 * その行動で使うスタミナ（K-12）。
 * @param {StaminaAct} act 行動
 * @return {number} 量
 */
export function staminaCost(act: StaminaAct): number {
  return K["K-12"][act];
}

/**
 * その人のスタミナの決まり（上限は島民レベルで決まる。V-D03-1）。
 * @param {Life4} s 書類
 * @return {MeterRule} 決まり
 */
export function staminaRuleOf(s: Life4): MeterRule {
  return staminaRule(residentLevel(Number(s.residentXp) || 0));
}

/* ------------------------------------------------------- 休む（K-75） */

/**
 * 休み始めた時刻。
 * @param {Life4} s 書類
 * @return {number | null} 時刻（休んでいなければ null）
 */
export function restAt(s: Life4): number | null {
  const at = s.rest?.at;
  return typeof at === "number" && Number.isFinite(at) ? at : null;
}

/**
 * 休んで戻った分（K-75。時間の戻り K-13 の外に足す分。端数を含む）。休んだ時間は、K-75 の速さで
 * 0 から上限まで戻る時間で止める（離れたまま戻らなかった人が、休み続けた人より多く戻らない）。
 * @param {Life4} s 書類
 * @param {MeterRule} rule 決まり
 * @param {number} now いま
 * @return {number} 戻った分
 */
function restGain(s: Life4, rule: MeterRule, now: number): number {
  const at = restAt(s);
  if (at === null) return 0;
  const stepMs = K["K-75"].secPerPoint * 1000;
  const ms = Math.min(Math.max(0, now - at), rule.max * stepMs);
  return ms / stepMs;
}

/**
 * いまのスタミナの量（戻った分を足し、上限で止めた値。休んでいれば、休んで戻った分も足す）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {Meter} 量（`v` は整数。端数は `at` に持つ）
 */
function meterNow(s: Life4, now: number): Meter {
  const rule = staminaRuleOf(s);
  const gain = restGain(s, rule, now);
  return gain > 0 ? meterAdd(s.stamina, gain, rule, now) :
    meterRead(s.stamina, rule, now);
}

/**
 * いまのスタミナ（戻った分を足し、上限で止めた値。休んでいれば休んで戻った分も）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} スタミナ
 */
export function staminaNow(s: Life4, now: number): number {
  return meterNow(s, now).v;
}

/**
 * **休み始める**（島の休む場所。V-D03-4）。上限のときは断る（休んでも戻らない）。休んでいれば、
 * 始めた時刻を変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {number} now いま
 * @return {"full" | null} 断る理由（始めた・休み続けるなら null）
 */
export function restStart(s: Life4, now: number): "full" | null {
  if (restAt(s) !== null) return null;
  if (staminaNow(s, now) >= staminaRuleOf(s).max) return "full";
  s.rest = {at: now};
  return null;
}

/**
 * **立つ**（休むのをやめる）。休んで戻った分を `stamina` に書き、`rest` を消す。読んだ値は
 * 変わらない（休んでいるあいだも、読むときに足していたため）。休んでいなければ何もしない。
 * @param {Life4} s 書類（書き換える）
 * @param {number} now いま
 * @return {boolean} 休んでいたか
 */
export function restStop(s: Life4, now: number): boolean {
  if (restAt(s) === null) {
    if (s.rest !== undefined) delete s.rest;
    return false;
  }
  s.stamina = meterNow(s, now);
  delete s.rest;
  return true;
}

/**
 * **島民レベルが上がったときに、上がる前の上限で読んだ値を書いておく**（V-D03-1「レベルが上がった
 * 瞬間に満タンにはしない」）。上限で止まっていたあいだの時間を、新しい上限の分の戻りに数えない。
 * @param {Life4} s 書類（書き換える。島民経験値を足したあと）
 * @param {number} before 上がる前の島民レベル
 * @param {number} now いま
 */
export function pinStamina(s: Life4, before: number, now: number): void {
  if (residentLevel(Number(s.residentXp) || 0) <= before) return;
  const rule = staminaRule(before);
  const gain = restGain(s, rule, now);
  s.stamina = gain > 0 ? meterAdd(s.stamina, gain, rule, now) :
    meterRead(s.stamina, rule, now);
  if (restAt(s) !== null) s.rest = {at: now};
}

/**
 * その行動に足りるか。
 * @param {Life4} s 書類
 * @param {StaminaAct} act 行動
 * @param {number} now いま
 * @return {boolean} 足りるか
 */
export function canPay(s: Life4, act: StaminaAct, now: number): boolean {
  return staminaNow(s, now) >= staminaCost(act);
}

/**
 * **スタミナを使う**（力の要る採集など、ミニゲームの無い行動）。足りなければ何も変えずに false。
 * @param {Life4} s 書類（書き換える）
 * @param {StaminaAct} act 行動
 * @param {number} now いま
 * @return {boolean} 使えたか
 */
export function payStamina(s: Life4, act: StaminaAct, now: number): boolean {
  restStop(s, now);
  const m = meterUse(s.stamina, staminaCost(act), staminaRuleOf(s), now);
  if (!m) return false;
  s.stamina = m;
  return true;
}

/**
 * **ミニゲームの1回を、スタミナを払って始める**（美食家の入店・名所写真家の撮影の機会）。
 *
 * 同じ趣味の1回が残っていれば、それを返すだけで払わない（続きから再開。`resumed: true`）。
 * 新しい1回のときだけ、足りるかを見てから `make` を呼び、そのあとで1度だけ払う。足りなければ
 * `make` を呼ばずに `stamina` で断る（1日に始めた回数 K-63 も数えない）。払った量は1回の
 * `paid.stamina` に控える（画面に返さない）。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 趣味
 * @param {StaminaAct} act 払う行動（`dine`・`photo`）
 * @param {number} now いま
 * @param {Function} make 新しい1回の中身を作る（席・撮影の機会を使う）。断るなら理由の字
 * @return {{play: Play4, resumed: boolean} | {why: string}} 1回か、断る理由
 */
export function beginPaid<W extends Why4>(
  s: Life4,
  slot: PlaySlot,
  act: StaminaAct,
  now: number,
  make: () => Fresh | {why: W},
): {play: Play4; resumed: boolean} | {why: W | "quota" | "stamina"} {
  return beginPlay<W | "stamina">(s, slot, now, () => {
    if (!canPay(s, act, now)) return {why: "stamina"};
    const f = make();
    if ("why" in f) return f;
    payStamina(s, act, now);
    return {...f, paid: {...f.paid, stamina: staminaCost(act)}};
  });
}

/* ------------------------------------------------------- 食べて戻す */

/**
 * 料理を食べたときに戻る量（K-14。数値の試算の `eatRestore` と同じ式:
 * 材料の数 × `perIngredient` × 星の倍率）。
 * @param {number} ingredients 料理の材料の数
 * @param {number} star 星（1 から）
 * @return {number} 戻る量
 */
export function eatGain(ingredients: number, star: number): number {
  const e = K["K-14"];
  const mult = e.starMult[star - 1];
  if (!Number.isInteger(star) || typeof mult !== "number") {
    throw new Error(`知らない星: ${String(star)}`);
  }
  return e.perIngredient * Math.max(0, ingredients) * mult;
}

/**
 * **料理を食べてスタミナを戻す**（V-D03-6）。上限のときは断り（false。料理を無駄にしない）、
 * 上限を超えては戻らない。料理を持ち物から外すのは呼ぶ側（クッキングの段）。
 * @param {Life4} s 書類（書き換える）
 * @param {number} gain 戻る量（`eatGain`）
 * @param {number} now いま
 * @return {boolean} 食べられたか
 */
export function eatStamina(s: Life4, gain: number, now: number): boolean {
  restStop(s, now);
  const rule = staminaRuleOf(s);
  if (meterRead(s.stamina, rule, now).v >= rule.max) return false;
  s.stamina = meterAdd(s.stamina, gain, rule, now);
  return true;
}

/* ------------------------------------------------------- 受け口の見張り */

/** 比べるときの幅（スタミナの1つより十分小さい） */
const EPS = 1e-6;

/**
 * 操作のあとでスタミナが動いた分が、操作の書いた `stamina` で許されるか（V-D03-2・V-D03-3・V-D03-8）。
 * - 減ったなら、書いた行動の K-12 ちょうどでなければ断る
 * - 増えたなら、`eat` を書いた操作でなければ断る
 * @param {StaminaUse | undefined} use 操作が書いた形
 * @param {Life4} before 操作の前の書類
 * @param {Life4} after 操作のあとの書類
 * @param {number} now いま
 * @return {Why4 | null} 断る理由（許されるなら null）
 */
export function staminaGuard(
  use: StaminaUse | undefined,
  before: Life4,
  after: Life4,
  now: number,
): Why4 | null {
  const d = staminaNow(after, now) - staminaNow(before, now);
  /* 食べた端数（K-14 の倍率）を持つ値の引き算は、浮動小数の誤差が出るので幅を持たせて比べる */
  if (Math.abs(d) < EPS) return null;
  if (d > 0) return use === "eat" ? null : "stamina-guard";
  if (use && use !== "eat" && Math.abs(-d - staminaCost(use)) < EPS) {
    return null;
  }
  return "stamina-guard";
}

/** 画面に返すスタミナ */
export type StaminaView = {
  /** いまの値（端数は切り捨てて見せる。休んでいれば、休んで戻った分を含む） */
  v: number;
  max: number;
  /** 次の1つが戻る時刻（上限なら null。休んでいれば、休む速さを足した時刻） */
  nextAt: number | null;
  /** 休み始めた時刻（休んでいなければ null） */
  restAt: number | null;
};

/**
 * 画面に返す形。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {StaminaView} 形
 */
export function staminaView(s: Life4, now: number): StaminaView {
  const rule = staminaRuleOf(s);
  const at = restAt(s);
  const m = meterNow(s, now);
  let nextAt = meterNextAt(m, rule, now);
  if (at !== null && nextAt !== null) {
    /* 休んでいるあいだは、時間の戻りと休む戻りを足した速さで、次の1つまでの残り（1 − 端数）を割る */
    const perMs = 1 / rule.stepMs + 1 / (K["K-75"].secPerPoint * 1000);
    const frac = Math.min(1, Math.max(0, (now - m.at) / rule.stepMs));
    nextAt = now + Math.ceil((1 - frac) / perMs);
  }
  return {v: Math.floor(m.v), max: rule.max, nextAt, restAt: at};
}
