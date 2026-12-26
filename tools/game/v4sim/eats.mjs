/**
 * **美食家の店の出現の時刻表**（決定の記録 0150。V-C04-2・V-C04-3・K-15・K-37）。
 *
 * 実装 `functions/src/game/v4/timetable.ts` と同じ式を、試算の側にもう1つ書いたもの。同じ乱数を渡せば、同じ店が同じ秒に
 * 同じ所へ出ることを、`functions/selftest/game_v4_gourmet_selftest.mjs` の SIM-4 が突き合わせる。
 *
 * **遊ぶ人のことを受け取る引数は無い**（レシピ・習熟度・依頼・食べた記録）。何が・いつ・どこに出るかは、通りと時刻と種だけで決まる。
 *
 * ## ひと回りの中で閉じて解く
 *
 * 同じ通りで2軒まで・同じ所に続けて出すときの間、の2つは、前の店の時刻で後ろの店が動く。計算の始まりを変えると答えが変わる形にしない
 * ため、ひと回り（顔ぶれ全部を1度は含む並び）ごとに、その中だけで解く。ひと回りの最後の店は、次のひと回りの頭より K-15 の
 * `gapSec` だけ前に閉まるものだけを採る（入らなければ、同じ乱数の続きで引き直す）。
 */

import { v } from "./k.mjs";

/** 並びを引き直す回数・時刻を引き直す回数の上限（どちらも、ふつうは数十回で決まる） */
const ORDER_TRIES = 4000, TIME_TRIES = 800;

/**
 * ひと回りの札（料理）。希少度ごとの枚数を、その希少度の料理で等しく分け、余りはひと回りごとに順に渡す。
 * @param {{id: string, rarity: string}[]} dishes その通りの顔ぶれ
 * @param {Record<string, number>} cards 希少度ごとの枚数（K-37）
 * @param {number} b ひと回りの番号
 */
export function cardsOf(dishes, cards, b) {
  const out = [];
  for (const rarity of ["common", "uncommon", "rare"]) {
    const ds = dishes.filter((d) => d.rarity === rarity), n = ds.length;
    if (!n) continue;
    const each = Math.floor(cards[rarity] / n), more = cards[rarity] % n;
    ds.forEach((d, i) => { for (let j = 0; j < each + ((((i + b) % n) + n) % n < more ? 1 : 0); j++) out.push(d); });
  }
  return out;
}

/** 並びの決まり: 頭はふつうの料理・終わりはやや珍しい料理（前後のひと回りと同じ料理が続かない）。同じ料理は続けない（ふつうが1品だけの通りは、それを2回まで） */
function orderOk(a) {
  if (a[0].rarity !== "common" || a[a.length - 1].rarity !== "uncommon") return false;
  const solo = new Set(a.filter((d) => d.rarity === "common").map((d) => d.id)).size === 1;
  for (let i = 1; i < a.length; i++) {
    if (solo && a[i].rarity === "common") { if (i > 1 && a[i - 1] === a[i] && a[i - 2] === a[i]) return false; continue; }
    if (solo ? a[i - 1].rarity !== "common" : a[i - 1] === a[i]) return false;
  }
  return true;
}

/**
 * ひと回りの店。時刻は、ひと回りの頭からの秒。
 * @param {() => number} r 0 以上 1 未満の乱数
 * @param {number} b ひと回りの番号
 * @param {{id: string, dishes: {id: string, rarity: string, shop: string}[], carts: {id: string, back?: boolean}[]}} street 通り
 * @param {object} e K-15
 * @param {object} g K-37
 * @return {{dish: string, at: string, open: number, close: number}[]} 開く順
 */
export function layRound(r, b, street, e, g) {
  const cards = cardsOf(street.dishes, g.cards[street.id], b), n = cards.length;
  const slot = e.slotMin[street.id] * 60, whole = slot * n, late = e.lateRate[street.id] * slot;
  const [lo, hi] = e.openMin;
  let order = cards;
  for (let t = 0; t < ORDER_TRIES; t++) {
    const a = cards.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    order = a;
    if (orderOk(a)) break;
  }
  const carts = { back: street.carts.filter((c) => !!c.back), front: street.carts.filter((c) => !c.back) };
  let out = [];
  for (let t = 0; t < TIME_TRIES; t++) {
    const starts = order.map((_, i) => i * slot + r() * late).sort((x, y) => x - y);
    const list = [], ends = []; // ends は、遅くまで開いている順の maxOpen 軒ぶん
    let fit = true;
    for (let i = 0; i < n; i++) {
      const d = order[i], len = (lo + (hi - lo) * r()) * 60;
      const inShop = r() < e.shopRate, stands = d.rarity === "rare" ? carts.back : carts.front, c = stands[Math.floor(r() * stands.length)];
      const at = inShop || !c ? `shop:${d.shop}` : `cart:${c.id}`;
      /* 珍しい店は、習熟度の高い人にだけ長く待つ（K-37 の stayMaxSec）。いちばん長く待つ人の目でも、2軒まで・間が空く、を守る */
      const stay = d.rarity === "rare" ? g.stayMaxSec : 0;
      let open = Math.max(starts[i], i ? list[i - 1].open : 0);
      for (const x of list) if (x.at === at) open = Math.max(open, x.end + e.gapSec);
      if (ends.length >= e.maxOpen) open = Math.max(open, ends[e.maxOpen - 1]);
      const end = open + len + stay;
      list.push({ dish: d.id, at, open, close: open + len, end });
      let j = ends.length;
      while (j > 0 && ends[j - 1] < end) j--;
      ends.splice(j, 0, end);
      if (ends.length > e.maxOpen) ends.pop();
      if (end + e.gapSec > whole) {
        fit = false;
        /* 1軒でもはみ出したら、この回は捨てる。残りの店のぶんの乱数（1軒に3つ）だけ引いて、次の回の出方を変えない。
           最後の回だけは、はみ出していてもそのまま返すので、置ききる */
        if (t < TIME_TRIES - 1) { for (let m = 3 * (n - 1 - i); m > 0; m--) r(); break; }
      }
    }
    out = list;
    if (fit) break;
  }
  return out.map(({ dish, at, open, close }) => ({ dish, at, open, close }));
}

/** 字の種を、乱数の種にする（試算だけの、軽い混ぜかた。実装はサーバーの種を混ぜる） */
function seedNum(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const memo = new Map();
/**
 * その通りの、from から to まで（秒）に開いている時間が重なる店。
 * @param {object} k K
 * @param {object} street 通り
 * @param {number|string} seed 種
 */
export function eatsBetween(k, street, seed, from, to) {
  const e = v(k, "K-15"), g = v(k, "K-37");
  const slot = e.slotMin[street.id] * 60, n = Object.values(g.cards[street.id]).reduce((a, b) => a + b, 0);
  const whole = slot * n, off = e.phaseMin[street.id] * 60, out = [];
  const head = `${JSON.stringify([e, g])}|${seed}|${street.id}|`;
  for (let b = Math.floor((from - off) / whole) - 1; b * whole + off < to; b++) {
    const key = head + b;
    let list = memo.get(key);
    if (!list) {
      const r = rng(seedNum(`${seed}:${street.id}:${b}`)); r();
      list = layRound(r, b, street, e, g).map((x, i) => ({ id: `${street.id}:${b * n + i}`, street: street.id, dish: x.dish, at: x.at, open: b * whole + off + x.open, close: b * whole + off + x.close }));
      if (memo.size > 60000) memo.clear();
      memo.set(key, list);
    }
    for (const x of list) if (x.close > from && x.open < to) out.push(x);
  }
  return out;
}
