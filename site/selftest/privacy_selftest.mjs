/**
 * **プライバシーポリシーの「島のくらしで保存するもの」が、本当に保存している欄を全部載せているか。**
 *
 *     node site/selftest/privacy_selftest.mjs
 *
 * 起きたこと（2026-12-23 の点検）: 島のくらしの書類の欄が Ver.4 で増えた（趣味のレベル・ペット・物語・旅・スタミナほか）のに、
 * 面は前の版の「かまどと冒険の用事」のままだった。名前もアイコンも「出さない」にした人のキャラクターが島を歩いて見えることも、
 * どこにも書いていなかった。面はログインの審査に出している URL なので、書いてあることと保存しているものが違うと審査で落ちる。
 *
 * 足:
 *  1. fields 書類の型（`functions/src/game/v4/shape.ts` の `Life4`）の欄が、全部 `LIFE_STORED` の `fields` に在り、無い欄を載せていない
 *  2. both   表の行は、どれも日本語と英語の両方を持ち、面の2つの節が同じ表から出している
 *  3. walk   島を歩く姿の印（`gameWalk`）を書くことと、名前・アイコンの選択にかかわらず見えることを、両方の言葉で書いている
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}
const PAGE = readFileSync(join(SITE, "app", "privacy", "page.tsx"), "utf8");
const SHAPE = readFileSync(join(SITE, "..", "functions", "src", "game", "v4", "shape.ts"), "utf8");

/** 面に載せない欄（理由つき） */
const HIDDEN = {
  ads: "広告を見た回数。広告は出していない（出すときは、面の「広告の仕組みは使っていません」と一緒に直す）",
  adTicket: "広告の途中の印。同じ",
};

const tree = (src, name) => ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const walk = (n, f) => (f(n), ts.forEachChild(n, (c) => walk(c, f)));

/** 型 `Life4` の欄の名前 */
function lifeFields(src) {
  let out = null;
  walk(tree(src, "shape.ts"), (n) => {
    if (ts.isTypeAliasDeclaration(n) && n.name.text === "Life4" && ts.isTypeLiteralNode(n.type)) out = n.type.members.map((m) => m.name.getText());
  });
  if (!out?.length) stop("shape.ts の Life4 が読めない");
  return out;
}
/** 面の表の行 */
function rows(src) {
  let out = null;
  walk(tree(src, "page.tsx"), (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === "LIFE_STORED" && n.initializer && ts.isArrayLiteralExpression(n.initializer)) {
      out = n.initializer.elements.map((e) => Object.fromEntries(e.properties.map((p) => [p.name.getText(), p.initializer.text])));
    }
  });
  if (!out?.length) stop("privacy/page.tsx の LIFE_STORED が読めない");
  return out;
}

function run(page, shape) {
  const bad = { fields: [], both: [], walk: [] };
  const list = rows(page);
  const told = list.flatMap((r) => r.fields.split(" "));
  const real = lifeFields(shape);
  for (const f of real) if (!told.includes(f) && !(f in HIDDEN)) bad.fields.push(`${f} を保存しているのに、面に無い`);
  for (const f of told) if (!real.includes(f)) bad.fields.push(`${f} は、もう保存していない`);
  for (const r of list) if (!r.ja || !r.en) bad.both.push(`${r.fields}: 片方の言葉が無い`);
  for (const k of ["s.ja", "s.en"]) if (!new RegExp(`LIFE_STORED\\.map[^<]*<li key=\\{s\\.fields\\}>\\{${k.replace(".", "\\.")}\\}`).test(page)) bad.both.push(`${k} の節が、表から出していない`);
  for (const w of ["島を歩く姿の印", "の選択にかかわらず出ます", "A mark of your walking figure", "whether or not you chose to show your name or icon on the island"]) if (!page.includes(w)) bad.walk.push(`「${w}」が無い`);
  return Object.entries(bad).filter(([, v]) => v.length);
}

let fell = 0;
const say = (ok, m) => {
  if (!ok) fell++;
  console.log(`${ok ? "ok    " : "落ちた"} ${m}`);
};
const real = run(PAGE, SHAPE);
say(!real.length, real.length ? real.map(([k, v]) => `${k}: ${v.join(" / ")}`).join(" ・ ") : "面と、保存している欄が合っている");
const swap = (src, a, b) => (src.split(a).length === 2 ? src.replace(a, b) : stop(`対照の当て先が1つでない: ${a}`));
for (const [name, want, page, shape] of [
  ["保存する欄が1つ増えた", "fields", PAGE, swap(SHAPE, "export type Life4 = {\n", "export type Life4 = {\n  mood: string;\n")],
  ["面からペットの行を落とした", "fields", swap(PAGE, 'fields: "pets petState"', 'fields: "pets"'), SHAPE],
  ["英語の節だけ、前の版の一覧に戻した", "both", swap(PAGE, "<li key={s.fields}>{s.en}</li>", "<li>Your cooking and errand jobs</li>"), SHAPE],
  ["歩く姿が見えることを書いていない（直す前）", "walk", swap(PAGE, "島を歩く姿の印（キャラクター", "印（キャラクター").replaceAll("島を歩く姿の印", "印"), SHAPE],
]) {
  const red = run(page, shape).map(([k]) => k);
  say(red.length === 1 && red[0] === want, `対照 ${name} → 赤 ${red.join("・") || "なし"}（狙いは ${want}）`);
}
process.exit(fell ? 1 : 0);
