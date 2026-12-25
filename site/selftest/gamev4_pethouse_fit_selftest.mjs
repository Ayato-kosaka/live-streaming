/**
 * **ペットの家を開いたとき、送らずに「なでる」が見えて押せるか**を、本物の部品と本物の css をブラウザに描いて px で見る。
 *
 *     node site/selftest/gamev4_pethouse_fit_selftest.mjs
 *     BREAK=hero node site/selftest/gamev4_pethouse_fit_selftest.mjs   # 対照を1本だけ
 *     SHOT=/tmp/pethouse.png node site/selftest/gamev4_pethouse_fit_selftest.mjs   # 並べて撮る
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * ## なぜ要るか（2026-12-22。`docs/island-misses.md` #410）
 *
 * 第7話の手順「迎えた子をなでる」でペットの家を開くと、施設のイラスト（148px）・子の絵（200px）・おなかと元気の帯の下に
 * 世話のボタンがあり、390×844 でも送らないと見えなかった。字だけを読む見張り（`gamev4_place_selftest.mjs`）は、
 * ボタンが在ることまでしか言えない。
 *
 * ## 見かた
 *
 * `PetHouse4.tsx` を tsc で落として react-dom/server で描き、`ui4.css`・`facility4.css`・`pethouse4.css` を当てて、スマホの大きさの枠
 * （`SIZES`）に入れる。書き出し（`next build`）は要らない。世話の5つについて、
 *  1. 箱の全部が、本文の見える所（枠の上端〜下の帯の上端）に入っている
 *  2. 大きさが 48px 以上（`docs/island-design.md` 3-2）
 *  3. まん中を押すと、そのボタンに当たる（`elementFromPoint`。帯に覆われていない）
 *  4. 子の絵が、送らない位置で見える所に全部入っている
 * を見る。棚の送りは、人が品を押したときだけ（`facility4.tsx` の `showCell4`）で、選んだ品の帯（`PickBar4`）が出ただけでは送らない
 * ことも見る（開いた瞬間に、選ばれている料理まで送られ、子の絵が画面の外にあった）。いちばん背の要る形（子が2匹・「おなかがいっぱい」の1行・ご飯の帯が全部出ている）でも見る。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { faces4, FONT4, READY4 } from "./faces4.mjs";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLACE = join(SITE, "components", "game", "v4", "screens", "place");
const req = createRequire(join(SITE, "package.json"));

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

/** 見る枠（幅×高さ）。390×844 と、いま売られている中でいちばん小さい端末まで。ブラウザの帯が出た高さも入れる */
const SIZES = [
  [390, 844],
  [390, 664],
  [375, 667],
  [360, 640],
  [320, 568],
  [844, 390],
];
/** 押せる大きさの下限（`docs/island-design.md` 3-2） */
const MIN = 48;

const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");

let ts, React, server;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}

const PET = join(PLACE, "PetHouse4.tsx");
const CSS = join(PLACE, "pethouse4.css");
/** 守りを1つずつ外す写し。[名前, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["hero", PET, "    </>,\n    false,\n  );", "    </>,\n    true,\n  );"],
  ["tall", CSS, "--pt5-h: clamp(100px, calc(100svh - 480px), 210px);", "--pt5-h: 210px;"],
  ["below", CSS, ".pt5-cares { display: grid;", ".pt5-cares { position: relative; top: 60px; display: grid;"],
  ["small", CSS, "  min-height: 92px;", "  max-height: 40px; overflow: hidden;"],
  ["art", CSS, ".pt5-art { position: relative;", ".pt5-art { position: relative; top: -120px;"],
];

const FAC = readFileSync(join(PLACE, "facility4.tsx"), "utf8");
/** 画面の中身が別の場面に替わったとき（クイズの次の問い・旅の荷物を開いたとき）に、先頭へ戻す所。開いた瞬間の値を覚えてから比べるので、開いただけでは送らない */
const RETOP = /const was = useRef\(top\);\n\s*useEffect\(\(\) => \{\n\s*if \(was\.current === top\) return;[\s\S]*?\n\s*\}, \[top\]\);/;
/** 開いただけで棚を送る字（無ければ空）。送ってよいのは、押したときの受け手と、場面が替わったときの `RETOP` だけ */
function autoScroll(src) {
  const hand = src.slice(src.indexOf("function showCell4("), src.indexOf("\n}", src.indexOf("function showCell4(")));
  if (!hand.includes("scrollBy")) return "押したときの受け手 showCell4 が無い";
  const rest = src.replace(hand, "").replace(RETOP, "").match(/scrollIntoView|scrollBy|scrollTo\b|scrollTop\s*=/);
  return rest ? `showCell4 の外に ${rest[0]}` : "";
}

/* ---------------------------------------------------------------- 部品を描く */

/** `@/` と相対の道を引いて、TS を CommonJS に落として読む。css は読まない。`swap` は差し替える字（ファイル → 字） */
function loader(swap) {
  const cache = new Map();
  const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => existsSync(p) && /\.(tsx?|json)$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const src = swap.get(file) ?? readFileSync(file, "utf8");
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(src));
    const out = transpile(ts, src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const r = (id) => {
      if (id.endsWith(".css")) return {};
      /* 全画面の枠は `document.body` へ出す。ここでは、その場に描く */
      if (id === "react-dom") return { createPortal: (n) => n };
      if (!id.startsWith("@/") && !id.startsWith(".")) return req(id);
      const f = find(id.startsWith("@/") ? join(SITE, id.slice(2)) : join(dirname(file), id));
      if (!f) throw new Error(`${id} が見つからない（${file}）`);
      return load(f);
    };
    new Function("require", "module", "exports", out)(r, mod, mod.exports);
    return mod.exports;
  };
  return load;
}

const CARES = ["pet", "bath", "play", "trick", "walk"];
const petOf = (id, name, art, room) => ({
  id,
  name,
  art,
  bond: 24,
  energy: { v: 6, max: 10, nextAt: null },
  full: { v: room ? 4 : 10, max: 10, low: false, lowAt: null, room },
  cares: CARES.map((kind) => ({ kind, at: null, cost: 1 })),
  tricks: { learned: [], next: { id: "sit", n: 1, need: 5 } },
});
/** 形: ひとり＝第7話で迎えた直後 / いちばん背の要る形＝2匹・ご飯の帯と断りの1行が全部出ている */
const LOOKS = {
  "迎えた直後": { pets: [petOf("kuro", "くろ", "pet-kuro", true)], dishes: [] },
  "2匹と帯": {
    pets: [petOf("kuro", "くろ", "pet-kuro", false), petOf("pipo", "ピポ", "pet-pipo-castle", false)],
    dishes: [{ key: "d", dish: "chicken-curry", star: 1, n: 2 }],
  },
};

function markup(swap) {
  globalThis.document ??= { body: {} };
  const Pet = loader(swap)(PET).default;
  return Object.fromEntries(
    Object.entries(LOOKS).map(([k, v]) => {
      const pet = { open: true, cap: 2, have: v.pets.length, price: null, shop: [], trickNames: [{ id: "sit", name: "おすわり" }], ...v };
      const el = React.createElement(Pet, { view: { coins: 1234, pet }, busy: false, send: async () => ({}), api: {}, notice: () => {}, onBack: () => {} });
      return [k, server.renderToStaticMarkup(el)];
    }),
  );
}

/* ---------------------------------------------------------------- ブラウザで測る */

/** 枠の中で測る。見える所＝本文の上端〜下の帯（無ければ本文の下端） */
function measure(doc, min) {
  const box = doc.querySelector(".u4-body").getBoundingClientRect();
  const foot = doc.querySelector(".pl4-foot")?.getBoundingClientRect();
  const floor = Math.min(box.bottom, foot ? foot.top : Infinity);
  const bs = [...doc.querySelectorAll(".pt5-care")];
  const bad = [];
  if (bs.length !== 5) bad.push(`世話のボタンが ${bs.length} 個`);
  let low = 0;
  for (const b of bs) {
    const r = b.getBoundingClientRect();
    const name = b.querySelector("b").textContent;
    low = Math.max(low, r.bottom);
    if (r.top < box.top - 0.5 || r.bottom > floor + 0.5) bad.push(`${name} の下端 ${Math.round(r.bottom)} が見える所（${Math.round(box.top)}〜${Math.round(floor)}）の外`);
    if (r.width < min || r.height < min) bad.push(`${name} が ${Math.round(r.width)}×${Math.round(r.height)}`);
    const hit = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !b.contains(hit)) bad.push(`${name} のまん中を押しても当たらない`);
  }
  const art = doc.querySelector(".pt5-art")?.getBoundingClientRect();
  if (!art || art.height < 60 || art.top < box.top - 0.5 || art.bottom > floor + 0.5) bad.push(`子の絵が見える所に無い（${art ? `${Math.round(art.top)}〜${Math.round(art.bottom)}` : "絵が無い"}）`);
  return { low: Math.round(low), floor: Math.round(floor), bad };
}

function run(swap, shot) {
  const css = ["app/css/tokens.css", "components/game/v4/ui/ui4.css", "components/game/v4/screens/place/facility4.css", "components/game/v4/screens/place/pethouse4.css"]
    .map((f) => swap.get(join(SITE, f)) ?? readFileSync(join(SITE, f), "utf8"))
    .join("\n");
  const pages = markup(swap);
  const frames = [];
  for (const [look, html] of Object.entries(pages))
    for (const [w, h] of SIZES) {
      const doc = `<!doctype html><meta charset=utf-8><base href="${pathToFileURL(join(SITE, "public"))}/"><style>${faces4(html)}*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 ${FONT4}}${css}</style>${html.replaceAll('src="/', 'src="')}`;
      frames.push({ look, w, h, doc });
    }
  const work = mkdtempSync(join(tmpdir(), "pethouse-"));
  const page = join(work, "fit.html");
  writeFileSync(
    page,
    `<!doctype html><meta charset=utf-8><style>body{margin:8px;background:#888;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}iframe{border:0;flex:none}pre{display:none}</style>` +
      frames.map((f) => `<iframe width=${f.w} height=${f.h} srcdoc="${f.doc.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe>`).join("") +
      `<pre id=out></pre><script>${READY4};const m=${measure};onload=async()=>{await ready4([...document.querySelectorAll("iframe")].map(f=>f.contentDocument));out.textContent=JSON.stringify([...document.querySelectorAll("iframe")].map(f=>m(f.contentDocument,${MIN})))}</script>`,
  );
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, "u")}`, "--window-size=1960,1760", "--virtual-time-budget=4000"];
  try {
    if (shot) execFileSync(CHROME, [...args, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: "pipe", timeout: 90000 });
    const dom = execFileSync(CHROME, [...args, "--dump-dom", pathToFileURL(page).href], { stdio: "pipe", timeout: 90000, maxBuffer: 1e8 }).toString();
    const m = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
    if (!m) stop("ブラウザが測った数を返さない");
    const got = JSON.parse(m[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
    return frames.map((f, i) => ({ look: f.look, w: f.w, h: f.h, ...got[i] }));
  } catch (e) {
    stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const swapOf = ([name, file, from, to]) => {
  const src = readFileSync(file, "utf8");
  if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
  return new Map([[file, src.replace(from, () => to)]]);
};

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) stop(`BREAK=${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const bad = run(swapOf(c)).filter((r) => r.bad.length);
  for (const r of bad) console.log(`  NG   ${r.w}×${r.h} ${r.look}: ${r.bad.slice(0, 2).join(" / ")}`);
  process.exit(bad.length ? 1 : 0);
}

console.log("# ペットの家の世話のボタンが、送らずに見えて押せる");
let ng = 0;
for (const r of run(new Map(), process.env.SHOT)) {
  if (r.bad.length) ng++;
  console.log(`  ${r.bad.length ? "NG  " : "ok  "} ${r.w}×${r.h} ${r.look}: 世話の下端 ${r.low} / 見える所の下端 ${r.floor}${r.bad.length ? ` … ${r.bad.slice(0, 3).join(" / ")}` : ""}`);
}
{
  const why = autoScroll(FAC);
  const wrong = autoScroll(`${FAC}\nuseEffect(() => bar.current?.scrollIntoView(), [name]);`);
  if (why || !wrong) ng++;
  console.log(`  ${why ? "NG  " : "ok  "} 開いただけでは棚を送らない${why ? `: ${why}` : ""}`);
  console.log(`  ${wrong ? "ok  " : "NG  "} 対照: 帯が出たら送る形に戻すと赤（${wrong}）`);
}
console.log("\n# 対照: 守りを1つずつ外すと、赤くなる");
for (const c of CONTROLS) {
  const bad = run(swapOf(c)).filter((r) => r.bad.length);
  if (!bad.length) ng++;
  console.log(`  ${bad.length ? "ok  " : "NG  "} BREAK=${c[0]} → ${bad.length} 枠で赤${bad.length ? `（${bad[0].w}×${bad[0].h}: ${bad[0].bad[0]}）` : ""}`);
}
console.log(`\n枠 ${SIZES.length} × 形 ${Object.keys(LOOKS).length}・対照 ${CONTROLS.length} 本 / 落ちた ${ng}`);
process.exit(ng ? 1 : 0);
