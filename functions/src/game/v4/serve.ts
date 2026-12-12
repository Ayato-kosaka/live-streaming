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
  type Reg4,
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
import {type Db, type DocRef, type Tx} from "./store";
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

/**
 * **1操作1取引。** 目印を読み直し、書類を読み、受け口で次の状態にして、変わったときだけ書く。
 * @param {Db} db 置き場
 * @param {Job4} job 取引に渡すもの
 * @param {Reg4} reg 操作の部品の並び
 * @return {Promise<Served4>} 結果
 */
export async function serve4(db: Db, job: Job4, reg: Reg4): Promise<Served4> {
  return db.runTransaction(async (tx: Tx): Promise<Served4> => {
    const r = switchRead(await tx.get(db.doc(SWITCH_PATH)));
    const route = routeOf(r, job.who);
    if (route !== job.route) return {route: "maintenance"};
    const ref: DocRef = db.doc(pathOf(route, job.uid));
    const snap = await tx.get(ref);
    const raw = snap.exists ? (snap.data() ?? null) as Json | null : null;
    const c: Ctx4 = {uid: job.uid, now: job.now, world: job.world,
      seed: job.seed, op: job.act?.act.op ?? "", place: route};
    const out = job.act ?
      act4(raw, job.act.act, job.act.def, c, reg) :
      me4(raw, c, reg);
    if (out.kind === "maintenance") return {route: "maintenance"};
    if (out.write) tx.set(ref, out.s as unknown as Json);
    return {
      route,
      ok: out.ok,
      ...(out.why ? {why: out.why} : {}),
      ...(out.got ? {got: out.got} : {}),
      me: view4(out.s as Life4, c, reg),
      wrote: out.write,
      unknown: unknownOfPlayer4(out.s as unknown as Json).length,
    };
  });
}
