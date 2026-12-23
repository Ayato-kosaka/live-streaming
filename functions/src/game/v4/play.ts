/**
 * 島のくらし Ver.4 の**ミニゲームの1回を段ごとに保存する**共通の部品
 * （`docs/island-game-v4.md` V-X08-1〜V-X08-4・
 * `docs/island-game-v4-migration.md` 1.6 VM-9・VM-10）。
 *
 * 1回は「始める」「段を送る」「終える」の3つの操作で組み、どれも1操作1取引（G-92）。
 *
 * - **始める**: 同じ置き場の1回が残っていれば、それを返すだけ（続きから再開。引き直さない・
 *   材料や席を重ねて使わない・始めた回数に数えない）。無ければ、その日に始めた回数（K-63）を
 *   見てから、呼ぶ側の `make` に中身を作らせて置く。`make` が材料・席・撮影の機会・スタミナを
 *   使うのは、この新しい1回のときだけ
 * - **段を送る**: 判定の済んだ段は保つ（同じ段をもう一度送っても、前の判定を返すだけで書き換えない）。
 *   段は順に1つずつ
 * - **時間の限りのある段**（調理の合図）が出ていたあいだに離れたときは、出したことを取り消して（`pullShown`・
 *   取引の頭の `settlePlay`）、戻ってから出し直す。時間の限りの無い段は、戻るまで時間を進めない
 * - **終える**: 1回を外して返す。星・持ち物・経験値・デイリーの進みは、呼ぶ側が同じ取引で付ける
 * - 画面に返すのは番号・始めた時刻・判定の済んだ段と、いま出す段の中身だけ。種（`seed`）・
 *   使ったものの控え（`paid`）・正しい項目は返さない（`publicPlay`）
 *
 * 中身（合図の並び・問いと選択肢・撮る対象）の作り方と判定は、段ごとの操作の部品が持つ。
 * ここは形と順番だけを持つ（3〜7段の担当が、中身の関数を渡すだけで使える）。
 *
 * **1回の置き場**（`PlaySlot`）は、美食家・名所写真家は趣味ごとに1つ（`play.gourmet`・`play.photo`）、
 * クッキングはコンロごとに1つ（`play.cook.<コンロの番号>`。V-C03-8・表1-7）。どの関数も置き場の名前を
 * 受け取り、同じ置き場の1回だけを見る（空いているコンロでは、別のコンロの1品と関係なく始められる）。
 */

import {bumpDay, todayCount} from "./day";
import {K} from "./k.gen";
import {type Life4, type Play4} from "./shape";
import {type Why4} from "./why4";

/** ミニゲームを持つ趣味（`play` の鍵） */
export type PlayHobby = "cook" | "gourmet" | "photo";
export const PLAY_SLOTS: readonly PlayHobby[] = ["cook", "gourmet", "photo"];

/** コンロ1台の置き場（`play.cook.<コンロの番号>`。番号は1から） */
export type StoveSlot = `cook.${number}`;

/** 1回の置き場（美食家・名所写真家は趣味ごと、クッキングはコンロごと） */
export type PlaySlot = "gourmet" | "photo" | StoveSlot;

/**
 * コンロの番号の置き場。
 * @param {number} no コンロの番号（1から）
 * @return {StoveSlot} 置き場
 */
export function stoveSlot(no: number): StoveSlot {
  return `cook.${no}`;
}

/**
 * コンロの1回を並べた入れ物から、コンロの番号の鍵だけを残す（前の形の `play.cook` の欄を持ち越さない）。
 * @param {unknown} row 入れ物
 * @return {Record<string, Play4>} 番号 → 1回
 */
export function stoveRow(row: unknown): Record<string, Play4> {
  const out: Record<string, Play4> = {};
  if (typeof row !== "object" || row === null) return out;
  for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
    if (/^[1-9]\d*$/.test(k) && typeof v === "object" && v !== null) {
      out[k] = v as Play4;
    }
  }
  return out;
}

/**
 * 置き場の1回を読む。
 * @param {Life4} s 書類
 * @param {PlaySlot} slot 置き場
 * @return {Play4 | undefined} 1回
 */
export function playAt(s: Life4, slot: PlaySlot): Play4 | undefined {
  const m = /^cook\.(\d+)$/.exec(slot);
  if (m) return stoveRow(s.play?.cook)[m[1]];
  return (s.play as Record<string, Play4 | undefined> | undefined)?.[slot];
}

/**
 * 置き場に1回を置く・外す（`null`）。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @param {Play4 | null} p 1回
 */
function putPlay(s: Life4, slot: PlaySlot, p: Play4 | null): void {
  const m = /^cook\.(\d+)$/.exec(slot);
  if (m) {
    const row = stoveRow(s.play?.cook);
    if (p) row[m[1]] = p;
    else delete row[m[1]];
    s.play = {...s.play, cook: row};
    return;
  }
  const rest = {...s.play} as Record<string, Play4 | undefined>;
  if (p) rest[slot] = p;
  else delete rest[slot];
  s.play = rest as Life4["play"];
}

/** 1段の控え（表1-7 の `steps`） */
export type PlayStep = Play4["steps"][number];

/** 新しい1回の中身（`make` が返す） */
export type Fresh = {
  /** 1回の番号（操作の番号から） */
  id: string;
  /** 乱数のもと。**画面に返さない** */
  seed: number;
  /** 始めたときに決めた中身 */
  plan: Record<string, unknown>;
  /** 使ったものの控え。返さない */
  paid: Record<string, unknown>;
};

/**
 * その日にあと何回始められるか（K-63。機械の連打の歯止めで、人は届かない。V-X08-7）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} 残り
 */
export function playsLeft(s: Life4, now: number): number {
  return Math.max(0, K["K-63"] - todayCount(s.playDay, now));
}

/**
 * **1回を始める。** 残っている1回があれば、それを返す（`make` を呼ばない）。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @param {number} now いま
 * @param {Function} make 新しい1回の中身を作る（材料などを使う）。断るなら理由の字
 * @return {{play: Play4, resumed: boolean} | {why: string}} 1回か、断る理由
 */
export function beginPlay<W extends Why4>(
  s: Life4,
  slot: PlaySlot,
  now: number,
  make: () => Fresh | {why: W},
): {play: Play4; resumed: boolean} | {why: W | "quota"} {
  const cur = playAt(s, slot);
  if (cur) return {play: cur, resumed: true};
  if (playsLeft(s, now) <= 0) return {why: "quota"};
  const f = make();
  if ("why" in f) return f;
  const play: Play4 = {id: f.id, startedAt: now, seed: f.seed, plan: f.plan,
    steps: [], shownAt: null, paid: f.paid};
  putPlay(s, slot, play);
  s.playDay = bumpDay(s.playDay, now);
  return {play, resumed: false};
}

/**
 * 時間の限りのある段を出した時刻を控える（出したときにだけ呼ぶ）。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @param {number} now いま
 */
export function markShown(s: Life4, slot: PlaySlot, now: number): void {
  const p = playAt(s, slot);
  if (!p) return;
  if (p.shownAt === null) p.shownAt = now;
  p.called = p.steps.length;
}

/**
 * **出ている段を引っ込める**（離れた・ほかの端末で開いた。V-X08-4）。判定の済んだ段はそのまま、いちど出したこと
 * （`called`）も残す。遅れて届いた入力を、そのあとでも見分けるため。
 * @param {Play4} p 1回（書き換える）
 * @return {boolean} 引っ込めたか
 */
export function pullShown(p: Play4): boolean {
  if (p.shownAt === null) return false;
  p.shownAt = null;
  return true;
}

/**
 * **取引の頭で呼ぶ。** 時間の限りのある段が出ていて、締め切りを過ぎても画面が何も言ってこなければ、見ていない
 * とみなして引っ込める（VM-10）。締め切りを持たない段（`deadline` が null を返す）は触らない。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @param {number} now いま
 * @param {Function} deadline 出した時刻からの締め切り（無ければ null）
 * @return {boolean} 引っ込めたか
 */
export function settlePlay(
  s: Life4,
  slot: PlaySlot,
  now: number,
  deadline: (plan: Play4["plan"], i: number, shownAt: number) => number | null,
): boolean {
  const p = playAt(s, slot);
  if (!p || p.shownAt === null) return false;
  const due = deadline(p.plan, p.steps.length, p.shownAt);
  return due !== null && now > due && pullShown(p);
}

/** 段を送った結果 */
export type StepOut =
  | {step: PlayStep; already: boolean}
  | {why: "no-play" | "bad-request"};

/**
 * **段を1つ送る。** 判定の済んだ段は書き換えずに前の判定を返す。段は順に1つずつ。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @param {number} i 段の番号
 * @param {unknown} input 入力
 * @param {number} now いま
 * @param {number} total 段の数
 * @param {Function} judge 判定（形の違う入力は null）
 * @return {StepOut} 結果
 */
export function stepPlay(
  s: Life4,
  slot: PlaySlot,
  i: number,
  input: unknown,
  now: number,
  total: number,
  judge: (plan: Play4["plan"], i: number, input: unknown) => string | null,
): StepOut {
  const p = playAt(s, slot);
  if (!p) return {why: "no-play"};
  if (!Number.isInteger(i) || i < 0) return {why: "bad-request"};
  if (i < p.steps.length) return {step: p.steps[i], already: true};
  if (i !== p.steps.length || i >= total) return {why: "bad-request"};
  const j = judge(p.plan, i, input);
  if (j === null) return {why: "bad-request"};
  const step: PlayStep = {i, input, judge: j, at: now};
  p.steps = [...p.steps, step];
  p.shownAt = null;
  return {step, already: false};
}

/**
 * **1回を終える**（外して返す）。残っていなければ null。
 * @param {Life4} s 書類（書き換える）
 * @param {PlaySlot} slot 置き場
 * @return {Play4 | null} 終えた1回
 */
export function endPlay(s: Life4, slot: PlaySlot): Play4 | null {
  const p = playAt(s, slot);
  if (!p) return null;
  putPlay(s, slot, null);
  return p;
}

/** 画面に返す1回（種・控え・正しい項目を含めない） */
export type PublicPlay = {
  id: string;
  startedAt: number;
  steps: {i: number; judge: string}[];
  /** いま出す段の中身（`reveal` が選んだものだけ。全部済んでいれば null） */
  next: unknown;
};

/**
 * 画面に返す形にする。
 * @param {Play4} p 1回
 * @param {number} total 段の数
 * @param {Function} reveal 段の中身のうち、出してよいもの
 * @return {PublicPlay} 画面に返す1回
 */
export function publicPlay(
  p: Play4,
  total: number,
  reveal: (plan: Play4["plan"], i: number) => unknown,
): PublicPlay {
  const i = p.steps.length;
  return {
    id: p.id,
    startedAt: p.startedAt,
    steps: p.steps.map((x) => ({i: x.i, judge: x.judge})),
    next: i < total ? reveal(p.plan, i) : null,
  };
}
