/**
 * **島の時計（口の時計に合わせた、いま）。**（VU-92）
 *
 * 旅の帰り・動画のできあがり・お世話ができる時刻などは、口がサーバーの時計で返す。画面が端末の時計とそのまま比べると、
 * 時計が数分進んだ端末では「受け取る」が光るのに断られ、遅れた端末ではでき上がっているのに残り時間が出続けた。
 * 口の答え（`view4` の `now`）を受け取るたびに端末との差を持ち、残り時間と「できた」の判定は全部 `now4()` を通す。
 */

/** 端末の時計に足すずれ（ミリ秒） */
let skew = 0;
/** いまのずれを測ったときの往復の長さ（ミリ秒。短いほど正しい） */
let trust = Infinity;

/** 島の時計の、いま（ミリ秒）。口に1度も届いていなければ、端末の時計のまま */
export const now4 = (): number => Date.now() + skew;

/**
 * 口の答えの時刻に合わせる。答えが届くまでの半分だけ、口の時刻は進んでいるとみなす。往復が長い答えは当てにならないので、
 * 前より往復が短い答えか、往復では説明のつかないほどずれた答え（端末の時計を直した・眠って起きた）だけを採る
 * @param server 口の時刻（`view4` の `now`。前の口は返さない）
 * @param sent 送った時刻（端末の時計）
 * @param got 受け取った時刻（端末の時計）
 */
export function syncClock4(server: unknown, sent: number, got: number): void {
  if (typeof server !== "number" || !Number.isFinite(server) || got < sent) return;
  const trip = got - sent;
  const next = server + trip / 2 - got;
  if (trip > trust && Math.abs(next - skew) <= trip / 2 + 1000) return;
  skew = next;
  trust = trip;
}
