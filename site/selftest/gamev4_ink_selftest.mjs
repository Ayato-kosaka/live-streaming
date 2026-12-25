#!/usr/bin/env node
/**
 * **島の画面の字が、地に沈まない。**
 *
 *     node site/selftest/gamev4_ink_selftest.mjs                 # 見る + 対照
 *     BREAK=<対照> node site/selftest/gamev4_ink_selftest.mjs    # 1つだけ壊して赤にする
 *
 * 島の画面が読む css（確かめ台だけの css は除く）の `color:` を全部、css の構文木で集め、`components/game/v4/ui/ink4.ts` の
 * 表と突き合わせて対比を計算する。画に無い状態（使えない・いっぱい・空）の色も、1つ残らず見る。
 * ブラウザの足（`tools/sprites/v4look.mjs` の `axe`）は、重ねた地など、ここで分からない組を見つける役。
 *
 * | 足 | 見るもの | 対照（BREAK） |
 * | --- | --- | --- |
 * | table | 表の色が、載せると書いた地の全部で 4.5（大きい字・印は 3）を超える | `head`（`--u4-head` を前の色へ） |
 * | listed | css に、表に無い字の色が無い | `new`（透かした字を1つ足す） |
 * | same | 同じ規則が地の色も決めているとき、その組が 4.5 を超える | `same`（地を明るい緑、字を白に） |
 * | fade | 字ごと薄くする `opacity` が、`FADE4`（絵・飾り・押せないボタン）のほかに無い | `fade` |
 * | npc | 話す人の名前の札（人ごとの色の地に、白い字） | `npc` |
 * | spare | 表に、もう使わない色が残っていない | `spare` |
 */
import { readdirSync, readFileSync } from "node:fs";
import { createRequire, register } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components/game/v4");
const need = createRequire(join(SITE, "package.json"));
const die = (why) => (console.error(`見張れません: ${why}`), process.exit(2));
let postcss;
try {
  postcss = need("postcss");
} catch {
  die("postcss が無い（site で npm ci）");
}
/* 台本が読む頼みの文の表は、拡張子を書かずに隣を読む */
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx); } catch (e) { if (!spec.startsWith(".")) throw e; return next(spec + ".ts", ctx); }
}`),
);
const { NPCS } = await import(pathToFileURL(join(V4, "story/script.ts")).href);
const { INK4, GROUND4, FADE4 } = await import(pathToFileURL(join(V4, "ui/ink4.ts")).href);

/** css の全部と、それを読む tsx。確かめ台（`*Bench.tsx`）だけが読む css は、遊ぶ人に出ない */
const css = new Map(), code = [];
const go = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? go(join(d, e.name)) : e.name.endsWith(".css") ? css.set(join(d, e.name), readFileSync(join(d, e.name), "utf8")) : /\.tsx?$/.test(e.name) && code.push([e.name, readFileSync(join(d, e.name), "utf8")])));
go(V4);
code.push(...readdirSync(join(SITE, "components/wardrobe")).filter((f) => f.endsWith(".tsx")).map((f) => [f, readFileSync(join(SITE, "components/wardrobe", f), "utf8")]));
const played = [...css.keys()].filter((f) => code.some(([n, t]) => !n.endsWith("Bench.tsx") && n !== "Stoves.tsx" && n !== "Boost.tsx" && t.includes(`/${basename(f)}"`)));
/* 前の版の部品と一緒に、確かめ台が読む規則（いまの画面は、この class を1つも書かない） */
const live = code.filter(([n]) => !n.endsWith("Bench.tsx") && !["Stoves.tsx", "Boost.tsx", "Cook.tsx", "Photo.tsx", "Quiz.tsx"].includes(n)).map((x) => x[1]).join("\n");
const drawn = (sel) => sel.split(",").some((one) => (one.match(/\.[\w-]+/g) ?? []).every((c) => live.includes(c.slice(1))));

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => ((x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05))(lum(a), lum(b));

function look(brk) {
  const bad = [];
  const src = new Map([...css].map(([f, t]) => [f, t]));
  const ui = join(V4, "ui/ui4.css");
  if (brk === "head") src.set(ui, src.get(ui).replace(/--u4-head:[^;]+;/, "--u4-head: #a86115;"));
  if (brk === "new") src.set(ui, `${src.get(ui)}\n.u4-panel b { color: rgba(91, 63, 21, 0.61); }`);
  if (brk === "fade") src.set(ui, `${src.get(ui)}\n.u4-panel b { opacity: 0.6; }`);
  if (brk === "same") src.set(ui, `${src.get(ui)}\n.u4-panel b { background: var(--u4-done); color: #fff; }`);
  const table = { ...INK4, ...(brk === "spare" ? { "#123456": { on: ["paper"] } } : {}) };
  /* 変数（昼の値。先に書いた物が土台、あとの島のテーマは色の組を変えない） */
  const vars = new Map();
  for (const t of [readFileSync(join(SITE, "app/css/tokens.css"), "utf8"), src.get(ui)]) postcss.parse(t).walkRules((r) => { if (r.selector === ":root" && r.parent.type === "root") r.walkDecls(/^--/, (d) => vars.has(d.prop) || vars.set(d.prop, d.value)); });
  const color = (v, n = 0) => {
    v = v.trim();
    const m = v.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/s);
    if (m) return n > 9 ? null : vars.has(m[1]) ? color(vars.get(m[1]), n + 1) : m[2] ? color(m[2], n + 1) : null;
    const h = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
    if (h) return (h.length === 3 ? [...h].map((x) => x + x) : h.match(/../g)).map((x) => parseInt(x, 16));
    const r = v.match(/^rgb\(([\d.]+),\s*([\d.]+),\s*([\d.]+)\)$/);
    return r ? r.slice(1).map(Number) : null;
  };
  for (const [ink, x] of Object.entries(table)) {
    if (x.free) continue;
    const a = color(ink);
    if (!a) { bad.push(["table", `${ink}: 色の値が分からない`]); continue; }
    for (const g of x.on) {
      const n = ratio(a, color(GROUND4[g]) ?? die(`地 ${g} の値が分からない`));
      if (n < (x.big || x.icon ? 3 : 4.5)) bad.push(["table", `${ink} は ${g} の上で ${n.toFixed(2)}:1`]);
    }
  }
  const used = new Set();
  let n = 0;
  for (const f of played) postcss.parse(src.get(f)).walkDecls("color", (d) => {
    if (!d.parent.selector || !drawn(d.parent.selector)) return;
    n++;
    used.add(d.value);
    const where = `${basename(f)}:${d.source.start.line} ${d.parent.selector.replace(/\s+/g, " ").slice(0, 50)}`;
    if (!table[d.value]) return bad.push(["listed", `${where} の ${d.value} が ink4.ts の表に無い（薄い字は --u4-dim）`]);
    const own = d.parent.nodes.findLast((x) => x.type === "decl" && /^background(-color)?$/.test(x.prop));
    const [a, b] = [color(d.value), own && color(own.value)];
    if (a && b && !table[d.value].free && ratio(a, b) < (table[d.value].big || table[d.value].icon ? 3 : 4.5)) bad.push(["same", `${where}: ${d.value} が自分の地 ${own.value} の上で ${ratio(a, b).toFixed(2)}:1`]);
  });
  const faded = new Set();
  for (const f of played) postcss.parse(src.get(f)).walkDecls("opacity", (d) => {
    const r = d.parent, v = Number(d.value);
    /* 動きの途中・押せないボタン（対比を求めない）・絵だけの規則は、字を薄くしない */
    if (!(v > 0.05 && v < 1) || r.parent.type === "atrule" && /keyframes/.test(r.parent.name) || !drawn(r.selector)) return;
    const sel = r.selector.replace(/\s+/g, " ");
    if (/:disabled$/.test(sel) || /(img|svg|:is\([^)]*img[^)]*\))$/.test(sel)) return;
    faded.add(sel);
    if (!FADE4[sel]) bad.push(["fade", `${basename(f)}:${d.source.start.line} ${sel} が、字ごと薄くなる（opacity ${v}）。字は --u4-dim、絵は絵だけを薄くする`]);
  });
  for (const [k, x] of Object.entries(NPCS)) {
    const q = ratio(color(brk === "npc" ? "#2f8f83" : x.color), color("#fffdf3"));
    if (q < 4.5) bad.push(["npc", `${k} の名前の札（${x.color}）の字が ${q.toFixed(2)}:1（story/script.ts の NPCS）`]);
  }
  for (const k of Object.keys(FADE4)) if (!faded.has(k)) bad.push(["spare", `FADE4 の ${k} は、もう css に無い`]);
  if (n < 150) die(`字の色を ${n} 個しか数えられない`);
  for (const k of Object.keys(table)) if (!used.has(k)) bad.push(["spare", `${k} は、もうどの css も使わない`]);
  return { bad, n };
}

const CONTROL = { head: "table", new: "listed", same: "same", fade: "fade", npc: "npc", spare: "spare" };
const only = process.env.BREAK;
if (only && !CONTROL[only]) die(`BREAK=${only} という対照は無い`);
const { bad, n } = look(only);
for (const [leg, what] of bad) console.error(`✗ ${leg}: ${what}`);
let red = bad.length > 0;
if (!only) {
  for (const [b, leg] of Object.entries(CONTROL)) {
    const ok = look(b).bad.filter((x) => x[0] === leg).length > bad.filter((x) => x[0] === leg).length;
    red ||= !ok;
    console.log(`  対照 ${b.padEnd(6)} ${ok ? "○" : "✗"} ${leg}`);
  }
  console.log(`  css ${played.length}枚・字の色 ${n}か所・表 ${Object.keys(INK4).length}色`);
}
if (red) process.exit(1);
console.log("○ 島の画面の字は、どれも地に沈まない");
