/**
 * **選んだ品の帯で、どの品の名前も最後まで読めるか**を、本物の部品と本物の css をブラウザに描いて px で見る。（VU-60）
 *
 *     node site/selftest/gamev4_pickbar_fit_selftest.mjs
 *     BREAK=side node site/selftest/gamev4_pickbar_fit_selftest.mjs   # 対照を1本だけ
 *     SHOT=/tmp/pickbar.png node site/selftest/gamev4_pickbar_fit_selftest.mjs   # 並べて撮る
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * 起きたこと（2026-12-22 の点検）: 1つだけ持っている品の「売る」・ペットの「あげる」の帯は、ボタンが名前の横に並ぶ。360 の幅では
 * 名前が3行に折れ、2行で切っていたので「チーズオリーブ…」と読めなかった。字を数える見張り（`gamev4_names_selftest.mjs`）は、
 * マスの幅しか見ていない。
 *
 * 見かた: `facility4.tsx` の `PickBar4` を tsc で落として react-dom/server で描き、画面に名前が出る品の全部を、4つの使い方
 * （`KINDS`）× 3つの幅で並べて、名前の箱の中身が箱より大きくない（切れていない）・帯が画面の幅からはみ出さない・
 * 帯の背が `TALL` までであることを見る。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { must, readArray } from "../../tools/sprites/tsread.mjs";
import { faces4, FONT4, READY4 } from "./faces4.mjs";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLACE = join(SITE, "components", "game", "v4", "screens", "place");
const req = createRequire(join(SITE, "package.json"));
const read = (...p) => readFileSync(join(SITE, ...p), "utf8");

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

const WIDTHS = [390, 375, 360];
/** 帯の背の上限（これより高いと、棚が見えなくなる） */
const TALL = 188;

const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");

let ts, React, server;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}

const BAR = join(PLACE, "facility4.tsx");
const CSS = join(PLACE, "facility4.css");
/** 守りを1つずつ外す写し。[名前, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["side", CSS, "  flex-wrap: wrap;\n  align-items: center;\n  gap: 10px;\n  min-height: 72px;", "  align-items: center;\n  gap: 10px;\n  min-height: 72px;"],
  ["narrow", CSS, ".pl4-pick[data-two] .pl4-pick-t { flex-basis: calc(100% - 78px); }", ".pl4-pick[data-two] .pl4-pick-t { flex: 0 0 60px; }"],
  ["split", CSS, ".pl4-pick-sub > .pl4-price { flex: none; white-space: nowrap; }", ".pl4-pick-sub > .pl4-price { flex: 0 1 auto; }"],
];

/** 画面に名前が出る品（料理・都市・食材・外食・珍品・名所・アプリ） */
const game = read("content/game.ts");
const c4 = readFileSync(join(SITE, "..", "functions/src/game/v4/content4.ts"), "utf8");
const list = (src, name, what, idKey = "id") => must(readArray(src, name, { keys: [idKey, "name"], idKey }), what).filter((x) => x.name);
const slugs = new Set([
  ...must(readArray(game, "GAME_RECIPES", { keys: ["slug"] }), "game.ts の GAME_RECIPES").map((x) => x.slug),
  ...must(readArray(c4, "NEW_DISHES4", { keys: ["id"], idKey: "id" }), "content4.ts の NEW_DISHES4").map((x) => x.id),
]);
const STOCK = join(SITE, "..", "tools/game/quiz/stock");
const dishes = readdirSync(STOCK).filter((x) => x.endsWith(".json")).map((x) => JSON.parse(readFileSync(join(STOCK, x), "utf8")).dish);
if (!dishes.length) stop("クイズの料理が1品も読めない");
const NAMES = [
  ...list(read("content/recipes.ts"), "RECIPES", "recipes.ts の RECIPES", "slug").filter((x) => slugs.has(x.slug)),
  ...list(game, "MATERIALS", "game.ts の MATERIALS"),
  ...list(game, "RARE_ITEMS", "game.ts の RARE_ITEMS"),
  ...list(game, "PLOTS", "game.ts の PLOTS"),
  ...list(c4, "CITIES4", "content4.ts の CITIES4"),
  ...list(c4, "CITY_FOODS4", "content4.ts の CITY_FOODS4"),
  ...list(c4, "NEW_RARES4", "content4.ts の NEW_RARES4"),
  ...list(read("content/apps.ts"), "APPS", "apps.ts の APPS", "slug"),
  ...dishes,
].map((x) => x.name);


/** `@/` と相対の道を引いて、TS を CommonJS に落として読む。css は読まない。`swap` は差し替える字（ファイル → 字） */
function loader(swap) {
  const cache = new Map();
  const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => existsSync(p) && /\.(tsx?|json)$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const src = swap.get(file) ?? readFileSync(file, "utf8");
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(src));
    const out = transpile(ts, src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const r = (id) => {
      if (id.endsWith(".css")) return {};
      /* 全画面の枠は `document.body` へ出す。ここでは、その場に描く */
      if (id === "react-dom") return { createPortal: (n) => n };
      if (!id.startsWith("@/") && !id.startsWith(".")) return req(id);
      const f = find(id.startsWith("@/") ? join(SITE, id.slice(2)) : join(dirname(file), id));
      if (!f) throw new Error(`${id} が見つからない（${file}）`);
      return load(f);
    };
    new Function("require", "module", "exports", out)(r, mod, mod.exports);
    return mod.exports;
  };
  return load;
}


/** 帯の4つの使い方（1つだけ持っている品を売る・高い品を売る・ペットにあげる・数を選んで売る） */
const h = React.createElement;
const btn = (...kids) => h("button", { className: "u4-btn" }, ...kids);
const KINDS = {
  "1つ売る": (m, name) => ({ name, star: 5, have: 1, price: 48, action: btn("売る ", h(m.Price4, { n: 48 })) }),
  "高い品を1つ売る": (m, name) => ({ name, star: 5, have: 1, price: 1280, action: btn("売る ", h(m.Price4, { n: 1280 })) }),
  あげる: (m, name) => ({ name, star: 5, have: 1, action: btn(h("svg", { width: 20, height: 20 }), "あげる") }),
  数を選んで売る: (m, name) => ({ name, star: 5, have: 12, price: 48, count: h(m.Count4x, { n: 12, max: 12, all: true, onChange() {} }), action: btn("売る ", h(m.Price4, { n: 576 })) }),
};

/** 1つの枠の中で測る（切れた名前・はみ出した帯・高すぎる帯） */
function measure(doc, tall) {
  const w = doc.documentElement.clientWidth;
  const bad = [];
  for (const x of doc.querySelectorAll(".pl4-pick")) {
    const b = x.querySelector(".pl4-pick-t > b");
    const r = x.getBoundingClientRect();
    const name = `${x.dataset.kind}「${x.getAttribute("aria-label")}」`;
    /* 書体の上下の余りは行からはみ出す（読める）。隠れた行が在るときだけ、半行より多く余る */
    const line = parseFloat(doc.defaultView.getComputedStyle(b).lineHeight);
    if (b.scrollHeight > b.clientHeight + line / 2 || b.scrollWidth > b.clientWidth + 1) bad.push(`${name}の名前が切れる`);
    for (const p of x.querySelectorAll(".pl4-pick-sub > .pl4-price"))
      for (const s of p.childNodes) {
        const g = doc.createRange();
        g.selectNodeContents(s);
        if (new Set([...g.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top))).size > 1) bad.push(`${name}の値段が2行に割れる`);
      }
    const over = [...x.querySelectorAll("button")].some((q) => q.getBoundingClientRect().right > r.right);
    if (r.right > w || over) bad.push(`${name}がはみ出す`);
    if (r.height > tall) bad.push(`${name}の背が ${Math.round(r.height)}`);
  }
  return bad;
}

function run(swap, shot) {
  globalThis.document ??= { body: {} };
  const m = loader(swap)(BAR);
  const css = ["app/css/tokens.css", "components/game/v4/ui/ui4.css", "components/game/v4/screens/place/facility4.css"].map((f) => swap.get(join(SITE, f)) ?? read(f)).join("\n");
  const list = [...new Set(NAMES)];
  const html = Object.entries(KINDS)
    .flatMap(([k, f]) => list.map((n) => `<div class="pl4-foot" style="position:static">${server.renderToStaticMarkup(h(m.PickBar4, { art: null, ...f(m, n) })).replace("<div ", `<div data-kind="${k}" `)}</div>`))
    .join("");
  const doc = `<!doctype html><meta charset=utf-8><style>${faces4(html)}*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 ${FONT4}}${css}</style><div class="u4-full" style="position:static">${html}</div>`;
  const work = mkdtempSync(join(tmpdir(), "pickbar-"));
  const page = join(work, "fit.html");
  writeFileSync(
    page,
    `<!doctype html><meta charset=utf-8><style>body{margin:8px;display:flex;gap:8px;align-items:flex-start}iframe{border:0;flex:none}pre{display:none}</style>` +
      WIDTHS.map((w) => `<iframe width=${w} height=2000 srcdoc="${doc.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe>`).join("") +
      `<pre id=out></pre><script>${READY4};const m=${measure};onload=async()=>{await ready4([...document.querySelectorAll("iframe")].map(f=>f.contentDocument));out.textContent=JSON.stringify([...document.querySelectorAll("iframe")].map(f=>m(f.contentDocument,${TALL})))}</script>`,
  );
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, "u")}`, "--window-size=1200,2016", "--virtual-time-budget=4000"];
  try {
    if (shot) execFileSync(CHROME, [...args, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: "pipe", timeout: 90000 });
    const dom = execFileSync(CHROME, [...args, "--dump-dom", pathToFileURL(page).href], { stdio: "pipe", timeout: 90000, maxBuffer: 1e8 }).toString();
    const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
    if (!got) stop("ブラウザが測った数を返さない");
    return JSON.parse(got[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
  } catch (e) {
    stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const swapOf = ([name, file, from, to]) => {
  const src = readFileSync(file, "utf8");
  if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
  return new Map([[file, src.replace(from, () => to)]]);
};

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) stop(`BREAK=${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const bad = run(swapOf(c)).flat();
  for (const b of bad.slice(0, 8)) console.log(`  NG   ${b}`);
  process.exit(bad.length ? 1 : 0);
}

console.log(`# 選んだ品の帯で、名前が最後まで読める（名前 ${new Set(NAMES).size} × 使い方 ${Object.keys(KINDS).length}）`);
let ng = 0;
run(new Map(), process.env.SHOT).forEach((bad, i) => {
  if (bad.length) ng++;
  console.log(`  ${bad.length ? "NG  " : "ok  "} 幅 ${WIDTHS[i]}${bad.length ? `: ${bad.length} 件 … ${bad.slice(0, 6).join(" / ")}` : ""}`);
});
/* 画面の中身は `.pl4-main` の中に在る。`.pl4` の直下と決めて書いた css は当たらない（遊んでいる塔に、施設の大きい絵が残った） */
{
  const direct = (t) => /\.pl4:has\(\s*>/.test(t.replace(/\/\*[\s\S]*?\*\//g, ""));
  const hit = readdirSync(PLACE).filter((f) => f.endsWith(".css") && direct(readFileSync(join(PLACE, f), "utf8")));
  const red = direct(".pl4:has(> .tw5-view) > .pl4-hero { display: none; }");
  if (hit.length || !red) ng++;
  console.log(`  ${hit.length ? "NG  " : "ok  "} 画面の中身を .pl4 の直下と決めた css が無い${hit.length ? `: ${hit.join("・")}` : ""}`);
  console.log(`  ${red ? "ok  " : "NG  "} 対照: 直下と決めた css は赤`);
}
console.log("\n# 対照: 守りを1つずつ外すと、赤くなる");
for (const c of CONTROLS) {
  const bad = run(swapOf(c)).flat();
  if (!bad.length) ng++;
  console.log(`  ${bad.length ? "ok  " : "NG  "} BREAK=${c[0]} → ${bad.length} 件で赤${bad.length ? `（${bad[0]}）` : ""}`);
}
process.exit(ng ? 1 : 0);
