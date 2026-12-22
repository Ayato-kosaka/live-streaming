/**
 * **言葉の表を、島の本体と分けて、あとから読む。** 島の画面が読むのはこのファイルだけ（1 KB に足りない）。
 */

type Say = typeof import("./say4");

let got: Say | null = null;
let asked = false;

/** 読み始める（島が出て、手が空いたときに1回呼ぶ。読めなかったら、次に話しかけたときにもう一度読む） */
export function warmWords4(): void {
  if (got || asked) return;
  asked = true;
  import("./say4").then(
    (m) => {
      got = m;
    },
    () => {
      asked = false;
    },
  );
}

/**
 * 読めていれば、言葉の入口。まだなら読み始めて null（呼ぶ側は前の `talkLines` で話す）。
 * @return 入口
 */
export function words4(): Say | null {
  warmWords4();
  return got;
}
