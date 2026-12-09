/**
 * **遊び方の面（`/play`）の名前と、面の外へ持ち出す字。**（G-87・ADR 0055 決定4）
 *
 * 面の h1・面の一覧（`lib/pages.ts`）・島のなか ぜんぶ（`content/directory.ts`）・`llms.txt` が同じ字を読む。
 * 出すかどうかは `content/game.ts` の `GAME_PUBLIC`（ここは字だけを持つ）。
 */

/** 面の名前。h1・パンくず・索引の行 */
export const PLAY_NAME = "島のくらし";

/** h1 の下の1行。何の遊びかを1行で。折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`） */
export const PLAY_LEAD_PARTS = ["あやとが旅先の配信で作った料理を、", "島でみんなと作る。"];
export const PLAY_LEAD = PLAY_LEAD_PARTS.join("");

/** 検索と、貼られたときの一文 */
export const PLAY_DESCRIPTION =
  "あやとが旅先の配信で作った料理を、バルカンの島で作る遊び。小鳥のおつかいで材料を集めて、かまどで料理を作り、料理図鑑をうめる。工事中の建物に料理をとどけると、配信で見た建物が、島で遊ぶみんなで少しずつ建っていく。";
