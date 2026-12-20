/**
 * 付箋の返信を**誰の名で**出すか（決定の記録 0104・`docs/island-api.md` 4章）。
 *
 * 返信の名義は2つ。あやと本人が机から返したものは「あやと」、運営が毎日の付箋の見回りで返したものは
 * 「あやと島案内鳥」。口は案内鳥のときだけ `replyAs: "guide"` を返し、**欄が無ければあやと**
 * （この欄ができる前の返信は全部あやとの名）。
 *
 * **名義の字はここ1か所。** 返信を出す面（付箋の板・じぶんの付箋・机）は、名前の字を直に書かずにここを通す。
 * 面ごとに「あやと」を書いていると、案内鳥の返信が1か所だけあやとの名で出る
 * （`site/selftest/replyname_selftest.mjs` が面を歩いて数える）。
 */

/** 口が返す名義の字。`functions/src/islandApi.ts` の `REPLY_AS_GUIDE` と同じ */
export const REPLY_AS_GUIDE = "guide";

/** 名義ごとの、画面に出す名前 */
export const REPLY_NAMES = {
  ayato: "あやと",
  guide: "あやと島案内鳥",
} as const;

/**
 * 返信の名前。**知らない字・無い欄は「あやと」**（取り違えても案内鳥を名乗らない向きに倒す）。
 * @param n 付箋（`replyAs` だけ見る）
 */
export function replyName(n: { replyAs?: string | null }): string {
  return n.replyAs === REPLY_AS_GUIDE ? REPLY_NAMES.guide : REPLY_NAMES.ayato;
}
