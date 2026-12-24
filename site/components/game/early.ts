/**
 * **束が届く前に押された「島を歩く」。** 遅い回線では、ボタンが見えてから押せるようになるまで4〜8秒あり、そのあいだに押した人には
 * 何も起きなかった（レビュー 2026-12-23・記録 #425）。HTML に入れて運ぶ小さい受けが、押されたことを覚えて「じゅんび中」の姿にし、
 * 画面が動き出したら（`takeEarlyWalk`）そのまま島へ降りる。
 *
 * - 姿は `<html>` の印だけで替える（`gameisle.css` の `[data-gi-early]`）。ボタンの字や class を直に書き換えると、React が
 *   引き継ぐときに食い違う
 */
const KEY = "__giEarly";
const MARK = "data-gi-early";

/** HTML に入れる字（`GameIsland.tsx`） */
export const EARLY_WALK = `(function(){var w=window,d=document;w.${KEY}=0;d.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button.gi-walk");if(!b||w.${KEY}===2)return;w.${KEY}=1;d.documentElement.setAttribute("${MARK}","1")},true)})()`;

/**
 * 束が動き出した。先に押されていたかを返し、もう覚えない。
 * @return 先に押されていたか
 */
export function takeEarlyWalk(): boolean {
  const w = window as unknown as Record<string, number | undefined>;
  const early = w[KEY] === 1;
  w[KEY] = 2;
  document.documentElement.removeAttribute(MARK);
  return early;
}
