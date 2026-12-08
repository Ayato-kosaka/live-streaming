/**
 * **ページの中の島が、そのキーで歩いてよいか。** 表紙の島（`IsleStage`）と、手で作った島（`IslandStage`）が使う。
 *
 * 前は2つとも `window` で矢印と WASD を全部取って `preventDefault` していたので、
 * 島が画面のどこにも無くても、**矢印でページを下へ送れなかった**。島はページの一部で、
 * ページを読む人のキーを横取りしない（G-80。遊ぶのは遊ぶ層の中だけ）。
 *
 * - 矢印 … 島を押した（島に焦点がある）うえで、島が画面に見えているときだけ。ほかはページが動く
 *   （ホイールで送っても焦点は島に残るので、焦点だけで決めると、島を送り出したあとも矢印を取り続ける）
 * - WASD … 島が画面に見えているときだけ（ページの動きには使われないキー）
 * - 字を打っている・変換中・Ctrl などを押している・遊ぶ層が開いている（`<html data-play>`）ときは、どちらも取らない
 *
 * 取るなら、正規化したキー（`ArrowUp` / `w` …）を返す。取らないなら `null`。
 */
export function walkKey(e: KeyboardEvent, host: HTMLElement | null): string | null {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (!host || document.documentElement.dataset.play !== undefined) return null;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const arrow = k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown";
  if (!arrow && k !== "w" && k !== "a" && k !== "s" && k !== "d") return null;
  const r = host.getBoundingClientRect();
  if (r.bottom <= 0 || r.top >= window.innerHeight) return null;
  return !arrow || host.contains(document.activeElement) ? k : null;
}
