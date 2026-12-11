/**
 * **島の上の字の帯（`.play-band`）に出る1行が、スマホ（390 幅）で切れずに入るか**を、
 * ブラウザに本物の `game.css` で描いて**行数で**見る（`tools/sprites/bandfit.mjs`）。
 *
 * 前は字数（24字）で見ていた。帯は本文 174px で文節で折るので、入る字数は語の切れ目しだいで 16〜20字まで揺れ、
 * 15行のうち13行が「…」で切れていても緑だった（レビュー r5 words・bugs）。だから字数では判定しない。
 *
 * 見る行（差し込みは**いちばん長いもの**で埋める。料理・材料・ペット・めずらしい品・おつかい・乗り物）:
 * - 案内（`tutorial.ts` の `say:`）… **2行まで**（帯の下に「つれていって」が付く。3行にすると島が隠れる）
 * - 締め（`tutorial.ts` の `GUIDE_END`）・断られた理由（`words.ts` の `WHY`・`UNCLAIMED_FULL`）・
 *   受け取ったもの（`components/game/*.tsx` の `say(…)` の字）… **3行まで**、かつ切れない
 *
 * 併せて、案内は押すタイル・板の名前（`words.ts` の `NAMES`）で呼ぶこと、帯に料理の名前を入れないことを見る。
 *
 * **ブラウザが無い箱**（CI の selftest の job には playwright-core が無い）では、字の幅の目安で見る:
 * 全角1字＝13px、1行＝本文の幅 174px ÷ 13 ＝ 13字、文節で折る余白に1行あたり3字を引く（1行10字）。
 * 目安は、描いて測った行数より厳しめに出るように置いた（いまの字で、目安の赤が描いた緑より先に出る）。目安で見たことは出力に必ず出す。
 * `TUTORIAL_WORDS_NO_BROWSER=1` で、ブラウザのある箱でも目安の側を回せる（CI と同じ判定を手元で見る）。
 *
 * **落ちる対照も1本測る**: 前に切れていた最初の案内（「かまどの広場で、ほったらかしパンを焼いてみよう」）が、
 * 2行に収まらないと判定されること。測り方が壊れて何でも1行に出ると、全部緑になるので
 *
 * 型を通さず字だけを読む（焼き込みは `tools/sprites/tsread.mjs` で読む。正規表現で TS の欄を読まない）。
 * `node site/selftest/tutorial_words_selftest.mjs` で走る。赤なら終了コード 1。
 */

import {readdirSync, readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {arrayBody, closeAt, codeOnly, fields, must, objects, readArray, readConst, skipString, stringsIn} from "../../tools/sprites/tsread.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(SITE, p), "utf8");

/** 行数の上限（案内は2行、知らせは3行） */
const GUIDE_LINES = 2;
const TOAST_LINES = 3;
/** ブラウザが無いときの目安（1行に入る字。上の頭の注を見よ） */
const FALLBACK_PER_LINE = 10;

const tutorial = read("components/game/tutorial.ts");
const words = read("components/game/words.ts");
const game = read("content/game.ts");
const recipes = read("content/recipes.ts");
const rides = read("components/game/rides.ts");

/* ---------------------------------------------------------------- 差し込みの、いちばん長いもの */

const longest = (xs) => xs.reduce((a, b) => ([...b].length > [...a].length ? b : a), "");
const NAMES = readConst(words, "NAMES");
/* メニューの趣味のタイルの名前（`words.ts` の HOBBY_TILE。案内が「メニューの〇〇を開いてみよう」で差し込む） */
const HOBBY_TILE = readConst(words, "HOBBY_TILE");
const slugs = must(readArray(game, "GAME_RECIPES", {keys: ["slug"]}), "content/game.ts の GAME_RECIPES").map((r) => r.slug);
const nameOf = new Map();
for (const r of must(readArray(recipes, "RECIPES", {keys: ["slug", "name"]}), "content/recipes.ts の RECIPES")) if (!nameOf.has(r.slug)) nameOf.set(r.slug, r.name);
const dishes = slugs.map((s) => nameOf.get(s) ?? s);
const materials = must(readArray(game, "MATERIALS", {keys: ["name"], idKey: "id"}), "content/game.ts の MATERIALS").map((r) => r.name);
const pets = must(readArray(game, "PETS", {keys: ["name"], idKey: "id"}), "content/game.ts の PETS").map((r) => r.name);
const rares = must(readArray(game, "RARE_ITEMS", {keys: ["name"], idKey: "id"}), "content/game.ts の RARE_ITEMS").map((r) => r.name);
const tiers = must(readArray(game, "ERRAND_TIERS", {keys: ["name"], idKey: "id"}), "content/game.ts の ERRAND_TIERS").map((r) => r.name);
/* 乗り物の名前（`rides.ts` の RIDES の name）。tsread の fields で1つずつ読む */
const rideList = (() => {
  const src = codeOnly(rides);
  const at = src.indexOf("export const RIDES");
  const open = src.indexOf("{", src.indexOf("=", at));
  const body = rides.slice(open + 1, closeAt(src, open));
  return objects(body).map((o) => fields(o).name).filter(Boolean);
})();

const L = {
  dish: longest(dishes),
  item: longest([...dishes, ...materials, ...rares]),
  material: longest(materials),
  pet: longest(pets),
  tier: longest(tiers),
  ride: longest(rideList),
};
const starterSlug = objects(arrayBody(codeOnly(game), "GAME_RECIPES")).filter((o) => o.includes("starter: true")).map((o) => fields(o).slug)[0];
const starterDish = nameOf.get(starterSlug) ?? "";

/** `${…}` の中身から、入りうるいちばん長い字 */
function fill(expr) {
  const e = expr.trim();
  const lits = stringsIn(e);
  if (lits.length) return longest(lits.map((x) => x.replace(/\$\{([^}]*)\}/g, (_, x2) => fill(x2) ?? "?")));
  let m;
  if ((m = /^NAMES\.(\w+)$/.exec(e))) return NAMES[m[1]];
  if ((m = /^HOBBY_TILE\.(\w+)$/.exec(e))) return HOBBY_TILE?.[m[1]] ?? null;
  /* 全景で押した店・遊びの場所の名前（PlayLayer の farTap。行き方の表の店の名前＝NAMES のどれか） */
  if (e === "name") return longest(Object.values(NAMES));
  if (/^(FIRST_ERRAND|tier)\.name$/.test(e)) return L.tier;
  if (/^rideOf\(.*\)\.name$/.test(e)) return L.ride;
  if (/^dishName\(/.test(e)) return L.dish;
  if (/^materialName\(/.test(e)) return L.material;
  if (/^(it\.name|itemName\(.*\))$/.test(e)) return L.item;
  if (/^(pet|pet\.name)$/.test(e)) return L.pet;
  if (/^countWord\(/.test(e)) return "10こ";
  if (/^(MARKET\.maxListings|RECIPE_STARS_TO_UNLOCK)$/.test(e)) return "5";
  if (/^(n|got|coins|o\.coins|o\.n)$/.test(e)) return "999";
  return null;
}
function filled(raw) {
  let unknown = "";
  const text = raw.replace(/\$\{([^}]*)\}/g, (_, e) => {
    const v = fill(e);
    if (v == null) unknown = e;
    return v ?? "";
  });
  return {text, unknown};
}

/* ---------------------------------------------------------------- 見る行を集める */

/** 案内の `say:`（2行まで） */
const rows = [];
for (let i = tutorial.indexOf("say:"); i >= 0; i = tutorial.indexOf("say:", i + 4)) {
  let j = i + 4;
  while (tutorial[j] === " ") j += 1;
  if (tutorial[j] !== '"' && tutorial[j] !== "`") continue;
  rows.push({from: "tutorial.ts say", raw: tutorial.slice(j + 1, skipString(tutorial, j)), toast: false});
}
const guideCount = rows.length;
/* 締めの1行 */
{
  const at = tutorial.indexOf("export const GUIDE_END");
  const q = tutorial.indexOf('"', at);
  if (at >= 0) rows.push({from: "tutorial.ts GUIDE_END", raw: tutorial.slice(q + 1, skipString(tutorial, q)), toast: true});
}
/* 断られた理由 */
for (const [k, v] of Object.entries(readConst(words, "WHY") ?? {})) rows.push({from: `words.ts WHY.${k}`, raw: v, toast: true});
{
  const at = words.indexOf("export const UNCLAIMED_FULL");
  const q = words.indexOf('"', at);
  if (at >= 0) rows.push({from: "words.ts UNCLAIMED_FULL", raw: words.slice(q + 1, skipString(words, q)), toast: true});
}
/* パネルが帯に出す字（`say(…)`・`say?.(…)` の中の字） */
const GAME = join(SITE, "components", "game");
for (const f of readdirSync(GAME).filter((x) => x.endsWith(".tsx")).sort()) {
  const src = readFileSync(join(GAME, f), "utf8");
  const code = codeOnly(src);
  for (let i = code.indexOf("say"); i >= 0; i = code.indexOf("say", i + 3)) {
    if (/[\w$]/.test(code[i - 1] ?? "") || !/^say(\?\.)?\(/.test(code.slice(i, i + 6))) continue;
    const open = code.indexOf("(", i);
    const arg = src.slice(open + 1, closeAt(code, open));
    for (const lit of stringsIn(arg)) rows.push({from: `${f} say`, raw: lit, toast: true});
  }
}

/* ---------------------------------------------------------------- 測る */

let bad = 0;
const ok = (cond, label, detail = "") => {
  console.log(`${cond ? "OK " : "NG "} ${label}  ${detail}`);
  if (!cond) bad += 1;
};

ok(Object.keys(NAMES).length >= 8, "words.ts の NAMES が読めた", Object.values(NAMES).join("・"));
ok(dishes.length >= 10 && !!L.dish, "料理の名前が読めた", `${dishes.length}品・いちばん長い「${L.dish}」`);
ok(!!starterDish, "はじめの1品の名前が読めた", starterDish);
ok(tiers.length >= 3 && rideList.length >= 3 && pets.length >= 1, "おつかい・乗り物・ペットの名前が読めた", `${L.tier}・${L.ride}・${L.pet}`);
ok(guideCount >= 10, "案内の字が読めた", `${guideCount}行`);
ok(rows.length - guideCount >= 30, "知らせの字が読めた（締め・WHY・パネルの say）", `${rows.length - guideCount}行`);

const items = rows.map((r) => ({...r, ...filled(r.raw)}));
for (const it of items) if (it.unknown) ok(false, "差し込みの長さが分かる（fill に足す）", `${it.from}「${it.raw}」の \${${it.unknown}}`);

/** 落ちる対照（前に「…」で切れていた最初の案内） */
const CONTROL = `かまどの広場で、${starterDish}を焼いてみよう`;
let measured = null;
let why = "ブラウザを使わない指定";
if (!process.env.TUTORIAL_WORDS_NO_BROWSER) {
  try {
    const {measureBand} = await import("../../tools/sprites/bandfit.mjs");
    measured = await measureBand([...items.map((x) => ({text: x.text, toast: x.toast})), {text: CONTROL, toast: false}], {width: 390});
  } catch (e) {
    why = String(e?.message ?? e).split("\n")[0];
  }
}

if (measured) {
  const control = measured.pop();
  console.log(`\n── 390 幅に描いて測った（本文 ${measured[0]?.width ?? "?"}px）`);
  ok(control.lines > GUIDE_LINES, "落ちる対照: 前に切れていた案内は、2行に入らないと出る", `${control.lines}行「${control.text}」`);
  measured.forEach((m, i) => {
    const it = items[i];
    const max = it.toast ? TOAST_LINES : GUIDE_LINES;
    ok(!m.clipped && m.lines <= max, `${max}行まで・切れない`, `${m.lines}行 ${it.from}「${m.text}」`);
  });
} else {
  console.log(`\n── ブラウザが無いので、字の幅の目安（1行 ${FALLBACK_PER_LINE}字）で見る（${why}）`);
  ok([...CONTROL].length > GUIDE_LINES * FALLBACK_PER_LINE, "落ちる対照: 前に切れていた案内は、目安でも2行に入らないと出る", `${[...CONTROL].length}字「${CONTROL}」`);
  for (const it of items) {
    const max = it.toast ? TOAST_LINES : GUIDE_LINES;
    const n = [...it.text].length;
    ok(n <= max * FALLBACK_PER_LINE, `目安で${max}行まで`, `${n}字 ${it.from}「${it.text}」`);
  }
}

/* 押すタイル・板の名前で呼ぶ（「建設クエスト」は図鑑の中の見出しで、押すボタンには無い） */
const guides = items.slice(0, guideCount).map((x) => x.text).join("\n");
ok(!/建設クエスト/.test(guides), "案内は「建設クエスト」と呼ばない（押すタイルは建物図鑑）");
ok(!/着せ替えの家/.test(guides), "案内は「着せ替えの家」と呼ばない（きせかえ小屋）");
/* 料理の名前は帯に入れない（行き先のパネルで光らせる。レビュー r5 words） */
ok(!dishes.some((d) => d.length > 2 && guides.includes(d)), "案内に料理の名前を入れない", "");
/* 動詞・依頼主・きせかえの言い方をそろえる（レビュー r5 words） */
const all = items.map((x) => x.text).join("\n");
ok(!/納め/.test(all), "帯は「納める」と言わない（とどける）");
ok(!/身に付け/.test(all), "帯は「身に付ける」と言わない（手に持つ）");

if (bad) {
  console.log(`\n${bad}件 赤`);
  process.exit(1);
}
console.log("\nぜんぶ通った");
