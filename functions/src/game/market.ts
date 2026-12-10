/**
 * 市場の**決めるところ**（`docs/island-game.md` 6章・G-94）。置き場は読まない。
 *
 * - 値段は段（`MARKET.steps`）からしか選べない。個数は口数（`MARKET.lots`）から
 * - 買う人は品・個数・「この段まで」を選び、**いちばん安く・いちばん早く出された
 *   ものから**順に売る（G-43）。自分の出品は買えない
 * - 売れたコインから手数料（`marketFee`）を引いて、**出品に貯める**。出した人の
 *   くらしは、買う人の取引で書かない（G-94）
 * - 出した人の名前（uid）は、誰の答えにも入れない（G-41）
 *
 * 取引は `store.ts`。
 */

import {
  MARKET,
  isItemKey,
  marketFee,
  priceSteps,
  type ItemKey,
  type Listing,
  type MarketAct,
  type MarketBoard,
} from "./rules.gen";
import {OP_ID} from "./reducer";

/** 出品の書類（`gameListings/{id}`）。`Listing` に、返さない欄を足したもの */
export type ListingDoc = Listing & {
  island: string;
  /** 出した人。**返さない** */
  seller: string;
  /** まだ片づいていない（売り台にある・売り上げか戻りを受け取っていない） */
  live: boolean;
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v);

/** 出品の id の形（口が乱数で付ける） */
export const LISTING_ID = /^[a-f0-9]{32}$/;

/**
 * 画面から来た本文を、市場の操作として読む。読めなければ null。
 * @param {unknown} body 本文
 * @return {MarketAct | null} 操作
 */
export function parseMarketAct(body: unknown): MarketAct | null {
  if (!isObj(body)) return null;
  const op = body.op;
  if (typeof op !== "string" || !OP_ID.test(op)) return null;
  const key = typeof body.key === "string" ? body.key : "";
  switch (body.type) {
  case "list": {
    const {lot, step} = body;
    if (!isItemKey(key)) return null;
    if (!isInt(lot) || !MARKET.lots.includes(lot)) return null;
    if (!isInt(step) || step < 0 || step >= MARKET.steps.length) return null;
    return {op, type: "list", key, lot, step};
  }
  case "cancel": {
    const id = typeof body.id === "string" ? body.id : "";
    return LISTING_ID.test(id) ? {op, type: "cancel", id} : null;
  }
  case "buy": {
    const {qty, maxStep} = body;
    if (!isItemKey(key)) return null;
    if (!isInt(qty) || qty < 1 || qty > MARKET.maxBuy) return null;
    if (!isInt(maxStep) || maxStep < 0 || maxStep >= MARKET.steps.length) {
      return null;
    }
    return {op, type: "buy", key, qty, maxStep};
  }
  case "claim":
    return {op, type: "claim"};
  default:
    return null;
  }
}

/**
 * 書類の中身を出品として読む。形が違えば null。
 * @param {string} id 書類 id
 * @param {Record<string, unknown>} v 中身
 * @return {ListingDoc | null} 出品
 */
export function listingOf(
  id: string,
  v: Record<string, unknown>,
): ListingDoc | null {
  const nums = ["price", "step", "qty", "left", "sold", "proceeds",
    "createdAt", "expiresAt"] as const;
  if (!nums.every((k) => typeof v[k] === "number")) return null;
  const status = v.status;
  if (status !== "open" && status !== "done" && status !== "cancelled") {
    return null;
  }
  return {
    id,
    island: String(v.island ?? ""),
    seller: String(v.seller ?? ""),
    key: String(v.key ?? ""),
    price: v.price as number,
    step: v.step as number,
    qty: v.qty as number,
    left: v.left as number,
    sold: v.sold as number,
    proceeds: v.proceeds as number,
    createdAt: v.createdAt as number,
    expiresAt: v.expiresAt as number,
    status,
    live: v.live === true,
  };
}

/**
 * 返す形。**出した人・島・片づきの印は入れない**（欄を1つずつ選ぶ）。
 * @param {ListingDoc} d 出品
 * @return {Listing} 答えの1行
 */
export function publicListing(d: ListingDoc): Listing {
  return {
    id: d.id,
    key: d.key,
    price: d.price,
    step: d.step,
    qty: d.qty,
    left: d.left,
    sold: d.sold,
    proceeds: d.proceeds,
    createdAt: d.createdAt,
    expiresAt: d.expiresAt,
    status: d.status,
  };
}

/**
 * 買える出品か（売り台にあって、期限の前で、残りがある）。
 * @param {ListingDoc} d 出品
 * @param {number} now いま
 * @return {boolean} 買えるなら true
 */
export function onSale(d: ListingDoc, now: number): boolean {
  return d.status === "open" && d.expiresAt > now && d.left > 0;
}

/**
 * 売り台（品 → 段ごとの残り）。**名前は出さない**（G-41）。
 * @param {ListingDoc[]} docs 売り台の出品
 * @param {number} now いま
 * @return {object} 品 → 段ごとの残り
 */
export function boardOf(
  docs: readonly ListingDoc[],
  now: number,
): MarketBoard["board"] {
  const byKey = new Map<ItemKey, Map<number, {price: number; qty: number}>>();
  for (const d of docs) {
    if (!onSale(d, now)) continue;
    const steps = byKey.get(d.key) ?? new Map();
    const had = steps.get(d.step) ?? {price: d.price, qty: 0};
    had.qty += d.left;
    steps.set(d.step, had);
    byKey.set(d.key, steps);
  }
  const out: MarketBoard["board"] = {};
  for (const [key, steps] of [...byKey].sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) {
    out[key] = [...steps]
      .sort((a, b) => a[0] - b[0])
      .map(([step, v]) => ({step, price: v.price, qty: v.qty}));
  }
  return out;
}

/** 1つの出品から買う分 */
export type Fill = {id: string; n: number; price: number; fee: number};

/**
 * 買う人の注文を、出品に割り当てる。**いちばん安く・いちばん早いものから。**
 * 自分の出品・期限の過ぎたもの・段より高いものは飛ばす。
 * @param {ListingDoc[]} cands 候補（同じ品）
 * @param {number} qty 欲しい数
 * @param {number} maxPrice この値段まで
 * @param {string} uid 買う人
 * @param {number} now いま
 * @return {object} 割り当て・買えた数・払う額
 */
export function fill(
  cands: readonly ListingDoc[],
  qty: number,
  maxPrice: number,
  uid: string,
  now: number,
): {fills: Fill[]; bought: number; spent: number} {
  const order = cands
    .filter((d) => onSale(d, now) && d.price <= maxPrice && d.seller !== uid)
    .sort((a, b) =>
      a.price - b.price ||
      a.createdAt - b.createdAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const fills: Fill[] = [];
  let want = qty;
  for (const d of order) {
    if (want <= 0) break;
    const n = Math.min(d.left, want);
    fills.push({id: d.id, n, price: d.price, fee: marketFee(n * d.price)});
    want -= n;
  }
  const bought = fills.reduce((a, f) => a + f.n, 0);
  const spent = fills.reduce((a, f) => a + f.n * f.price, 0);
  return {fills, bought, spent};
}

/**
 * 段の番号から、その品の1個の値段。
 * @param {string} key 品
 * @param {number} step 段の番号
 * @return {number} 値段
 */
export function priceAt(key: ItemKey, step: number): number {
  return priceSteps(key)[step];
}
