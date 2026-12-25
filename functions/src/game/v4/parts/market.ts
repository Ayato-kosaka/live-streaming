/**
 * **市場の部品**（段12。`docs/island-game-v4.md` 19章 V-B06-1〜V-B06-3・
 * V-B04-2・V-B05-1。#1773）。
 *
 * 操作は4つ。どれも**スタミナを書かない**（V-D03-3）・行動を出さない（買った品は経験値・
 * 導入クエスト・デイリー・共同クエストのどれにも数えない。V-B06-3・V-F01-2）。図鑑に載るのは、買って
 * 載る種類（`book.ts` の `BOUGHT_BOOK4`。いまは珍品）だけ（V-E03-2・V-E04-2。決定の記録 0141）。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `market.list` | `{key, lot, step}` | 持ち物から `lot` 個を出し、段 `step` の値段で売り台に出す |
 * | `market.cancel` | `{id}` | 自分の出品を下げ、残りと貯まった売り上げを受け取る |
 * | `market.buy` | `{key, qty, maxStep}` | 段 `maxStep` の値段までで、 |
 * | | | いちばん安く早いものから `qty` 個まで買う |
 * | `market.claim` | `{}` | 自分の出品の売り上げと、期限の過ぎた・下げた出品の残りを受け取る |
 *
 * - **本文に値段・相手・出品の id（取り下げの自分の出品を除く）を書く欄は無い。** 値段は段の番号、
 *   個数は決まった口からしか選べず、形の違う本文は1日の枠も使わず何も書かずに断る（G-95）
 * - 出品の書類は人ごとの書類と同じ取引で読み書きする（`engine.ts` の `reads`・`puts`）。買う人の取引で
 *   出した人の書類は書かず、売り上げは出品に貯める（G-94）。同時に同じ出品を買っても、取引が
 *   読み直して数え直すので、品もコインも増えない
 *
 * - 売り台と買うのは、いま居る章の島の出品だけ。**自分の出品（口数の数え・取り下げ・受け取り）は、どの章の
 *   島で出したものも**扱う（出した品と売り上げは人ごとの資産。章が進んでも取り上げない。V-G04-4・V-G04-5）
 *
 * 画面に返す欄 `market`（売り台・自分の出品・出せる品の段の値段）は、取引のあとで読む（`look`）。
 */

import {addItem4, bagEntries4, takeItem4} from "../bag";
import {boughtKey4, firstDex} from "../book";
import {soonest4} from "../cooldown";
import {defineOp, type Ctx4, type Put4, type Read4, type Part4}
  from "../engine";
import {
  BOARD_CACHE_MS4,
  BOARD_SCAN4,
  BUY_SCAN4,
  LISTING_ID4,
  MARKET_BUY_MAX4,
  MARKET_HOURS4,
  MARKET_LOTS4,
  MARKET_SLOTS4,
  MARKET_UNCLAIMED4,
  OWN_SCAN4,
  board4,
  fill4,
  listingDoc4,
  listingId4,
  listingsOf4,
  marketPrices4,
  mediaName4,
  mediaPic4,
  myListing4,
  ownListings4,
  type Listing4,
  type MyListing4,
} from "../market";
import {K} from "../k.gen";
import {type Life4} from "../shape";

const isInt = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v);

/**
 * 自分の片づいていない出品を引く問い（出品・受け取り・画面で使う）。
 * @param {string} name 名前
 * @param {string} uid 出した人
 * @return {Read4} 問い
 */
function ownRead(name: string, uid: string): Read4 {
  return {name, col: "listings",
    where: [["seller", "==", uid], ["live", "==", true]], limit: OWN_SCAN4};
}

/**
 * 出品を1件書くもの。
 * @param {Listing4} l 出品
 * @param {number} now いま
 * @return {Put4} 書くもの
 */
const put = (l: Listing4, now: number): Put4 =>
  ({col: "listings", id: l.id, data: listingDoc4(l, now)});

/* ======================================================= 出す */

type ListBody = {key: string; lot: number; step: number};

const listOp = defineOp<ListBody>({
  type: "market.list",
  parse(b) {
    const prices = typeof b.key === "string" ? marketPrices4(b.key) : null;
    const {lot, step} = b;
    if (!prices || !isInt(lot) || !MARKET_LOTS4.includes(lot)) return null;
    if (!isInt(step) || step < 0 || step >= prices.length) return null;
    return {key: b.key as string, lot, step};
  },
  reads: (_b, c) => [ownRead("own", c.uid)],
  run(s, b, c) {
    const island = c.world.island;
    const mine = ownListings4(c.side?.own);
    const openNow = mine.filter((l) => l.status === "open" &&
      l.expiresAt > c.now).length;
    if (openNow >= MARKET_SLOTS4) return {ok: false, why: "listing-limit"};
    /* 受け取っていない出品が上限なら、先に受け取ってもらう（いまの #1633 の見直し 2）。枠がいっぱいとは
       直しかたが違うので、理由を分ける */
    if (mine.length >= MARKET_UNCLAIMED4) {
      return {ok: false, why: "claim-first"};
    }
    const prices = marketPrices4(b.key);
    if (!prices) return {ok: false, why: "bad-request"};
    if (!takeItem4(s, island, b.key, b.lot)) return {ok: false, why: "no-item"};
    const l: Listing4 = {
      id: listingId4(c.uid, c.op), island, seller: c.uid, key: b.key,
      price: prices[b.step], step: b.step, qty: b.lot, left: b.lot, sold: 0,
      proceeds: 0, createdAt: c.now,
      expiresAt: c.now + MARKET_HOURS4 * 3_600_000, status: "open",
      live: true,
    };
    return {ok: true, puts: [put(l, c.now)], got: {market: {did: "list",
      id: l.id, key: l.key, n: l.qty, price: l.price, coins: 0}}};
  },
});

/* ======================================================= 下げる */

const cancelOp = defineOp<{id: string}>({
  type: "market.cancel",
  parse: (b) => typeof b.id === "string" && LISTING_ID4.test(b.id) ?
    {id: b.id} : null,
  reads: (b) => [{name: "one", col: "listings", id: b.id}],
  run(s, b, c) {
    const [l] = ownListings4(c.side?.one);
    /* **自分のものだけ。** ほかの人のものは「無い」と同じに答える */
    if (!l || l.id !== b.id || l.seller !== c.uid) {
      return {ok: false, why: "gone"};
    }
    /* もう取り下げてある（ほかの端末・返事の消えた1回）と、売れたか期限で売り台から下がったものは、言うことが違う */
    if (l.status === "cancelled") return {ok: false, why: "already"};
    if (l.status !== "open") return {ok: false, why: "gone"};
    if (l.left > 0) addItem4(s, c.world.island, l.key, l.left, c.now);
    s.coins = s.coins + l.proceeds;
    const next: Listing4 = {...l, status: "cancelled", left: 0, proceeds: 0,
      live: false};
    return {ok: true, puts: [put(next, c.now)],
      got: {market: {did: "cancel", key: l.key, n: l.left, coins: l.proceeds}}};
  },
});

/* ======================================================= 買う */

type BuyBody = {key: string; qty: number; maxStep: number};

const buyOp = defineOp<BuyBody>({
  type: "market.buy",
  parse(b) {
    const prices = typeof b.key === "string" ? marketPrices4(b.key) : null;
    const {qty, maxStep} = b;
    if (!prices || !isInt(qty) || qty < 1 || qty > MARKET_BUY_MAX4) {
      return null;
    }
    if (!isInt(maxStep) || maxStep < 0 || maxStep >= prices.length) {
      return null;
    }
    return {key: b.key as string, qty, maxStep};
  },
  reads(b, c) {
    const max = (marketPrices4(b.key) as number[])[b.maxStep];
    return [{name: "cands", col: "listings",
      where: [["island", "==", c.world.island], ["key", "==", b.key],
        ["status", "==", "open"], ["price", "<=", max]],
      order: [["price", "asc"], ["createdAt", "asc"]], limit: BUY_SCAN4}];
  },
  run(s, b, c) {
    const island = c.world.island;
    const prices = marketPrices4(b.key);
    if (!prices) return {ok: false, why: "bad-request"};
    const cands = listingsOf4(c.side?.cands, island)
      .filter((l) => l.key === b.key);
    /* **期限の過ぎた出品は、買えなかった回でも売り台から下げる**（いまの #1633 の見直し 1）。
       残りは出した人が受け取るまで出品が持つ（`live` はそのまま） */
    const swept: Put4[] = cands
      .filter((l) => l.status === "open" && l.expiresAt <= c.now)
      .map((l) => put({...l, status: "done"}, c.now));
    const f = fill4(cands, b.qty, prices[b.maxStep], c.uid, c.now);
    if (f.bought === 0) return {ok: false, why: "sold-out", puts: swept};
    if (s.coins < f.spent) {
      return {ok: false, why: "coins", puts: swept};
    }
    const byId = new Map(cands.map((l) => [l.id, l]));
    const sold: Put4[] = [];
    for (const x of f.fills) {
      const l = byId.get(x.id) as Listing4;
      const left = l.left - x.n;
      /* **売れたコインは出品に貯める。** 出した人の書類は書かない（G-94） */
      sold.push(put({...l, left, sold: l.sold + x.n,
        proceeds: l.proceeds + x.n * x.price - x.fee,
        status: left > 0 ? "open" : "done"}, c.now));
    }
    s.coins = s.coins - f.spent;
    addItem4(s, island, b.key, f.bought, c.now);
    /* 買っても図鑑に載る種類（珍品）は、買った取引で載せる。星と経験値は付けない（V-E04-2・V-C10-4） */
    const dex = boughtKey4(b.key);
    const book = dex !== null && firstDex(s, dex, c.now);
    const done = new Set(sold.map((p) => p.id));
    return {ok: true, puts: [...swept.filter((p) => !done.has(p.id)), ...sold],
      got: {market: {did: "buy", key: b.key, n: f.bought, coins: f.spent,
        want: b.qty, ...(book ? {book: true} : {})}}};
  },
});

/* ======================================================= 受け取る */

const claimOp = defineOp<Record<string, never>>({
  type: "market.claim",
  parse: () => ({}),
  reads: (_b, c) => [ownRead("own", c.uid)],
  run(s, _b, c) {
    const island = c.world.island;
    let coins = 0;
    let n = 0;
    const puts: Put4[] = [];
    for (const l of ownListings4(c.side?.own)) {
      const expired = l.status === "open" && l.expiresAt <= c.now;
      const back = expired || l.status !== "open" ? l.left : 0;
      if (l.proceeds <= 0 && back <= 0) continue;
      coins += l.proceeds;
      n += back;
      if (back > 0) addItem4(s, island, l.key, back, c.now);
      const status = expired ? "done" : l.status;
      puts.push(put({...l, proceeds: 0, left: l.left - back, status,
        live: status === "open"}, c.now));
    }
    /*
     * ほかの端末・返事の消えた1回で、もう受け取り終えている。棚の売り切れ（`gone`）と同じ理由で返さない。
     * 開いたままの前の画面も知っている理由（`already`）で返す（新しい理由は「もう一度押して」と言わせてしまう）
     */
    if (!puts.length) return {ok: false, why: "already"};
    s.coins = s.coins + coins;
    return {ok: true, puts, got: {market: {did: "claim", n, coins}}};
  },
});

/* ======================================================= 画面に返す欄 */

/** 画面に返す市場の欄 */
export type MarketView4 = {
  /** 売り台（品 → 段ごとの残り。名前・出品の id は出さない。自分の出品は数えない） */
  board: {key: string; prices: number[];
    steps: {step: number; price: number; qty: number}[]}[];
  /** 自分の片づいていない出品（出した順） */
  mine: MyListing4[];
  /** 持ち物のうち市場に出せる品と、段ごとの1個の値段 */
  sell: {key: string; n: number; prices: number[]}[];
  /** 出せる口（個数）・同時に出せる数（いま出している数）・受け取らずに持てる数 */
  lots: readonly number[];
  slots: {used: number; cap: number};
  unclaimed: {n: number; cap: number};
  /** 1回に買える個数の上限 */
  buyMax: number;
  /** 手数料の割合（K-58） */
  fee: number;
  /** 動画素材・写真素材・珍品の名前（食材と料理の名前は画面が引く） */
  names: Record<string, string>;
  /** 動画素材・写真素材・珍品の絵（持ち物と同じ絵。食材と料理の絵は画面が引く） */
  pics: Record<string, string>;
};

/**
 * 画面に返す形。
 * @param {Life4} s 書類
 * @param {Ctx4} c 文脈（`side` に売り台と自分の出品）
 * @return {MarketView4} 形
 */
export function marketView4(s: Life4, c: Ctx4): MarketView4 {
  const island = c.world.island;
  const mine = ownListings4(c.side?.own)
    .filter((l) => l.seller === c.uid)
    .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
  const board = board4(listingsOf4(c.side?.board, island), c.uid, c.now)
    .map((x) => ({...x, prices: marketPrices4(x.key) ?? []}));
  const sell: MarketView4["sell"] = [];
  for (const [key, n] of bagEntries4(s, island)) {
    const prices = marketPrices4(key);
    if (prices) sell.push({key, n, prices});
  }
  sell.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const names: Record<string, string> = {};
  const pics: Record<string, string> = {};
  for (const key of [...board.map((x) => x.key), ...sell.map((x) => x.key),
    ...mine.map((x) => x.key)]) {
    const nm = mediaName4(key);
    if (nm) names[key] = nm;
    const pic = mediaPic4(key);
    if (pic) pics[key] = pic;
  }
  return {
    board,
    mine: mine.map((l) => myListing4(l, c.now)),
    sell,
    lots: MARKET_LOTS4,
    slots: {used: mine.filter((l) => l.status === "open" &&
      l.expiresAt > c.now).length, cap: MARKET_SLOTS4},
    unclaimed: {n: mine.length, cap: MARKET_UNCLAIMED4},
    buyMax: MARKET_BUY_MAX4,
    fee: Number(K["K-58"].fee),
    names,
    pics,
  };
}

/** 市場の部品 */
export const marketPart: Part4 = {
  name: "market",
  ops: [listOp, cancelOp, buyOp, claimOp],
  look: (c) => [
    {name: "board", col: "listings",
      where: [["island", "==", c.world.island], ["status", "==", "open"]],
      limit: BOARD_SCAN4, cacheMs: BOARD_CACHE_MS4},
    ownRead("own", c.uid),
  ],
  view: (s, c) => marketView4(s, c),
  /*
   * 期限の切れる出品（自分の分と、売り台）。売れたかどうかは、ほかの人の操作で決まるので時刻では分からない
   */
  next: (_s, c) => soonest4([...ownListings4(c.side?.own),
    ...listingsOf4(c.side?.board, c.world.island)]
    .map((l) => (l.status === "open" ? l.expiresAt : null)), c.now),
};
