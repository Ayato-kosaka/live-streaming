/**
 * **遊ぶ島の近景で、建物の戸口に立った1枚と、広場に降りた1枚を撮る。** islewalk の B2・D2 を絵で見せるための道具。
 *
 *   ORIGIN=http://127.0.0.1:4150 OUT=/tmp/doorshot W=390 H=844 node tools/sprites/doorshot.mjs
 *
 * 出すもの: `<OUT>/square-<W>.png`（広場に降りた）・`<OUT>/door-<W>.png`（街の1軒目の戸口。決めるボタンと建物の名前が出ている）・
 * `<OUT>/door.json`（足元の割合・島の上の札の数。数と絵が同じ時刻のもの）。
 * 口の見本（`?gamemock=1`）で開くので、手元の配り（127.0.0.1）でだけ動く。判定はしない（判定は `islewalk.mjs`）。
 */
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { at } from "./islereachsite.mjs";
import { offline } from "./route.mjs";

const OUT = process.env.OUT || "/tmp/doorshot";
const W = Number(process.env.W || 390);
const H = Number(process.env.H || 844);
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await offline(ctx);
const p = await ctx.newPage();
const u = at("/");
await p.goto(u + (u.includes("?") ? "&" : "?") + "gamemock=1", { waitUntil: "load", timeout: 60000 }).catch(() => {});
await p.waitForSelector(".gi-walk", { state: "visible", timeout: 30000 });
await p.click(".gi-walk");
await p.waitForFunction(
  () => {
    const f = document.querySelector(".gi-frame");
    return !!(f && f.dataset.view === "near" && f.dataset.live && window.__gameCam && window.__gameScene && !window.__gameCam.get().moving);
  },
  null,
  { timeout: 60000 },
);
await p.waitForTimeout(1500);
const READ = () => {
  const c = window.__gameCam.get();
  const signs = window.__gameCam.things().filter((t) => t.kind === "sign" && t.b[2] > 0 && t.b[0] < c.W && t.b[3] > 0 && t.b[1] < c.H).length;
  const name = document.querySelector(".play-name");
  const r = name ? name.getBoundingClientRect() : null;
  return { foot: c.foot, signs, name: name ? name.textContent : null, nameTop: r ? Math.round(r.top) : null };
};
const info = { w: W, h: H };
await p.screenshot({ path: `${OUT}/square-${W}.png` });
info.square = await p.evaluate(READ);

const spot = await p.evaluate(() => window.__gameScene.spots().map((s) => s.id).find((id) => id.startsWith("town:")));
await p.evaluate(() => window.__gameScene.mode("far"));
await p.waitForTimeout(700);
await p.evaluate((i) => window.__gameScene.mode("near", i), spot);
await p.waitForSelector(".play-act", { state: "visible", timeout: 6000 }).catch(() => {});
await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/door-${W}.png` });
info.door = await p.evaluate(READ);
writeFileSync(`${OUT}/door.json`, JSON.stringify(info, null, 2));
console.log(JSON.stringify(info));
await b.close();
