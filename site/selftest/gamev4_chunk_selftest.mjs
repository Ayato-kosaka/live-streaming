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
 * 前はこの2つの束だけを `retryImport` で包んでいた。包み忘れた束（表紙の島・机・着せ替えなど）は真っ白のままだったので、
 * サイトの全部の束の取りにいきを1か所（`lib/fresh.ts` の `steadyAll`）で受けるようにした（2026-12-22。決定の記録 0113）。
 *
 * ## 足（4本）
 *
 *  1. retry  `steady` は、落ちた取りにいきを数回取り直して返す。落ち続けたら投げる。配り直されて消えた束なら、待たずに投げる
 *  2. all    `steadyAll` は、束を取りにいく口（webpack の `__webpack_require__.e`）を1回だけ包み、サイトの外枠が
 *            最初の束の中で（描く前に）呼ぶ
 *  3. wire   歩く画面（`<PlayLayer`）は `<Guard name="島" …>` の中にあり、降りようとしている人には「ひらきなおす」を出す
 *  4. fallen `fallen` を渡した受け止めは、落ちたらそれを出す。`null` なら何も出さない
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
import { transpile } from "./tscache.mjs";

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
  "fresh.ts": readFileSync(join(SITE, "lib", "fresh.ts"), "utf8"),
  "Fresh.tsx": readFileSync(join(SITE, "components", "fresh", "Fresh.tsx"), "utf8"),
  "layout.tsx": readFileSync(join(SITE, "app", "layout.tsx"), "utf8"),
  "GameLive.tsx": readFileSync(join(GAME, "GameLive.tsx"), "utf8"),
  "Guard.tsx": readFileSync(join(GAME, "v4", "Guard.tsx"), "utf8"),
};

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["noretry", "retry", "fresh.ts", "if (n >= waits.length ||", "if (true ||"],
  ["waitgone", "retry", "fresh.ts", "(n === 0 && (await stale()))", "false"],
  ["nowrap", "all", "fresh.ts", "  __webpack_require__.e = wrapped;\n", ""],
  ["late", "all", "Fresh.tsx", "\nsteadyAll();\n", "\n"],
  ["unwrap", "wire", "GameLive.tsx", '<Guard name="島" fallen={want === "near" || near ? <Fallen walk /> : null}>', "<>"],
  ["plain", "fallen", "Guard.tsx", "if (this.state.down && this.props.fallen !== undefined) return this.props.fallen;", ""],
];
const LEGS = ["retry", "all", "wire", "fallen"];

/** TS を CommonJS に落として読む（写しを置かない） */
function load(src, more = {}) {
  const out = transpile(ts, src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const mod = { exports: {} };
  const names = Object.keys(more);
  new Function("require", "module", "exports", ...names, out)((id) => (id === "./Shut4" ? { Shut4: () => null } : req(id)), mod, mod.exports, ...names.map((k) => more[k]));
  return mod.exports;
}

/* ---------------------------------------------------------------- 1. retry */
async function retry(src) {
  const { steady } = load(src["fresh.ts"]);
  const no = async () => false;
  let n = 0;
  const flaky = () => (++n <= 2 ? Promise.reject(new Error("ChunkLoadError: Loading chunk 3470 failed.")) : Promise.resolve("束"));
  let got;
  try {
    got = await steady(flaky, [1, 1, 1], no)(3470);
  } catch (e) {
    return `2回落ちて3回目に読める束を返さない（${e.message}）`;
  }
  if (got !== "束" || n !== 3) return `取り直しの数が違う（${n}回・${got}）`;
  let m = 0;
  const dead = () => (++m, Promise.reject(new Error("ずっと落ちる")));
  const thrown = (p) => p.then(() => false, () => true);
  if (!(await thrown(steady(dead, [1, 1], no)(1)))) return "落ち続けても投げない";
  if (m !== 3) return `落ち続けたときの取りにいきが ${m} 回（3回のはず）`;
  m = 0;
  if (!(await thrown(steady(dead, [1, 1], async () => true)(1)))) return "消えた束で投げない";
  return m === 1 ? null : `配り直されて消えた束を ${m} 回取りにいった（1回のはず）`;
}

/* ---------------------------------------------------------------- 2. all */
async function all(src) {
  let n = 0;
  const wp = { e: () => (n++, Promise.resolve("束")) };
  const m = load(src["fresh.ts"], { window: {}, __webpack_require__: wp });
  const raw = wp.e;
  m.steadyAll();
  if (wp.e === raw) return "束を取りにいく口が包まれていない";
  const once = wp.e;
  m.steadyAll();
  if (wp.e !== once) return "2回包んだ";
  if ((await wp.e(1)) !== "束" || n !== 1) return "包んだ口から束が返らない";
  const top = src["Fresh.tsx"].replace(/\/\*[\s\S]*?\*\//g, "");
  const call = top.search(/^steadyAll\(\);/m);
  if (call < 0 || call > top.indexOf("export default function")) return "Fresh.tsx が、描く前に steadyAll を呼んでいない";
  if ((src["layout.tsx"].match(/<Fresh \/>/g) ?? []).length !== 1) return "app/layout.tsx に <Fresh /> が1つではない";
  return null;
}

/* ---------------------------------------------------------------- 3. wire */
function wire(src) {
  const g = src["GameLive.tsx"];
  const open = g.search(/<Guard name="島" fallen=\{[^}]*\? <Fallen walk \/> : null\}>/);
  const layer = g.indexOf("<PlayLayer");
  const close = g.indexOf("</Guard>", layer);
  if (open < 0 || layer < open || close < 0) return "歩く画面（<PlayLayer）が <Guard name=\"島\" fallen=…> の中に無い";
  return null;
}

/* ---------------------------------------------------------------- 4. fallen */
function fallen(src) {
  const Guard = load(src["Guard.tsx"]).default;
  const st = Guard.getDerivedStateFromError?.(new Error("ChunkLoadError"));
  if (!st || st.down !== true) return "投げた層を受け止めない";
  const html = (f) => {
    const g = new Guard({ name: "島", fallen: f, children: null });
    g.state = st;
    return server.renderToStaticMarkup(g.render());
  };
  const a = html(React.createElement("b", null, "ひらきなおす"));
  if (a !== "<b>ひらきなおす</b>") return `渡した1枚が出ない（${a.slice(0, 80)}）`;
  const b = html(null);
  return b === "" ? null : `null を渡したのに何か出た（${b.slice(0, 80)}）`;
}

async function runAll(src) {
  const res = {};
  res.retry = await retry(src);
  res.all = await all(src);
  res.wire = wire(src);
  res.fallen = fallen(src);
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
