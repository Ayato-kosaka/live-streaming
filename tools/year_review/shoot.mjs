/* 全部の押しを撮って、縮めた一覧にする。
   node tools/year_review/shoot.mjs <出す置き場> [場面の番号,場面の番号…]  */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const [out, only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const url = new URL("../../public/2026_year_review.html", import.meta.url).href;
const pick = only ? only.split(",").map(Number) : null;
const one = async (k, n) => {
  const p = await b.newPage({ viewport: { width: 540, height: 540 } });
  p.on("pageerror", (e) => console.log("JS の誤り", e.message));
  await p.goto(url);
  await p.addStyleTag({ content: "*{animation-duration:.01s!important;animation-delay:0s!important;transition:none!important}" });
  await p.evaluate(() => document.fonts.ready);
  const S = await p.evaluate(() => (window.__fill(), window.__scenes));
  for (let i = k; i < S.length; i += n) {
    if (pick && !pick.includes(i)) continue;
    for (let t = 0; t <= S[i].total; t++) {
      if (S[i].kind === "board" && t > 1 && t < S[i].total && !pick) continue;
      await p.evaluate(([a, c]) => window.__go(a, c), [i, t]);
      await p.waitForTimeout(90);
      await p.screenshot({ path: `${out}/${String(i).padStart(2, "0")}_${t}.jpg`, quality: 88, type: "jpeg" });
    }
  }
};
await Promise.all([0, 1, 2, 3].map((k) => one(k, 4)));
await b.close();
