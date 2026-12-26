/**
 * 島のくらし Ver.4 の**店の出現の時刻表**（`docs/island-game-v4.md` 12章
 * V-C04-2・V-C04-3・V-C04-10・K-15・K-37、決定の記録 0150）。
 *
 * 店は、通りごとに決まった顔ぶれの中から、偶然のように現れ、しばらくで店じまいする。野鳥観察で、通りに居着いた鳥が
 * 来ては去るのと同じ形。
 *
 * ## 遊ぶ人のことは1つも受け取らない（V-C04-3）
 *
 * 引数は、島の種・章の島・通り・時刻だけ。レシピ・習熟度・図鑑・依頼・食べた記録・本人の id を渡す道が無いので、持って
 * いない料理を持っている料理に差し替えることも、頼まれた料理を先に出すことも、ここではできない。人によって違うのは
 * 「入れるか」と「はじめの1軒・なに食べよの早めた1軒」だけで、それは `gourmet.ts` が時刻表の外に足す。
 *
 * ## ひと回り（K-37 の `cards`）
 *
 * 通りの顔ぶれを1枚以上ずつ並べた札の束を、枠（K-15 の `slotMin`）に1枚ずつ置く。だからどの料理も、ひと回りに必ず1度は
 * 出る。同じ通りで2軒まで・同じ所に続けて出すときの間は、前の店の時刻で後ろの店が動く。どの時刻から計算しても同じ答えに
 * なるよう、**ひと回りの中だけで閉じて解く**（最後の店は、次のひと回りの頭より `gapSec` 前に閉まる）。
 *
 * 種（`eats`）は島の書類に1つだけ在り（`serve.ts` の `islandNow4`）、返事にもログにも出さない。種が読めないときは
 * 空の時刻表を返す（決まった値に倒すと、先の店を外から計算できてしまう）。
 *
 * 数値の試算 `tools/game/v4sim/eats.mjs` と同じ式（突き合わせは
 * `functions/selftest/game_v4_gourmet_selftest.mjs` の SIM-4）。
 */

import {createHash} from "node:crypto";
import {K} from "./k.gen";
import {rng} from "./seed";
import {
  CARTS4,
  RARITIES4,
  RARITY4,
  SHOP_OF4,
  STREETS4,
  castOf4,
  servable,
  streetsOf4,
  type Rarity4,
  type Street4,
} from "./streets";

/** 出現1つ（時刻はどれも ms） */
export type Eat4 = {
  /** 番号（`<通り>:<通し番号>`。通し番号は時刻だけで決まる） */
  id: string;
  street: string;
  dish: string;
  /** 島のどこに開くか（`shop:<店>`・`cart:<置き場>`） */
  at: string;
  openAt: number;
  closeAt: number;
};

/** 並べる料理1つ・置き場1つ（表から作る。試算と突き合わせるために、表を引数で受け取る） */
type Card4 = {id: string; rarity: string; shop: string};
type Lane4 = {id: string; dishes: readonly Card4[];
  carts: readonly {id: string; back?: boolean}[]};

/** ひと回りの中の店1つ（秒。ひと回りの頭から） */
type Laid4 = {dish: string; at: string; open: number; close: number};

/** 並びを引き直す回数・時刻を引き直す回数の上限（どちらも、ふつうは数十回で決まる） */
const ORDER_TRIES = 4000;
const TIME_TRIES = 800;

/** 種の形（128 ビットの16進） */
const SEED = /^[0-9a-f]{32}$/;

/**
 * 種として読めるか。
 * @param {unknown} v 値
 * @return {boolean} 読めれば true
 */
export const eatSeedOk4 = (v: unknown): v is string =>
  typeof v === "string" && SEED.test(v);

/**
 * 通りの、希少度ごとの枚数（K-37）。
 * @param {string} street 通り
 * @return {Record<Rarity4, number>} 枚数
 */
function cardCount(street: string): Readonly<Record<Rarity4, number>> {
  return (K["K-37"].cards as Readonly<Record<string,
    Readonly<Record<Rarity4, number>>>>)[street];
}

/**
 * 通りの、枠の長さ・ずれ・始まり（秒。K-15）。
 * @param {string} street 通り
 * @return {object} 秒
 */
function beatOf(street: string):
  {slot: number; late: number; phase: number; n: number} {
  const e = K["K-15"];
  const of = (t: Readonly<Record<string, number>>) => t[street];
  const slot = of(e.slotMin) * 60;
  const c = cardCount(street);
  return {slot, late: of(e.lateRate) * slot, phase: of(e.phaseMin) * 60,
    n: RARITIES4.reduce((a, r) => a + c[r], 0)};
}

/**
 * ひと回りの札。希少度ごとの枚数を、その希少度の料理で等しく分け、余りはひと回りごとに順に渡す。
 * @param {Lane4} street 通り
 * @param {number} b ひと回りの番号
 * @return {Card4[]} 札
 */
export function cardsOf4(street: Lane4, b: number): Card4[] {
  const count = cardCount(street.id);
  return RARITIES4.flatMap((rarity) => {
    const ds = street.dishes.filter((d) => d.rarity === rarity);
    const n = ds.length;
    if (!n) return [];
    const each = Math.floor(count[rarity] / n);
    const more = count[rarity] % n;
    return ds.flatMap((d, i) => Array.from(
      {length: each + ((((i + b) % n) + n) % n < more ? 1 : 0)}, () => d));
  });
}

/**
 * 並びの決まり: 頭はふつうの料理・終わりはやや珍しい料理（前後のひと回りと同じ料理が続かない）。同じ料理は続けない
 * （ふつうが1品だけの通りは、それを2回までとし、ほかの料理どうしを隣に置かない）。
 * @param {Card4[]} a 並び
 * @return {boolean} 守れていれば true
 */
function orderOk(a: readonly Card4[]): boolean {
  if (a[0].rarity !== "common" || a[a.length - 1].rarity !== "uncommon") {
    return false;
  }
  const solo = new Set(a.filter((d) => d.rarity === "common")
    .map((d) => d.id)).size === 1;
  for (let i = 1; i < a.length; i++) {
    if (solo && a[i].rarity === "common") {
      if (i > 1 && a[i - 1] === a[i] && a[i - 2] === a[i]) return false;
      continue;
    }
    if (solo ? a[i - 1].rarity !== "common" : a[i - 1] === a[i]) return false;
  }
  return true;
}

/**
 * **ひと回りの店を置く**（試算の `layRound` と同じ式・同じ乱数の順）。
 * @param {Function} r 乱数
 * @param {number} b ひと回りの番号
 * @param {Lane4} street 通りの顔ぶれと屋台
 * @return {Laid4[]} 開く順
 */
export function layRound4(
  r: () => number,
  b: number,
  street: Lane4,
): Laid4[] {
  const e = K["K-15"];
  const {slot, late, n} = beatOf(street.id);
  const [lo, hi] = e.openMin;
  const cards = cardsOf4(street, b);
  let order = cards;
  for (let t = 0; t < ORDER_TRIES; t++) {
    const a = cards.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    order = a;
    if (orderOk(a)) break;
  }
  const carts = (back: boolean) =>
    street.carts.filter((c) => !!c.back === back);
  let list: (Laid4 & {end: number})[] = [];
  for (let t = 0; t < TIME_TRIES; t++) {
    const starts = order.map((_, i) => i * slot + r() * late)
      .sort((x, y) => x - y);
    list = [];
    for (const [i, d] of order.entries()) {
      const len = (lo + (hi - lo) * r()) * 60;
      const inShop = r() < e.shopRate;
      const stands = carts(d.rarity === "rare");
      const c = stands[Math.floor(r() * stands.length)];
      const at = inShop || !c ? `shop:${d.shop}` : `cart:${c.id}`;
      /* 珍しい店は、習熟度の高い人にだけ長く待つ（`staySec4`）。いちばん長く待つ人の目でも、2軒まで・間が空く、を守る */
      const stay = d.rarity === "rare" ? K["K-37"].stayMaxSec : 0;
      let open = Math.max(starts[i], i ? list[i - 1].open : 0);
      for (const x of list) {
        if (x.at === at) open = Math.max(open, x.end + e.gapSec);
      }
      const ends = list.map((x) => x.end).sort((x, y) => y - x);
      if (ends.length >= e.maxOpen) {
        open = Math.max(open, ends[e.maxOpen - 1]);
      }
      list.push({dish: d.id, at, open, close: open + len,
        end: open + len + stay});
    }
    if (list.every((x) => x.end + e.gapSec <= slot * n)) break;
  }
  return list.map(({dish, at, open, close}) => ({dish, at, open, close}));
}

/**
 * 表の通りを、並べる形にする。
 * @param {Street4} st 飲食店街
 * @return {Lane4} 顔ぶれと屋台
 */
export const laneOf4 = (st: Street4): Lane4 => ({id: st.id,
  dishes: castOf4(st).map((d) => ({id: d.id, rarity: RARITY4[d.id],
    shop: SHOP_OF4[d.id] ?? d.id})),
  carts: CARTS4.filter((c) => c.street === st.id)});

/** 置いたひと回りの控え（同じ種・島・通り・番号なら同じ中身。温かいインスタンスで引き直さない） */
const ROUNDS = new Map<string, Eat4[]>();
const ROUNDS_MAX = 400;

/**
 * その通りの、ひと回りの店。
 * @param {string} seed 島の種
 * @param {string} island 章の島
 * @param {Street4} st 飲食店街
 * @param {number} b ひと回りの番号
 * @return {Eat4[]} 店（開く順）
 */
function roundOf(
  seed: string,
  island: string,
  st: Street4,
  b: number,
): Eat4[] {
  const key = `${seed}:${island}:${st.id}:${b}`;
  const had = ROUNDS.get(key);
  if (had) return had;
  const {slot, phase, n} = beatOf(st.id);
  const from = b * slot * n + phase;
  const r = rng(createHash("sha256").update(key).digest().readUInt32BE(0));
  const list = layRound4(r, b, laneOf4(st)).map((x, i): Eat4 => ({
    id: `${st.id}:${b * n + i}`,
    street: st.id,
    dish: x.dish,
    at: x.at,
    openAt: Math.round((from + x.open) * 1000),
    closeAt: Math.round((from + x.close) * 1000),
  }));
  if (ROUNDS.size >= ROUNDS_MAX) ROUNDS.clear();
  ROUNDS.set(key, list);
  return list;
}

/**
 * **その通りの、from から to までに開いている時間が重なる店**（開く順）。同じ引数なら、だれが読んでも同じ答え。
 * 問題の足りない料理の1枚は、ほかの料理で埋めずに空けておく（V-C05-8・V-C05-9）。
 * @param {string | undefined} seed 島の種（読めなければ空）
 * @param {string} island 章の島
 * @param {Street4} st 飲食店街
 * @param {number} from いつから（ms）
 * @param {number} to いつまで（ms）
 * @return {Eat4[]} 店
 */
export function eats4(
  seed: string | undefined,
  island: string,
  st: Street4,
  from: number,
  to: number,
): Eat4[] {
  if (!eatSeedOk4(seed)) return [];
  const {slot, phase, n} = beatOf(st.id);
  const whole = slot * n * 1000;
  const out: Eat4[] = [];
  for (let b = Math.floor((from - phase * 1000) / whole);
    b * whole + phase * 1000 < to; b++) {
    out.push(...roundOf(seed, island, st, b)
      .filter((x) => x.closeAt > from && x.openAt < to && servable(x.dish)));
  }
  return out;
}

/**
 * 番号から出現を引く。
 * @param {string | undefined} seed 島の種
 * @param {string} island 章の島
 * @param {string} id 番号
 * @return {Eat4 | null} 出現（読めない・その島に無い番号は null）
 */
export function eatOf4(
  seed: string | undefined,
  island: string,
  id: string,
): Eat4 | null {
  const m = /^([a-z]\w{0,7}):(\d{1,12})$/.exec(id);
  const st = m && streetsOf4(island).find((x) => x.id === m[1]);
  if (!m || !st || !eatSeedOk4(seed)) return null;
  const b = Math.floor(Number(m[2]) / beatOf(st.id).n);
  return roundOf(seed, island, st, b).find((x) => x.id === id) ?? null;
}

/**
 * どの通りにも、枠とひと回りの枚数が決めてあるか（通りを足したときに自己テストが落とす）。
 * @return {boolean} 決めてあれば true
 */
export const lanesReady4 = (): boolean => STREETS4.every((st) =>
  !!cardCount(st.id) && Number.isFinite(beatOf(st.id).slot));
