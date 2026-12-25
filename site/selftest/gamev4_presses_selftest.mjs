/**
 * **島の絵を押す見えない広さ（店・匂いの帯・コンロの台）が、見えているボタンの前に出ないか**を、本物の css をブラウザに描いて見る。
 *
 *     node site/selftest/gamev4_presses_selftest.mjs
 *     BREAK=front node site/selftest/gamev4_presses_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * 起きたこと（2026-12-24 の審査）: 塔の前で「展望の塔にのぼる」を押すと、後ろの飲食店の席に着いた。店の絵の見えない広さが道具の層の
 * 中に在り、決めるボタンより前だった。ここでは、見えない広さを**画面いっぱい**に広げて置き、6つの画面の広さで、どのボタンも自分が
 * いちばん上であることを見る（店がどこに建っても・どこに立っても覆わない）。本物の塔・屋台・台所・広場は、巡回の場面 `presses` が
 * 同じ物差し（`tools/sprites/game_covered.mjs`）で見る。
 *
 * もう1つ起きたこと（同じ日の審査の3回目）: 匂い・店・台のどれを押しても、何も起きなかった。層の名前 `.wd-floor` が着せ替えの css の
 * 影の名前と同じで、着せ替えの css を読んだ島では、層が画面の下の高さ 16px の帯に縮んでいた。この自己テストは島の css だけを
 * 読んでいたので気づけなかった。いまは、先に読まれうる css も並べ、名前の重なりそのものも突き合わせる（足 hit・names）。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | floor | `Floor4` が、島の枠（`.gi-frame`）の直下に層を出す。店・匂い・台の押す広さは、どれもその中に在る |
 * | hit | 着せ替え・自分のページの css も読んだ画で、層は島の枠いっぱいに広がり、本物の大きさの店・匂い・台・塔の扉の押す広さの中央が、どれも自分で受ける |
 * | names | 遊びの css の class 名（`w4-`・`ge-`・`ck-`・`ph4-`）が、サイトのほかの css に1つも無い。遊びの css が決める名前は、この4つの頭か、島の画面と分け合う名前（`SHARED`）だけ |
 * | press | 6つの広さで、見えない広さを画面いっぱいに置いても、見えているボタンの中央は、そのボタン自身が受ける。見えない広さも、ボタンの無い所では押せる |
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { coveredIn, PRESS_SIZES } from "../../tools/sprites/game_covered.mjs";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const req = createRequire(join(SITE, "package.json"));

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}
const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");
let ts;
try {
  ts = req("typescript");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}

const FILES = {
  tokens: join(SITE, "app/css/tokens.css"),
  strata: join(SITE, "app/css/strata.css"),
  isle: join(SITE, "app/css/gameisle.css"),
  game: join(SITE, "components/game/game.css"),
  ui4: join(V4, "ui/ui4.css"),
  sending: join(V4, "ui/sending4.css"),
  isle4: join(V4, "isle4.css"),
  story: join(V4, "story/story4.css"),
  world: join(V4, "world/world4.css"),
  cook: join(V4, "world/cook/cook.css"),
  gourmet: join(V4, "world/gourmet/gourmet.css"),
  photo: join(V4, "world/photo/photo4.css"),
  wardrobe: join(SITE, "components/wardrobe/wardrobe.css"),
  me: join(SITE, "app/me/me.css"),
  screens: join(V4, "screens/screens4.css"),
  slot: join(V4, "world/World4.tsx"),
  eat: join(V4, "world/gourmet/Layer.tsx"),
  stove: join(V4, "world/cook/Layer.tsx"),
  door: join(V4, "world/photo/Door4.tsx"),
};
const CSS = ["tokens", "strata", "isle", "game", "ui4", "screens", "sending", "isle4", "story", "world", "cook", "gourmet", "photo", "wardrobe", "me"];
/** 遊びの css（名前の突き合わせの、こちら側） */
const PLAY = ["world", "cook", "gourmet", "photo"];
/** 遊びの css だけが使ってよい名前の頭 */
const OWN = /^(w4|ge|ck|ph4)-/;
/** 島の画面と分け合う名前の頭（枠・決めるボタン・帯・知らせ・案内鳥） */
const SHARED = /^(gi|play|st4|u4)-|^wd4$/;
/** 施設の足もとと同じ部品（スタミナの数 `Cost4`・効いているアプリ `Buffs4`・足りないときの道 `Tired4`。`w4-`・`ge-`・`ph4-` の箱の中に置いたときの色だけを決める） */
const PART = new Set(["pl4-buffs", "pl4-cost", "pl4-foot-line"]);

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, 置き場, 元の字, 置き換える字] */
const CONTROLS = [
  ["front", "press", "world", ".w4-floor { position: absolute; inset: 0; z-index: var(--z4i-surface);", ".w4-floor { position: absolute; inset: 0; z-index: var(--z4i-scrim);"],
  /* 島の面より後ろへ下げる（ボタンは無事だが、店を押しても入れない） */
  ["under", "hit press", "world", ".w4-floor { position: absolute; inset: 0; z-index: var(--z4i-surface);", ".w4-floor { position: absolute; inset: 0; z-index: var(--z4i-world);"],
  /* 1つ前の置き場: 道具の層の中 */
  ["inside", "floor press", "slot", 'document.querySelector(".gi-frame")', 'document.querySelector(".gi-play")'],
  ["shop", "floor", "eat", "<Floor4>", "<>"],
  ["touch", "floor", "stove", "<Floor4>", "<>"],
  ["door", "floor", "door", "<Floor4>", "<>"],
  /* 1つ前の名前: 着せ替えの css の影と同じ */
  ["clash", "hit names press", "slot", 'className="w4-floor"', 'className="wd-floor"', [["world", ".w4-floor", ".wd-floor"]]],
  /* 層はそのままで、中の名前だけが着せ替えの css と同じ（押す所が別の形になる前に、名前で気づく） */
  ["same", "names", "gourmet", ".ge-talk {", ".wd-name {"],
];

/** 本物の `Floor4` を、代わりの React で1度だけ動かして、出す先と層の名前を読む */
function floorOf(src) {
  const out = transpile(ts, src, { fileName: "World4.tsx", compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  let sel = null;
  let cls = null;
  const jsx = (type, props) => ({ type, props });
  const any = new Proxy(() => any, { get: (_t, k) => (k === "__esModule" ? true : any) });
  const mods = {
    react: { useState: () => [{}, (v) => (typeof v === "function" ? v() : v)], useEffect: (fn) => void fn(), useRef: () => ({ current: null }), useSyncExternalStore: () => null },
    "react-dom": { createPortal: (n) => ((cls = n.props.className), n) },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "f" },
  };
  const mod = { exports: {} };
  const doc = { querySelector: (s) => ((sel = s), {}) };
  new Function("require", "module", "exports", "document", out)((id) => mods[id] ?? any, mod, mod.exports, doc);
  mod.exports.Floor4({ children: null });
  return { sel, cls };
}

/** 上の道具の置き場（`hud4.ts` の表。枠と `.h4` に CSS の変数で付く） */
function hud() {
  const out = transpile(ts, readFileSync(join(V4, "hud4.ts"), "utf8"), { fileName: "hud4.ts", compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const mod = { exports: {} };
  new Function("require", "module", "exports", out)(() => ({}), mod, mod.exports);
  const css = (o) => Object.entries(o).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${typeof v === "number" ? `${v}px` : v}`).join(";");
  return css(mod.exports.hudVars4());
}

/** `<Floor4>` の中に在る部品の名前と class（構文の木で読む） */
function inFloor(src, name) {
  const f = ts.createSourceFile(name, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const has = new Set();
  const loose = new Set();
  const walk = (n, inside) => {
    const open = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null;
    let now = inside;
    if (open) {
      const tag = open.tagName.getText(f);
      if (tag === "Floor4") now = true;
      const cls = open.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(f) === "className")?.initializer?.getText(f) ?? "";
      for (const k of [tag, ...cls.replace(/["'{}`]/g, " ").split(/\s+/)]) if (k) (now ? has : loose).add(k);
    }
    n.forEachChild((c) => walk(c, now));
  };
  walk(f, false);
  return { has, loose };
}

/** css の中の class の名前（注釈は読まない） */
const classesOf = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)|"[^"]*"/g, "").matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]));
/** サイトの css を全部（どの面から来た人の島にも、読んだ css は残る） */
let every = null;
function cssFiles() {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".css") ? [join(d, e.name)] : []));
  if (!every) {
    every = [...walk(join(SITE, "app")), ...walk(join(SITE, "components"))];
    for (const p of every) OTHER.set(p, classesOf(readFileSync(p, "utf8")));
  }
  return every;
}
const OTHER = new Map();

/** 本物の大きさの押す広さ（[class, 幅, 背, 左, 上]。匂いは css の大きさのまま）。ボタンの無い、画面のまん中の左に縦に並べる */
const REAL = [
  ["ge-smell", 0, 0, "30vw", "30vh"],
  ["ge-shop", 90, 70, "46vw", "30vh"],
  ["ck-touch", 60, 60, "30vw", "52vh"],
  ["ph4-door", 90, 60, "46vw", "52vh"],
];

/** 道具の層と、丸いボタンの骨組み（`GameLive.tsx`・`Isle4.tsx` の class と並びのまま） */
function page(css, floor) {
  const vars = hud();
  const layer = `<div class="${floor.cls}"><button type="button" class="ge-shop" style="width:100vw;height:100vh"></button><button type="button" class="ck-touch" style="width:100vw;height:100vh"></button></div>`;
  /* 本物の大きさの押す広さを、ボタンの無い所に置いた層（`hit`） */
  const real = `<div class="${floor.cls}" data-real hidden>${REAL.map(([c, w, h, x, y]) => `<button type="button" class="${c}" style="${w ? `width:${w}px;height:${h}px;` : ""}transform:translate(${x},${y})"></button>`).join("")}</div>`;
  const play = `<div class="gi-play p4" data-ready="1">
    <div class="wd4"></div>
    <button type="button" class="play-side">話す</button>
    <button type="button" class="play-act is-main">展望の塔にのぼる</button>
    <button type="button" class="play-auto is-up" aria-label="自動で歩く"><span>自動で歩く</span></button>
    <button type="button" class="play-band st4-band" aria-label="帯">タカシおじさんと話す</button>
    <button type="button" class="gi-zoom" aria-label="見わたす"><span class="gi-zoom-art"></span><span class="gi-zoom-cap">見わたす</span></button>
    <div class="h4" style="${vars}"><button type="button" class="h4-btn" data-hud="menu" aria-label="メニュー" style="top:8px;height:72px"></button><button type="button" class="h4-st" data-hud="stamina" aria-label="スタミナ">100 / 130</button></div>
    ${floor.sel === ".gi-play" ? layer : ""}
  </div>`;
  return `<!doctype html><html class="gi-lock"><head><meta charset="utf-8"><style>${css}
*, *::before, *::after { animation: none !important; transition: none !important; }</style></head><body style="margin:0">
  <div class="gi-frame" data-full="1" data-live="1" data-v4="1" data-view="near" style="${vars}">
    <div class="gi-world"></div>
    <button type="button" class="gi-look" aria-label="島をながめる"><span class="gi-look-face"></span><span class="gi-look-cap">島をながめる</span></button>
    <div class="gi-surface"></div>
    <div class="gi-stick"><div class="gi-knob"></div></div>
    ${play}
    ${floor.sel === ".gi-frame" ? layer : ""}
    ${real}
  </div><script>
    const o = (${coveredIn.toString()})();
    const mid = document.elementFromPoint(innerWidth / 2, innerHeight * 0.45);
    const [big, real] = [document.querySelector(".gi-frame > :not([data-real]) > .ge-shop")?.parentElement ?? document.querySelector(".ge-shop").parentElement, document.querySelector("[data-real]")];
    big.remove();
    real.hidden = false;
    const f = document.querySelector(".gi-frame").getBoundingClientRect();
    const l = real.getBoundingClientRect();
    const hit = Math.abs(l.width - f.width) + Math.abs(l.height - f.height) > 2 ? ["層が " + Math.round(l.width) + "×" + Math.round(l.height) + "（島の枠は " + Math.round(f.width) + "×" + Math.round(f.height) + "）"] : [];
    for (const b of real.children) {
      const r = b.getBoundingClientRect();
      const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (r.width < 40 || r.height < 40 || t !== b) hit.push(b.className + "（" + Math.round(r.width) + "×" + Math.round(r.height) + "）の中央に " + String(t?.className ?? "何も無い"));
    }
    document.title = JSON.stringify({ ...o, w: innerWidth, floor: String(mid?.className), hit });
  </script></body></html>`;
}

function run(swap) {
  const read = (k) => {
    const s = readFileSync(FILES[k], "utf8");
    const s1 = swap && swap[2] === k ? s.replace(swap[3], swap[4]) : s;
    return (swap?.[5] ?? []).filter((x) => x[0] === k).reduce((a, x) => a.replaceAll(x[1], x[2]), s1);
  };
  if (swap && !readFileSync(FILES[swap[2]], "utf8").includes(swap[3])) stop(`対照 ${swap[0]} の外す字が ${FILES[swap[2]]} に無い`);
  const bad = { floor: [], hit: [], names: [], press: [] };
  const floor = floorOf(read("slot"));
  if (floor.sel !== ".gi-frame" || !floor.cls) bad.floor.push(`見えない広さの層が ${floor.sel} の中に在る（.gi-frame の直下のはず）`);
  for (const [k, names] of [["eat", ["ShopTap", "ge-smell"]], ["stove", ["Touch"]], ["door", ["ph4-door"]]]) {
    let src = read(k);
    if (swap?.[2] === k) src = src.replace("</Floor4>", "</>");
    const { has, loose } = inFloor(src, FILES[k]);
    for (const n of names) if (!has.has(n) || loose.has(n)) bad.floor.push(`${n} が、層（Floor4）の外に在る`);
  }
  const others = cssFiles().filter((p) => !PLAY.some((k) => FILES[k] === p));
  for (const k of PLAY) {
    const mine = classesOf(read(k));
    for (const c of mine) if (!OWN.test(c) && !SHARED.test(c) && !PART.has(c)) bad.names.push(`.${c}（${relative(SITE, FILES[k])}）は、遊びの名前の頭（w4-・ge-・ck-・ph4-）でも、島の画面と分け合う名前でもない`);
    for (const p of others) for (const c of OTHER.get(p)) if (mine.has(c) && !SHARED.test(c) && !PART.has(c)) bad.names.push(`.${c} が ${relative(SITE, FILES[k])} と ${relative(SITE, p)} の両方に在る`);
  }
  const css = CSS.map(read).join("\n").replace(/@import[^;]+;/g, "");
  const dir = mkdtempSync(join(tmpdir(), "presses-"));
  try {
    writeFileSync(join(dir, "p.html"), page(css, floor));
    for (const [w, h] of PRESS_SIZES) {
      /* 窓の幅は 500px より狭くならないので、枠の中に入れて幅を決める */
      writeFileSync(
        join(dir, "f.html"),
        `<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="f" src="p.html" style="border:0;width:${w}px;height:${h}px"></iframe><pre id="o"></pre><script>f.onload=()=>{o.textContent=f.contentDocument.title}</script>`,
      );
      const out = execFileSync(CHROME, ["--headless", "--no-sandbox", "--disable-gpu", "--allow-file-access-from-files", `--user-data-dir=${join(dir, "u")}`, `--window-size=${Math.max(w, 600)},${h + 200}`, "--virtual-time-budget=1500", "--dump-dom", pathToFileURL(join(dir, "f.html")).href], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 60_000 });
      const m = /<pre id="o">([^<]*)<\/pre>/.exec(out);
      if (!m?.[1]) stop(`${w}×${h} の画が読めない`);
      const r = JSON.parse(m[1].replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"));
      if (r.w !== w) stop(`${w}×${h} のつもりが、幅 ${r.w}`);
      if (r.seen.length < 8) stop(`${w}×${h} で、見えているボタンが ${r.seen.length} つしか無い（${r.seen.join("・")}）`);
      for (const b of r.bad) bad.press.push(`${w}×${h}: ${b}`);
      for (const b of r.hit) bad.hit.push(`${w}×${h}: ${b}`);
      if (!/ck-touch|ge-shop/.test(r.floor)) bad.press.push(`${w}×${h}: ボタンの無い所で、店・台を押せない（${r.floor}）`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return bad;
}
const redOf = (bad) => Object.keys(bad).filter((k) => bad[k].length);

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only);
  if (!c) stop(`BREAK=${only} という対照は無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
  const bad = run(c);
  for (const k of redOf(bad)) console.log(`✕ ${k}: ${bad[k].slice(0, 4).join(" / ")}`);
  process.exit(redOf(bad).length ? 1 : 0);
}
let ng = 0;
const base = run(null);
for (const k of Object.keys(base)) {
  ng += base[k].length ? 1 : 0;
  console.log(base[k].length ? `✕ ${k}: ${base[k].slice(0, 6).join(" / ")}` : `ok  ${k}`);
}
for (const c of CONTROLS) {
  const red = redOf(run(c)).join(" ");
  const ok = red === c[1];
  ng += ok ? 0 : 1;
  console.log(`${ok ? "ok " : "✕ "} 対照 ${c[0]} → 赤 ${red || "なし"}${ok ? "" : `（狙いは ${c[1]}）`}`);
}
console.log(ng ? `落ちた ${ng}` : `通った（${PRESS_SIZES.length} つの広さ・対照 ${CONTROLS.length} 本）`);
process.exit(ng ? 1 : 0);
