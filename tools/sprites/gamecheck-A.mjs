/**
 * 島のゲーム機能の作り直し（0053）の**包み A（定義と地形）の確かめ**を、表1枚と絵1枚にまとめる（interaction.md 7.1）。
 *
 *   node tools/sprites/gamecheck-A.mjs --layout <layout.json> [--png <layout.png>] [--out <出す絵.png>]
 *
 * 1. 定義と地形の表（`gamedef.mjs` を呼ぶ。数・歩く秒・石の橋・川の上・飾り・着せ替えの家）
 * 2. **地面だけの1枚**を、最初の1枚（引き）の広い枠の窓（`IslandDef.poster.wide`）と同じ倍率で焼き、
 *    並びの絵（`layout.png`）と左右に並べた1枚を書く。見るのは運営（起伏が読めるか・川の曲がり・道と面の形が並びと同じか）
 *
 * ビルドも開発サーバーも要らない。地面の描き手（`ground.ts`）は Canvas を使うので、Chromium の中で起こす。
 * TS は Node の型の取り除き（`stripTypeScriptTypes`）で JS にし、Playwright の `route` で渡す（置き場に何も書かない）。
 * 長いログは出さない。表のあとに絵の道を1行。落ちた行があれば終了コード 1。
 */

import { createRequire, stripTypeScriptTypes } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { repoRoot } from "./repo.mjs";

const ROOT = repoRoot();
const SITE = join(ROOT, "site");
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : null;
};
const LAYOUT = opt("--layout") || process.env.GAMEDEF_LAYOUT;
if (!LAYOUT) {
  console.error("layout.json の道を --layout で渡す（作り直しの並びの成果物。リポジトリの外にある）");
  process.exit(2);
}
const PNG = opt("--png") || join(LAYOUT, "..", "layout.png");
const OUT = opt("--out") || join(LAYOUT, "..", "ground-vs-layout.png");

/* ------------------------------------------------------------ 1. 表 */
const r = spawnSync(process.execPath, [join(ROOT, "tools/sprites/gamedef.mjs"), "--layout", LAYOUT, "--walk"], { encoding: "utf8" });
process.stdout.write(r.stdout);
let bad = r.status === 0 ? 0 : 1;

/* ------------------------------------------------------------ 2. 地面だけの1枚 */
/*
 * Playwright は版を固定した道具の置き場のものを使う（版を上げない・install しない）。worktree には
 * node_modules が無いので、無ければ本体の置き場のものを借りる（読むのは道具だけで、島のファイルは worktree のもの）
 */
const pw = (() => {
  for (const base of [join(ROOT, "tools/sprites/"), "/home/user/live-streaming/tools/sprites/"]) {
    try {
      return createRequire(base)("playwright-core");
    } catch {}
  }
  throw new Error("playwright-core が見つからない");
})();
const { chromium } = pw;
const HOST = "http://gamecheck-a.local";

/** `/m/<site からの道>` を .ts に解いて、型を取り除いた JS を返す。`@/` は `/m/` に読み替える */
function moduleBody(urlPath) {
  const rel = decodeURIComponent(urlPath.replace(/^\/m\//, ""));
  for (const cand of [rel, `${rel}.ts`, `${rel}/index.ts`]) {
    const f = join(SITE, cand);
    if (existsSync(f) && f.endsWith(".ts")) {
      const js = stripTypeScriptTypes(readFileSync(f, "utf8"), { mode: "strip" });
      return js.replace(/from\s+"@\//g, 'from "/m/');
    }
  }
  return null;
}

const page_html = `<!doctype html><meta charset="utf-8"><body><script type="module">
import { makeGeo } from "/m/components/game/layout";
import { paintGround, GROUND_RES } from "/m/components/game/ground";
import { BALKANS } from "/m/components/game/islands/balkans";
try {
  const geo = makeGeo(BALKANS);
  const g = paintGround(geo);
  const win = BALKANS.poster.wide;
  const s = win.res;
  const gw = Math.round(win.w * s), gh = Math.round(win.h * s);
  const img = new Image();
  img.src = "/layout.png";
  await img.decode();
  const lw = Math.round((img.width * gh) / img.height);
  const pad = 16;
  const cv = document.createElement("canvas");
  cv.width = gw + pad + lw; cv.height = gh;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(g, win.x0 * GROUND_RES, win.y0 * GROUND_RES, win.w * GROUND_RES, win.h * GROUND_RES, 0, 0, gw, gh);
  ctx.drawImage(img, gw + pad, 0, lw, gh);
  window.__out = { png: cv.toDataURL("image/png"), gw, gh, s, groundW: g.width, groundH: g.height };
} catch (e) { window.__out = { error: String(e && e.stack || e) }; }
</script>`;

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(`${HOST}/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/") return route.fulfill({ body: page_html, contentType: "text/html" });
    if (p === "/layout.png") return route.fulfill({ body: readFileSync(PNG), contentType: "image/png" });
    const body = p.startsWith("/m/") ? moduleBody(p) : null;
    return body === null ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ body, contentType: "text/javascript" });
  });
  await page.goto(`${HOST}/`);
  await page.waitForFunction(() => window.__out, null, { timeout: 120000 });
  const out = await page.evaluate(() => window.__out);
  if (out.error || errors.length) {
    console.log(`\n| 地面 | 地面だけの1枚を焼く | 落ちる | ${(out.error || errors[0]).split("\n")[0]} |`);
    bad++;
  } else {
    writeFileSync(OUT, Buffer.from(out.png.split(",")[1], "base64"));
    console.log(`\n| 地面 | 地面だけの1枚（広い枠の窓・${out.s} px/単位・${out.gw}×${out.gh}）と並びの絵を並べた | 焼けた | ${OUT} |`);
  }
} finally {
  await browser.close();
}
process.exit(bad ? 1 : 0);
