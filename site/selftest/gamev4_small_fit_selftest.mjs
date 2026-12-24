/**
 * **幅360と、横向き740×360のスマホで、題・星・着せ替えの品・クイズの選択肢が読めて押せるか**を、本物の部品と css をブラウザに描いて px で見る。
 *
 *     node site/selftest/gamev4_small_fit_selftest.mjs
 *     BREAK=title node site/selftest/gamev4_small_fit_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *     SHOT=/tmp/small.png node site/selftest/gamev4_small_fit_selftest.mjs   # 並べて撮る
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * 起きたこと（2026-12-23 のレビュー。記録 #425）: 趣味のレベルが2桁になると題が「クッキン／グ」と2行に折れ、個数の札が星に
 * 重なって ★4 と ★3 の見分けが付かず、横向きの着せ替えは見本だけで画面が埋まって品を選べず、クイズの選択肢は1つも見えないまま
 * 残り時間が減っていた。どれも、遊び始めの人の画（1桁・1個・縦持ち）では見えない。
 *
 * | 足 | 広さ | 見ること |
 * | --- | --- | --- |
 * | title | 360×640 | 趣味5つの題（Lv10・「？」つき）が1行で、見出しの行からはみ出さない |
 * | star | 360×640 | ★5・99こ のマスで、星と個数が重ならない |
 * | wear | 740×360 | 着せ替えの品の1段目が画面の内に見え、マスが指で押せる大きさで、札の字が切れない |
 * | quiz | スマホの縦横・PC の7つの幅 | 食べながらの問いが、在庫の全部の問いのいちばん長い組でも、画面の外に切れず、吹き出し・決めるボタンに重ならない（木札は 48px 以上・字は 16px 以上）。席の画（`world/gourmet/fit.ts` の大きさと高さ）で、皿と主人公の体が、吹き出しにも木札にも重ならない |
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const req = createRequire(join(SITE, "package.json"));

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}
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

const CSS = {
  tokens: join(SITE, "app/css/tokens.css"),
  game: join(SITE, "components/game/game.css"),
  ui4: join(V4, "ui/ui4.css"),
  help: join(V4, "help4.css"),
  screens: join(V4, "screens/screens4.css"),
  hobby: join(V4, "screens/hobby/hobby4.css"),
  place: join(V4, "screens/place/facility4.css"),
  /* 書き出しでは、共通の部品の字が遊びの字のあとに来る。同じ強さの条なら共通の側が勝つ */
  gourmet: join(V4, "world/gourmet/gourmet.css"),
  world: join(V4, "world/world4.css"),
  wear: join(SITE, "components/wardrobe/wardrobe.css"),
};
/** 席の画の寄りかた（TS。対照は、字を置き換えて読む） */
const FIT = join(V4, "world/gourmet/fit.ts");
/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, css（か `fit`）, 元の字, 置き換える字] */
const CONTROLS = [
  ["title", "title", "ui4", ".u4-full > .u4-head > .u4-title { min-width: 0; white-space: nowrap; }", ".u4-full > .u4-head > .u4-title { min-width: 0; padding: 0 44px; }"],
  ["star", "star", "ui4", "  right: 3px;\n  top: 3px;\n  min-width: 24px;", "  right: 3px;\n  bottom: 3px;\n  min-width: 24px;"],
  ["wear", "wear", "wear", "@media (max-height: 480px) and (min-width: 560px) {", "@media (max-height: 1px) {"],
  ["wide", "quiz", "gourmet", ".ge-opts > li { min-width: 0; max-width: 100%;", ".ge-opts > li { flex: none; white-space: nowrap;"],
  ["corner", "quiz", "gourmet", '  .ge-opts::after { content: "";', '  .ge-opts::before { content: none;'],
  /* 木札の段を見ずに、いつもの大きさと高さで寄せる（1つ前の画。360×640 で、木札が皿と主人公に重なっていた） */
  ["seat", "quiz", "fit", "Math.max(1, o.bottom - o.top) / (b.up + b.down)", "Infinity"],
  ["feet", "quiz", "fit", "Math.max(o.top + b.up * s, Math.min(o.bottom - b.down * s, o.h * 0.42 + 42 * s))", "o.h * 0.42 + 42 * s"],
  ["quiz", "quiz", "gourmet", "gap: 9px 8px; margin: 0;", "gap: 60px 8px !important; margin: 0;"],
];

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
    const out = ts.transpileModule(src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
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



const h = React.createElement;
const PIC = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'/%3E";

/** 美食家の問いの在庫（サーバーの側の正本の写し。正しい項目も入っている） */
const stockOf = (load) => load(join(SITE, "../functions/src/game/v4/quiz.gen.ts")).QUIZ_STOCK4;

/** 足ごとの画面（[足, 幅, 背, 中身]） */
function scenes(load) {
  const { FullScreen4 } = load(join(V4, "ui/panel.tsx"));
  const { ItemCell4 } = load(join(V4, "ui/ItemCell4.tsx"));
  const html = (n) => server.renderToStaticMarkup(n);
  const nop = () => {};
  const icon = h("svg", { width: 44, height: 44 });
  const full = (title) => h(FullScreen4, { title, onBack: nop, lead: icon, tail: h("span", { className: "hb5-badge" }, "Lv", h("b", null, "10")), help: h("button", { className: "h4-q", type: "button" }, "？") }, h("i"));
  const out = [];
  for (const t of HOBBIES) out.push(["title", 360, 90, html(full(t))]);
  out.push(["star", 360, 640, `<div class="u4-panel" style="position:static;padding:12px"><ul class="u4-grid">${Array.from({ length: 8 }, () => `<li>${html(h(ItemCell4, { art: PIC, name: "x", n: 99, star: 5, onClick: nop }))}</li>`).join("")}</ul></div>`]);
  /* 着せ替え: 見本の段と品の並びの骨組み（`WearPanel.tsx` の class のまま） */
  const cells = Array.from({ length: 9 }, () => `<li>${html(h(ItemCell4, { art: PIC, name: "x", n: 3, star: 3, onClick: nop }))}</li>`).join("");
  out.push(["wear", 740, 360, `<div class="u4-panel" style="position:static;width:560px;height:290px;margin:36px auto 0;padding:16px;overflow:hidden"><div style="height:52px"></div><div class="wd"><div class="wd-top"><div class="wd-stage"><div class="wd-big" style="height:220px"></div></div><div class="u4-tabs"><button class="u4-tab">姿</button><button class="u4-tab">手に持つもの</button><button class="u4-tab">いっしょに歩く子</button></div></div><ul class="u4-grid wd-grid">${cells}</ul></div></div>`]);
  /* 食べながらの問い: 在庫の全部の問いを、いちばん長い組（正しい項目の長い2つ＋ちがう項目の長い3つ）で並べる。字の折れ方も本物と同じ部品 */
  const { Ph4 } = load(join(V4, "ui/phrase4.tsx"));
  const long = (a, n) => [...a].sort((x, y) => [...y].length - [...x].length).slice(0, n);
  const ph = (t) => html(h(Ph4, { t }));
  const qs = stockOf(load).map((q) => ({ id: q.id, q: ph(q.q), hint: ph(q.hint), opts: [...long(q.right, 2), ...long(q.wrong, 3)].map(ph) }));
  const frame = `<div class="wd4" style="position:absolute;inset:0;--gi-low:16px"><div class="ge-meal"><div class="ge-talk" style="animation:none"><p></p><small>当てはまるものを、ぜんぶ</small><span class="ge-bar"><span></span></span><button class="ge-hint-b"></button></div><section class="ge-ask"><ul class="ge-opts"></ul></section><button class="play-act is-main ge-go" style="animation:none"><span>これ！</span></button></div></div><script type="application/json" id="stock">${JSON.stringify(qs).replaceAll("<", "\\u003c")}</script><script>window.fitOf=${load(FIT).seatFit4};window.seat=${JSON.stringify(load(join(V4, "world/gourmet/table.ts")).SEAT4)}</script>`;
  for (const [w, hh] of [[360, 640], [390, 664], [390, 844], [430, 932], [740, 360], [844, 390], [1280, 720]]) out.push(["quiz", w, hh, frame]);
  return out;
}
const HOBBIES = ["旅歩き", "クッキング", "美食家", "名所写真家", "ペット"];

/** 1枚の中で測る */
function measure(doc, leg, W, H) {
  const rect = (e) => e.getBoundingClientRect();
  if (leg === "title") {
    const t = doc.querySelector(".u4-title");
    const px = parseFloat(doc.defaultView.getComputedStyle(t).fontSize);
    const r = doc.createRange();
    r.selectNodeContents(t);
    const rows = new Set([...r.getClientRects()].map((x) => Math.round(x.top / 6)));
    const right = Math.max(...[...doc.querySelectorAll(".u4-head *")].map((e) => rect(e).right));
    return [rows.size > 1 || rect(t).height > px * 2.2 ? "題が2行" : "", t.scrollWidth > t.clientWidth + 1 ? "題が切れる" : "", right > W ? "見出しの行がはみ出す" : ""].filter(Boolean);
  }
  if (leg === "star") {
    const bad = [];
    for (const c of doc.querySelectorAll(".u4-cell")) {
      const s = c.querySelector(".u4-stars"), n = c.querySelector(".u4-count");
      if (!s || !n) return ["星か個数が出ていない"];
      const a = rect(s), b = rect(n);
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push("星と個数が重なる");
    }
    return bad;
  }
  if (leg === "wear") {
    const c = [...doc.querySelectorAll(".wd-grid .u4-cell")].filter((e) => rect(e).bottom <= rect(doc.querySelector(".u4-panel")).bottom && rect(e).right <= W);
    const tabs = doc.querySelector(".u4-tabs");
    const last = [...tabs.children].at(-1);
    return [
      c.length >= 3 ? "" : `画面の内に見える品が ${c.length}`,
      c.some((e) => rect(e).width < 56) ? "品のマスが小さすぎる" : "",
      rect(last).right > rect(tabs).right + 1 || last.scrollWidth > last.clientWidth + 1 ? "札の字が切れる" : "",
    ].filter(Boolean);
  }
  const stock = JSON.parse(doc.getElementById("stock").textContent);
  const px = (e) => parseFloat(doc.defaultView.getComputedStyle(e).fontSize);
  const talk = doc.querySelector(".ge-talk"), go = rect(doc.querySelector(".ge-go"));
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const why = new Map();
  const say = (k, id) => why.set(k, [...(why.get(k) ?? []), id]);
  for (const q of stock) {
    talk.querySelector("p").innerHTML = q.q;
    const ul = doc.querySelector(".ge-opts");
    ul.innerHTML = q.opts.map((t) => `<li style="animation:none"><button class="ge-opt" style="transform:none">${t}</button></li>`).join("");
    const o = [...ul.querySelectorAll(".ge-opt")];
    const r = o.map(rect);
    const t = rect(talk);
    if (r.some((x) => x.left < 4 || x.right > W - 4)) say("木札が画面の横からはみ出す", q.id);
    if (o.some((e) => e.scrollWidth > e.clientWidth + 1)) say("木札の字がはみ出す", q.id);
    if (r.some((x) => x.height < 47.5)) say("木札が 48px より低い", q.id);
    if (o.some((e) => px(e) < 16) || px(talk.querySelector("p")) < 16) say("字が 16px より小さい", q.id);
    if (r.some((x, k) => hit(x, t) || hit(x, go) || r.some((y, m) => m > k && hit(x, y)))) say("木札が、吹き出し・決めるボタン・ほかの木札に重なる", q.id);
    if (t.top < 0 || Math.max(go.bottom, ...r.map((x) => x.bottom)) > H) say("画面の上か下にはみ出す", q.id);
    /* 横にしたスマホ・低い窓は、左の 39% が部屋（`Meal.tsx` の `low`） */
    if (H <= 460) {
      if (Math.min(t.left, ...r.map((x) => x.left)) < W * 0.385) say("木札か吹き出しが、左の部屋に掛かる", q.id);
      continue;
    }
    /* 席の画に、体と皿を置いてみる（`fit.ts` の答え。箱は席の寸法から。体は、椅子の上で頭まで 64） */
    const { fitOf, seat } = doc.defaultView;
    const f = fitOf({ w: W, h: H, top: t.bottom + 12, bottom: rect(ul).top - 10 }, seat);
    const box = (x, half, up, down) => ({ left: W / 2 + (x - half) * f.s, right: W / 2 + (x + half) * f.s, top: f.feet - up * f.s, bottom: f.feet + down * f.s });
    const plateY = seat.desk * 0.84 - 9;
    const parts = { 主人公の体: box(seat.me, 21, 64, 3), 皿: box(seat.table, seat.plate / 2, plateY + 12, 14 - plateY) };
    for (const [name, b] of Object.entries(parts)) {
      if (r.some((x) => hit(x, b))) say(`木札が、${name}に重なる`, q.id);
      if (hit(t, b)) say(`吹き出しが、${name}に重なる`, q.id);
      if (b.left < 0 || b.right > W) say(`${name}が、画面の横に切れる`, q.id);
    }
    if (f.s < 1.25) say("席の画が小さすぎる", q.id);
  }
  return [...why].map(([k, ids]) => `${k}（${ids.length}問: ${ids.slice(0, 6).join("・")}）`);
}

function run(swap, shot) {
  globalThis.document ??= { body: {} };
  const list = scenes(loader(new Map(swap.has("fit") ? [[FIT, swap.get("fit")]] : [])));
  const css = Object.entries(CSS).map(([k, f]) => swap.get(k) ?? readFileSync(f, "utf8")).join("\n");
  const work = mkdtempSync(join(tmpdir(), "smallfit-"));
  const page = join(work, "fit.html");
  const doc = (body) => `<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 sans-serif}ul{list-style:none;margin:0;padding:0}.u4-full{position:static}${css}</style>${body}`;
  const esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  writeFileSync(
    page,
    `<!doctype html><meta charset=utf-8><style>body{margin:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}iframe{border:0;flex:none;background:#fff8e4}pre{display:none}</style>` +
      list.map(([leg, w, hh, b]) => `<iframe data-leg=${leg} width=${w} height=${hh} srcdoc="${esc(doc(b))}"></iframe>`).join("") +
      `<pre id=out></pre><script>const m=${measure};onload=()=>{out.textContent=JSON.stringify([...document.querySelectorAll("iframe")].map(f=>m(f.contentDocument,f.dataset.leg,+f.width,+f.height)))}</script>`,
  );
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, "u")}`, "--window-size=1600,1700", "--virtual-time-budget=4000"];
  try {
    if (shot) execFileSync(CHROME, [...args, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: "pipe", timeout: 90000 });
    const dom = execFileSync(CHROME, [...args, "--dump-dom", pathToFileURL(page).href], { stdio: "pipe", timeout: 90000, maxBuffer: 1e8 }).toString();
    const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
    if (!got) stop("ブラウザが測った数を返さない");
    return JSON.parse(got[1]).map((bad, i) => ({ leg: list[i][0], at: `${list[i][1]}×${list[i][2]}`, bad }));
  } catch (e) {
    stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const swapOf = ([name, , file, from, to]) => {
  const src = readFileSync(CSS[file] ?? FIT, "utf8");
  if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
  return new Map([[file, src.replace(from, () => to)]]);
};
const reds = (r) => [...new Set(r.filter((x) => x.bad.length).map((x) => x.leg))];

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) stop(`BREAK=${only} は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const r = run(swapOf(c), process.env.SHOT);
  for (const x of r) for (const b of x.bad) console.log(`  NG   ${x.leg} ${x.at}: ${b}`);
  process.exit(reds(r).length ? 1 : 0);
}
let ng = 0;
console.log("# 小さい画面で、題・星・着せ替えの品・クイズの選択肢が読めて押せる");
for (const x of run(new Map(), process.env.SHOT)) {
  if (x.bad.length) ng++;
  console.log(`  ${x.bad.length ? "NG  " : "ok  "} ${x.leg} ${x.at}${x.bad.length ? `: ${[...new Set(x.bad)].join(" / ")}` : ""}`);
}
console.log("\n# 対照: 守りを1つずつ外すと、その足だけが赤くなる");
for (const c of CONTROLS) {
  const got = reds(run(swapOf(c)));
  const ok = got.length === 1 && got[0] === c[1];
  if (!ok) ng++;
  console.log(`  ${ok ? "ok  " : "NG  "} BREAK=${c[0]} → 落ちた足: ${got.join("・") || "なし"}`);
}
process.exit(ng ? 1 : 0);
