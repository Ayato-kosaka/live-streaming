/**
 * **ゲームの画面の前後が、段の表の1か所だけで決まっているか。**（VU-100。`components/game/v4/ui/strata4.ts`）
 *
 *     node site/selftest/gamev4_strata_selftest.mjs
 *     node site/selftest/gamev4_strata_selftest.mjs --write          # 表から app/css/strata.css を作り直す
 *     BREAK=raw node site/selftest/gamev4_strata_selftest.mjs        # 守りを1つ外した写しで回す → 1
 *
 * 起きたこと（2026-12-23 の点検）: `z-index` の数が css と tsx に60か所ほど散らばり、板の中に描いた「+9」の札が、`body` 直下の「+8」の
 * 1枚の裏に出ていた。落ちたときの面の「9000」は枠の中の数で、しかも「場面のほか全部を隠す」の規則に巻き込まれて消えていた。
 *
 *  1. table    表の段が下から順に大きく、int に収まり、`strata.css` が表のとおり
 *  2. raw      css の `z-index` が、表の変数か auto だけ。無い名前を書いていない（ゲームの画面に載る css の全部）
 *  3. inline   tsx / ts の `zIndex` も同じ（`zOf4(…)` だけ）。描き手 `scene.ts` の `zIndex` は、絵の中の足元の線（css の段ではない）
 *  4. above    サイトのほかの css に、ゲームの段より上へ出る数（1000 以上）が無い
 *  5. root     画面ぜんぶの段（`--z4-…`）は、`body` の直下に出す箱だけが使う。使ってよい箱の表と1つずつ一致する
 *  6. named    ほかのものを丸ごと隠す規則（`> *:not(…)`）を、島の枠に書いていない。隠すものは名前で挙げる
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));
const ts = req("typescript");
const postcss = req("postcss");
const TABLE = "components/game/v4/ui/strata4.ts";
const SHEET = "app/css/strata.css";

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const FILES = Object.fromEntries(["app", "components", "lib"].flatMap((d) => walk(join(SITE, d))).filter((p) => /\.(css|tsx?)$/.test(p)).map((p) => [relative(SITE, p), readFileSync(p, "utf8")]));

/** ゲームの画面に載る css（ここに無い css は、ゲームの箱の class に触れた規則だけを見る） */
const GAME_CSS = (p) => /^components\/(game|wardrobe)\//.test(p) || ["app/css/gameisle.css", "components/me/gamerules.css"].includes(p);
const GAME_SEL = /\.(gi|gm|gt|play|st4|u4|m4|p4|h4|ar|dp|l4|sd4|pl4|td|today)-|\.gi-frame/;
const GAME_TS = (p) => /^components\/(game|wardrobe|fresh)\//.test(p);

/**
 * 画面ぜんぶの段を使ってよい箱（class → 段）。`body` の直下（`createPortal`）か、島の枠そのもの・落ちたときの面だけ。
 * 足すときは、箱を `body` の直下に出してから、ここに1行
 */
const ROOTS = {
  ".gi-frame": "isle", ".ar": "arrive",
  ".u4-scrim": "board", ".u4-panel": "board", ".u4-full": "board", ".play-sheets": "board",
  ".st4-mo-scrim": "moment", ".st4-got-scrim": "got", ".st4-got": "got", ".gh-up-layer": "got",
  ".u4-cele": "gain", ".u4-gain-scrim": "gain", ".u4-gain": "gain",
  ".u4-notices": "line", ".l4": "line", ".dp": "depart",
};

const LEGS = ["table", "raw", "inline", "above", "root", "named"];
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["swap", "table", TABLE, "const STEP = 100;", "const STEP = -100;"],
  ["stale", "table", SHEET, "--z4-board: 2147482200", "--z4-board: 2147482250"],
  ["raw", "raw", "components/game/v4/ui/ui4.css", "z-index: var(--in4-1)", "z-index: 3"],
  ["typo", "raw", "components/game/v4/help4.css", "var(--in4-9)", "var(--in4-99)"],
  ["style", "inline", "components/fresh/Fallen.tsx", 'zIndex: zOf4("safe")', "zIndex: 9000"],
  ["high", "above", "app/css/island.css", "", "\n.x { z-index: 2147483600; }\n"],
  ["inbox", "root", "components/game/v4/story/story4.css", "z-index: var(--z4p-story)", "z-index: var(--z4-moment)"],
  ["hideall", "named", "components/game/v4/arrive/arrive.css", ".gi-frame[data-ride] > :is(.gi-world,", ".gi-frame[data-ride] > *:not(.ar), .x > :is(.gi-world,"],
];

function tableOf(src) {
  const mod = { exports: {} };
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("module", "exports", js)(mod, mod.exports);
  return mod.exports;
}
const HEAD = `/*
 * 重なりの段（自動生成。手で直さない）。元は \`components/game/v4/ui/strata4.ts\`
 *     node site/selftest/gamev4_strata_selftest.mjs --write
 */
`;

function run(files) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (l, c, w) => void (c || bad[l].push(w));
  const T = tableOf(files[TABLE]);
  const zs = T.STRATA4.map(T.zOf4);
  ok("table", zs.every((z, i) => z <= 2147483647 && (i === 0 || z > zs[i - 1])), "段が下から順に大きくなっていない・int を超える");
  for (const [n, o] of [["ISLE4", T.ISLE4], ["PLAY4", T.PLAY4]]) {
    const v = Object.values(o);
    ok("table", v.every((z, i) => i === 0 || z > v[i - 1]), `${n} の並びが下から順でない`);
  }
  ok("table", files[SHEET] === HEAD + T.strataCss4(), "strata.css が表と違う（--write で作り直す）");
  for (const s of Object.values(ROOTS)) ok("table", T.STRATA4.includes(s), `段 ${s} が表に無い`);
  const names = new Set([...files[SHEET].matchAll(/(--[\w-]+):/g)].map((m) => m[1]));
  let n = 0;
  const used = new Map();
  for (const [p, text] of Object.entries(files)) {
    if (!p.endsWith(".css") || p === SHEET) continue;
    if (!/z-index|:not\(/.test(text)) continue;
    postcss.parse(text, { from: p }).walkRules((rule) => {
      const at = `${p}:${rule.source.start.line}`;
      for (const sel of rule.selectors) {
        if (/\.gi-(frame|play)\S*\s*>\s*\*?:not\(/.test(sel) && rule.nodes.some((d) => /^(visibility|display|opacity)$/.test(d.prop ?? "")) && !/is-talk/.test(sel)) ok("named", false, `${at} ${sel}`);
      }
      rule.each((d) => {
        if (d.type !== "decl" || d.prop !== "z-index") return;
        const v = d.value.replace(/\s*!important/, "").trim();
        if (!GAME_CSS(p) && !GAME_SEL.test(rule.selector)) return void ok("above", !(Number(v) >= 1000), `${at} ${v}`);
        n++;
        const name = /^var\((--[\w-]+)\)$/.exec(v)?.[1];
        ok("raw", v === "auto" || (name && names.has(name) && /^--(z4|z4i|z4p|in4)-/.test(name)), `${at} ${v}`);
        if (name?.startsWith("--z4-") && names.has(name)) for (const s of rule.selectors) used.set(s, [name.slice(5), at]);
      });
    });
  }
  ok("raw", n >= 50, `z-index が ${n} か所しか読めない`);
  const root = (s) => /^(\.[\w-]+)/.exec(s)?.[1];
  for (const [s, [z, at]] of used) ok("root", ROOTS[root(s)] === z && !/[\s>+~]/.test(s), `${at} ${s} が ${z} の段を使う（body の直下に出す箱の表に無い）`);
  for (const [c, z] of Object.entries(ROOTS)) ok("root", [...used].some(([s, u]) => root(s) === c && u[0] === z), `${c} が ${z} の段に無い`);
  let m = 0;
  for (const [p, text] of Object.entries(files)) {
    if (!/\.tsx?$/.test(p) || !GAME_TS(p) || !/zIndex|z-index:/.test(text)) continue;
    const sf = ts.createSourceFile(p, text, ts.ScriptTarget.Latest, true, p.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const at = (x) => `${p}:${sf.getLineAndCharacterOfPosition(x.getStart()).line + 1}`;
    const visit = (x) => {
      if (ts.isPropertyAssignment(x) && /^["']?zIndex/.test(x.name.getText())) {
        m++;
        ok("inline", /^zOf4\("[a-z]+"\)$/.test(x.initializer.getText()), `${at(x)} ${x.initializer.getText()}`);
      }
      if (ts.isBinaryExpression(x) && x.operatorToken.kind === ts.SyntaxKind.EqualsToken && /\.style\.zIndex$/.test(x.left.getText())) ok("inline", false, `${at(x)} ${x.getText().slice(0, 60)}`);
      if ((ts.isStringLiteralLike(x) || ts.isTemplateHead(x) || ts.isTemplateMiddle(x) || ts.isTemplateTail(x)) && /z-index:\s*-?\d/.test(x.text)) ok("inline", false, `${at(x)} ${x.text.slice(0, 60)}`);
      ts.forEachChild(x, visit);
    };
    visit(sf);
  }
  ok("inline", m >= 2, `zIndex が ${m} か所しか読めない`);
  return bad;
}

if (process.argv.includes("--write")) {
  writeFileSync(join(SITE, SHEET), HEAD + tableOf(FILES[TABLE]).strataCss4());
  console.log(`書いた: site/${SHEET}`);
  process.exit(0);
}
const swap = ([name, , file, from, to]) => {
  const src = FILES[file];
  if (src === undefined || (from && src.split(from).length < 2)) {
    console.log(`✕ 対照 ${name} の当て先が無い`);
    process.exit(2);
  }
  return { ...FILES, [file]: from ? src.replace(from, () => to) : src + to };
};
const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = run(ctl0 ? swap(ctl0) : FILES);
for (const l of LEGS) {
  if (first[l].length) fell++;
  console.log(first[l].length ? `✕  ${l}: ${first[l].length} 件 … ${first[l].slice(0, 12).join("\n      ")}` : `ok  ${l}`);
}
if (!only) {
  for (const c of CONTROLS) {
    const got = run(swap(c));
    const red = LEGS.filter((l) => got[l].length);
    const good = red.length === 1 && red[0] === c[1];
    if (!good) fell++;
    console.log(`[対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.join("・") || "なし"}（狙いは ${c[1]}）`}`);
  }
}
process.exit(fell ? 1 : 0);
