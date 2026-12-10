/**
 * **試しの回の端末の印**（決定の記録 0037）。本番の面を開く道具（`tip_e2e.mjs`・`tip_devices.mjs`）は、
 * ブラウザの箱を**ここの `tipContext` でだけ**作る。
 *
 * 箱を作るたびに、面のスクリプトより先に（`addInitScript`）端末ID（`site/lib/api.ts` の `clientId` が
 * 持つ `ayato-island-cid`）を「試しの頭 + 乱数」に置く。口（`functions/src/steps.ts` の `isTestCid`）は
 * この頭の端末の段を数えないので、**ログインの前の段（`open` など）も含めて**応援所の道のりの数
 * （`islandSteps`）に入らない。
 *
 * 頭の字は口（`functions/src/steps.ts` の `TEST_DEVICE`）から読む。**ここに写さない**（片方だけ直した日に黙ってずれる）。
 * 読めなければ箱を作らずに投げる（印の無い箱で本番を開くと、数に混ざる）。
 *
 * Playwright も Firebase も読まない（selftest がそのまま読み込んで、印の字と置きかたを確かめる。
 * `functions/selftest/sticky_ask_selftest.mjs` の 12）。
 */

import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { arrayBody, codeOnly, readConst, stringsIn } from "../sprites/tsread.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const stepsSrc = readFileSync(join(root, "functions/src/steps.ts"), "utf8");

/** 端末IDの頭（口の `TEST_DEVICE.prefix`）。形が違えば空にして、箱を作らせない */
export const TEST_PREFIX = (() => {
  const p = readConst(stepsSrc, "TEST_DEVICE").prefix ?? "";
  return /^[a-z]+-$/.test(p) ? p : "";
})();

/** 段の名前（口の `STEPS`）。回したあとに、口が印を書いていないかを引く */
export const STEP_NAMES = stringsIn(arrayBody(codeOnly(stepsSrc), "STEPS"));

/** 面が端末IDを置く鍵（`site/lib/api.ts` の `clientId`。selftest が同じ字かを見る） */
export const CID_KEY = "ayato-island-cid";

/**
 * 新しい試しの端末ID（頭 + 16進32桁。口の `isCid` の 8〜64字に入る）。
 * @return {string} 端末ID
 */
export function newTestCid() {
  if (!TEST_PREFIX) throw new Error("試しの端末の頭が読めない（functions/src/steps.ts の TEST_DEVICE）。数に混ざるので開かない");
  return `${TEST_PREFIX}${randomBytes(16).toString("hex")}`;
}

/**
 * 面のスクリプトより先に走る1本（`addInitScript` に渡す。**ブラウザの中で**走る）。
 * 端末IDを試しの字に置く。面が別の字を置いていても置き直す（`clientId` は在る字をそのまま使う）。
 * 置けない面（about:blank・よその枠）は何もしない
 * @param {{key: string, cid: string}} a 鍵と端末ID
 */
export function seedCid({ key, cid }) {
  try {
    if (localStorage.getItem(key) !== cid) localStorage.setItem(key, cid);
  } catch {
    /* localStorage が使えない面 */
  }
}

/** この回で置いた端末ID。回したあとに口の印を引くのに使う（**印字しない**） */
const issued = new Set();
/** 面が段の口（`POST /island-api/steps`）へ送った回数。**印が0枚を、送っていないせいにしない**ための対照 */
let sent = 0;

/**
 * 本番の面を開くブラウザの箱。**道具はこれでだけ箱を作る**（selftest が `newContext(` の在りかを数える）。
 * @param {object} browser Playwright のブラウザ
 * @param {object} opts `newContext` に渡す設定
 * @return {Promise<object>} 箱
 */
export async function tipContext(browser, opts = {}) {
  const cid = newTestCid();
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(seedCid, { key: CID_KEY, cid });
  issued.add(cid);
  ctx.on("request", (r) => {
    try {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/island-api/steps") sent += 1;
    } catch {
      /* URL でない要求 */
    }
  });
  return ctx;
}

/** @return {number} 面が段の口へ送った回数 */
export const stepsSent = () => sent;

/**
 * 日本時間の暦日（口の `jstDay` と同じ切りかた。段の数と印の日付はこれ）
 * @param {number} ms ミリ秒
 * @return {string} `YYYY-MM-DD`
 */
export const jstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * この回の端末に、口が書いた印（`islandRate/step-<段>_<日>_<端末ID>`）の数。**0 のはず。**
 * 印と数は口が同じ取引で書くので、印が無ければ数にも入っていない（`functions/src/steps.ts` の `countStep`）。
 * ほかの人の回が同じ時刻に来ても混ざらない（端末IDで引く）
 * @param {object} db Firestore（Admin SDK）
 * @param {string[]} days 日本時間の暦日
 * @return {Promise<number>} 印の枚数
 */
export async function stepMarks(db, days) {
  const refs = [];
  for (const cid of issued) for (const day of days) for (const s of STEP_NAMES) refs.push(db.doc(`islandRate/step-${s}_${day}_${cid}`));
  if (!refs.length) return 0;
  const snaps = await db.getAll(...refs);
  return snaps.filter((d) => d.exists).length;
}

/**
 * その日の段の数（`islandSteps/{日}`）。段の名前と人数だけ（誰かは持っていない書類）
 * @param {object} db Firestore（Admin SDK）
 * @param {string} day 日本時間の暦日
 * @return {Promise<Record<string, number> | null>} 段 → 人数。読めなければ null
 */
export async function stepCounts(db, day) {
  try {
    const d = (await db.doc(`islandSteps/${day}`).get()).data() ?? {};
    return Object.fromEntries(STEP_NAMES.map((s) => [s, Number(d[s]) || 0]));
  } catch {
    return null;
  }
}

/**
 * 回す前と後の段の数の違い（**段の名前と人数だけ**。公開のログに出してよい字）。
 * ほかの人の回も同じ日に入るので、合否には使わない（合否は `stepMarks`）
 * @param {Record<string, number> | null} a 前
 * @param {Record<string, number> | null} b 後
 * @return {string} 1行
 */
export function stepDiff(a, b) {
  if (!a || !b) return "読めなかった";
  const moved = STEP_NAMES.filter((s) => b[s] !== a[s]).map((s) => `${s} ${a[s]}→${b[s]}`);
  return moved.length ? `動いた段: ${moved.join("・")}（ほかの人の回も入る）` : "前と後で同じ";
}
