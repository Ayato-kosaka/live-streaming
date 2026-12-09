/**
 * **遊び方の面（`/play`）の名前と、面の外へ持ち出す字。**（G-142。G-87 の役目を引き継ぐ）
 *
 * 面の h1・面の一覧（`lib/pages.ts`）・島のなか ぜんぶ（`content/directory.ts`）・`llms.txt` が同じ字を読む。
 * 出すかどうかは `content/game.ts` の `GAME_PUBLIC`（ここは字だけを持つ）。
 */

/** 面の名前。h1・パンくず・索引の行（G-142「あやと島の遊び方」） */
export const PLAY_NAME = "あやと島の遊び方";

/** h1 の下の1行。何の遊びかを1行で。折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`） */
export const PLAY_LEAD_PARTS = ["あやとの旅の配信から生まれた島で、", "冒険・畑・料理・ペットを楽しみ、", "みんなで名所を建てる。"];
export const PLAY_LEAD = PLAY_LEAD_PARTS.join("");

/** 検索と、貼られたときの一文 */
export const PLAY_DESCRIPTION =
  "あやとが旅先の配信で作った料理と、街歩きで見た建物から生まれた、冬のバルカンの島。おつかい鶏の冒険・畑の園芸・かまどの料理・ペットとの散歩で遊ぶほどレベルが上がり、島のみんなで集めた数で、配信で見た名所が少しずつ建っていく。";
