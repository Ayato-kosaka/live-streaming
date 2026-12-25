/**
 * 付箋を書いた人の**呼び名**（「◯◯ さん」）。**「さん」を重ねない。**
 *
 * 名前を結んでいない人の付箋は、口が `by` に「名無しさん」を入れて返す（`functions/src/islandApi.ts`）。そこへ画面が
 * 「さん」を足して「名無しさん さん」と出ていた（2026-12-25 の審査。4つの面が同じ形だった）。名前が「さん」で終わる人も同じ。
 * 付箋の名前を出す面は、字を直に足さずにここを通す（`site/selftest/gamev4_sticky_selftest.mjs` の `name`）。
 * サーバーの側の同じ決めは `functions/src/tip.ts` の `callName`。
 * @param name 口が返した名前
 * @return 呼び名
 */
export const callName = (name: string): string => (name.trimEnd().endsWith("さん") ? name : `${name} さん`);
