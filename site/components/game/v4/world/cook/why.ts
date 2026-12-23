/** **料理だけの断りの字。** ほかの断りは、島の共通の表（`screens/reply4.ts`）から引く */

import { why4 } from "../../screens/reply4";

/** 料理だけの断り（ほかは `why4`） */
const WHY_COOK: Readonly<Record<string, string>> = {
  "no-recipe": "そのレシピを、まだ持っていません。",
  stove: "そのコンロは、まだ使えません。",
  early: "少し早かったみたい。もう一度どうぞ。",
  "bad-play": "うまくいきませんでした。もう一度どうぞ。",
};
export const whyCook4 = (why: string): string => WHY_COOK[why] ?? why4(why, "cook.step");
