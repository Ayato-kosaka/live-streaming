/**
 * **TS の写しを、型を見ずに JS に直す。**（確かめどうしで使う手。これ自体は確かめではない）
 *
 *     import { emitProject, emitFiles } from "./tsout.mjs";
 *     emitProject(join(work, "tsconfig.json"));   // `tsc -p` の代わり（書き出しだけ）
 *     emitFiles(files);                            // `tsc --module es2022 …` の代わり（隣に .js を置く）
 *
 * ## なぜ要るか
 *
 * 画面の部品の確かめは、対照ごとに字を1か所だけ壊した写しを作って動かす。そのたびに `tsc` を起こしていて、
 * 1回に2〜3秒の計算の9割は型の検査だった（`lib.dom` と `node_modules/@types` を毎回読み直す）。欲しいのは
 * 動く JS だけで、型の文句は読み捨てていた。対照は画面の側だけで200個を超え、CI の遅い日に仕事の上限へ
 * 届いた（2026-12-23）。型は `npx tsc --noEmit` と `next build` が見ている。
 *
 * - 同じ字・同じ決まりの写しは1度だけ直す（対照で変わるのは1枚だけ）
 * - 書き出すものは `tsc` と同じ: 入口から相対の道と `@/` を辿った一式を、置き場の形のまま。JSON は写す
 * - **型の文句も確かめのうちにしている所（`stdio: "inherit"` で `tsc` が落ちたら止まる所）では、素の回は `tsc` のまま**。
 *   対照の回だけこちらを使う
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const ts = createRequire(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"))("typescript");

/** 直した字の控え（決まり・拡張子・字 → JS） */
const DONE = new Map();
/** 字の中の読み込み先の控え */
const WANTS = new Map();

function toJs(file, text, options) {
  const key = `${JSON.stringify(options)}\0${file.endsWith(".tsx")}\0${text}`;
  if (!DONE.has(key)) DONE.set(key, transpile(ts, text, { fileName: file.endsWith(".tsx") ? "a.tsx" : "a.ts", compilerOptions: options }));
  return DONE.get(key);
}

function importsOf(text) {
  if (!WANTS.has(text)) WANTS.set(text, ts.preProcessFile(text, true, true).importedFiles.map((x) => x.fileName));
  return WANTS.get(text);
}

const isFile = (p) => existsSync(p) && statSync(p).isFile();
/** 読み込みの字 → 写しの中のファイル（`node_modules` のものは null） */
function find(spec, from, root) {
  const at = spec.startsWith("@/") ? join(root, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!at) return null;
  for (const p of [at, `${at}.ts`, `${at}.tsx`, join(at, "index.ts"), join(at, "index.tsx")]) if (/\.(tsx?|json)$/.test(p) && isFile(p)) return p;
  return null;
}

/**
 * `tsconfig.json`（`files`・`rootDir`・`outDir`）の入口から読み込みを辿った一式を JS に直す。`tsc -p` と同じ置き場に書く
 * @param {string | object} config `tsconfig.json` の道か、その中身
 */
export function emitProject(config) {
  const { compilerOptions: said, files } = typeof config === "string" ? JSON.parse(readFileSync(config, "utf8")) : config;
  const { outDir, rootDir } = said;
  /* `tsc -p` と同じ決まりで直す（置き場の欄は、1枚ずつ直すのに要らない） */
  const { options } = ts.convertCompilerOptionsFromJson({ ...said, outDir: undefined, rootDir: undefined, baseUrl: undefined, paths: undefined, noEmitOnError: undefined }, rootDir);
  const seen = new Set();
  /* 無いファイルは飛ばす（`tsc` も文句を出して、ほかを書き出す） */
  const queue = files.filter(isFile);
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const to = join(outDir, relative(rootDir, file));
    mkdirSync(dirname(to), { recursive: true });
    if (file.endsWith(".json")) {
      copyFileSync(file, to);
      continue;
    }
    const text = readFileSync(file, "utf8");
    for (const spec of importsOf(text)) {
      const next = find(spec, file, rootDir);
      if (next) queue.push(next);
    }
    if (!file.endsWith(".d.ts")) writeFileSync(to.replace(/\.tsx?$/, ".js"), toJs(file, text, options));
  }
}

/**
 * 渡した TS を、それぞれの隣に ES モジュールの `.js` として書く（`tsc --target es2022 --module es2022 --outDir <同じ置き場>` と同じ）
 * @param {string[]} files TS の道
 */
export function emitFiles(files) {
  const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, moduleResolution: ts.ModuleResolutionKind.Bundler };
  for (const file of files) writeFileSync(file.replace(/\.tsx?$/, ".js"), toJs(file, readFileSync(file, "utf8"), options));
}
