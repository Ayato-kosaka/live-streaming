/**
 * 「島を歩く」を押して**束（チャンク）を取りにいく1回が落ちても、ページごと真っ白にならない**ことの見張り。
 *
 *     node site/selftest/gamev4_chunk_selftest.mjs
 *     BREAK=noretry node site/selftest/gamev4_chunk_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## なぜ要るか（2026-12-19 島のくらし Ver.4 の公開の夜「島を歩くを押すと真っ白になる人がちらほら」）
 *
 * 画面の出来事の記録（`python/admin/clientlog_read.py`）に、公開のあと電話から `ChunkLoadError` が2件
 * （歩く画面の束。配り先には在り、取り直せば読める）。描画の例外はそれだけだった。`next/dynamic` は落ちた1回を
 * そのまま描画の例外にし、歩く画面を包む受け止めが無かったので、ページごと消えていた。
 *
 * ## 足（3本）
 *
 *  1. retry  `retry.ts` の `retryImport` は、落ちた取りにいきを数回取り直して返す。落ち続けたら投げる
 *  2. wire   歩く画面の束（`GameLive.tsx` の `PlayPick`・`PlayPick.tsx` の `v4/Isle4`）は `retryImport` を通して
 *            取りにいき、歩く画面（`<PlayLayer`）は `<Guard name="島" whole>` の中にある
 *  3. whole  `whole` の受け止めは、落ちたら画面いっぱいに「読み込み直す」を出す
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const req = createRequire(join(SITE, "package.json"));

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

let ts, React, server;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}

const SRC = {
  "retry.ts": readFileSync(join(GAME, "retry.ts"), "utf8"),
  "GameLive.tsx": readFileSync(join(GAME, "GameLive.tsx"), "utf8"),
  "PlayPick.tsx": readFileSync(join(GAME, "PlayPick.tsx"), "utf8"),
  "Guard.tsx": readFileSync(join(GAME, "v4", "Guard.tsx"), "utf8"),
};

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["noretry", "retry", "retry.ts", "if (times <= 0) throw e;", "throw e;"],
  ["unwrap", "wire", "GameLive.tsx", '<Guard name="島" whole>', "<>"],
  ["plain", "whole", "Guard.tsx", "this.state.down && this.props.whole", "false && this.props.whole"],
];
const LEGS = ["retry", "wire", "whole"];

/** TS を CommonJS に落として読む（写しを置かない） */
function load(src) {
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  new Function("require", "module", "exports", out)(req, mod, mod.exports);
  return mod.exports;
}

/* ---------------------------------------------------------------- 1. retry */
async function retry(src) {
  const { retryImport } = load(src["retry.ts"]);
  let n = 0;
  const flaky = () => (++n <= 2 ? Promise.reject(new Error("ChunkLoadError: Loading chunk 3470 failed.")) : Promise.resolve("束"));
  let got;
  try {
    got = await retryImport(flaky, 3, 1);
  } catch (e) {
    return `2回落ちて3回目に読める束を返さない（${e.message}）`;
  }
  if (got !== "束" || n !== 3) return `取り直しの数が違う（${n}回・${got}）`;
  let m = 0;
  try {
    await retryImport(() => (++m, Promise.reject(new Error("ずっと落ちる"))), 2, 1);
    return "落ち続けても投げない";
  } catch {
    if (m !== 3) return `落ち続けたときの取りにいきが ${m} 回（3回のはず）`;
  }
  return null;
}

/* ---------------------------------------------------------------- 2. wire */
function wire(src) {
  if (!src["GameLive.tsx"].includes('dynamic(() => retryImport(() => import("./PlayPick"))')) return "GameLive.tsx の歩く画面の束が取り直さない";
  if (!src["PlayPick.tsx"].includes('dynamic(() => retryImport(() => import("./v4/Isle4"))')) return "PlayPick.tsx の Ver.4 の島の束が取り直さない";
  const g = src["GameLive.tsx"];
  const open = g.indexOf('<Guard name="島" whole>');
  const layer = g.indexOf("<PlayLayer");
  const close = g.indexOf("</Guard>", layer);
  if (open < 0 || layer < open || close < 0) return "歩く画面（<PlayLayer）が <Guard name=\"島\" whole> の中に無い";
  return null;
}

/* ---------------------------------------------------------------- 3. whole */
function whole(src) {
  const Guard = load(src["Guard.tsx"]).default;
  const st = Guard.getDerivedStateFromError?.(new Error("ChunkLoadError"));
  if (!st || st.down !== true) return "投げた層を受け止めない";
  const g = new Guard({ name: "島", whole: true, children: null });
  g.state = st;
  const html = server.renderToStaticMarkup(g.render());
  if (!html.includes("読み込み直す") || !html.includes("position:fixed")) return `画面いっぱいの「読み込み直す」が出ない（${html.slice(0, 120)}）`;
  return null;
}

async function runAll(src) {
  const res = {};
  res.retry = await retry(src);
  res.wire = wire(src);
  res.whole = whole(src);
  return res;
}

function copyWith([name, , file, from, to]) {
  if (!SRC[file].includes(from)) stop(`対照 ${name} の元の字が ${file} に無い（見張りを直す）`);
  return { ...SRC, [file]: SRC[file].replace(from, to) };
}

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) stop(`対照 ${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const r = await runAll(copyWith(c));
  for (const leg of LEGS) console.log(`${r[leg] ? "✕" : "✓"} ${leg}${r[leg] ? `: ${r[leg]}` : ""}`);
  process.exit(LEGS.some((l) => r[l]) ? 1 : 0);
}

let bad = 0;
const r = await runAll(SRC);
for (const leg of LEGS) {
  console.log(`${r[leg] ? "✕" : "✓"} ${leg}${r[leg] ? `: ${r[leg]}` : ""}`);
  if (r[leg]) bad++;
}
for (const c of CONTROLS) {
  const cr = await runAll(copyWith(c));
  const red = LEGS.filter((l) => cr[l]);
  const ok = red.length === 1 && red[0] === c[1];
  console.log(`${ok ? "✓" : "✕"} 対照 ${c[0]}: 赤くなった足 ${red.join("・") || "なし"}（${c[1]} だけのはず）`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
