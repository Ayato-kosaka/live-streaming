/**
 * **同じことを指す言葉の表。**（画面ごとに言い方が割れないように、ここから取る）
 *
 * 「島に戻る」が3通り、「揺する」が2通り、同じ道案内のボタンが「行き方」と「道を出す」の2通りになっていた。遊ぶ人には別の
 * 物に見える。新しく同じことを言うときは、字を手で書かずにここから取る。割れた字が画面に戻ると
 * `site/selftest/gamev4_terms_selftest.mjs` が赤になる。
 *
 * React も `@/` も読まない（見張りと口の側の道具がそのまま読む）。
 */

/** 「◯◯に戻る」（島へも、板の中の一覧へも、同じ言い方） */
export const backTo4 = (where: string): string => `${where}に戻る`;
/** 「◯◯への道を出す」（場所を言わなくても分かる所は `TERMS4.route`） */
export const routeTo4 = (place: string): string => `${place}への${TERMS4.route}`;

export const TERMS4 = {
  /** 板を閉じて島へ戻るボタン */
  home: backTo4("島"),
  /** 足あとを引くボタン（「行き方」は、場所を選ぶ画面の名前） */
  route: "道を出す",
  /** 木からの採集（`story/now.ts` の `VERB_JA.shake` と同じ字） */
  shake: "木を揺する",
  /** 編集所で作る物の名前と、できあがるまでの動き */
  short: "ショート",
  shortDone: "ショートを仕上げる",
  shortTake: "ショートを受け取る",
  /** ペットが練習している芸 */
  nextTrick: "つぎの芸",
} as const;
