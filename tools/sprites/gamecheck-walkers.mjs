/**
 * **近景で、いまログインしているほかの人が歩いて見えるか**（`components/game/walkers.ts`・G-97〜G-99）を、
 * 見本の口の2つのタブ（2人。`?gamemock=1&walkas=<絵>`）で確かめる。
 *
 *   SPORT=<ポート> node tools/sprites/gamecheck-walkers.mjs [撮った画の置き場]
 *
 * 確かめること（表1枚）:
 *   1. 2人とも近景にいると、互いの絵が相手の画面に出る（自分は出ない）
 *   2. A が歩くと、B の画面の A が動く（受けた位置へ寄る）
 *   3. A が全景へ戻ると、A は印を「居なくなった」にし、B の画面から消える。A の画面にも誰も描かない
 * 390×844 と 1280×800 で、B の画面（A が見えている近景）を撮る。
 */

import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync } from "node:fs";

const require = createRequire("/home/user/live-streaming/tools/sprites/");
const { chromium } = require("playwright-core");

const BASE = `http://127.0.0.1:${process.env.SPORT ?? "4441"}`;
const OUT = process.argv[2] ?? null;
if (OUT) mkdirSync(OUT, { recursive: true });

/* キャラクターの絵は口（/island-api/characters/…）が配る。手元の配りには無いので、置き場の控え（128px）で答える */
const CHAR_DIR = "/home/user/live-streaming/public/review/c";

const A_ICON = "18okO58dwMaci-9R1go0Rj1dTqliSWlz3";
const B_ICON = "f203e9529b7941c89940a568e03b83b00";

const rows = [];
const check = (name, ok, note = "") => rows.push({ name, ok, note });

async function open(ctx, icon) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?gamemock=1&walkas=${icon}`, { waitUntil: "load" });
  await page.click(".gm-watch");
  await page.waitForFunction(() => !!window.__gameScene?.where() && !!document.querySelector(".gm-purse"), null, { timeout: 60000 });
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForFunction(() => window.__gameScene.look()?.startsWith("char:"), null, { timeout: 45000 });
  /* 開いた直後の見せる動きの最中に頼むと、全景のまま残ることがある（箱が重いとき）。近景になるまで頼み直す */
  for (let i = 0; ; i++) {
    await page.evaluate(() => window.__gameScene.mode("near"));
    const near = await page
      .waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "near", null, { timeout: 5000 })
      .then(() => true, () => false);
    if (near) break;
    if (i >= 8) throw new Error(`近景に入れない（${icon}）`);
  }
  return page;
}

/* 住人が向こうから声をかけると、話し終わるまで歩かない。閉じる */
async function hush(page) {
  for (let i = 0; i < 3; i++) {
    const b = await page.$(".gt-close");
    if (!b) return;
    await b.click().catch(() => {});
    await page.waitForTimeout(250);
  }
}

const seen = (page) => page.evaluate(() => window.__gameScene.walkers?.() ?? []);

async function size(browser, W, H, tag) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  /* 印の入れ物（localStorage）は、新しい箱ごとに空。ページを開くたびに消すと、先に開いた A の印を B が消してしまう */
  await ctx.route("**/island-api/characters/**", (route) => {
    const icon = decodeURIComponent(new URL(route.request().url()).pathname.split("/")[3] ?? "");
    const f = `${CHAR_DIR}/${icon}-128.webp`;
    return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: "image/webp" }) : route.fulfill({ status: 404, body: "" });
  });
  const a = await open(ctx, A_ICON);
  const b = await open(ctx, B_ICON);
  /* 2人とも同じ降り立つ点から始まる。印が行き来するまで待つ */
  await b.waitForFunction((icon) => (window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), A_ICON, { timeout: 20000 }).catch(() => {});
  const onB = await seen(b);
  await a.waitForFunction((icon) => (window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), B_ICON, { timeout: 20000 }).catch(() => {});
  const onA = await seen(a);
  const fmt = (l) => JSON.stringify(l.map((w) => [w.icon.slice(0, 6), Math.round(w.x), Math.round(w.y), w.walking]));
  check(`${tag} B の画面に A が出る`, onB.some((w) => w.icon === A_ICON), fmt(onB));
  check(`${tag} A の画面に B が出る`, onA.some((w) => w.icon === B_ICON), fmt(onA));
  check(`${tag} 自分は出ない`, !onA.some((w) => w.icon === A_ICON) && !onB.some((w) => w.icon === B_ICON));

  /* A が画面の右下へ歩く（2人の画面は同じところを映しているので、B の画面の中を歩く） */
  const before = onB.find((w) => w.icon === A_ICON);
  await hush(a);
  await hush(b);
  const a0 = await a.evaluate(() => window.__gameScene.where());
  await a.evaluate(({ x, y }) => window.__gameScene.tapAt(x, y), { x: W * 0.78, y: H * 0.5 });
  await a.waitForTimeout(600);
  const a1 = await a.evaluate(() => window.__gameScene.where());
  if (Math.hypot(a1.x - a0.x, a1.y - a0.y) < 5) {
    /* 押した先が歩けない所だったら、近くの遊び場へ */
    await a.evaluate(({ x, y }) => {
      const s = window.__gameScene.spots();
      s.sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y));
      window.__gameScene.walkTo((s.find((p) => Math.hypot(p.x - x, p.y - y) > 120) ?? s[0]).id);
    }, a0);
  }
  await b.waitForTimeout(1600);
  await hush(b);
  const mid = (await seen(b)).find((w) => w.icon === A_ICON);
  if (OUT) await b.screenshot({ path: `${OUT}/walkers-${tag}-B-walking.png` });
  await b.waitForTimeout(3500);
  const after = (await seen(b)).find((w) => w.icon === A_ICON);
  await hush(b);
  if (OUT) {
    await b.screenshot({ path: `${OUT}/walkers-${tag}-B-stopped.png` });
    await a.screenshot({ path: `${OUT}/walkers-${tag}-A.png` });
  }
  const last = after ?? mid;
  const moved = before && last && Math.hypot(last.x - before.x, last.y - before.y) > 20;
  check(`${tag} A が歩くと B の画面の A が動く`, !!moved, fmt([before, mid, after].filter(Boolean)));
  check(`${tag} A が止まると、止まった印が届く`, !!after && after.walking === false);

  /* A が全景へ → B から消える */
  await a.evaluate(() => window.__gameScene.mode("far"));
  await b.waitForFunction((icon) => !(window.__gameScene.walkers?.() ?? []).some((w) => w.icon === icon), A_ICON, { timeout: 8000 }).catch(() => {});
  const gone = await seen(b);
  check(`${tag} A が全景へ戻ると B の画面から消える`, !gone.some((w) => w.icon === A_ICON));
  await a.waitForTimeout(600);
  check(`${tag} 全景の A は誰も描かない`, (await seen(a)).length === 0);
  await ctx.close();
}

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  await size(browser, 390, 844, "390");
  await size(browser, 1280, 800, "1280");
} finally {
  await browser.close();
}
for (const r of rows) console.log(`${r.ok ? "OK " : "NG "} ${r.name}${r.note ? `  ${r.note}` : ""}`);
process.exit(rows.every((r) => r.ok) ? 0 : 1);
