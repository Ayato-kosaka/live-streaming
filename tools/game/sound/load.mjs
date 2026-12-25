/**
 * **`site/components/game/v4/sound/*.ts` を、Node で動かすための読み込み口。** 音の道具と自己テストが同じ物を読む
 * （写しを置かない）。
 *
 * TypeScript の `transpileModule`（型は見ない。型は `tsc --noEmit` の仕事）で1枚ずつ CommonJS に直し、その場で動かす。
 * ブラウザの物（`window`・`document`）は渡した代わりを使う。`stub` で、読む先を置き換えられる。
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "../../..");
export const SITE = join(ROOT, "site");
export const SOUND = join(SITE, "components/game/v4/sound");
const ts = createRequire(join(SITE, "package.json"))("typescript");

const js = new Map();
/**
 * 1枚を JS に直す
 * @param {string} file 絶対の道
 * @param {(file: string, src: string) => string} edit 字を書き換える（対照）
 * @param {string} module 束ね方（大きさを測るときだけ es2022）
 * @return {string} JS
 */
export function compile(file, edit, module = "commonjs") {
  const src = readFileSync(file, "utf8");
  const text = edit ? edit(file, src) : src;
  const key = `${file}\0${module}\0${text === src ? "" : text}`;
  if (!js.has(key)) {
    js.set(key, ts.transpileModule(text, { fileName: file, compilerOptions: { target: "es2022", module, jsx: "react-jsx", esModuleInterop: true } }).outputText);
  }
  return js.get(key);
}

/**
 * 新しい一式を読む（呼ぶたびに、まっさらな状態で始まる）
 * @param {{globals?: object, stub?: Record<string, object>, edit?: (file: string, src: string) => string}} o 代わりの物
 * @return {(name: string) => any} `sound/` の中の名前で読む関数
 */
export function world({ globals = {}, stub = {}, edit } = {}) {
  const ctx = vm.createContext({ console, performance, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, URLSearchParams, Math: Object.create(Math, Object.getOwnPropertyDescriptors(Math)), ...globals });
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const req = (spec) => {
      if (spec.endsWith(".css")) return {};
      if (spec in stub) return stub[spec];
      const base = spec.startsWith("@/") ? join(SITE, spec.slice(2)) : resolve(dirname(file), spec);
      const hit = [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), base].find((f) => existsSync(f));
      if (!hit || !(spec.startsWith(".") || spec.startsWith("@/"))) throw new Error(`${file}: 読めない ${spec}`);
      if (hit.endsWith(".json")) return JSON.parse(readFileSync(hit, "utf8"));
      return load(hit);
    };
    vm.runInContext(`(function (exports, require, module) {${compile(file, edit)}\n})`, ctx, { filename: file })(mod.exports, req, mod);
    return mod.exports;
  };
  return (name) => load(existsSync(join(SOUND, `${name}.ts`)) ? join(SOUND, `${name}.ts`) : resolve(SOUND, name));
}

/**
 * 型の宣言 `export type 名前 = "a" | "b" | …` の字を全部読む（TypeScript の読み手で読む。字の形を当てにしない）
 * @param {string} file 絶対の道
 * @param {string} name 型の名前
 * @return {string[]} 字
 */
export function unionOf(file, name) {
  const out = [];
  const visit = (n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === name) {
      const pick = (t) => (ts.isUnionTypeNode(t) ? t.types.forEach(pick) : ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal) && out.push(t.literal.text));
      pick(n.type);
    }
  };
  ts.forEachChild(ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true), visit);
  return out;
}
