/**
 * 島のくらし Ver.4 の**口**（`/island-api/game/v4/*`。段2）。いまの口（`../http.ts`）は、
 * 道が `/game/v4/` で始まるときだけここへ渡す。いまの口の動きは1つも変えない。
 *
 * | 口 | 誰が | 何を |
 * | --- | --- | --- |
 * | `GET /game/v4/me` | ログイン済み（関所は `serve.ts`） | くらし。書類とデイリーを作る |
 * | `POST /game/v4/act` | 同じ | 1操作（`parts.ts` の部品）→ `{ok, got?, me}` |
 *
 * - 名前（道・書類の置き場）は仮。決めるのは切り替えの決定の記録（V-X07-6・VM-7）
 * - **切り替えの目印が立つまでは、あやとと `GAME_TESTERS` だけ**が叩け、書くのは試しの書類
 *   （`gameTrial`）だけ。ほかの人は `closed`（403）。保守中は `maintenance`（503）
 * - 形の違う要求（知らない操作・形の違う本文・試しだけの操作を本番で）は、1日の枠を使わず
 *   何も書かない（G-95）。HTTP の番号はいまの口と同じ（`signin` 401・`closed` 403・
 *   `bad-request` 400・`limit` 429）。遊びの決まりで断ったもの（`locked`・`not-now`）は 200
 */

import {randomInt} from "crypto";
import * as admin from "firebase-admin";
import {logger} from "firebase-functions";
import type {GameDeps, GameReq, GameRes} from "../http";
import {parseAct4} from "./engine";
import {K} from "./k.gen";
import {REG4} from "./parts";
import {
  readSwitch4,
  readWorld,
  routeOf,
  serve4,
  type Who4,
} from "./serve";
import {type Db} from "./store";

/**
 * ミニゲームの1回が、始める呼び出しのあとに呼ぶ段の呼び出しの上限（余裕を含む）。クッキングは
 * コンロ1台の1品を1回と数え、合図がいちばん多い 4 つ（K-68）で 9 回（出た 4・押した 4・受け取る 1）。
 * 美食家は K-34 の問題数 + 1（答える 3・終える 1）で 4 回。段の呼び出しは始めた1回の中で数える（V-X08-2）
 */
export const PLAY_CALLS = 16;

/**
 * 1人1日の枠（`islandRate` の `kind`）。いまの口（`game-me`・`game-act`）と分ける。
 * 段の呼び出し（操作の `inPlay`）は `game4-act` を使わず、`game4-play`（K-63 × `PLAY_CALLS`）で
 * 数える。始める呼び出しは `game4-act` で数え、1回の数は K-63 で数える（段5）
 */
export const V4_QUOTA = {
  "game4-me": 1500,
  "game4-act": 800,
  "game4-play": K["K-63"] * PLAY_CALLS,
} as const;

/** いまの口から借りる関所（`GAME_OPEN`・`GAME_TESTERS`） */
export type Gate4 = {open: boolean; testers: ReadonlySet<string>};

/**
 * 置き場（firebase-admin の Firestore を、使う形だけの型で渡す）。
 * @return {Db} 置き場
 */
function db4(): Db {
  if (admin.apps.length === 0) admin.initializeApp();
  return admin.firestore() as unknown as Db;
}

/**
 * 断りを返す。
 * @param {GameRes} res 返し口
 * @param {number} code HTTP の番号
 * @param {string} why 理由の言葉
 * @param {unknown} me いまのくらし（あれば）
 */
function refuse(res: GameRes, code: number, why: string, me?: unknown): void {
  res.status(code).json({ok: false, why, ...(me ? {me} : {})});
}

/**
 * Ver.4 の口。扱ったら true。
 * @param {GameReq} q 要求
 * @param {GameRes} res 返し口
 * @param {GameDeps} deps 借りるもの（`whoIs`・`ownerUid`・`takeQuota`・`now`）
 * @param {Gate4} gate いまの口の関所
 * @return {Promise<boolean>} 扱ったら true
 */
export async function handleV4(
  q: GameReq,
  res: GameRes,
  deps: GameDeps,
  gate: Gate4,
): Promise<boolean> {
  const isMe = q.method === "GET" && q.path === "/game/v4/me";
  const isAct = q.method === "POST" && q.path === "/game/v4/act";
  if (!isMe && !isAct) return false;
  res.set("Cache-Control", "no-store");
  const now = (deps.now ?? Date.now)();

  const who = await deps.whoIs(q.auth);
  if (!who) {
    refuse(res, 401, "signin");
    return true;
  }
  const w: Who4 = {
    operator: (await deps.ownerUid(q.auth)) === who.uid,
    tester: gate.testers.has(who.uid),
    open: gate.open,
  };
  const db = db4();
  const route = routeOf(await readSwitch4(db), w);
  if (route === "closed") {
    refuse(res, 403, "closed");
    return true;
  }
  if (route === "maintenance") {
    refuse(res, 503, "maintenance");
    return true;
  }

  /* 形を先に確かめる。**形の違う要求は、枠も使わず何も書かない** */
  const parsed = isAct ? parseAct4(q.body, REG4) : null;
  if (isAct && (!parsed || (parsed.def.trialOnly && route !== "trial"))) {
    refuse(res, parsed ? 403 : 400, parsed ? "closed" : "bad-request");
    return true;
  }
  const kind = !isAct ? "game4-me" :
    parsed?.def.inPlay ? "game4-play" : "game4-act";
  if (!(await deps.takeQuota(who.uid, kind, V4_QUOTA[kind]))) {
    refuse(res, 429, "limit");
    return true;
  }

  const out = await serve4(db, {
    uid: who.uid,
    who: w,
    now,
    seed: randomInt(0, 2 ** 32),
    world: await readWorld(db),
    route,
    act: parsed,
  }, REG4);
  if (!("me" in out)) {
    refuse(res, out.route === "closed" ? 403 : 503, out.route);
    return true;
  }
  if (out.unknown > 0) {
    logger.warn(`game4: unknown keys in a player doc (${out.unknown})`);
  }
  if (!out.ok) {
    refuse(res, out.why === "bad-request" ? 400 : 200, out.why ?? "?", out.me);
    return true;
  }
  res.json({ok: true, me: out.me, ...(out.got ? {got: out.got} : {})});
  return true;
}
