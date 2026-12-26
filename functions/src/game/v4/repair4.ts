/**
 * **書類の入れ物の、中の1件ずつを検めて直す。**（取引の頭。`engine.ts` の `fill4` の終わり）
 *
 * `fill4` がそろえるのは欄の有る無しと種類だけで、中の1件が壊れていると、読む側がそのまま落ちた
 * （`edit.done` の中の null 1つで、その人は何も開けなくなる。2026-12-23 の総点検）。
 *
 * - **壊れた値はここで直す。** 読めない1件は捨て、欠けた中身は、遊ぶ人が損をしない側で埋める（帰る時刻の無い旅は「もう
 *   着いている」）。読める値は変えない
 * - **品の表に無い番号は、書類に残す**（表に戻ったときに、そのまま使える）。画面に返さないのは、欄を組む側
 *   （`studio.ts` の `shownEdit4`・`story.ts` の `startedKnown4`）。遊んでいる途中の1回だけは、
 *   続けられないので終わらせ、使ったものを返す（`settlePlays4`）
 */

import {addItem4, localOf} from "./bag";
import {recipe4, planOf as cookPlan} from "./cook";
import {meterAdd} from "./cooldown";
import {dishOf} from "./gourmet";
import {landmarkOf} from "./photo";
import {isObj, type Life4, type Play4} from "./shape";
import {staminaRuleOf} from "./stamina";

type Box = Record<string, unknown>;

/** 直した数を返す直し方（入れ物を書き換える）か、ここで直さない理由 */
type Fix4 = ((box: never, s: Life4, now: number) => number) | {keep: string};

/** 書類の欄のうち、入れ物（中に何件も持つもの） */
export type BoxKey4 = {[K in keyof Life4]-?:
  NonNullable<Life4[K]> extends string | number ? never : K}[keyof Life4];

const num = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

/**
 * 入れ物から、読めない1件を捨てる。
 * @param {Box} box 入れ物（書き換える）
 * @param {Function} ok 読めるか
 * @return {number} 捨てた数
 */
function only(box: Box, ok: (v: unknown) => boolean): number {
  const bad = Object.keys(box).filter((k) => !ok(box[k]));
  for (const k of bad) delete box[k];
  return bad.length;
}

/**
 * 並びから、読めない1件を捨てる。
 * @param {unknown[]} list 並び（書き換える）
 * @param {Function} ok 読めるか
 * @return {number} 捨てた数
 */
function pick(list: unknown[], ok: (v: unknown) => boolean): number {
  const good = list.filter(ok);
  const n = list.length - good.length;
  if (n) list.splice(0, list.length, ...good);
  return n;
}

/**
 * 欠けた・種類の違う欄を埋める。
 * @param {Box} o 1件（書き換える）
 * @param {Array} want 欄ごとの、読めるかと埋める値
 * @return {number} 埋めた数
 */
function put(o: Box,
  want: Record<string, [(v: unknown) => boolean, () => unknown]>): number {
  let n = 0;
  for (const [k, [ok, make]] of Object.entries(want)) {
    if (ok(o[k])) continue;
    o[k] = make();
    n++;
  }
  return n;
}

const str = (v: unknown): v is string => typeof v === "string";
const nums = (box: Box) => only(box, num);
const strs = (list: unknown[]) => pick(list, str);
// 品の鍵を持つ1件か（編集所の列・枠・できた分）
const keyed = (v: unknown): boolean => isObj(v) && str(v.key);
const earlyOk = (v: unknown): boolean => isObj(v) && str(v.id) &&
  str(v.street) && num(v.openAt) && num(v.closeAt);
const isText = (v: unknown): boolean => (v ?? null) === null || str(v);
/**
 * 中の入れ物を1件ずつ見る。
 * @param {Box} box 入れ物
 * @param {Function} f 1件の直し方
 * @return {number} 直した数
 */
const each = (box: Box, f: (v: Box, k: string) => number): number =>
  Object.entries(box).reduce((n, [k, v]) => n + f(v as Box, k), 0);

/**
 * **入れ物の欄ごとの直し方。** 書類に入れ物の欄を足すと、ここに書くまで型検査が通らない。
 * `keep` は、ここで直さない欄と理由
 */
export const EACH4 = {
  ops: (b: unknown[]) => pick(b, (v) => isObj(v) && str(v.op)),
  legacy: {keep: "前の版の控え。読むのは移行の道具だけ"},
  pre: {keep: "前の版の控え。読むのは移行の道具だけ"},
  xp: {keep: "5つの決まった欄。`fill4` がそろえる"},
  hobbies: (b: Box, s: Life4) => only(b, isObj) +
    each(b, (h) => put(h, {at: [num, () => s.made]})),
  recipes: strs,
  /* 載った時刻が読めなくても、載ったことは残す */
  dex: (b: Box, s: Life4) => {
    const bad = Object.keys(b).filter((k) => !num(b[k]));
    for (const k of bad) b[k] = s.made;
    return bad.length;
  },
  best: nums,
  fails: nums,
  seen: strs,
  cooked: nums,
  wear: {keep: "決まった欄。`fill4` がそろえる"},
  pets: strs,
  /* 世話と芸の欄は、迎えただけの子には無い（無いことは壊れではない） */
  petState: (b: Box) => only(b, isObj) + each(b, (p) =>
    ["care", "tricks"].reduce((n, k) => {
      if (p[k] === undefined) return n;
      if (isObj(p[k])) return n + nums(p[k] as Box);
      delete p[k];
      return n + 1;
    }, 0)),
  rares: nums,
  decks: (b: Box) => only(b, (v) => isObj(v) && num(v.seed) && num(v.drawn) &&
    num(v.count)),
  intro: (b: {done: Box; seen: Box}) => nums(b.done) + nums(b.seen),
  story: (b: {done: Box; items?: unknown}) => {
    if (b.items === undefined) return nums(b.done);
    if (Array.isArray(b.items)) return nums(b.done) + strs(b.items);
    delete b.items;
    return nums(b.done) + 1;
  },
  bag: nums,
  bagAt: nums,
  stamina: {keep: "決まった欄。`fill4` がそろえる"},
  rest: (b: unknown, s: Life4) => {
    if (isObj(b) && num(b.at)) return 0;
    delete s.rest;
    return 1;
  },
  trips: (b: Box, _s: Life4, now: number) => only(b, isObj) + each(b, (t) =>
    put(t, {
      /* 帰る時刻が読めない旅は、もう着いていることにする（待たせ続けない） */
      endsAt: [num, () => now],
      startedAt: [num, () => Math.min(now, Number(t.endsAt) || now)],
      city: [isText, () => null],
      ride: [isText, () => null],
      haul: [isObj, () => ({items: {}, coins: 0})],
      rare: [isText, () => null],
      xp: [(v) => v === undefined || num(v), () => 0],
      buff: [isText, () => null],
    }) + put(t.haul as Box, {
      items: [isObj, () => ({})],
      coins: [num, () => 0],
    }) +
    nums((t.haul as {items: Box}).items)),
  edit: (b: Life4["edit"], _s: Life4, now: number) =>
    pick(b.queue, keyed) + pick(b.done, keyed) +
    only(b.lanes as unknown as Box, keyed) +
    each(b.lanes as unknown as Box, (l) => put(l, {
      endsAt: [num, () => now], startedAt: [num, () => Number(l.endsAt)],
    })),
  buffs: (b: Box) => only(b, isObj) + each(b, (x) => put(x, {
    at: [num, () => 0], left: [num, () => 0], trip: [isText, () => null]}) +
    /* 早く来た1軒の控えが読めなければ、まだ使っていないことにする（回数は、入ったときにしか減らない） */
    (x.early === undefined || earlyOk(x.early) ? 0 :
      Number(delete x.early))),
  play: {keep: "品の表も見るので、`settlePlays4` が片づける"},
  local: (b: Box) => only(b, isObj) + each(b, (l) =>
    put(l, {points: [isObj, () => ({})], seats: [isObj, () => ({})],
      shots: [isObj, () => ({})]}) +
    nums(l.points as Box) + nums(l.shots as Box) +
    only(l.seats as Box, Array.isArray) +
    (isObj(l.ate) ? nums(l.ate) :
      l.ate === undefined ? 0 : Number(delete l.ate)) +
    (isObj(l.spots) ? nums(l.spots) : 0) +
    (isObj(l.seatDish) ? only(l.seatDish, Array.isArray) : 0) +
    /* 読めない影は、次に塔を開いたときに引き直す */
    (isObj(l.shade) ? only(l.shade, (v) => isObj(v) && str(v.lm) &&
      num(v.n)) : 0)),
  /* 1件でも読めなければ、今日のデイリーを組み直す（`ensureDaily`） */
  daily: (b: unknown, s: Life4) => {
    if (!isObj(b) || !Array.isArray(b.tasks) || !b.tasks.every(isObj)) {
      delete s.daily;
      return 1;
    }
    /* 出した対象の控えと、替えた時刻は、読めない分だけを捨てる（今日の依頼は残す） */
    let n = 0;
    if (b.recent !== undefined && !Array.isArray(b.recent)) {
      delete b.recent;
      n++;
    }
    n += pick((b.recent ?? []) as unknown[], (v) => isObj(v) &&
      str(v.on) && str(v.day));
    if (b.swapped !== undefined && !num(b.swapped)) {
      delete b.swapped;
      n++;
    }
    return n;
  },
  met: (b: unknown, s: Life4) => {
    if (isObj(b)) return nums(b);
    delete s.met;
    return 1;
  },
  quizRecent: (b: unknown, s: Life4) => {
    if (isObj(b)) return only(b, Array.isArray);
    delete s.quizRecent;
    return 1;
  },
  /* 名所ごとの、撮った光（読めない名所の分だけを捨てる） */
  lights: (b: unknown, s: Life4) => {
    if (isObj(b)) return only(b, Array.isArray);
    delete s.lights;
    return 1;
  },
  playDay: (b: unknown, s: Life4) => {
    if (isObj(b) && str(b.day) && num(b.n)) return 0;
    delete s.playDay;
    return 1;
  },
  stall: {keep: "決まった欄。`fill4` がそろえる"},
  ads: {keep: "広告の部品が、読むときに検める（`boost.ts`）"},
  adTicket: {keep: "広告の部品が、読むときに検める（`boost.ts`）"},
} as const satisfies Record<BoxKey4, Fix4>;

/**
 * 入れ物の欄の中を、全部検めて直す（欄の有る無しと種類は `fill4` が先にそろえてある）。
 * @param {Life4} s 書類の写し（書き換える）
 * @param {number} now いま
 * @return {number} 直した数
 */
export function repair4(s: Life4, now: number): number {
  let n = 0;
  for (const [k, fix] of Object.entries(EACH4)) {
    const box = (s as unknown as Box)[k];
    if (typeof fix !== "function" || box === undefined) continue;
    n += (fix as (b: unknown, s: Life4, now: number) => number)(box, s, now);
  }
  return n;
}

/* ======================================================= 遊んでいる途中 */

// 1回の形として読めるか（段の並びと中身がある）
const playOk = (p: unknown): p is Play4 => isObj(p) && str(p.id) &&
  num(p.startedAt) && isObj(p.plan) && Array.isArray(p.steps) &&
  p.steps.every(isObj);

/** 続けられるか（中身が読めて、品の表に在る）。遊びを足すと、書くまで型検査が通らない */
const GOES4 = {
  cook: (p: Play4) => recipe4(String(cookPlan(p)?.recipe)) !== null,
  gourmet: (p: Play4) => dishOf(String(p.plan.dish)) !== null,
  photo: (p: Play4) => landmarkOf(String(p.plan.lm)) !== null,
} satisfies Record<keyof Life4["play"], (p: Play4) => boolean>;

/**
 * 続けられない1回で使ったものを返す（食材・元気・店の1軒・撮れる回数）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 島
 * @param {unknown} p 1回
 * @param {number} now いま
 */
function giveBack(s: Life4, island: string, p: unknown, now: number): void {
  const paid = isObj(p) && isObj(p.paid) ? p.paid : {};
  if (isObj(paid.items)) {
    for (const [key, n] of Object.entries(paid.items)) {
      if (num(n) && n > 0) addItem4(s, island, key, n, now);
    }
  }
  if (num(paid.stamina)) {
    s.stamina = meterAdd(s.stamina, paid.stamina, staminaRuleOf(s), now);
  }
  const l = localOf(s, island);
  if (str(paid.chance) && l.shots) {
    const {[paid.chance]: _used, ...rest} = l.shots;
    l.shots = rest;
  }
  /* 食べたことにした出現を戻す（まだ開いていれば、もう1度入れる） */
  if (str(paid.eat) && l.ate) {
    const {[paid.eat]: _ate, ...rest} = l.ate;
    l.ate = rest;
  }
}

/**
 * **続けられない1回を終わらせ、使ったものを返す。** 中身が読めないか、作っている料理・食べている料理・撮っている名所が
 * 品の表から消えたとき。前は塔の画面が落ちて、開くたびに同じ1回へ戻った。
 * @param {Life4} s 書類の写し（書き換える）
 * @param {string} island いま遊んでいる島
 * @param {number} now いま
 * @return {number} 終わらせた数
 */
export function settlePlays4(s: Life4, island: string, now: number): number {
  const play = {...s.play} as Box;
  let n = 0;
  const end = (box: Box, k: string, ok: (p: Play4) => boolean) => {
    const p = box[k];
    if (playOk(p) && ok(p)) {
      put(p as unknown as Box, {paid: [isObj, () => ({})],
        shownAt: [(v) => v === null || num(v), () => null]});
      return;
    }
    delete box[k];
    giveBack(s, island, p, now);
    n++;
  };
  if (play.cook !== undefined) {
    const row = isObj(play.cook) ? {...play.cook} : {};
    for (const k of Object.keys(row)) {
      if (/^[1-9]\d*$/.test(k)) end(row, k, GOES4.cook);
    }
    play.cook = row;
  }
  for (const k of ["gourmet", "photo"] as const) {
    if (play[k] !== undefined) end(play, k, GOES4[k]);
  }
  if (n) s.play = play as Life4["play"];
  return n;
}
