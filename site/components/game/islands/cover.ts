/**
 * **表紙と章の島の面（全景・家の札・止まった1枚・「島をながめる」の小さい地図）が描く島。**
 *
 * 歩く島は、切り替えの目印で全員が Ver.4 の島になった（2026-12-19）。全景の札と止まった1枚は前の島の定義
 * （`gameIslandOf`）から解いたままだったので、札が家の無い所や別の建物を指し、表紙の1枚と押して降りる島も別の島だった
 * （レビュー 2026-12-22）。ここを Ver.4 の島の定義に向け、札・1枚・歩く島を1つの定義から出す。
 * 前の島は、手元の見本（`?gamemock=`）が `gameIslandOf` で読むだけ
 */

import { ISLAND4 } from "../v4/district";
import { gameIslandOf } from "./index";
import type { IslandDef } from "./types";

/**
 * 表紙の面が描く島の定義。
 * @param chapter 章の slug
 * @return 定義（遊ぶ島の無い章は null）
 */
export const coverIslandOf = (chapter: string): IslandDef | null => (chapter === ISLAND4.key ? ISLAND4 : gameIslandOf(chapter));
