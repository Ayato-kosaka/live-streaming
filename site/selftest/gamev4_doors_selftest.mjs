/**
 * **遊び方・じぶんのこと・ログインへ、行き止まりなく行けるか。**（VU-35・VU-39。2026-12-23 の点検）
 *
 *     node site/selftest/gamev4_doors_selftest.mjs
 *     BREAK=roundabout node site/selftest/gamev4_doors_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 *  1. play   トップページに遊び方（`/play`）の札があり、「島のなか ぜんぶ」では部品の見本と別の棚に並ぶ
 *  2. me     島のメニューから「じぶんのこと」（`/me`）へ行ける（ログインした人だけ）
 *  3. signin ログインの要る板・着せ替えを開いた人が、その場でログインできる（見えていない「右上」を名指さない）。どこも同じ部品
 *            `SignInGo4` で、途中で切れた人の1枚は理由の字だけが違う（決定の記録 0128・G-86）
 *  4. lost   遊んでいる途中でログインが切れたら、断りの1行で終わらせず、ログインの1枚を出して、済んだら同じ画面へ戻す
 *  5. words  いま居る島を「いた島」と言わない。遊び方の「島に降りる」が、着く所（広場）を言う
 *  6. foot   ページ下の一覧の名前を、板からはみ出させない（1行に止めて切らない）
 *
 * `span.ts` は本物を動かし、ほかは字を読む。0=通った / 1=落ちた
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const V4 = "components/game/v4/";
const P = {
  home: "app/page.tsx", dir: "content/directory.ts", menu: `${V4}Menu4.tsx`, isle: `${V4}Isle4.tsx`, play4: `${V4}play4.ts`,
  wear: "components/wardrobe/WearPanel.tsx", gamewear: "components/wardrobe/GameWear.tsx", span: "components/isle/span.ts", way: "app/css/way.css", list: "components/ui/DoorName.tsx",
};
const bare = (s) => s.replace(/\/\*[^]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const SRC = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, bare(readFileSync(join(SITE, p), "utf8"))]));
const LEGS = ["play", "me", "signin", "lost", "words", "foot"];
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["nocard", "play", "home", 'className="hjoin" href={hrefOf("/play")}', 'className="hjoin" href={hrefOf("/board")}'],
  ["mixed", "play", "dir", "p.path !== PLAY && ", ""],
  ["nome", "me", "isle", '      if (id === "me") return leave("/me");\n', ""],
  ["roundabout", "signin", "isle", "                <SignInGo4 />\n", ""],
  ["noentry", "signin", "menu", "{signedOut ? <MenuSignIn4 here /> : null}", ""],
  ["second", "signin", "isle", ") : sheet.lost ? (", ") : true ? ("],
  ["wearline", "signin", "wear", "      <SignInGo4 />\n", ""],
  ["wearpass", "signin", "gamewear", 'user === undefined ? "wait" : "out"', '"out"'],
  ["silent", "lost", "isle", 'r.why === "signin" && !storyOp4(body.type)) lostIn.current();', "false) lostIn.current();"],
  ["was", "words", "span", "if (from != null && to == null) return", "if (false) return"],
  ["pier", "words", "play4", '"広場に到着。"', '"乗り場に到着。"'],
  ["cut", "foot", "way", "word-break: auto-phrase;", "white-space: nowrap; overflow: hidden;"],
];

function run(src) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (l, c, w) => void (c || bad[l].push(w));
  ok("play", src.home.includes('className="hjoin" href={hrefOf("/play")}'), "トップページから、遊び方へ行けない");
  ok("play", /id: "game",[^]*?p\.path === PLAY\)/.test(src.dir) && src.dir.includes("p.path !== PLAY && "), "遊び方が、部品の見本と同じ棚に並ぶ");
  ok("me", src.menu.includes('onTile("me")') && /signedOut \? null : \(\s*<li>[^]*?onTile\("me"\)/.test(src.menu) && src.isle.includes('if (id === "me") return leave("/me");'), "島のメニューから、じぶんのことへ行けない");
  const sheet = src.isle.slice(src.isle.indexOf('{sheet.kind === "signin" && ('));
  ok("signin", sheet.slice(0, 1600).includes("<SignInGo4 />"), "ログインの要る板で、その場でログインできない");
  ok("signin", src.menu.includes("{signedOut ? <MenuSignIn4 here /> : null}"), "メニューに、ログインの入口が無い");
  ok("signin", src.isle.split("<MenuSignIn4").length === 2 && /sheet\.lost \? \(\s*(\{?\s*)<MenuSignIn4/.test(sheet.slice(0, 1600)), "途中で切れた人の1枚（もう一度ログインすると…）が、ほかの人にも出る");
  ok("signin", src.wear.includes('who === "out" ? <SignedOut />') && src.wear.slice(src.wear.indexOf("function SignedOut()")).includes("<SignInGo4 />"), "着せ替えで、その場でログインできない");
  ok("signin", src.gamewear.includes('user === undefined ? "wait" : "out"'), "まだ分からないあいだに、着せ替えがログインの1押しを出す（ログインしている人に、一瞬だけ見える）");
  for (const k of ["isle", "wear"]) ok("signin", !src[k].includes("右上のメニューから"), `${P[k]}: 「右上のメニューから」と言って行き来させる`);
  ok("lost", src.isle.includes('if (!r.ok && r.why === "signin" && !storyOp4(body.type)) lostIn.current();') && /setSheet\(\{ kind: "signin", lost: true, then:/.test(src.isle), "途中でログインが切れても、ログインの1枚が出ない");
  ok("lost", /onIn=\{\(\) => \{\s*void reload\(\);\s*goThen\(\);/.test(src.isle), "ログインし直しても、元の画面へ戻らない");
  {
    const js = ts.transpileModule(src.span, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const mod = { exports: {} };
    const at = (y, m) => Date.UTC(y, m - 1, 10);
    new Function("module", "exports", "require", js)(mod, mod.exports, () => ({ chapterSpan: (c) => c }));
    const say = (from, to) => mod.exports.isleLead({ from, to });
    ok("words", !/いた島/.test(say(at(2020, 3), null)) && /いま居る島/.test(say(at(2020, 3), null)), `いま居る島を「${say(at(2020, 3), null)}」と言う`);
    ok("words", /から.*までいた島。$/.test(say(at(2020, 3), at(2021, 4))), `前の島を「${say(at(2020, 3), at(2021, 4))}」と言う`);
    ok("words", /title: "島に降りる",\s*lines: \[\["「島を歩く」を押すと", "広場に到着。"/.test(src.play4), "遊び方の「島に降りる」が、着く所と違う所を言う");
  }
  const door = src.way.slice(src.way.indexOf(".ifoot-door {"), src.way.indexOf("}", src.way.indexOf(".ifoot-door {")));
  ok("foot", !/nowrap|overflow: hidden/.test(door), "ページ下の一覧の名前を、1行に止めて切る");
  const cut = new RegExp(/const FOLD = \/(.+)\/;/.exec(src.list)?.[1] ?? "$^");
  for (const [name, head] of [["やってほしいこと", "やって"], ["旅した29カ国", "旅した"], ["宿で作った52品", "宿で作った"]])
    ok("foot", cut.exec(name)?.[1] === head, `「${name}」を、語の途中で折る`);
  return bad;
}

const swap = (c) => {
  if (SRC[c[2]].split(c[3]).length !== 2) {
    console.log(`✕ 対照 ${c[0]} の当て先が1つでない`);
    process.exit(2);
  }
  return { ...SRC, [c[2]]: SRC[c[2]].replace(c[3], () => c[4]) };
};
const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = run(ctl0 ? swap(ctl0) : SRC);
for (const l of LEGS) {
  if (first[l].length) fell++;
  console.log(first[l].length ? `✕  ${l}: ${first[l].join(" / ")}` : `ok  ${l}`);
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
