/**
 * **品の名前が、いちばん狭いマスでも語の途中で折れず、切れずに読めるか。美食家の料理に、切りそろえた写真が在るか。**（VU-60・VU-22）
 *
 *     node site/selftest/gamev4_names_selftest.mjs
 *     BREAK=nosplit node site/selftest/gamev4_names_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと（2026-12-22 の点検）: 360 の幅で「チキンクリームシ…」「ドーナ／ツ」「アクアパッ／ツァ」と折れ・切れ、買う品の名前が
 * 最後まで読めなかった。いまは語のつなぎ目に切れ目を入れ（`ui/ItemCell4.tsx` の `brName4`）、箱はそこでだけ折る。
 * 品を足した人が、折れる所を足し忘れると赤くなる。
 *
 * 足:
 *  1. fit    どの品の名前も、切れ目で分けた1かたまりが6字まで（360 の幅のマス・12px）で、6字ずつ詰めて3行まで
 *  2. title  物語の題も、切れ目で分けた1かたまりが7字まで（ゲームの仕様のページの1列目。360 の幅で字の置き場が 112px・14px）
 *            （2026-12-24 の点検: 題だけ切れ目を通らず「ネクストレベ／ル」と折れていた）
 *  3. css    名前を出す箱が、切れ目のほかで折らない（`word-break: keep-all`）。ゲームの仕様のページの表も同じ切れ目を使う
 *  4. dine   クイズの料理の写真が、どれも切りそろえた写しの表に在り、写しの絵が置いてある（`tools/game/dine_thumb.py`）
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { must, readArray, readMap } from "../../tools/sprites/tsread.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const read = (...p) => readFileSync(join(SITE, ...p), "utf8");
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

const SRC = {
  cell: readFileSync(join(V4, "ui/ItemCell4.tsx"), "utf8"),
  pics: readFileSync(join(V4, "pics.ts"), "utf8"),
  place: readFileSync(join(V4, "screens/place/facility4.css"), "utf8"),
  eatery: readFileSync(join(V4, "screens/place/eatery4.css"), "utf8"),
  hobby: readFileSync(join(V4, "screens/hobby/hobby4.css"), "utf8"),
  rules: readFileSync(join(V4, "rules4.css"), "utf8"),
  rulesTsx: readFileSync(join(V4, "Rules4.tsx"), "utf8"),
  rulesPage: readFileSync(join(V4, "rulesPage4.ts"), "utf8"),
};

/** 画面に名前が出る品（料理・都市・食材・外食・珍品・名所・アプリ） */
const game = read("content/game.ts");
const c4 = readFileSync(join(SITE, "..", "functions/src/game/v4/content4.ts"), "utf8");
const list = (src, name, what, idKey = "id") => must(readArray(src, name, { keys: [idKey, "name"], idKey }), what).filter((x) => x.name);
const slugs = new Set([
  ...must(readArray(game, "GAME_RECIPES", { keys: ["slug"] }), "game.ts の GAME_RECIPES").map((x) => x.slug),
  ...must(readArray(c4, "NEW_DISHES4", { keys: ["id"], idKey: "id" }), "content4.ts の NEW_DISHES4").map((x) => x.id),
]);
const STOCK = join(SITE, "..", "tools/game/quiz/stock");
const dishes = readdirSync(STOCK).filter((x) => x.endsWith(".json")).map((x) => JSON.parse(readFileSync(join(STOCK, x), "utf8")).dish);
if (!dishes.length) stop("クイズの料理が1品も読めない");
const NAMES = [
  ...list(read("content/recipes.ts"), "RECIPES", "recipes.ts の RECIPES", "slug").filter((x) => slugs.has(x.slug)),
  ...list(game, "MATERIALS", "game.ts の MATERIALS"),
  ...list(game, "RARE_ITEMS", "game.ts の RARE_ITEMS"),
  ...list(game, "PLOTS", "game.ts の PLOTS"),
  ...list(c4, "CITIES4", "content4.ts の CITIES4"),
  ...list(c4, "CITY_FOODS4", "content4.ts の CITY_FOODS4"),
  ...list(c4, "NEW_RARES4", "content4.ts の NEW_RARES4"),
  ...list(read("content/apps.ts"), "APPS", "apps.ts の APPS", "slug"),
  ...dishes,
].map((x) => x.name);

/** `ItemCell4.tsx` から、名前の切れ目の3つの字だけを取り出して動かす */
async function split(src) {
  const f = ts.createSourceFile("x.tsx", src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const want = ["WORDS4", "wrapName4", "brName4"];
  const got = f.statements.filter((s) => ts.isVariableStatement(s) && want.includes(s.declarationList.declarations[0].name.text)).map((s) => s.getText(f));
  if (got.length !== want.length) stop(`ItemCell4.tsx の ${want.join("・")} がそろって読めない`);
  const js = ts.transpileModule(got.join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}
/** 物語の題（面が読む写しと同じもの） */
const book = ts.transpileModule(readFileSync(join(V4, "book4.gen.ts"), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const TITLES = (await import(`data:text/javascript;base64,${Buffer.from(book).toString("base64")}`)).BOOK4.chapters.map((c) => c.title);
if (!TITLES.length) stop("物語の題が1つも読めない");
const need = (ok, m) => {
  if (!ok) throw new Error(m);
};
/** 字の幅（全角1・半角の数字と英字は0.6） */
const width = (s) => [...s].reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0);
const MAX = 6;
const TITLE_MAX = 7;
/** CSS の、その選び手の1つ目の塊 */
const rule = (css, sel) => {
  const i = css.indexOf(`${sel} {`);
  return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
};

const LEGS = {
  async fit(s) {
    const { brName4 } = await split(s.cell);
    const bad = [];
    for (const name of NAMES) {
      let lines = 0;
      for (const row of brName4(name).split("\n")) {
        let w = Infinity;
        for (const part of row.split("\u200b")) {
          const n = width(part);
          if (n > MAX) bad.push(`${name}（「${part}」が${n}字）`);
          if (w + n > MAX) (lines++, (w = n));
          else w += n;
        }
      }
      if (lines > 3) bad.push(`${name}（${lines}行）`);
    }
    need(!bad.length, bad.join("・"));
  },
  async title(s) {
    const { brName4 } = await split(s.cell);
    const bad = TITLES.flatMap((t) => brName4(t).split(/[\n\u200b ）]/).filter((x) => width(x) > TITLE_MAX).map((x) => `${t}（「${x}」）`));
    need(!bad.length, bad.join("・"));
    need(s.rulesPage.includes("c.only ? { item: { t: c.only } }"), "行き先の一覧の食材が、切れ目を通らない（スマホで「ルーマニアのは／ちみつ」と折れる）");
    need(s.rulesPage.includes("b.chapters.map((c) => [{ item: { t: c.title } }"), "物語の題が、切れ目を通らない（スマホで「ネクストレベ／ル」と折れる）");
  },
  async css(s) {
    for (const [file, sel] of [["place", ".pl4-name"], ["place", ".pl4-pick-t > b"], ["eatery", ".ea4-own b"], ["eatery", ".ea4-name b"], ["hobby", ".hb5-cell-name"], ["rules", ".r4-name > span"], ["rules", ".r4-item > span"]]) {
      need(rule(s[file], sel).includes("word-break: keep-all"), `${sel} が、語の途中でも折る`);
    }
    need(s.rulesTsx.includes("{brName4(c.item.t)}"), "ゲームの仕様のページの表の名前に、切れ目が無い（スマホで「ティミショア／ラ」と折れる）");
    need(s.rulesTsx.includes("{wrapName4(x.t)}"), "ゲームの仕様のページの品の並びに、切れ目が無い（スマホで「ルーマニアのは／ちみつ」と折れる）");
  },
  async dine(s) {
    const map = Object.fromEntries(readMap(s.pics, "DINE_THUMB4"));
    const bad = dishes.filter((d) => map[d.photo] !== d.id || !existsSync(join(SITE, "public/game/dine", `${d.id}.webp`))).map((d) => d.name);
    need(!bad.length, `切りそろえた写しが無い: ${bad.join("・")}（python3 tools/game/dine_thumb.py で焼き、pics.ts の表に足す）`);
  },
};

const BREAKS = {
  nosplit: ["切れ目を入れない（直す前）", "fit", "cell", "アクア|", ""],
  autowrap: ["名前の箱を、どこでも折れるようにする（直す前）", "css", "hobby", "word-break: keep-all;\n  overflow-wrap: anywhere;\n}", "overflow-wrap: anywhere;\n}"],
  rulesname: ["ゲームの仕様のページの表の名前に、切れ目を入れない（直す前）", "css", "rulesTsx", "{brName4(c.item.t)}", "{c.item.t}"],
  rulesitem: ["ゲームの仕様のページの品の並びに、切れ目を入れない（直す前）", "css", "rulesTsx", "{wrapName4(x.t)}", "{x.t}"],
  rulestitle: ["物語の題を、字のまま出す（直す前）", "title", "rulesPage", "[{ item: { t: c.title } }", "[c.title"],
  nothumb: ["写しの表から1品落とす", "dine", "pics", '  "/travel/north-macedonia/skopje/panpan-480.webp": "bakery",\n', ""],
};
async function run(s) {
  const red = [];
  for (const [k, f] of Object.entries(LEGS)) {
    try {
      await f(s);
    } catch (e) {
      red.push([k, e.message]);
    }
  }
  return red;
}
const broken = ([, , file, a, b]) => {
  if (SRC[file].split(a).length !== 2) stop(`対照の当て先が1つでない: ${a}`);
  return { ...SRC, [file]: SRC[file].replace(a, () => b) };
};
const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const red = await run(broken(BREAKS[one]));
  for (const [k, m] of red) console.log(`落ちた ${k}: ${m}`);
  process.exit(red.length ? 1 : 0);
}
let bad = 0;
const red = await run(SRC);
for (const k of Object.keys(LEGS)) {
  const m = red.find((x) => x[0] === k)?.[1];
  console.log(m ? `落ちた ${k}: ${m}` : `ok     ${k}`);
  if (m) bad++;
}
for (const [k, b] of Object.entries(BREAKS)) {
  const got = (await run(broken(b))).map((x) => x[0]);
  const ok = got.join() === b[1];
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k}（${b[0]}）→ 赤 ${got.join("・") || "なし"}`);
  if (!ok) bad++;
}
console.log(`名前 ${NAMES.length} 個`);
process.exit(bad ? 1 : 0);
