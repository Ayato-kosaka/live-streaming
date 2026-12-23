/**
 * **前に出ている板の外が、押せず読まれないか。**（VU-93。2026-12-23 の点検）
 *
 *     node site/selftest/gamev4_modal_selftest.mjs
 *     BREAK=count node site/selftest/gamev4_modal_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 起きたこと: 板は `aria-modal` を名乗っていたが、Tab を押し続けると焦点が板の裏（島・表紙・見出しの帯）へ抜け、見えないボタンを押せた。
 *
 *  1. shut   板から body まで、道の外の兄弟が全部 `inert` になる。板の幕・知らせの層はそのまま
 *  2. stack  板を重ねて1枚閉じても、下の板の外は `inert` のまま。最後の1枚で元に戻る。開く前から `inert` だったものは触らない
 *  3. all    `aria-modal` を名乗る箱の全部が、中に `<Modal4 />` を持つ（新しい板を足した人が置き忘れない。TS の木で読む）
 *
 * `inert4.ts` の本物を、箱だけの偽の DOM の上で動かす。0=通った / 1=落ちた
 */

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const DIRS = [join(SITE, "components", "game"), join(SITE, "components", "wardrobe")];
/** 前の版の島（`PlayLayer.tsx`）だけが使う板。Ver.4 の切り替えのあとは誰にも出ない */
const OLD = new Set(["components/game/Help.tsx", "components/game/Hobby.tsx", "components/game/PetShopSheet.tsx"]);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".tsx") ? [join(d, e.name)] : []));
const FILES = Object.fromEntries(DIRS.flatMap(walk).map((p) => [relative(SITE, p), readFileSync(p, "utf8")]));
const INERT = readFileSync(join(SITE, "components/game/v4/ui/inert4.ts"), "utf8");

const LEGS = ["shut", "stack", "all"];
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["near", "shut", "inert", "at && at.parentElement && at !== document.body; at = at.parentElement", "at === root && at.parentElement; at = at.parentElement"],
  ["veil", "shut", "inert", "[class*='-scrim'], ", ""],
  ["count", "stack", "inert", "if (n > 0) held.set(el, n);\n      else {", "{"],
  ["own", "stack", "inert", "if (!n && el.inert) continue;", ""],
  ["forget", "all", "components/game/v4/Menu4.tsx", "        <Modal4 />\n", ""],
];

/** 箱だけの偽の DOM。見分けは class の字だけ */
function box(cls, ...kids) {
  const el = {
    cls, inert: false, children: kids, parentElement: null,
    matches: (sel) => sel.split(",").map((s) => s.trim()).some((s) => {
      if (s.startsWith("[class*='")) return cls.includes(s.slice(9, -2));
      return s.startsWith(".") && cls.split(" ").includes(s.slice(1));
    }),
  };
  for (const k of kids) k.parentElement = el;
  return el;
}

function run(src) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (l, c, w) => void (c || bad[l].push(w));
  const js = ts.transpileModule(src.inert, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const page = () => {
    const el = {};
    el.panel = box("u4-panel");
    el.scrim = box("u4-scrim");
    el.isle = box("isle");
    el.head = box("masthead");
    el.off = box("closed");
    el.off.inert = true;
    el.toast = box("u4-layer");
    el.second = box("st4-got");
    el.stage = box("stage", el.isle, el.scrim, el.panel, el.second);
    el.body = box("body", el.head, el.off, el.stage, el.toast);
    const mod = { exports: {} };
    new Function("module", "exports", "document", js)(mod, mod.exports, { body: el.body });
    return { ...el, shut: mod.exports.shutOthers };
  };
  {
    const p = page();
    const open = p.shut(p.panel);
    ok("shut", p.isle.inert && p.head.inert, `板の外（島 ${p.isle.inert}・見出し ${p.head.inert}）が押せる`);
    ok("shut", !p.panel.inert && !p.stage.inert, "板まで押せない");
    ok("shut", !p.scrim.inert && !p.toast.inert, "幕か知らせの層まで押せない（外を押して閉じられない）");
    open();
    open();
    ok("shut", !p.isle.inert && !p.head.inert, "閉じても押せないまま");
  }
  {
    const p = page();
    const a = p.shut(p.panel);
    const b = p.shut(p.second);
    b();
    ok("stack", p.isle.inert && !p.panel.inert, "上の1枚を閉じると、下の板の外まで押せる");
    a();
    ok("stack", !p.isle.inert && p.off.inert, "元から押せないものを、押せるようにした");
  }
  let n = 0;
  for (const [path, text] of Object.entries(src.files)) {
    if (OLD.has(path) || !text.includes("aria-modal")) continue;
    const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText() === "aria-modal" && a.initializer?.text === "true")) {
        n++;
        const has = node.children.some((c) => ts.isJsxSelfClosingElement(c) && c.tagName.getText() === "Modal4");
        ok("all", has, `${path}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1} の板に <Modal4 /> が無い`);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  ok("all", n >= 10, `板が ${n} 個しか読めない`);
  return bad;
}

const swap = (c) => {
  const file = c[2] === "inert" ? INERT : FILES[c[2]];
  if (file.split(c[3]).length !== 2) {
    console.log(`✕ 対照 ${c[0]} の当て先が1つでない`);
    process.exit(2);
  }
  const out = file.replace(c[3], () => c[4]);
  return c[2] === "inert" ? { inert: out, files: FILES } : { inert: INERT, files: { ...FILES, [c[2]]: out } };
};
const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = run(ctl0 ? swap(ctl0) : { inert: INERT, files: FILES });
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
