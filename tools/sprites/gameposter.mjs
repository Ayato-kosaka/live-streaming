/**
 * 遊ぶ島の**止まった1枚**（表紙の最初の1画面）を、描き手そのものに描かせて焼く。
 *
 *   SPORT=4651 node tools/sprites/gameposter.mjs            # 定義のある島ぜんぶ
 *   SPORT=4651 ISLAND=balkans node tools/sprites/gameposter.mjs
 *
 * 書き出し（`tools/build.sh`）を `python3 -m http.server` で配ってから回す。
 * 焼いた絵は `site/public/game/poster/<島>-<phone|wide>.webp`。**絵を焼いたら、もう一度書き出す**
 * （絵は `public` から書き出しに入る）。
 *
 * ## なぜ描き手に描かせるのか
 *
 * 表紙は、描き手（pixi）が届くまでこの1枚を出し、届いたら同じ場所に描かれた島へ入れ替える
 * （`components/game/GameIsland.tsx`）。別の道具で描くと、入れ替わった瞬間に家や木がずれる。
 * 描き手を「最初の1枚の範囲だけを、決まった倍率で描く」に切り替えて（`?poster=`。範囲と倍率は
 * 島の定義の `poster`）、その画素をそのまま webp にする。住人・遊ぶ人の案内は描かない。
 *
 * 置いた家・木・物差し（`components/game/layout.ts` の FOOT など）を変えたら、回し直す。
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { repoRoot } from "./route.mjs";

const SPORT = process.env.SPORT || "4651";
const BASE = `http://127.0.0.1:${SPORT}`;
/** 島の鍵。章の島の面（`/island/<鍵>`）で描かせる */
const ISLANDS = (process.env.ISLAND || "balkans").split(",");
const KINDS = ["phone", "wide"];
/** webp の質。止まった1枚は描き手の絵に入れ替わるまでの数秒しか見ないので、軽さを取る */
const QUALITY = 0.8;
const OUT = join(repoRoot(), "site", "public", "game", "poster");

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let bad = 0;
for (const island of ISLANDS) {
  for (const kind of KINDS) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${BASE}/island/${island}${process.env.HTML_SUFFIX ?? ".html"}?play=1&poster=${kind}`, { waitUntil: "load" });
    try {
      await page.waitForFunction(() => typeof window.__gamePoster === "string", null, { timeout: 60000 });
    } catch {
      console.error(`::error::${island}/${kind}: 描き手が描き終わりませんでした ${errors.join(" / ")}`);
      bad++;
      await page.close();
      continue;
    }
    const webp = await page.evaluate(async (q) => {
      const img = new Image();
      img.src = window.__gamePoster;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d").drawImage(img, 0, 0);
      return { url: c.toDataURL("image/webp", q), w: c.width, h: c.height };
    }, QUALITY);
    const buf = Buffer.from(webp.url.split(",")[1], "base64");
    const file = join(OUT, `${island}-${kind}.webp`);
    writeFileSync(file, buf);
    console.log(`  ok  ${island}-${kind}.webp ${webp.w}x${webp.h} ${(buf.length / 1024).toFixed(1)}KB`);
    await page.close();
  }
}
await browser.close();
process.exit(bad ? 1 : 0);
