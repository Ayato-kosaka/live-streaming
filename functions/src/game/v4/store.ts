/**
 * 島のくらし Ver.4 への**移行の読み書き**（`docs/island-game-v4-migration.md` 3章・
 * VM-32〜VM-36）。変換は `migrate.ts` の純粋な関数で、ここは読む・取引で書く・数えるだけ。
 *
 * - 置き場はつないだものを受け取る（firebase-admin を import しない。見張りは偽の置き場を渡す）
 * - **書く形（`apply`）は、目印が `stop` のときしか回らない**（VM-32。保守の窓の中だけ）。
 *   下見（`dry`）は1件も書かない
 * - 書くのは書類ごとの取引。取引の中で読み直してから変換し直すので、途中で止めて
 *   流し直しても、1人1回ずつしか写らない（4.2）
 * - 実行の記録 `gameMigration/{実行の番号}` には件数と突き合わせの合否だけを書き、
 *   人を指す字（uid・書類 ID）を入れない
 */

import {
  applyPlan,
  cleanupDoc,
  measure,
  migrateIsland,
  migrateListing,
  migratePlayer,
  planCleanup,
  planMigrate,
  planRollback,
  reconcile,
  rollbackDoc,
  type Check,
  type Ctx,
  type Data,
  type Plan,
  type Snap,
} from "./migrate";
import {GAME_ISLAND} from "../rules.gen";
import {DATA_VERSION, NAMES, switchOf, type SwitchDoc} from "./shape";

/* ------------------------------------------------------------ 置き場の形 */

/** 書類の読み（firebase-admin の `DocumentSnapshot` のうち、使うもの） */
export type DocSnap = {
  id: string;
  exists: boolean;
  data(): Data | undefined;
  ref: DocRef;
};
/** 書類の参照 */
export type DocRef = {
  id: string;
  path: string;
  get(): Promise<DocSnap>;
  collection(name: string): ColRef;
};
/** 入れ物の参照 */
export type ColRef = {
  get(): Promise<{docs: DocSnap[]}>;
  doc(id: string): DocRef;
};
/** 取引 */
export type Tx = {
  get(ref: DocRef): Promise<DocSnap>;
  set(ref: DocRef, v: Data): unknown;
  delete(ref: DocRef): unknown;
};
/** 置き場（firebase-admin の `Firestore` のうち、使うもの） */
export type Db = {
  collection(name: string): ColRef;
  doc(path: string): DocRef;
  runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
};

/** 後片付けまで `pre` を持つ日数（VM-36: 開けてから14日） */
export const PRE_KEEP_DAYS = 14;

/* ------------------------------------------------------------ 読む */

/**
 * **移行に要る書類を全部読む**（書かない）。人ごとの書類とジュエルの台帳・島の書類と
 * 数え札・出品。道 → 中身の写しにする。
 * @param {Db} db 置き場
 * @return {Promise<Snap>} 写し
 */
export async function readSnapshot(db: Db): Promise<Snap> {
  const out: Snap = {};
  const put = (d: DocSnap) => {
    const v = d.data();
    if (d.exists && v) out[d.ref.path] = v;
  };
  const players = await db.collection(NAMES.players).get();
  for (const d of players.docs) {
    put(d);
    const jewels = await d.ref.collection(NAMES.jewels).get();
    jewels.docs.forEach(put);
  }
  const islands = await db.collection(NAMES.islands).get();
  const ids = new Set(islands.docs.map((d) => d.id));
  ids.add(String(GAME_ISLAND));
  for (const id of [...ids].sort()) {
    const ref = db.collection(NAMES.islands).doc(id);
    put(await ref.get());
    const shards = await ref.collection(NAMES.shards).get();
    shards.docs.forEach(put);
  }
  const listings = await db.collection(NAMES.listings).get();
  listings.docs.forEach(put);
  return out;
}

/**
 * 切り替えの目印を読む（読めなければ保守中。VM-8）。
 * @param {Db} db 置き場
 * @return {Promise<SwitchDoc>} 目印
 */
export async function readSwitch(db: Db): Promise<SwitchDoc> {
  try {
    const d = await db.doc(`${NAMES.config}/${NAMES.switchDoc}`).get();
    return switchOf(d.exists ? d.data() : undefined);
  } catch {
    return switchOf(undefined);
  }
}

/* ------------------------------------------------------------ 回す */

/** 回し方 */
export type RunMode = "dry" | "apply";
/** 回した結果（件数だけ。人を指す字を持たない） */
export type RunReport = {
  kind: "migrate" | "rollback" | "cleanup";
  mode: RunMode;
  ok: boolean;
  why: string;
  n: Record<string, number>;
  stops: string[];
  rows: number;
  checks: Check[];
  wrote: number;
};

/**
 * 写しのうち、ある道の書類を取引で読み直す。
 * @param {Tx} tx 取引
 * @param {Db} db 置き場
 * @param {string} path 道
 * @return {Promise<Data | null>} 中身（無ければ null）
 */
async function txRead(tx: Tx, db: Db, path: string): Promise<Data | null> {
  const s = await tx.get(db.doc(path));
  return s.exists ? s.data() ?? null : null;
}

/**
 * **移行を回す**（表3-1 の 5-4〜5-6）。`dry` は下見（1件も書かない）、`apply` は書く。
 * 止まる理由が1件でも在れば、1件も書かずに理由を返す（VM-32）。書いたあとは読み直して
 * 表4-2 を突き合わせる。
 * @param {Db} db 置き場
 * @param {RunMode} mode 回し方
 * @param {Ctx} ctx 移行の時刻と答え
 * @param {string} runId 実行の番号（記録の書類 ID。`apply` のときだけ書く）
 * @return {Promise<RunReport>} 結果
 */
export async function runMigrate(
  db: Db,
  mode: RunMode,
  ctx: Ctx,
  runId: string,
): Promise<RunReport> {
  const sw = await readSwitch(db);
  const snap = await readSnapshot(db);
  const before = measure(snap);
  const plan = planMigrate(snap, ctx);
  const base = {kind: "migrate" as const, mode, n: plan.n,
    stops: [...new Set(plan.stops)].sort(), rows: plan.rows.length};
  if (plan.stops.length) {
    return {...base, ok: false, why: "読めない鍵が在る", checks: [], wrote: 0};
  }
  if (mode === "dry") {
    const checks = reconcile(before, measure(applyPlan(snap, plan)));
    return {...base, ok: checks.every((c) => c.ok), why: "下見", checks,
      wrote: 0};
  }
  if (!sw.readable || sw.mode !== "stop") {
    return {...base, ok: false, why: `目印が stop でない（${sw.mode}）`,
      checks: [], wrote: 0};
  }
  const wrote = await applyMigrate(db, plan, ctx);
  const after = measure(await readSnapshot(db));
  const checks = reconcile(before, after);
  const out: RunReport = {...base, ok: checks.every((c) => c.ok),
    why: "書いた", checks, wrote};
  await writeRecord(db, runId, out, ctx.now);
  return out;
}

/**
 * 予定の書類を、書類ごとの取引で書く。人 → 島と数え札 → 出品の順。
 * 取引の中で読み直して変換し直す（読んだあとに変わっていても、変わったあとの中身で写す）。
 * @param {Db} db 置き場
 * @param {Plan} plan 予定（道を選ぶのに使う）
 * @param {Ctx} ctx 移行の時刻と答え
 * @return {Promise<number>} 書いた書類の数
 */
async function applyMigrate(db: Db, plan: Plan, ctx: Ctx): Promise<number> {
  let wrote = 0;
  const paths = Object.keys(plan.writes).sort();
  for (const p of paths.filter((x) => x.startsWith(`${NAMES.players}/`))) {
    wrote += await db.runTransaction(async (tx) => {
      const cur = await txRead(tx, db, p);
      if (!cur) return 0;
      const r = migratePlayer(cur, ctx);
      if (r.kind === "stop") throw new Error("取引の中で読めない鍵が出た");
      if (r.kind !== "write") return 0;
      tx.set(db.doc(p), r.doc);
      return 1;
    });
  }
  /* 島: 人を写し終えたあとに読み直して立て直す（前の回に写した人の皿も数える） */
  const plan2 = planMigrate(await readSnapshot(db), ctx);
  if (plan2.stops.length) throw new Error("人を写したあとに止まる理由が出た");
  const islands = Object.keys(plan2.writes).sort().filter((x) =>
    x.startsWith(`${NAMES.islands}/`) && x.split("/").length === 2);
  for (const ip of islands) {
    const id = ip.split("/")[1];
    const shardPaths = Object.keys(plan2.writes)
      .filter((x) => x.startsWith(`${ip}/${NAMES.shards}/`));
    wrote += await db.runTransaction(async (tx) => {
      const ref = db.collection(NAMES.islands).doc(id);
      const top = await tx.get(ref);
      const shards = [];
      for (const sp of shardPaths) {
        const d = await txRead(tx, db, sp);
        if (d && d.v !== DATA_VERSION) {
          shards.push({id: sp.split("/").pop() as string, data: d});
        }
      }
      const r = migrateIsland(top.exists ? top.data() ?? null : null,
        shards, id === String(GAME_ISLAND) ? plan2.cooks : {}, ctx);
      if (r.kind === "stop") throw new Error("取引の中で読めない鍵が出た");
      if (r.kind !== "write") return 0;
      tx.set(ref, r.doc);
      for (const s of r.shards) {
        tx.set(ref.collection(NAMES.shards).doc(s.id), s.data);
      }
      return 1 + r.shards.length;
    });
  }
  for (const p of paths.filter((x) => x.startsWith(`${NAMES.listings}/`))) {
    wrote += await db.runTransaction(async (tx) => {
      const cur = await txRead(tx, db, p);
      if (!cur) return 0;
      const r = migrateListing(cur);
      if (r.kind === "stop") throw new Error("取引の中で読めない鍵が出た");
      if (r.kind !== "write") return 0;
      tx.set(db.doc(p), r.doc);
      return 1;
    });
  }
  return wrote;
}

/**
 * 予定の書類を、書類ごとの取引で読み直して当てる（戻しと後片付け）。
 * @param {Db} db 置き場
 * @param {Plan} plan 予定
 * @param {Function} again 読み直した中身から、書く中身を決め直す
 * @return {Promise<number>} 書いた（消した）書類の数
 */
async function applyEach(
  db: Db,
  plan: Plan,
  again: (d: Data) => {kind: "skip"} | {kind: "write"; doc: Data} |
    {kind: "delete"},
): Promise<number> {
  let wrote = 0;
  for (const p of Object.keys(plan.writes).sort()) {
    wrote += await db.runTransaction(async (tx) => {
      const cur = await txRead(tx, db, p);
      if (!cur) return 0;
      const r = again(cur);
      if (r.kind === "write") tx.set(db.doc(p), r.doc);
      if (r.kind === "delete") tx.delete(db.doc(p));
      return r.kind === "skip" ? 0 : 1;
    });
  }
  return wrote;
}

/**
 * **開ける前の戻し**（VM-35）。目印が `v4` のあいだは回らない（開けたあとは前に進めて直す）。
 * @param {Db} db 置き場
 * @param {RunMode} mode 回し方
 * @param {number} now いま
 * @param {string} runId 実行の番号
 * @return {Promise<RunReport>} 結果
 */
export async function runRollback(
  db: Db,
  mode: RunMode,
  now: number,
  runId: string,
): Promise<RunReport> {
  const sw = await readSwitch(db);
  const plan = planRollback(await readSnapshot(db));
  const base = {kind: "rollback" as const, mode, n: plan.n, stops: [],
    rows: 0, checks: []};
  if (mode === "dry") return {...base, ok: true, why: "下見", wrote: 0};
  if (sw.mode === "v4" || !sw.readable) {
    return {...base, ok: false, why: `目印が ${sw.mode}（開けたあとは戻さない）`,
      wrote: 0};
  }
  const wrote = await applyEach(db, plan, rollbackDoc);
  const out: RunReport = {...base, ok: true, why: "戻した", wrote};
  await writeRecord(db, runId, out, now);
  return out;
}

/**
 * **後片付け**（VM-36）: 開けてから14日たった書類の `pre` を消す。
 * @param {Db} db 置き場
 * @param {RunMode} mode 回し方
 * @param {number} now いま
 * @param {string} runId 実行の番号
 * @return {Promise<RunReport>} 結果
 */
export async function runCleanup(
  db: Db,
  mode: RunMode,
  now: number,
  runId: string,
): Promise<RunReport> {
  const sw = await readSwitch(db);
  const plan = planCleanup(await readSnapshot(db));
  const base = {kind: "cleanup" as const, mode, n: plan.n, stops: [],
    rows: 0, checks: []};
  if (mode === "dry") return {...base, ok: true, why: "下見", wrote: 0};
  const since = sw.cutoverAt ?? Number.POSITIVE_INFINITY;
  if (sw.mode !== "v4" || now - since < PRE_KEEP_DAYS * 86_400_000) {
    return {...base, ok: false, why: "開けてから14日たっていない", wrote: 0};
  }
  const wrote = await applyEach(db, plan, cleanupDoc);
  const out: RunReport = {...base, ok: true, why: "片づけた", wrote};
  await writeRecord(db, runId, out, now);
  return out;
}

/**
 * 実行の記録を書く（件数と合否だけ。人を指す字を入れない）。
 * @param {Db} db 置き場
 * @param {string} runId 実行の番号
 * @param {RunReport} r 結果
 * @param {number} now いま
 */
async function writeRecord(
  db: Db,
  runId: string,
  r: RunReport,
  now: number,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    tx.set(db.collection(NAMES.migrations).doc(runId), recordOf(r, now));
  });
}

/**
 * 実行の記録の中身（件数と合否。`stops` は鍵の名前だけで、人を指す字は持たない）。
 * @param {RunReport} r 結果
 * @param {number} now いま
 * @return {Data} 記録
 */
export function recordOf(r: RunReport, now: number): Data {
  return {kind: r.kind, mode: r.mode, ok: r.ok, why: r.why, at: now,
    n: r.n, wrote: r.wrote, rows: r.rows, stops: r.stops.length,
    checks: r.checks.map((c) => ({id: c.id, ok: c.ok}))};
}
