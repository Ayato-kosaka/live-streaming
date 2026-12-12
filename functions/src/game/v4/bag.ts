/**
 * 島のくらし Ver.4 の**持ち物に足す**共通の部品（`docs/island-game-v4-migration.md` 表1-3 の
 * `bag`・`bagAt`、表1-4 の鍵。段3。#1764）。
 *
 * - 置き場は U-06 の答えで決まる（`answers.ts`）。A・B は書類の直下の `bag`、C だけ章の島ごとの
 *   `local.{島}.bag`。答えが来たら `answers.ts` の1文字を直すだけで、ここを呼ぶ部品の全部が替わる
 * - 個数と「最後に増えた時刻」（`bagAt`）を同じ取引で書く。減らす部品（売る・作る・入れる）は
 *   あとの段が足す
 *
 * あとの段（旅歩きの受け取りなど）も、持ち物に足すときはここを呼ぶ（置き場の分岐を2か所に持たない）。
 */

import {ANSWERS} from "./answers";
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

/**
 * 持ち物に足す（U-06 の置き場）。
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
  if (ANSWERS.U06 === "C") {
    const l = localOf(s, island);
    l.bag = {...l.bag, [key]: (Number(l.bag?.[key]) || 0) + n};
    l.bagAt = {...l.bagAt, [key]: now};
    return;
  }
  s.bag = {...s.bag, [key]: (Number(s.bag?.[key]) || 0) + n};
  s.bagAt = {...s.bagAt, [key]: now};
}

/**
 * 持ち物の個数を読む（U-06 の置き場）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {ItemKey4} key 品の鍵（表1-4）
 * @return {number} 個数
 */
export function itemCount4(s: Life4, island: string, key: ItemKey4): number {
  const bag = ANSWERS.U06 === "C" ? s.local?.[island]?.bag : s.bag;
  return Number(bag?.[key]) || 0;
}

/**
 * 持ち物から減らす（U-06 の置き場。段5で足した）。足りなければ何も変えずに false。0 になった鍵は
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
  if (!(n > 0) || itemCount4(s, island, key) < n) return false;
  type M = Record<ItemKey4, number>;
  const drop = (bag: M, at: M) => {
    const left = (Number(bag[key]) || 0) - n;
    const b = {...bag};
    const t = {...at};
    if (left > 0) b[key] = left;
    else {
      delete b[key];
      delete t[key];
    }
    return {b, t};
  };
  if (ANSWERS.U06 === "C") {
    const l = localOf(s, island);
    const {b, t} = drop(l.bag ?? {}, l.bagAt ?? {});
    l.bag = b;
    l.bagAt = t;
    return true;
  }
  const {b, t} = drop(s.bag ?? {}, s.bagAt ?? {});
  s.bag = b;
  s.bagAt = t;
  return true;
}

/**
 * 持ち物の全部（U-06 の置き場。1 以上の鍵だけ。段5で足した）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @return {Array<[ItemKey4, number]>} 鍵と個数
 */
export function bagEntries4(s: Life4, island: string): [ItemKey4, number][] {
  const bag = ANSWERS.U06 === "C" ? s.local?.[island]?.bag : s.bag;
  return Object.entries(bag ?? {})
    .map(([k, n]) => [k, Number(n) || 0] as [ItemKey4, number])
    .filter(([, n]) => n > 0);
}
