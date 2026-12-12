/**
 * 画面で起きた出来事を1件、Cloud Logging に1行だけ残す口
 * （`POST /island-api/clientlog`。決定の記録 0086・`docs/island-api.md` 16章）。
 *
 * ## なぜ要るか
 *
 * 2026-12-11 の付箋「画面が一部しか表示されない」を調べたとき、口の記録は
 * 全部成功で、画面の側で何が起きたかを確かめる記録がどこにも無かった。
 * 原因は推定でしか言えなかった（記録 #381）。画面の側の出来事（描画のエラー・
 * 未処理の例外・描く置き場の喪失・歩く画面の段上げ）を、ここで1行ずつ残す。
 *
 * ## 残す先は Cloud Logging だけ
 *
 * `logger.warn("clientlog", {…})` の構造化の1行。**Firestore には書かない**
 * （1日の枠を数える `islandRate` だけは、ほかの口と同じものを借りる）。
 * 読むのは `python/admin/clientlog_read.py`（公開のログには件数だけ）。
 *
 * ## 誰でも叩ける口なので、安いところから先に捨てる
 *
 * | 順 | 何を見るか | 外れたら |
 * | --- | --- | --- |
 * | 1 | 本文の大きさ（`CLIENTLOG_MAX_BYTES`） | 捨てる |
 * | 2 | 欄の形（種類・道・版・端末・段・字の型） | 捨てる |
 * | 3 | この口ぜんぶで1分あたり（`CLIENTLOG_PER_MIN_ALL`。手元の数） | 捨てる |
 * | 4 | 誰か（ID トークンの uid、無ければ端末ID） | 捨てる |
 * | 5 | 1人1日あたり（`CLIENTLOG_PER_DAY`。`islandRate`） | 捨てる |
 *
 * **返事はいつも中身の無い 204。** 捨てたかどうかも言わない（画面は何もしない）。
 *
 * ## 書かないもの
 *
 * - **体の uid は読まない。** uid は ID トークンからだけ読む
 * - 名前・メール・入力した字・URL の問い合わせ・IP・端末ID は書かない。
 *   体に載ってきても、決めた欄のほかは1つも読まない。字（`msg`・`stack`）は
 *   画面の側でも削ってあるが、ここでもう一度削る（`scrub`）
 */

import {logger} from "firebase-functions";
import {ENV_BROWSERS, ENV_DEVICES} from "./askGuard";

/** 道。Hosting の前置き（`/island-api`）は口の入口で落としてある */
export const CLIENTLOG_PATH = "/clientlog";

/**
 * 受ける出来事の種類。**画面（`site/components/clientlog/send.ts`）と同じ並び**
 * （`functions/selftest/clientlog_selftest.mjs` が突き合わせる）。
 */
export const CLIENTLOG_KINDS: readonly string[] = [
  "render", // 部品の描画のエラー（受け止めの `componentDidCatch`）
  "error", // 未処理の例外（`window` の `error`）
  "rejection", // 未処理の Promise の失敗（`unhandledrejection`）
  "gl-lost", // 描く置き場（WebGL）を失って戻らず、段を上げた
  "lite", // 前に落ちた印から、歩く画面の段を上げて始めた
];
const KINDS = new Set(CLIENTLOG_KINDS);

/** 本文の大きさの上限（バイト）。画面と同じ数 */
export const CLIENTLOG_MAX_BYTES = 2 * 1024;
/** 1人（uid か端末ID）が1日に残せる行数 */
export const CLIENTLOG_PER_DAY = 50;
/** この口ぜんぶで1分に受ける行数（実例ごとの手元の数。端末IDを作り直す連打の栓） */
export const CLIENTLOG_PER_MIN_ALL = 300;
/** エラーの字の先頭の字数。画面と同じ数 */
export const CLIENTLOG_MSG_MAX = 200;
/** 呼び出し履歴の先頭の行数。画面と同じ数 */
export const CLIENTLOG_STACK_LINES = 8;
/** 履歴の1行の字数 */
const STACK_LINE_MAX = 200;
/** 板や部品の名前の字数 */
const PART_MAX = 40;
/** 道の字数 */
const PATH_MAX = 200;
/** 版（ビルドの印。`NEXT_PUBLIC_BUILT_AT` の ISO の字） */
const BUILD = /^[0-9A-Za-z:.-]{1,40}$/;
/** 段（`site/components/game/guard.ts` の `Lite`） */
const LITE_MAX = 3;

/** 書く1行。**ここに無い欄は書かない** */
export type ClientLogLine = {
  kind: string;
  path: string;
  part?: string;
  msg?: string;
  stack?: string[];
  build: string;
  device: string;
  lite?: number;
  /** 画面の時計の時刻（ISO）。読めなければ null（受けた時刻はログの時刻） */
  at: string | null;
  /** ID トークンから読んだ uid。ログインしていなければ無い */
  uid?: string;
};

/** 口が受け取るもの。Express の req から要るものだけ */
export type ClientLogReq = {
  method: string;
  path: string;
  /** Authorization ヘッダ */
  auth?: string;
  /** 本文。JSON なら物、`text/plain`（sendBeacon）なら字 */
  body: unknown;
  /** 届いた本文の長さ（バイト）。測れなければ null */
  bytes: number | null;
};

/** 返す側。Express の res のうち、ここで使うものだけ */
export type ClientLogRes = {
  set(k: string, v: string): unknown;
  status(n: number): ClientLogRes;
  end(): unknown;
};

/** 外から渡すもの。試験では偽物を渡す */
export type ClientLogDeps = {
  /** 合言葉を確かめて uid を返す（`idToken.ts` の `verifiedUid`）。だめなら投げる */
  uidOf: (idToken: string) => Promise<string>;
  /** 1日の枠を1つ取る（`islandApi.ts` の `takeQuota`） */
  takeQuota: (key: string, kind: string, limit: number) => Promise<boolean>;
  /** 1行書く。省くと `logger.warn` */
  write?: (line: ClientLogLine) => void;
  now?: () => number;
};

/* ---- 手元で数える1分の枠（`alertLog.ts` と同じ作り）----
   **1分ごとに丸ごと捨てる。** 本当の上限は「実例の数 × これ」 */
let minute = -1;
let allThisMinute = 0;

/** 試験のために手元の数を空にする */
export function resetClientLogForTest(): void {
  minute = -1;
  allThisMinute = 0;
}

/**
 * 手元の1分の枠を1つ取る。
 * @param {number} now いまの時刻（ms）
 * @return {boolean} 取れたら true
 */
function takeMinute(now: number): boolean {
  const m = Math.floor(now / 60000);
  if (m !== minute) {
    minute = m;
    allThisMinute = 0;
  }
  if (allThisMinute >= CLIENTLOG_PER_MIN_ALL) return false;
  allThisMinute += 1;
  return true;
}

// 端末IDの形（`islandApi.ts` の `isCid` と同じ）
const isCid = (v: unknown): v is string =>
  typeof v === "string" && v.length >= 8 && v.length <= 64;

/** 制御文字（改行・タブを含む）。1行の字に入れない */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]+/g;

/** そのまま残してよい、引用符の中の字（口の断りの札のような、小文字の英字だけの短いもの） */
const CODEISH = /^[a-z0-9 _.:/-]{0,24}$/;

/**
 * エラーの字から、残してはいけないものを削る。**画面の `scrub` と同じ決め。**
 *
 * - URL の問い合わせの字と `#` から先（`?token=…` などを残さない）
 * - 道の問い合わせの字（`/island-api/x?name=…`）
 * - メールの形
 * - 二重引用符の中の字（入力した字がエラーの字に混ざる形。`"…" is not valid
 *   JSON` など）。口の断りの札のような、小文字の英字だけの短いものは残す
 * - チャンネルID（`UC…22字`）
 * @param {string} s 字
 * @return {string} 削った字
 */
export function scrub(s: string): string {
  return s
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s?#"'`<>]*)[?#][^\s"'`<>)]*/gi,
      "$1")
    .replace(/(\/[\w\-./%]*)\?[^\s"'`<>)]*/g, "$1")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "<mail>")
    .replace(/"([^"\n]*)"/g, (m, inner: string) =>
      CODEISH.test(inner) ? m : "\"…\"")
    .replace(/UC[A-Za-z0-9_-]{22}/g, "UC…");
}

/**
 * 道を、残してよい形にする。問い合わせの字と `#` から先は落とす。
 * @param {unknown} v 送られてきた道
 * @return {string | null} 道。形が違えば null
 */
export function pathOf(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const p = v.split(/[?#]/)[0];
  if (!p.startsWith("/") || p.length > PATH_MAX || /\s/.test(p)) return null;
  return p.replace(/UC[A-Za-z0-9_-]{22}/g, "UC…");
}

/**
 * 字の欄を1つ読む。無ければ undefined、字でなければ false（形が違う）。
 * @param {unknown} v 送られてきた値
 * @return {string | undefined | false} 字
 */
function text(v: unknown): string | undefined | false {
  if (v === undefined || v === null || v === "") return undefined;
  return typeof v === "string" ? v : false;
}

/**
 * 送られてきた本文を、書く1行にする。**形が違えば理由を返す。**
 * uid はここでは決めない（体の uid は読まない）。
 * @param {unknown} raw 送られてきた本文（物か、JSON の字）
 * @param {number} now いまの時刻（ms）
 * @return {object | string} 1行と端末ID（`{line, cid}`）か、理由
 */
export function lineOf(
  raw: unknown,
  now: number,
): {line: ClientLogLine; cid: string | null} | string {
  let body = raw;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return "not json";
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "not an object";
  }
  const b = body as Record<string, unknown>;
  const kind = typeof b.kind === "string" ? b.kind : "";
  if (!KINDS.has(kind)) return "unknown kind";
  const path = pathOf(b.path);
  if (!path) return "bad path";
  const build = typeof b.build === "string" ? b.build : "";
  if (!BUILD.test(build)) return "bad build";
  /* 端末は「種類/ブラウザ」（`site/lib/ask.ts` の `envOfThisDevice` の2欄）。
     並びは応援所の手がかりと同じものを借りる（2か所に別の並びを置かない） */
  const dev = typeof b.device === "string" ? b.device.split("/") : [];
  if (dev.length !== 2 ||
    !(ENV_DEVICES as readonly string[]).includes(dev[0]) ||
    !(ENV_BROWSERS as readonly string[]).includes(dev[1])) {
    return "bad device";
  }
  let lite: number | undefined;
  if (b.lite !== undefined && b.lite !== null) {
    if (typeof b.lite !== "number" || !Number.isInteger(b.lite) ||
      b.lite < 0 || b.lite > LITE_MAX) {
      return "bad lite";
    }
    lite = b.lite;
  }
  const part = text(b.part);
  const msg = text(b.msg);
  const stack = text(b.stack);
  if (part === false || msg === false || stack === false) return "bad text";
  /* 画面の時計は信じすぎない。数でなければ形が違う。2020年より前・1日より先は
     読めないものとして null（受けた時刻はログの時刻が持つ） */
  if (typeof b.at !== "number" || !Number.isFinite(b.at)) return "bad at";
  const at = b.at >= Date.UTC(2020, 0, 1) && b.at <= now + 86400000 ?
    new Date(b.at).toISOString() : null;
  const line: ClientLogLine = {kind, path, build, device: dev.join("/"), at};
  if (part) line.part = part.replace(CONTROL, " ").slice(0, PART_MAX);
  if (msg) {
    line.msg = scrub(msg.replace(CONTROL, " ")).slice(0, CLIENTLOG_MSG_MAX);
  }
  if (stack) {
    line.stack = stack.split(/\r?\n/)
      .map((x) => scrub(x.replace(CONTROL, " ").trim()))
      .filter((x) => x)
      .slice(0, CLIENTLOG_STACK_LINES)
      .map((x) => x.slice(0, STACK_LINE_MAX));
  }
  if (lite !== undefined) line.lite = lite;
  return {line, cid: isCid(b.cid) ? b.cid : null};
}

/**
 * 既定の書き先。`clientlog` の印の、構造化の1行
 * （最後の引数の物が jsonPayload の欄になる）。
 * @param {ClientLogLine} line 書く1行
 */
function toLogging(line: ClientLogLine): void {
  logger.warn("clientlog", {...line});
}

/**
 * 1件受けて、通れば1行書く。**投げない**（どこで外れても何もしないで返る）。
 * @param {ClientLogReq} q 受け取ったもの
 * @param {ClientLogDeps} deps 外から渡すもの
 * @return {Promise<void>} 終わり
 */
async function take(q: ClientLogReq, deps: ClientLogDeps): Promise<void> {
  const now = (deps.now ?? Date.now)();
  // 1. 大きさ。読む前に、届いた長さで捨てる
  const bytes = q.bytes ?? Buffer.byteLength(
    typeof q.body === "string" ? q.body : JSON.stringify(q.body ?? {}));
  if (bytes > CLIENTLOG_MAX_BYTES) return;
  // 2. 形
  const got = lineOf(q.body, now);
  if (typeof got === "string") return;
  // 3. 口ぜんぶの1分の枠
  if (!takeMinute(now)) return;
  // 4. 誰か。**uid は合言葉からだけ。** 確かめられなければ端末IDで数える
  let uid: string | null = null;
  const m = /^Bearer (.+)$/.exec(q.auth ?? "");
  if (m) {
    try {
      uid = await deps.uidOf(m[1]);
    } catch {
      uid = null;
    }
  }
  const key = uid ?? got.cid;
  if (!key) return;
  // 5. 1人1日の枠
  if (!(await deps.takeQuota(key, "clientlog", CLIENTLOG_PER_DAY))) return;
  const line = uid ? {...got.line, uid} : got.line;
  (deps.write ?? toLogging)(line);
}

/**
 * 画面の出来事を受ける口。**扱った道なら true を返す。** 返事はいつも 204。
 * @param {ClientLogReq} q 受け取ったもの
 * @param {ClientLogRes} res 返す先
 * @param {ClientLogDeps} deps 外から渡すもの
 * @return {Promise<boolean>} ここで扱ったかどうか
 */
export async function handleClientLog(
  q: ClientLogReq,
  res: ClientLogRes,
  deps: ClientLogDeps,
): Promise<boolean> {
  if (q.path !== CLIENTLOG_PATH) return false;
  res.set("Cache-Control", "no-store");
  if (q.method === "POST" && q.path === "/clientlog") {
    try {
      await take(q, deps);
    } catch {
      /* 何が起きても、画面には同じ 204 を返す（画面は何もしない） */
    }
  }
  res.status(204).end();
  return true;
}
