/**
 * **どの入口が見えて、押されたか**と、来た人・ゲーム・ログインの段を、人数だけで数える
 * （経営 E2・B1・D3。決定の記録 0143・`docs/island-api.md` 18章）。
 *
 * ## 何を残すか
 *
 * `islandTally/{YYYY-MM-DD}`（日本時間の暦日）1日1書類に、人数だけ。
 *
 *     {day, updatedAt,
 *      see:  {<人の区分>: {<場所>: {<行き先>: 人数}}},
 *      tap:  {<人の区分>: {<場所>: {<行き先>: 人数}}},
 *      next: {<人の区分>: {<行き先>: 人数}},
 *      did:  {<人の区分>: {<段>: 人数}},
 *      came: {<来かた>: {first: 人数, again: 人数}}}
 *
 * ## 誰が・どの順に・何を押したかは、口の側に1つも残さない
 *
 * `/flow` と `/steps` は「この端末はきょう、これを数えた」の印を、数えるもの1つに1枚置く。
 * ここで同じことをすると、印を並べたものが**1台の行動の一覧**になる。だから1日1回にするのは
 * **端末の側**（`site/lib/tally.ts` の覚え書き。その日のうちだけ持つ）で、口が置くのは
 * 「この端末はきょう何回届けたか」の回数1つだけ（`islandRate/tally_<日>_<ハッシュ>`）。
 * 連打の歯止めに使い、きのうより前の分は毎晩の島の集計が消す。
 *
 * 端末の側を信じるので、作り物の要求で数を膨らませることはできる。膨らむのは1台で
 * 1日 `TALLY_PER_DAY` 回・全体で1分 `TALLY_PER_MIN_ALL` 回まで。**この数でお金も特典も動かない。**
 *
 * ## 受け取るもの
 *
 * 日・端末ID・人の区分・項目の並びの4つだけ。項目は下の表の字の組でなければ捨てる
 * （1つ捨てても、ほかは数える。画面のほうが先に新しくなるので、知らない字で全部を落とさない）。
 * 自由な字を受け取る欄は無い。
 */

import {createHash} from "node:crypto";
import {logger} from "firebase-functions";
import {FLOW_SOURCES} from "./flow";
import {isTestCid} from "./steps";
import {jstDay} from "./streamEvents";

/* ---------------- 表。画面（`site/lib/tally.ts`）と同じ字の並び ---------------- */

/** 人の区分（`docs/spec/concept.md` のターゲット）。はじめて来た日と来かたから、画面が決める */
export const TALLY_WHO = [
  /** T3: 検索・AI の回答からはじめて来て、28日以内 */
  "search",
  /** T2: そのほかの道ではじめて来て、28日以内 */
  "recent",
  /** T1: はじめて来た日から28日を過ぎた（数え始める前から来ていた端末も） */
  "usual",
] as const;

/** 島のページ（道の1段目。`home` はトップ、`guide` は街のガイド） */
export const TALLY_PAGES = [
  "home", "about", "all", "apps", "board", "cards", "friends", "goods",
  "guide", "island", "kitchen", "legends", "me", "months", "play", "privacy",
  "roulette", "streams", "tip", "tokushoho", "travel", "updates",
] as const;

/** 押した・見えた場所。ページの名前は「そのページの本文」 */
export const TALLY_SPOTS = [
  /** トップの島の絵・4つの章・足もと */
  "home-isle", "home-next", "home-now", "home-past", "home-watch", "home-foot",
  /** 「今夜の配信」の案内（どのページにも出るもの） */
  "tonight",
  /** トップのほかのページの、看板と足もと */
  "nav", "foot",
  /** ゲームの画面の中 */
  "game",
  ...TALLY_PAGES,
] as const;

/** 行き先。ページ・外のサイト・その場の操作 */
export const TALLY_TOS = [
  ...TALLY_PAGES,
  "yt", "doneru", "nanitabeyo", "suzuri", "sns", "ext",
  /** ゲームを始める・ログインする */
  "walk", "signin",
] as const;

/**
 * 段。1人1日1回。
 * - ゲーム: 開いた・ログインして開いた・前の日にも開いた・
 *   思い出の場面を見た・その場で再生した・開いた日に YouTube へ移った
 * - ログイン: ボタンが見えた・押した・できた
 */
export const TALLY_DIDS = [
  /** サイトを開いた・ログインしている・YouTube へ移った */
  "visit", "signed", "yt",
  /** トップを見た・見た日に YouTube へ移った */
  "home", "home_yt",
  "game_open", "game_signed", "game_back",
  "game_memory", "game_play", "game_yt",
  "signin_see", "signin_go", "signin_ok",
] as const;

export const TALLY_ONCE = ["first", "again"] as const;

const has = (list: readonly string[], v: unknown): v is string =>
  typeof v === "string" && list.includes(v);

/**
 * 項目1つを、書類の中の置き場にする。**表に無い字の組は null**（捨てる）。
 * @param {unknown} item 空白で区切った字（例 `tap home-now streams`）
 * @param {string} who 人の区分（表に在ると確かめたもの）
 * @return {string[] | null} 書類の中の道
 */
export function placeOf(item: unknown, who: string): string[] | null {
  if (typeof item !== "string" || item.length > 60) return null;
  const [kind, a, b, ...rest] = item.split(" ");
  if (rest.length) return null;
  if (kind === "see" || kind === "tap") {
    return has(TALLY_SPOTS, a) && has(TALLY_TOS, b) ? [kind, who, a, b] : null;
  }
  if (kind === "came") {
    return has(FLOW_SOURCES, a) && has(TALLY_ONCE, b) ? [kind, a, b] : null;
  }
  if (b !== undefined) return null;
  if (kind === "next") return has(TALLY_TOS, a) ? [kind, who, a] : null;
  if (kind === "did") return has(TALLY_DIDS, a) ? [kind, who, a] : null;
  return null;
}

/* ---------------- 歯止め ---------------- */

/** 画面が作る端末ID（`crypto.randomUUID()`）の形。`flow.ts` と同じ */
const CID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** 1回に受け取る項目の数。画面の1回分（`TALLY_BATCH`）と同じ */
export const TALLY_BATCH = 100;
/** 1台が1日に届けられる回数 */
export const TALLY_PER_DAY = 60;
/** この口ぜんぶで1分に数える回数（実例ごと） */
export const TALLY_PER_MIN_ALL = 300;
let minute = -1;
let allThisMinute = 0;

/** 試験のために、手元に覚えたものを空にする */
export function resetTallyForTest(): void {
  minute = -1;
  allThisMinute = 0;
}

/**
 * 手元の1分の枠を1つ取る。あふれたら1分に1回だけ記録に残す。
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
  if (allThisMinute === TALLY_PER_MIN_ALL + 1) {
    logger.warn("tally: 1分の枠を超えた。この1分は数えていない", TALLY_PER_MIN_ALL);
  }
  return allThisMinute <= TALLY_PER_MIN_ALL;
}

/* ---------------- 数える ---------------- */

type Tree = {[key: string]: Tree | unknown};

/**
 * `POST /tally` の中身。返す字と番号を決めるだけで、Express には触らない。
 * @param {object} deps 置き場・いまの時刻・足す印
 * @param {Record<string, unknown>} body 送られてきた体。**4つの欄しか読まない**
 * @return {Promise<object>} 番号と返す物
 */
export async function takeTally(
  deps: {db: FirebaseFirestore.Firestore; now: number; inc: unknown},
  body: Record<string, unknown>,
): Promise<{code: number; json: Record<string, unknown>}> {
  const no = (code: number, error: string) => ({code, json: {error}});
  const {day, cid, who, items} = body;
  if (typeof cid !== "string" || !(isTestCid(cid) || CID.test(cid))) {
    return no(400, "bad cid");
  }
  if (typeof day !== "string" ||
      (day !== jstDay(deps.now) && day !== jstDay(deps.now - 86400000))) {
    return no(400, "bad day");
  }
  if (!has(TALLY_WHO, who)) return no(400, "bad who");
  if (!Array.isArray(items) || !items.length || items.length > TALLY_BATCH) {
    return no(400, "bad items");
  }
  const add: Tree = {};
  let counted = 0;
  /* 同じ項目が2つ入っていても、1回に1つ */
  for (const item of new Set(items)) {
    const place = placeOf(item, who);
    if (!place) continue;
    counted += 1;
    let at = add;
    for (const k of place.slice(0, -1)) at = (at[k] ??= {}) as Tree;
    at[place[place.length - 1]] = deps.inc;
  }
  if (!counted) return no(400, "bad items");
  if (isTestCid(cid)) return {code: 200, json: {counted: 0}};
  if (!takeMinute(deps.now)) return no(429, "too many now");

  const hash = createHash("sha256").update(`tally_${day}_${cid}`)
    .digest("hex").slice(0, 32);
  const mark = deps.db.collection("islandRate").doc(`tally_${day}_${hash}`);
  const ok = await deps.db.runTransaction(async (tx) => {
    const n = Number((await tx.get(mark)).data()?.n ?? 0);
    if (n >= TALLY_PER_DAY) return false;
    /* 印に入れるのは回数だけ。**何を届けたかは入れない** */
    tx.set(mark, {n: n + 1, kind: "tally", day, updatedAt: deps.now});
    tx.set(
      deps.db.collection("islandTally").doc(day),
      {day, updatedAt: deps.now, ...add},
      {merge: true},
    );
    return true;
  });
  return ok ? {code: 200, json: {counted}} : no(429, "too many today");
}
