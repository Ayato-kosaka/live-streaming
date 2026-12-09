/**
 * メニューと板が分け合う、端末の「戻る」の1段。
 *
 * 開いたものが1つでもあれば履歴に1段だけ積み、戻るでその全部を閉じる（ページの外へは出ない）。
 * 板どうしの切り替え・メニューのタイルから板へ移るときは積み直さない（持ち手が替わるだけ）。
 * 戻る以外で全部が閉じたときだけ、積んだ1段を自分で戻す（次の戻るで前のページへ出られるように）。
 * 持ち手が離れてから戻すまでを1拍待つのは、同じ描画でメニューが閉じて板が開くとき、段を渡すため。
 */
const KEY = "gameOverlay";
const holders = new Set<{ onPop: () => void }>();
let listening = false;

const onTop = () => !!(window.history.state as Record<string, unknown> | null)?.[KEY];

function pop() {
  /* まだ自分の段の上にいる（進むで戻ってきた）なら何もしない */
  if (onTop()) return;
  const hs = [...holders];
  holders.clear();
  for (const h of hs) h.onPop();
}

/** 戻るの1段を持つ。返す関数で手放す（戻るで閉じたあとに呼んでも何もしない） */
export function holdBack(onPop: () => void): () => void {
  if (!listening) {
    window.addEventListener("popstate", pop);
    listening = true;
  }
  const h = { onPop };
  holders.add(h);
  if (!onTop()) window.history.pushState({ ...(window.history.state ?? {}), [KEY]: 1 }, "");
  return () => {
    if (!holders.delete(h)) return;
    setTimeout(() => {
      if (holders.size === 0 && onTop()) window.history.back();
    }, 0);
  };
}
