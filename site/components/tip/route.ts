import type { BackView } from "./back";

/**
 * 応援所の**段**。どの紙を出しているかの鍵で、困りごとをどの段で先に出すか（`docs/spec/tip-help.md` 3章の `at`）と
 * 同じ字にしてある（`site/content/tip-help.ts` の `TipHelpScreen`。#1484）。
 *
 * | 鍵 | 紙 |
 * | --- | --- |
 * | `enter` | 開いた直後（形だけの板・読めなかった） |
 * | `signin` | YouTube で入る |
 * | `channel` | チャンネルを確かめている・結べなかった |
 * | `form` | 金額とメッセージ |
 * | `check` | 払う前の最終確認 |
 * | `stripe` | 支払いの画面（島の外。この面には出ない。困りごとの鍵としてだけ使う） |
 * | `back` | 支払いの画面から戻ってきた紙 |
 * | `closed` | お休み |
 * | `after` | どの段にもいない（困りごとの鍵としてだけ使う） |
 */
export type TipAt = "enter" | "signin" | "channel" | "form" | "check" | "stripe" | "back" | "closed" | "after";

/**
 * お届けまでの道のり（面の上の6つの印）。**押すのは前の5つで、お届けは島がやる。**
 * 依頼の段（開く→ログイン→金額→メッセージ→確認→支払い→確かめ→配送→お届け完了）のうち、
 * 本人がすることを1つずつ並べ、確かめ・配送・完了は「お届け」の1つにまとめた（戻ってきた紙が、その3つを字と絵で言う）。
 */
export const STOPS = ["ログイン", "金額", "メッセージ", "確認", "支払い", "お届け"] as const;

/** 本人がする段の最後（支払い）。お届けは島がやるので「あと◯つ」に数えない */
const LAST_ACT = 4;

/** いまどこか。`now` は光らせる印（無ければ `null`）、`done` は済んだ印の数（頭から） */
export type Spot = { now: number | null; done: number };

/**
 * 段と、その段の中の様子から、道のりのどこにいるかを決める。
 * @param at いまの紙
 * @param o.msg 金額とメッセージの紙で、メッセージの欄にいる（入っている・書いた）
 * @param o.sending 最終確認の紙で「払う」を押して、支払いの画面へ移るところ
 * @param o.view 戻ってきた紙のどれか
 */
export function spotOf(at: TipAt, o: { msg?: boolean; sending?: boolean; view?: BackView } = {}): Spot {
  switch (at) {
    case "signin":
    case "channel":
      return { now: 0, done: 0 };
    case "form":
      return o.msg ? { now: 2, done: 2 } : { now: 1, done: 1 };
    case "check":
      return o.sending ? { now: 4, done: 4 } : { now: 3, done: 3 };
    case "stripe":
      return { now: 4, done: 4 };
    case "back":
      /* 払えたかを確かめているあいだと、払われていなかったときは「支払い」。
         払えたと分かった（お届けの途中・確かめられない）なら「お届け」、届いたら全部済み */
      if (o.view === "recorded") return { now: null, done: STOPS.length };
      if (o.view === "processing" || o.view === "unknown") return { now: 5, done: 5 };
      return { now: 4, done: 4 };
    default:
      return { now: null, done: 0 };
  }
}

/** 「お届けまで、あと◯つ」の◯（いまの段を入れて数える）。本人がする段にいないときは `null` */
export function leftOf(s: Spot): number | null {
  if (s.now === null || s.now > LAST_ACT) return null;
  return LAST_ACT - s.now + 1;
}
