/**
 * **本物の部品と本物の css を1枚に束ねて、本物のブラウザの中で動かす舞台。**（サーバーも書き出しも要らない）
 * 使う側: `gamev4_layers_fit_selftest.mjs`（重なりの組）・`gamev4_kitchen_fit_selftest.mjs`（コンロの前の選び口と、火の合図）・
 * `gamev4_headnotice_fit_selftest.mjs`（見出しの行の知らせ）。
 *
 * ```js
 * const stage = stage4({ entry: "selftest/__x__.tsx", source: STAGE, stop });
 * const got = await stage.run(new Map(), [[390, 664]], drive, LEGS);   // 画面ごとの { at, n, bad: { 足: 理由[] } }
 * ```
 *
 * `swap`（ファイル → 字）を渡すと、その写しで束ねる（守りを外した対照）。`drive` は字のままブラウザへ渡すので、外の変数を読まない。
 * 時計は早送り（`--virtual-time-budget`）で進むので、待つ所も本物の `setTimeout` のまま書ける。
 */

import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { faces4, FONT4, READY4 } from "./faces4.mjs";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const G = "components/game";
const V = `${G}/v4`;

/**
 * 舞台を1つ作る。
 * @param entry 入口の名前（実在しなくてよい）
 * @param source 入口の字（`#root` に描き、`window` に動かす口を置く）
 * @param stop 見張れないときに呼ぶ（終了コード 2 で終わる）
 * @param stub ほかに動かさないもの（名前 → 代わりの字。島の描き手など）
 * @return `read`（本物の字）・`run`（画面ごとに動かす）
 */
export function stage4({ entry: ENTRY, source: STAGE, stop, stub = {} }) {
  const req = createRequire(join(SITE, "package.json"));
  const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
  if (!CHROME) stop("ブラウザが無い");
  let ts;
  try {
    ts = req("typescript");
  } catch (e) {
    stop(`site の依存が無い（${e.message}）。site で npm ci`);
  }

  const text = new Map();
  const read = (f) => {
    if (!text.has(f)) text.set(f, readFileSync(join(SITE, f), "utf8"));
    return text.get(f);
  };
  const built = new Map();
  const js = (f, src) => {
    const key = `${f}\n${src}`;
    if (!built.has(key)) {
      built.set(key, transpile(ts, src, { fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }));
    }
    return built.get(key);
  };
  /** この検査では動かさないもの（ページの移動・記録を送る口） */
  const STUB = { "next/link": "exports.default = (p) => require('react').createElement('a', p);", ...stub };
  const VENDOR = {
    react: "react/cjs/react.production.js",
    "react/jsx-runtime": "react/cjs/react-jsx-runtime.production.js",
    "react-dom": "react-dom/cjs/react-dom.production.js",
    "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
    scheduler: "scheduler/cjs/scheduler.production.js",
  };
  const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => /\.(tsx?|json)$/.test(p) && existsSync(join(SITE, p)));

  /** 入口から辿れるものを全部、名前つきの関数にして1枚の字にする */
  function bundle(swap) {
    const mods = new Map();
    const css = new Set();
    const src = (f) => (f === ENTRY ? STAGE : (swap.get(f) ?? read(f)));
    const go = (f) => {
      if (mods.has(f)) return;
      mods.set(f, "");
      if (f.endsWith(".json")) return void mods.set(f, `module.exports=${src(f)};`);
      /* あとから取りにいくもの（記録を送る口・写真の束）は、来ないまま待たせる */
      const out = js(f, src(f))
        .replace(/Promise\.resolve\(\)\.then\(\(\) => (?:__importStar\()?require\("[^"]+"\)\)?\)/g, "new Promise(() => {})")
        .replace(/require\("([^"]+)"\)/g, (all, id) => {
          const to = id.startsWith("@/") ? id.slice(2) : id.startsWith(".") ? relative(SITE, join(SITE, dirname(f), id)) : null;
          if (id.endsWith(".css")) return (css.add(to), "({})");
          if (to === null) return VENDOR[id] || STUB[id] ? all : stop(`${id} の置き換えが無い（${f}）`);
          const g = find(to) ?? stop(`${id} が見つからない（${f}）`);
          go(g);
          return `require(${JSON.stringify(g)})`;
        });
      mods.set(f, out);
    };
    go(ENTRY);
    for (const [k, v] of Object.entries(STUB)) mods.set(k, v);
    for (const [k, p] of Object.entries(VENDOR)) mods.set(k, readFileSync(join(SITE, "node_modules", p), "utf8"));
    const defs = [...mods].map(([k, v]) => `${JSON.stringify(k)}:function(require,module,exports,process){${v}\n}`).join(",\n");
    const sheet = ["app/css/tokens.css", "app/css/strata.css", "app/css/gameisle.css", `${G}/game.css`, `${V}/v4.css`, `${V}/isle4.css`, `${V}/story/story4.css`, `${V}/story/moment4.css`, ...css]
      .filter((f, i, a) => a.indexOf(f) === i)
      .map((f) => swap.get(f) ?? read(f))
      .join("\n");
    return {
      css: sheet.replace(/@import[^;]+;/g, "").replaceAll("</", "<\\/"),
      js: `(()=>{const D={${defs}},C={};const R=(k)=>{if(C[k])return C[k].exports;const m=C[k]={exports:{}};D[k](R,m,m.exports,{env:{NODE_ENV:"production"}});return m.exports};R(${JSON.stringify(ENTRY)})})()`.replaceAll("</script", "<\\/script"),
    };
  }

  /** 字だけ書き出すブラウザは、こまを進めない（動きは終わりの形、`requestAnimationFrame` は時計で進める） */
  const STILL = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important}.gm-toast-in{animation:none!important}";
  /** 早送りの時計では、本物の履歴の戻りが時計より遅れて届く（人が戻るを押したのと見分けられない）。履歴だけ手元の列で持つ */
  const PAST = `{const st=[null];let at=0;const H=History.prototype;Object.defineProperty(H,"state",{get:()=>st[at]});H.pushState=(v)=>{st.length=++at;st[at]=v};H.replaceState=(v)=>{st[at]=v};H.go=(n)=>setTimeout(()=>{at=Math.max(0,Math.min(st.length-1,at+n));dispatchEvent(new PopStateEvent("popstate",{state:st[at]}))},0)}`;
  const run1 = (args) => new Promise((done, fail) => execFile(CHROME, args, { timeout: 120000, maxBuffer: 1e8 }, (e, out) => (e ? fail(e) : done(out))));
  async function run(swap, views, drive, LEGS) {
    const b = bundle(swap);
    const work = mkdtempSync(join(tmpdir(), "layers-"));
    const doc = join(work, "stage.html");
    writeFileSync(
      doc,
      `<!doctype html><html class="gi-lock"><meta charset=utf-8><meta name=viewport content="width=device-width"><style>${faces4(b.js)}*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 ${FONT4}}.g-sr{position:absolute;width:1px;height:1px;overflow:hidden}\n${b.css}\n${STILL}</style><body><div id=root></div><script>${PAST};requestAnimationFrame=(f)=>setTimeout(()=>f(performance.now()),16);${b.js}</script></body></html>`,
    );
    try {
      return await Promise.all(
        views.map(async ([w, h], i) => {
          const page = join(work, `run${i}.html`);
          writeFileSync(
            page,
            `<!doctype html><meta charset=utf-8><style>body{margin:0}iframe{border:0;display:block}pre{display:none}</style><iframe width=${w} height=${h} src="stage.html"></iframe><pre id=out></pre><script>${READY4};const drive=${drive};onload=async()=>{const f=document.querySelector("iframe").contentWindow;try{await ready4([f.document],${JSON.stringify([...new Set(b.js)].filter((c) => c > " ").join("")).replaceAll("</", "<\\/")});const g=await f.eval("("+drive+")")(${JSON.stringify(LEGS)});out.textContent=JSON.stringify(g)}catch(e){out.textContent=JSON.stringify({err:String(e&&e.stack||e)})}}</script>`,
          );
          const base = [
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--hide-scrollbars",
            "--allow-file-access-from-files",
            "--disable-web-security",
            `--user-data-dir=${join(work, `u${i}`)}`,
            `--window-size=${Math.max(w, 600)},${h + 200}`,
            "--virtual-time-budget=240000",
          ];
          const dom = await run1([...base, "--dump-dom", pathToFileURL(page).href]);
          if (process.env.SHOT) await run1([...base, `--screenshot=${process.env.SHOT}-${w}x${h}.png`, pathToFileURL(page).href]);
          const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
          if (!got) stop(`ブラウザが答えを返さない（${w}×${h}）`);
          const r = JSON.parse(got[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
          if (r.err) stop(`舞台が動かない（${w}×${h}）: ${r.err}`);
          return { at: `${w}×${h}`, ...r };
        }),
      );
    } catch (e) {
      return stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  return { read, run };
}

/**
 * 足ごとに確かめを出し、守りを1つずつ外した対照で「狙った足だけが落ちる」ことまで見て終わる。
 * @param CONTROLS `[名前, 落ちるはずの足（「・」で並べる）, ファイル, 元の字, 置き換える字]`。`BREAK=名前` で1本だけ走らせる
 */
export async function judge4({ title, LEGS, CONTROLS, VIEWS, drive, read, run, stop }) {
  const swapOf = ([name, , file, from, to]) => {
    const src = read(file);
    if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
    return new Map([[file, src.replace(from, () => to)]]);
  };
  const redOf = (got) => LEGS.filter((l) => got.some((g) => g.bad[l].length));
  const only = process.env.BREAK;
  if (only) {
    const c = CONTROLS.find((x) => x[0] === only) ?? stop(`BREAK=${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
    const got = await run(swapOf(c), [VIEWS[0]], drive, LEGS);
    for (const g of got) for (const l of LEGS) for (const w of g.bad[l]) console.log(`  NG  ${l} ${g.at} ${w}`);
    process.exit(redOf(got).length ? 1 : 0);
  }
  console.log(`# ${title}`);
  const got = await run(new Map(), VIEWS, drive, LEGS);
  let ng = 0;
  for (const l of LEGS) {
    const w = got.flatMap((g) => g.bad[l].map((x) => `${g.at} ${x}`));
    if (w.length) ng++;
    console.log(w.length ? `  NG  ${l}: ${w.length} 件\n      ${w.slice(0, 12).join("\n      ")}` : `  ok  ${l}`);
  }
  console.log(`  確かめ ${got.reduce((a, g) => a + g.n, 0)} 本（画面 ${VIEWS.length}）`);
  for (const c of CONTROLS) {
    const res = await run(swapOf(c), [VIEWS[0]], drive, LEGS);
    const red = redOf(res);
    const good = red.join("・") === c[1];
    if (!good) ng++;
    console.log(`  [対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.map((l) => `${l}（${res[0].bad[l][0]}）`).join("・") || "なし"}（狙いは ${c[1]}）`}`);
  }
  process.exit(ng ? 1 : 0);
}
