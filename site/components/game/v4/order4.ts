/**
 * **くらしの答えの新旧。**（VU-91。届いた順に映すと、先に読み始めた古い答えが、あとの操作の答えを上書きする）
 *
 * 読み出し（`GET /me`）と操作（`POST /act`）は並んで飛ぶ。別のアプリから戻ってすぐ実を拾うと、戻ったときの読み出しが
 * 操作のあとに届き、拾った実と減ったコインがいったん元に戻って見えた。送り始めに番号を取り、映してよいかを番号で決める。
 *
 * - 読み出しの答え: 操作を送っている途中と、最後に映した操作の答えより前に読み始めたものは捨てる（操作の答えが、いちばん新しい
 *   くらしを持ってくる。途中で映すと「+1」の知らせも出なくなる）
 * - 操作の答え: あとから始めた操作の答えをもう映していれば映さない（呼ぶ側が読み直す）
 *
 * 画面とサーバーを知らない純粋な部品（自己テスト `gamev4_net_selftest.mjs`）
 */

export type Order4 = {
  /** 送り始め。番号を返す */
  start: (kind: "me" | "act") => number;
  /** 読み出しの答えを映してよいか（映すなら控える） */
  me: (seq: number) => boolean;
  /** 操作の答えを映してよいか（映すなら控える）。偽なら読み直す */
  act: (seq: number) => boolean;
  /** 操作が、くらしの答えを持たずに終わった（届かなかった） */
  miss: (seq: number) => void;
  /** 送っている途中の操作があるか */
  sending: () => boolean;
};

export function makeOrder4(): Order4 {
  let seq = 0;
  /** 最後に映した操作の答えが届いた番号と、その操作を始めた番号・最後に映した読み出しを始めた番号 */
  let actGot = 0;
  let actStart = 0;
  let meStart = 0;
  const going = new Set<number>();
  return {
    start: (kind) => {
      seq++;
      if (kind === "act") going.add(seq);
      return seq;
    },
    me: (n) => {
      if (going.size || n < actGot || n < meStart) return false;
      meStart = n;
      return true;
    },
    act: (n) => {
      going.delete(n);
      if (n < actStart) return false;
      actStart = n;
      actGot = ++seq;
      return true;
    },
    miss: (n) => void going.delete(n),
    sending: () => going.size > 0,
  };
}
