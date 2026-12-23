/**
 * **前に出ている板の外を、押せず読まれないようにする。**（DOM だけ。React は知らない。自己テスト `gamev4_modal_selftest.mjs`）
 *
 * 板は `aria-modal` を名乗っていたが、下の島・表紙・見出しの帯はそのままで、Tab を押し続けると焦点が板の裏へ抜け、見えないボタンを
 * 押せた（読み上げも裏を読んだ）。板から `body` まで登りながら、道の外の兄弟を `inert` にする。重なった板は数で持ち、
 * 最後の1枚が閉じたら外す（開く前から `inert` だったものには触らない）。
 */

/** 板の外でも、そのままにするもの: 幕（押すと閉じる）・知らせの層・読み上げの1行・描かないもの */
const KEEP = "[class*='-scrim'], .u4-layer, .st4-tip, [role='status'], [aria-live], script, style, link, next-route-announcer";

type El = Element & { inert?: boolean };

const held = new Map<El, number>();

/**
 * 板の外を `inert` にする。
 * @param root 前に出ている板
 * @return 元に戻す
 */
export function shutOthers(root: Element): () => void {
  const mine: El[] = [];
  for (let at: Element | null = root; at && at.parentElement && at !== document.body; at = at.parentElement) {
    for (const el of Array.from(at.parentElement.children) as El[]) {
      if (el === at || el.matches(KEEP)) continue;
      const n = held.get(el) ?? 0;
      if (!n && el.inert) continue;
      held.set(el, n + 1);
      el.inert = true;
      mine.push(el);
    }
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    for (const el of mine) {
      const n = (held.get(el) ?? 1) - 1;
      if (n > 0) held.set(el, n);
      else {
        held.delete(el);
        el.inert = false;
      }
    }
  };
}
