/**
 * **板を開いたときに、物語の「画面を開く」手順を送る。**（物語の仕様 VS-25・表7-1。決定の記録 0084。#1810）
 *
 * 物語の第3話〜第6話には、図鑑・島民レベル・今日のデイリー・売店のアプリの棚を開く手順（`open:book`・`open:level`・
 * `open:daily`・`open:buffs`）がある。その板を開いたとき、**いまの手順がその手順のときだけ**、画面の側から
 * `{type: "story.step", step: "open:…"}` を1回送る。物語の確かめ台の「〇〇を開く」でも進められるので、送れなくても板は動く。
 *
 * - 「開いた」は、板が出たとき（島ではシートを開いたとき・確かめ台では欄が出たとき）。出たあとに手順が替わっても送らない
 *   （確かめ台は欄がいつも出ているので、手順が替わるたびに送ると、物語の「開く」を見る前に進んでしまう）
 * - **同じ手順を2回送らない。** 送った手順はこの端末で覚え、板を閉じて開き直しても送らない。届かなかったとき
 *   （`down`・投げた）と、**混み合い・保守で断られたとき（`quota`・`maintenance`）**は忘れて、次に開いたときにもう一度
 *   送る（VU-44。混み合いで断られると、前は読み込み直すまで「送った」扱いのまま止まっていた。調査 2026-12-14）。
 *   手順の中身で断られた（`not-now` など）ときは送り直さない
 * - 送るのは手順の名前だけ。進んだかどうかは口が決める（いまの手順でなければ `not-now` で断る）
 */

/** 物語の欄のうち、ここが読む所（口が返す `Story4` の形。始まっている章ごとのいまの手順） */
export type OpenStory4 = { open: readonly { step: string }[] };

/** 物語が「開く」手順を持つ板 */
export type Opened4 = "book" | "level" | "daily" | "buffs";

/** 手順を送る口（確かめ台は `api.act`、島のシートは島の送り口） */
export type SendStep4 = (body: { type: "story.step"; step: string }) => Promise<{ ok: boolean; why?: string }>;

/** 送り直してよい断り（混み合い・保守。届かなかった `down` は別に見る）。VU-44 */
const AGAIN = new Set(["quota", "maintenance"]);

/** この端末で送った手順（開き直しても2回目を送らない） */
const SENT = new Set<string>();

/**
 * 開いた板について送る手順の名前。始まっている章（メインとパン）のいまの手順のどれかが `open:<板>` で、
 * まだ送っていないときだけ返す。
 * @param story 口が返した物語の欄（まだ読んでいなければ無い）
 * @param what 開いた板
 * @param sent 送った手順
 * @return 送る手順の名前（送らないなら null）
 */
export function openStep(story: OpenStory4 | null | undefined, what: Opened4, sent: ReadonlySet<string>): string | null {
  const step = `open:${what}`;
  if (!story || sent.has(step)) return null;
  return story.open.some((s) => s.step === step) ? step : null;
}

/**
 * 開いた板について、送るべきなら1回送る。届かなかったときだけ、送った覚えを消す（次に開いたときに送り直す）。
 * @param what 開いた板
 * @param story 物語の欄
 * @param send 送る口
 * @param sent 送った手順（既定はこの端末の覚え）
 * @return 送ったら true
 */
export function sendOpen(what: Opened4, story: OpenStory4 | null | undefined, send: SendStep4, sent: Set<string> = SENT): boolean {
  const step = openStep(story, what, sent);
  if (!step) return false;
  sent.add(step);
  send({ type: "story.step", step }).then(
    (r) => {
      if (!r.ok && r.why === "down") sent.delete(step);
      else if (!r.ok && AGAIN.has(r.why ?? "")) sent.delete(step);
    },
    () => sent.delete(step),
  );
  return true;
}
