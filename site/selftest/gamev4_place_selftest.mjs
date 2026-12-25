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
 *             `StudioBench`）を読み込まない。施設の画面は自分の枠を持ち、どれにも同じものを渡す。台所とレシピ屋は板の名前で
 *             分ける（台所の戸口は `cook`・レシピ屋の戸口は `recipe`）。ショート編集所は島の施設の戸口（`seedShed`）
 *             からだけ開く（VU-16）
 *  2. words   施設の画面の字に、選択欄（`<select`）と内輪の言い方（VU-8 の「旅枠」「合図」「星の上限」「コンロ台数」ほか）が無い
 *  3. kitchen 宿の台所は料理を作るだけ。食べる・売る・買う・レシピを買うを送らない（Q-6）
 *  4. sell    売店の「売る」は、くらしの全体（食材・料理・動画素材・写真素材）から行を作る（V-B07-1）
 *  5. pics    市場は、口が返した素材の絵（`market.pics`）で品の絵を引く（VU-10。売り台の品は持ち物に無いことがある）
 *
 *  6. clear   次にすることと、使うもの・引かれるものが、押す前に分かる: レシピ屋は売り物が「買ったもの」より上・飲食店は入った通りの中から
 *             選ぶ（島の中の遊びでは、立っている店に入る）・入店と撮るのボタンにスタミナの数・市場に手数料の額・島の「受け取る」で入ったら、そのまま受け取る・荷物の品に名前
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
/** 料理の遊び（板は無い。コンロの前で遊ぶ。決定の記録 0134） */
const COOK = join(V4, "world", "cook");
/** 店と塔の遊び（板は無い。店先と塔の上で遊ぶ） */
const PLAYS = ["gourmet", "photo"];

const stop = (why) => {
  console.log(`見張れません: ${why}`);
  process.exit(2);
};
if (!existsSync(PLACE)) stop("screens/place/ が無い");

const SRC = { "Isle4.tsx": readFileSync(join(V4, "Isle4.tsx"), "utf8"), "signs4.ts": readFileSync(join(V4, "signs4.ts"), "utf8") };
for (const f of readdirSync(PLACE)) if (/\.tsx?$/.test(f)) SRC[`place/${f}`] = readFileSync(join(PLACE, f), "utf8");
for (const f of readdirSync(COOK)) if (/\.tsx?$/.test(f)) SRC[`cook/${f}`] = readFileSync(join(COOK, f), "utf8");
for (const d of PLAYS) for (const f of readdirSync(join(V4, "world", d))) if (/\.tsx?$/.test(f)) SRC[`${d}/${f}`] = readFileSync(join(V4, "world", d, f), "utf8");
if (!SRC["cook/Layer.tsx"] || !SRC["cook/useStoves4.ts"]) stop("world/cook/ が無い");
for (const f of ["Station4", "RecipeShop4", "Store4", "MarketPlace4", "PetHouse4", "EditRoom4"]) {
  if (!SRC[`place/${f}.tsx`] && !SRC[`place/${f}.ts`]) stop(`place/${f} が無い`);
}

/** 対照: [名前, 赤くなるはずの足, ファイル, 外す字, 入れる字] */
const BREAKS = [
  ["bench", "wire", "Isle4.tsx", 'import Station4 from "./screens/place/Station4";', 'import Station4 from "./TravelBench";'],
  ["sheet", "wire", "Isle4.tsx", "return (own satisfies never, null);", "return null;"],
  ["noroute", "wire", "Isle4.tsx", "<Store4 {...at} />", "<Store4 view={v} busy={busy} send={send} api={boardApi} notice={pushNotice} onBack={closeSheet} />"],
  ["norecipe", "wire", "signs4.ts", '  recipe: "recipe",\n  edit: "edit",\n', '  recipe: "cook",\n  edit: "edit",\n'],
  ["benchpet", "wire", "Isle4.tsx", 'import PetHouse4 from "./screens/place/PetHouse4";', 'import PetHouse4 from "./PetBench";'],
  ["menustudio", "wire", "Isle4.tsx", "const openBoard = useCallback((id: Board4) => {\n", "const openBoard = useCallback((id: Board4) => {\n    if (id === \"bag\") return setSheet({ kind: \"studio\" });\n"],
  ["select", "words", "place/Station4.tsx", "<ul className=\"st4-pick is-ride\"", "<select className=\"st4-pick\"></select><ul className=\"st4-pick is-ride\""],
  ["selectpet", "words", "place/PetHouse4.tsx", '<ul className="u4-grid pt5-dishes">', '<select className="pt5-dishes"></select><ul className="u4-grid pt5-dishes">'],
  ["inner", "words", "place/Station4.tsx", "荷物が届いたら、次の旅に出られます", "旅枠があいたら、次の旅に出られます"],
  ["eat", "kitchen", "cook/Layer.tsx", "    keepLast(d.id);\n", '    keepLast(d.id);\n    void call({ type: "dish.eat", key: "d:x" });\n'],
  ["mediaonly", "sell", "place/Store4.tsx", "sellRows4(view as View4 & SellIn4)", "sellRows4({ shop } as View4 & SellIn4)"],
  ["mineup", "clear", "place/RecipeShop4.tsx", "          {(full ? [] : shelves).map((s) => (\n", "          {mine ? null : null}\n          {(full ? [] : shelves).map((s) => (\n"],
  ["street", "clear", "gourmet/index.tsx", "const o = openOf4(v).find((x) => x.spot === spot);", "const o = openOf4(v)[0];"],
  ["cost", "clear", "Isle4.tsx", "<Cost4 n={shownAction.cost} />", ""],
  ["costdoor", "clear", "gourmet/index.tsx", "cost: o.resume || !o.own ? undefined : eateryOf(v)?.cost", "cost: undefined"],
  ["costsay", "clear", "gourmet/Layer.tsx", "<Cost4 n={say.cost} />", ""],
  ["costtower", "clear", "photo/Photo4.tsx", "<Cost4 n={p?.cost} />", ""],
  ["fee", "clear", "place/MarketPlace4.tsx", "市場の手数料", "のこり"],
  ["claim", "clear", "place/Station4.tsx", 'if (takeClaim4("trip")) takeNow.current();', ""],
  ["claimdish", "clear", "cook/Layer.tsx", 'if (f.kind === "ready") return add({ no, what: "take" });', 'if (f.kind === "ready") return add({ no, what: "pick" });'],
  ["names", "clear", "place/Station4.tsx", "name: x.name, n: x.n", 'name: "", n: x.n'],
  ["nopics", "pics", "place/MarketPlace4.tsx", "pics: m?.pics", "pics: undefined"],
];
const LEGS = ["wire", "words", "kitchen", "sell", "pics", "clear"];

/** 注記を外した字（`/* *\/` と行の `//`。字の中の `https://` は残す） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** 施設の板と、それを開く画面 */
const BOARDS = {
  travel: ["Station4"],
  store: ["Store4"],
  market: ["MarketPlace4"],
  recipe: ["RecipeShop4"],
  pet: ["PetHouse4"],
  edit: ["EditRoom4"],
};
const BENCHES = ["TravelBench", "CookBench", "ShopBench", "MarketBench", "GourmetBench", "PhotoBench", "PetBench", "StudioBench"];
/** 画面に出さない内輪の言い方（VU-8）と、数で出さないもの（VU-61） */
const INNER = ["旅枠", "合図", "星の上限", "コンロ台数", "熟練", "経験値", "XP", "スロット", "習熟"];

function check(src) {
  const out = {};
  const isle = src["Isle4.tsx"];
  const place = Object.entries(src).filter(([k]) => k.includes("/"));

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
    /* どの画面も自分の枠を持ち、足したら `boardOf` に書くまで型検査で落ちる（板の名前の表を2つ持たない） */
    if (!body.includes("return (own satisfies never, null);") || isle.includes("SCREENS4")) return "画面を足しても、開くと空になる（`boardOf` の書き漏れを型検査が止めない）";
    if (!isle.includes("const at = { view: v, busy, send, api: boardApi, notice: pushNotice, onBack: closeSheet, onRoute: goRoute };")) return "施設の画面へ渡すものが1つでない";
    for (const screens of Object.values(BOARDS)) if (!body.includes(`<${screens[0]} {...at}`)) return `${screens[0]} に、道を引く口（onRoute）を渡さない`;
    /* 戸口 → 板（台所は cook・レシピ屋は recipe。着いた戸口を覚える状態に頼らない） */
    const spot = /export const PLACE_BOARD4 = \{([^}]*)\}/.exec(src["signs4.ts"]);
    if (!spot) return "戸口から板を引く表が見つからない";
    // 字のまま当てる（正規表現にすると `: "` が tsread の見張りに「TS を字で読む読み手」と数えられる）
    if (!spot[1].includes('kitchen: "cook",')) return "台所の戸口が台所の板を開かない";
    if (!spot[1].includes('recipe: "recipe",')) return "レシピ屋の戸口がレシピ屋の板を開かない";
    if (/\bcookAt\b/.test(bare(isle))) return "台所とレシピ屋を、着いた戸口を覚える状態で分けている（板の名前で分ける）";
    if (!isle.includes("if (SPOT_BOARD[id]) needIn(SPOT_BOARD[id]);") || !/const SPOT_BOARD[^=]*= Object\.fromEntries\(Object\.entries\(PLACE_SPOT4\)/.test(isle)) return "島の戸口が、行き先の表（PLACE_BOARD4）の画面を開かない";
    /* ショート編集所は島の戸口からだけ開き、編集所の画面を描く（VU-16）。メニュー・島民レベルなど、ほかの所からは開かない */
    const code = bare(isle);
    const opens = [...code.matchAll(/(?:openBoard|needIn|openPanel)\("edit"\)|setSheet\(\{[^}]*"(?:edit|studio)"/g)].length;
    if (opens) return `ショート編集所を、島の戸口のほかから開く所が ${opens} か所`;
    if (!spot[1].includes('edit: "edit",')) return "ショート編集所が、島の戸口から開かない";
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

  out.clear = (() => {
    const [r, m, s, d] = ["RecipeShop4", "MarketPlace4", "Station4", "EditRoom4"].map((f) => bare(src[`place/${f}.tsx`]));
    const [door, eat, tower, stove] = ["gourmet/index", "gourmet/Layer", "photo/Photo4", "cook/Layer"].map((f) => bare(src[`${f}.tsx`]));
    const shelf = r.indexOf("{(full ? [] : shelves).map(");
    if (shelf < 0 || r.indexOf("{mine ?") < shelf) return "レシピ屋で、買ったものが売り物より上に積もる";
    if (!r.includes('<details className="pl4-fold"')) return "レシピ屋の受け取った料理を畳まない";
    if (!door.includes("const o = openOf4(v).find((x) => x.spot === spot);") || !door.includes("run: () => doing4.enter?.(spot)")) return "立っている店とは別の店に入る";
    if (!door.includes("cost: o.resume || !o.own ? undefined : eateryOf(v)?.cost") || !src["Isle4.tsx"].includes("<Cost4 n={shownAction.cost} />") || !eat.includes("<Cost4 n={say.cost} />") || !tower.includes("<Cost4 n={p?.cost} />")) return "決めるボタンと店先のひとことに、使うスタミナの数が無い";
    if (!m.includes("市場の手数料 {feeOf(total, m.fee)") || !m.includes("売店なら {(shop * n)")) return "市場が、引かれる手数料と売店の値を言わない";
    for (const [name, code, id] of [["乗り場", s, "trip"], ["編集所", d, "edit"], ["市場", m, "market"]]) if (!code.includes(`if (takeClaim4("${id}")) takeNow.current();`)) return `島の「受け取る」で${name}に入っても、もう一度押させる`;
    /* 料理の「受け取る」は、できた台を押すとそのまま受け取る（選び口を開かない） */
    if (!stove.includes('if (f.kind === "ready") return add({ no, what: "take" });')) return "できた料理の台を押しても、もう一度押させる";
    if (!/<GotList4 items=\{got\.items\.map\(\(x\) => \(\{[^}]*name: x\.name, n: x\.n/.test(s)) return "届いた荷物の品に名前が無い";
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
