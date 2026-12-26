/**
 * 応援所の道のりを、段ごとに**数だけ**数えてもらう（#1480。決定の記録 0028）。
 *
 * 呼ぶのは `step("open")` の1行だけ。**送るのは段の名前と端末IDだけ**で、
 * 打った字・名前・金額・メール・トークンを渡す引数は無い（渡す道を作らない）。
 * 口（`POST /island-api/steps`）は、同じ端末・同じ段を1日1回しか数えない。
 *
 * **あやとの端末の分は送らない**（見て回っただけの回が、どこで止まるかの数に混ざる。`lib/flow.ts` と同じ決め。決定の記録 0143）。
 *
 * **落ちても何もしない。** 数えられなかった1回のために、払う人の画面を止めない。
 * 支払いの画面へ出ていく直前でも届くよう `keepalive` で送る。
 *
 * 段の名前は口（`functions/src/steps.ts` の `STEPS`）と**同じ字の並び**
 * （`functions/selftest/sticky_ask_selftest.mjs` が突き合わせる）。
 */

import { API_BASE, clientId } from "./api";
import { rememberedAsOwner } from "./auth";

export const STEPS = [
  "open",
  "login_start",
  "login_ok",
  "login_fail",
  "channel_ok",
  "amount",
  "confirm",
  "pay",
  "paid",
  "saved",
  "help_open",
  "faq_view",
  "question",
  "ask",
] as const;

export type Step = (typeof STEPS)[number];

/** この画面で、もう送った段。**同じ画面で何度呼ばれても1回だけ送る**（口も1日1回しか数えない） */
const sent = new Set<Step>();

/**
 * 段を1つ数えてもらう。返事は待たない。
 * @param s 段の名前（`STEPS` のどれか）
 */
export function step(s: Step): void {
  if (typeof window === "undefined" || sent.has(s) || rememberedAsOwner()) return;
  sent.add(s);
  try {
    void fetch(`${API_BASE}/steps`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ step: s, cid: clientId() }),
      keepalive: true,
    }).catch(() => {
      /* 数えられなかっただけ。画面は何も変えない */
    });
  } catch {
    /* fetch が無い古い端末でも、画面は動かす */
  }
}
