/**
 * 島のくらし Ver.4 の**持ち物に足す**共通の部品（`docs/island-game-v4-migration.md` 表1-3 の
 * `bag`・`bagAt`、表1-4 の鍵。段3。#1764）。
 *
 * - 置き場は書類の直下の `bag`。章をまたいで全部持ち越す（U-06 のご回答 A。2026-12-12。V-G04-4）ので、
 *   章の島ごとの置き場（`local.{島}.bag`）は作らない。引数の `island` は、呼ぶ部品の形をそろえるために
 *   残している（章の島ごとの待ち `local.{島}` を読む部品と同じ並び）
 * - 個数と「最後に増えた時刻」（`bagAt`）を同じ取引で書く。減らす部品（売る・作る・入れる）は
 *   あとの段が足す
 *
 * あとの段（旅歩きの受け取りなど）も、持ち物に足すときはここを呼ぶ（置き場の分岐を2か所に持たない）。
 *
 * - **珍品（鍵の頭 `r:`）だけは、数を `rares`（珍品の id → 手元の数）に持つ**（V-E04-2・表1-4。決定の記録 0141）。
 *   売る・出す・買う・戻る・受け取るは、ほかの品と同じここの4つを通り、鍵の頭で置き場を分ける。
 *   見つけた記録は図鑑（`dex` の `r:`）にあり、ここで数が 0 になっても残る
 */

import {type ItemKey4, type Life4, type Local4} from "./shape";

/**
 * 章の島ごとの待ち（`local.{島}`）。無ければ空で作る。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @return {Local4} 待ち
 */
export function localOf(s: Life4, island: string): Local4 {
  const all = s.local && typeof s.local === "object" ? s.local : {};
  const cur = all[island];
  const l: Local4 = cur && typeof cur === "object" ? cur :
    {points: {}, seats: {}, shots: {}};
  s.local = {...all, [island]: l};
  return l;
}

/** 珍品の鍵の頭（数の置き場だけが `rares`） */
const RARE_HEAD = "r:";

/**
 * 持ち物に足す。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {ItemKey4} key 品の鍵（表1-4）
 * @param {number} n 個数
 * @param {number} now いま
 */
export function addItem4(
  s: Life4,
  island: string,
  key: ItemKey4,
  n: number,
  now: number,
): void {
  const had = itemCount4(s, island, key);
  if (key.startsWith(RARE_HEAD)) {
    s.rares = {...s.rares, [key.slice(RARE_HEAD.length)]: had + n};
  } else {
    s.bag = {...s.bag, [key]: had + n};
  }
  s.bagAt = {...s.bagAt, [key]: now};
}

/**
 * 持ち物の個数を読む。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {ItemKey4} key 品の鍵（表1-4）
 * @return {number} 個数
 */
export function itemCount4(s: Life4, island: string, key: ItemKey4): number {
  return Number(key.startsWith(RARE_HEAD) ?
    s.rares?.[key.slice(RARE_HEAD.length)] : s.bag?.[key]) || 0;
}

/**
 * 持ち物から減らす（段5で足した）。足りなければ何も変えずに false。0 になった鍵は
 * 個数と時刻（`bagAt`）の両方から消す（空の鍵を書類に残さない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {ItemKey4} key 品の鍵（表1-4）
 * @param {number} n 個数（1 以上）
 * @return {boolean} 減らせたか
 */
export function takeItem4(
  s: Life4,
  island: string,
  key: ItemKey4,
  n: number,
): boolean {
  const left = itemCount4(s, island, key) - n;
  if (!(n > 0) || left < 0) return false;
  const rare = key.startsWith(RARE_HEAD);
  const id = rare ? key.slice(RARE_HEAD.length) : key;
  const box = {...(rare ? s.rares : s.bag)};
  const at = {...s.bagAt};
  if (left > 0) box[id] = left;
  else {
    delete box[id];
    delete at[key];
  }
  if (rare) s.rares = box;
  else s.bag = box;
  s.bagAt = at;
  return true;
}

/**
 * 持ち物の全部（1 以上の鍵だけ。段5で足した）。珍品は `r:<珍品>` の鍵で、ほかの品のうしろに並べる。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @return {Array<[ItemKey4, number]>} 鍵と個数
 */
export function bagEntries4(s: Life4, island: string): [ItemKey4, number][] {
  return [...Object.entries(s.bag ?? {}),
    ...Object.entries(s.rares ?? {}).map(([id, n]) => [RARE_HEAD + id, n])]
    .map(([k, n]) => [k, Number(n) || 0] as [ItemKey4, number])
    .filter(([, n]) => n > 0);
}
