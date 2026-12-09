/**
 * 案内の帯の1行（`components/game/tutorial.ts` の `say`）が、スマホの帯の2行（約24字）に収まり、
 * 施設を押すタイル・板の名前（`words.ts` の `NAMES`）で呼んでいるかを見る。
 *
 * 帯はスマホで2行まで（`game.css` の `.play-band p` の line-clamp）。はみ出すと「これで、ひととおり
 * おしまい。建設クエストも見て…」のように末尾が切れ、どこを押すのかが読めない（レビュー r3 bugs）。
 * 帯の中の差し込み（料理の名前・施設の名前・おつかいの名前）は、**いちばん長いもの**で数える。
 *
 * 型を通さず字だけを読む（tutorial.ts は島の表をまるごと引くので、ここでは組まない）。焼き込みは `tools/sprites/tsread.mjs` で読む。
 * `node site/selftest/tutorial_words_selftest.mjs` で走る。赤なら終了コード 1。
 */

import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {arrayBody, codeOnly, fields, must, objects, readArray, readConst, skipString} from "../../tools/sprites/tsread.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(SITE, p), "utf8");
const LIMIT = 24;

/* 焼き込みの TS は、寄せた読み口（`tools/sprites/tsread.mjs`）で読む。自前の正規表現は生やさない（`tsread_selftest.mjs`） */
const tutorial = read("components/game/tutorial.ts");
const words = read("components/game/words.ts");
const game = read("content/game.ts");
const recipes = read("content/recipes.ts");

/* 施設の名前（words.ts の NAMES） */
const NAMES = readConst(words, "NAMES");

/* 島で作れる料理の名前（content/game.ts の GAME_RECIPES の slug → content/recipes.ts の name） */
const slugs = must(readArray(game, "GAME_RECIPES", {keys: ["slug"]}), "content/game.ts の GAME_RECIPES").map((r) => r.slug);
const nameOf = new Map();
for (const r of must(readArray(recipes, "RECIPES", {keys: ["slug", "name"]}), "content/recipes.ts の RECIPES")) if (!nameOf.has(r.slug)) nameOf.set(r.slug, r.name);
const dishes = slugs.map((s) => nameOf.get(s) ?? s);
const longestDish = dishes.reduce((a, b) => (b.length > a.length ? b : a), "");
/* はじめから持っている1品（`starter: true`。案内の最初の「焼いてみよう」はこの料理だけ） */
const starterSlug = objects(arrayBody(codeOnly(game), "GAME_RECIPES")).filter((o) => o.includes("starter: true")).map((o) => fields(o).slug)[0];
const starterDish = nameOf.get(starterSlug) ?? "";

/* おつかいの名前（いちばん長いもの） */
const tiers = must(readArray(game, "ERRAND_TIERS", {keys: ["name"], idKey: "id"}), "content/game.ts の ERRAND_TIERS").map((r) => r.name);
const longestTier = tiers.reduce((a, b) => (b.length > a.length ? b : a), "");

/* say: "…" と say: `…` を全部（字の切り出しは skipString。正規表現で TS の欄を読まない） */
const says = [];
for (let i = tutorial.indexOf("say:"); i >= 0; i = tutorial.indexOf("say:", i + 4)) {
  let j = i + 4;
  while (tutorial[j] === " ") j += 1;
  if (tutorial[j] !== '"' && tutorial[j] !== "`") continue;
  says.push(tutorial.slice(j + 1, skipString(tutorial, j)));
}

let bad = 0;
const ok = (cond, label, detail) => {
  console.log(`${cond ? "OK " : "NG "} ${label}  ${detail}`);
  if (!cond) bad += 1;
};

ok(Object.keys(NAMES).length >= 8, "words.ts の NAMES が読めた", Object.values(NAMES).join("・"));
ok(dishes.length >= 10 && longestDish.length > 0, "料理の名前が読めた", `${dishes.length}品・いちばん長い「${longestDish}」`);
ok(!!starterDish, "はじめの1品の名前が読めた", starterDish);
ok(tiers.length >= 3, "おつかいの名前が読めた", tiers.join("・"));

ok(says.length >= 10, "案内の字が読めた", `${says.length}行`);

for (const raw of says) {
  const filled = raw
    .replace(/\$\{NAMES\.(\w+)\}/g, (_, k) => NAMES[k] ?? `?${k}?`)
    .replace(/\$\{dishName\(STARTER\)\}/g, starterDish)
    .replace(/\$\{dishName\([^)]*\)\}/g, longestDish)
    .replace(/\$\{FIRST_ERRAND\.name\}/g, longestTier);
  ok(!filled.includes("${") && !filled.includes("?"), "差し込みが全部わかる", filled);
  ok([...filled].length <= LIMIT, `${LIMIT}字以内`, `${[...filled].length}字「${filled}」`);
}

/* 押すタイル・板の名前で呼ぶ（「建設クエスト」は図鑑の中の見出しで、押すボタンには無い） */
ok(!/建設クエスト/.test(says.join("\n")), "案内は「建設クエスト」と呼ばない（押すタイルは建物図鑑）", "");
ok(!/着せ替えの家/.test(says.join("\n")), "案内は「着せ替えの家」と呼ばない（きせかえ小屋）", "");

if (bad) {
  console.log(`\n${bad}件 赤`);
  process.exit(1);
}
console.log("\nぜんぶ通った");
