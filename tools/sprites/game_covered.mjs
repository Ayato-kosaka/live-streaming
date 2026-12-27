/**
 * **見えているボタンが、押せる見えない広さ・ほかの部品に覆われていないか**の測り方。
 *
 * 起きたこと（2026-12-24 の審査）: 飲食店の絵を押す見えない広さが、決めるボタンの前に在り、塔の前で「展望の塔にのぼる」を押すと、
 * 後ろの店の席に着いていた。広い画ほど店の絵がボタンの下に入るので、スマホ1枚の画では見えない。
 *
 * 覆われていないことだけを見ていて、押しても何も起きないことを見逃した（同じ日の審査の3回目。層が高さ 16px の帯に縮んでいた）。
 * 巡回は、覆いを見たあとに、匂い・店・コンロ・塔の扉の絵を `TOUCH_SIZES` で1つずつ押し、起きることまで見る（`touchReal`）。
 *
 * 使う所は2つ: 部品と css だけで見る `site/selftest/gamev4_presses_selftest.mjs`（PR ごと）と、書き出した島で本物の店・塔・台所を見る
 * 巡回（`game_tour.mjs` の場面 `presses`）。同じ物差しを2か所に写さない。
 */

/** 見る画面の広さ（スマホの縦2つ・横・タブレット・PC 2つ） */
export const PRESS_SIZES = [
  [360, 640],
  [390, 664],
  [844, 390],
  [820, 1180],
  [1280, 720],
  [1920, 1080],
];

/** 店・匂い・コンロ・塔の扉の絵を、本当に押して確かめる画面の広さ（スマホの縦・横と PC） */
export const TOUCH_SIZES = [
  [390, 664],
  [844, 390],
  [1280, 800],
];

/**
 * 立つ所（[呼び名, 島の座標, 遊び場の id]）。塔の扉・屋台の裏は、審査で覆われていた所。遊び場の id が在る所は、その前へ降りる
 */
export const PRESS_PLACES = [
  ["塔", [3550, 1571], "tower"],
  ["屋台", [3300, 1865]],
  ["台所", [3260, 1650], "kitchen"],
  ["広場", [3000, 2300]],
  /* コンロの泡が、画面の左右の端（丸いボタンの列の下）に2つ寄る所。店の前からは時刻表しだいでしか見ていなかった（2026-12-27） */
  ["台所の右", [3684, 1679]],
  ["台所の右奥", [3380, 1590]],
  ["台所の左奥", [2960, 1590]],
];

/**
 * 画面の中で走らせる（自己完結。`page.evaluate(coveredIn)`・`toString()` でそのまま渡す）。見えているボタンの中央に在る、いちばん
 * 上の要素が、そのボタン自身か、その中身であること。見えない広さ（`.w4-floor`）は、後ろに居てよい
 * @return {{ seen: string[], bad: string[] }} 見たボタンと、覆われていたボタン
 */
export function coveredIn() {
  const shown = (e) => {
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) < 0.05) return false;
    }
    return true;
  };
  const seen = [];
  const bad = [];
  const frame = document.querySelector(".gi-frame");
  for (const b of frame ? frame.querySelectorAll("button, a[href]") : []) {
    if (b.closest(".w4-floor") || getComputedStyle(b).pointerEvents === "none" || !shown(b)) continue;
    const r = b.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (r.width < 4 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
    const name = (b.getAttribute("aria-label") || b.innerText || b.className).replace(/\s+/g, " ").trim().slice(0, 28);
    seen.push(name);
    const top = document.elementFromPoint(x, y);
    if (top !== b && !b.contains(top)) bad.push(`「${name}」(${Math.round(x)},${Math.round(y)}) の前に ${top ? `${top.tagName.toLowerCase()}.${String(top.className).split(" ")[0]}` : "何も無い"}`);
  }
  return { seen, bad };
}
