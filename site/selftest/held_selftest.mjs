/**
 * `site/lib/held.ts`（持たせた料理を絵に重ねる決まり。決定の記録 0057）の確かめ。
 *
 *     node site/selftest/held_selftest.mjs
 *
 * ## 何を見ているか
 *
 *  1. くらしで作れる料理（`GAME_RECIPES`）は、**どれも絵が引ける**（置き場にファイルが在る）
 *  2. 口から来た値は、幅（`WEAR_RANGE`）の中・絵の在る料理だけ通す。**丸めない**
 *  3. 位置は枠に対する割合で、`s` は枠の**短いほう**に対する正方形の一辺（C-13）
 *  4. 料理の絵は正方形の中に `contain`（縦横比を変えない）
 *  5. アラートの箱に収める範囲は、体と料理を合わせたもの
 *  6. 料理の名前の形は、サーバー（`functions/src/islandCharacter.ts` の `DISH_SLUG`）と同じ
 *  7. アラート（Expo）からも読むので、`@/` の道を使っていない
 *  8. `/me` の立ち位置（`MeHero`）は、Ver.4 の着せ替えを写した人には、アラートと同じ `wearOf` で決めた Ver.4 の品を出す
 *     （棚の答えの `wearing.wear4`。写していない人は前の持つ料理）。対照は字を1か所外した写し
 *
 * `held.ts` は**その場で tsc に通して**動かす（`cardplace_selftest.mjs` と同じ手）。
 * 写しを置くと、本体を直したのに確かめが古いまま通る。
 *
 * ## わざと壊すと赤くなる
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み立てて、狙った確かめだけが
 * 落ちることを見る（落ちなければ、その確かめは何も守っていない）。
 */

import {execFileSync} from "node:child_process";
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import { emitProject } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const nodeRequire = createRequire(import.meta.url);

const HELD_TS = join(SITE, "lib", "held.ts");

/**
 * `held.ts`（と読む2つ）を組み立てて読み込む。
 * @param {[string, string] | null} patch 外す守り（字の置き換え）。null なら本物
 */
function build(patch = null) {
  const work = mkdtempSync(join(tmpdir(), "held-src-"));
  const out = mkdtempSync(join(tmpdir(), "held-out-"));
  mkdirSync(join(work, "lib"));
  mkdirSync(join(work, "content"));
  cpSync(join(SITE, "content", "game.ts"), join(work, "content", "game.ts"));
  cpSync(join(SITE, "content", "recipes.ts"), join(work, "content", "recipes.ts"));
  /* 置き場所の計算は `heldBox.ts` に切り出した（全面が読む束に料理の表を運ばせないため）。
     外す守りは、その字がある側のファイルに当てる */
  const files = { "held.ts": readFileSync(HELD_TS, "utf8"), "heldBox.ts": readFileSync(join(SITE, "lib", "heldBox.ts"), "utf8") };
  if (patch) {
    const hit = Object.keys(files).find((f) => files[f].includes(patch[0]));
    if (!hit) throw new Error(`外す字が無い: ${patch[0]}`);
    files[hit] = files[hit].replace(patch[0], patch[1]);
  }
  for (const [f, src] of Object.entries(files)) writeFileSync(join(work, "lib", f), src);
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (patch) emitProject({compilerOptions: {module: "commonjs", target: "es2022", strict: true, rootDir: work, outDir: out}, files: [join(work, "lib", "held.ts")]});
  else execFileSync(TSC, [
    join(work, "lib", "held.ts"),
    "--outDir", out,
    "--rootDir", work,
    "--module", "commonjs",
    "--target", "es2022",
    "--strict",
    "--skipLibCheck",
  ], {stdio: "inherit"});
  return {
    H: nodeRequire(join(out, "lib", "held.js")),
    G: nodeRequire(join(out, "content", "game.js")),
  };
}

const near = (a, b) => Math.abs(a - b) < 1e-9;
const sameRect = (r, x, y, w, h) => near(r.x, x) && near(r.y, y) && near(r.w, w) && near(r.h, h);

/**
 * 確かめを全部回して、落ちた名前を返す。
 * @param {{H: any, G: any}} m 組み立てた本体
 * @param {boolean} loud 1行ずつ出すか
 * @return {string[]} 落ちた確かめ
 */
function run({H, G}, loud) {
  const failed = [];
  const check = (name, good, why = "") => {
    if (!good) failed.push(name);
    if (loud) console.log(`  ${good ? "ok" : "NG"}   ${name}${!good && why ? ` — ${why}` : ""}`);
  };

  /* 1 */
  const missing = G.GAME_RECIPES.filter((r) => {
    const src = H.dishSrc(r.slug);
    return !src || !existsSync(join(SITE, "public", src));
  }).map((r) => r.slug);
  check("1 くらしの料理は、どれも絵が引ける", missing.length === 0, missing.join(" "));
  /* 料理のスタンプは在るが、くらしでは作れない料理 */
  check("1b くらしに無い料理は、絵を引かない", H.dishSrc("egg-sandwich") === null && H.dishSrc("") === null);

  /* 2 */
  const ok = {dish: "biryani", x: 0.72, y: 0.58, s: 0.32};
  check("2a ふつうの値は通る", JSON.stringify(H.heldOf(ok)) === JSON.stringify(ok));
  check("2b 書類の形（slug）でも読める",
    H.heldOf({slug: "biryani", x: 0.72, y: 0.58, s: 0.32, at: "t", by: "u"})?.dish === "biryani");
  check("2c 幅の端は通る（s 0.15・0.6、x 0・1）",
    !!H.heldOf({...ok, s: G.WEAR_RANGE.s[0], x: 0}) && !!H.heldOf({...ok, s: G.WEAR_RANGE.s[1], y: 1}));
  check("2d 幅の外は丸めずに断る（s 0.9）", H.heldOf({...ok, s: 0.9}) === null);
  check("2e 幅の外は丸めずに断る（x -0.1・y 1.2・s 0.1）",
    H.heldOf({...ok, x: -0.1}) === null && H.heldOf({...ok, y: 1.2}) === null && H.heldOf({...ok, s: 0.1}) === null);
  check("2f 数でないものは断る", H.heldOf({...ok, x: "0.5"}) === null && H.heldOf({...ok, s: NaN}) === null);
  check("2g 絵の無い料理・形の違う名前は断る",
    H.heldOf({...ok, dish: "nope"}) === null && H.heldOf({...ok, dish: "../x"}) === null);
  check("2h 空・null は断る", H.heldOf(null) === null && H.heldOf({}) === null && H.heldOf("biryani") === null);
  check("2i 決まりの既定（WEAR_DEFAULT）に料理を入れれば通る",
    !!H.heldOf({...G.WEAR_DEFAULT, dish: "hottarakashi-bread"}));

  /* 3 */
  const sq = {dish: "biryani", x: 0.5, y: 0.5, s: 0.5};
  check("3a 横長の枠では、短いほう（高さ）に対する正方形",
    sameRect(H.heldRect(sq, 200, 100), 75, 25, 50, 50), JSON.stringify(H.heldRect(sq, 200, 100)));
  check("3b 縦長の枠では、短いほう（幅）に対する正方形",
    sameRect(H.heldRect(sq, 100, 300), 25, 125, 50, 50), JSON.stringify(H.heldRect(sq, 100, 300)));
  check("3c x・y は料理の中心（右下の端なら、半分はみ出す）",
    sameRect(H.heldRect({...sq, x: 1, y: 1, s: 0.2}, 100, 100), 90, 90, 20, 20),
    JSON.stringify(H.heldRect({...sq, x: 1, y: 1, s: 0.2}, 100, 100)));

  /* 4 */
  const box = {x: 0, y: 0, w: 100, h: 100};
  check("4a 横長の料理は、幅いっぱい・上下を空ける", sameRect(H.containIn(box, 2), 0, 25, 100, 50));
  check("4b 縦長の料理は、高さいっぱい・左右を空ける", sameRect(H.containIn(box, 0.5), 25, 0, 50, 100));
  check("4c 比が読めないうちは正方形のまま", sameRect(H.containIn(box, NaN), 0, 0, 100, 100));

  /* 5 */
  const u = H.heldUnion([0.25, 0.1, 0.5, 0.9], {dish: "biryani", x: 1, y: 0.5, s: 0.6}, 1);
  check("5a 体から外へ出た料理のぶん、範囲が広がる",
    near(u[0], 0.25) && near(u[1], 0.1) && near(u[0] + u[2], 1.3) && near(u[1] + u[3], 1), JSON.stringify(u));
  const v = H.heldUnion([0.1, 0.1, 0.8, 0.8], {dish: "biryani", x: 0.5, y: 0.5, s: 0.3}, 1);
  check("5b 体の中に収まる料理なら、範囲は体のまま", JSON.stringify(v) === JSON.stringify([0.1, 0.1, 0.8, 0.8]));
  const w = H.heldUnion([0.2, 0, 0.6, 1], {dish: "biryani", x: 0.5, y: 0, s: 0.4}, 2);
  check("5c 横長の枠（ar 2）でも、料理は正方形で数える（幅の割合は半分）",
    near(w[0], 0.2) && near(w[1], -0.2) && near(w[2], 0.6) && near(w[3], 1.2), JSON.stringify(w));

  return failed;
}

console.log("# 本物で回す");
const failed = run(build(), true);
let bad = failed.length;

/* 6・7 は字を読むだけ */
{
  const held = readFileSync(HELD_TS, "utf8");
  const srv = readFileSync(join(ROOT, "functions", "src", "islandCharacter.ts"), "utf8");
  const mine = /const SLUG = (\/[^\n]+\/);/.exec(held)?.[1];
  const theirs = /export const DISH_SLUG = (\/[^\n]+\/);/.exec(srv)?.[1];
  const same = !!mine && mine === theirs;
  if (!same) bad += 1;
  console.log(`  ${same ? "ok" : "NG"}   6 料理の名前の形がサーバーと同じ（${mine} / ${theirs}）`);
  const at = /from "@\//.test(held);
  if (at) bad += 1;
  console.log(`  ${at ? "NG" : "ok"}   7 \`@/\` の道を使っていない（アラートからも読む）`);

  /* 8: /me の立ち位置が、Ver.4 を写した人には Ver.4 の品を出す（2026-12-15。前は前の版の持つ料理だけを出していた） */
  const PASS = 'carry={shelf.s.st === "ok" && shelf.s.w.wearing.wear4 ? wearOf({ wear4: shelf.s.w.wearing.wear4 }).carry : undefined}';
  const DRAW = "carry !== undefined ? <HeldOver carry={carry} />";
  const wired = (page, hero) => page.includes(PASS) && /import \{[^}]*\bwearOf\b[^}]*\} from "@\/lib\/held"/.test(page) && hero.includes(DRAW);
  const page = readFileSync(join(SITE, "components", "me", "MyPage.tsx"), "utf8");
  const hero = readFileSync(join(SITE, "components", "me", "MeHero.tsx"), "utf8");
  const ok8 = wired(page, hero);
  if (!ok8) bad += 1;
  console.log(`  ${ok8 ? "ok" : "NG"}   8 /me の立ち位置が、Ver.4 を写した人には Ver.4 の品（wearOf）を出す`);
  const ctl8 = !wired(page.replace(PASS, ""), hero) && !wired(page, hero.replace(DRAW, "false ? null"));
  if (!ctl8) bad += 1;
  console.log(`  ${ctl8 ? "ok" : "NG"}   外す: /me で Ver.4 の品を渡さない・描かない → 8 が落ちる`);
}

/* ---------------- 対照 ---------------- */
const CONTROLS = [
  ["幅で断る", ["!within(o.s, WEAR_RANGE.s)", "!within(o.s, [0, 9])"], "2d 幅の外は丸めずに断る（s 0.9）"],
  ["短いほうの辺で測る", ["held.s * Math.min(w, h)", "held.s * w"], "3a 横長の枠では、短いほう（高さ）に対する正方形"],
  ["中心で置く", ["held.x * w - side / 2", "held.x * w"], "3c x・y は料理の中心（右下の端なら、半分はみ出す）"],
  ["料理の比を保つ", ["const h = ar >= 1 ? r.h / ar : r.h;", "const h = r.h;"], "4a 横長の料理は、幅いっぱい・上下を空ける"],
  ["体と料理を合わせる", ["const x1 = Math.max(body[0] + body[2], (r.x + r.w) / a);", "const x1 = body[0] + body[2];"],
    "5a 体から外へ出た料理のぶん、範囲が広がる"],
  ["くらしの料理だけ", ["for (const g of GAME_RECIPES) {", "for (const g of [...GAME_RECIPES, {slug: \"egg-sandwich\"}]) {"],
    "1b くらしに無い料理は、絵を引かない"],
];

console.log("\n# 対照（守りを1つ外すと、その確かめが落ちるか）");
for (const [what, patch, want] of CONTROLS) {
  let got;
  try {
    got = run(build(patch), false);
  } catch (e) {
    console.log(`  NG   ${what} — ${String(e)}`);
    bad += 1;
    continue;
  }
  const good = got.includes(want);
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   外す: ${what} → 落ちた: ${got.join(" / ") || "なし"}`);
}

console.log(bad ? `\nNG: 落ちた ${bad}` : "\nok: 落ちた 0");
process.exit(bad ? 1 : 0);
