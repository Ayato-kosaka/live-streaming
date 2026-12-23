/**
 * 島のくらし（ゲーム）の**置き場**（`docs/island-db.md` 4.2 の h）。
 *
 * | 入れ物 | 何 | 書くのはここ |
 * | --- | --- | --- |
 * | `gamePlayers/{島}_{uid}` | くらし（持ち物・用事・山札・操作の控え） | 操作の取引 |
 * | `gamePlayers/{島}_{uid}/jewels/{id}` | ジュエル1件ずつ | `ledger.ts`・`tip.ts`・ここ |
 * | `gameIsland/{島}` | 島の開き（まとめ・開いた時刻・置かれたときの数と人数） | `GET /game/island` |
 * | `gameIsland/{島}/shards/{0..}` | 受け取り・届けたの数え札と遊んだ人の時刻 | 取引（`increment`） |
 * | `gameListings/{id}` | 市場の出品 | 市場の取引 |
 *
 * - **1つの操作は1つの取引**（G-92）。同じ番号の2度目は何も書かない
 * - 島の開きは**取引の外で読む。** 開いたものは閉じない（G-33）ので、古く読んでも
 *   「まだ開いていない」に見えるだけで、閉じたかまどを使わせることは無い。
 *   取引の中で読むと、1分ごとのまとめと全員の操作がぶつかる
 * - 数えは数え札に足し、まとめは1分に1回まで（G-93）
 * - 市場の買いは、出品の残りと買う人の残高を**同じ取引で**確かめる。売れたコインは
 *   出品に貯める。出した人のくらしは、買う人の取引で書かない（G-94）
 * - はじめのジュエル（`jewels/starter`）は、くらしを作る取引が一緒に書く（`newLife`）
 */

import * as admin from "firebase-admin";
import {randomBytes, randomInt} from "crypto";
import {logger} from "firebase-functions";
import {capHit} from "../capWatch";
import {
  GAME_ISLAND,
  MARKET,
  SKIP,
  type Listing,
  type MarketAct,
  type MarketBoard,
  type Me,
  type Why,
  type IslandState,
  type Act,
} from "./rules.gen";
import {
  addSeen,
  addToBag,
  islandStateOf,
  lifeOf,
  meOf,
  reduce,
  remember,
  rollup,
  starterLife,
  touchBag,
  type Got,
  type IslandView,
  type Life,
  type Shard,
} from "./reducer";
/* くらしの書類とジュエルの台帳は、章の島でなく台帳の接頭辞で引く（V-G04-6・VM-1・VM-2。
   章が変わっても同じ書類と台帳。島の書類と市場は章の島のまま） */
import {LEDGER_PREFIX, NAMES as NAMES4, switchOf} from "./v4/shape";
import {
  boardOf,
  fill,
  listingOf,
  priceAt,
  publicListing,
  type ListingDoc,
} from "./market";
import {
  JEWELS,
  PLAYERS,
  STARTER_GRANT,
  addGrant,
  grantsOf,
  lotDoc,
  lotsQuery,
  playerId,
  readBook,
  writeLots,
} from "./ledger";

if (admin.apps.length === 0) admin.initializeApp();
const db = admin.firestore();

/**
 * Firestore が「取引が閉じている」と答えたか
 * （`3 INVALID_ARGUMENT: Transaction is invalid or closed`）。
 *
 * 1人が操作を2つ並べて送ると（ジュエルの時短2つ。本物の Firestore の見本
 * （emulator）で31回に2回）、ぶつかって閉じられた取引に、あとの読みが
 * この答えを受ける。SDK は ABORTED ならやり直すが、これは引数の誤りに数えて
 * やり直さない（`@google-cloud/firestore` の `isRetryableTransactionError`）。
 * そのままでは口が 500 を返す（#1633 の見直し 9）。
 * @param {unknown} e 投げられたもの
 * @return {boolean} 閉じた取引の答えか
 */
function closedTx(e: unknown): boolean {
  const x = (e ?? {}) as {code?: unknown; message?: unknown};
  return x.code === 3 &&
    /Transaction is invalid or closed/i.test(String(x.message ?? ""));
}

/**
 * 取引を回す。**閉じた取引の答えだけ、同じ中身でもう1回だけ回す。**
 *
 * やり直しても2重にならない。1回目は読みで落ちて何も書いていない（書きは
 * 取引の終わりの1回だけ）。万一書き終わっていても、操作の番号（`op`）は同じ
 * 取引でくらしに控える（運営の付与は番号を書類の ID にする）ので、2回目は
 * 控えを見て前の結果を返すだけ（G-92）。2回目も落ちたら投げる（500。画面は
 * 同じ番号で数秒のうちに送り直す）。
 * @param {Function} fn 取引の中身
 * @return {Promise<T>} 中身の答え
 */
async function runTx<T>(
  fn: (tx: FirebaseFirestore.Transaction) => Promise<T>,
): Promise<T> {
  try {
    return await db.runTransaction(fn);
  } catch (e) {
    if (!closedTx(e)) throw e;
    logger.warn("game: transaction closed; retry once");
    return db.runTransaction(fn);
  }
}

/** 島の開き */
export const ISLANDS = "gameIsland";
/** 島の開きの下の数え札 */
export const SHARDS = "shards";
/** 市場の出品 */
export const LISTINGS = "gameListings";

/**
 * 数え札の数。受け取りが同じ1枚に集まると、書類1枚の書き込みの速さ
 * （1秒に1回ほど）で詰まる。10枚に散らす
 */
export const SHARD_COUNT = 10;
/** まとめの間（G-93） */
export const ROLLUP_MS = 60_000;
/** 温かいインスタンスに持つ島の開き。開いたものは閉じないので、古くても安全 */
const ISLAND_CACHE_MS = 30_000;
/** 売り台を数える窓 */
const BOARD_MAX = 2000;
/**
 * 温かいインスタンスに持つ売り台。CDN（`s-maxage=30`）と同じ長さ。
 * `?x=…` を付けた URL や関数の素の URL は CDN を通らないので、ここで持たないと
 * 1回ごとに `BOARD_MAX` 件まで読む（#1633 の見直し 3）
 */
export const BOARD_CACHE_MS = 30_000;
/** 1回の買いで見る候補の数。自分の出品と期限切れを飛ばしても足りるように */
const BUY_SCAN = 40;
/**
 * 1人の片づいていない出品を引く窓。**受け取らずに持てる数（`MARKET.maxUnclaimed`）の
 * 3倍**にして、上限が守られているかぎり、1人の出品は必ず全部この窓に入る
 * （`Me.listings` が黙って欠けない・出せる数の数えが窓で切れない）
 */
const OWN_MAX = MARKET.maxUnclaimed * 3;

/** 断ったか、通ったか（`me` は口が後で組む） */
export type Out = {ok: true; got?: Got} | {ok: false; why: Why};

const players = () => db.collection(PLAYERS);
const playerRef = (uid: string) =>
  players().doc(playerId(LEDGER_PREFIX, uid));
const islandRef = () => db.collection(ISLANDS).doc(GAME_ISLAND);
const listings = () => db.collection(LISTINGS);

/**
 * 自分の片づいていない出品を引く問い。
 * @param {string} uid 出した人
 * @return {FirebaseFirestore.Query} 問い
 */
function ownQuery(uid: string): FirebaseFirestore.Query {
  return listings()
    .where("seller", "==", uid)
    .where("live", "==", true)
    .limit(OWN_MAX);
}

/**
 * 引いた出品を読む（遊ぶ島のものだけ）。
 * @param {FirebaseFirestore.QuerySnapshot} snap 引いたもの
 * @return {ListingDoc[]} 出品
 */
function listingsOf(snap: FirebaseFirestore.QuerySnapshot): ListingDoc[] {
  const out: ListingDoc[] = [];
  snap.forEach((d) => {
    const l = listingOf(d.id, d.data() ?? {});
    if (l && l.island === GAME_ISLAND) out.push(l);
  });
  return out;
}

/**
 * くらしの書類に書く中身。**先にある欄（投げ銭の月の数など）は残す。**
 * 取引の中で読んだものに重ねるので、ほかの書き手の欄を落とさない。
 * @param {Life} life くらし
 * @param {Record<string, unknown>} had 読んだ中身
 * @param {number} now いま
 * @return {Record<string, unknown>} 書く中身
 */
function docOf(
  life: Life,
  had: Record<string, unknown>,
  now: number,
): Record<string, unknown> {
  /* 第1版の欄（おつかいの1本・注文・棚）は、第2版のくらしに移したので書き戻さない（決定の記録 0068） */
  const rest = {...had};
  for (const k of OLD_FIELDS) delete rest[k];
  return {...rest, ...JSON.parse(JSON.stringify(life)), updatedAt: now};
}

/** 第1版のくらしの欄。`lifeOf` が読み替えたあとは要らない */
const OLD_FIELDS = ["errand", "orders", "shelf"];

/* 山札の種（32bit）。**画面に渡さない** */
const newSeed = (): number => randomInt(0, 2 ** 32);
/* 券・出品の番号 */
const newId = (): string => randomBytes(16).toString("hex");

/* ------------------------------------------------------------ 島 */

let islandCache: {at: number; v: IslandView} | null = null;
let boardCache: {at: number; v: MarketBoard} | null = null;

/**
 * 島の開きの書類を読む。
 * @param {Record<string, unknown>} v 中身
 * @return {IslandView} 島の開き
 */
function viewOf(v: Record<string, unknown>): IslandView {
  const nums = (x: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (x && typeof x === "object") {
      for (const [k, n] of Object.entries(x as Record<string, unknown>)) {
        if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
      }
    }
    return out;
  };
  /* 予定地 → 鍵 → 数。形の違うもの（前の並びの base など）は捨てる
     （まだ置かれていない扱いになり、次のまとめで控え直す） */
  const nested = (x: unknown): Record<string, Record<string, number>> => {
    const out: Record<string, Record<string, number>> = {};
    if (x && typeof x === "object" && !Array.isArray(x)) {
      for (const [k, a] of Object.entries(x as Record<string, unknown>)) {
        if (a && typeof a === "object" && !Array.isArray(a)) out[k] = nums(a);
      }
    }
    return out;
  };
  return {
    cooks: nums(v.cooks),
    harvests: nums(v.harvests),
    errands: nums(v.errands),
    open: nums(v.open),
    base: nested(v.base),
    people: nums(v.people),
    first: typeof v.first === "number" && Number.isFinite(v.first) ?
      v.first : null,
  };
}

/**
 * 島の開き（温かいインスタンスでは30秒持つ）。
 * @param {number} now いま
 * @return {Promise<IslandView>} 島の開き
 */
export async function islandView(now: number): Promise<IslandView> {
  if (islandCache && Math.abs(now - islandCache.at) < ISLAND_CACHE_MS) {
    return islandCache.v;
  }
  const snap = await islandRef().get();
  const v = viewOf(snap.exists ? snap.data() ?? {} : {});
  islandCache = {at: now, v};
  return v;
}

/* ------------------------------------------------------------ 止める（目印） */

/**
 * **目印（`gameConfig/switch`）から決まる、いまの版の口の段**（VM-8・VM-38。緊急停止 2026-12-13）。
 *
 * | 目印 | 段 | いまの版の遊ぶ口（me・act・市場・運営のジュエル） | 誰でも読む2本（島の開き・売り台） |
 * | --- | --- | --- | --- |
 * | 無い・`v3` | `v3` | 通す（切り替えの前） | 開いたまま |
 * | `v4` | `v4` | 保守中（切り替えたあとは Ver.4 の口だけが書く） | 開いたまま（島の開きに `v4: true`） |
 * | `stop`・`check`・形が違う・読めない | `paused` | 保守中 | 保守中 |
 *
 * **いまの版の口は、Ver.4 の書類（`v` が 4）に書かない。** 目印が `v3` でも無いのでもないとき、いまの版の
 * 遊ぶ口は1日の枠を使わず、何も書かずに `maintenance`（503）と答える。画面がいまの版の島に落ちても、
 * いまの版の口で遊べず、Ver.4 の書類を書き換えない。
 */
export type Gate3 = "v3" | "v4" | "paused";

const switchRef = () => db.doc(`${NAMES4.config}/${NAMES4.switchDoc}`);

/**
 * 目印の書類の読みから段を決める（上の表）。
 * @param {object} d 書類の読み
 * @return {Gate3} 段
 */
export function gate3Of(d: {exists: boolean; data(): unknown}): Gate3 {
  if (!d.exists) return "v3";
  const sw = switchOf(d.data());
  if (!sw.readable) return "paused";
  if (sw.mode === "v3") return "v3";
  if (sw.mode === "v4") return "v4";
  return "paused";
}

/**
 * 目印を読む（取引の外。読めなければ保守中に倒す。表1-9: 目印が読めないときは開けない）。
 * @return {Promise<Gate3>} 段
 */
export async function gate3(): Promise<Gate3> {
  try {
    return gate3Of(await switchRef().get());
  } catch {
    return "paused";
  }
}

/**
 * 誰でも読む2本（島の開き・売り台）が、目印の段を温かいインスタンスで控えておく間。売り台の控え
 * （`BOARD_CACHE_MS`）と同じ長さにして、CDN の外れごとに目印を読み直さない。**遊ぶ口は控えを使わず毎回読み、
 * 書く取引の中でも読み直す**（止めてから遊べる時間を作らない）。誰でも読む2本は書かないか、島の数え札を
 * まとめるだけなので、止めてから最大30秒開いていても、遊ぶ人の書類は動かない
 */
export const GATE_CACHE_MS = BOARD_CACHE_MS;
let gateCache: {at: number; v: Gate3} | null = null;

/**
 * 誰でも読む2本のための目印の段（`GATE_CACHE_MS` 控える）。
 * @param {number} now いま
 * @return {Promise<Gate3>} 段
 */
export async function gate3Public(now: number): Promise<Gate3> {
  if (gateCache && Math.abs(now - gateCache.at) < GATE_CACHE_MS) {
    return gateCache.v;
  }
  const v = await gate3();
  gateCache = {at: now, v};
  return v;
}

/** いまの版の遊ぶ口の取引が、目印を読み直して止まったとき（取引ごと捨て、何も書かない） */
export class GamePaused extends Error {
  /** 作る */
  constructor() {
    super("game paused");
    this.name = "GamePaused";
  }
}

/**
 * 取引の中で目印を読み直し、`v3` でなければ止める（VM-8: 取引ごとに目印を読む）。**取引の最初の読みで呼ぶ。**
 * 口の入口で `v3` と読んだあとに目印が `stop` に替わっても、その取引は1字も書かない。
 * @param {FirebaseFirestore.Transaction} tx 取引
 */
async function mustPlay3(tx: FirebaseFirestore.Transaction): Promise<void> {
  if (gate3Of(await tx.get(switchRef())) !== "v3") throw new GamePaused();
}

/**
 * 取引の中で目印を読み直し、**止めているあいだだけ**止める（運営のジュエル。`v3` でも `v4` でも同じ台帳に付ける）。
 * @param {FirebaseFirestore.Transaction} tx 取引
 */
async function mustOpen(tx: FirebaseFirestore.Transaction): Promise<void> {
  if (gate3Of(await tx.get(switchRef())) === "paused") throw new GamePaused();
}

/**
 * 切り替えの目印（`gameConfig/switch`）が Ver.4 か。島の開き（誰でも読む口）に
 * `v4: true` を足すかを決める。ログインしていない人の画面は、Ver.4 の口に
 * 入れない（名乗らないと目印を読む前に断る）ので、どちらの島を描くかをここで知る。
 * 無い・読めない・ほかの段は false（いまの島のまま）。
 * @return {Promise<boolean>} Ver.4 なら true
 */
export async function v4Switched(): Promise<boolean> {
  return (await gate3()) === "v4";
}

/**
 * Ver.4 の形の島の書類か（移行と Ver.4 のまとめが `v: 4` を書く）。
 * @param {Record<string, unknown>} d 島の書類の中身
 * @return {boolean} Ver.4 の形なら true
 */
export function isV4Island(d: Record<string, unknown>): boolean {
  return d.v === 4;
}

/**
 * 島の開きを返す。**前のまとめから1分たっていれば、数え札をまとめ直す**
 * （G-93）。開いた時刻と、予定地が置かれたときの数（`base`。G-35）と人数（`people`。0054）は、
 * 一度書いたら動かさない（G-33）。
 * @param {number} now いま
 * @return {Promise<IslandState>} 答え
 */
export async function islandNow(now: number): Promise<IslandState> {
  const ref = islandRef();
  const snap = await ref.get();
  const had = snap.exists ? snap.data() ?? {} : {};
  const at = Number(had.rolledAt) || 0;
  /* **Ver.4 の形の島の書類は、いまの版のまとめで書かない**（読んで返すだけ）。いまの版のまとめは書類を
     丸ごと置き換えるので、書けば Ver.4 の印（`v`）と数え（`counts`）が消え、Ver.4 のまとめ
     （`v4/serve.ts` の `islandNow4`）が島を進めなくなる。2026-12-21、目印が Ver.4 のあいだも誰でも読む
     この口がまとめ続けて、本番の島クエストの帯が全部 0 で止まっていた（コンロ・旅の枠ほか） */
  if (isV4Island(had)) {
    return islandStateOf(GAME_ISLAND, viewOf(had), at || now);
  }
  if (at && now - at < ROLLUP_MS) {
    return islandStateOf(GAME_ISLAND, viewOf(had), at);
  }
  const out = await runTx(async (tx) => {
    const [cur, shards] = await Promise.all([
      tx.get(ref),
      tx.get(ref.collection(SHARDS)),
    ]);
    const c = cur.exists ? cur.data() ?? {} : {};
    const was = Number(c.rolledAt) || 0;
    /* 取引の中でも見直す（読んだあとに Ver.4 の形になっていたら、書かない） */
    if (isV4Island(c)) return {v: viewOf(c), at: was || now};
    /* 同じ1分に、ほかの誰かがまとめ終えていた */
    if (was && now - was < ROLLUP_MS) return {v: viewOf(c), at: was};
    const parts: Shard[] = [];
    shards.forEach((d) => {
      const x = d.data() ?? {};
      parts.push({cooks: x.cooks, harvests: x.harvests, errands: x.errands,
        active: x.active});
    });
    const was0 = viewOf(c);
    const r = rollup(parts, was0.open, was0.base, was0.people, now,
      was0.first ?? null);
    tx.set(ref, {island: GAME_ISLAND, cooks: r.cooks, harvests: r.harvests,
      errands: r.errands, open: r.open, base: r.base, people: r.people,
      first: r.first ?? null, rolledAt: now});
    return {v: r, at: now};
  });
  islandCache = {at: now, v: out.v};
  return islandStateOf(GAME_ISLAND, out.v, out.at);
}

/* ------------------------------------------------------------ くらし */

/** はじめてのくらしと、一緒に書く、はじめのジュエルの1件（無ければ null） */
type Born = {life: Life; starter: Record<string, unknown> | null};

/**
 * **はじめてのくらしを、取引の中で組む**（書かない。読みだけ）。呼ぶのは、
 * 取引の中で読んだくらしが「まだ始めていない」（`made` が無い）ときだけ。
 *
 * はじめのジュエル（`SKIP.starterJewels`。0051 決定5）を、くらしと**同じ取引で**付ける。
 * 2度は配らない守りは2つ: (1) くらしを作るのは、取引の中で `made` が無いと読めたときだけ
 * （ぶつかった取引はやり直して `made` を読む） (2) 1件は決まった名前（`STARTER_GRANT`）で、
 * もう在れば付けない（くらしの書類だけを作り直しても、もう一度は配らない）。
 * 期限はほかのジュエルと同じく付いた日から `SKIP.jewelDays` 日。負い目があれば、まず埋める。
 * @param {FirebaseFirestore.Transaction} tx 取引
 * @param {FirebaseFirestore.DocumentReference} ref くらし
 * @param {Record<string, unknown>} had 取引の中で読んだくらしの中身
 * @param {string} uid その人
 * @param {number} seed 山札の種
 * @param {number} now いま
 * @return {Promise<Born>} くらしと、はじめのジュエル
 */
async function newLife(
  tx: FirebaseFirestore.Transaction,
  ref: FirebaseFirestore.DocumentReference,
  had: Record<string, unknown>,
  uid: string,
  seed: number,
  now: number,
): Promise<Born> {
  const life = starterLife(LEDGER_PREFIX, uid, seed, now, had);
  const lot = await tx.get(ref.collection(JEWELS).doc(STARTER_GRANT));
  if (lot.exists || !(SKIP.starterJewels > 0)) return {life, starter: null};
  const g = lotDoc({
    id: STARTER_GRANT,
    n: SKIP.starterJewels,
    source: "starter",
    ref: STARTER_GRANT,
    now,
    days: SKIP.jewelDays,
  }, life.jewelDebt);
  life.jewelDebt = g.debt;
  return {life, starter: g.doc};
}

/**
 * はじめてのくらしを書く（取引の中で。読みを全部済ませたあと）。
 * @param {FirebaseFirestore.Transaction} tx 取引
 * @param {FirebaseFirestore.DocumentReference} ref くらし
 * @param {Born} born 組んだもの
 */
function writeStarter(
  tx: FirebaseFirestore.Transaction,
  ref: FirebaseFirestore.DocumentReference,
  born: Born,
): void {
  if (born.starter) {
    tx.set(ref.collection(JEWELS).doc(STARTER_GRANT), born.starter);
  }
}

/**
 * くらしを読む。**はじめての人には `STARTER` とはじめのジュエルで作る**（2度目は作らない）。
 * @param {string} uid その人
 * @param {number} now いま
 * @return {Promise<Life>} くらし
 */
export async function ensureLife(uid: string, now: number): Promise<Life> {
  const ref = playerRef(uid);
  const snap = await ref.get();
  const life = lifeOf(snap.exists ? snap.data() ?? {} : {});
  if (life) return life;
  const seed = newSeed();
  return runTx(async (tx) => {
    await mustPlay3(tx);
    const cur = await tx.get(ref);
    const had = cur.exists ? cur.data() ?? {} : {};
    const made = lifeOf(had);
    if (made) return made;
    const born = await newLife(tx, ref, had, uid, seed, now);
    tx.set(ref, docOf(born.life, had, now));
    writeStarter(tx, ref, born);
    return born.life;
  });
}

/**
 * 画面に返す形を組む。まだ始めていなければ null。
 * @param {string} uid その人
 * @param {number} now いま
 * @param {boolean} adsOn 広告（見本）を出せるか
 * @return {Promise<Me | null>} 答え
 */
export async function loadMe(
  uid: string,
  now: number,
  adsOn: boolean,
): Promise<Me | null> {
  const ref = playerRef(uid);
  const [snap, lots, own, island] = await Promise.all([
    ref.get(),
    lotsQuery(ref, now).get(),
    ownQuery(uid).get(),
    islandView(now),
  ]);
  const life = lifeOf(snap.exists ? snap.data() ?? {} : {});
  if (!life) return null;
  capHit("game ownQuery OWN_MAX", own.size, OWN_MAX);
  const mine: Listing[] = listingsOf(own)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(publicListing);
  return meOf(life, now, island, grantsOf(lots), mine, adsOn);
}

/**
 * 1つの操作を、1つの取引で行う（G-92）。
 * @param {string} uid その人
 * @param {Act} act 操作
 * @param {number} now いま
 * @param {boolean} adsOn 広告（見本）を出せるか
 * @param {boolean} character 描いたキャラクターを持つ人か（`wear` のときだけ口が引く。G-28）
 * @return {Promise<Out>} 結果
 */
export async function runAct(
  uid: string,
  act: Act,
  now: number,
  adsOn: boolean,
  character?: boolean,
): Promise<Out> {
  const ref = playerRef(uid);
  const island = await islandView(now);
  const seed = newSeed();
  const ticket = newId();
  const shard = randomInt(0, SHARD_COUNT);
  const wantsLots = (act.type === "skip" && act.source === "jewel") ||
    act.type === "tutorial.end";
  return runTx(async (tx): Promise<Out> => {
    /* 読みは1本ずつ（目印 → くらし → ジュエル）。並べても SDK は取引の番号を待って
       順に送るので遅くならず、閉じた取引の答えを受けるところも1つに絞れる */
    await mustPlay3(tx);
    const snap = await tx.get(ref);
    const lotsSnap = wantsLots ? await tx.get(lotsQuery(ref, now)) : null;
    const had = snap.exists ? snap.data() ?? {} : {};
    /* はじめての人は、はじめのジュエルと一緒に作る（書くのは通ったときだけ） */
    const was = lifeOf(had);
    const born = was ? null : await newLife(tx, ref, had, uid, seed, now);
    const life = was ?? (born as Born).life;
    const lots = lotsSnap ? grantsOf(lotsSnap) : [];
    const step = reduce(life, act, now, island,
      {adsOn, newId: ticket, lots, character});
    if (!step.ok) return {ok: false, why: step.why};
    /* **2度目は何も書かない**（前の結果を返すだけ） */
    if (step.dup) return {ok: true, ...(step.got ? {got: step.got} : {})};
    tx.set(ref, docOf(step.life, had, now));
    if (born) writeStarter(tx, ref, born);
    /* 島へのはね返りは、数え札1枚に1回で書く。受け取ったときは、遊んだ人の時刻も
       （共同クエストの人数の係数を、始まったまとめで数える。G-121） */
    const inc = admin.firestore.FieldValue.increment;
    const tallies: Record<string, unknown> = {};
    for (const e of step.effects) {
      if (e.kind === "cook") {
        tallies.cooks = {[e.slug]: inc(1)};
      } else if (e.kind === "harvest") {
        /* 作物は個数で数える（豊作の分も。G-117） */
        tallies.harvests = {[e.crop]: inc(e.n)};
      } else if (e.kind === "errand") {
        tallies.errands = {[e.tier]: inc(1)};
      } else {
        writeLots(tx, ref, e.updates);
      }
    }
    if (Object.keys(tallies).length) {
      tx.set(
        islandRef().collection(SHARDS).doc(String(shard)),
        {...tallies, active: {[uid]: now}},
        {merge: true},
      );
    }
    return {ok: true, ...(step.got ? {got: step.got} : {})};
  });
}

/* ------------------------------------------------------------ 市場 */

/**
 * 売り台（品 → 段ごとの残り）。名前は出さない。
 * @param {number} now いま
 * @return {Promise<MarketBoard>} 答え
 */
export async function boardNow(now: number): Promise<MarketBoard> {
  /* 温かいインスタンスでは30秒持つ（CDN を通らない叩きかたでも読みを増やさない） */
  if (boardCache && Math.abs(now - boardCache.at) < BOARD_CACHE_MS) {
    return boardCache.v;
  }
  const snap = await listings()
    .where("island", "==", GAME_ISLAND)
    .where("status", "==", "open")
    .limit(BOARD_MAX)
    .get();
  capHit("game boardNow BOARD_MAX", snap.size, BOARD_MAX);
  const v = {board: boardOf(listingsOf(snap), now), at: now};
  boardCache = {at: now, v};
  return v;
}

/** 市場の1回の取引の結果。`swept` は、見かけて下げた期限切れの出品の数 */
type MarketTry = {out: Out; swept: number};

/**
 * 市場の1操作を、1つの取引で行う。
 *
 * **買えなかったのに期限切れを下げた回は、1度だけ自分でやり直す**（同じ操作の
 * 番号で、新しい取引で）。期限が過ぎても受け取られていない出品は `open` のまま
 * 候補の窓（`BUY_SCAN`）の頭に並び、窓を埋めると、その先の売り中の出品に
 * 届かずに `sold-out` と答えてしまう（#1633 の見直し 1）。1回目の取引で
 * 見かけた期限切れを下げて書き終え、2回目は空いた窓で探し直すので、
 * 買う人は嘘の `sold-out` を見ない。2回目も期限切れで埋まっていれば
 * （窓の幅を超えて溜まっているとき）、その回は `sold-out` で、下げたぶんだけ次が通る。
 * @param {string} uid その人
 * @param {MarketAct} m 操作
 * @param {number} now いま
 * @return {Promise<Out>} 結果
 */
export async function runMarket(
  uid: string,
  m: MarketAct,
  now: number,
): Promise<Out> {
  const first = await marketTry(uid, m, now);
  if (!first.out.ok && first.out.why === "sold-out" && first.swept > 0) {
    return (await marketTry(uid, m, now)).out;
  }
  return first.out;
}

/**
 * 市場の1操作の、1回の取引。
 * @param {string} uid その人
 * @param {MarketAct} m 操作
 * @param {number} now いま
 * @return {Promise<MarketTry>} 結果と、下げた期限切れの数
 */
async function marketTry(
  uid: string,
  m: MarketAct,
  now: number,
): Promise<MarketTry> {
  const ref = playerRef(uid);
  const seed = newSeed();
  const id = newId();
  return runTx(async (tx): Promise<MarketTry> => {
    /* 読みが先。目印を読み直してから、どの操作も、くらしと、触る出品を同じ取引で読む */
    await mustPlay3(tx);
    const lRef = m.type === "cancel" ? listings().doc(m.id) : null;
    const [snap, own, one, cands] = await Promise.all([
      tx.get(ref),
      m.type === "list" || m.type === "claim" ?
        tx.get(ownQuery(uid)) : Promise.resolve(null),
      lRef ? tx.get(lRef) : Promise.resolve(null),
      m.type === "buy" ?
        tx.get(listings()
          .where("island", "==", GAME_ISLAND)
          .where("key", "==", m.key)
          .where("status", "==", "open")
          .where("price", "<=", priceAt(m.key, m.maxStep))
          .orderBy("price", "asc")
          .orderBy("createdAt", "asc")
          .limit(BUY_SCAN)) :
        Promise.resolve(null),
    ]);
    const had = snap.exists ? snap.data() ?? {} : {};
    /* はじめての人は、はじめのジュエルと一緒に作る（書くのは通ったときだけ） */
    const was = lifeOf(had);
    const born = was ? null : await newLife(tx, ref, had, uid, seed, now);
    const life = was ?? (born as Born).life;
    const hit = life.ops.find((o) => o.op === m.op);
    if (hit) {
      return {out: {ok: true, ...(hit.got ? {got: hit.got} : {})}, swept: 0};
    }
    let swept = 0;
    const no = (why: Why): MarketTry => ({out: {ok: false, why}, swept});
    const next: Life = JSON.parse(JSON.stringify(life));
    let got: Got | undefined;

    if (m.type === "list") {
      const mine = own ? listingsOf(own) : [];
      const openNow = mine
        .filter((l) => l.status === "open" && l.expiresAt > now).length;
      if (openNow >= MARKET.maxListings) return no("listing-limit");
      /* **受け取っていない出品が上限なら、先に受け取ってもらう**（#1633 の見直し 2）。
         1人の出品が `OWN_MAX` の窓を超えないので、`Me.listings` から黙って欠けない。
         売れ残りを受け取らずに出し続けて、買いの窓を期限切れで埋めることもできない */
      if (mine.length >= MARKET.maxUnclaimed) return no("listing-limit");
      if ((next.bag[m.key] ?? 0) < m.lot) return no("no-material");
      /* 出したものは袋から出す（売れるか、戻るまで出品が持つ） */
      addToBag(next.bag, m.key, -m.lot);
      tx.set(listings().doc(id), {
        island: GAME_ISLAND,
        seller: uid,
        key: m.key,
        price: priceAt(m.key, m.step),
        step: m.step,
        qty: m.lot,
        left: m.lot,
        sold: 0,
        proceeds: 0,
        createdAt: now,
        expiresAt: now + MARKET.hours * 3600_000,
        status: "open",
        live: true,
        updatedAt: now,
      });
    } else if (m.type === "cancel") {
      const l = one && one.exists ? listingOf(one.id, one.data() ?? {}) : null;
      /* **自分のものだけ。** ほかの人のものは「無い」と同じに答える */
      if (!l || !lRef || l.seller !== uid || l.island !== GAME_ISLAND ||
        l.status !== "open") {
        return no("gone");
      }
      addToBag(next.bag, l.key, l.left);
      next.coins += l.proceeds;
      if (l.proceeds > 0) got = {coins: l.proceeds};
      tx.set(lRef, {status: "cancelled", left: 0, proceeds: 0, live: false,
        updatedAt: now}, {merge: true});
    } else if (m.type === "buy") {
      const docs: ListingDoc[] = [];
      cands?.forEach((d) => {
        const l = listingOf(d.id, d.data() ?? {});
        if (l) docs.push(l);
      });
      /* **期限の過ぎた出品は、買えなかった回でも下げる**（#1633 の見直し 1）。
         売り台と窓の頭に残り続けると、その先の売り中の出品に届かない。
         残りは出した人が受け取るまで出品が持つ（`live` はそのまま）。
         ここで書いたものは、下で断って返っても取引と一緒に書き終わる */
      for (const l of docs) {
        if (l.status === "open" && l.expiresAt <= now) {
          tx.set(listings().doc(l.id), {status: "done", updatedAt: now},
            {merge: true});
          swept += 1;
        }
      }
      const f = fill(docs, m.qty, priceAt(m.key, m.maxStep), uid, now);
      if (f.bought === 0) return no("sold-out");
      if (next.coins < f.spent) return no("coins");
      const byId = new Map(docs.map((d) => [d.id, d]));
      for (const x of f.fills) {
        const l = byId.get(x.id);
        if (!l) continue;
        const left = l.left - x.n;
        /* **売れたコインは出品に貯める。** 出した人のくらしは書かない（G-94） */
        tx.set(listings().doc(x.id), {
          left,
          sold: l.sold + x.n,
          proceeds: l.proceeds + x.n * x.price - x.fee,
          status: left > 0 ? "open" : "done",
          updatedAt: now,
        }, {merge: true});
      }
      next.coins -= f.spent;
      addToBag(next.bag, m.key, f.bought);
      if (m.key.startsWith("d:")) addSeen(next.seen, m.key.slice(2));
      got = {bought: f.bought, spent: f.spent};
    } else {
      /* claim: 売り上げを受け取り、期限の過ぎたもの・下げたものの残りを戻す */
      let coins = 0;
      let touched = 0;
      for (const l of own ? listingsOf(own) : []) {
        const expired = l.status === "open" && l.expiresAt <= now;
        const back = expired || l.status !== "open" ? l.left : 0;
        if (l.proceeds <= 0 && back <= 0) continue;
        touched += 1;
        coins += l.proceeds;
        addToBag(next.bag, l.key, back);
        const status = expired ? "done" : l.status;
        tx.set(listings().doc(l.id), {
          proceeds: 0,
          left: l.left - back,
          status,
          live: status === "open",
          updatedAt: now,
        }, {merge: true});
      }
      if (!touched) return no("gone");
      next.coins += coins;
      got = {coins};
    }

    touchBag(next, life.bag, now);
    remember(next, m.op, got);
    tx.set(ref, docOf(next, had, now));
    if (born) writeStarter(tx, ref, born);
    return {out: {ok: true, ...(got ? {got} : {})}, swept};
  });
}

/* ------------------------------------------------------------ ジュエル */

/**
 * 運営がジュエルを付ける（テスト・試験・お詫び）。**同じ操作の番号では1回だけ。** 台帳
 * （`gamePlayers/{接頭辞}_{uid}/jewels`）は Ver.4 も同じものを読むので、切り替えのあとも同じ所へ付ける。
 * 本物の投げ銭からの付与は `tip.ts` の `recordPaid`（止めてある。G-55）。
 * @param {string} uid 付ける相手
 * @param {number} n 数
 * @param {string} source 出どころ（`test` か `operator`）
 * @param {string} op 操作の番号
 * @param {number} now いま
 * @return {Promise<boolean>} 付けたか（false はもう付けてあった）
 */
export async function grantByOperator(
  uid: string,
  n: number,
  source: "test" | "operator",
  op: string,
  now: number,
): Promise<boolean> {
  const id = `${source}_${op}`;
  return runTx(async (tx) => {
    await mustOpen(tx);
    const book = await readBook(tx, db, LEDGER_PREFIX, uid, now);
    const g = await tx.get(book.player.collection(JEWELS).doc(id));
    if (g.exists) return false;
    addGrant(tx, book, {id, n, source, ref: op, now, days: SKIP.jewelDays});
    return true;
  });
}
