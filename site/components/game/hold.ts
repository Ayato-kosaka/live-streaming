/**
 * **押した見た目を先に出すために、島の描き直しを少しだけ止める。**
 *
 * 島は毎フレーム描き直す。描き直しの1回が重い端末（ソフトの GL・CPU を絞った端末）では、
 * 押した入力は「いま描いているフレーム」と「押した見た目を含む次のフレーム」の2つぶんを待つ。
 * 「島を歩く」を押した瞬間から短いあいだ、島の描き直しを飛ばせば、次のフレームは軽く、押した見た目がすぐ出る
 * （飛ばすのは島の絵だけ。時間は進むので、再開したとき歩きや動きが飛ぶことはない。`scene.ts` の dt は 0.05 秒で頭打ち）。
 *
 * ## 島から別の面へ出ていくあいだは、絵だけ止める（`holdForLeave`。2026-12-13）
 *
 * 決めるボタン（「住んでる人へ」など）や板の中のリンクで別の面へ移るとき、移り先の面の読み込みと描き出しは
 * 島の描き直しと同じ手（ページの主の処理）を取り合う。描き直しの1回が重い端末では、その1回ずつのあいだにしか
 * 移り先の仕事が進まず、押してから面が替わるまでが何秒にも延びる（ソフトの GL の 1280×800 で、1回 250〜300 ミリ秒・
 * 替わるまで約3秒。見張り `tools/sprites/islewalk.mjs` が「決めるボタンを押しても入れない」で落ちた）。
 * 重いのは絵を描いて合成へ渡すところ（WebGL の描き終わりを待つ読み戻し）で、島の動き・選ばれた物の計算は軽い。
 * だから出ていくあいだは**絵（`paint`）だけ**止め、動き・選ばれた物・決めるボタンの宛先は進め続ける。
 *
 * **移れずに島に残ったとき**（移り先を読めなかった等）に、島が止まった絵のままにならないよう:
 * - 止めるのは `LEAVE_HOLD_MS` まで
 * - そのあいだに島でまた押す・キーを押したら、すぐ描き直す（島に残って遊んでいる）
 * - 島の層が外れるとき（移り先が出た）に `releasePaint` で解き、戻ってきた島に止めを持ち越さない
 *
 * 前は `hold` と同じく島の動きごと止めていて、移れなかった島で決めるボタンの宛先が前の建物のまま残った
 * （見張り `tools/sprites/gametap.mjs` が「決めるボタンがほかを指す」で落ちた。PR #1838）。
 */

/** 島の動きも絵も止める（「島を歩く」を押した直後） */
export const hold = { until: 0 };

/** 島の絵だけを止める（別の面へ出ていくあいだ。動き・選ばれた物は進める） */
export const paint = { until: 0 };

/** 別の面へ出ていくとき、島の絵を止めておく上限（ミリ秒）。ふつうの端末では、これより前に面が替わって島ごと外れる */
export const LEAVE_HOLD_MS = 5000;

/** これから `ms` ミリ秒のあいだ、島の描き直しを飛ばす */
export function holdFrames(ms: number): void {
  hold.until = performance.now() + ms;
}

/** 島でまた押した・キーを押した（移れずに島に残った）ときに、絵の止めを解く聞き手を付けているか */
let listening = false;

/**
 * 島から別の面へ出ていく。移り先が出るまで（上限 `LEAVE_HOLD_MS`）島の絵を描き直さない。
 * 押したその入力はもう終わっているので、解くのは次の入力から
 */
export function holdForLeave(): void {
  paint.until = performance.now() + LEAVE_HOLD_MS;
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pointerdown", releasePaint, true);
  window.addEventListener("keydown", releasePaint, true);
}

/** 絵の止めを解く（島の層が外れるとき・島でまた押したとき。戻ってきた島が描かれないままにならないように） */
export function releasePaint(): void {
  paint.until = 0;
  if (!listening) return;
  listening = false;
  window.removeEventListener("pointerdown", releasePaint, true);
  window.removeEventListener("keydown", releasePaint, true);
}
