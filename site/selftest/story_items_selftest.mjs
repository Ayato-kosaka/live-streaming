/**
 * 中身の物語（決定の記録 0092・物語の仕様 VS-19 表4-0・VS-21・VS-24）の台本の差し込み口の自己テスト。
 *
 * 趣味の中身（レシピ・行き先・料理・名所・ペット）は、どれも物語で増える。手順の id はサーバー
 * （`functions/src/game/v4/itemsteps.ts`・`items.ts`）が決め、台詞と思い出の場面は台本担当が `script.ts` の `STEPS` に書き足す。
 * 台本がまだ無い手順は、画面の側（`site/components/game/v4/story/items.ts` の `stepOf`）が送るだけの手順に置き換える。
 *
 *  1. fallback  物語で増える中身の全部（`shelf.ts` の `allItemStories4`）の、どの手順も、画面の側で手順の台本が引けて、
 *               サーバーへ送れる（台本が無くても帯から進められる）。手順の種類が、サーバーの手順の頭と食い違わない
 *  2. orphan    台本にある中身の物語の手順は、その物語の手順の並びに在る（番号の付け違いで、黙って使われない台本を作らない）
 *  3. count     台本の足りない数（手順の台本・章の題）を、種類ごとに数えて出す。**ここでは落とさない**（足りない台本 0 の関所は
 *               `story_script_selftest.mjs` の items の足。中身の物語の台本は 2026-12-16 に全部写した）
 *
 * 画面の側（`script.ts`・`left.ts`・`items.ts`）は写しを tsc に通して読み、サーバーは `shelf.ts` から相対の読み込みを辿った一式を
 * 置き場の形のまま tsc に通して読む（`story_script_selftest.mjs` と同じ手）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `CONTROLS` が守りを1つずつ外した写しを組み、狙った足だけが落ちることを見る。`BREAK=<名前>` を渡すと、その写しだけで回して
 * 終了コード 1 を返す（手で赤を見るため）。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { emitFiles } from "./tsout.mjs";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
/** 口の時刻表（`timetable.ts`）が Node の `crypto` を使うので、その型も読む */
const NODE_TYPES = join(SITE, "node_modules", "@types");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
/* `say4.ts`（すること → 文の表）と、それが読む `terms4.ts`（用語の表）は1つ上の置き場に在る */
const FILES = ["script.ts", "left.ts", "items.ts", "../say4.ts", "../terms4.ts"];
const SRC = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(STORY_DIR, f), "utf8")]));
const SERVER_ENTRY = join(ROOT, "functions", "src", "game", "v4", "shelf.ts");

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, [ファイル, 元の字, 置き換える字] の並び] */
const CONTROLS = [
  /* 台本の無い思い出の場面を、送るだけの手順に置き換えない（帯が止まる）。台本は全部そろっているので、1つ外してから見る */
  ["fallback", "fallback", [
    ["items.ts", 'case "memory":\n      return { kind: "tap"', 'case "memory-":\n      return { kind: "tap"'],
    ["script.ts", '"memory:dish:papanasi.2":', '"memory:dish:papanasi.2x":'],
  ]],
  /* 番号の付け違いの台本（どの物語の手順の並びにも無い） */
  ["orphan", "orphan", [["script.ts", '"talk:bird.c1": {', '"talk:fred.recipe:hottarakashi-bread.99": { kind: "tap", act: "x", label: "x", taps: 1 },\n  "talk:bird.c1": {']]],
];
const LEGS = ["fallback", "orphan"];

/**
 * TS の一式をその場で tsc に通して読む。
 * @param {string} tag 置き場の名前
 * @param {Record<string, string>} files ファイル名 → 中身
 * @return {Promise<object>} export を合わせたもの
 */
async function compile(tag, files) {
  const dir = mkdtempSync(join(tmpdir(), `items-${tag}-`));
  const names = Object.keys(files);
  for (const f of names) writeFileSync(join(dir, basename(f)), files[f].replace(/from "\.{1,2}\/([\w.]+)"/g, 'from "./$1.js"'));
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (tag !== "clean") emitFiles(names.map((f) => join(dir, basename(f))));
  else execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, ...names.map((f) => join(dir, basename(f)))],
    { stdio: "inherit" },
  );
  const m = {};
  for (const f of names) Object.assign(m, await import(pathToFileURL(join(dir, basename(f, ".ts") + ".js")).href));
  return m;
}

/**
 * 入口のファイルから相対の読み込みを辿った一式を、置き場の形のまま tsc に通して読む（`story_script_selftest.mjs` と同じ手）。
 * @param {string} tag 置き場の名前
 * @param {string} entry 入口のファイル
 * @return {Promise<object>} 入口と、同じ置き場の `items.ts` の export を合わせたもの
 */
async function compileTree(tag, entry) {
  const dir = mkdtempSync(join(tmpdir(), `items-${tag}-`));
  const seen = new Map();
  const walk = (file) => {
    if (seen.has(file)) return;
    const src = readFileSync(file, "utf8");
    seen.set(file, src);
    for (const m of src.matchAll(/from "(\.{1,2}\/[\w./-]+)"/g)) {
      const next = resolve(dirname(file), `${m[1]}.ts`);
      if (!existsSync(next)) throw new Error(`読み込む先が無い: ${m[1]}（${relative(ROOT, file)}）`);
      walk(next);
    }
  };
  walk(entry);
  const top = [...seen.keys()].reduce((a, f) => {
    let d = a;
    while (!f.startsWith(d + sep)) d = dirname(d);
    return d;
  }, dirname(entry));
  const out = [];
  for (const [file, src] of seen) {
    const to = join(dir, relative(top, file));
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, src.replace(/from "(\.{1,2}\/[\w./-]+)"/g, 'from "$1.js"'));
    out.push(to);
  }
  execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--types", "node", "--typeRoots", NODE_TYPES, ...out], { stdio: "inherit" });
  const js = (f) => pathToFileURL(join(dir, relative(top, f)).replace(/\.ts$/, ".js")).href;
  return { ...(await import(js(join(dirname(entry), "items.ts")))), ...(await import(js(entry))) };
}

/** 画面の側の写しを組む。`ctl` は外す守り（null なら素のまま） */
async function build(ctl) {
  const files = {};
  for (const f of FILES) {
    let src = SRC[f];
    for (const [file, from, to] of ctl ? ctl[2] : []) {
      if (file !== f) continue;
      const n = src.split(from).length - 1;
      if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
      src = src.replace(from, to);
    }
    files[f] = src;
  }
  return compile(ctl ? ctl[0] : "clean", files);
}

const SERVER = await compileTree("server", SERVER_ENTRY);
const STORIES = SERVER.allItemStories4();
/** 章が渡す中身の物語の場面（第2話・第3話の中の `memory:trip:tirana.2` など）も、台本担当が書く手順 */
const STORY_SERVER = await compileTree("story", join(ROOT, "functions", "src", "game", "v4", "story.ts"));
const IN_CHAPTERS = STORY_SERVER.STORY.flatMap((c) => c.steps).filter((s) => SERVER.storyOfStep4(s) === null && /(?:^|[.:])(?:recipe|trip|dish|landmark|pet):/.test(s));
/** 手順の頭 → 画面の側で許す台本の種類（台本が無いときは送るだけの `tap`） */
const KINDS = { talk: ["talk", "tap"], memory: ["memory", "tap"], tap: ["tap"], wait: ["wait"], own: ["own"], reward: ["reward"], go: ["go"], quiz: ["quiz"] };

let CHECKS = 0;
function check(m) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    CHECKS++;
    if (!cond) bad[leg].push(what);
  };
  const all = new Map(STORIES.map((id) => [id, SERVER.itemSteps4(id)]));
  /* 1. fallback */
  for (const [id, steps] of all) {
    ok("fallback", steps.length > 0, `${id} に手順が無い`);
    for (const st of steps) {
      const s = m.stepOf(st);
      const head = st.slice(0, st.indexOf(":"));
      ok("fallback", !!s && m.sends(s), `${id} の ${st} を画面が送れない`);
      if (s) ok("fallback", (KINDS[head] ?? []).includes(s.kind), `${id} の ${st} の台本の種類が ${s.kind}`);
    }
  }
  for (const st of IN_CHAPTERS) ok("fallback", !!m.stepOf(st) && m.sends(m.stepOf(st)), `章の中の ${st} を画面が送れない`);
  /* 2. orphan */
  const used = new Set([...[...all.values()].flat(), ...IN_CHAPTERS]);
  for (const key of Object.keys(m.STEPS)) {
    const story = m.storyOfStep(key);
    if (!story || !all.has(story)) continue;
    ok("orphan", used.has(key), `台本の ${key} が、${story} の手順の並びに無い`);
  }
  return bad;
}

/** 台本の足りない数（落とさない） */
function count(m) {
  const rows = {};
  for (const id of STORIES) {
    const kind = id.split(":")[0];
    const r = (rows[kind] ??= { stories: 0, steps: 0, noScript: 0, noTitle: 0 });
    r.stories++;
    const steps = SERVER.itemSteps4(id).filter((s) => !s.startsWith("go:"));
    r.steps += steps.length;
    r.noScript += steps.filter((s) => !Object.hasOwn(m.STEPS, s)).length;
    if (!Object.hasOwn(m.CHAPTERS, id)) r.noTitle++;
  }
  const inCh = IN_CHAPTERS.filter((s) => !Object.hasOwn(m.STEPS, s));
  return { rows, inCh };
}

const show = (bad) => LEGS.filter((l) => bad[l].length);
const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only);
  if (!ctl) throw new Error(`対照 ${only} が無い`);
  const bad = check(await build(ctl));
  for (const l of LEGS) for (const w of bad[l]) console.log(`✕  ${l}: ${w}`);
  process.exit(1);
}

const clean = await build(null);
const bad = check(clean);
for (const l of LEGS) {
  if (bad[l].length) for (const w of bad[l].slice(0, 10)) console.log(`✕  ${l}: ${w}`);
  else console.log(`ok  ${l}`);
}
let hits = 0;
for (const ctl of CONTROLS) {
  const red = show(check(await build(ctl)));
  const hit = red.length === 1 && red[0] === ctl[1];
  if (hit) hits++;
  console.log(`[対照] BREAK=${ctl[0]} → ${hit ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${red.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
}
const { rows, inCh } = count(clean);
console.log("台本の足りない数（ここでは落とさない。関所は story_script_selftest の items の足。歩く手順はメインの章と共有なので数えない）");
for (const [kind, r] of Object.entries(rows)) {
  console.log(`  ${kind}: 物語 ${r.stories} 本・手順 ${r.steps} 個のうち台本なし ${r.noScript} 個・題なし ${r.noTitle} 本`);
}
console.log(`  章の中の場面: ${IN_CHAPTERS.length} 個のうち台本なし ${inCh.length} 個（${inCh.join("・") || "なし"}）`);
const fail = show(bad).length > 0 || hits !== CONTROLS.length;
console.log(`確かめ ${CHECKS} 本・足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本（狙いどおり落ちた ${hits} 本）`);
if (fail) {
  console.log("落ちた");
  process.exit(1);
}
console.log("中身の物語は、どの手順も帯から送れ、台本の手順の id が物語の手順の並びと合っている");
