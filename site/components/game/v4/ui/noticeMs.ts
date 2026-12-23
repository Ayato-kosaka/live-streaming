/**
 * **知らせを出しておく長さ。**（VU-45）
 *
 * 品・経験値の短い知らせは1.5秒。字の多い1行（断り・「島に届きませんでした…」）は、読み終わるまで残す: 前は同じ1.5秒で消え、
 * 売店で買えなかったことが、読む前に画面のどこからも無くなった。
 */

/** 短い知らせの長さと、この字数まではそれで読める */
const SHORT_MS = 1500;
const SHORT_LEN = 14;
/** 1字ふえるごとに足す長さ・いちばん長くても */
const PER_CHAR = 110;
const LONG_MS = 5000;

/**
 * @param text 知らせの字（部品で渡されたものは短い知らせとみなす）
 * @return 出しておく長さ（ミリ秒）
 */
export function noticeMs4(text: unknown): number {
  const n = typeof text === "string" ? [...text].length : 0;
  return Math.min(LONG_MS, SHORT_MS + Math.max(0, n - SHORT_LEN) * PER_CHAR);
}
