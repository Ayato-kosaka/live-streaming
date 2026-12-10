/**
 * 「島を歩く」を押してから、歩く画面の最初の絵が出るまでを、回線と CPU を絞ったスマホで測る（第5周レビュー bugs 2）。
 *
 *   SPORT=4481 node tools/sprites/walkwait.mjs
 *   SPORT=4481 RUNS=5 WAIT=0,6000 DOWN_KBPS=9000 RTT=60 CPU=4 node tools/sprites/walkwait.mjs
 *
 * ビルドした面（`next start` か、書き出しを配る小さな配り手）に対して回す。開発サーバーでは測らない（CLAUDE.md 1章）。
 *
 * ## 測るもの（押した瞬間からのミリ秒）
 *
 * - `busy`   … ボタンが「じゅんび中」に替わった（`.gi-walk[aria-busy]`）。前の版には無いので null
 * - `veil`   … 島の上の暗転の幕が出た（`.gi-veil[data-on]`。0.5 秒を超えたときだけ）
 * - `near`   … 描き手が歩く画面へ動き始めた（`.gi-frame[data-view="near"]`）＝最初の絵が変わった時
 * - `live`   … 描き手が描き終わった（`.gi-frame[data-live]`）
 *
 * `WAIT` は表紙を開いてから押すまでの待ち（ミリ秒。カンマで複数）。0 は開いてすぐ押す人、6000 は表紙を少し眺めてから
 * 押す人（手の空いた時間の先読み `warm.ts` が効く側）。結果は1行ずつの JSON と、待ちごとの中央値。
 */

import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { repoRoot } from "./repo.mjs";

const ROOT = repoRoot();
/* playwright-core は箱にあるものを使う（版を上げない・install しない。gamecheck-owner.mjs と同じ探し方） */
function loadPw() {
  const bases = [join(ROOT, "tools", "sprites") + "/"];
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: ROOT, encoding: "utf8" }).trim();
    bases.unshift(join(resolve(ROOT, common), "..", "tools", "sprites") + "/");
  } catch {
    /* git の外 */
  }
  for (const base of bases) {
    try {
      return createRequire(base)("playwright-core");
    } catch {
      /* 次の置き場 */
    }
  }
  throw new Error("playwright-core が見つからない");
}
const { chromium } = loadPw();
const SPORT = process.env.SPORT || "4481";
const BASE = `http://127.0.0.1:${SPORT}`;
const PATH = process.env.PATHNAME || "/";
const RUNS = Number(process.env.RUNS || 3);
const WAITS = (process.env.WAIT || "0,6000").split(",").map(Number);
/* 既定はスマホの 4G 相当（下り 9Mbps・往復 60ms・CPU 4 倍遅く） */
const DOWN = Number(process.env.DOWN_KBPS || 9000);
const RTT = Number(process.env.RTT || 60);
const CPU = Number(process.env.CPU || 4);
const LIMIT = Number(process.env.LIMIT || 30000);
const CHROME = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

const browser = await chromium.launch({ executablePath: CHROME, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const rows = [];
for (const wait of WAITS) {
  for (let i = 0; i < RUNS; i++) {
    /* 毎回まっさらな置き場（前の回の絵を持ち越さない） */
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: RTT, downloadThroughput: (DOWN * 1000) / 8, uploadThroughput: (DOWN * 1000) / 8 / 4 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    await page.goto(BASE + PATH, { waitUntil: "load" });
    await page.waitForSelector(".gi-walk", { state: "visible" });
    if (wait) await page.waitForTimeout(wait);
    const r = await page.evaluate(
      (limit) =>
        new Promise((done) => {
          const fr = document.querySelector(".gi-frame");
          const out = { busy: null, veil: null, near: null, live: null };
          let t0 = 0;
          const look = () => {
            const t = Math.round(performance.now() - t0);
            if (out.busy === null && document.querySelector(".gi-walk[aria-busy]")) out.busy = t;
            if (out.veil === null && document.querySelector(".gi-veil[data-on]")) out.veil = t;
            if (out.near === null && fr?.getAttribute("data-view") === "near") out.near = t;
            if (out.live === null && fr?.hasAttribute("data-live")) out.live = t;
            if (out.near !== null && out.live !== null) finish();
          };
          const mo = new MutationObserver(look);
          mo.observe(fr, { attributes: true, subtree: true, childList: true });
          const stop = setTimeout(finish, limit);
          function finish() {
            clearTimeout(stop);
            mo.disconnect();
            done(out);
          }
          t0 = performance.now();
          document.querySelector(".gi-walk").click();
          look();
        }),
      LIMIT,
    );
    const row = { wait, run: i + 1, ...r };
    rows.push(row);
    console.log(JSON.stringify(row));
    await ctx.close();
  }
}
await browser.close();

const med = (xs) => {
  const v = xs.filter((x) => x !== null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
};
console.log(`\n回線 下り ${DOWN}kbps・往復 ${RTT}ms・CPU ${CPU}倍・390×844`);
for (const wait of WAITS) {
  const rs = rows.filter((r) => r.wait === wait);
  console.log(
    `表紙で ${wait}ms 待って押す: じゅんび中 ${med(rs.map((r) => r.busy))}ms・幕 ${med(rs.map((r) => r.veil))}ms・歩く画面 ${med(rs.map((r) => r.near))}ms・描き終わり ${med(rs.map((r) => r.live))}ms（中央値・${rs.length}回）`,
  );
}
