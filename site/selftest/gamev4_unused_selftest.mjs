#!/usr/bin/env node
/**
 * **外に出しているのに、どこからも読まれない物（`export`）を、島の画面に残さない。**
 *
 *     node site/selftest/gamev4_unused_selftest.mjs             # 数える + 対照
 *     BREAK=dead node site/selftest/gamev4_unused_selftest.mjs  # 使わない export を1つ足して赤にする
 *
 * 1つの決まりを新しい1か所へ移したとき、前の1か所が `export` のまま残ると、次に直す人がそちらを直し、画面は変わらない。
 * `site/components/game/v4/` の `export` を構文木で集め、画面・面・自己テスト・道具の import と突き合わせる。
 *
 * - **死んでいる**: どこからも読まれない → 赤。消す
 * - **検査だけ**: 画面のどこも使わず、自己テスト・道具だけが読む → 赤。検査が古い物を生かしているなら消し、わけがあれば `KEEP` に載せる
 * - **出しすぎ**: 自分のファイルの中だけで使う → 数で止める（`WIDE`。下げるだけ）
 *
 * 型の `export` は数えない（消えても動く物が変わらない。受け渡しの形として読まれる）。わけあって残す物は `KEEP` に載せ、
 * 要らなくなったのに載っていれば赤。確かめ台（`*Bench.tsx`）は画面として数える
 */
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const V4 = "site/components/game/v4/";
const only = process.env.BREAK;
const die = (why) => (console.error(`見張れません: ${why}`), process.exit(2));
if (only && only !== "dead") die(`BREAK=${only} という対照は無い`);

/** 残す物（ファイル:名前 → 理由） */
const TEST = "画面の中でも使っている物の一部を、検査がじかに読むために出してある";
const KEEP = {
  "district.ts:SHAKE_TREES4": "口の採集の表（木の数と場所）と同じかを、検査が突き合わせる", "district.ts:MARKET_Y4": "市場の場所が、島の定義と同じかを検査が突き合わせる",
  "help4.ts:HELP4_PLACE": "「？」を置く場所の表。遊び方の字が、置いてある場所を言い当てているかを検査が見る", "island4.ts:FACILITY_HOMES": "施設の家の並び。主人公が隠れないかを検査が測る",
  "photoCam.ts:fitDist": "撮る枠の合いぐあいの式。口と同じ答えかを検査が突き合わせる",
  "places4.ts:openOf4": "施設が使えるかの、ただ1つの読み方。画面ごとの判定を、これに替えている途中（総点検の RU-4）", "why4.ts:why4": "断りの字の、ただ1つの受け口。画面ごとの表を、これに集めている途中（総点検の RU-1）",
  "play4.ts:play4Figs": "遊び方の図を撮る道具（tools/sprites/play_figs.mjs）が、図の並びを引く", "play4.ts:play4Arts": "遊び方の絵が在るかを検査が見る", "signs4.ts:ROUTE_NOSIGN4": "看板を立てない場所の、理由つきの一覧。看板の漏れを数える検査が引く",
  "sound/bank.ts:cueWave": "音を書き出して測る道具が、鳴らさずに波だけを作る", "sound/bank.ts:loopWave": "音を書き出して測る道具が、鳴らさずに波だけを作る", "sound/dsp.ts:loud": "音の大きさを測る。検査と道具が読む",
  "story/hint.ts:HINT_EM": "帯の補足の1行の長さ。どの補足も収まるかを検査が見る", "story/script.ts:sends": "台本の手順を、画面が口へ送るか。送り忘れの手順が無いかを検査が見る",
  "ui/ink4.ts:INK4": "css に書いてよい字の色の表。css を直す人と、対比を計算する検査が読む", "ui/ink4.ts:FADE4": "同じ表の、薄くしてよい箱",
  "ui/strata4.ts:strataCss4": "重なり順の表から css の値を作る。css が表と同じかを検査が突き合わせる",
  "words/chat.data.ts:CHATS4": TEST, "words/facts.data.ts:FACTS4": TEST, "words/tones.data.ts:TONES4": TEST, "words/said4.ts:forgetSaid4": "言った言葉の控えを消す。検査が、毎回まっさらから始めるために使う",
};
/** 自分のファイルの中だけで使うのに `export` が付いている物の数（下げるだけ。まとめて外すと、ほかの作業とぶつかる） */
const WIDE = 80;

const files = [];
const go = (d) => {
  for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "public" || e.name === "out") continue;
    if (e.isDirectory()) go(`${d}/${e.name}`);
    else if (/\.(tsx?|mjs|cjs|js)$/.test(e.name) && !e.name.endsWith(".d.ts")) files.push(`${d}/${e.name}`);
  }
};
for (const d of ["site/app", "site/components", "site/lib", "site/content", "site/selftest", "tools", "functions/selftest", "functions/src/game"]) go(d);
const text = new Map(files.map((f) => [f, readFileSync(join(ROOT, f), "utf8")]));

function count(extra = {}) {
  const src = (f) => extra[f] ?? text.get(f);
  /* 読む側: 画面（TS の import。道まで解く）と、検査・道具（字と名前の全部。`await import()` の先を道で解けないため） */
  const screen = new Map(), tools = new Set();
  const add = (file, name) => (screen.get(file) ?? screen.set(file, new Set()).get(file)).add(name);
  const point = (from, spec) => {
    const base = spec.startsWith("@/") ? `site/${spec.slice(2)}` : spec.startsWith(".") ? join(dirname(from), spec) : null;
    return base && [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((p) => text.has(p));
  };
  const own = new Map();
  for (const f of files) {
    if (f.endsWith("gamev4_unused_selftest.mjs")) continue;
    const t = src(f);
    const ours = f.startsWith(V4);
    if (!/\.tsx?$/.test(f) || f.startsWith("tools/") || f.includes("/selftest/")) {
      if (/\.tsx?$/.test(f) || t.includes("components/game") || t.includes("game/v4") || t.includes("_render4")) for (const m of t.matchAll(/[A-Za-z_$][\w$]*/g)) tools.add(m[0]);
      continue;
    }
    if (!ours && !/game/.test(t)) continue;
    const sf = ts.createSourceFile(f, t, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const uses = new Map(), outs = new Map();
    const spaces = new Map();
    const all = (file) => add(file, "*");
    const visit = (n) => {
      if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) {
        const to = point(f, n.moduleSpecifier.text);
        if (to) {
          const c = ts.isImportDeclaration(n) ? n.importClause : n;
          const b = ts.isImportDeclaration(n) ? c?.namedBindings : n.exportClause;
          if (ts.isImportDeclaration(n) && c?.name) add(to, "default");
          if (b && (ts.isNamedImports(b) || ts.isNamedExports(b))) for (const x of b.elements) add(to, (x.propertyName ?? x.name).text);
          else if (b && ts.isNamespaceImport(b)) spaces.set(b.name.text, to);
          else if (ts.isExportDeclaration(n) && !b) all(to);
        }
        return;
      }
      if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(n.arguments[0])) {
        const to = point(f, n.arguments[0].text);
        if (to) all(to);
      }
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && spaces.has(n.expression.text)) add(spaces.get(n.expression.text), n.name.text);
      if (ts.isIdentifier(n)) uses.set(n.text, (uses.get(n.text) ?? 0) + 1);
      ts.forEachChild(n, visit);
    };
    visit(sf);
    if (!ours) continue;
    for (const s of sf.statements) {
      const mods = ts.canHaveModifiers(s) ? (ts.getModifiers(s) ?? []) : [];
      if (!mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) || ts.isTypeAliasDeclaration(s) || ts.isInterfaceDeclaration(s)) continue;
      if (mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) outs.set("default", 1);
      else if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => ts.isIdentifier(d.name) && outs.set(d.name.text, uses.get(d.name.text)));
      else if (s.name) outs.set(s.name.text, uses.get(s.name.text));
    }
    own.set(f, outs);
  }
  const bad = new Map();
  let n = 0;
  for (const [f, outs] of own) for (const [name, used] of outs) {
    n++;
    const by = screen.get(f);
    if (by?.has("*") || by?.has(name)) continue;
    const k = `${f.slice(V4.length)}:${name}`;
    bad.set(k, used > 1 ? (tools.has(name) ? "検査も読む" : "出しすぎ") : tools.has(name) ? "検査だけ" : "死んでいる");
  }
  if (n < 300) die(`export を ${n} 個しか数えられない`);
  return { n, bad };
}

const at = `${V4}hud4.ts`;
const { n, bad } = count(only ? { [at]: `${text.get(at)}\nexport const leftOver4 = 1;\n` } : {});
let red = false;
const wide = [...bad.values()].filter((x) => x === "出しすぎ").length;
if (!only && wide !== WIDE) (red = true), console.error(wide > WIDE ? `✗ 自分のファイルの中だけで使う export が増えた（${WIDE} → ${wide}）。export を外す\n${[...bad].filter((x) => x[1] === "出しすぎ").map((x) => `    ${x[0]}`).join("\n")}` : `✗ 減ったので、WIDE も ${wide} に下げる`);
for (const [k, why] of bad) if (!KEEP[k] && (why === "死んでいる" || why === "検査だけ")) (red = true), console.error(`✗ ${why}: ${k}`);
for (const k of Object.keys(KEEP)) if (!["死んでいる", "検査だけ"].includes(bad.get(k))) (red = true), console.error(`✗ ${k}: もう読まれているか、無くなったのに KEEP に残っている`);
if (!only) {
  const c = count({ [at]: `${text.get(at)}\nexport const leftOver4 = 1;\n` }).bad;
  const ok = c.has("hud4.ts:leftOver4");
  if (!ok) red = true;
  console.log(`  対照 dead   ${ok ? "○" : "✗"}`);
  console.log(`  export ${n}・画面が読まないが、わけあって残す ${Object.keys(KEEP).length}・自分の中だけで使う ${wide}`);
}
if (red) process.exit(1);
console.log("○ 読まれない export は無い");
