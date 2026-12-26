/**
 * 島のくらし Ver.4 の**市場**（`docs/island-game-v4.md` 19章 V-B06-1〜V-B06-3・
 * V-B04-2・V-B05-1・V-B07-3。段12。#1773）。
 *
 * 売り買いの決まりは、いまの市場（`../market.ts`・`../store.ts` の `runMarket`。G-40〜G-45・G-94）
 * の考えを、そのまま Ver.4 の形に写した（V-B06-2）:
 *
 * - **相手を選べない・名前を出さない**（G-41）。買う人が選べるのは品・個数・「この段まで」だけで、
 *   どの出品から売るかは口が決める。出した人（`seller`）は誰の答えにも入れない
 * - **値段は決まった段からしか選べない**（G-42）。段は売店の買い取り値に K-58 の `tiers` を掛けたもの
 *   （いちばん低い段は売店の買い取り値と同じ。V-B07-3）。個数は決まった口（`MARKET_LOTS4`）から選ぶ
 * - **いちばん安く・いちばん早く出されたものから売る**（G-43）。自分の出品は買えない
 * - **売れたコインから手数料（K-58 の `fee`。切り捨て、最低1）を引いて出品に貯める**（G-44・G-94）。
 *   手数料は島から消える（V-B05-1 の出口）。買う人の取引で、出した人の書類は書かない
 * - **期限（K-58 の `expiryHours`）が過ぎたら売り台から下げ、受け取りで戻す**（G-44）。取り下げは
 *   いつでもでき、取り下げと戻りに手数料は無い
 * - **売り買いはコインを生まない**（V-B04-2・G-45）。買う人が払ったコイン ＝ 出品に貯まったコイン ＋ 手数料
 *
 * Ver.4 で変わったところ:
 *
 * - 出せる品は食材・料理・メディア素材（動画素材・写真素材）・珍品だけ（V-B06-1・表1-4）。鍵の頭の表
 *   `MARKET_KINDS4` から引き、値段のもとは売店の買い取り値（`parts/cook.ts` の `sellPrice`）。
 *   写真素材（`f:`）は、名所写真家の段（段7）が売店の買い取り値を足したので、ここを変えずに出せる
 * - 出品の鍵に星を入れる（V-B06-2・V-E01-6）。同じ料理でも星ごとに別の品
 * - 買った品は持ち物に入るだけで、図鑑・最高品質・経験値・導入クエスト・デイリー・共同クエストの
 *   数えに入れない（V-B06-3・V-E03-2・V-C10-4・V-F01-2）。手元に在るあいだは、着せ替えで
 *   手に持てる（種類を問わない。`book.ts` の `mayHold4`。V-A02-2・決定の記録 0141）
 * - 段・同時に出せる数（口数）・手数料・期限は K-58 から読む。口の大きさ・1回に買える数・
 *   受け取らずに持てる数は、V-B06-2 が作り直さないので、いまの値（`MARKET`）を引き継ぐ
 *   （移行の仕様 表2-13）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）と、引き継ぐいまの値からだけ読む。
 */

import {createHash} from "crypto";
import {MARKET} from "../rules.gen";
import {rareInfo4} from "./catalog";
import {type Row4} from "./engine";
import {dishOf} from "./gourmet";
import {K} from "./k.gen";
import {sellPrice} from "./parts/cook";
import {landmarkOf, landmarkView} from "./photo";
import {isStar} from "./quality";
import {isObj} from "./shape";

/* ======================================================= 出せる品と値段 */

/** 出せる品の種類の1行（鍵の頭・星を持つか・何か） */
export type MarketKind4 = {head: string; star: boolean; what: string};

/**
 * **市場に出せる品の種類**（表1-4 の「市場」の列。鍵の頭 → 星を持つか）。ここに無い頭（バフの品
 * `b:`）と、持ち物に入らないもの（レシピ・ジュエル・コイン）は出せない（V-B06-1）
 */
export const MARKET_KINDS4: readonly MarketKind4[] = [
  {head: "m", star: false, what: "食材"},
  {head: "d", star: true, what: "料理"},
  {head: "v", star: true, what: "動画素材"},
  {head: "f", star: true, what: "写真素材"},
  {head: "r", star: false, what: "珍品"},
];

/** 1人が同時に出しておける出品の数（K-58 の `slots`。口数） */
export const MARKET_SLOTS4 = Number(K["K-58"].slots);
/** 出品が売れずに戻るまで（時間。K-58） */
export const MARKET_HOURS4 = Number(K["K-58"].expiryHours);
/** 1回に出せる個数の口（いまの G-42 の `MARKET.lots` を引き継ぐ） */
export const MARKET_LOTS4: readonly number[] = MARKET.lots;
/** 1回に買える個数の上限（いまの G-43 の `MARKET.maxBuy` を引き継ぐ） */
export const MARKET_BUY_MAX4 = MARKET.maxBuy;
/** 受け取らずに持てる出品の数（いまの G-42 の `MARKET.maxUnclaimed` を引き継ぐ） */
export const MARKET_UNCLAIMED4 = MARKET.maxUnclaimed;

/**
 * 1人の片づいていない出品を引く窓。受け取らずに持てる数の3倍にして、上限が守られているかぎり、
 * 1人の出品は必ず全部この窓に入る（いまの市場の `OWN_MAX` と同じ）
 */
export const OWN_SCAN4 = MARKET_UNCLAIMED4 * 3;
/** 1回の買いで見る候補の数（自分の出品と期限切れを飛ばしても足りるように。いまの `BUY_SCAN`） */
export const BUY_SCAN4 = 40;
/** 売り台を数える窓（いまの `BOARD_MAX`） */
export const BOARD_SCAN4 = 2000;
/** 売り台を温かいインスタンスで持つ時間（ms。いまの `BOARD_CACHE_MS`） */
export const BOARD_CACHE_MS4 = 30_000;

/**
 * 鍵を読む（`<頭>:<id>` か `<頭>:<id>:<星>`）。出せる種類で形が合えば頭と id と星、違えば null。
 * @param {string} key 品の鍵
 * @return {object | null} 頭・id・星（星の無い品は null）
 */
export function marketKind4(
  key: string,
): {head: string; id: string; star: number | null} | null {
  const [head, id, star, ...rest] = key.split(":");
  const kind = MARKET_KINDS4.find((k) => k.head === head);
  if (!kind || rest.length || !id || !/^[a-z0-9-]+$/.test(id)) return null;
  if (!kind.star) return star === undefined ? {head, id, star: null} : null;
  const n = Number(star);
  return star !== undefined && String(n) === star && isStar(n) ?
    {head, id, star: n} : null;
}

/**
 * 値段のもと（売店の買い取り値。V-B07-3）。出せない品・買い取り値の無い品は null。
 * @param {string} key 品の鍵
 * @return {number | null} コイン
 */
export function marketBase4(key: string): number | null {
  if (!marketKind4(key)) return null;
  const p = sellPrice(key);
  return typeof p === "number" && Number.isInteger(p) && p > 0 ? p : null;
}

/**
 * **その品の段ごとの1個の値段**（K-58 の `tiers` × 売店の買い取り値を丸める。いちばん低い段は
 * 買い取り値。丸めて同じ値になったら1つ上げ、段の並びを保つ。いまの `priceSteps` と同じ形）。
 * 出せない品は null。
 * @param {string} key 品の鍵
 * @return {number[] | null} 値段
 */
export function marketPrices4(key: string): number[] | null {
  const base = marketBase4(key);
  if (base === null) return null;
  const out: number[] = [];
  for (const t of K["K-58"].tiers as readonly number[]) {
    const p = Math.max(1, Math.round(base * t));
    const last = out[out.length - 1];
    out.push(out.length && p <= last ? last + 1 : p);
  }
  return out;
}

/**
 * 売れたときの手数料（K-58 の `fee`。切り捨て、最低1。いまの `marketFee` と同じ形）。島から消えるコイン。
 * @param {number} total 売れた額
 * @return {number} 手数料
 */
export function marketFee4(total: number): number {
  return Math.max(1, Math.floor(total * Number(K["K-58"].fee)));
}

/**
 * 新しい出品の id（出した人と操作の番号から。同じ人の操作の番号は重ならないので、id も重ならない）。
 * 字から出した人は読めない（ハッシュ）。
 * @param {string} uid 出した人
 * @param {string} op 操作の番号
 * @return {string} id（16進32字）
 */
export function listingId4(uid: string, op: string): string {
  return createHash("sha256").update(`market4:${uid}:${op}`).digest("hex")
    .slice(0, 32);
}

/** 出品の id の形 */
export const LISTING_ID4 = /^[a-f0-9]{32}$/;

/* ======================================================= 出品の書類 */

/** 出品の書類（`gameListings/{id}`。表1-5。いまと同じ欄で、鍵だけ Ver.4 の形） */
export type Listing4 = {
  id: string;
  island: string;
  /** 出した人。**誰の答えにも入れない** */
  seller: string;
  key: string;
  price: number;
  step: number;
  qty: number;
  left: number;
  sold: number;
  /** 売れて貯まったコイン（手数料を引いたもの。受け取ると 0） */
  proceeds: number;
  createdAt: number;
  expiresAt: number;
  status: "open" | "done" | "cancelled";
  /** 片づいていない（売り台にある・売り上げか戻りを受け取っていない） */
  live: boolean;
};

/**
 * 読んだ1件を出品として読む。形が違えば null（読めない出品は売らない・戻さない）。
 * @param {Row4} r 読んだ1件
 * @return {Listing4 | null} 出品
 */
export function listingOf4(r: Row4): Listing4 | null {
  const v = r.data;
  if (!isObj(v)) return null;
  const nums = ["price", "step", "qty", "left", "sold", "proceeds",
    "createdAt", "expiresAt"] as const;
  if (!nums.every((k) => typeof v[k] === "number" &&
    Number.isFinite(v[k] as number))) {
    return null;
  }
  const status = v.status;
  if (status !== "open" && status !== "done" && status !== "cancelled") {
    return null;
  }
  return {
    id: r.id,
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
 * 書く中身（読んだ欄の全部に、`updatedAt` を足す）。
 * @param {Listing4} l 出品
 * @param {number} now いま
 * @return {Record<string, unknown>} 中身
 */
export function listingDoc4(
  l: Listing4,
  now: number,
): Record<string, unknown> {
  const {id: _id, ...rest} = l;
  void _id;
  return {...rest, updatedAt: now};
}

/**
 * 読んだ行を、その島の出品だけにする。
 * @param {Row4[] | undefined} rows 行
 * @param {string} island 章の島
 * @return {Listing4[]} 出品
 */
export function listingsOf4(
  rows: readonly Row4[] | undefined,
  island: string,
): Listing4[] {
  const out: Listing4[] = [];
  for (const r of rows ?? []) {
    const l = listingOf4(r);
    if (l && l.island === island) out.push(l);
  }
  return out;
}

/**
 * 読んだ行を、**どの章の島の出品も**出品にする（自分の出品の受け取り・取り下げ・口数の数え）。出した品と
 * 売れたコインは人ごとの資産なので、章が進んでも、いま居る島から受け取れる（V-G04-4・V-G04-5）。売り台と
 * 買うのは、いま居る島の出品だけ（`listingsOf4`）。
 * @param {Row4[] | undefined} rows 行
 * @return {Listing4[]} 出品
 */
export function ownListings4(rows: readonly Row4[] | undefined): Listing4[] {
  const out: Listing4[] = [];
  for (const r of rows ?? []) {
    const l = listingOf4(r);
    if (l) out.push(l);
  }
  return out;
}

/**
 * 買える出品か（売り台にあって、期限の前で、残りがある）。
 * @param {Listing4} l 出品
 * @param {number} now いま
 * @return {boolean} 買えるなら true
 */
export function onSale4(l: Listing4, now: number): boolean {
  return l.status === "open" && l.expiresAt > now && l.left > 0;
}

/* ======================================================= 割り当て */

/** 1つの出品から買う分 */
export type Fill4 = {id: string; n: number; price: number; fee: number};

/**
 * **買う人の注文を出品に割り当てる。いちばん安く・いちばん早く出されたものから**（G-43）。
 * 自分の出品・期限の過ぎたもの・段より高いものは飛ばす。
 *
 * **手数料は、その出品の売れた累計で計算する**（累計の手数料から、前までの累計の手数料を引いた分を取る）。何回に分けて
 * 売れても、ぜんぶまとめて売れたときと同じになる。前は売れた1回ごとに切り捨てと最低1を当て、4コインの品10こが
 * 1こずつ売れると、画面の「ぜんぶ売れたら 36」に対して受け取りが 30 になった。
 * @param {Listing4[]} cands 候補（同じ品）
 * @param {number} qty 欲しい数
 * @param {number} maxPrice この値段まで
 * @param {string} uid 買う人
 * @param {number} now いま
 * @return {object} 割り当て・買えた数・払う額
 */
export function fill4(
  cands: readonly Listing4[],
  qty: number,
  maxPrice: number,
  uid: string,
  now: number,
): {fills: Fill4[]; bought: number; spent: number} {
  const order = cands
    .filter((l) => onSale4(l, now) && l.price <= maxPrice && l.seller !== uid)
    .sort((a, b) =>
      a.price - b.price ||
      a.createdAt - b.createdAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const fills: Fill4[] = [];
  let want = qty;
  for (const l of order) {
    if (want <= 0) break;
    const n = Math.min(l.left, want);
    fills.push({id: l.id, n, price: l.price,
      fee: marketFee4((l.sold + n) * l.price) -
        (l.sold > 0 ? marketFee4(l.sold * l.price) : 0)});
    want -= n;
  }
  const bought = fills.reduce((a, f) => a + f.n, 0);
  const spent = fills.reduce((a, f) => a + f.n * f.price, 0);
  return {fills, bought, spent};
}

/* ======================================================= 画面に返す形 */

/** 画面に返す自分の出品（**出した人の名前は入れない**。自分のものだけ返す） */
export type MyListing4 = {
  id: string;
  key: string;
  price: number;
  step: number;
  qty: number;
  left: number;
  sold: number;
  proceeds: number;
  createdAt: number;
  expiresAt: number;
  status: "open" | "done" | "cancelled";
  /** 期限が過ぎて、受け取れば戻る */
  expired: boolean;
};

/**
 * 自分の出品を画面に返す形にする（欄を1つずつ選ぶ。島・出した人・片づきの印は入れない）。
 * @param {Listing4} l 出品
 * @param {number} now いま
 * @return {MyListing4} 1行
 */
export function myListing4(l: Listing4, now: number): MyListing4 {
  return {
    id: l.id, key: l.key, price: l.price, step: l.step, qty: l.qty,
    left: l.left, sold: l.sold, proceeds: l.proceeds,
    createdAt: l.createdAt, expiresAt: l.expiresAt, status: l.status,
    expired: l.status === "open" && l.expiresAt <= now,
  };
}

/**
 * **売り台**（品 → 段ごとの残り）。**名前・出品の id・出した時刻は出さない**（G-41）。
 * 自分の出品は数えない（買えないものを並べない）。
 * @param {Listing4[]} ls 売り台の出品
 * @param {string} uid 見る人
 * @param {number} now いま
 * @return {object[]} 品ごとの段
 */
export function board4(
  ls: readonly Listing4[],
  uid: string,
  now: number,
): {key: string; steps: {step: number; price: number; qty: number}[]}[] {
  const byKey = new Map<string, Map<number, {price: number; qty: number}>>();
  for (const l of ls) {
    if (!onSale4(l, now) || l.seller === uid) continue;
    const steps = byKey.get(l.key) ?? new Map();
    const had = steps.get(l.step) ?? {price: l.price, qty: 0};
    had.qty += l.left;
    steps.set(l.step, had);
    byKey.set(l.key, steps);
  }
  return [...byKey]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([key, steps]) => ({
      key,
      steps: [...steps].sort((a, b) => a[0] - b[0])
        .map(([step, v]) => ({step, price: v.price, qty: v.qty})),
    }));
}

/**
 * メディア素材と珍品の名前（動画素材は外食の料理、写真素材は名所の名前）。
 * 食材と料理の名前は画面が引く。
 * @param {string} key 品の鍵
 * @return {string | null} 名前
 */
export function mediaName4(key: string): string | null {
  const k = marketKind4(key);
  if (k?.head === "v") return dishOf(k.id)?.name ?? null;
  if (k?.head === "f") return landmarkOf(k.id)?.plot.name ?? null;
  if (k?.head === "r") return rareInfo4(k.id).name;
  return null;
}

/**
 * メディア素材と珍品の絵（持ち物と図鑑と同じ絵。動画素材は外食の料理、写真素材は名所）。
 * 売り台の品は自分の持ち物に無いことがあるので、市場の画面は絵をここから引く（VU-10）。
 * @param {string} key 品の鍵
 * @return {string | null} 絵の道
 */
export function mediaPic4(key: string): string | null {
  const k = marketKind4(key);
  if (k?.head === "v") return dishOf(k.id)?.photo ?? null;
  if (k?.head === "f") {
    const m = landmarkOf(k.id);
    return m ? landmarkView(m).photo : null;
  }
  if (k?.head === "r") {
    const {art} = rareInfo4(k.id);
    return art ? `/game/item/${art}.webp` : null;
  }
  return null;
}
