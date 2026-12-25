/**
 * **更新のまたぎの決まりが外れていないか。**（決定の記録 0113。`site/lib/fresh.ts`・`site/build/flightUrl.cjs`・`firebase.json`）
 *
 *     node site/selftest/fresh_selftest.mjs
 *     BREAK=forever node site/selftest/fresh_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 画面を2つの版で動かす確かめは `tools/sprites/deploygap.mjs`（書き出しが要る）。ここは書き出しの要らない分。
 *
 * ## 足（8本）
 *
 *  1. flight  面を移る取りにいきが落ちたときの行き先から `.txt` が外れる（いま入っている Next.js の、束2つの形とも）。
 *             直す字が見つからなければ投げる（Next.js を上げて黙って外れない）
 *  2. config  その直しと、直しが入ったかの見張りが、ブラウザの束の組み立てに入っている。書き出した時刻は1回の書き出しで1つ
 *  3. stale   配っている版が違うときだけ「古い」と言う。届かない・形が違うなら言わない
 *  4. once    ひとりでに読み直すのは、配っている版1つにつき1回。控えられない端末では読み直さない
 *  5. calm    字を打っている・板や会話を開いている・歩いている途中では替えない。長く離れていれば歩く画面へ戻す
 *  6. boot    動き出す前に束か CSS が届かなければ1回だけ読み直す。絵の失敗・動き出したあと・続けての2回目は読み直さない
 *  7. rescue  面の中身だけの字（`/index.txt`・`/about.txt`）に立った人を表紙へ送る札が、`site/app` の全部の道に掛かる。
 *             本物の字のファイル（`/robots.txt`・`/llms.txt`・`/ads.txt` ほか）には掛からない
 *  8. face    落ちたときの1枚（`app/error.tsx`・`app/global-error.tsx`）が在り、島の絵のファイルが在り、戻るボタンが出る
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
};
let ts, React, server;
try {
  ts = req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）`);
}
const read = (...p) => readFileSync(join(SITE, ...p), "utf8");
const SRC = {
  "fresh.ts": read("lib", "fresh.ts"),
  "flightUrl.cjs": read("build", "flightUrl.cjs"),
  "next.config.mjs": read("next.config.mjs"),
  "route.ts": read("app", "built.json", "route.ts"),
  "firebase.json": read("..", "firebase.json"),
  "error.tsx": read("app", "error.tsx"),
  "global-error.tsx": read("app", "global-error.tsx"),
  "Fallen.tsx": read("components", "fresh", "Fallen.tsx"),
};
const NEXT = ["dist", "dist/esm"].map((d) => readFileSync(join(SITE, "node_modules", "next", d, "client", "components", "router-reducer", "fetch-server-response.js"), "utf8"));
const ROUTE = readFileSync(join(SITE, "node_modules", "next", "dist", "client", "route-params.js"), "utf8");

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["keeptxt", "flight", "flightUrl.cjs", "flightData: ${call}(new URL(url, location.origin)).toString(),", "flightData: url.toString(),"],
  ["silent", "flight", "flightUrl.cjs", "if (n !== 1) {", "if (n > 1) {"],
  ["unhook", "config", "next.config.mjs", "      config.plugins.push(new flightUrl.FlightUrlPlugin());\n", ""],
  ["twoclocks", "config", "next.config.mjs", "process.env.NEXT_PUBLIC_BUILT_AT ||= new Date().toISOString();", ""],
  ["guess", "stale・once", "fresh.ts", "served !== null && served !== MINE", "served !== MINE"],
  ["forever", "once", "fresh.ts", "    if (window.sessionStorage.getItem(TO_KEY) === served) return false;\n", ""],
  ["nostore", "once", "fresh.ts", "    if (window.sessionStorage.getItem(TO_KEY) !== served) return false;\n", ""],
  ["typing", "calm", "fresh.ts", 'if ((t as HTMLTextAreaElement).value) return "no";', ""],
  ["walking", "calm", "fresh.ts", 'return away >= AWAY_MS ? "walk" : "no";', 'return "here";'],
  ["bootloop", "boot", "fresh.ts", "if(n-(+s.getItem(k)||0)<60000)return;", ""],
  ["bootlate", "boot", "fresh.ts", "if(document.documentElement.hasAttribute('${UP}'))return;", ""],
  ["missdir", "rescue", "firebase.json", '"source": "/@(index|about|', '"source": "/@(index|'],
  ["robots", "rescue", "firebase.json", '"source": "/@(index|about|', '"source": "/@(index|llms|about|'],
  ["white", "face", "error.tsx", "return <Fallen ", "return null as never; <Fallen "],
];
const LEGS = ["flight", "config", "stale", "once", "calm", "boot", "rescue", "face"];

function load(src, names = {}, mods = {}) {
  const out = transpile(ts, src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  const mod = { exports: {} };
  const k = Object.keys(names);
  new Function("require", "module", "exports", ...k, out)((id) => mods[id] ?? req(id), mod, mod.exports, ...k.map((x) => names[x]));
  return mod.exports;
}

/* ---------------------------------------------------------------- 1. flight */
async function flight(S) {
  const { fix } = load(S["flightUrl.cjs"]);
  /* 本物の `urlToUrlWithoutFlightMarker`（書き出しの束と同じ設定で） */
  const cut = load(ROUTE, { process: { env: { NODE_ENV: "production", __NEXT_CONFIG_OUTPUT: "export" } } }, Object.fromEntries(["./components/app-router-headers", "../shared/lib/segment", "../shared/lib/segment-cache/segment-value-encoding"].map((id) => [id, { NEXT_RSC_UNION_QUERY: "_rsc", ROOT_SEGMENT_REQUEST_KEY: "" }]))).urlToUrlWithoutFlightMarker;
  for (const [i, src] of NEXT.entries()) {
    let out;
    try {
      out = fix(src);
    } catch (e) {
      return `いま入っている Next.js（${i ? "ES" : "CommonJS"} の束）を直せない: ${e.message}`;
    }
    const line = /flightData: ((?:\(0, _routeparams\.)?urlToUrlWithoutFlightMarker\)?\(new URL\(url, location\.origin\)\)\.toString\(\)),\n\s*canonicalUrl: undefined,\n\s*couldBeIntercepted: false,\n\s*prerendered: false,\n\s*postponed: false,\n\s*staleTime: -1\n\s*\};\n\s*\}\n\}/.exec(out)?.[1];
    if (!line) return `落ちたときの行き先が直っていない（${i ? "ES" : "CommonJS"} の束）`;
    const go = new Function("url", "location", "urlToUrlWithoutFlightMarker", "_routeparams", `return ${line}`);
    for (const [a, b] of [["/index.txt?_rsc=1", "/"], ["/about.txt?_rsc=1", "/about"], ["/travel/bulgaria/sofia.txt?a=1&_rsc=1#x", "/travel/bulgaria/sofia?a=1#x"]]) {
      const got = go(new URL(`https://x.test${a}`), { origin: "https://x.test" }, cut, { urlToUrlWithoutFlightMarker: cut });
      if (got !== `https://x.test${b}`) return `${a} の行き先が ${got}（${b} のはず）`;
    }
  }
  try {
    fix(NEXT[0].replace("flightData: url.toString(),", "flightData: other(url),"));
    return "直す字が無いのに投げない（Next.js を上げた日に黙って外れる）";
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- 2. config */
function config(S) {
  const c = S["next.config.mjs"].replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (!/test: flightUrl\.FILE/.test(c) || !/build\/flightUrl\.cjs/.test(c)) return "直しが束の組み立てに入っていない";
  if (!c.includes("new flightUrl.FlightUrlPlugin()")) return "直しが入ったかを見る見張りが、組み立てに入っていない";
  if (!/process\.env\.NEXT_PUBLIC_BUILT_AT \|\|= new Date\(\)\.toISOString\(\);/.test(c)) return "書き出した時刻が、設定を読むたびに替わる";
  if (!S["route.ts"].includes("built: process.env.NEXT_PUBLIC_BUILT_AT")) return "版の印が、束に焼く時刻と同じ値でない";
  const { FILE } = load(S["flightUrl.cjs"]);
  for (const p of ["/a/node_modules/next/dist/client/components/router-reducer/fetch-server-response.js", "/a/node_modules/next/dist/esm/client/components/router-reducer/fetch-server-response.js"]) if (!FILE.test(p)) return `${p} に当たらない`;
  return null;
}

/* ---------------------------------------------------------------- 偽の画面 */
const MINE = "2026-12-22T00:00:00.000Z";
function screen(S, { served, store = true, href = "https://ayato-arigato.com/" } = {}) {
  const kept = new Map();
  const w = {
    went: [],
    asks: 0,
    location: { href, pathname: new URL(href).pathname, reload: () => w.went.push("reload"), replace: (u) => w.went.push(u) },
    sessionStorage: {
      getItem: (k) => kept.get(k) ?? null,
      setItem: (k, v) => {
        if (store === "throw") throw new Error("QuotaExceeded");
        if (store) kept.set(k, String(v));
      },
    },
  };
  const fetchFake = async () => {
    w.asks += 1;
    if (served instanceof Error) throw served;
    return { ok: served !== 404, json: async () => served };
  };
  const m = load(S["fresh.ts"], { window: w, fetch: fetchFake, process: { env: { NEXT_PUBLIC_BUILT_AT: MINE } } });
  return { w, m };
}

/* ---------------------------------------------------------------- 3. stale */
async function stale(S) {
  for (const [name, served, want] of [
    ["同じ版", { built: MINE }, false],
    ["新しい版", { built: "2026-12-23T00:00:00.000Z" }, true],
    ["1つ前に戻した版", { built: "2026-12-20T00:00:00.000Z" }, true],
    ["届かない", new Error("Load failed"), false],
    ["印が無い", 404, false],
    ["形が違う", { hello: 1 }, false],
    ["空", null, false],
  ]) {
    const { m } = screen(S, { served });
    if (m.knownStale()) return `${name}: 聞く前から古いと言う`;
    const got = await m.checkStale(0);
    if (got !== want) return `${name}: ${got}（${want} のはず）`;
  }
  const { w, m } = screen(S, { served: { built: MINE } });
  await Promise.all([m.checkStale(), m.checkStale()]);
  await m.checkStale();
  return w.asks === 1 ? null : `すぐ続けて ${w.asks} 回聞いた（1回のはず）`;
}

/* ---------------------------------------------------------------- 4. once */
async function once(S) {
  const next = { built: "2026-12-23T00:00:00.000Z" };
  const a = screen(S, { served: next, href: "https://ayato-arigato.com/?x=1#h" });
  if (a.m.renew()) return "古いと分かる前に読み直した";
  await a.m.checkStale(0);
  if (!a.m.renew(true)) return "古いのに読み直さない";
  if (a.w.went[0] !== "https://ayato-arigato.com/?x=1&walk=1") return `歩く画面に戻る道が ${a.w.went[0]}`;
  if (a.m.renew(true) || a.m.renew() || a.w.went.length !== 1) return `同じ版へ ${a.w.went.length} 回読み直した`;
  for (const store of ["throw", false]) {
    const b = screen(S, { served: next, store });
    await b.m.checkStale(0);
    if (b.m.renew() || b.w.went.length) return "控えられない端末で、ひとりでに読み直した（止まらなくなる）";
  }
  return null;
}

/* ---------------------------------------------------------------- 5. calm */
function calm(S) {
  const { m } = screen(S, { served: null });
  const doc = ({ hidden = false, on = "BODY", area = [], open = [], lock = false }) => ({
    visibilityState: hidden ? "hidden" : "visible",
    activeElement: { tagName: on },
    querySelectorAll: () => area.map((value) => ({ value })),
    querySelector: (q) => (open.some((x) => q.split(",").map((s) => s.trim()).includes(x)) ? {} : null),
    documentElement: { classList: { contains: (c) => c === "gi-lock" && lock } },
  });
  const min = 60_000;
  for (const [name, d, away, want] of [
    ["表紙を見ているだけ", {}, 0, "here"],
    ["まだ裏にいる", { hidden: true }, 0, "no"],
    ["欄に焦点がある", { on: "INPUT" }, 0, "no"],
    ["打ちかけの字がある", { area: ["", "打ちかけ"] }, 0, "no"],
    ["空の欄だけがある", { area: [""] }, 0, "here"],
    ["板を開いている", { open: ['[role="dialog"]'] }, 99 * min, "no"],
    ["会話の途中", { open: [".st4-talk"], lock: true }, 99 * min, "no"],
    ["島を歩くを押して待っている", { open: [".gi-walk.is-busy"] }, 0, "no"],
    ["歩いていて、すぐ戻った", { lock: true }, 5 * min, "no"],
    ["歩いていて、長く離れた", { lock: true }, 31 * min, "walk"],
  ]) {
    const got = m.calm(doc(d), away);
    if (got !== want) return `${name}: ${got}（${want} のはず）`;
  }
  for (const [p, want] of [["/", true], ["/index.html", true], ["/island/balkans", true], ["/play", true], ["/tip", false], ["/me/desk", false], ["/board", false], ["/islands", false]]) if (m.isleFace(p) !== want) return `ひとりでに替える面か: ${p} が ${!want}`;
  return null;
}

/* ---------------------------------------------------------------- 6. boot */
function boot(S) {
  const { m } = screen(S, { served: null });
  const run = (store = true) => {
    const kept = new Map();
    const w = { n: 0, up: false, on: null };
    const doc = { documentElement: { hasAttribute: (a) => a === m.UP && w.up } };
    const ss = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => store && kept.set(k, v) };
    const start = () => new Function("addEventListener", "document", "sessionStorage", "location", m.BOOT_SCRIPT)((_, f, cap) => (w.on = cap === true ? f : null), doc, ss, { reload: () => w.n++ });
    start();
    return { w, start };
  };
  const js = { tagName: "SCRIPT", src: "https://x/_next/static/chunks/main-app-1.js" };
  const css = { tagName: "LINK", href: "https://x/_next/static/css/1.css" };
  for (const [name, t] of [["束", js], ["CSS", css]]) {
    const { w, start } = run();
    if (!w.on) return "失敗を捕まえる側で聞いていない（束と CSS の失敗は泡立たない）";
    w.on({ target: t });
    if (w.n !== 1) return `${name}が届かないのに ${w.n} 回読み直した（1回のはず）`;
    start();
    w.on({ target: t });
    if (w.n !== 1) return `${name}が続けて届かないとき、読み直し続ける`;
  }
  const quiet = [["絵", { tagName: "IMG", src: "https://x/_next/static/media/a.png" }], ["よその札", { tagName: "SCRIPT", src: "https://ads.test/a.js" }], ["部品の例外", {}]];
  for (const [name, t] of quiet) {
    const { w } = run();
    w.on({ target: t });
    if (w.n) return `${name}の失敗で読み直した`;
  }
  const late = run();
  late.w.up = true;
  late.w.on({ target: js });
  if (late.w.n) return "動き出したあとに読み直した";
  const no = run(false);
  no.w.on({ target: js });
  return no.w.n ? "控えられない端末で読み直した" : null;
}

/* ---------------------------------------------------------------- 7. rescue */
function rescue(S) {
  const heads = JSON.parse(S["firebase.json"]).hosting.headers.filter((h) => h.headers.some((x) => x.key === "Refresh"));
  const re = heads.map((h) => new RegExp(`^${h.source.replace(/@\(([^)]*)\)/g, "(?:$1)").replace(/\./g, "\\.").replace(/\*\*\//g, "(?:.*/)?").replace(/(^|[^.?)])\*/g, "$1[^/]*").replace("(?:.*/)?*", "(?:.*/)?[^/]*")}$`));
  const hit = (p) => re.some((r) => r.test(p));
  if (heads.some((h) => h.headers.find((x) => x.key === "Refresh").value !== "0; url=/")) return "送り先が表紙でない";
  const tops = readdirSync(join(SITE, "app"), { withFileTypes: true }).filter((d) => d.isDirectory() && !/^[_(]|\.|^css$/.test(d.name)).map((d) => d.name);
  const miss = ["/index.txt", ...tops.flatMap((t) => [`/${t}.txt`, `/${t}/a.txt`, `/${t}/a/b.txt`])].filter((p) => !hit(p));
  if (miss.length) return `表紙へ送る札が掛からない: ${miss.slice(0, 4).join("・")}（firebase.json の Refresh の札に、足した道の名前を足す）`;
  const real = ["/robots.txt", "/llms.txt", "/google-site-verification/google1.html.txt", ...readdirSync(join(SITE, "public")).filter((f) => f.endsWith(".txt")).map((f) => `/${f}`)].filter(hit);
  return real.length ? `本物の字のファイルまで表紙へ送る: ${real.join("・")}` : null;
}

/* ---------------------------------------------------------------- 8. face */
function face(S) {
  const lib = { checkStale: async () => false, renew: () => false, reopen: () => {} };
  const mods = { "@/lib/fresh": lib, "@/components/clientlog/send": { reportClient: () => {} }, "@/components/game/cover.gen": { COVER_ART: { v: "0" } }, "@/components/game/v4/ui/strata4": { zOf4: () => 0 } };
  const Fallen = load(S["Fallen.tsx"].replace("useState(true)", "useState(false)"), {}, mods);
  mods["@/components/fresh/Fallen"] = Fallen;
  for (const f of ["error.tsx", "global-error.tsx"]) {
    const html = server.renderToStaticMarkup(React.createElement(load(S[f], {}, mods).default, { error: new Error("x") }));
    if (!html.includes("ひらきなおす")) return `${f} に「ひらきなおす」が出ない`;
    if (f === "global-error.tsx" && !/^<html/.test(html)) return "global-error が <html> から描いていない";
    const art = [...html.matchAll(/(?:src|srcSet)="(\/[^"]+)"/g)].map((x) => x[1]);
    if (art.length < 3) return `${f} に島の絵が無い（${art.join("・")}）`;
    const gone = art.find((a) => !existsSync(join(SITE, "public", a.split("?")[0])));
    if (gone) return `${f} の絵 ${gone} が無い`;
  }
  return null;
}

const FN = { flight, config, stale, once, calm, boot, rescue, face };
async function runAll(S) {
  const r = {};
  for (const l of LEGS) {
    try {
      r[l] = await FN[l](S);
    } catch (e) {
      r[l] = `投げた: ${String(e?.message ?? e).split("\n")[0]}`;
    }
  }
  return r;
}
const copy = ([name, , file, from, to]) => {
  if (!SRC[file].includes(from)) stop(`対照 ${name} の元の字が ${file} に無い（見張りを直す）`);
  return { ...SRC, [file]: SRC[file].replace(from, to) };
};
const print = (r) => LEGS.reduce((n, l) => (console.log(`${r[l] ? "✕" : "✓"} ${l}${r[l] ? `: ${r[l]}` : ""}`), n + (r[l] ? 1 : 0)), 0);

const only = process.env.BREAK;
if (only) {
  const c = CONTROLS.find((x) => x[0] === only) ?? stop(`対照 ${only} は無い`);
  process.exit(print(await runAll(copy(c))) ? 1 : 0);
}
let bad = print(await runAll(SRC));
for (const c of CONTROLS) {
  const r = await runAll(copy(c));
  const red = LEGS.filter((l) => r[l]);
  const ok = red.join("・") === c[1];
  if (!ok) bad++;
  console.log(`${ok ? "✓" : "✕"} 対照 ${c[0]}: ${red.map((l) => `${l}（${r[l]}）`).join("・") || "なし"}${ok ? "" : ` ← ${c[1]} だけのはず`}`);
}
process.exit(bad ? 1 : 0);
