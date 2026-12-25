/**
 * **レベルが上がった祝い・受け取りの字に、英字の鍵が1つも出ないか。**（VU-8・VU-45・VU-65）
 *
 *     node functions/selftest/game_v4_celebrate_selftest.mjs
 *     BREAK=rawkey node functions/selftest/game_v4_celebrate_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-18 の付箋）: 島民レベルが上がったカードに、使えるようになった機能の鍵（`book`・`wear` など）が
 * そのまま字で出た。名前の表は 2026-12-19 に入ったが、表に無い鍵はまだそのまま出る形だった（口だけ新しいあいだ）。
 *
 * やり方: 本物の口（`view4`）が返す表で、**全部の島民レベル**（始めたばかりから、いまの表のいちばん先の、さらに先まで。
 * 選ぶ趣味は2通り）と、**全部の趣味の全部のレベル**を1つずつ上げ、画面の返事（`screens/reply4.ts` の `replyOf4`）と
 * 島民レベルの画面（`screens/Level4.tsx` を本当に描いた字）を集める。ほかの受け取り（章のお礼・デイリー依頼・使った
 * アプリ・趣味の経験値・市場）も同じ関所に通す。
 *  - CB-resident 島民レベルの祝いの全部の行。開く趣味・機能・スタミナ・コインの行が、口の表と同じ数だけ在る
 *  - CB-hobby    趣味のレベルの祝いの全部の行
 *  - CB-got      ほかの受け取りの字
 *  - CB-screen   島民レベルの画面の字（全部の段）
 *  - CB-newer    口だけ新しくて、画面の知らない機能・趣味が来たとき、鍵を出さずに行を出さない（画面も落ちない）
 *  - CB-art      祝いのカードの絵のファイルが在る
 */

import {existsSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {REPO, blind, build, load, runAll} from "./game_harness.mjs";

let world;
try {
  ({world} = await import("../../tools/game/sound/load.mjs"));
} catch (e) {
  blind(`画面の側を読む道具が無い（cd site && npm ci）: ${String(e).slice(0, 120)}`);
}
build();
const V4 = join(REPO, "site/components/game/v4");
const need = createRequire(join(REPO, "site/package.json"));
const REACT = Object.fromEntries(["react", "react/jsx-runtime", "react-dom", "next/link", "next/image"].map((n) => {
  try {
    return [n, need(n)];
  } catch (e) {
    return blind(`${n} が無い（cd site && npm ci）`);
  }
}));
/* 板は `createPortal` で body に出す。ここではその場に描く */
REACT["react-dom"] = {...REACT["react-dom"], createPortal: (c) => c, flushSync: (f) => f()};
const server = need("react-dom/server");
const {createElement} = need("react");

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const ME = "uidCELEBRATECELEBRATECELEBRA";
const clone = (v) => JSON.parse(JSON.stringify(v));

/**
 * 出してよい英字の並び。**ここに無い英字は、鍵の漏れとして落とす。** 名前に本当に入っている字だけを書く
 */
const NAMES = /YouTube|LINE|FlixBus/g;
/** 見せてはいけない字: 英字2文字以上・`d:` の形の鍵・空の値 */
const LEAK = /[A-Za-z]{2,}|\b[a-z]:[a-z]|\[object|NaN/;
const leakOf = (text, names) => {
  let t = String(text);
  for (const n of names) t = t.split(n).join("");
  return LEAK.exec(t.replace(NAMES, ""))?.[0] ?? null;
};

/** 画面の側が使う、ブラウザのふり（読むだけ。時計は進めない） */
function browser() {
  const on = {addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true};
  const el = () => ({style: {}, setAttribute() {}, appendChild() {}, remove() {}, getContext: () => null, ...on});
  const store = {getItem: () => null, setItem() {}, removeItem() {}};
  const document = {...on, body: el(), documentElement: el(), head: el(), createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, visibilityState: "visible", hidden: false};
  const window = {...on, document, localStorage: store, sessionStorage: store, innerWidth: 390, innerHeight: 844, matchMedia: () => ({...on, matches: true}), location: new URL("http://127.0.0.1/"), navigator: {userAgent: ""}, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}};
  return {window, document, localStorage: store, sessionStorage: store, navigator: window.navigator, location: window.location, matchMedia: window.matchMedia, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, Image: class {}, Event: class {}, CustomEvent: class {}, Intl, encodeURIComponent, URL, process, Date, fetch: async () => ({ok: false})};
}

/**
 * 細工を当てた一式を読む。
 * @param {object} patches `画面の側の道（v4 から）` → [元の字, 置き換え]
 * @return {object} 一式
 */
function envOf(patches) {
  const texts = Object.fromEntries(Object.entries(patches).map(([k, v]) => [join(V4, k), v]));
  const edit = (file, src) => (texts[file] ?? []).reduce((s, [a, b]) => (s.split(a).length === 2 ? s.replace(a, () => b) : blind(`対照の当て先が1つでない: ${a}`)), src);
  const holder = {};
  const L = world({globals: browser(), stub: REACT, edit});
  const at = (p) => L(join(V4, p));
  return {
    en: load("game/v4/engine", {holder}), reg: load("game/v4/parts", {holder}).REG4, K: load("game/v4/k.gen", {holder}).K,
    reply: at("screens/reply4.ts").replyOf4, Level4: at("screens/Level4.tsx").Level4 ?? at("screens/Level4.tsx").default,
    CHAPTERS: at("story/script.ts").CHAPTERS, APPS: L(join(REPO, "site/content/apps.ts")).APPS, NOTHING: at("why4.ts"),
  };
}

const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];
const ctx = {uid: ME, now: T0, world: {island: "balkans", landmarks: 1}, seed: 7, op: "", place: "live", ads: false};

/** 島民経験値と趣味の経験値を決めた人の、口の答え */
function viewOf(env, {resident = 0, xp = {}, by = "gourmet"}) {
  const s = env.en.blank4(ME, T0);
  s.hobbies = Object.fromEntries(HOBBIES.map((h) => [h, {at: T0, by: h === by ? "choice" : "level"}]));
  s.intro = {done: Object.fromEntries(env.K["K-77"].map((x) => [x.ev, T0])), seen: {}};
  s.residentXp = resident;
  s.xp = xp;
  return clone(env.en.view4(clone(s), ctx, env.reg));
}
/** いちばん先のレベル（表の全部の段と、その先の「開くものの無い段」まで） */
const TOP = 45;
const linesOf = (said) => [
  ...said.notices.map((n) => n.text),
  ...said.gains.flatMap((g) => [g.title, ...g.rows.flatMap((r) => [r.label, r.note ?? ""])]),
];

const memo = new WeakMap();
/** 全部の段の祝いを1度だけ作る */
function residentAll(env) {
  if (memo.has(env)) return memo.get(env);
  const out = [];
  for (const by of ["gourmet", "photo"]) {
    const next = viewOf(env, {resident: 5e6, by});
    for (const row of next.levels.filter((r) => r.level > 1 && r.level <= TOP)) {
      out.push({by, row, next, said: env.reply(null, next, {progress: {levels: [row.level], unlocked: row.hobbies, daily: [], coins: row.coins, xp: 0}})});
    }
  }
  memo.set(env, out);
  return out;
}

const checks = [
  {name: "CB-resident", run: (env) => {
    const all = residentAll(env);
    if (all.length < 60) return `段が ${all.length} しか無い`;
    let features = 0;
    for (const {row, said, by} of all) {
      const bad = linesOf(said).map((t) => leakOf(t, [])).find(Boolean);
      if (bad) return `レベル${row.level}（${by}）に「${bad}」`;
      const want = row.hobbies.length + row.features.length + (row.stamina.to > row.stamina.from ? 1 : 0) + (row.coins ? 1 : 0);
      if (said.gains.length !== 1 || said.gains[0].rows.length !== want) return `レベル${row.level}の行が ${said.gains[0]?.rows.length}（${want} のはず）`;
      if (said.gains[0].rows.some((r) => !r.label || !/[ぁ-んァ-ヶ一-龠]/.test(r.label))) return `レベル${row.level}に、日本語でない行`;
      features += row.features.length;
    }
    return features >= 10 || `機能の行が ${features} しか無い`;
  }},
  {name: "CB-hobby", run: (env) => {
    const cum = env.K["K-51"].cum;
    let n = 0;
    for (const h of HOBBIES) {
      for (let lv = 2; lv <= cum.length; lv++) {
        const prev = viewOf(env, {resident: 1e6, xp: {[h]: cum[lv - 2]}});
        const next = viewOf(env, {resident: 1e6, xp: {[h]: cum[lv - 1]}});
        const said = env.reply(prev, next, {});
        if (said.gains.length !== 1) return `${h} のレベル${lv}の祝いが ${said.gains.length} 枚`;
        for (const t of linesOf(said)) {
          const bad = leakOf(t, []);
          if (bad) return `${h} のレベル${lv}に「${bad}」（${t}）`;
        }
        n += said.gains[0].rows.length;
      }
    }
    return n > 30 || `増えたものの行が ${n} しか無い`;
  }},
  {name: "CB-got", run: (env) => {
    const next = viewOf(env, {resident: 1e6});
    const say = (got) => linesOf(env.reply(null, next, got));
    const none = {levels: [], unlocked: [], daily: [], coins: 0, xp: 0};
    const apps = env.APPS.map((a) => a.name);
    const lines = [
      ...Object.keys(env.CHAPTERS).flatMap((id) => say({progress: {...none, chapter: {id, coins: 100, xp: 5}}})),
      ...say({progress: {...none, chapter: {id: "c99", coins: 1, xp: 1}}}),
      ...say({progress: {...none, daily: (next.daily?.tasks ?? []).map((t) => t.id)}}),
      ...env.APPS.flatMap((a) => say({used: {app: a.slug}})), ...say({used: {app: "no-such-app"}}),
      ...say({xp: Object.fromEntries(HOBBIES.map((h) => [h, 12]))}),
      ...HOBBIES.flatMap((h) => say({progress: {...none, unlocked: [h]}})),
      ...["list", "cancel", "claim", "buy"].flatMap((did) => say({market: {did, n: 2, want: 3}})),
    ];
    const bad = lines.map((t) => [leakOf(t, apps), t]).find(([x]) => x);
    if (bad) return `「${bad[0]}」（${bad[1]}）`;
    return lines.length > 40 || `受け取りの字が ${lines.length} しか無い`;
  }},
  {name: "CB-screen", run: (env) => {
    for (const {next, row} of residentAll(env)) {
      const html = server.renderToStaticMarkup(createElement(env.Level4, {view: next, at: row.level, onBack() {}, onNow() {}, now: {text: "", key: null}, opened: async () => null}));
      const text = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
      const said = [...html.matchAll(/ (?:aria-label|alt|title)="([^"]*)"/g)].map((m) => m[1]);
      const bad = [text, ...said].map((t) => leakOf(t.replace(/&[a-z]+;/g, ""), [])).find(Boolean);
      if (bad) return `レベル${row.level}の画面に「${bad}」`;
      if (!text.includes(`島民レベル`) || !text.includes(String(row.level))) return `レベル${row.level}の画面が描けていない`;
    }
    return true;
  }},
  {name: "CB-newer", run: (env) => {
    const next = viewOf(env, {resident: 1e6});
    const row = next.levels.find((r) => r.level === 5);
    row.features = ["night-market", ...row.features];
    row.hobbies = ["fishing", ...row.hobbies];
    const said = env.reply(null, next, {xp: {fishing: 3}, progress: {levels: [5], unlocked: ["fishing", "sewing"], daily: [], coins: 0, xp: 0}});
    const bad = linesOf(said).map((t) => leakOf(t, [])).find(Boolean);
    if (bad) return `祝いに「${bad}」`;
    const html = server.renderToStaticMarkup(createElement(env.Level4, {view: next, at: 5, onBack() {}, onNow() {}, now: {text: "", key: null}, opened: async () => null}));
    const seen = leakOf(html.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, ""), []);
    return seen ? `画面に「${seen}」` : true;
  }},
  {name: "CB-art", run: (env) => {
    for (const {row, said} of residentAll(env)) {
      for (const r of said.gains[0].rows) {
        if (!r.art) return `レベル${row.level}の「${r.label}」に絵が無い`;
        if (r.art.startsWith("data:")) continue;
        if (!existsSync(join(REPO, "site/public", r.art.split("?")[0]))) return `レベル${row.level}の絵 ${r.art} が無い`;
      }
    }
    return true;
  }},
];

const breaks = {
  rawkey: {why: "機能の鍵をそのまま字に出す（前の形）", patches: {"screens/reply4.ts": [["label: f.name });", "label: f.id });"]]}, red: ["CB-resident", "CB-newer"]},
  rawscreen: {why: "島民レベルの画面が、機能の鍵を出す", patches: {"screens/Level4.tsx": [["<b>{f.name}</b>", "<b>{f.id}</b>"]]}, red: ["CB-screen", "CB-newer"]},
  lost: {why: "使えるようになった機能の行を落とす", patches: {"screens/reply4.ts": [["of featuresOf4(row?.features))", "of featuresOf4([]))"]]}, red: ["CB-resident"]},
  newer: {why: "画面の知らない趣味を、そのまま言う", patches: {"screens/reply4.ts": [["Object.hasOwn(HOBBY_NAME4, h);", "!!h;"]]}, red: ["CB-newer"]},
  hobbykey: {why: "趣味のレベルの祝いで、レシピの鍵を出す", patches: {"screens/hobby/hobby4.ts": [["label: nameOfKey4(`d:${g.id}`, \"新しいレシピ\")", "label: `d:${g.id}`"]]}, red: ["CB-hobby"]},
  appkey: {why: "知らないアプリの鍵を出す", patches: {"screens/reply4.ts": [["?.name ?? \"アプリ\"", "?.name ?? g.app"]]}, red: ["CB-got"]},
};

await runAll({title: "祝いと受け取りの字", checks, breaks, envOf, mustPass: checks.length});
