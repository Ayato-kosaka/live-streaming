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
 *
 * firebase の部品を読まない（置き場はつないだものを受け取る。見張りは偽の置き場を渡す）。
 */

import {GAME_ISLAND} from "../rules.gen";
import {landmark4} from "./catalog";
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
import {unknownOfPlayer4} from "./migrate";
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
import {editLanesOf} from "./studio";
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
 * 島の様子を読む（建っている名所の数と id。島の書類の `open` のうち名所の id。開いている旅枠の数と、
 * 編集所の同時処理枠の数（段8））。
 * 建った名所の id（`built`）は名所写真家（段7。`photo.ts` の `builtOf`）が撮る対象を引くのに読む。
 * @param {Db} db 置き場
 * @return {Promise<World4>} 島の様子
 */
export async function readWorld(db: Db): Promise<World4> {
  const island = String(GAME_ISLAND);
  const d = await db.doc(`${NAMES.islands}/${island}`).get();
  const v = d.exists ? d.data() : undefined;
  const open = v && isObj(v.open) ? v.open : {};
  const built = Object.keys(open).filter((id) => landmark4(id));
  const world: World4 & {built: string[]} = {island,
    landmarks: built.length, tripSlots: tripSlotsOf(open),
    editLanes: editLanesOf(open), built};
  return world;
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
      /** 書いたか */
      wrote: boolean;
      /** 書類に残った、Ver.4 の一覧で読めない鍵の数（VM-5。口は誤りの記録に出す） */
      unknown: number;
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
};

/* ============================================ 人ごとの書類のほかの書類（段12） */

/**
 * 人ごとの書類のほかの入れ物の道（行き先ごと）。切り替えの前の試しは試しの入れ物の下に置き、
 * 本番の入れ物（いまの市場が読む `gameListings`）に1つも書かない（VM-38）。
 *
 * ジュエルの台帳（`jewels`。時間短縮。表8-5）は本人の書類の下: 本番はいまの台帳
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
 * 広告（見本）を出してよいか（時間短縮の広告。表8-5）。試しの書類では出す（運営とテスターが流れを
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
 * 書いた入れ物の控えを捨てる（自分の取引で書いた出品を、次の答えの売り台に出す）。
 * @param {Db} db 置き場
 * @param {"trial" | "live"} route 関所の答え
 * @param {Put4[]} puts 書いたもの
 * @param {string} uid 本人（ジュエルの台帳の道）
 */
function dropCache(
  db: Db,
  route: "trial" | "live",
  puts: readonly Put4[],
  uid: string,
): void {
  const m = lookCache.get(db);
  if (!m) return;
  for (const p of puts) {
    const path = JSON.stringify(sidePath(route, p.col, uid));
    for (const k of [...m.keys()]) if (k.startsWith(`[${path},`)) m.delete(k);
  }
}

/* ============================================ 取引 */

/** 1回の取引で書類まで読んだ結果（画面に返す形は、取引のあとで組む） */
type Read1 = {route: "trial" | "live"; ok: boolean; why?: string; got?: Json;
  s: Life4; c: Ctx4; wrote: boolean; puts: Put4[]};
/** 1回の取引の結果 */
type Once4 = {route: "closed" | "maintenance"} | Read1;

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
 * @param {Db} db 置き場
 * @param {Job4} job 取引に渡すもの
 * @param {Reg4} reg 操作の部品の並び
 * @return {Promise<Served4>} 結果
 */
export async function serve4(db: Db, job: Job4, reg: Reg4): Promise<Served4> {
  const first = await once4(db, job, reg);
  const r = isRead1(first) && !first.ok && first.puts.length ?
    await once4(db, job, reg) : first;
  if (!isRead1(r)) return {route: r.route};
  /* 画面に返す形の、取引の外の読み（売り台・自分の出品）。書いたあとの中身を読む */
  const looks = reg.parts.flatMap((p) => p.look?.(r.c) ?? []);
  const side = looks.length ?
    await readSide(db, null, r.route, looks, job.now, job.uid) : {};
  const c: Ctx4 = {...r.c, side};
  return {
    route: r.route,
    ok: r.ok,
    ...(r.why ? {why: r.why} : {}),
    ...(r.got ? {got: r.got} : {}),
    me: view4(r.s, c, reg),
    wrote: r.wrote,
    unknown: unknownOfPlayer4(r.s as unknown as Json).length,
  };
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
    const c0: Ctx4 = {uid: job.uid, now: job.now, world: job.world,
      seed: job.seed, op: job.act?.act.op ?? "", place: route,
      ads: adsOn4(route)};
    const reads = job.act?.def.reads?.(job.act.act.body, c0) ?? [];
    const c: Ctx4 = reads.length ?
      {...c0, side: await readSide(db, tx, route, reads, job.now, job.uid)} :
      c0;
    const out = job.act ?
      act4(raw, job.act.act, job.act.def, c, reg) :
      me4(raw, c, reg);
    if (out.kind === "maintenance") return {route: "maintenance"};
    if (out.write) tx.set(ref, out.s as unknown as Json);
    for (const p of out.puts) {
      tx.set(db.collection(sidePath(route, p.col, job.uid)).doc(p.id),
        p.data);
    }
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
  if (isRead1(out) && out.puts.length) {
    dropCache(db, out.route, out.puts, job.uid);
  }
  return out;
}
