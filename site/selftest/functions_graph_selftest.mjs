/**
 * **画面の書き出しが、サーバーの部品（`functions/node_modules`）を要らないままか。**
 *
 *     node site/selftest/functions_graph_selftest.mjs
 *
 * 画面を書き出す Actions と本番の配りは、`functions` の部品を入れない。画面からたどれるサーバーのファイルが
 * 部品を1つでも読むと、書き出しが型の検査で止まる。手元には部品が入っているので、手元の書き出しでも型の検査でも
 * 見えない（2026-12-25 の #1998 で、ゲームの検査が11本いっぺんに落ちて分かった）。
 *
 *  1. 画面の `.ts` `.tsx` から import をたどり、着いた `functions/src` のファイルが読む外の部品は、
 *     `site/functions-shim.d.ts` に差し込みが在るものだけ
 *  2. そのファイルが使う `FirebaseFirestore.◯◯` も、差し込みに在るものだけ
 *  対照: 差し込みを空にすると両方落ちる
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const FN = join(ROOT, "functions/src");
const ts = createRequire(join(SITE, "package.json"))("typescript");

function* tsFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* tsFiles(p);
    else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts")) yield p;
  }
}

const imports = (file) => ts.preProcessFile(readFileSync(file, "utf8"), true, true).importedFiles.map((f) => f.fileName);
const at = (from, spec) => {
  const base = resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find((p) => /\.tsx?$/.test(p) && existsSync(p));
};

/** 画面からたどれるサーバーのファイル → { 外の部品, 使う Firestore の型 } */
function reach() {
  const seen = new Map();
  const queue = [];
  const push = (from, spec) => {
    const p = spec.startsWith(".") ? at(from, spec) : undefined;
    if (p?.startsWith(FN) && !seen.has(p)) {
      seen.set(p, null);
      queue.push(p);
    }
  };
  for (const f of tsFiles(SITE)) for (const s of imports(f)) push(f, s);
  while (queue.length) {
    const f = queue.pop();
    const specs = imports(f);
    specs.forEach((s) => push(f, s));
    const types = new Set();
    const walk = (n) => {
      if (ts.isQualifiedName(n) && ts.isIdentifier(n.left) && n.left.text === "FirebaseFirestore") types.add(n.right.text);
      ts.forEachChild(n, walk);
    };
    walk(ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true));
    seen.set(f, { outside: specs.filter((s) => !s.startsWith(".")), types: [...types] });
  }
  return seen;
}

/** 差し込みが持つ、部品の名前と Firestore の型 */
function shim(text) {
  const modules = new Set();
  const types = new Set();
  const src = ts.createSourceFile("shim.d.ts", text, ts.ScriptTarget.Latest, true);
  for (const n of src.statements) {
    if (!ts.isModuleDeclaration(n)) continue;
    if (ts.isStringLiteral(n.name)) modules.add(n.name.text);
    else if (n.name.text === "FirebaseFirestore") n.body.statements.forEach((t) => types.add(t.name?.text));
  }
  return { modules, types };
}

const missing = (graph, has) =>
  [...graph].flatMap(([f, { outside, types }]) => [
    ...outside.filter((s) => !has.modules.has(s) && !s.startsWith("node:")).map((s) => `${relative(ROOT, f)} が部品 ${s} を読む`),
    ...types.filter((t) => !has.types.has(t)).map((t) => `${relative(ROOT, f)} が FirebaseFirestore.${t} を使う`),
  ]);

const graph = reach();
const text = readFileSync(join(SITE, "functions-shim.d.ts"), "utf8");
if (graph.size < 5) {
  console.log(`✕ 画面からたどれるサーバーのファイルが ${graph.size} しか無い。たどり方が壊れている`);
  process.exit(2);
}
const bad = missing(graph, shim(text));
const control = missing(graph, shim(""));
bad.forEach((b) => console.log(`✕ ${b}（書き出しの Actions には無い。型を部品の無いファイルへ出すか、functions-shim.d.ts に足す）`));
const controlOk = control.some((c) => c.includes("部品")) && control.some((c) => c.includes("FirebaseFirestore"));
console.log(`${controlOk ? "○" : "✕"} 対照: 差し込みを空にすると落ちる（${control.length}件）`);
console.log(bad.length || !controlOk ? "\n✕ 落ちた" : `\n○ 画面からたどれるサーバーのファイル ${graph.size} は、部品なしで型が読める`);
process.exit(bad.length || !controlOk ? 1 : 0);
