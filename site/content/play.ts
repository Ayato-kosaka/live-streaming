/**
 * **遊び方の面（`/play`）の名前と、面の外へ持ち出す字。**（G-142。G-87 の役目を引き継ぐ）
 *
 * 面の h1・面の一覧（`lib/pages.ts`）・島のなか ぜんぶ（`content/directory.ts`）・`llms.txt` が同じ字を読む。
 * 出すかどうかは `content/game.ts` の `GAME_PUBLIC`（ここは字だけを持つ）。
 */

import { PLAY4_DESCRIPTION, PLAY4_LEAD_PARTS, PLAY4_TITLE_TAIL } from "@/components/game/v4/play4";

/**
 * 出す版（V-X03-1）。**島のくらし Ver.4 への切り替えの PR で、この1行を `4` にする。**
 * 遊び方の面の題・頭の1行・章立て・終わりの一言と、`llms.txt` の一文が、まとめて Ver.4 の字に替わる
 * （Ver.4 の字と章は `components/game/v4/play4.ts`、章の絵は `Play4Art.tsx`）。切り替えまでは、いまの版の字のまま出す
 */
export const PLAY_VERSION = 3 as 3 | 4;

/** 面の名前。h1・パンくず・索引の行（G-142「あやと島の遊び方」） */
export const PLAY_NAME = "あやと島の遊び方";

/** 面の題（貼られたときの題） */
export const PLAY_TITLE = `${PLAY_NAME} — ${PLAY_VERSION === 4 ? PLAY4_TITLE_TAIL : "配信の旅から生まれた島で、冒険・畑・料理・ペット"}`;

/** h1 の下の1行。何の遊びかを1行で。折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`） */
export const PLAY_LEAD_PARTS =
  PLAY_VERSION === 4 ? PLAY4_LEAD_PARTS : ["あやとの旅の配信から生まれた島で、", "冒険・畑・料理・ペットを楽しみ、", "みんなで名所を建てる。"];
export const PLAY_LEAD = PLAY_LEAD_PARTS.join("");

/** 検索と、貼られたときの一文 */
export const PLAY_DESCRIPTION =
  PLAY_VERSION === 4
    ? PLAY4_DESCRIPTION
    : "あやとが旅先の配信で作った料理と、街歩きで見た建物から生まれた、冬のバルカンの島。スティックで歩き、「見わたす」でまわりを眺め、迷ったら行き方の「自動で歩く」。野鳥の巣箱の野鳥に頼む野鳥冒険・畑の園芸・かまどの料理・ペットとの散歩で遊ぶほどレベルが上がり、島のみんなの力で、配信で見た名所が少しずつ建っていく。";
