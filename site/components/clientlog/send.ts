/**
 * 画面で起きた出来事を、口 `POST /island-api/clientlog` に1件ずつ送る（決定の記録 0086・`docs/island-api.md` 16章）。
 *
 * 運営が「画面がおかしい」の付箋を、推定ではなく記録で確かめるためのもの。**画面には何も出さない**
 * （`docs/island-standards.md` §6）。送れなくても何もしない。
 *
 * ## 拾う所
 *
 * | 種類 | どこで | 島の道だけか |
 * | --- | --- | --- |
 * | `error`・`rejection` | `window` の `error`・`unhandledrejection`（`watchWindow`。`ClientLog.tsx` がサイトで1回組む） | **島の道だけ**（`onIslandPath`） |
 * | `render` | Ver.4 の板の受け止め（`components/game/v4/Guard.tsx` の `componentDidCatch`） | 置いてある所だけ |
 * | `gl-lost`・`lite` | 歩く画面の段上げ（`components/game/guard.ts` の `onRaise`） | 同じ |
 *
 * **本番（`LIVE_HOST`）を人が開いているときだけ送る。** 手元の配り・撮影の台・機械が動かすブラウザからは送らない。
 *
 * ## 量の上限（画面の側）
 *
 * - 同じ出来事（種類と字が同じもの）は1ページ1回。1ページで `CLIENTLOG_PER_PAGE` 件まで。
 *   「1ページ」は1回の読み込み（面を移っても数え直さない）
 * - 本文は `CLIENTLOG_MAX_BYTES` まで（超えたら履歴、次に字を削って収める）。口の側でも同じ数で捨てる
 *
 * ## 送らないもの
 *
 * 名前・メール・入力した字・URL の問い合わせ・IP。道は問い合わせの字と `#` から先を落とし、
 * エラーの字と履歴は `scrub` で削る（口の側の `functions/src/clientLog.ts` の `scrub` と同じ決め）。
 * ログインしていれば ID トークンを付ける（口が uid を読む。体に uid は載せない）。
 *
 * 見張りは `site/selftest/clientlog_selftest.mjs`（重ねない・5件まで・島の道の外で拾わない・問い合わせの字を落とす）。
 */

import { API_BASE, clientId } from "@/lib/api";
import { envOfThisDevice } from "@/lib/ask";

/** 出来事の種類。**口（`functions/src/clientLog.ts` の `CLIENTLOG_KINDS`）と同じ並び** */
export const CLIENTLOG_KINDS = ["render", "error", "rejection", "gl-lost", "lite"] as const;
export type ClientKind = (typeof CLIENTLOG_KINDS)[number];

/** 送ってよい配り先（本番）。正は `content/site.ts` の `SITE.url`（あちらは料理の表まで連れてくるので読まない。同じかは見張りが見る） */
export const LIVE_HOST = "ayato-arigato.com";

/** 1ページで送る件数の上限 */
export const CLIENTLOG_PER_PAGE = 5;
/** 本文の大きさの上限（バイト）。口と同じ数 */
export const CLIENTLOG_MAX_BYTES = 2 * 1024;
/** エラーの字の先頭の字数。口と同じ数 */
export const CLIENTLOG_MSG_MAX = 200;
/** 呼び出し履歴の先頭の行数。口と同じ数 */
export const CLIENTLOG_STACK_LINES = 8;
/** 板や部品の名前の字数 */
const PART_MAX = 40;
/** 履歴の1行の字数 */
const STACK_LINE_MAX = 200;
/** ログインしている人の合言葉を待つ長さ。過ぎたら付けずに送る */
const TOKEN_WAIT_MS = 1500;

/** 送る出来事1件（呼び手が渡すもの） */
export type ClientEvent = {
  kind: ClientKind;
  /** 板や部品の名前 */
  part?: string;
  msg?: string;
  stack?: string;
  /** 歩く画面の段（0〜3） */
  lite?: number;
};

/** 口に送る体。**ここに無い欄は送らない** */
export type ClientLogBody = {
  kind: ClientKind;
  path: string;
  part?: string;
  msg?: string;
  stack?: string;
  build: string;
  device: string;
  lite?: number;
  at: number;
  cid: string;
};

/**
 * 島の道か。`window` の `error`・`unhandledrejection` を拾うのは、ここに当たる面にいるときだけ
 * （決定の記録 0086 の決定6。ほかの面は件数を見てから広げる）。
 *
 * - `/` … 表紙。島のくらし（歩く画面）はここで遊ぶ（`docs/spec/routes.md` R-10）
 * - `/island`・`/island/…` … 旅の島（歩く画面がある）
 * - `/play`・`/game`・`/game/…` … 島のくらしの面
 * - `/me/game-v4`・`/me/game-v4/…` … Ver.4 の確かめ台
 */
export function onIslandPath(path: string): boolean {
  return path === "/" || /^\/(?:island|play|game)(?:\/|$)/.test(path) || /^\/me\/game-v4(?:\/|$)/.test(path);
}

/** 道だけにする。**問い合わせの字と `#` から先を落とす**（URL まるごとが来ても道だけ） */
export function cleanPath(href: string): string {
  let p = href;
  const m = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*(.*)$/i.exec(p);
  if (m) p = m[1];
  p = p.split(/[?#]/)[0];
  return p.startsWith("/") ? p : `/${p}`;
}

/** そのまま残してよい、引用符の中の字（口の断りの札のような、小文字の英字だけの短いもの） */
const CODEISH = /^[a-z0-9 _.:/-]{0,24}$/;

/**
 * エラーの字から、送ってはいけないものを削る。**口の `scrub` と同じ決め**
 * （URL と道の問い合わせの字・`#` から先、メールの形、二重引用符の中の字、チャンネルID）。
 */
export function scrub(s: string): string {
  return s
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/[^\s?#"'`<>]*)[?#][^\s"'`<>)]*/gi, "$1")
    .replace(/(\/[\w\-./%]*)\?[^\s"'`<>)]*/g, "$1")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "<mail>")
    .replace(/"([^"\n]*)"/g, (m, inner: string) => (CODEISH.test(inner) ? m : '"…"'))
    .replace(/UC[A-Za-z0-9_-]{22}/g, "UC…");
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]+/g;

const oneLine = (s: string): string => scrub(s.replace(CONTROL, " "));

/** 履歴を先頭の何行かにする */
function stackOf(s: string): string {
  return s
    .split(/\r?\n/)
    .map((x) => oneLine(x).trim().slice(0, STACK_LINE_MAX))
    .filter((x) => x)
    .slice(0, CLIENTLOG_STACK_LINES)
    .join("\n");
}

/** 送るときに要る、この端末のこと。試験では差し替える */
export type ClientLogEnv = {
  /** 本番の画面を、人が開いているか。**違えば1件も送らない** */
  live: () => boolean;
  /** いまの道（`location.pathname`） */
  path: () => string;
  /** 版（ビルドの印） */
  build: () => string;
  /** 端末の種類（`種類/ブラウザ`） */
  device: () => string;
  cid: () => string;
  now: () => number;
  /** ログインしていれば合言葉。していなければ null を**その場で**返す（待たずに送れるように） */
  token: () => Promise<string | null> | null;
  /** 送る。`authorization` があれば付ける */
  post: (url: string, body: string, token: string | null) => void;
};

/** 既定の送り方。ログインしていなければ sendBeacon（閉じかけの面からも届く）、していれば合言葉を付けて keepalive の fetch */
function postDefault(url: string, body: string, token: string | null): void {
  if (!token) {
    try {
      if (navigator.sendBeacon?.(url, body)) return;
    } catch {
      /* 下の fetch に回す */
    }
  }
  const headers: Record<string, string> = { "content-type": "text/plain;charset=UTF-8" };
  if (token) headers.authorization = `Bearer ${token}`;
  fetch(url, { method: "POST", body, headers, keepalive: true, credentials: "omit" }).catch(() => {});
}

const env: ClientLogEnv = {
  /* 手元の配り（127.0.0.1）から本物の口へつないだ見張りと、本番を開く見張り（機械が動かすブラウザ）の分で、記録が埋まっていた
     （2026-12-22。人の分が見えない）。ここで止める */
  live: () => window.location.hostname === LIVE_HOST && navigator.webdriver !== true,
  path: () => window.location.pathname,
  build: () => String(process.env.NEXT_PUBLIC_BUILT_AT ?? "").slice(0, 40) || "unknown",
  device: () => {
    const e = envOfThisDevice();
    return `${e.device}/${e.browser}`;
  },
  cid: () => clientId(),
  now: () => Date.now(),
  token: () => null,
  post: postDefault,
};

/** 試験のために、この端末のことを差し替える */
export function setClientLogEnv(patch: Partial<ClientLogEnv>): void {
  Object.assign(env, patch);
}

/** ログインしている人の合言葉の出どころ（`ClientLog.tsx` が `useAuth().token` を渡す） */
export function setClientLogToken(fn: () => Promise<string | null> | null): void {
  env.token = fn;
}

/* ---- 1ページの数え（読み込み直すまで持つ） ---- */
const sent = new Set<string>();
let count = 0;

/** 試験のために1ページの数えを空にする */
export function resetClientLogForTest(): void {
  sent.clear();
  count = 0;
}

/** 字のバイト数 */
const bytesOf = (s: string): number => new TextEncoder().encode(s).length;

/** 出来事から、送る体を作る */
export function bodyOf(ev: ClientEvent): ClientLogBody {
  const body: ClientLogBody = {
    kind: ev.kind,
    path: cleanPath(env.path()),
    build: env.build(),
    device: env.device(),
    at: env.now(),
    cid: env.cid(),
  };
  if (ev.part) body.part = ev.part.replace(CONTROL, " ").slice(0, PART_MAX);
  if (ev.msg) body.msg = oneLine(ev.msg).slice(0, CLIENTLOG_MSG_MAX);
  if (ev.stack) body.stack = stackOf(ev.stack);
  if (typeof ev.lite === "number") body.lite = ev.lite;
  return body;
}

/** 本文にする。大きすぎれば、履歴 → 字の順に削って収める */
function fit(body: ClientLogBody): string | null {
  let json = JSON.stringify(body);
  if (bytesOf(json) <= CLIENTLOG_MAX_BYTES) return json;
  delete body.stack;
  json = JSON.stringify(body);
  if (bytesOf(json) <= CLIENTLOG_MAX_BYTES) return json;
  if (body.msg) body.msg = body.msg.slice(0, 60);
  json = JSON.stringify(body);
  return bytesOf(json) <= CLIENTLOG_MAX_BYTES ? json : null;
}

/** 合言葉を待つ（待ちすぎたら付けない） */
async function tokenWithin(p: Promise<string | null>): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p.catch(() => null),
      new Promise<null>((ok) => {
        timer = setTimeout(() => ok(null), TOKEN_WAIT_MS);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * 出来事を1件送る。**投げない。画面には何も出さない。**
 * 同じ出来事（種類と字が同じもの）は1ページ1回、1ページで `CLIENTLOG_PER_PAGE` 件まで。
 */
export function reportClient(ev: ClientEvent): void {
  try {
    if (typeof window === "undefined") return;
    if (!env.live()) return;
    if (!(CLIENTLOG_KINDS as readonly string[]).includes(ev.kind)) return;
    if (count >= CLIENTLOG_PER_PAGE) return;
    const body = bodyOf(ev);
    const key = `${body.kind}\n${body.msg ?? ""}`;
    if (sent.has(key)) return;
    const json = fit(body);
    if (!json) return;
    sent.add(key);
    count += 1;
    const url = `${API_BASE}/clientlog`;
    const t = env.token();
    if (!t) {
      env.post(url, json, null);
      return;
    }
    void tokenWithin(t).then((token) => env.post(url, json, token), () => env.post(url, json, null));
  } catch {
    /* 記録のための記録は残さない */
  }
}

/** エラーらしいものから、字と履歴を取り出す */
function partsOf(v: unknown): { msg?: string; stack?: string } {
  if (v instanceof Error) return { msg: `${v.name}: ${v.message}`, stack: v.stack };
  if (v && typeof v === "object" && "message" in v) {
    const o = v as { message?: unknown; stack?: unknown };
    return { msg: String(o.message ?? ""), stack: typeof o.stack === "string" ? o.stack : undefined };
  }
  return { msg: typeof v === "string" ? v : String(v) };
}

/** `window` の受け手が見るもの（試験では偽物を渡す） */
type Win = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * `window` の `error`・`unhandledrejection` を拾う。**島の道にいるときだけ送る**（`onIslandPath`）。
 * 道は出来事が起きたときに見る（サイトで1回組んだまま、面を移っても付け直さない）。返す関数で外す
 */
export function watchWindow(win: Win): () => void {
  const onError = (e: Event) => {
    if (!onIslandPath(cleanPath(env.path()))) return;
    const ev = e as ErrorEvent;
    /* よそのスクリプトの失敗は「Script error.」だけで中身が無い。数えても直せないので送らない */
    if (!ev.error && (!ev.message || ev.message === "Script error.")) return;
    const p = ev.error ? partsOf(ev.error) : { msg: ev.message };
    reportClient({ kind: "error", ...p });
  };
  const onRejection = (e: Event) => {
    if (!onIslandPath(cleanPath(env.path()))) return;
    reportClient({ kind: "rejection", ...partsOf((e as PromiseRejectionEvent).reason) });
  };
  win.addEventListener("error", onError);
  win.addEventListener("unhandledrejection", onRejection);
  return () => {
    win.removeEventListener("error", onError);
    win.removeEventListener("unhandledrejection", onRejection);
  };
}
