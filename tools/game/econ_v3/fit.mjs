/**
 * **ほかのゲームの作物の「時間と値の曲がり方」を、出どころの数から当てはめる**（提案書 3章・Q4 の数の元）。
 *
 *   node --no-warnings tools/game/econ_v3/fit.mjs
 *
 * 1回の収穫の値 ≈ a × 分^k の k を、対数の最小二乗で出す。k = 0.5 なら「育つ時間が4倍で収穫が2倍」。
 * 数は下の表に写した（どれも非公式のファンの wiki・攻略サイト。閲覧 2026-12-09）。
 */
const DATA = {
  "ハートピア（売値 − 種。Hatowiki <https://www.hatowiki.site/en/crops>・Screen Hype <https://www.screenhype.co.uk/all-crops-in-heartopia-sell-prices-gardening-levels-and-more/>）": [
    [15, 30 - 10],
    [30, 52 - 15],
    [60, 90 - 30],
    [120, 155 - 50],
    [240, 285 - 95],
    [360, 375 - 125],
    [480, 435 - 145],
    [720, 510 - 170],
  ],
  "Hay Day（道ばたの店の最高値。<https://hayday.fandom.com/wiki/Crops_List>。docs/island-game-research.md 1-4）": [
    [2, 3.6],
    [5, 7.2],
    [30, 14.4],
    [360, 43.2],
    [480, 50.4],
  ],
};

function fit(rows) {
  const xs = rows.map(([m]) => Math.log(m));
  const ys = rows.map(([, v]) => Math.log(v));
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
  }
  const k = sxy / sxx;
  return { k, a: Math.exp(my - k * mx) };
}

for (const [name, rows] of Object.entries(DATA)) {
  const { k, a } = fit(rows);
  const perHour = rows.map(([m, v]) => `${m}分 ${((v / m) * 60).toFixed(0)}`).join("・");
  console.log(`${name}\n  曲がり方 k = ${k.toFixed(2)}（値 ≈ ${a.toFixed(1)} × 分^${k.toFixed(2)}）。1時間あたり: ${perHour}`);
}
