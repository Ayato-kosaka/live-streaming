/**
 * 島のくらし Ver.4 の**読み手**（`docs/island-game-v4-migration.md` VM-4・VM-5・VM-25）。
 *
 * いまの `lifeOf` は、一覧に無い鍵を読むときに黙って落とす（4.5）。Ver.4 の読み手は
 * 書類の鍵を1つも落とさずに返し、読めない鍵は件数で返す（口は誤りの記録に件数を出す）。
 * 切り替えまで、どの口からも呼ばない。
 */

import {unknownOfPlayer4, type Data} from "./migrate";
import {DATA_VERSION, isObj} from "./shape";

/** 読んだ結果 */
export type Read4 =
  | {kind: "not-started"}
  | {kind: "maintenance"}
  | {kind: "ok"; doc: Data; unknown: string[]};

/**
 * 人ごとの書類を Ver.4 の形として読む。
 * - `made` が無ければ、まだ始めていない（はじめの配りものの段へ）
 * - `v` が 4 でない始めた人の書類は、書かずに保守中と答える（VM-4）
 * - Ver.4 の一覧で読めない鍵は、落とさずに書類に残したまま件数で返す（VM-5）
 * @param {Data} raw 書類の中身
 * @return {Read4} 読んだ結果
 */
export function read4(raw: Data): Read4 {
  if (typeof raw.made !== "number") return {kind: "not-started"};
  if (raw.v !== DATA_VERSION) return {kind: "maintenance"};
  return {kind: "ok", doc: JSON.parse(JSON.stringify(raw)) as Data,
    unknown: unknownOfPlayer4(raw)};
}

/**
 * その操作の番号が、もう済んでいるか（VM-25。前の版の操作も含む）。
 * Ver.4 の口は、済んだ番号の2度目に何も書かずに「済み」と返す。
 * @param {Data} doc Ver.4 の書類
 * @param {string} op 操作の番号
 * @return {boolean} 済んでいるか
 */
export function opDone4(doc: Data, op: string): boolean {
  return Array.isArray(doc.ops) &&
    doc.ops.some((o) => isObj(o) && o.op === op);
}
