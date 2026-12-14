/**
 * **遊び方の面（`/play`）の名前と、面の外へ持ち出す字。**（G-142。G-87 の役目を引き継ぐ）
 *
 * 面の h1・面の一覧（`lib/pages.ts`）・島のなか ぜんぶ（`content/directory.ts`）・`llms.txt` が同じ字を読む。
 * 出すかどうかは `content/game.ts` の `GAME_PUBLIC`（ここは字だけを持つ）。
 *
 * 遊び方は Ver.4 の遊び方だけ（`docs/island-game-v4-screens.md` VU-39・VU-63）。**版を分ける定数を置かない**
 * （切り替えはゲームと同じ目印 `gameConfig/switch` の1か所。旧版の遊び方は Ver.4 の公開で終わる）。
 * 字と章は `components/game/v4/play4.ts`。
 */

import { PLAY4_DESCRIPTION, PLAY4_LEAD_PARTS, PLAY4_TITLE_TAIL } from "@/components/game/v4/play4";

/** 面の名前。h1・パンくず・索引の行（G-142「あやと島の遊び方」） */
export const PLAY_NAME = "あやと島の遊び方";

/** 面の題（貼られたときの題） */
export const PLAY_TITLE = `${PLAY_NAME} — ${PLAY4_TITLE_TAIL}`;

/** h1 の下の1行。何の遊びかを1行で。折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`） */
export const PLAY_LEAD_PARTS = PLAY4_LEAD_PARTS;
export const PLAY_LEAD = PLAY_LEAD_PARTS.join("");

/** 検索と、貼られたときの一文 */
export const PLAY_DESCRIPTION = PLAY4_DESCRIPTION;
