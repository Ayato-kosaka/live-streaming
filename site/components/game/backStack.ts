/**
 * 島が持つ、端末の「戻る」の段。
 *
 * 段は名前で重なる。下から「近景」（`near`。島に降りているあいだ）と「重ね」（`overlay`。メニューと板）。
 * 1つの段は履歴の1段にあたり、戻るでいちばん上の段だけを閉じる:
 *   - 近景で板を開いている → 戻るで板だけ閉じる → もう一度戻るで全景へ（ページの外へは出ない）
 *   - 全景には段が無い → 戻るはふつうにページを離れる
 *
 * 同じ名前の段がいちばん上にあれば、持ち手を足すだけで積み直さない（板どうしの切り替え・メニューの
 * タイルから板へ移るとき。持ち手が替わるだけ）。戻る以外で段の持ち手が全部離れたら、積んだ段を自分で
 * 戻す（次の戻るで1つ下の段、または前のページへ出られるように）。持ち手が離れてから戻すまでを1拍待つのは、
 * 同じ描画でメニューが閉じて板が開くとき、段を渡すため。
 *
 * 履歴の状態には、その段の深さ（下から1・2…）を書く。自分で戻した（`history.go`）ぶんの popstate は
 * 数えて読み捨て、その間に積まれた段は、戻りきってから積む（戻る途中で積むと、戻り先がずれる）。
 */
const KEY = "gameOverlay";

type Holder = { onPop: () => void };
type Layer = { name: string; holders: Set<Holder> };

const stack: Layer[] = [];
/** 自分で戻して、まだ popstate が届いていない数 */
let pending = 0;
let listening = false;

/** いまの履歴の段の深さ（島の段の外なら 0） */
function depth(): number {
  const v = (window.history.state as Record<string, unknown> | null)?.[KEY];
  return typeof v === "number" ? v : v ? 1 : 0;
}

/** 履歴の段を、島の段の数にそろえる（足りなければ積み、余れば戻す） */
function sync() {
  if (pending > 0) return;
  let cur = depth();
  while (cur < stack.length) {
    cur++;
    window.history.pushState({ ...(window.history.state ?? {}), [KEY]: cur }, "");
  }
  if (cur > stack.length) {
    pending++;
    window.history.go(stack.length - cur);
  }
}

function onPopState() {
  if (pending > 0) {
    pending--;
    sync();
    return;
  }
  const d = depth();
  /* 進むで段の上に戻ってきた・同じ段のまま、なら何もしない */
  if (d >= stack.length) return;
  const gone = stack.splice(d).reverse();
  for (const l of gone) {
    const hs = [...l.holders];
    l.holders.clear();
    for (const h of hs) h.onPop();
  }
  /* 下に、もう持ち手の居ない段が残っていれば、それも戻す（戻るが1回空振りしないように） */
  setTimeout(settle, 0);
}

/** 上から続く、持ち手の居ない段を下ろし、その分だけ履歴を戻す */
function settle() {
  let n = 0;
  while (n < stack.length && stack[stack.length - 1 - n].holders.size === 0) n++;
  if (!n) return;
  stack.splice(stack.length - n);
  sync();
}

/**
 * 戻るの段を持つ。`name` が同じ段がいちばん上にあれば、そこに相乗りする。
 * 返す関数で手放す（戻るで閉じたあとに呼んでも何もしない）
 */
export function holdBack(onPop: () => void, name = "overlay"): () => void {
  if (!listening) {
    window.addEventListener("popstate", onPopState);
    listening = true;
  }
  const h: Holder = { onPop };
  const top = stack[stack.length - 1];
  let layer: Layer;
  if (top && (top.name === name || top.holders.size === 0)) {
    /* 同じ段に相乗り。手放されて下ろす前の空の段は、そのまま引き継ぐ（履歴を戻して積み直さない） */
    top.name = name;
    layer = top;
  } else {
    layer = { name, holders: new Set() };
    stack.push(layer);
  }
  layer.holders.add(h);
  sync();
  return () => {
    if (!layer.holders.delete(h)) return;
    setTimeout(settle, 0);
  };
}

/** 確かめの道具のための口（いま積んでいる段の名前。下から） */
export function backLayers(): string[] {
  return stack.map((l) => l.name);
}
