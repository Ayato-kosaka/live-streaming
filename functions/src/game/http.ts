/**
 * 島のくらし（ゲーム）の口（`/island-api/game/*`。`docs/island-api.md` 15章）。
 * `islandApi.ts` からは振り分けだけで、中身はここと `store.ts`。
 *
 * | 口 | 誰が | 何を |
 * | --- | --- | --- |
 * | `GET /game/island` | 誰でも（CDN に60秒） | 島の開き。1分に1回まで数え札をまとめる |
 * | `GET /game/market` | 誰でも（CDN に30秒） | 売り台。名前は出さない |
 * | `GET /game/me` | ログイン済み | くらし。はじめての人には `STARTER` とはじめのジュエルで作る |
 * | `POST /game/act` | ログイン済み | 1操作（`Act`）→ `ActResult` |
 * | `POST /game/market` | ログイン済み | 市場の1操作（`MarketAct`）→ `ActResult` |
 * | `POST /game/jewels` | あやとだけ | テスト・運営のジュエルを付ける |
 *
 * ## 出す前の関所（#1632 Q5）
 *
 * 環境の変数 `GAME_OPEN` が `"1"` でなければ、ログインの要る口は
 * **あやと（`islandUsers/{uid}.admin`）と `GAME_TESTERS`（uid をカンマで）だけ**。
 * ほかの人は `{ok: false, why: "closed"}`。誰でも読める2本は開いたまま。
 *
 * ## 断りかた
 *
 * 本文はいつも `ActResult` の形（`{ok: false, why}`）。HTTP の番号は
 * `signin` 401・`closed` 403・`bad-request` 400・`limit` 429、遊びの決まりで
 * 断ったもの（`not-done` など）は 200。**形の違う要求は、1日の枠も使わず
 * 何も書かない**（G-95）。形は合っていても、いまのくらしでは意味の無い要求
 * （無い用事を受け取るなど）も `bad-request`（枠は使う。何も書かない）。
 */

import {logger} from "firebase-functions";
import {OP_ID, parseAct} from "./reducer";
import {parseMarketAct} from "./market";
import {
  boardNow,
  ensureLife,
  grantByOperator,
  islandNow,
  loadMe,
  runAct,
  runMarket,
  type Out,
} from "./store";

type Json = Record<string, unknown>;

/** 呼ぶ側から借りるもの。「誰か」を見るところを増やさない */
export type GameDeps = {
  /** ログインしている人。チャンネルを結んでいれば channelId が入る */
  whoIs: (header?: string) => Promise<{uid: string; channelId?: string} | null>;
  /** あやとなら uid、違えば null */
  ownerUid: (header?: string) => Promise<string | null>;
  /** 1日の枠を1つ使う。枠の中なら true */
  takeQuota: (who: string, kind: string, limit: number) => Promise<boolean>;
  /** いまの時刻（見張りが時計を進めるため。ふだんは `Date.now`） */
  now?: () => number;
  /**
   * 持たせた料理を、本人のキャラクターへ写す（`wardrobe.ts` の `syncHeldDish`。
   * 決定の記録 0057）。`wear` が通ったあとに呼ぶ。**写せなくても遊びの答えは変えない**
   * （キャラクターの無い人・作っていない料理は、くらしの中だけで持つ）。
   * 借りる形にするのは、`game/` から `wardrobe.ts` を読み込まないため（見張りの
   * 偽の `require` が `game/` の外を辿れない。`islandApi.ts` の取り付けのコメント）
   */
  syncHeld?: (uid: string, channelId: string | undefined) => Promise<unknown>;
  /**
   * 描いたキャラクターを持つ人か（`wardrobe.ts` の `hasCharacter`。G-28・0051 決定2）。
   * 引き当ては着せ替えの口と同じ（結んだチャンネルで1人だけ当たる。C-4）。
   * `wear` のときだけ呼ぶ。**借りていなければ、持っていないとみなす**（持たせる道を開けない）。
   * 借りる形にする理由は `syncHeld` と同じ
   */
  hasCharacter?: (channelId: string | undefined) => Promise<boolean>;
  /**
   * `hasCharacter` と同じ答えを返し、持っていれば近景で歩いて見える絵の
   * 通行証を置く（`wardrobe.ts` の `walkPass`。G-103）。
   * `GET /game/me` だけが呼ぶ。借りていなければ `hasCharacter`
   */
  walkPass?: (uid: string, channelId: string | undefined) => Promise<boolean>;
};

export type GameReq = {
  method: string;
  path: string;
  auth?: string;
  body: Json;
};

export type GameRes = {
  set(k: string, v: string): unknown;
  status(n: number): GameRes;
  json(b: unknown): unknown;
};

/**
 * 1人1日の枠（G-95。`islandRate` の `kind`。日は UTC で切る）。
 * 15分のおつかいと8口のかまどを起きているあいだ回し続けても届かない数。
 * 歩いた距離（`pet.walk`）は歩いているあいだ30秒に1回なので、ほかの操作と枠を分ける
 * （16時間歩き続けて 1,920 回。歩いて操作の枠を使い切らない）
 */
export const GAME_QUOTA = {
  "game-me": 1500,
  "game-act": 800,
  "game-walk": 3000,
  "game-market": 300,
  "game-jewels": 100,
} as const;

/** uid の形（Firebase の uid。テスト・運営のジュエルの相手） */
const UID = /^[A-Za-z0-9]{6,128}$/;

/**
 * テスト・運営のジュエルを1回に付けられる数の上限。打ち間違い（桁の多い数）の歯止めで、
 * 遊びの決まりではない（投げ銭のジュエルに上限は無い。0051 決定4）。¥100,000 の投げ銭ぶん
 */
export const OPERATOR_JEWELS_MAX = 1000;

/**
 * 誰でも遊べるか（`GAME_OPEN`）。呼ばれたときに読む。
 * @return {boolean} 開いていれば true
 */
export function gameOpen(): boolean {
  return process.env.GAME_OPEN === "1";
}

/**
 * 出す前に遊べる人（`GAME_TESTERS`。uid をカンマで）。
 * @return {Set<string>} uid
 */
export function gameTesters(): Set<string> {
  return new Set(
    (process.env.GAME_TESTERS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => UID.test(s)),
  );
}

/**
 * 広告（見本）を出せるか（`GAME_ADS_MOCK`）。本物の広告は入れない（G-57）。
 * @return {boolean} 出せるなら true
 */
export function adsOn(): boolean {
  return process.env.GAME_ADS_MOCK === "1";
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
 * 島のくらしの口。扱ったら true。
 * @param {GameReq} q 要求
 * @param {GameRes} res 返し口
 * @param {GameDeps} deps 借りるもの
 * @return {Promise<boolean>} 扱ったら true
 */
export async function handleGame(
  q: GameReq,
  res: GameRes,
  deps: GameDeps,
): Promise<boolean> {
  if (!q.path.startsWith("/game/")) return false;
  const now = (deps.now ?? Date.now)();

  /* ---------------- 誰でも ---------------- */
  if (q.method === "GET" && q.path === "/game/island") {
    res.set(
      "Cache-Control",
      "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
    );
    res.json(await islandNow(now));
    return true;
  }
  if (q.method === "GET" && q.path === "/game/market") {
    res.set(
      "Cache-Control",
      "public, max-age=10, s-maxage=30, stale-while-revalidate=60",
    );
    res.json(await boardNow(now));
    return true;
  }

  const mine =
    (q.method === "GET" && q.path === "/game/me") ||
    (q.method === "POST" && q.path === "/game/act") ||
    (q.method === "POST" && q.path === "/game/market") ||
    (q.method === "POST" && q.path === "/game/jewels");
  if (!mine) return false;
  res.set("Cache-Control", "no-store");

  /* ---------------- あやとだけ: テスト・運営のジュエル ---------------- */
  if (q.path === "/game/jewels") {
    const owner = await deps.ownerUid(q.auth);
    if (!owner) {
      refuse(res, 403, "closed");
      return true;
    }
    const b = q.body;
    const n = b.n;
    const ok = typeof b.op === "string" && OP_ID.test(b.op) &&
      typeof b.uid === "string" && UID.test(b.uid) &&
      typeof n === "number" && Number.isInteger(n) && n >= 1 &&
      n <= OPERATOR_JEWELS_MAX &&
      (b.source === "test" || b.source === "operator");
    if (!ok) {
      refuse(res, 400, "bad-request");
      return true;
    }
    if (!(await deps.takeQuota(owner, "game-jewels",
      GAME_QUOTA["game-jewels"]))) {
      refuse(res, 429, "limit");
      return true;
    }
    const made = await grantByOperator(
      b.uid as string,
      n as number,
      b.source as "test" | "operator",
      b.op as string,
      now,
    );
    res.json({ok: true, granted: made ? n : 0, already: !made});
    return true;
  }

  /* ---------------- ログイン済み ---------------- */
  const who = await deps.whoIs(q.auth);
  if (!who) {
    refuse(res, 401, "signin");
    return true;
  }
  /* **出す前の関所**（#1632 Q5）。あやとかどうかは、開いていないときだけ見る */
  const letIn = gameOpen() || gameTesters().has(who.uid) ||
    (await deps.ownerUid(q.auth)) === who.uid;
  if (!letIn) {
    refuse(res, 403, "closed");
    return true;
  }
  const ads = adsOn();

  if (q.path === "/game/me") {
    if (!(await deps.takeQuota(who.uid, "game-me", GAME_QUOTA["game-me"]))) {
      refuse(res, 429, "limit");
      return true;
    }
    await ensureLife(who.uid, now);
    const me = await loadMe(who.uid, now, ads);
    /* 持たせる板を出すかは、口が `wear` を断るのと同じ引き当てで決める（G-28）。
       画面の側で別に決めると、出した板で押して断られる人が出る */
    const character = deps.walkPass ?
      await deps.walkPass(who.uid, who.channelId) :
      deps.hasCharacter ? await deps.hasCharacter(who.channelId) : false;
    res.json(me ? {...me, character} : me);
    return true;
  }

  /* 形を先に確かめる。**形の違う要求は、枠も使わず何も書かない** */
  const isAct = q.path === "/game/act";
  const act = isAct ? parseAct(q.body) : null;
  const mact = isAct ? null : parseMarketAct(q.body);
  if (!act && !mact) {
    refuse(res, 400, "bad-request");
    return true;
  }
  const kind = !isAct ? "game-market" :
    act?.type === "pet.walk" ? "game-walk" : "game-act";
  if (!(await deps.takeQuota(who.uid, kind, GAME_QUOTA[kind]))) {
    refuse(res, 429, "limit");
    return true;
  }
  /* **持たせるのは、描いたキャラクターを持つ人だけ**（G-28）。決めるのは `reduce`
     （同じ番号の2度目は前の結果を返す、を先にするため）で、ここは引いて渡すだけ。
     ペットを迎えるときも引く（連れて歩けない人にコインを払わせない。G-99）。
     ほかの操作では引かない（読みを増やさない） */
  const character = act?.type === "wear" || act?.type === "pet.buy" ?
    (deps.hasCharacter ? await deps.hasCharacter(who.channelId) : false) :
    undefined;
  const out: Out = act ?
    await runAct(who.uid, act, now, ads, character) :
    await runMarket(who.uid, mact as NonNullable<typeof mact>, now);
  /* 着せ替えが変わったら、持たせているものを写す。歩いて病気になった子も、
     着せ替えから外れる（G-127） */
  const worn = act?.type === "wear" ||
    (act?.type === "pet.walk" && out.ok && out.got?.sick === true);
  if (out.ok && worn && deps.syncHeld) {
    await deps.syncHeld(who.uid, who.channelId).catch((e: unknown) => {
      const why = e instanceof Error ? e.message : "?";
      logger.warn(`game: held sync failed (${why})`);
    });
  }
  const me = await loadMe(who.uid, now, ads);
  if (!out.ok) {
    refuse(res, out.why === "bad-request" ? 400 : 200, out.why, me);
    return true;
  }
  res.json({ok: true, ...(me ? {me} : {}), ...(out.got ? {got: out.got} : {})});
  return true;
}
