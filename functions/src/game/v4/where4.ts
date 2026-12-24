/**
 * **品の在りか（どこで手に入るか）を決める、1つの読み。**（図鑑と、趣味の画面の「増えるもの」が同じものを読む）
 *
 * 図鑑の名所は、建っていなくても布をかぶっていても「展望の塔で撮る」と言い、
 * 習熟度の画面は同じ名所を「島に建つと撮れる」と言っていた。始めていない美食家の
 * 料理は、図鑑だけが「レシピ屋で買える」と言っていた（2026-12-23 の総点検）。
 * 料理・レシピ・行き先は `shelf.ts` の `*Where4`、名所はここの `markWhere4`。習熟度は `heldLevel4` で渡す。
 */

import {hobbyLevel4} from "./mastery";
import {builtOf, photoLevel, unlockLv, unveiledOf4, type Landmark4}
  from "./photo";
import {type World4} from "./level";
import {type Hobby4, type Life4} from "./shape";

/**
 * 在りかを決めるときの習熟度。**始めていない趣味は 0**（`hobbyLevel4` は、始めていなくても 1 を返す。それで決めると、
 * 棚の出ない人に「レシピ屋で買える」と言う。決定の記録 0105）。
 * @param {Life4} s 書類
 * @param {Hobby4} h 趣味
 * @return {number} レベル
 */
export const heldLevel4 = (s: Life4, h: Hobby4): number =>
  s.hobbies?.[h] ? hobbyLevel4(s, h) : 0;

/**
 * 名所1つの、本人から見た様子（名前は返さない）。
 * - `shot`: 撮った
 * - `ready`: 撮れる（建って、布を外して、物語を終えた）
 * - `veil`: 建っていて、レベルも届いている。布を外すと撮れる
 * - `build`: まだ島に建っていない（レベルが届いても撮れない）
 * - `later`: 建っていて、レベルがまだ
 */
export type MarkWhere4 = "shot" | "ready" | "veil" | "build" | "later";

/** 島に建った名所と、布を外して物語を終えた名所（並べるあいだに何度も数えない） */
export type Marks4 = {
  own: number;
  built: ReadonlySet<string>;
  open: ReadonlySet<string>;
};

/**
 * 名所の在りかを決める材料を、1回だけ数える。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {Marks4} 材料
 */
export const marks4 = (s: Life4, world: World4): Marks4 => ({
  own: s.hobbies?.photo ? photoLevel(s) : 0,
  built: new Set(builtOf(world).map((m) => m.plot.id)),
  open: unveiledOf4(s, world),
});

/**
 * 名所1つの在りか。
 * @param {Life4} s 書類
 * @param {Landmark4} m 名所
 * @param {Marks4} at 材料（`marks4`）
 * @return {MarkWhere4} 在りか
 */
export function markWhere4(s: Life4, m: Landmark4, at: Marks4): MarkWhere4 {
  const id = m.plot.id;
  if (s.dex?.[`l:${id}`] !== undefined) return "shot";
  if (!at.built.has(id)) return "build";
  if (unlockLv(m.order) > at.own) return "later";
  return at.open.has(id) ? "ready" : "veil";
}
