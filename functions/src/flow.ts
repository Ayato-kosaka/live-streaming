/**
 * 検索・AI の回答から島に着いた人のうち、何人が YouTube へ出たかを、
 * **数だけ**数える（#1262・#1200。決定の記録 0125・`docs/island-api.md` 17章）。
 *
 * ## 何を残すか
 *
 * `islandFlow/{YYYY-MM-DD}`（日本時間の暦日）1日1書類に、人数だけ。
 *
 *     {day, updatedAt,
 *      land: {<来かた>: {<着いた面の道>: 人数}},
 *      out:  {<来かた>: {<着いた面の道>: 人数}}}
 *
 * - `land` … 外から島に着いた
 * - `out` … その訪問で YouTube への外リンクを押した。**付けるのは着いた面**
 *   （押した面ではない）。同じ面の `land` で割ると、そのまま率になる
 *
 * **誰が来たかは残さない。** 同じ端末を1日1回だけ数える印を `islandRate` に
 * 置くのは `/steps`・`/visit` と同じ。違うのは3つ:
 *
 * - **着いた面の道を入れない**——入れると「この端末がどの面を見たか」の記録になる
 * - **端末IDの字を入れない**（`markOf` のハッシュ）。票や付箋の書類には端末IDと
 *   uid が並んでいるので、生の字で置くと目で突き合わせられる
 * - **きのうより前の印は、毎晩の島の集計が消す**（`python/island_daily_stats.py` の
 *   `sweep_flow_marks`）。ハッシュは計算し直せば当たるので、消すほうが本筋
 *
 * ## 受け取るもの
 *
 * 出来事・来かた・着いた面の道・着いた日・端末IDの5つだけ。出来事と来かたは
 * 下の表から、日はきょうかきのう、道は**本番の索引（sitemap）に在る面だけ**から選ばせる。参照元の URL・
 * 検索語・ホストの字は、受ける欄が無い（載せて送っても、どこにも入らない）。
 *
 * ## `out` は `land` を超えない
 *
 * 着いた知らせが届く前にリンクを押した・着いた知らせだけ落ちた、が起きる。
 * YouTube へ出た人は必ず島に着いているので、着いた印が無ければ**同じ取引で
 * 両方**を数える。率が100%を超えない。
 */

import {createHash} from "node:crypto";
import {logger} from "firebase-functions";
import {isTestCid} from "./steps";
import {jstDay} from "./streamEvents";

/** 数える出来事。画面（`site/lib/flow.ts`）と同じ字の並び（見張りが突き合わせる） */
export const FLOW_EVENTS = ["land", "out"] as const;
export type FlowEvent = (typeof FLOW_EVENTS)[number];

/**
 * 来かたの種類。**ホストをどれに落とすかの表は、画面の側に1つだけ**
 * （`site/lib/flow.ts` の `SOURCE_OF`）。口はホストを受け取らない。
 * 名前は変えない（変えると、前の日の数と並ばない）。
 */
export const FLOW_SOURCES = [
  /** 検索の結果 */
  "search",
  /** AI の回答 */
  "ai",
  /** YouTube（説明欄・コメント・概要） */
  "youtube",
  /** そのほかのサイト・アプリ */
  "other",
  /** 参照元が無い（ブックマーク・URL の直打ち・参照元を送らないアプリ） */
  "none",
] as const;
export type FlowSource = (typeof FLOW_SOURCES)[number];

export const isFlowEvent = (v: unknown): v is FlowEvent =>
  typeof v === "string" && (FLOW_EVENTS as readonly string[]).includes(v);
export const isFlowSource = (v: unknown): v is FlowSource =>
  typeof v === "string" && (FLOW_SOURCES as readonly string[]).includes(v);

/* ---------------- 島に実在する面 ---------------- */

/** 索引。**面の一覧の写しを、ここに持たない**（面は毎週増える。口を配り直すまで
    新しい面が数えられない、を作らないため、配られている索引をそのまま読む） */
const SITEMAP = "https://ayato-arigato.com/sitemap.xml";
/** 読み直す間隔 */
const PAGES_TTL_MS = 60 * 60 * 1000;
/** 載っていない道が来たときと、読めなかったときに、読み直してよい間隔。
    でたらめの道を投げ続けられても、索引を読むのはこの間隔に1回 */
const PAGES_RETRY_MS = 5 * 60 * 1000;
/** 索引を待つ長さ */
const PAGES_WAIT_MS = 5000;
/** 道の字数。いちばん長い面は42字（2026-12-24） */
const PATH_MAX = 200;

/**
 * 道を1つの書きかたにそろえる（末尾の斜線を落とす。頭の `/` が無ければ null）。
 * 問い合わせの字と `#` が付いてきたら、**落とさずに断る**（送らない決まりなので）。
 * @param {unknown} v 送られてきた道
 * @return {string | null} 道
 */
export function pageKey(v: unknown): string | null {
  if (typeof v !== "string" || v.length > PATH_MAX) return null;
  if (!v.startsWith("/") || /[?#\s]/.test(v)) return null;
  return v.replace(/\/+$/, "") || "/";
}

/**
 * 索引の字から、面の道を取り出す。
 * @param {string} xml sitemap.xml
 * @return {Set<string>} 道
 */
export function pagesIn(xml: string): Set<string> {
  const out = new Set<string>();
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    try {
      const p = pageKey(new URL(m[1]).pathname);
      if (p) out.add(p);
    } catch {
      /* 読めない行は、面として扱わない */
    }
  }
  return out;
}

/**
 * 本番の索引を読む。
 * @return {Promise<string>} sitemap.xml の字
 */
async function readSitemap(): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PAGES_WAIT_MS);
  try {
    const r = await fetch(SITEMAP, {signal: ctl.signal});
    if (!r.ok) throw new Error(`sitemap ${r.status}`);
    return await r.text();
  } finally {
    clearTimeout(timer);
  }
}

let pages: Set<string> | null = null;
/** 最後に読みに行った時刻（読めなかった回も入れる） */
let triedAt = -Infinity;
let reading: Promise<void> | null = null;

/**
 * 島に在る面か。**一覧が1度も読めていなければ null**（在る・無いを言わない）。
 * @param {string} page 道（`pageKey` を通したもの）
 * @param {number} now いまのミリ秒
 * @param {Function} read 索引を読む（試験では偽物を渡す）
 * @return {Promise<boolean | null>} 在れば true
 */
async function isPage(
  page: string,
  now: number,
  read: () => Promise<string>,
): Promise<boolean | null> {
  const age = now - triedAt;
  const want = age > PAGES_TTL_MS ||
    (age > PAGES_RETRY_MS && !pages?.has(page));
  if (want && !reading) {
    triedAt = now;
    reading = read()
      .then((xml) => {
        const got = pagesIn(xml);
        /* 空の索引で上書きしない（そのあいだの全員が「無い面」になる） */
        if (got.size) pages = got;
      })
      .catch(() => {
        /* 前に読めた一覧をそのまま使う */
      })
      .finally(() => {
        reading = null;
      });
  }
  if (reading) await reading;
  return pages ? pages.has(page) : null;
}

/* ---------------- 数える ---------------- */

/** 画面が作る端末ID（`crypto.randomUUID()`）の形。**自由な字を通さない**
    （ほかの口の `isCid` は長さしか見ない。ここは名前やメールを受けない） */
const CID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** この口ぜんぶで1分に数える数（実例ごとの手元の数）。1端末は印が止めるが、
    端末IDを作り直す連打は印では止まらない */
export const FLOW_PER_MIN_ALL = 300;
let minute = -1;
let allThisMinute = 0;

/** この実例がもう数えた印。**同じ端末の重ね送りに、みんなの1分の枠を
    使わせない**（Firestore も読まずに返せる）。いっぱいになったら空にする
    （忘れても、置き場の印が2回目を止める） */
const done = new Set<string>();
const DONE_MAX = 20000;

/** 試験のために、手元に覚えたものを空にする */
export function resetFlowForTest(): void {
  pages = null;
  triedAt = -Infinity;
  reading = null;
  minute = -1;
  allThisMinute = 0;
  done.clear();
}

/**
 * 手元の1分の枠を1つ取る。**あふれたら1分に1回だけ記録に残す**（残さないと、
 * 週の表には「少ない日」としか出ない）。
 * @param {number} now いまのミリ秒
 * @return {boolean} 取れたら true
 */
function takeMinute(now: number): boolean {
  const m = Math.floor(now / 60000);
  if (m !== minute) {
    minute = m;
    allThisMinute = 0;
  }
  allThisMinute += 1;
  if (allThisMinute === FLOW_PER_MIN_ALL + 1) {
    logger.warn("flow: 1分の枠を超えた。この1分は数えていない", FLOW_PER_MIN_ALL);
  }
  return allThisMinute <= FLOW_PER_MIN_ALL;
}

/**
 * 1日1回の印。書類IDは `<種別>_<日>_<ハッシュ>`（種別と日は、消すときに引く字）。
 * ハッシュに種別と日も混ぜるので、同じ端末の印どうしも字では並ばない。
 * @param {FlowEvent} ev 出来事
 * @param {FlowSource} from 来かた
 * @param {string} day 日本時間の暦日
 * @param {string} cid 端末ID
 * @return {object} 種別と書類ID
 */
function markOf(ev: FlowEvent, from: FlowSource, day: string, cid: string) {
  const kind = `flow-${ev}-${from}`;
  const hash = createHash("sha256").update(`${kind}_${day}_${cid}`)
    .digest("hex").slice(0, 32);
  return {kind, id: `${kind}_${day}_${hash}`};
}

type Db = FirebaseFirestore.Firestore;

/**
 * 1つ数える。**同じ端末・同じ出来事・同じ来かた・同じ日は、2回目から数えない。**
 *
 * 印と数を同じ取引で書く（`steps.ts` の `countStep` と同じ）。日は**着いた日**で、
 * 画面が言う（日付をまたいで見ていた人の「着いた」と「出た」が別の日に割れると、
 * どちらの日の率も狂う。口が前の日の印から当てると、毎日来る人のきょうの分が
 * きのうに付く）。
 * @param {Db} db Firestore
 * @param {string} cid 端末ID（呼ぶ側が形を確かめてから渡す）
 * @param {FlowEvent} ev 出来事
 * @param {FlowSource} from 来かた
 * @param {string} page 着いた面の道（在る面だと確かめたもの）
 * @param {string} day 着いた日（日本時間。きょうかきのうだと確かめたもの）
 * @param {number} now いまのミリ秒
 * @param {unknown} inc `FieldValue.increment(1)`
 * @return {Promise<boolean>} 数えたら true
 */
export async function countFlow(
  db: Db,
  cid: string,
  ev: FlowEvent,
  from: FlowSource,
  page: string,
  day: string,
  now: number,
  inc: unknown,
): Promise<boolean> {
  const mark = (e: FlowEvent) => {
    const {kind, id} = markOf(e, from, day, cid);
    const ref = db.collection("islandRate").doc(id);
    return {ref, row: {n: 1, kind, day, updatedAt: now}};
  };
  return db.runTransaction(async (tx) => {
    const seen = async (e: FlowEvent) => (await tx.get(mark(e).ref)).exists;
    const landed = await seen("land");
    if (ev === "land" ? landed : await seen("out")) return false;
    /* 読むのはここまで（Firestore の取引は、書いたあとに読めない） */
    const add: Record<string, unknown> = {day, updatedAt: now};
    if (!landed) {
      const m = mark("land");
      tx.set(m.ref, m.row);
      add.land = {[from]: {[page]: inc}};
    }
    if (ev === "out") {
      const m = mark("out");
      tx.set(m.ref, m.row);
      add.out = {[from]: {[page]: inc}};
    }
    tx.set(db.collection("islandFlow").doc(day), add, {merge: true});
    return true;
  });
}

/**
 * `POST /flow` の中身。返す字と番号を決めるだけで、Express には触らない。
 *
 * 安いところから先に断る: 字の形 → 索引（読み直しは5分に1回まで）→
 * この実例がもう数えたか → 1分の枠 → 取引。**枠を取るのは、取引まで行くものだけ**
 * （でたらめの道と重ね送りで、ほかの人の分を食わない）。
 * **試しの回の端末（`steps.ts` の `TEST_DEVICE`）は、何も書かずに「数えた後」と
 * 同じ返りにする。**
 * @param {object} deps 置き場・いまの時刻・足す印・索引の読みかた
 * @param {Record<string, unknown>} body 送られてきた体。**5つの欄しか読まない**
 * @return {Promise<object>} 番号と返す物
 */
export async function takeFlow(
  deps: {
    db: Db;
    now: number;
    inc: unknown;
    read?: () => Promise<string>;
  },
  body: Record<string, unknown>,
): Promise<{code: number; json: Record<string, unknown>}> {
  const no = (code: number, error: string) => ({code, json: {error}});
  const {event, from, cid, day} = body;
  if (!isFlowEvent(event)) return no(400, "bad event");
  if (!isFlowSource(from)) return no(400, "bad from");
  if (typeof cid !== "string" || !(isTestCid(cid) || CID.test(cid))) {
    return no(400, "bad cid");
  }
  if (typeof day !== "string" ||
      (day !== jstDay(deps.now) && day !== jstDay(deps.now - 86400000))) {
    return no(400, "bad day");
  }
  const page = pageKey(body.page);
  if (!page) return no(400, "bad page");
  if (isTestCid(cid)) return {code: 200, json: {counted: false}};
  const known = await isPage(page, deps.now, deps.read ?? readSitemap);
  if (known === null) return no(503, "pages unread");
  if (!known) return no(400, "bad page");
  const {id} = markOf(event, from, day, cid);
  if (done.has(id)) return {code: 200, json: {counted: false}};
  if (!takeMinute(deps.now)) return no(429, "too many now");
  if (done.size >= DONE_MAX) done.clear();
  /* 待つ前に覚える（同じ瞬間の重ね送りも止める）。書けなければ忘れる */
  done.add(id);
  try {
    const counted = await countFlow(
      deps.db, cid, event, from, page, day, deps.now, deps.inc,
    );
    return {code: 200, json: {counted}};
  } catch (e) {
    done.delete(id);
    throw e;
  }
}
