/**
 * **依頼の文が、語の途中で折れない**（「お風／呂に入れる」「仕上げ／る」）。頼みを言う所の全部 × 対象の全部 × 幅360・390 を、
 * 本物の部品と css でブラウザに描き、行の変わり目が語の中に来た所を数える。
 *
 *     node site/selftest/gamev4_askwrap_selftest.mjs
 *     BREAK=ask node site/selftest/gamev4_askwrap_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *     SHOT=/tmp/ask.png node site/selftest/gamev4_askwrap_selftest.mjs   # 並べて撮る
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * | 足 | 描く物 |
 * | --- | --- |
 * | daily | デイリー依頼のカード（頼む人の一言・することの文・行き方のボタンつき） |
 * | board | 名所の板・施設の板の、効くものの文 |
 * | now | 島民レベルの画面の「いまやること」 |
 * | band | 物語の帯 |
 * | notice | 達成の知らせ |
 * | tired | スタミナが足りないときの「（料理）を食べる」 |
 *
 * 頼みを言う所は、どれも部品 `Ph4`（`ui/phrase4.tsx`）で出す。折れてよい所は、ここの表（`WORD`・名前の切れ目）で決める。部品が入れた切れ目をそのまま信じると、切れ目の付け間違いを見つけられない。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loader } from "./tsload.mjs";
import { faces4, FONT4, READY4 } from "./faces4.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const FN = join(SITE, "..", "functions", "src", "game", "v4");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
};
const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");
let React, server;
try {
  req("typescript");
  React = req("react");
  server = req("react-dom/server");
} catch (e) {
  stop(`site の依存が無い（${e.message}）。site で npm ci`);
}
const CSS = ["app/css/tokens.css", "components/game/game.css", ...["isle4.css", "ui/ui4.css", "screens/screens4.css", "screens/hobby/hobby4.css", "screens/place/facility4.css", "story/story4.css"].map((f) => `components/game/v4/${f}`)].map((f) => join(SITE, f));
const h = React.createElement;

/** 途中で折ってはいけない語。名前は別に見る */
const WORD =
  /拾う|揺する|掘る|受け取る|作る|食べる|食べに|撮る|仕上げる|なでる|ごはん|あげる|お風呂|入れる|遊ぶ|練習|散歩|行く|旅に|出る|できた|できたら|売る|動画|写真|荷物|達成|揺すって|みようよ|掘りごろ|土産話|待っとる|今日|気分|行ってみて|撮ってきて|ほしい|仕上げて|なでて|ほしそう|おなか|すいた|みたい|さっぱり|させて|遊びたが|見てみたい|見ている|拾ってきて|くれる|そろそろ|タカシ|\d+(?:こ|つ|回|本|皿|枚)/g;
/** 行の頭に来てはいけない字（助詞・小さいかな・のばし棒・閉じる記号）。「の」「が」などで始まる語は、頼みの文には無い */
const HEAD = /^[をにとへのがはでもゃゅょっァィゥェォャュョッー、。？）・]/;
/** 名前の、折ってよい切れ目は `wrapName4` のもの（名前の側は `gamev4_names_selftest.mjs` が見る） */

/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* 語の切り出しが分けた「お風｜呂」「大｜階段」を、つながない */
  ["glue", ["daily", "band"], "ui/phrase4.tsx", "if (c < t.length && glued(", "if (c < 0 && glued("],
  ["phrase", ["daily", "board", "now", "band", "notice"], "ui/phrase4.tsx", 'className={[...p].length <= LONG ? "u4-ph" : undefined}', 'className={undefined}'],
];

/** 頼みの全部（すること × 対象）。[すること, 鍵, 口の依頼] */
function asksOf(load) {
  const { SAY4, COUNT4 } = load(join(V4, "say4.ts"));
  const { CITIES4, CITY_FOODS4 } = load(join(FN, "content4.ts"));
  const { RECIPES4 } = load(join(FN, "cook.ts"));
  const { QUIZ_DISHES4 } = load(join(FN, "quiz.gen.ts"));
  const { PLOTS, PETS } = load(join(SITE, "content", "game.ts"));
  const ks = (p, rows) => rows.map((r) => `${p}:${r.id ?? r.slug}`);
  const food = Object.keys(COUNT4).map((x) => `m:${x}`), city = ks("t", CITIES4), dish = ks("d", RECIPES4), eat = ks("o", QUIZ_DISHES4), site = ks("l", PLOTS), pet = ks("p", PETS);
  const of = {
    pick: food, shake: food, dig: food, trip: city, go: city, home: city, cook: dish, dish, eat: dish, dine: eat, photo: site,
    edit: [...eat, ...site], put: [...eat, ...site], take: [...eat, ...site], sell: [...ks("v", QUIZ_DISHES4), ...ks("f", PLOTS), ...ks("m", CITY_FOODS4)],
    pet, feed: pet, bath: pet, play: pet, trick: pet, walk: pet,
  };
  const lost = Object.keys(SAY4).filter((d) => !of[d]?.length);
  if (lost.length) stop(`対象の並びが無い種類: ${lost.join("・")}`);
  return Object.entries(of).flatMap(([as, keys]) => keys.map((on) => ({ as, on })));
}

/** 足ごとの1枚（同じ足の文を縦に全部並べる） */
function scenes(load) {
  const { askText4, nameOfKey4 } = load(join(V4, "name4.ts"));
  const { shortName4 } = load(join(V4, "say4.ts"));
  const { DAILY_DO4 } = load(join(V4, "screens/table4.ts"));
  const { WORDS4, wrapName4 } = load(join(V4, "ui/wrap4.ts"));
  const { Ph4 } = load(join(V4, "ui/phrase4.tsx"));
  const Daily4 = load(join(V4, "screens/Daily4.tsx")).default;
  const { RECIPES4 } = load(join(FN, "cook.ts"));
  const html = (n) => server.renderToStaticMarkup(n);
  const none = async () => ({ ok: true });
  const asks = asksOf(load);
  /** 口の依頼の形に直す */
  const task = ({ as, on }, i, need) => {
    const [type, more] = ["pick", "shake", "dig"].includes(as) ? ["gather", { verb: as }] : ["pet", "feed", "bath", "play", "trick", "walk"].includes(as) ? ["pet", { care: as }] : [as, {}];
    return { id: `t${i}`, type, on, target: null, n: 0, need, done: false, ...more };
  };
  const tasks = asks.filter((a) => DAILY_DO4.includes(a.as)).flatMap((a, i) => (["pick", "shake", "dig"].includes(a.as) ? [task(a, i, 1), task(a, `${i}n`, 4)] : [task(a, i, 1)]));
  const view = {
    day: "2026-12-23", coins: 0, resident: { level: 9 }, hobbies: [], stamina: { v: 1, max: 1 }, story: null, gather: { points: [], have: {} }, bag: { items: [] },
    travel: { cities: [], trips: [], slots: 1, names: { foods: {} } }, cook: { stoves: 1, recipes: RECIPES4.map((r) => ({ id: r.id ?? r.slug, level: 1, uses: { olive: 2 }, can: 0 })), shelf: [], row: [] },
    daily: { day: "2026-12-23", reward: { coins: 25, xp: 40 }, tasks },
  };
  const texts = [...new Set(asks.flatMap(({ as, on }) => [askText4({ type: "", on }, { as }), askText4({ type: "", on }, { as, short: true }), askText4({ type: "", on }, { as, n: 2 })]))];
  const names = [...new Set(asks.flatMap(({ on }) => [nameOfKey4(on), shortName4(nameOfKey4(on))]))].sort((a, b) => b.length - a.length).map((n) => [n, [...new Set([wrapName4(n), n.replace(WORDS4, "$1\u200b")].flatMap((x) => [...x.matchAll(/\u200b/g)].map((m, i) => m.index - i)))]]);
  /** 持ち物にある料理（スタミナが足りないときのボタンが言うもの） */
  const eats = asks.filter((a) => a.as === "eat").map(({ on }) => askText4({ type: "", on }, { as: "eat", short: true }));
  const pic = (n) => h("img", { alt: "", width: n, height: n });
  const list = (f, of = texts) => html(h("div", null, of.map((t, i) => h(React.Fragment, { key: i }, f(t)))));
  const boards = {
    daily: html(h(Daily4, { view, onBack() {}, opened: none, onRoute() {} })),
    board: `<div class="u4-full">${list((t) => h("ul", { className: "hb5-needs" }, h("li", null, pic(30), h("span", null, h(Ph4, { t })))))}<ul class="hb5-plots">${list((t) => h("li", null, h("button", { className: "hb5-plot" }, pic(56), h("span", { className: "hb5-plot-main" }, h("span", { className: "hb5-best" }, pic(22), h("span", null, h(Ph4, { t })))), h("svg", { className: "hb5-plot-more", width: 18, height: 18 }))))}</ul></div>`,
    now: `<div class="u4-full" data-screen="level">${list((t) => h("div", { className: "lv5-now", style: { position: "static" } }, h("p", { className: "lv5-next" }, pic(40), h("span", null, h(Ph4, { t })))))}</div>`,
    band: `<div class="p4 gi-play">${list((t) => h("button", { className: "play-band st4-band", "data-open": "1", style: { position: "relative", margin: "4px 0", height: "auto", left: "auto", right: "auto", marginLeft: 80, width: "calc(100% - 160px)" } }, pic(34), h("span", { className: "st4-band-col" }, h("p", null, h(Ph4, { t }))))).replaceAll("&quot;", '"')}</div>`,
    notice: `<div>${list((t) => h("div", { className: "u4-notice is-done", style: { position: "static", maxWidth: "calc(100% - 24px)" } }, pic(40), h("span", null, h(Ph4, { t: `${t}　達成` }))))}</div>`,
    tired: `<div class="u4-full pl4">${list((t) => h("span", { className: "pl4-tired" }, h("button", { className: "u4-btn" }, h(Ph4, { t })), h("button", { className: "u4-btn is-sub" }, "休む場所への道")), eats)}</div>`,
  };
  const pages = [];
  for (const [leg, b] of Object.entries(boards)) for (const w of [360, 390]) pages.push([leg, w, b]);
  return { pages, names, n: { asks: asks.length, texts: texts.length, tasks: tasks.length } };
}

/** 1枚の中で、行の変わり目を数える（ブラウザの中で動く） */
function measure(doc, leg, names, word, head) {
  const SEL = { daily: ".dl5-line, .dl5-what > span", board: ".hb5-needs li > span, .hb5-best", now: ".lv5-next > span", band: ".st4-band-col > p", notice: ".u4-notice > span", tired: ".u4-btn" }[leg];
  const bad = [];
  let seen = 0, rows = 0;
  for (const box of doc.querySelectorAll(SEL)) {
    const cs = [];
    const w = doc.createTreeWalker(box, 4);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement.closest("small, .dl5-line > b")) continue;
      for (let i = 0; i < n.data.length; i++) {
        if (n.data[i] === "\u200b") continue;
        const r = doc.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + 1);
        const q = [...r.getClientRects()].at(-1);
        if (q) cs.push([n.data[i], q.top, q.height, q.right]);
      }
    }
    const text = cs.map((c) => c[0]).join("");
    if (!text) continue;
    seen++;
    /* 塊が箱より長いと、折れずに端で切れる */
    if (Math.max(...cs.map((c) => c[3])) > box.getBoundingClientRect().right + 1) bad.push(`はみ出す: ${text}`);
    const inside = new Map();
    for (const m of text.matchAll(new RegExp(word, "g"))) for (let i = m.index + 1; i < m.index + m[0].length; i++) inside.set(i, m[0]);
    const nm = names.find(([n]) => text.includes(n));
    if (nm) for (let i = 1, at = text.indexOf(nm[0]); i < nm[0].length; i++) if (!nm[1].includes(i)) inside.set(at + i, nm[0]); else inside.delete(at + i);
    for (let i = 1; i < cs.length; i++) {
      if (cs[i][1] < cs[i - 1][1] + cs[i][2] * 0.6) continue;
      rows++;
      const cut = `${text.slice(0, i)}／${text.slice(i)}`;
      if (inside.has(i)) bad.push(cut);
      else if (new RegExp(head).test(text.slice(i)) && !(nm && nm[1].includes(i - text.indexOf(nm[0])))) bad.push(cut);
    }
  }
  return { bad, seen, rows };
}

function run(swap, shot) {
  globalThis.document ??= { body: {} };
  const { pages, names, n } = scenes(loader(swap));
  const css = CSS.map((f) => readFileSync(f, "utf8").replace(/@import[^;]+;/g, "")).join("\n");
  const work = mkdtempSync(join(tmpdir(), "askwrap-"));
  const page = join(work, "ask.html");
  const doc = (b) => `<!doctype html><meta charset=utf-8><style>${faces4(b)}${css}
*{box-sizing:border-box;animation:none!important}html,body{margin:0;height:auto;overflow:visible;font:700 16px/1.6 ${FONT4}}ul{list-style:none;margin:0;padding:0}.u4-full{position:static;height:auto}</style>${b}`;
  const esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  writeFileSync(
    page,
    `<!doctype html><meta charset=utf-8><style>body{margin:8px;display:flex;gap:8px;align-items:flex-start}iframe{border:0;flex:none;background:#fff8e4}pre{display:none}</style>` +
      pages.map(([leg, w, b]) => `<iframe data-leg=${leg} width=${w} height=1600 srcdoc="${esc(doc(b))}"></iframe>`).join("") +
      `<pre id=out></pre><script>${READY4};const N=${JSON.stringify(names)},m=${measure};onload=async()=>{await ready4([...document.querySelectorAll("iframe")].map(f=>f.contentDocument));out.textContent=JSON.stringify([...document.querySelectorAll("iframe")].map(f=>m(f.contentDocument,f.dataset.leg,N,${JSON.stringify(WORD.source)},${JSON.stringify(HEAD.source)})))}</script>`,
  );
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, "u")}`, "--window-size=4700,1640", "--virtual-time-budget=6000"];
  try {
    if (shot) execFileSync(CHROME, [...args, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: "pipe", timeout: 120000 });
    const dom = execFileSync(CHROME, [...args, "--dump-dom", pathToFileURL(page).href], { stdio: "pipe", timeout: 120000, maxBuffer: 1e9 }).toString();
    const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
    if (!got) stop("ブラウザが測った数を返さない");
    return { n, legs: JSON.parse(got[1]).map((r, i) => ({ leg: pages[i][0], w: pages[i][1], ...r })) };
  } catch (e) {
    stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const swapOf = ([name, , file, from, to]) => {
  const src = readFileSync(join(V4, file), "utf8");
  if (src.split(from).length !== 2) stop(`対照 ${name} の外す字が1か所に無い`);
  return new Map([[join(V4, file), src.replace(from, () => to)]]);
};
const only = process.env.BREAK;
const one = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !one) stop(`BREAK=${only} は無い（${CONTROLS.map((c) => c[0]).join("・")}）`);
let ng = 0;
const { n, legs } = run(one ? swapOf(one) : new Map(), process.env.SHOT);
console.log(`# 依頼の文 ${n.asks} 組（字 ${n.texts} 通り・カード ${n.tasks} 枚）を、語の途中で折らない`);
for (const x of legs) {
  /* 折れた所が1つも無い足は、測れていない（幅 360 では、どの足にも2行の文がある。`tired` のボタンは、名前が長ければ縦に並ぶので1行で収まる） */
  if (x.w === 360 && x.leg !== "tired" && !x.rows) x.bad.push("行の変わり目が1つも無い（測れていない）");
  if (x.bad.length) ng++;
  console.log(`  ${x.bad.length ? "NG  " : "ok  "} ${x.leg} ${x.w}: ${x.seen} 本・行の変わり目 ${x.rows}${x.bad.length ? `・語の途中 ${x.bad.length}: ${[...new Set(x.bad)].slice(0, 6).join(" | ")}` : ""}`);
}
if (!only) {
  console.log("\n# 対照: 守りを外すと、その字を出す足が赤くなる");
  for (const c of CONTROLS) {
    const red = [...new Set(run(swapOf(c)).legs.filter((x) => x.bad.length).map((x) => x.leg))];
    const good = c[1].every((l) => red.includes(l)) && red.length === c[1].length;
    if (!good) ng++;
    console.log(`  ${good ? "ok  " : "NG  "} BREAK=${c[0]} → 落ちた足: ${red.join("・") || "なし"}（狙いは ${c[1].join("・")}）`);
  }
}
process.exit(ng ? 1 : 0);
