/**
 * 島のくらし Ver.4 の口の**読み書き**（段2）。中身は `engine.ts` の純粋な関数で、ここは
 * 置き場を選び・取引で読み・書くだけ。
 *
 * ## どの書類に書くか（`routeOf`）
 *
 * | 切り替えの目印 `gameConfig/switch` | あやと | `GAME_TESTERS` | ほかの人 |
 * | --- | --- | --- | --- |
 * | 無い・`v3` | 試しの書類 `gameTrial` | 試しの書類 | 断る（`closed`） |
 * | `stop`・読めない・形が違う | 保守中 | 保守中 | 保守中 |
 * | `check` | 本番の書類 `gamePlayers` | 保守中 | 保守中 |
 * | `v4` | 本番の書類 | 本番の書類 | 本番の書類（`GAME_OPEN` のとき。いまの口と同じ関所） |
 *
 * - **目印が立つまで、いまの遊ぶ人の書類（`gamePlayers`）には1つも書かない**（VM-38）
 * - 目印は取引の外で1度読んで関所を決め（1日の枠を使う前に断るため）、取引の中でもう一度
 *   読む（VM-8: 取引ごとに目印を読む）。2つが食い違えば、何も書かずに保守中と答える
 * - 本番の書類で `v` が 4 でない始めた人の書類は、書かずに保守中（VM-4）
 * - 島の様子（建っている名所の数）は取引の外で読む（いまの口と同じ。開いた名所は閉じない
 *   ので、古く読んでも「まだ建っていない」に見えるだけ。G-33）
 * - **共同クエスト（段13）**: 通った操作の数え（`act4` の `tally`）は、人ごとの書類と**同じ取引で**
 *   島の数え札を読み直して足す（2人が同時に足しても、取引が読み直すので抜けも重なりもしない）。
 *   数え札のまとめ（`islandNow4`）は1分に1回まで（いまの G-93）で、変わったときだけ島の書類を書く。
 *   切り替えの前の試しは `gameTrial/island/gameIsland/{島}` にだけ書き、本番の島で開いているものを
 *   重ねて島の様子を組む（`trialWorld4`）。本番の島の書類は、移行で Ver.4 の形（`v` が 4）になった
 *   ものだけを書く
 * - **章の島（#664・表8-10）**: 島の様子はいまの章の島（`chapter.ts` の `CHAPTER4`）を読む。前の章の
 *   島を訪ねている人（書類の `away`）は、その島の様子（店・名所・数え札）に、施設の枠だけいまの章の
 *   島のものを重ねる（`placeJob4`・`awayWorld4`）。取引の中で `away` を読み直し、組んだ様子と
 *   食い違えば（同じ人がほかの口で島を移った）、組み直して1度だけやり直す
 *
 * firebase の部品を読まない（置き場はつないだものを受け取る。見張りは偽の置き場を渡す）。
 */

import {randomBytes} from "crypto";
import {planCard4} from "./alert4";
import {landmark4} from "./catalog";
import {CHAPTER4, awayOf4, pastIslands4} from "./chapter";
import {stoveTierOf, stovesOpen} from "./cook";
import {
  ROLL_MS4,
  addShard4,
  bookChanged4,
  bookData4,
  bookOf4,
  coopView4,
  step4,
  sumShards4,
  type Book4,
  type Tally4,
} from "./coop";
import {
  act4,
  me4,
  view4,
  type Act4,
  type AnyOp4,
  type Ctx4,
  type Json,
  type Put4,
  type Read4,
  type Reg4,
  type Row4,
  type SideCol4,
} from "./engine";
import {type World4} from "./level";
import {openOf4, unknownOfPlayer4} from "./migrate";
import {
  NAMES,
  isObj,
  playerDocId,
  switchOf,
  v4Open,
  type Life4,
  type SwitchDoc,
} from "./shape";
import {type Db, type DocRef, type DocSnap, type Tx} from "./store";
import {editLanesOf, lanesOf} from "./studio";
import {eatSeedOk4} from "./timetable";
import {tripSlotsOf} from "./travel";

/** 切り替えの目印の道 */
export const SWITCH_PATH = `${NAMES.config}/${NAMES.switchDoc}`;

/** 関所の答え */
export type Route4 = "trial" | "live" | "maintenance" | "closed";

/** 叩いた人 */
export type Who4 = {
  /** あやと（`islandUsers/{uid}.admin`） */
  operator: boolean;
  /** `GAME_TESTERS` */
  tester: boolean;
  /** `GAME_OPEN`（誰でも遊べる） */
  open: boolean;
};

/** 目印を読んだ結果 */
export type SwitchRead = {sw: SwitchDoc; missing: boolean};

/**
 * 目印の読みから、関所の答えを決める（上の表）。
 * @param {SwitchRead} r 目印
 * @param {Who4} who 叩いた人
 * @return {Route4} 答え
 */
export function routeOf(r: SwitchRead, who: Who4): Route4 {
  const before = r.missing || (r.sw.readable && r.sw.mode === "v3");
  if (before) return who.operator || who.tester ? "trial" : "closed";
  if (!v4Open(r.sw, who.operator, null)) return "maintenance";
  if (r.sw.mode === "check") return "live";
  return who.open || who.operator || who.tester ? "live" : "closed";
}

/**
 * 書類の道（試しの書類か、本番の書類か）。
 * @param {"trial" | "live"} route 関所の答え
 * @param {string} uid 本人
 * @return {string} 道
 */
export function pathOf(route: "trial" | "live", uid: string): string {
  const col = route === "trial" ? NAMES.trial : NAMES.players;
  return `${col}/${playerDocId(uid)}`;
}

/**
 * 目印の書類の読みを、目印にする（無い・読めないを分ける）。
 * @param {object} d 書類の読み
 * @return {SwitchRead} 目印
 */
function switchRead(d: {exists: boolean; data(): unknown}): SwitchRead {
  return {sw: switchOf(d.exists ? d.data() : undefined), missing: !d.exists};
}

/**
 * 目印を読む（取引の外。読めなければ保守中に倒す）。
 * @param {Db} db 置き場
 * @return {Promise<SwitchRead>} 目印
 */
export async function readSwitch4(db: Db): Promise<SwitchRead> {
  try {
    return switchRead(await db.doc(SWITCH_PATH).get());
  } catch {
    return {sw: switchOf(undefined), missing: false};
  }
}

/**
 * 島の書類の `open` から島の様子を組む（建っている名所の数と id・開いている旅枠の数・編集所の
 * 同時処理枠の数（段8）・コンロの段（段13））。建った名所の id（`built`）は名所写真家（段7。
 * `photo.ts` の `builtOf`）が撮る対象を引くのに読む。`book` を渡せば、島の発展の板（`coop`）を足す。
 * @param {string} island 章の島
 * @param {Record<string, number>} open 島の書類の `open`
 * @param {Book4 | null} book 島の書類（共同クエストの進み。無ければ板を足さない）
 * @return {World4} 島の様子
 */
export function worldOf4(
  island: string,
  open: Record<string, number>,
  book: Book4 | null,
): World4 {
  const built = Object.keys(open).filter((id) => landmark4(id));
  const world: World4 & {built: string[]} = {island,
    landmarks: built.length, tripSlots: tripSlotsOf(open),
    editLanes: editLanesOf(open), stoveTier: stoveTierOf(open), built, open};
  if (book) {
    world.coop = coopView4({...book, open}, {landmarks: built.length,
      tripSlots: world.tripSlots ?? 1, stoves: stovesOpen(world),
      lanes: lanesOf(world)}, island);
  }
  return world;
}

/**
 * **前の章の島を訪ねているときの島の様子**（V-G04-4・V-G04-5・表8-10）。店・名所・採集・数え札・
 * 売り台・島の発展の板は訪ねた島（`there`）、施設の枠（旅枠・同時処理枠・コンロ）はいまの章の島
 * （`home`）のもの。旅と編集とコンロは章をまたいで持ち越すので、枠を島ごとに替えない。
 * @param {World4} there 訪ねた島の様子
 * @param {World4} home いまの章の島の様子
 * @return {World4} 島の様子
 */
export function awayWorld4(there: World4, home: World4): World4 {
  return {...there, tripSlots: home.tripSlots, editLanes: home.editLanes,
    stoveTier: home.stoveTier};
}

/**
 * 島の書類の `open` を数の表として読む。
 * @param {unknown} v 島の書類の中身
 * @return {Record<string, number>} 開いたもの
 */
function openRead(v: unknown): Record<string, number> {
  return bookOf4(isObj(v) ? {open: v.open} : {}).open;
}

/**
 * 島の様子を読む（本番の島の書類 `gameIsland/{島}`。取引の外）。行き先が試しのときは、口
 * （`serve4`）が試しの島の書類を重ねて組み直す（`trialWorld4`）ので、本番の `open` を持たせて返す。
 * @param {Db} db 置き場
 * @param {string} island 島（既定はいまの章の島。前の章の島を訪ねるときは、その島）
 * @return {Promise<World4>} 島の様子
 */
export async function readWorld(
  db: Db,
  island: string = CHAPTER4,
): Promise<World4> {
  const d = await db.doc(`${NAMES.islands}/${island}`).get();
  return worldOf4(island, openRead(d.exists ? d.data() : undefined), null);
}

/* ============================================ 共同クエスト（段13） */

/** 数え札の数（いまの島と同じ10枚。同じ1枚に集まると書き込みが詰まる） */
export const SHARDS4 = 10;

/**
 * 行き先の島の書類の道。切り替えの前の試しは試しの入れ物の下（VM-38）。
 * @param {"trial" | "live"} route 関所の答え
 * @param {string} island 章の島
 * @return {string} 道
 */
export function islandPath4(route: "trial" | "live", island: string): string {
  return route === "trial" ?
    `${NAMES.trial}/${NAMES.trialIsland}/${NAMES.islands}/${island}` :
    `${NAMES.islands}/${island}`;
}

/**
 * いまの章の島で開いている同時処理枠の数（付せんの特典が、同じ取引の中で読む。`tip4.ts`）。重ね方は
 * `trialWorld4` と同じで、よその島を訪ねていても、施設の枠はいまの章の島のもの（`awayWorld4`）。
 * @param {Function} read 道 → 書類の中身（無ければ undefined）
 * @param {boolean} trial 試しの書類に書くか
 * @return {Promise<number>} 枠の数
 */
export async function homeLanes4(
  read: (path: string) => Promise<unknown>,
  trial: boolean,
): Promise<number> {
  const open = openRead(await read(islandPath4("live", CHAPTER4)));
  if (!trial) return editLanesOf(open);
  const own = openRead(await read(islandPath4("trial", CHAPTER4)));
  return editLanesOf({...openOf4(open).open, ...own});
}

/**
 * 数え札の道（種から1枚を選ぶ）。
 * @param {"trial" | "live"} route 関所の答え
 * @param {string} island 章の島
 * @param {number} seed 取引の種
 * @return {string} 道
 */
export function shardPath4(
  route: "trial" | "live",
  island: string,
  seed: number,
): string {
  const n = Math.abs(Math.floor(Number(seed) || 0)) % SHARDS4;
  return `${islandPath4(route, island)}/${NAMES.shards}/${n}`;
}

/**
 * Ver.4 の形の書類か（本番の島は、移行で `v` が 4 になったものだけを書く）。
 * @param {unknown} v 書類の中身
 * @return {boolean} 書いてよいか
 */
function writable4(v: unknown): boolean {
  return !isObj(v) || v.v === 4;
}

/** 温かいインスタンスに持つ、島のまとめ（置き場ごと・道ごと） */
const rollCache =
  new WeakMap<object, Map<string, {at: number; book: Rolled4}>>();

/** 島のまとめと、店の時刻表の種（種はここから `World4.eats` にだけ渡す。返事とログに出さない） */
export type Rolled4 = Book4 & {eats?: string};

/**
 * **数え札をまとめて、共同クエストを進める**（1分に1回まで。いまの G-93）。島の書類と数え札を
 * 取引の中で読み、変わったときだけ書く（開いた時刻・始まったときの数と人数は一度書いたら動かさない。
 * G-33）。試しの島は、本番の島で開いているもの（`openOf4` で Ver.4 の id にしたもの）を開いたものに
 * 重ねてから進める。本番の島は、Ver.4 の形の書類だけを書く。
 * @param {Db} db 置き場
 * @param {"trial" | "live"} route 関所の答え
 * @param {string} island 章の島
 * @param {number} now いま
 * @param {Record<string, number>} live 本番の島の `open`（試しのときに重ねる）
 * @return {Promise<Book4>} まとめたあとの島の書類
 */
export async function islandNow4(
  db: Db,
  route: "trial" | "live",
  island: string,
  now: number,
  live: Record<string, number>,
): Promise<Rolled4> {
  const path = islandPath4(route, island);
  const kept = rollCache.get(db)?.get(path);
  if (kept && Math.abs(now - kept.at) < ROLL_MS4) return kept.book;
  const ref = db.doc(path);
  const book = await db.runTransaction(async (tx: Tx): Promise<Rolled4> => {
    const cur = await tx.get(ref);
    const shards = await (tx as unknown as TxQuery4)
      .get(db.collection(`${path}/${NAMES.shards}`) as unknown as Query4);
    const raw = cur.exists ? cur.data() ?? null : null;
    const prev = bookOf4(raw);
    if (route === "trial") {
      prev.open = {...openOf4(live).open, ...prev.open};
    }
    const docs = shards.docs.map((d) => d.data() ?? {});
    const was = Number(isObj(raw) ? raw.rolledAt : 0) || 0;
    /* 店の時刻表の種（島に1つ。V-C04-3）。無ければここで1度だけ決めて書き、同じ時刻表を全員が見る。一度書いたら動かさない */
    const had = isObj(raw) && eatSeedOk4(raw.eats) ? raw.eats : undefined;
    const may = route === "trial" || writable4(raw);
    const eats = had ?? (may ? randomBytes(16).toString("hex") : undefined);
    const keep = (): void => {
      if (eats && !had) tx.set(ref, {...(raw ?? {}), island, eats, v: 4});
    };
    if (was && Math.abs(now - was) < ROLL_MS4) {
      keep();
      return {...prev, eats};
    }
    if (route === "live" && (!may || !docs.every(writable4))) {
      keep();
      return {...prev, eats};
    }
    const next = step4(prev, sumShards4(docs, now), now, island);
    if (!bookChanged4(bookOf4(raw), next)) {
      keep();
      return {...next, eats};
    }
    tx.set(ref, {...(raw ?? {}), island, ...bookData4(next), eats,
      rolledAt: now, v: 4});
    return {...next, eats};
  });
  const m = rollCache.get(db) ?? new Map();
  m.set(path, {at: now, book});
  rollCache.set(db, m);
  return book;
}

/**
 * 行き先の島の様子（口が島の書類から読んだ `World4` だけを組み直す。呼ぶ側が組んだ様子は、
 * そのまま使う）。試しは本番の島で開いているものに試しの島で開いたものを重ね、本番は本番の島。
 * @param {Db} db 置き場
 * @param {Job4} job 取引に渡すもの
 * @return {Promise<World4>} 島の様子
 */
export async function trialWorld4(db: Db, job: Job4): Promise<World4> {
  const live = job.world.open;
  if (!live) return job.world;
  const book = await islandNow4(db, job.route, job.world.island, job.now,
    live);
  const open = job.route === "trial" ? {...openOf4(live).open, ...book.open} :
    book.open;
  return {...worldOf4(job.world.island, open, book), eats: book.eats};
}

/**
 * **取引に渡す島の様子を決める**（`serve4` の頭。表8-10）。いまの章の島の様子を組み、前の章の島が
 * 在って、口がいまの章の島を渡したときだけ本人の書類の `away` を取引の外で読む。訪ねていれば、
 * その島の様子に施設の枠だけいまの章の島のものを重ねる（`awayWorld4`）。取引の中で `away` を
 * 読み直して、食い違えばやり直す（`once4`）。
 * @param {Db} db 置き場
 * @param {Job4} j0 口が渡したもの（`world` はいまの章の島）
 * @return {Promise<Job4>} 島の様子と訪ねている島を決めたもの
 */
export async function placeJob4(db: Db, j0: Job4): Promise<Job4> {
  const home = await trialWorld4(db, j0);
  if (!pastIslands4().length || home.island !== CHAPTER4) {
    return {...j0, world: home, visit: null};
  }
  const snap = await db.doc(pathOf(j0.route, j0.uid)).get();
  const raw = snap.exists ? snap.data() : undefined;
  const visit = awayOf4(isObj(raw) ? raw.away : undefined);
  if (!visit) return {...j0, world: home, visit: null};
  const live = await readWorld(db, visit);
  const there = await trialWorld4(db, {...j0, world: live});
  return {...j0, world: awayWorld4(there, home), visit};
}

/** 口が返すもの */
export type Served4 =
  | {route: "closed" | "maintenance"}
  | {
      route: "trial" | "live";
      ok: boolean;
      why?: string;
      got?: Json;
      me: Json;
      /** 聞かれた操作の番号のうち、もう済んでいるもの → 前の結果（`Job4.asked` を渡したときだけ） */
      landed?: Record<string, Json>;
      /** 書いたか */
      wrote: boolean;
      /** 書類に残った、Ver.4 の一覧で読めない鍵の数（VM-5。口は誤りの記録に出す） */
      unknown: number;
      /** キャラクターの札に写せなかったときの理由（操作は通っている。口は誤りの記録に出す） */
      cardFailed?: string;
    };

/** 取引に渡すもの */
export type Job4 = {
  uid: string;
  who: Who4;
  now: number;
  seed: number;
  world: World4;
  /** 関所の答え（取引の外で決めたもの） */
  route: "trial" | "live";
  /** 操作（`me` のときは null） */
  act: {act: Act4; def: AnyOp4} | null;
  /** 前の画面からの操作か（`Ctx4.byKind`） */
  byKind?: boolean;
  /**
   * 訪ねている前の章の島（`placeJob4` が書類の `away` から決める。いまの章の島なら null。
   * 無ければ null と同じ）。取引の中で書類の `away` と突き合わせる
   */
  visit?: string | null;
  /**
   * 本人のキャラクターの書類の道（V-A06-1）。キャラクターを持つ人だけ。無ければ札に写さない。
   * 引き当ては、いまの版の結んだチャンネルの1か所（`wardrobe.ts`。C-4）で、口（`http4.ts`）が
   * 渡すのは切り替えの PR から（移行の文書 表8-7）。Ver.4 の側はキャラクターの入れ物の名前を持たない
   */
  card?: string | null;
  /**
   * 届いたかを聞く操作の番号（`me` のときだけ。V-X08-2）。返事が電波で消えた操作を、画面が二重に送らずに
   * 確かめるため。書類の `ops`（直近の控え）に在れば済んでいる
   */
  asked?: readonly string[];
};

/* ============================================ 人ごとの書類のほかの書類（段12） */

/**
 * 人ごとの書類のほかの入れ物の道（行き先ごと）。切り替えの前の試しは試しの入れ物の下に置き、
 * 本番の入れ物（いまの市場が読む `gameListings`）に1つも書かない（VM-38）。
 *
 * ジュエルの台帳（`jewels`。時間短縮。表8-6）は本人の書類の下: 本番はいまの台帳
 * `gamePlayers/{接頭辞}_{uid}/jewels` をそのまま引き継いで使い（V-X07-2・VM-2）、試しは
 * 試しの書類の下 `gameTrial/{接頭辞}_{uid}/jewels`（本番の台帳に1つも書かない。VM-38）。
 * @param {"trial" | "live"} route 関所の答え
 * @param {SideCol4} col 入れ物
 * @param {string} uid 本人（ジュエルの台帳の道に使う）
 * @return {string} 道
 */
export function sidePath(
  route: "trial" | "live",
  col: SideCol4,
  uid = "",
): string {
  if (col === "jewels") return `${pathOf(route, uid)}/${NAMES.jewels}`;
  const name = {listings: NAMES.listings}[col];
  return route === "trial" ? `${NAMES.trial}/${NAMES.trialMarket}/${name}` :
    name;
}

/**
 * 広告（見本）を出してよいか（時間短縮の広告。表8-6）。試しの書類では出す（運営とテスターが流れを
 * 確かめる。本物の広告ではない）。本番の書類では、いまの口と同じ `GAME_ADS_MOCK`（いまの G-57。
 * 本物の広告は入れない）。
 * @param {"trial" | "live"} route 関所の答え
 * @return {boolean} 出してよいなら true
 */
export function adsOn4(route: "trial" | "live"): boolean {
  return route === "trial" || process.env.GAME_ADS_MOCK === "1";
}

/** 問い（firebase-admin の `Query` のうち、使うもの） */
type Query4 = {
  where(field: string, op: string, v: unknown): Query4;
  orderBy(field: string, dir: "asc" | "desc"): Query4;
  limit(n: number): Query4;
  get(): Promise<{docs: DocSnap[]}>;
};
/** 問いも読める取引（firebase-admin の `Transaction.get`） */
type TxQuery4 = {get(q: Query4): Promise<{docs: DocSnap[]}>};

/** 取引の外の読みの控え（置き場ごと・道と問いごと） */
const lookCache =
  new WeakMap<object, Map<string, {at: number; rows: Row4[]}>>();

/**
 * 読んだ1件を行にする。
 * @param {DocSnap} d 読み
 * @return {Row4} 行
 */
function rowOf(d: DocSnap): Row4 {
  return {id: d.id, data: (d.data() ?? {}) as Json};
}

/**
 * 人ごとの書類のほかの書類を読む（`tx` があれば取引の中、無ければ取引の外で控えを使う）。
 * @param {Db} db 置き場
 * @param {Tx | null} tx 取引（取引の外なら null）
 * @param {"trial" | "live"} route 関所の答え
 * @param {Read4[]} reads 問い
 * @param {number} now いま（控えの古さを見る）
 * @param {string} uid 本人（ジュエルの台帳の道）
 * @return {Promise<Record<string, Row4[]>>} 名前 → 行
 */
async function readSide(
  db: Db,
  tx: Tx | null,
  route: "trial" | "live",
  reads: readonly Read4[],
  now: number,
  uid: string,
): Promise<Record<string, Row4[]>> {
  const out: Record<string, Row4[]> = {};
  for (const r of reads) {
    const path = sidePath(route, r.col, uid);
    const key = JSON.stringify([path, r.id, r.where, r.order, r.limit]);
    const kept = tx || !r.cacheMs ? undefined : lookCache.get(db)?.get(key);
    if (kept && r.cacheMs && Math.abs(now - kept.at) < r.cacheMs) {
      out[r.name] = kept.rows;
      continue;
    }
    let rows: Row4[];
    if (r.id !== undefined) {
      const ref = db.collection(path).doc(r.id);
      const d = tx ? await tx.get(ref) : await ref.get();
      rows = d.exists ? [rowOf(d)] : [];
    } else {
      let q = db.collection(path) as unknown as Query4;
      for (const [f, op, v] of r.where ?? []) q = q.where(f, op, v);
      for (const [f, dir] of r.order ?? []) q = q.orderBy(f, dir);
      if (r.limit) q = q.limit(r.limit);
      const snap = tx ?
        await (tx as unknown as TxQuery4).get(q) : await q.get();
      rows = snap.docs.map(rowOf);
    }
    out[r.name] = rows;
    if (!tx && r.cacheMs) {
      const m = lookCache.get(db) ?? new Map();
      m.set(key, {at: now, rows});
      lookCache.set(db, m);
    }
  }
  return out;
}

/**
 * 入れ物の控えを捨てる。書いたときは、自分の取引で書いた出品を次の答えの売り台に出すため。断ったときは、画面が
 * 押した品がもう無い（ほかの人が先に買った）ので、断りといっしょに返す売り台からもその品を下げるため
 * （控えのままだと「売り切れました」と言いながら、同じ品がまだ並ぶ）。
 * @param {Db} db 置き場
 * @param {"trial" | "live"} route 関所の答え
 * @param {{col: SideCol4}[]} cols 書いたもの・断った操作の問い
 * @param {string} uid 本人（ジュエルの台帳の道）
 */
function dropCache(
  db: Db,
  route: "trial" | "live",
  cols: readonly {col: SideCol4}[],
  uid: string,
): void {
  const m = lookCache.get(db);
  if (!m) return;
  for (const p of cols) {
    const path = JSON.stringify(sidePath(route, p.col, uid));
    for (const k of [...m.keys()]) if (k.startsWith(`[${path},`)) m.delete(k);
  }
}

/* ============================================ 取引 */

/** 1回の取引で書類まで読んだ結果（画面に返す形は、取引のあとで組む） */
type Read1 = {route: "trial" | "live"; ok: boolean; why?: string; got?: Json;
  s: Life4; c: Ctx4; wrote: boolean; puts: Put4[]};
/**
 * 1回の取引の結果（`moved` は、取引の中で読んだ書類の `away` が組んだ島の様子と食い違った。
 * 何も書いていない）
 */
type Once4 = {route: "closed" | "maintenance" | "moved"} | Read1;

/**
 * 書類まで読んだ結果か。
 * @param {Once4} o 結果
 * @return {boolean} 読んだなら true
 */
const isRead1 = (o: Once4): o is Read1 =>
  o.route === "trial" || o.route === "live";

/**
 * **1操作1取引。** 目印を読み直し、書類を読み、受け口で次の状態にして、変わったときだけ書く。
 * 人ごとの書類のほかの書類（市場の出品）は、操作の問いを同じ取引で読み、書くものを同じ取引で書く。
 *
 * **断ったのに出品を書いた回（期限の過ぎた出品を売り台から下げた買い）は、1度だけやり直す**
 * （いまの市場の #1633 の見直し 1 と同じ）。下げた出品が問いの窓を空けるので、その先の売り中に届く。
 * 島の様子は、取引の前に行き先の島の書類から組み直す（`trialWorld4`。数え札のまとめを含む）。
 * @param {Db} db 置き場
 * @param {Job4} j0 取引に渡すもの
 * @param {Reg4} reg 操作の部品の並び
 * @return {Promise<Served4>} 結果
 */
export async function serve4(db: Db, j0: Job4, reg: Reg4): Promise<Served4> {
  let job = await placeJob4(db, j0);
  let first = await once4(db, job, reg);
  if (first.route === "moved") {
    job = await placeJob4(db, j0);
    first = await once4(db, job, reg);
  }
  const r = isRead1(first) && !first.ok && first.puts.length ?
    await once4(db, job, reg) : first;
  if (!isRead1(r)) {
    return {route: r.route === "moved" ? "maintenance" : r.route};
  }
  /* 島を移った操作（`region.go`）のあとは、移った先の島の様子で画面に返す */
  const moved = awayOf4(r.s.away) !== (job.visit ?? null);
  const world = moved ? (await placeJob4(db, j0)).world : r.c.world;
  /* 画面に返す形の、取引の外の読み（売り台・自分の出品）。書いたあとの中身を読む */
  const c1: Ctx4 = {...r.c, world};
  const looks = reg.parts.flatMap((p) => p.look?.(c1) ?? []);
  const side = looks.length ?
    await readSide(db, null, r.route, looks, job.now, job.uid) : {};
  const c: Ctx4 = {...c1, side};
  /* 札に写すのは別の取引。しくじっても、着せ替えは書類に残っているので、操作の答えは変えない（口が記録に残す）。
     同じ操作の番号の送り直し（書類は書かない）でも写す（前に写しがしくじっていれば、ここで追いつく。
     差が無ければ何も書かない） */
  let cardFailed: string | null = null;
  if (r.ok && job.act?.act.type === CARD_OP4) {
    try {
      await syncCard4(db, {route: r.route, uid: job.uid, now: job.now,
        card: job.card ?? null});
    } catch (e) {
      cardFailed = e instanceof Error ? e.message : "?";
    }
  }
  return {
    route: r.route,
    ok: r.ok,
    ...(r.why ? {why: r.why} : {}),
    ...(r.got ? {got: r.got} : {}),
    me: view4(r.s, c, reg),
    ...(job.asked ? {landed: landedOf4(r.s, job.asked)} : {}),
    wrote: r.wrote,
    unknown: unknownOfPlayer4(r.s as unknown as Json).length,
    ...(cardFailed !== null ? {cardFailed} : {}),
  };
}

/**
 * 聞かれた操作のうち、もう済んでいるものと、その結果。
 * @param {Life4} s 書類
 * @param {string[]} asked 聞かれた番号
 * @return {Record<string, Json>} 番号 → 結果（結果の無い操作は空）
 */
function landedOf4(s: Life4, asked: readonly string[]): Record<string, Json> {
  const out: Record<string, Json> = {};
  for (const o of s.ops ?? []) {
    if (isObj(o) && typeof o.op === "string" && asked.includes(o.op)) {
      out[o.op] = isObj(o.got) ? o.got as Json : {};
    }
  }
  return out;
}

/* ============================================ 配信のアラートの札（段13） */

/** 着せ替えを変える操作（図鑑の段 #1771。札に写すのはこの操作のあと） */
export const CARD_OP4 = "wear.set";

/** 札に写した結果 */
export type CardSync4 =
  | {ok: true; changed: boolean}
  | {ok: false; why: "trial" | "no-character"};

/** 点つきの欄を書ける取引（firebase-admin の `Transaction.update`） */
type TxUpdate4 = {update(ref: DocRef, v: Json): unknown};

/**
 * **本人のキャラクターの札に、着せ替えの品と連れているペットを写す**（V-A06-1・V-A02-4・R55）。
 * 本番の行き先だけ（切り替えの前の試しは、キャラクターの書類に1つも書かない。VM-38）。写す先は、
 * 口がキャラクターを持つ人にだけ渡す書類の道（`Job4.card`）で、書類が無ければ写さない（作らない）。
 * キャラクターと人ごとの書類を1つの取引で読み、変わったときだけ `wearing.item`・`wearing.pet` を
 * 書く（`wearing.dish` は書かない）。
 * @param {Db} db 置き場
 * @param {object} job 行き先・本人・いま・キャラクターの書類の道
 * @return {Promise<CardSync4>} 写した結果
 */
export async function syncCard4(
  db: Db,
  job: {route: "trial" | "live"; uid: string; now: number;
    card: string | null},
): Promise<CardSync4> {
  if (job.route !== "live") return {ok: false, why: "trial"};
  const path = job.card;
  if (!path) return {ok: false, why: "no-character"};
  const ref = db.doc(path);
  return db.runTransaction(async (tx: Tx): Promise<CardSync4> => {
    const ch = await tx.get(ref);
    const p = await tx.get(db.doc(pathOf("live", job.uid)));
    if (!ch.exists) return {ok: false, why: "no-character"};
    if (!p.exists) return {ok: true, changed: false};
    /* 札に読むのは着せ替え・図鑑・迎えた子だけ（欄が欠けていれば写さない側に倒れる） */
    const s = (p.data() ?? {}) as unknown as Life4;
    const patch = planCard4((ch.data() ?? {}) as Json, s, job.uid,
      new Date(job.now).toISOString());
    if (patch) (tx as unknown as TxUpdate4).update(ref, patch);
    return {ok: true, changed: patch !== null};
  });
}

/**
 * **手に持っていた品が、この取引で外れたか**（手元から無くなった品を外す `book.ts` の `dropHeld4` のあと）。
 * 着せ替えの操作（`CARD_OP4`）は、取引のあとで `syncCard4` が写すので数えない。
 * @param {Json | null} raw 読んだ書類
 * @param {Life4} s 書く書類
 * @param {Job4} job 取引に渡すもの
 * @return {boolean} 外れたか
 */
function heldOut4(raw: Json | null, s: Life4, job: Job4): boolean {
  const was = isObj(raw?.wear) ? raw?.wear.item : null;
  return job.act?.act.type !== CARD_OP4 && typeof was === "string" &&
    s.wear.item === null;
}

/**
 * キャラクターの札に書くもの（取引の中で読む。書くのは呼ぶ側が、ほかの読みのあとで）。書類が無ければ書かない。
 * @param {Db} db 置き場
 * @param {Tx} tx 取引
 * @param {string} path キャラクターの書類の道
 * @param {Life4} s 書く書類
 * @param {Job4} job 取引に渡すもの
 * @return {Promise<{ref: DocRef, patch: Json} | null>} 書くもの
 */
async function cardPut4(
  db: Db,
  tx: Tx,
  path: string,
  s: Life4,
  job: Job4,
): Promise<{ref: DocRef; patch: Json} | null> {
  const ref = db.doc(path);
  const ch = await tx.get(ref);
  const patch = ch.exists ? planCard4((ch.data() ?? {}) as Json, s, job.uid,
    new Date(job.now).toISOString()) : null;
  return patch ? {ref, patch} : null;
}

/**
 * 数え札に足すもの（取引の中で読み直す。書くのは呼ぶ側が、ほかの読みのあとで）。本番の島で、
 * 移行の前の形の数え札には書かない。
 * @param {Db} db 置き場
 * @param {Tx} tx 取引
 * @param {"trial" | "live"} route 関所の答え
 * @param {Job4} job 取引に渡すもの
 * @param {Tally4} t 足す数え
 * @return {Promise<{ref: DocRef, data: Json} | null>} 書くもの
 */
async function shardPut4(
  db: Db,
  tx: Tx,
  route: "trial" | "live",
  job: Job4,
  t: Tally4,
): Promise<{ref: DocRef; data: Json} | null> {
  const ref = db.doc(shardPath4(route, job.world.island, job.seed));
  const d = await tx.get(ref);
  const had = d.exists ? (d.data() ?? {}) as Json : null;
  if (route === "live" && !writable4(had)) return null;
  return {ref, data: addShard4(had, t, job.uid, job.now) as Json};
}

/**
 * 1回の取引。
 * @param {Db} db 置き場
 * @param {Job4} job 取引に渡すもの
 * @param {Reg4} reg 操作の部品の並び
 * @return {Promise<Once4>} 結果
 */
async function once4(db: Db, job: Job4, reg: Reg4): Promise<Once4> {
  const out = await db.runTransaction(async (tx: Tx): Promise<Once4> => {
    const r = switchRead(await tx.get(db.doc(SWITCH_PATH)));
    const route = routeOf(r, job.who);
    if (route !== job.route) return {route: "maintenance"};
    const ref: DocRef = db.doc(pathOf(route, job.uid));
    const snap = await tx.get(ref);
    const raw = snap.exists ? (snap.data() ?? null) as Json | null : null;
    if (awayOf4(raw?.away) !== (job.visit ?? null)) return {route: "moved"};
    const c0: Ctx4 = {uid: job.uid, now: job.now, world: job.world,
      seed: job.seed, op: job.act?.act.op ?? "", place: route,
      ads: adsOn4(route), card: !!job.card, byKind: job.byKind === true};
    const reads = job.act?.def.reads?.(job.act.act.body, c0) ?? [];
    const c: Ctx4 = reads.length ?
      {...c0, side: await readSide(db, tx, route, reads, job.now, job.uid)} :
      c0;
    const out = job.act ?
      act4(raw, job.act.act, job.act.def, c, reg) :
      me4(raw, c, reg);
    if (out.kind === "maintenance") return {route: "maintenance"};
    /* 手に持っていた品が外れたら（V-A02-3）、アラートと住人の札からも、同じ取引で外す（読みは書く前に） */
    const card = route === "live" && job.card && out.write &&
      heldOut4(raw, out.s, job) ? await cardPut4(db, tx, job.card, out.s, job) :
      null;
    /* 共同クエストの数え（V-F01-2）: 書く前に、数え札を同じ取引で読み直す */
    const shard = out.ok && out.tally ?
      await shardPut4(db, tx, route, job, out.tally) : null;
    if (out.write) tx.set(ref, out.s as unknown as Json);
    for (const p of out.puts) {
      tx.set(db.collection(sidePath(route, p.col, job.uid)).doc(p.id),
        p.data);
    }
    if (shard) tx.set(shard.ref, shard.data);
    if (card) (tx as unknown as TxUpdate4).update(card.ref, card.patch);
    return {
      route,
      ok: out.ok,
      ...(out.why ? {why: out.why} : {}),
      ...(out.got ? {got: out.got} : {}),
      s: out.s,
      c: c0,
      wrote: out.write || out.puts.length > 0,
      puts: out.puts,
    };
  });
  if (isRead1(out)) {
    const asked = out.ok ? [] :
      job.act?.def.reads?.(job.act.act.body, out.c) ?? [];
    dropCache(db, out.route, [...out.puts, ...asked], job.uid);
  }
  return out;
}
