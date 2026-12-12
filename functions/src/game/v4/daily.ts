/**
 * 島のくらし Ver.4 の**任意のデイリー**（`docs/island-game-v4.md` 5.4 V-G02-1〜V-G02-8・
 * `docs/island-game-v4-migration.md` 1.7 VM-11）。
 *
 * - その日の最初の取引（読み出しを含む）で、日付と本人の uid とそのときの状態だけから
 *   **決定的に**作り、同じ取引で `daily` を書き換える。同じ日の2度目からは作らない。
 *   前の日の依頼は残さない（持ち越さない。V-G02-3）。毎晩の一括の処理は置かない
 * - 件数は K-05、型ごとの量の幅は K-07。**1件は K-07 の `maxMin` 分以内、合計は
 *   `totalMaxMin` 分以内**に収める（V-G02-5 の「長い拘束」を求めない）
 * - 出すのは、そのときの状態で達成できる型だけ（開いている趣味・建っている名所・迎えた
 *   ペット・持っているレシピ）。足りなければ基本採集で埋める（V-G02-5）
 * - 進みは、その日のデイリーを作ったあとの行動だけを数える。1つの行動は、条件に合う依頼の
 *   並びの上の1件にだけ数える。達成した行動の取引の中で報酬（K-06）を付け、受け取りの
 *   ボタンを置かない（V-G02-4）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {day4} from "./day";
import {K} from "./k.gen";
import {type World4} from "./level";
import {type DailyTask4, type Life4} from "./shape";

/** 依頼の型（V-G02-6。K-07 の鍵） */
export type DailyType = keyof typeof K["K-07"]["types"];

/** 依頼の中身の種類（型と対象。基本採集は「拾う」と「揺する・掘る」の2つ） */
export type Kind = {type: DailyType; target: string | null};

/** 種類の並び（出す順は日と人で混ぜる） */
export const KINDS: readonly Kind[] = [
  {type: "gather", target: "pick"},
  {type: "gather", target: "shake"},
  {type: "trip", target: null},
  {type: "cook", target: null},
  {type: "dine", target: null},
  {type: "photo", target: null},
  {type: "edit", target: null},
  {type: "pet", target: null},
];

/**
 * 行動 → 依頼の種類（V-G02-4）。旅と編集は受け取ったときの行動として数える。
 * 料理は成功した調理、撮影は写真を得た撮影（行動を出す側が、そのときだけ出す）
 */
export const EV_TO_KIND: Readonly<Record<string, Kind>> = {
  pick: {type: "gather", target: "pick"},
  shake: {type: "gather", target: "shake"},
  receiveTrip: {type: "trip", target: null},
  cook: {type: "cook", target: null},
  dine: {type: "dine", target: null},
  photo: {type: "photo", target: null},
  receiveEdit: {type: "edit", target: null},
  petCare: {type: "pet", target: null},
};

/* ------------------------------------------------------- 見積もり */

/**
 * 1回の行動にかかる秒の見積もりのうち、K に無いもの。**数値の試算の前提**
 * （`tools/game/v4sim/sim.mjs` の `ASSUME`。数値の仕様 3-5「操作の秒と中身の量は仮の値」）の写しで、
 * バランスの値ではない。ずれると `game_v4_level_selftest.mjs` の「見積もり」が落ちる
 */
export const OP_SEC = {
  walkPick: 12,
  actPick: 3,
  walkStove: 10,
  walkStreet: 15,
  walkDeck: 15,
  shotSec: 12,
  admin: 5,
  dispatch: 10,
  petCare: 10,
} as const;

/**
 * その種類の1回にかかる秒（数値の仕様 BAL-30 と同じ式）。
 * @param {Kind} kind 種類
 * @return {number} 秒
 */
export function unitSec(kind: Kind): number {
  const pick = OP_SEC.walkPick + OP_SEC.actPick;
  const photo = OP_SEC.walkDeck + 3 * OP_SEC.shotSec;
  const k27 = K["K-27"];
  const k34 = K["K-34"];
  switch (kind.type) {
  case "gather":
    return pick;
  case "trip":
    return OP_SEC.dispatch;
  case "cook":
    return OP_SEC.walkStove + k27.baseSec +
      k27.secPerSignal * k27.signalsByTier[0] + 3 * pick;
  case "dine":
    return OP_SEC.walkStreet + k34.questions * k34.secPerQuestion;
  case "photo":
    return photo / K["K-40"].hitBase;
  case "edit":
    return OP_SEC.admin + photo;
  default:
    return OP_SEC.petCare;
  }
}

/**
 * 依頼1件にかかる分。
 * @param {Kind} kind 種類
 * @param {number} need 量
 * @return {number} 分
 */
export function taskMin(kind: Kind, need: number): number {
  return (need * unitSec(kind)) / 60;
}

/* ------------------------------------------------------- 出してよい条件 */

/**
 * 基本採集で同時に出ているポイントの数（K-08。1回で回れる量の上限）。
 * @param {string | null} target `pick` か `shake`
 * @return {number} 数
 */
export function spotsOf(target: string | null): number {
  const g = K["K-08"];
  const all = target === "shake" ? g.shakeSpots : g.pickSpots;
  return Math.max(1, Math.round(all * g.activeShare));
}

/**
 * 量の幅（K-07）。基本採集は同時に出ているポイントの数で頭を抑える。
 * @param {Kind} kind 種類
 * @return {[number, number]} 少ない・多い
 */
export function rangeOf(kind: Kind): [number, number] {
  const t = K["K-07"].types as Readonly<Record<string, readonly number[]>>;
  const [lo, hi] = t[kind.type];
  const top = kind.type === "gather" ? Math.min(hi, spotsOf(kind.target)) : hi;
  return [lo, Math.max(lo, top)];
}

/**
 * その種類の依頼を、いまの状態の人に出してよいか（V-G02-5）。
 * @param {Kind} kind 種類
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {boolean} 出してよいか
 */
export function kindOk(kind: Kind, s: Life4, world: World4): boolean {
  const h = s.hobbies ?? {};
  const [lo] = rangeOf(kind);
  if (kind.type === "gather" && lo > spotsOf(kind.target)) return false;
  if (taskMin(kind, lo) > K["K-07"].maxMin) return false;
  switch (kind.type) {
  case "gather":
    return true;
  case "trip":
    return !!h.travel;
  case "cook":
    return !!h.cook && Array.isArray(s.recipes) && s.recipes.length > 0;
  case "dine":
    return !!h.gourmet;
  case "photo":
    return !!h.photo && world.landmarks > 0;
  case "edit":
    return !!h.gourmet || (!!h.photo && world.landmarks > 0);
  default:
    return !!h.pet && Array.isArray(s.pets) && s.pets.length > 0;
  }
}

/* ------------------------------------------------------- 作る */

/**
 * 字から 32 ビットの種（FNV-1a）。
 * @param {string} str 字
 * @return {number} 種
 */
export function seedOf(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * 種から引く乱数（mulberry32。同じ種なら同じ並び）。
 * @param {number} seed 種
 * @return {Function} 0 以上 1 未満を返す関数
 */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** その日のデイリー（表1-8） */
export type Daily4 = {day: string; at: number; tasks: DailyTask4[]};

/**
 * **その日のデイリーを作る**（決定的。同じ日・同じ人・同じ状態なら同じ中身）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {Daily4} デイリー
 */
export function makeDaily(
  s: Life4,
  world: World4,
  uid: string,
  now: number,
): Daily4 {
  const day = day4(now);
  const r = rng(seedOf(`${day}:${uid}`));
  const count = Math.max(0, Math.floor(K["K-05"]));
  const D = K["K-07"];
  const pool = KINDS.filter((k) => kindOk(k, s, world)).slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const gatherKinds = KINDS.filter((k) => k.type === "gather");
  const picks: Kind[] = pool.slice(0, count);
  for (let i = 0; picks.length < count; i++) {
    picks.push(gatherKinds[i % gatherKinds.length]);
  }
  const rows = picks.map((kind) => {
    const [lo, hi] = rangeOf(kind);
    let need = lo + Math.floor(r() * (hi - lo + 1));
    while (need > lo && taskMin(kind, need) > D.maxMin) need -= 1;
    return {kind, need};
  });
  const total = () => rows.reduce((a, x) => a + taskMin(x.kind, x.need), 0);
  for (let guard = 0; total() > D.totalMaxMin && guard < 1000; guard++) {
    const longest = rows.reduce((a, x) =>
      taskMin(x.kind, x.need) > taskMin(a.kind, a.need) ? x : a);
    const [lo] = rangeOf(longest.kind);
    if (longest.need > lo) {
      longest.need -= 1;
    } else if (longest.kind.type !== "gather") {
      longest.kind = gatherKinds[0];
      longest.need = rangeOf(gatherKinds[0])[0];
    } else {
      break;
    }
  }
  const tasks: DailyTask4[] = rows.map((x, i) => ({
    id: `${day}-${i}`,
    type: x.kind.type,
    target: x.kind.target,
    need: x.need,
    n: 0,
    done: null,
    op: null,
  }));
  return {day, at: now, tasks};
}

/**
 * 今日のデイリーが無ければ作る（その日の最初の取引だけ。VM-11）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {boolean} 作ったか
 */
export function ensureDaily(
  s: Life4,
  world: World4,
  uid: string,
  now: number,
): boolean {
  if (s.daily && s.daily.day === day4(now)) return false;
  s.daily = makeDaily(s, world, uid, now);
  return true;
}

/**
 * 行動を1つ、今日のデイリーの進みに数える（条件に合う、まだ終えていない依頼の並びの上の
 * 1件だけ）。その行動で終えた依頼を返す（報酬は呼ぶ側が同じ取引で付ける）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} ev 行動
 * @param {string} op 操作の番号（終えた依頼に控える）
 * @param {number} now いま
 * @return {DailyTask4 | null} 終えた依頼
 */
export function dailyHit(
  s: Life4,
  ev: string,
  op: string,
  now: number,
): DailyTask4 | null {
  const kind = EV_TO_KIND[ev];
  if (!kind || !s.daily || s.daily.day !== day4(now)) return null;
  const t = s.daily.tasks.find((x) => x.done === null &&
    x.type === kind.type && (x.target ?? null) === kind.target);
  if (!t) return null;
  t.n = Math.min(t.need, t.n + 1);
  if (t.n < t.need) return null;
  t.done = now;
  t.op = op;
  return t;
}
