/**
 * 島を歩く画面が、**切り替えの目印どおりに、いまの版の島か Ver.4 の島かを描く**ことと、**Ver.4 の島の板が
 * 1枚落ちても、ほかの板と島が描ける**ことの見張り（#1713・#1810 の A-2）。
 *
 *     node site/selftest/gamev4_island_selftest.mjs
 *     BREAK=closedv4 node site/selftest/gamev4_island_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 足（5本）
 *
 *  1. gate   分かれ道の表（`v4/gate4.ts` の `layerOf`）。目印が無い・`v3` のあいだ、テスターではない人と
 *            ログインしていない人はいまの版・運営とテスターは Ver.4。目印が `v4` なら全員 Ver.4、戻すと戻る。
 *            見本の口はいつもいまの版。答えが分からないあいだは、この端末で前に決めた方
 *            （前に決めたことが無ければいまの版）。口の答えは、口の関所の表（`functions/src/game/v4/serve.ts` の
 *            `routeOf`・`docs/island-api.md`）どおりに組んで渡す。口の側の関所は `functions/selftest/` の見張りが見る
 *  2. wire   島の枠（`GameLive.tsx`）は分かれ道（`PlayPick.tsx`）だけを取りにいき、Ver.4 の島（`v4/Isle4.tsx`）は
 *            分かれ道が Ver.4 と決めたときだけ、後から取りにいく（いまの版の人の束に入らない）。描き手（`scene.ts`）の
 *            Ver.4 の口（`v4`・`setSpots`）を使うのは Ver.4 の島だけ（いまの版の層は渡さない＝いまの島は変わらない）
 *  3. guard  Ver.4 の島の板（`…Bench`・`…Card`・`…Cards`・包む側の小さな板）が、1枚ずつ `<Guard name=… reset={v}>`
 *            の直下にある。板を開く鍵（`Board4`）の全部に、板がある
 *  4. quiet  物語の層（`slot4.ts` の `StoryLayer4`）は、物語の受け止め（`Quiet`）の中にだけ描く。受け止めは、投げたら
 *            何も描かず（島の上に壊れた1枚を出さない）、口の答えが替わったらもう一度描きにいく
 *  5. slot   物語の層の差し込み口は1か所（`slot4.ts` の `StoryLayer4` の1行）で、物語の層（`story/Layer4.tsx`）を差している。
 *            島の画面は、差し込み口が空でも描かずに進む形のまま（中身の確かめは `story_layer_selftest.mjs`）
 *
 * TS は**その場で tsc に通して**動かす（`gamev4_guard_selftest.mjs` と同じ手）。写しを置かない。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const GAME = join(SITE, "components", "game");
const V4 = join(GAME, "v4");
const read = (p) => readFileSync(p, "utf8");
const SRC = {
  "clock4.ts": read(join(V4, "clock4.ts")),
  "gate4.ts": read(join(V4, "gate4.ts")),
  "Quiet.tsx": read(join(V4, "Quiet.tsx")),
  "Isle4.tsx": read(join(V4, "Isle4.tsx")),
  "slot4.ts": read(join(V4, "slot4.ts")),
  "PlayPick.tsx": read(join(GAME, "PlayPick.tsx")),
  "GameLive.tsx": read(join(GAME, "GameLive.tsx")),
  "PlayLayer.tsx": read(join(GAME, "PlayLayer.tsx")),
  "scene.ts": read(join(GAME, "scene.ts")),
};
/** Ver.4 の島の板の下限（いまの数。減ったら、板を外したのか包みを外したのかを見る） */
const MIN_BOARDS = 13;

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["closedv4", "gate", "gate4.ts", 'closed: "v3"', 'closed: "v4"'],
  ["mock", "gate", "gate4.ts", '  if (i.mock) return "v3";\n', ""],
  ["guessold", "gate", "gate4.ts", "  return COVER_LAYER;\n}", '  return "v3";\n}'],
  ["signinold", "gate", "gate4.ts", 'closed: "v3" }', 'closed: "v3", signin: "v3" }'],
  ["hintfirst", "gate", "gate4.ts", "  const known = knownOf(i);\n  if (known) return known;\n", ""],
  ["waitall", "gate", "gate4.ts", "  return i.probe === null;\n", "  return true;\n"],
  ["guestfirst", "gate", "gate4.ts", "return i.open === null && !i.openMiss;", "return false;"],
  ["guestforever", "gate", "gate4.ts", "return i.open === null && !i.openMiss;", "return i.open === null;"],
  ["nowait", "wire", "PlayPick.tsx", "  if (waitOf(gate)) return null;\n", ""],
  ["eager", "wire", "PlayPick.tsx", 'const Isle4 = dynamic(() => import("./v4/Isle4"), { ssr: false });', 'import Isle4 from "./v4/Isle4";'],
  ["ungate", "wire", "PlayPick.tsx", 'if (layerOf(gate) === "v4") return <Isle4', "if (gate) return <Isle4"],
  ["bypass", "wire", "GameLive.tsx", 'dynamic(() => import("./PlayPick")', 'dynamic(() => import("./PlayLayer")'],
  ["unwrap", "guard", "Isle4.tsx",
    '          <Guard name="市場" reset={v}>\n            <MarketPlace4 view={v} busy={busy} send={send} api={boardApi} notice={pushNotice} onBack={closeSheet} />\n          </Guard>\n',
    "            <MarketPlace4 view={v} busy={busy} send={send} api={boardApi} notice={pushNotice} onBack={closeSheet} />\n"],
  ["bare", "quiet", "Isle4.tsx",
    "        <Quiet reset={view}>\n          <StoryLayer4 {...host} />\n        </Quiet>\n",
    "        <StoryLayer4 {...host} />\n"],
  ["loud", "quiet", "Quiet.tsx", "return this.state.down ? null : this.props.children;", 'return this.state.down ? "いま開けませんでした" : this.props.children;'],
  ["unplug", "slot", "slot4.ts", 'export { default as StoryLayer4 } from "./story/Layer4";', "export const StoryLayer4: ComponentType<StoryHost4> | null = null;"],
];
const LEGS = ["gate", "wire", "guard", "quiet", "slot"];

/* ---------------------------------------------------------------- 組み立て */

/** TS のファイルを tsc に通して読む（型の文句は数えない。組み立てられたものだけ読む） */
function compile(files) {
  const work = mkdtempSync(join(tmpdir(), "gv4isle-"));
  const out = join(work, "out");
  mkdirSync(join(work, "src"));
  for (const [name, src] of Object.entries(files)) writeFileSync(join(work, "src", name), src);
  symlinkSync(join(SITE, "node_modules"), join(work, "node_modules"));
  writeFileSync(
    join(work, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        lib: ["dom", "ES2022"],
        module: "commonjs",
        moduleResolution: "node",
        esModuleInterop: true,
        skipLibCheck: true,
        strict: true,
        jsx: "react-jsx",
        noEmitOnError: false,
        outDir: out,
        rootDir: join(work, "src"),
      },
      files: Object.keys(files).map((n) => join(work, "src", n)),
    }),
  );
  try {
    execFileSync(TSC, ["-p", join(work, "tsconfig.json")], { stdio: "pipe" });
  } catch {
    /* 型の文句はここでは数えない（`next build` と tsc が見る） */
  }
  const req = createRequire(join(work, "x.js"));
  const mods = {};
  try {
    for (const name of Object.keys(files)) mods[name] = req(join(out, name.replace(/\.tsx?$/, ".js")));
    mods.React = req("react");
  } catch (e) {
    rmSync(work, { recursive: true, force: true });
    stop(`組み立てて読めない: ${String(e?.message ?? e).split("\n")[0]}`);
  }
  return { mods, done: () => rmSync(work, { recursive: true, force: true }) };
}

/* ---------------------------------------------------------------- 1. gate */

/**
 * 口の関所の答え（`serve.ts` の `routeOf` と `http4.ts`。`docs/island-api.md` の表）。ログインしていない人は
 * 目印を読む前に `signin`、目印の前はテスターでなければ `closed`、`v4` は誰でも（`GAME_OPEN`）答える
 */
function answerOf(mode, who) {
  if (who === "out") return null;
  if (mode === null || mode === "v3") return who === "operator" || who === "tester" ? "ok" : "closed";
  if (mode === "v4") return "ok";
  if (mode === "check") return who === "operator" ? "ok" : "maintenance";
  return "maintenance";
}
/** 誰でも読む島の開きの `v4`（`functions/src/game/http.ts`。目印が `v4` のときだけ true） */
const openOf = (mode) => mode === "v4";

function gateLeg({ layerOf, knownOf, waitOf, COVER_LAYER }) {
  const bad = [];
  const want = (label, got, exp) => {
    if (got !== exp) bad.push(`${label}: ${got}（${exp} のはず）`);
  };
  const run = (mode, who, hint = null, mock = false) => {
    const signedIn = who !== "out";
    return layerOf({ mock, signedIn, probe: signedIn ? answerOf(mode, who) : null, open: signedIn ? null : openOf(mode), hint });
  };
  /* 目印の前（無い・v3）: テスターではない人とログインしていない人は、いまの版。前に Ver.4 を描いた端末でも */
  for (const mode of [null, "v3"]) {
    for (const hint of [null, "v3", "v4"]) {
      want(`目印 ${mode} のテスターではない人（印 ${hint}）`, run(mode, "viewer", hint), "v3");
      want(`目印 ${mode} のログインしていない人（印 ${hint}）`, run(mode, "out", hint), "v3");
      want(`目印 ${mode} のテスター（印 ${hint}）`, run(mode, "tester", hint), "v4");
      want(`目印 ${mode} の運営（印 ${hint}）`, run(mode, "operator", hint), "v4");
    }
  }
  /* 目印が v4: 全員 Ver.4（配らずに） */
  for (const who of ["viewer", "out", "tester", "operator"]) want(`目印 v4 の ${who}`, run("v4", who), "v4");
  /* 戻すと戻る（v4 を描いた端末の印が残っていても） */
  want("目印を v3 に戻したテスターではない人", run("v3", "viewer", "v4"), "v3");
  want("目印を v3 に戻したログインしていない人", run("v3", "out", "v4"), "v3");
  /* 見本の口はいつもいまの版 */
  for (const mode of [null, "v4"]) for (const who of ["viewer", "out", "operator"]) want(`見本の口（${mode}・${who}）`, run(mode, who, "v4", true), "v3");
  /* 答えが分からないあいだ（ログインの途中・届かない・保守中・合言葉が取れない）は、端末の印が在っても無くても、表紙の止まった1枚に
     焼いてある島（`COVER_LAYER`。違う島を描くと、表紙の1枚と入れ替わって見える。2026-12-23）。全員が替わったあとも既定がいまの版の
     ままで、電波の谷で降りた人に前の島が出た */
  want("表紙の1枚に焼いてある島", COVER_LAYER, "v4");
  for (const hint of [null, "v3", "v4"]) {
    want(`ログインの途中・印 ${hint}`, layerOf({ signedIn: undefined, probe: null, open: null, hint }), COVER_LAYER);
    for (const why of ["down", "maintenance", "limit", "signin"]) {
      want(`${why}・印 ${hint}`, layerOf({ signedIn: true, probe: why, open: null, hint }), COVER_LAYER);
    }
    want(`島の開きが届かない・印 ${hint}`, layerOf({ signedIn: false, probe: null, open: null, openMiss: true, hint }), COVER_LAYER);
  }
  want("島の開きをまだ読んでいない・印なし", layerOf({ signedIn: false, probe: null, open: null, hint: null }), COVER_LAYER);
  /* 合言葉が取れない（signin）は目印を言い当てない（端末の印を消さない・出ている島を替えない） */
  for (const hint of ["v4", null]) want(`合言葉が取れないときは印を書かない（印 ${hint}）`, knownOf({ signedIn: true, probe: "signin", open: null, hint }), null);
  /* 端末に残す印は、目印を言い当てたときだけ */
  want("保守中は印を書かない", knownOf({ signedIn: true, probe: "maintenance", open: null, hint: null }), null);
  want("見本の口は印を書かない", knownOf({ mock: true, signedIn: true, probe: "ok", open: null, hint: null }), null);
  /* 前に決めたことの無い端末で答えを待つあいだは、どちらも描かない（いまの版を一瞬写さない）。
     答えが返ったら待たない（届かない・保守中でも。表紙の1枚の島を描いて聞き直す）。印のある端末・見本の口は待たない */
  if (typeof waitOf !== "function") return "待つかを決める関数（waitOf）が無い";
  const w = (signedIn, probe, hint, mock = false) => waitOf({ mock, signedIn, probe, open: null, hint });
  want("答え待ち・印なしは待つ", w(true, null, null), true);
  want("ログインの途中・印なしは待つ", w(undefined, null, null), true);
  want("答え待ち・印 v4 は待たない", w(true, null, "v4"), false);
  want("答え待ち・印 v3 は待たない", w(true, null, "v3"), false);
  for (const why of ["ok", "closed", "down", "maintenance", "limit", "signin"]) want(`答え ${why}・印なしは待たない`, w(true, why, null), false);
  /* ログインしていない人は、島の開きの答えを待つ（待たずにいまの版を作ると、Ver.4 の島と2つ作る。#410）。答えが返った・
     届かなかったら待たない */
  const g = (open, hint, openMiss = false) => waitOf({ signedIn: false, probe: null, open, openMiss, hint });
  want("ログインしていない人・開きの答え待ち・印なしは待つ", g(null, null), true);
  want("ログインしていない人・印 v4 は待たない", g(null, "v4"), false);
  want("ログインしていない人・開きが v4 なら待たない", g(true, null), false);
  want("ログインしていない人・開きが v4 でなければ待たない", g(false, null), false);
  want("ログインしていない人・開きが届かなければ待たない", g(null, null, true), false);
  want("見本の口は待たない", w(true, null, null, true), false);
  return bad.length ? bad.slice(0, 4).join(" / ") : true;
}

/* ---------------------------------------------------------------- 2. wire */

function wireLeg(src) {
  const live = src["GameLive.tsx"];
  const pick = src["PlayPick.tsx"];
  if (!/dynamic\(\(\) => import\("\.\/PlayPick"\)/.test(live)) return "島の枠が分かれ道を取りにいかない";
  if (/from "\.\/PlayLayer"|import\("\.\/PlayLayer"\)/.test(live.replace(/import type[^;]+;/g, ""))) return "島の枠が、いまの版の層を直に取りにいく";
  if (/from "\.\/v4\/Isle4"/.test(pick)) return "分かれ道が Ver.4 の島を束に入れている（後から取りにいかない）";
  if (!/const Isle4 = dynamic\(\(\) => import\("\.\/v4\/Isle4"\)/.test(pick)) return "分かれ道が Ver.4 の島を後から取りにいかない";
  const uses = [...pick.matchAll(/<Isle4\b/g)];
  if (uses.length !== 1) return `Ver.4 の島を描く所が ${uses.length} か所`;
  const line = pick.slice(pick.lastIndexOf("\n", uses[0].index), uses[0].index);
  if (!/if \(layerOf\(gate\) === "v4"\) return $/.test(line)) return "Ver.4 の島を、分かれ道の表で決めずに描く";
  /* 前に決めたことの無い端末で答えを待つあいだは、Ver.4 の島もいまの版の層も描かない（Ver.4 の島を決める前に止める） */
  const waitAt = pick.indexOf("  if (waitOf(gate)) return null;\n");
  if (waitAt < 0 || waitAt > uses[0].index) return "答えを待つあいだに、いまの版の島を描く（waitOf で止めない）";
  /* 描き手の Ver.4 の口は、Ver.4 の島だけが使う */
  const layer = src["PlayLayer.tsx"];
  if (/\bv4:|setSpots\(/.test(layer)) return "いまの版の層が、描き手の Ver.4 の口を使う";
  if (!src["Isle4.tsx"].includes("v4: { drop: DROP4, ground: GROUND4, shown: COVER_ART.built }") || !/setSpots\(spots\)/.test(src["Isle4.tsx"])) return "Ver.4 の島が描き手の Ver.4 の口を使っていない";
  const scene = src["scene.ts"];
  if (!/const dropSpot = new Set\(opts\.v4\?\.drop \?\? \[\]\);/.test(scene) || !/let extra: ExtraSpot\[\] = \[\];/.test(scene)) {
    return "描き手の Ver.4 の口が、渡されないときに空で始まらない（いまの島が変わる）";
  }
  return true;
}

/* ---------------------------------------------------------------- 3. guard */

function guardLeg(src) {
  const play = src["Isle4.tsx"];
  const at = play.indexOf("const boardOf = ");
  const end = play.indexOf("const sheets = ", at);
  if (at < 0 || end < 0) return "板を組む所（boardOf）が見つからない";
  const body = play.slice(at, end);
  const boards = [...body.matchAll(/<([A-Z]\w*(?:Bench|Card|Cards|4))\b/g)];
  if (boards.length < MIN_BOARDS) return `板が ${boards.length} 枚（${MIN_BOARDS} 枚より少ない。包みを外したか、板を外した）`;
  const bare = [];
  for (const m of boards) {
    const before = body.slice(0, m.index).trimEnd();
    const open = /<Guard name="[^"]+" reset=\{v\}>$/.test(before);
    const close = body.indexOf("/>", m.index);
    const after = body.slice(close + 2).trimStart();
    if (!open || !after.startsWith("</Guard>")) bare.push(m[1]);
  }
  if (bare.length) return `包みの外の板: ${bare.join(", ")}`;
  /* 開く鍵の全部に板がある（鍵を足して板を置き忘れると、開いたシートが空になる） */
  const keys = /export type Board4 =([^;]+);/.exec(src["slot4.ts"])?.[1].match(/"(\w+)"/g)?.map((k) => k.slice(1, -1)) ?? [];
  if (keys.length < 10) return `板を開く鍵が読めない（${keys.length}）`;
  /* 島の中で遊ぶもの（`world/<鍵>/index.tsx` が `ready: true`）は、板を持たない。鍵は、その場所への道になる */
  const inWorld = (k) => existsSync(join(V4, "world", k, "index.tsx")) && /^\s*ready: true,$/m.test(readFileSync(join(V4, "world", k, "index.tsx"), "utf8"));
  const missing = keys.filter((k) => !new RegExp(`case "${k}":`).test(body) && !inWorld(k));
  return missing.length ? `板の無い鍵: ${missing.join(", ")}` : true;
}

/* ---------------------------------------------------------------- 4. quiet */

function quietLeg(src, { Quiet, React }) {
  const play = src["Isle4.tsx"];
  const uses = [...play.matchAll(/<StoryLayer4\b/g)];
  if (uses.length !== 1) return `物語の層を描く所が ${uses.length} か所`;
  const before = play.slice(0, uses[0].index).trimEnd();
  if (!/<Quiet reset=\{view\}>$/.test(before)) return "物語の層が、物語の受け止めの外に在る";
  const child = React.createElement("p", null, "物語の帯");
  const st = Quiet.getDerivedStateFromError?.(new Error("欄が無い"));
  if (!st || st.down !== true) return `投げた物語の層を受け止めない（${JSON.stringify(st)}）`;
  const q = new Quiet({ reset: 1, children: child });
  q.state = { down: false };
  if (q.render() !== child) return "投げていない物語の層を、そのまま描かない";
  q.state = st;
  if (q.render() !== null) return `投げた物語の層の代わりに何か描く（${JSON.stringify(q.render())}）`;
  const calls = [];
  q.setState = (s) => calls.push(s);
  q.componentDidUpdate({ reset: 1, children: child });
  if (calls.length) return "口の答えが同じなのに、描き直しにいった";
  q.componentDidUpdate({ reset: 0, children: child });
  if (calls.length !== 1 || calls[0]?.down !== false) return "口の答えが替わっても、もう一度描きにいかない";
  return true;
}

/* ---------------------------------------------------------------- 5. slot */

function slotLeg(src) {
  const decl = src["slot4.ts"].match(/^export\b.*\bStoryLayer4\b.*$/gm) ?? [];
  if (decl.length !== 1) return `差し込み口が ${decl.length} 行`;
  if (decl[0] !== 'export { default as StoryLayer4 } from "./story/Layer4";') return `差し込み口が物語の層を差していない（${decl[0]}）`;
  if (!/\{StoryLayer4 \? \(/.test(src["Isle4.tsx"])) return "差し込み口が空のとき、描かずに進む形になっていない";
  return true;
}

/* ---------------------------------------------------------------- 回す */

function swap(text, ctl) {
  const n = text.split(ctl[3]).length - 1;
  if (n !== 1) stop(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
  return text.replace(ctl[3], ctl[4]);
}

function runLegs(ctl) {
  const src = { ...SRC };
  if (ctl) src[ctl[2]] = swap(src[ctl[2]], ctl);
  /* 差し込み口（slot4.ts）は物語の層の一式を読むので組み立てない。字だけを見る */
  const c = compile({ "clock4.ts": src["clock4.ts"], "gate4.ts": src["gate4.ts"], "Quiet.tsx": src["Quiet.tsx"] });
  try {
    const gate = c.mods["gate4.ts"];
    return {
      gate: gateLeg(gate),
      wire: wireLeg(src),
      guard: guardLeg(src),
      quiet: quietLeg(src, { Quiet: c.mods["Quiet.tsx"].default, React: c.mods.React }),
      slot: slotLeg(src),
    };
  } finally {
    c.done();
  }
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 島を歩く画面の分かれ道と、Ver.4 の島の板の受け止め（BREAK=${only}）`);
  const r = runLegs(ctl);
  let bad = 0;
  for (const leg of LEGS) {
    const good = r[leg] === true;
    if (!good) bad++;
    console.log(`  ${good ? "ok" : "NG"}   ${leg}${good ? "" : `  … ${r[leg]}`}`);
  }
  process.exit(bad ? 1 : 0);
}

console.log("# 島を歩く画面の分かれ道と、Ver.4 の島の板の受け止め");
let bad = 0;
const r = runLegs(null);
for (const leg of LEGS) {
  const good = r[leg] === true;
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   ${leg}${good ? "" : `  … ${r[leg]}`}`);
}
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが落ちる");
for (const ctl of CONTROLS) {
  const got = runLegs(ctl);
  const red = LEGS.filter((l) => got[l] !== true);
  const good = red.length === 1 && red[0] === ctl[1];
  if (!good) bad++;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${ctl[0]} → ${good ? `落ちたのは ${ctl[1]} だけ` : `落ちた: [${red.join(", ")}] 狙い: [${ctl[1]}]`}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
