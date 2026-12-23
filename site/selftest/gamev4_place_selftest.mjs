/**
 * **島のくらし Ver.4 の施設の画面（乗り場・宿の台所・レシピ屋・売店・市場・飲食店・塔・ペットの家・ショート編集所）が、
 * 遊ぶ人の画面として決まりどおりか。**
 * （`docs/island-game-v4-screens.md` VU-7・VU-8・VU-10・VU-12・VU-60・VU-61、Q-6）
 *
 *     node site/selftest/gamev4_place_selftest.mjs
 *     BREAK=bench node site/selftest/gamev4_place_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（読むファイルが無い）。
 *
 * 足（確かめ）:
 *  1. wire    島の画面（`Isle4.tsx`）が、施設の板を `screens/place/` の画面で開き、検証用の画面
 *             （`TravelBench`・`CookBench`・`ShopBench`・`MarketBench`・`GourmetBench`・`PhotoBench`・`PetBench`・
 *             `StudioBench`）を読み込まない。施設の画面は自分の枠を持つ（`SCREENS4`）。台所とレシピ屋は板の名前で
 *             分ける（台所の戸口は `cook`・レシピ屋の戸口は `recipe`）。ショート編集所は島の施設の戸口（`seedShed`）
 *             からだけ開く（VU-16）
 *  2. words   施設の画面の字に、選択欄（`<select`）と内輪の言い方（VU-8 の「旅枠」「合図」「星の上限」「コンロ台数」ほか）が無い
 *  3. kitchen 宿の台所は料理を作るだけ。食べる・売る・買う・レシピを買うを送らない（Q-6）
 *  4. sell    売店の「売る」は、くらしの全体（食材・料理・動画素材・写真素材）から行を作る（V-B07-1）
 *  5. pics    市場は、口が返した素材の絵（`market.pics`）で品の絵を引く（VU-10。売り台の品は持ち物に無いことがある）
 *
 * どの足にも、守りを1本外すと狙った足だけが赤くなる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 読むのは字だけ（組み立てない）。型は `npx tsc --noEmit` が見る。
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const V4 = join(HERE, "..", "components", "game", "v4");
const PLACE = join(V4, "screens", "place");
/** 料理の遊び（板は無い。コンロの前で遊ぶ。決定の記録 0125） */
const COOK = join(V4, "world", "cook");

const stop = (why) => {
  console.log(`見張れません: ${why}`);
  process.exit(2);
};
if (!existsSync(PLACE)) stop("screens/place/ が無い");

const SRC = { "Isle4.tsx": readFileSync(join(V4, "Isle4.tsx"), "utf8") };
for (const f of readdirSync(PLACE)) if (/\.tsx?$/.test(f)) SRC[`place/${f}`] = readFileSync(join(PLACE, f), "utf8");
for (const f of readdirSync(COOK)) if (/\.tsx?$/.test(f)) SRC[`cook/${f}`] = readFileSync(join(COOK, f), "utf8");
if (!SRC["cook/Layer.tsx"] || !SRC["cook/useStoves4.ts"]) stop("world/cook/ が無い");
for (const f of ["Station4", "RecipeShop4", "Store4", "MarketPlace4", "Eatery4", "Tower4", "PetHouse4", "EditRoom4"]) {
  if (!SRC[`place/${f}.tsx`] && !SRC[`place/${f}.ts`]) stop(`place/${f} が無い`);
}

/** 対照: [名前, 赤くなるはずの足, ファイル, 外す字, 入れる字] */
const BREAKS = [
  ["bench", "wire", "Isle4.tsx", 'import Station4 from "./screens/place/Station4";', 'import Station4 from "./TravelBench";'],
  ["sheet", "wire", "Isle4.tsx", '"store", "market", "cook", "recipe", "travel"', '"store", "market", "cook", "travel"'],
  ["norecipe", "wire", "Isle4.tsx", '        recipe: "recipe",\n', '        recipe: "cook",\n'],
  ["benchpet", "wire", "Isle4.tsx", 'import PetHouse4 from "./screens/place/PetHouse4";', 'import PetHouse4 from "./PetBench";'],
  ["menustudio", "wire", "Isle4.tsx", "const openBoard = useCallback((id: Board4) => {\n", "const openBoard = useCallback((id: Board4) => {\n    if (id === \"bag\") return setSheet({ kind: \"studio\" });\n"],
  ["select", "words", "place/Station4.tsx", "<ul className=\"st4-pick is-ride\"", "<select className=\"st4-pick\"></select><ul className=\"st4-pick is-ride\""],
  ["selectpet", "words", "place/PetHouse4.tsx", '<ul className="u4-grid pt5-dishes">', '<select className="pt5-dishes"></select><ul className="u4-grid pt5-dishes">'],
  ["inner", "words", "place/Station4.tsx", "荷物が届いたら、次の旅に出られます", "旅枠があいたら、次の旅に出られます"],
  ["eat", "kitchen", "cook/Layer.tsx", "    keepLast(d.id);\n", '    keepLast(d.id);\n    void call({ type: "dish.eat", key: "d:x" });\n'],
  ["mediaonly", "sell", "place/Store4.tsx", "sellRows4(view as View4 & SellIn4)", "sellRows4({ shop } as View4 & SellIn4)"],
  ["nopics", "pics", "place/MarketPlace4.tsx", "pics: m?.pics", "pics: undefined"],
];
const LEGS = ["wire", "words", "kitchen", "sell", "pics"];

/** 注記を外した字（`/* *\/` と行の `//`。字の中の `https://` は残す） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** 施設の板と、それを開く画面 */
const BOARDS = {
  travel: ["Station4"],
  store: ["Store4"],
  market: ["MarketPlace4"],
  recipe: ["RecipeShop4"],
  gourmet: ["Eatery4"],
  photo: ["Tower4"],
  pet: ["PetHouse4"],
};
const BENCHES = ["TravelBench", "CookBench", "ShopBench", "MarketBench", "GourmetBench", "PhotoBench", "PetBench", "StudioBench"];
/** 画面に出さない内輪の言い方（VU-8）と、数で出さないもの（VU-61） */
const INNER = ["旅枠", "合図", "星の上限", "コンロ台数", "熟練", "経験値", "XP", "スロット", "習熟"];

function check(src) {
  const out = {};
  const isle = src["Isle4.tsx"];
  const place = Object.entries(src).filter(([k]) => k.startsWith("place/") || k.startsWith("cook/"));

  out.wire = (() => {
    for (const b of BENCHES) {
      if (new RegExp(`from "\\./${b}"`).test(isle)) return `島の画面が ${b} を読み込む`;
      for (const [k, s] of place) if (s.includes(`${b}"`)) return `${k} が ${b} を読み込む`;
    }
    const from = isle.indexOf("const boardOf = ");
    const to = isle.indexOf("const sheets = ");
    if (from < 0 || to < from) return "boardOf が見つからない";
    const body = isle.slice(from, to);
    for (const [board, screens] of Object.entries(BOARDS)) {
      const at = body.indexOf(`case "${board}":`);
      if (at < 0) return `case "${board}" が無い`;
      const next = body.indexOf("case ", at + 6);
      const arm = body.slice(at, next < 0 ? undefined : next);
      for (const name of screens) {
        if (!new RegExp(`import ${name} from "\\./screens/place/${name}";`).test(isle)) return `${name} を screens/place/ から読み込まない`;
        if (!arm.includes(`<${name} `)) return `case "${board}" が ${name} を開かない`;
      }
    }
    const own = /const SCREENS4[^\n]*new Set<Board4>\(\[([^\]]*)\]\)/.exec(isle);
    if (!own) return "SCREENS4 が見つからない";
    for (const board of Object.keys(BOARDS)) if (!own[1].includes(`"${board}"`)) return `${board} が自分の枠を持つ画面（SCREENS4）に無い`;
    /* 戸口 → 板（台所は cook・レシピ屋は recipe。着いた戸口を覚える状態に頼らない） */
    const spot = /const board: Record<string, Board4> = \{([^}]*)\}/.exec(isle);
    if (!spot) return "戸口から板を引く表が見つからない";
    // 字のまま当てる（正規表現にすると `: "` が tsread の見張りに「TS を字で読む読み手」と数えられる）
    if (!spot[1].includes('kitchen: "cook",')) return "台所の戸口が台所の板を開かない";
    if (!spot[1].includes('recipe: "recipe",')) return "レシピ屋の戸口がレシピ屋の板を開かない";
    if (/\bcookAt\b/.test(bare(isle))) return "台所とレシピ屋を、着いた戸口を覚える状態で分けている（板の名前で分ける）";
    /* ショート編集所は島の戸口（seedShed）からだけ開き、編集所の画面を描く（VU-16） */
    /* ログインを確かめている途中に戸口で押した人は、確かめられたら続きが開く（`then`。押し直させない）。その1つは戸口の続きとして数えない */
    const code = bare(isle).replace('if (s.then === "studio") setSheet({ kind: "studio" });', "");
    const opens = code.split('setSheet({ kind: "studio" })').length - 1;
    if (opens !== 1) return `ショート編集所を開く所が ${opens} か所（島の戸口の1か所だけのはず）`;
    const shed = code.indexOf('id === "seedShed"');
    const open = code.indexOf('setSheet({ kind: "studio" })');
    if (shed < 0 || open < shed || open - shed > 400) return "ショート編集所が、島の戸口（seedShed）から開かない";
    if (!/import EditRoom4 from "\.\/screens\/place\/EditRoom4";/.test(isle) || !body.includes("<EditRoom4 ")) return "ショート編集所が EditRoom4 を描かない";
    return true;
  })();

  out.words = (() => {
    for (const [k, s] of place) {
      const b = bare(s);
      if (/<select\b/.test(b)) return `${k} に選択欄（<select）がある`;
      for (const w of INNER) if (b.includes(w)) return `${k} に内輪の言い方「${w}」がある`;
    }
    return true;
  })();

  out.kitchen = (() => {
    const kitchen = Object.keys(src).filter((k) => k.startsWith("cook/")).map((k) => bare(src[k])).join("\n");
    for (const t of ["dish.eat", "shop.sell", "shop.buy", "recipe.buy", "market.", "buff.use"]) {
      if (kitchen.includes(`"${t}`)) return `宿の台所が ${t} を送る（食べる・売る・買うは持ち物・売店・市場・レシピ屋）`;
    }
    if (!kitchen.includes('"cook.start"')) return "宿の台所が料理を始めない（cook.start が無い）";
    return true;
  })();

  out.sell = (() => {
    const s = bare(src["place/Store4.tsx"] ?? "");
    if (!/sellRows4\(view as View4 & SellIn4\)/.test(s)) return "売店の「売る」が、くらしの全体から行を作らない";
    if (!/sellBody4\(/.test(s)) return "売店の「売る」が、売る本文（sellBody4）で送らない";
    return true;
  })();

  out.pics = (() => {
    const s = bare(src["place/MarketPlace4.tsx"] ?? "");
    const look = bare(src["place/look4.ts"] ?? "");
    if (!/pics: m\?\.pics/.test(s)) return "市場が口の素材の絵（pics）を使わない";
    if (!/more\?\.pics\?\.\[key\]/.test(look)) return "品の絵の引き方が、口の素材の絵を見ない";
    return true;
  })();
  return out;
}

const apply = ([, , file, from, to]) => {
  const src = { ...SRC };
  if (!src[file]?.includes(from)) stop(`対照の字が ${file} に無い: ${from.slice(0, 60)}`);
  src[file] = src[file].replace(from, to);
  return src;
};

const only = process.env.BREAK;
if (only) {
  const b = BREAKS.find((x) => x[0] === only);
  if (!b) stop(`知らない BREAK: ${only}`);
  const got = check(apply(b));
  const red = LEGS.filter((l) => got[l] !== true);
  for (const l of LEGS) console.log(`  ${got[l] === true ? "ok" : "NG"}   ${l}${got[l] === true ? "" : ` — ${got[l]}`}`);
  process.exit(red.length ? 1 : 0);
}

console.log("# Ver.4 の施設の画面（乗り場・宿の台所・レシピ屋・売店・市場・飲食店・塔・ペットの家・ショート編集所）");
let bad = 0;
const base = check(SRC);
for (const l of LEGS) {
  const good = base[l] === true;
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   ${l}${good ? "" : ` — ${base[l]}`}`);
}
console.log("\n# 対照: 守りを1本ずつ外すと、狙った足だけが赤くなる");
for (const b of BREAKS) {
  const got = check(apply(b));
  const red = LEGS.filter((l) => got[l] !== true);
  const good = red.length === 1 && red[0] === b[1];
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   BREAK=${b[0]} → 落ちたのは ${red.join("・") || "なし"}${good ? " だけ" : `（${b[1]} だけのはず）`}`);
}
for (const l of LEGS) if (!BREAKS.some((b) => b[1] === l)) {
  bad += 1;
  console.log(`  NG   対照の無い足: ${l}`);
}
console.log(`\n足 ${LEGS.length} 本・対照 ${BREAKS.length} 本 / 落ちた ${bad}`);
process.exit(bad ? 1 : 0);
