/**
 * 画面の部品（`.tsx`）と口（`functions/src` の `.ts`）を、書き出さずにそのまま node で読むための読み込み役。（`mat.mjs` が登録する）
 *
 * - `@/…` は `site/…`。拡張子は付けて探す。css は空、json はそのまま
 * - `createPortal` は、中身をその場に描く（`body` の無い node で、板の中身まで字にするため）
 * - 対照（わざと壊した写し）は、`swap` に渡した「ファイル → 字」で差し替える。置き場には書かない
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROOT = join(SITE, "..");
const req = createRequire(join(SITE, "package.json"));
const ts = req("typescript");
let SWAP = {};
export function initialize(data) {
  SWAP = data?.swap ?? {};
}

const DATA = (js) => ({ url: "data:text/javascript," + encodeURIComponent(js), shortCircuit: true });
const STUB = {
  "react-dom": "export const createPortal=(c)=>c;export const flushSync=(f)=>f();export default {createPortal,flushSync};",
  "firebase-functions": "export const logger={info(){},warn(){},error(){},debug(){},log(){}};",
  "firebase-admin": "export const apps=[];export function initializeApp(){};export function firestore(){throw new Error('firestore は使わない')};",
};
const pick = (b) => [b, `${b}.ts`, `${b}.tsx`, `${b}.mjs`, `${b}.js`, `${b}.json`, `${b}/index.ts`, `${b}/index.tsx`].find((p) => existsSync(p) && statSync(p).isFile());

export async function resolve(spec, ctx, next) {
  if (STUB[spec]) return DATA(STUB[spec]);
  const from = ctx.parentURL ?? "";
  const ours = from.startsWith("file:") && !from.includes("node_modules");
  const p = spec.startsWith("@/") ? pick(join(SITE, spec.slice(2))) : spec.startsWith(".") && ours ? pick(join(dirname(fileURLToPath(from)), spec)) : null;
  if (p) return { url: pathToFileURL(p).href, shortCircuit: true };
  /* `functions/` の中の `react` ほか、置き場の違う所から読む名前は `site` の node_modules で探す */
  if (ours && /^[a-z@]/.test(spec) && !/^(node|file|data):/.test(spec)) {
    try {
      const r = req.resolve(spec);
      if (r.startsWith("/")) return { url: pathToFileURL(r).href, shortCircuit: true };
    } catch {
      /* 無ければ、いつもの探し方に任せる */
    }
  }
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (!url.startsWith("file:") || url.includes("node_modules")) return next(url, ctx);
  const p = fileURLToPath(url);
  if (p.endsWith(".css")) return { format: "module", source: "export default {}", shortCircuit: true };
  if (p.endsWith(".json")) return { format: "module", source: `export default ${readFileSync(p, "utf8")}`, shortCircuit: true };
  if (!/\.tsx?$/.test(p)) return next(url, ctx);
  const text = SWAP[p.slice(ROOT.length + 1)] ?? readFileSync(p, "utf8");
  const { outputText } = ts.transpileModule(text, { fileName: p, compilerOptions: { module: 99, target: 99, jsx: 4, isolatedModules: true } });
  return { format: "module", source: outputText, shortCircuit: true };
}
