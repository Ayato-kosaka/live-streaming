/**
 * **ゲームの画面の部品を、本物のファイルのまま Node で読んで描く。**（確かめどうしで使う手。これ自体は確かめではない）
 *
 *     import { stage4 } from "./parts4.mjs";
 *     const S = stage4({ swap: new Map([[道, 差し替える字]]) });
 *     const { PickBar4 } = S.load("components/game/v4/screens/place/facility4.tsx");
 *     const html = S.html(S.h(PickBar4, { … }));
 *
 * - TS は tsc の書き出しだけを通す（型は `npx tsc --noEmit` が見ている）。同じ字は1度だけ直す（対照で変わるのは1枚だけ）
 * - css は読まない。`createPortal` は、その場に描く。`stub` に道か名前を渡すと、その中身に差し替える
 * - 道は `site/` からの相対（`functions/` のものは `../functions/…`）
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

export const SITE = process.env.SITE4 ?? join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));

/** 見張れない（依存や読む物が無い）ときの止まり方 */
export function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

let tsMod, reactMod, serverMod;
try {
  tsMod = req("typescript");
  reactMod = req("react");
  serverMod = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}
export const ts = tsMod;
export const React = reactMod;

const DONE = new Map();
/** TS → CommonJS の JS（字ごとに1度） */
export function toJs(file, src) {
  const key = `${file.endsWith("x")}\0${src}`;
  if (!DONE.has(key))
    DONE.set(
      key,
      transpile(ts, src, {
        fileName: file,
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      }),
    );
  return DONE.get(key);
}
export const read = (rel) => readFileSync(join(SITE, rel), "utf8");
const isFile = (p) => existsSync(p) && /\.(tsx?|json)$/.test(p);
export const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find(isFile);

/**
 * 部品の舞台を1つ立てる（読み込みの控えは舞台ごと）。
 * @param swap 差し替える字（`site/` からの道 → 字）
 * @param stub 差し替える中身（道か、`@/lib/auth` のような読み込みの字 → 中身）
 */
export function stage4({ swap = new Map(), stub = {} } = {}) {
  const cache = new Map();
  const load = (file) => {
    const rel = relative(SITE, file);
    if (Object.hasOwn(stub, rel)) return stub[rel];
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const src = swap.get(rel) ?? readFileSync(file, "utf8");
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(src));
    const r = (id) => {
      if (Object.hasOwn(stub, id)) return stub[id];
      if (id.endsWith(".css")) return {};
      if (id === "react-dom") return { createPortal: (n) => n };
      if (!id.startsWith("@/") && !id.startsWith(".")) return req(id);
      const f = find(id.startsWith("@/") ? join(SITE, id.slice(2)) : join(dirname(file), id));
      if (!f) throw new Error(`${id} が見つからない（${rel}）`);
      return load(f);
    };
    new Function("require", "module", "exports", toJs(file, src))(r, mod, mod.exports);
    return mod.exports;
  };
  return {
    load: (rel) => load(find(join(SITE, rel)) ?? stop(`${rel} が無い`)),
    h: React.createElement,
    html: (el) => {
      /* 全画面の板は `createPortal(…, document.body)` で出す（その場に描く）。body だけ在ることにする */
      const was = globalThis.document;
      globalThis.document ??= { body: {} };
      try {
        return serverMod.renderToStaticMarkup(el);
      } finally {
        if (was === undefined) delete globalThis.document;
      }
    },
  };
}

/** 描いた字から、札を外した字だけ */
export const textOf = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\u200b/g, "");

/** 構文木（正規表現で TS を読まない） */
export const ast = (rel, src = read(rel)) => ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, rel.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
export function walk(node, f) {
  f(node);
  ts.forEachChild(node, (c) => walk(c, f));
}

/**
 * 足を回し、対照を1つずつ見て終わる（対照は、狙った足だけが落ちること）。
 * @param title 何を見るか
 * @param legs 足の名前の並び
 * @param run (swap) => { 足: 落ちた訳[] }（`n` に見た数を入れてよい）
 * @param controls [名前, 狙いの足, 道, 元の字, 置き換える字]
 */
export async function report({ title, legs, run, controls, least = 1 }) {
  const t0 = Date.now();
  const swapOf = ([name, , file, from, to]) => {
    const src = read(file);
    if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い（${file}）`);
    return new Map([[file, src.replace(from, () => to)]]);
  };
  const go = async (swap) => {
    try {
      return await run(swap);
    } catch (e) {
      return stop(`部品を動かせない: ${String(e?.stack ?? e).split("\n").slice(0, 3).join(" ")}`);
    }
  };
  const only = process.env.BREAK;
  const pick = only ? controls.filter((c) => c[0] === only) : [];
  if (only && !pick.length) stop(`BREAK=${only} は無い（${controls.map((c) => c[0]).join("・")}）`);
  console.log(`# ${title}`);
  const base = await go(only ? swapOf(pick[0]) : new Map());
  let ng = 0;
  for (const l of legs) {
    const w = base[l] ?? [];
    if (w.length) ng++;
    console.log(w.length ? `  NG  ${l}: ${w.length} 件\n      ${w.slice(0, 12).join("\n      ")}` : `  ok  ${l}`);
  }
  if (only) process.exit(ng ? 1 : 0);
  if ((base.n ?? least) < least) stop(`見た数が少なすぎる（${base.n}）`);
  for (const l of legs) if (!controls.some((c) => c[1] === l)) stop(`足 ${l} に対照が無い`);
  for (const c of controls) {
    const got = await go(swapOf(c));
    const red = legs.filter((l) => (got[l] ?? []).length);
    const good = red.length === 1 && red[0] === c[1];
    if (!good) ng++;
    console.log(`  [対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.map((l) => `${l}（${got[l][0]}）`).join("・") || "なし"}（狙いは ${c[1]}）`}`);
  }
  console.log(`  確かめ ${base.n ?? legs.length} 件・対照 ${controls.length} 本・${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
  process.exit(ng ? 1 : 0);
}
