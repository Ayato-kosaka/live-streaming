/**
 * **押した見た目を先に出すために、島の描き直しを少しだけ止める。**
 *
 * 島は毎フレーム描き直す。描き直しの1回が重い端末（ソフトの GL・CPU を絞った端末）では、
 * 押した入力は「いま描いているフレーム」と「押した見た目を含む次のフレーム」の2つぶんを待つ。
 * 「島を歩く」を押した瞬間から短いあいだ、島の描き直しを飛ばせば、次のフレームは軽く、押した見た目がすぐ出る
 * （飛ばすのは島の絵だけ。時間は進むので、再開したとき歩きや動きが飛ぶことはない。`scene.ts` の dt は 0.05 秒で頭打ち）。
 */

/* 実験の旗（使い捨て。`?wo=q,hold,dec`）。測り終えたら外す */
export const WO = typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("wo") ?? "");

export const hold = { until: 0 };

/** これから `ms` ミリ秒のあいだ、島の描き直しを飛ばす */
export function holdFrames(ms: number): void {
  hold.until = performance.now() + ms;
}
