import { step } from "@/lib/steps";

/**
 * 応援所の道のりを、段ごとに**数だけ**数えてもらう呼び口（#1480。数える口は `site/lib/steps.ts` の `step`）。
 * 面は、段に着いたところでこれを1回呼ぶ。同じ段は1つの画面で1回しか送らない（`step` が決める）。
 *
 * 段の名前は、その口の `STEPS` と同じ字の並び（応援所の面が呼ぶぶんだけ。困ったときの4つ
 * `help_open`・`faq_view`・`question`・`ask` は、#1488 の部品が自分で呼ぶ）。
 * **渡すのは段の名前だけ。** 打った字・名前・金額を渡す引数を作らない。
 *
 * | 段 | 面のどこで呼ぶか |
 * | --- | --- |
 * | `open` | 応援所が出た（どの紙でも1回） |
 * | `login_start` | 「YouTubeでログイン」を押した |
 * | `login_ok` | 入っていなかった人が、この面で入れた |
 * | `login_fail` | ログインの失敗の字が出た |
 * | `channel_ok` | チャンネルが結ばれていて、金額の紙が出た |
 * | `amount` | 金額とメッセージの紙が出た |
 * | `confirm` | 払う前の最終確認の紙が出た |
 * | `pay` | 「◯円を払う」を押した |
 * | `paid` | 戻ってきて、払えたと口が答えた（お届けの途中か、届いた） |
 * | `saved` | 届いたと口が答えた |
 */
export type TipStep =
  | "open"
  | "login_start"
  | "login_ok"
  | "login_fail"
  | "channel_ok"
  | "amount"
  | "confirm"
  | "pay"
  | "paid"
  | "saved";

/** 段を1つ数えてもらう。落ちても面は何も変えない（`step` の決め） */
export const mark = (s: TipStep): void => step(s);
