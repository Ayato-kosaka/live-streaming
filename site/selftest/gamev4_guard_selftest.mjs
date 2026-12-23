/**
 * 島のくらし Ver.4 の確かめ台（`/me/game-v4`）で、**1枚の板が投げても、ほかの板は出る**ことの見張り。
 *
 *     node site/selftest/gamev4_guard_selftest.mjs
 *     BREAK=unwrap node site/selftest/gamev4_guard_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## なぜ要るか（2026-12-11 の付箋「別アカでログインは出来たが画面が一部しか表示されない」）
 *
 * サイトには、描いている途中で投げた部品を受け止める所が1つも無かった。React は受け止める所が無いと、
 * 1つの部品が投げただけで**ページごと**消す。確かめ台は口が返す形の欄を板ごとに読むので、欄の無い答え
 * （口と画面を配る時刻のずれ・欄の欠けた人）で1枚が投げると、全部の板が消えていた。
 * 口の側で欄をそろえる見張りは `functions/selftest/game_v4_blank_selftest.mjs`。ここは画面の側。
 *
 * ## 足（3本）
 *
 *  1. wrap   確かめ台（`LevelBench.tsx`）の板（`…Bench`・`…Card`・`…Cards` の部品）が、1枚ずつ `<Guard name=… reset={view}>`
 *            の直下にある。板の数が 15 を下回らない（板を足したのに包まずに置くと、ここで落ちる）
 *  2. catch  受け止め（`Guard.tsx`）は、投げた板を「開けなかった」の1枚（板の名前つき）に替え、投げていない板はそのまま描く
 *  3. reset  口の答えが替わったら（読み直し）、開けなかった板をもう一度描きにいく。答えが同じなら替えない
 *
 * 受け止めの TS は**その場で tsc に通して**動かす（`tags_selftest.mjs` と同じ手）。写しを置かない。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `BREAK=<名前>` で、その写しだけで回して終了コード 1 を返す。名前なしで回すと、全部の対照が狙った足だけを
 * 赤くすることも見る。
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const V4 = join(SITE, "components", "game", "v4");
const BENCH_SRC = readFileSync(join(V4, "LevelBench.tsx"), "utf8");
const GUARD_SRC = readFileSync(join(V4, "Guard.tsx"), "utf8");
/** 確かめ台の板の下限（いまの数。減ったら、板を外したのか包みを外したのかを見る） */
const MIN_PANELS = 15;

function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["unwrap", "wrap", "LevelBench.tsx",
    '      <Guard name="基本採集" reset={view}>\n        <GatherBench g={view.gather} stamina={view.stamina} busy={busy}\n          onTake={(point) => void send({ type: "gather", point })} />\n      </Guard>\n',
    '      <GatherBench g={view.gather} stamina={view.stamina} busy={busy}\n        onTake={(point) => void send({ type: "gather", point })} />\n'],
  ["swallow", "catch", "Guard.tsx", "return { down: true };", "return { down: false };"],
  ["stuck", "reset", "Guard.tsx", "if (this.state.down && prev.reset !== this.props.reset) this.setState({ down: false });", ""],
];
const LEGS = ["wrap", "catch", "reset"];

/* ---------------------------------------------------------------- 1. wrap */

/** 確かめ台の本体（`export default function LevelBench`）の JSX から、板の部品を拾い、包みの直下かを見る */
function wrapLeg(src) {
  const at = src.indexOf("export default function LevelBench");
  if (at < 0) return "LevelBench の本体が見つからない";
  const body = src.slice(at);
  const panels = [...body.matchAll(/<([A-Z]\w*(?:Bench|Card|Cards))\b/g)];
  if (panels.length < MIN_PANELS) return `板が ${panels.length} 枚（${MIN_PANELS} 枚より少ない。包みを外したか、板を外した）`;
  const bare = [];
  for (const m of panels) {
    const before = body.slice(0, m.index).trimEnd();
    const open = /<Guard name="[^"]+" reset=\{view\}>$/.test(before);
    const end = body.indexOf("/>", m.index);
    const after = body.slice(end + 2).trimStart();
    if (!open || !after.startsWith("</Guard>")) bare.push(m[1]);
  }
  return bare.length ? `包みの外の板: ${bare.join(", ")}` : true;
}

/* ---------------------------------------------------------------- 2・3. catch・reset */

/** 受け止めの TS を tsc に通して読む */
function compileGuard(src) {
  const work = mkdtempSync(join(tmpdir(), "gv4guard-"));
  const out = join(work, "out");
  mkdirSync(join(work, "src"));
  writeFileSync(join(work, "src", "Guard.tsx"), src);
  mkdirSync(join(work, "src", "ui"));
  for (const f of ["Shut4.tsx", "ui/strata4.ts", "ui/modal4.tsx", "ui/inert4.ts", "ui/layer4.ts"]) writeFileSync(join(work, "src", f), readFileSync(join(V4, f)));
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
      files: [join(work, "src", "Guard.tsx")],
    }),
  );
  try {
    execFileSync(TSC, ["-p", join(work, "tsconfig.json")], { stdio: "pipe" });
  } catch {
    /* 型の文句はここでは数えない（`next build` が見る）。組み立てられたものだけ読む */
  }
  const req = createRequire(join(work, "x.js"));
  try {
    return { Guard: req(join(out, "Guard.js")).default, React: req("react"), done: () => rmSync(work, { recursive: true, force: true }) };
  } catch (e) {
    rmSync(work, { recursive: true, force: true });
    stop(`Guard.tsx を組み立てて読めない: ${String(e?.message ?? e).split("\n")[0]}`);
  }
}

/** 要素の木の字（子を辿って文字だけを集める） */
function textOf(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return textOf(node.props?.children);
}

function catchLeg({ Guard, React }) {
  const child = React.createElement("p", null, "板の中身");
  const st = Guard.getDerivedStateFromError?.(new Error("欄が無い"));
  if (!st || st.down !== true) return `投げた板を受け止めない（getDerivedStateFromError → ${JSON.stringify(st)}）`;
  const g = new Guard({ name: "基本採集", reset: 1, children: child });
  g.state = { down: false };
  if (g.render() !== child) return "投げていない板を、そのまま描かない";
  g.state = st;
  const fb = g.render();
  const t = textOf(fb);
  if (!t.includes("基本採集")) return `開けなかった1枚に板の名前が無い（「${t}」）`;
  if (t.includes("板の中身")) return "投げた板の中身を、まだ描いている";
  return true;
}

function resetLeg({ Guard, React }) {
  const child = React.createElement("p", null, "板の中身");
  const g = new Guard({ name: "旅歩き", reset: "answer-2", children: child });
  const calls = [];
  g.setState = (s) => calls.push(s);
  g.state = { down: true };
  g.componentDidUpdate({ name: "旅歩き", reset: "answer-2", children: child });
  if (calls.length) return "口の答えが同じなのに、描き直しにいった";
  g.componentDidUpdate({ name: "旅歩き", reset: "answer-1", children: child });
  if (calls.length !== 1 || calls[0]?.down !== false) return `口の答えが替わっても、開けなかった板のまま（${JSON.stringify(calls)}）`;
  return true;
}

/* ---------------------------------------------------------------- 回す */

function runLegs(ctl) {
  const bench = ctl?.[2] === "LevelBench.tsx" ? swap(BENCH_SRC, ctl) : BENCH_SRC;
  const guardSrc = ctl?.[2] === "Guard.tsx" ? swap(GUARD_SRC, ctl) : GUARD_SRC;
  const g = compileGuard(guardSrc);
  try {
    return { wrap: wrapLeg(bench), catch: catchLeg(g), reset: resetLeg(g) };
  } finally {
    g.done();
  }
}

function swap(src, ctl) {
  const n = src.split(ctl[3]).length - 1;
  if (n !== 1) stop(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
  return src.replace(ctl[3], ctl[4]);
}

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only) ?? stop(`知らない BREAK: ${only}`);
  console.log(`# 確かめ台の板の受け止め（BREAK=${only}）`);
  const r = runLegs(ctl);
  let bad = 0;
  for (const leg of LEGS) {
    const good = r[leg] === true;
    if (!good) bad++;
    console.log(`  ${good ? "ok" : "NG"}   ${leg}${good ? "" : `  … ${r[leg]}`}`);
  }
  process.exit(bad ? 1 : 0);
}

console.log("# 確かめ台の板の受け止め");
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
