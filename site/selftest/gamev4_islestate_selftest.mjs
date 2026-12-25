/**
 * **島の物の状態を、画面が黙って落とさないか**（名所の区画の様子 × 近景・全景、くらしの様子、会話のあいだの行き先の矢印）。
 *
 *     node site/selftest/gamev4_islestate_selftest.mjs
 *     BREAK=farunveil node site/selftest/gamev4_islestate_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-23 の総点検）: 全景で布をかぶった名所を押すと、布が落ちる場面（1回しか無い）を見せないまま外れた。布を外して
 * 物語の途中の名所は、押しても近づいても黙っていた。ベンチで休んでいるあいだの印が、どこにも無かった。住人と話しているあいだ、
 * 帯やボタンは消えるのに、行き先の矢印だけが残った。
 *
 * 足（確かめ）:
 *  1. plot   全部の予定地 × 4 つの様子 × 近景・全景で、`Isle4.tsx` の「名所を押した」の中身を本当に走らせる。どの組でも何かが起きる
 *            （開く・言う・送る・物語を追う のどれか1つ）。**全景で口へ送る操作は0**。布は「島を歩いて、布を外してね」と言って島に降り、
 *            その名所へ足あとを引く。物語の途中は、続きを追う
 *  2. press  決めるボタンの字が、4つの様子の全部で在る。画面の中に、様子ごとの `if` が無い（構文木で数えて0）
 *  3. life   くらしの5つの様子が1つずつに決まり、それぞれ言うことが在る。休んでいるあいだ、スタミナの札に「休憩中」が出て、
 *            読み上げもそう言う（`Hud4.tsx` を本当に描く）
 *  4. arrow  会話・物語の会話・思い出のあいだ、描き手へ「行き先を出さない」が渡り、描き手の足あと・矢印・印の全部が従う
 */

import { readFileSync } from "node:fs";
import { createRequire, register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAME = join(SITE, "components", "game");
const V4 = join(GAME, "v4");
const req = createRequire(join(SITE, "package.json"));
const ts = req("typescript");
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");

const FILES = { signs: join(V4, "signs4.ts"), layer: join(V4, "ui", "layer4.ts"), isle: join(V4, "Isle4.tsx"), hud: join(V4, "screens", "Hud4.tsx"), scene: join(GAME, "scene.ts") };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

/** 対照: [名前, 落ちるはずの足, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  ["farunveil", "plot", "signs", 'far: { then: "walk", line: (n) => `${n}。島を歩いて、布を外してね` }', 'far: { then: "unveil" }'],
  ["fardoor", "plot", "isle", 'return plotDo.current(id.slice(5), "far");', 'return plotDo.current(id.slice(5), "near");'],
  ["quietplot", "plot", "isle", "        return setAsk({ chapter: `landmark:${plot}` });", "        return;"],
  ["nodown", "plot", "isle", '        scene.current?.setMode("near");\n        if (errandRef', "        if (errandRef"],
  ["noway", "plot", "isle", "return at && routeTo(at);", "return;"],
  ["quietact", "press", "signs", 'act: () => "お話の続きを見る"', 'act: () => ""'],
  ["ifback", "press", "isle", "      const at = plot4(pl.id, island?.open, veils);\n", '      const at = plot4(pl.id, island?.open, veils);\n      if (at === "story") return null;\n'],
  ["norest", "life", "hud", '          {mark ? <b className="h4-st-rest" aria-hidden="true">{mark}</b> : null}\n', ""],
  ["restlost", "life", "signs", 'return v.restAt ? "resting" : "ready";', 'return "ready";'],
  ["mutewait", "life", "signs", 'offline: { at: "band", line: "つながるのを待っています", again: true }', 'offline: { at: "none" }'],
  ["arrow", "arrow", "isle", "scene.current?.hud(may.hud);", "scene.current?.hud(true);"],
  ["arrowdraw", "arrow", "scene", "if (!route || !hudOn || mode", "if (!route || mode"],
  ["chathud", "arrow", "layer", "  chat: NONE,", "  chat: { ...NONE, hud: true },"],
];
const LEGS = ["plot", "press", "life", "arrow"];

register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?") && r.url.endsWith(".ts") && !r.url.includes("node_modules")) r = { ...r, url: r.url + tag };
  return r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r;
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0) return next(url, ctx);
  const c = PATCH[url.slice(i + 5)];
  const file = fileURLToPath(url.slice(0, i));
  const src = readFileSync(file, "utf8");
  return { format: "module-typescript", source: file === c[0] ? src.replace(c[1], () => c[2]) : src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => ["signs", "layer"].includes(c[2])).map((c) => [c[0], [FILES[c[2]], c[3], c[4]]])) } },
);

const js = (code, tsx = false) => ts.transpileModule(code, { fileName: tsx ? "x.tsx" : "x.ts", compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** `名前.current = 関数;` の関数の字（構文木から） */
function refFn(sf, name) {
  let found = null;
  const walk = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && n.left.getText(sf) === `${name}.current` && ts.isArrowFunction(n.right)) found = n.right.getText(sf);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  if (!found) {
    console.error(`見張れません: Isle4.tsx に ${name}.current = … が無い`);
    process.exit(2);
  }
  return found;
}

const STATES = ["site", "veil", "story", "built"];
async function check(ctl) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => !cond && bad[leg].length < 10 && bad[leg].push(why);
  const src = { ...SRC };
  if (ctl) {
    const n = src[ctl[2]].split(ctl[3]).length - 1;
    if (n !== 1) {
      console.error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      process.exit(2);
    }
    src[ctl[2]] = src[ctl[2]].replace(ctl[3], () => ctl[4]);
  }
  const tag = ctl && ["signs", "layer"].includes(ctl[2]) ? `?ctl=${ctl[0]}` : "";
  const im = (p, t = tag) => import(pathToFileURL(p).href + t);
  const signs = await im(FILES.signs);
  const host = await im(join(V4, "host4.ts"), "");
  const { ISLAND4 } = await im(join(V4, "district.ts"), "");
  const { PLOTS } = await im(join(SITE, "content", "game.ts"), "");
  const { RULE4 } = await im(FILES.layer);
  const { nameOfKey4 } = await im(join(V4, "name4.ts"), "");
  const isle = ts.createSourceFile("Isle4.tsx", src.isle, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  /* 1. plot: 本体の字のまま走らせる（呼ぶ相手だけ、数える物に替える） */
  const names = ["PLOTS", "PLOT_DO4", "plot4", "ISLAND4", "island", "veils", "openQuest", "nameOfKey4", "errandRef", "endErrand", "setSheet", "unveil", "setAsk", "tell", "scene", "routeTo", "PLACES", "tapLate", "doSpot", "homeTap", "farLine4", "plotDo"];
  const make = new Function(...names, `const exports = {}; ${js(`export const plotDo_ = ${refFn(isle, "plotDo")}; export const far_ = ${refFn(isle, "farTap")};`)}; plotDo.current = exports.plotDo_; return exports;`);
  const sites = ISLAND4.plotSites.filter((p) => PLOTS.some((q) => q.id === p.id));
  ok("plot", sites.length >= 5, `予定地が ${sites.length} しか読めない`);
  for (const site of sites) for (const st of STATES) for (const zoom of ["near", "far"]) {
    const did = [];
    const log = (k) => (...a) => void did.push([k, ...a]);
    const island = { open: st === "site" ? {} : { [site.id]: 1 } };
    const veils = new Map(st === "veil" || st === "story" ? [[site.id, st]] : []);
    const plotDo = { current: null };
    const fns = make(PLOTS, signs.PLOT_DO4, host.plot4, ISLAND4, island, veils, log("open"), nameOfKey4, { current: null }, log("end"), log("open"), log("send"), log("story"), log("say"), { current: { setMode: log("mode") } }, log("route"), [], { current: false }, log("spot"), log("home"), signs.farLine4, plotDo);
    if (zoom === "near") fns.plotDo_(site.id, "near");
    else fns.far_(`plot:${site.id}`);
    const kinds = did.map((x) => x[0]).join("+");
    const at = `${site.id} の「${st}」を${zoom === "near" ? "近景" : "全景"}で押す`;
    ok("plot", zoom === "near" || !kinds.includes("send"), `${at}と、口へ送る（布が落ちる場面を見せずに外れる）`);
    const want = { site: "open", built: "open", veil: zoom === "near" ? "send" : "say+mode+route", story: zoom === "near" ? "story" : "say+mode+route" }[st];
    ok("plot", kinds === want, `${at}と「${kinds || "何も起きない"}」（${want} のはず）`);
    const say = did.find((x) => x[0] === "say")?.[1];
    if (want.startsWith("say") && say) {
      const name = PLOTS.find((p) => p.id === site.id).name;
      ok("plot", say.startsWith(`${name}。`) && say.length > name.length + 6, `${at}と「${say}」（名前と、行けばできることを言うはず）`);
      const r = did.find((x) => x[0] === "route")?.[1];
      ok("plot", !!r && r[0] === site.stand[0] && r[1] === site.stand[1] && did.find((x) => x[0] === "mode")?.[1] === "near", `${at}と、その名所への足あとを引かない`);
    }
    if (want === "story") ok("plot", did[0]?.[1]?.chapter === `landmark:${site.id}`, `${at}と、その名所の物語を追わない`);
  }

  /* 2. press */
  for (const st of STATES) for (const n of ["ツリー", "イルミネーションの橋"]) ok("press", (signs.PLOT_DO4[st]?.near.act(n) ?? "").length > 3, `「${st}」の名所の前に、決めるボタンが出ない`);
  {
    let ifs = 0;
    const walk = (n) => {
      if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind) && ts.isStringLiteral(n.right) && STATES.includes(n.right.text)) {
        /* ボタンの「送っている途中」の鍵だけは、布を外すを送るあいだに要る */
        if (!n.parent.getText(isle).includes("{ key: id }")) ifs++;
      }
      ts.forEachChild(n, walk);
    };
    walk(isle);
    ok("press", ifs === 0, `島の画面に、名所の様子ごとの分かれ道が ${ifs} つ（表の1か所のはず）`);
    ok("press", strip(src.isle).includes("label: PLOT_DO4[at].near.act(name)"), "決めるボタンの字が、表から引かれていない");
  }

  /* 3. life */
  {
    const S = signs.isleState4;
    const base = { read: false, why: null, asking: false, restAt: null };
    const rows = [["reading", base], ["reading", { ...base, why: "down", asking: true }], ["refused", { ...base, why: "closed" }], ["offline", { ...base, why: "down" }], ["offline", { ...base, why: "signin" }], ["ready", { ...base, read: true }], ["resting", { ...base, read: true, restAt: 1 }]];
    for (const [want, v] of rows) ok("life", S(v) === want, `${JSON.stringify(v)} が「${S(v)}」（${want} のはず）`);
    for (const id of ["reading", "refused", "offline", "resting"]) {
      const r = signs.ISLE_STATE4[id];
      ok("life", id === "resting" ? r.at === "meter" && !!r.mark : r.at === "band" && (id === "refused" ? r.line.why === true : typeof r.line === "string" && r.line.length > 4), `「${id}」のとき、島の上で何も言わない`);
    }
    ok("life", signs.ISLE_STATE4.offline.again === true && signs.ISLE_STATE4.refused.again === false, "つながらない人に「もう一度」が無い・待っても開かない人に「もう一度」を出す");
    const i = strip(src.isle);
    ok("life", i.includes("ISLE_STATE4[isleState4({ read: !!view, why, asking, restAt: view?.stamina.restAt })]") && i.includes("wait4.again ? (") && i.includes('typeof wait4.line === "string" ? wait4.line : whyLoad4('), "島の上の1行が、表を読まない");
    const mod = { exports: {} };
    const { HUD4_BUTTONS, HUD4_LABEL, hudButtonTop4, hudVars4 } = await im(join(V4, "hud4.ts"), "");
    const deps = { react: React, "react/jsx-runtime": req("react/jsx-runtime"), "../hud4": { HUD4_BUTTONS, HUD4_LABEL, hudButtonTop4, hudVars4 }, "../ui/state": { Meter4: ({ n, need }) => React.createElement("i", null, `${n}/${need}`) }, "../ui/press4": { usePress4: () => ({}) }, "../signs4": signs };
    new Function("require", "module", "exports", js(src.hud, true))((k) => (k.endsWith(".css") ? {} : deps[k]), mod, mod.exports);
    const draw = (restAt) => renderToStaticMarkup(React.createElement(mod.exports.default, { view: { stamina: { v: 12, max: 30, nextAt: null, restAt } }, hidden: false, near: true, dot: false, menuOpen: false, onButton() {}, onStamina() {} }));
    ok("life", /<b class="h4-st-rest"[^>]*>休憩中<\/b>/.test(draw(5)) && draw(5).includes("12 / 30。休憩中。"), "休んでいるあいだ、スタミナの札に「休憩中」が出ない・読み上げない");
    ok("life", !draw(null).includes("休憩中") && !draw(undefined).includes("休憩中"), "休んでいないのに「休憩中」と出る");
  }

  /* 4. arrow */
  for (const k of ["talk", "chat", "memory", "full", "sheet", "moment", "depart"]) ok("arrow", RULE4[k]?.hud === false, `「${k}」が前にあるあいだも、行き先を出す`);
  for (const k of ["step", "far", "arrive", "gain"]) ok("arrow", RULE4[k]?.hud === true, `「${k}」のあいだ、行き先を消す`);
  ok("arrow", /scene\.current\?\.hud\(may\.hud\);\s*\}, \[may\.hud, tick\]\);/.test(strip(src.isle)), "島の画面が、行き先を出してよいかを描き手へ渡さない（描き手が作り直されたときも）");
  {
    const sc = strip(src.scene);
    const at = sc.indexOf("function drawRoute(");
    const head = sc.slice(at, sc.indexOf("return;", at));
    ok("arrow", head.includes("if (!route || !hudOn ||") && head.includes("routeDots.visible = false;") && head.includes("routeArrow.visible = false;") && head.includes("pin && hudOn &&"), "描き手の足あと・矢印・印のどれかが、出してよいかを見ない");
    ok("arrow", /hud\(on\) \{\s*hudOn = on;/.test(sc), "描き手が、出してよいかを受けない");
  }
  return bad;
}

const show = (bad) => LEGS.flatMap((l) => bad[l].map((w) => console.log(`✕  ${l}: ${w}`))).length;
const want = process.env.BREAK;
if (want) {
  const c = CONTROLS.find((x) => x[0] === want);
  if (!c) process.exit(2);
  process.exit(show(await check(c)) ? 1 : 0);
}
let fail = show(await check(null));
if (!fail) console.log(`ok  ${LEGS.join("・")}`);
for (const c of CONTROLS) {
  const b = await check(c);
  const red = LEGS.filter((l) => b[l].length);
  const hit = red.length === 1 && red[0] === c[1];
  if (!hit) fail++;
  console.log(`${hit ? "ok" : "✕"}  対照 ${c[0]} → 落ちた足: ${red.join("・") || "無し"}（狙いは ${c[1]}）`);
}
process.exit(fail ? 1 : 0);
