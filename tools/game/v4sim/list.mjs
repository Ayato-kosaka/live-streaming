/**
 * **試算の中身（都市・料理・お店の料理・名所）を、ゲームの表から焼く。**
 *
 *     node tools/game/v4sim/list.mjs --write   # list.gen.mjs を書き直す
 *     node tools/game/v4sim/list.mjs           # 書いてある表がゲームの表と同じかを見る（違えば 1）
 *
 * 前の試算は、数だけをまねた仮の中身（22レシピ・3街×6店・8名所）で回していた。依頼が「この料理」「この名所」になり、
 * 名所に効くものも名前で決まるので、仮の中身では「名所が止まらないか」「依頼を終えられるか」を測れない（決定の記録
 * 0126）。料理や名所を足したら、この道具で焼き直す（`v4sim_selftest.mjs` が、焼いた表とゲームが同じかを見る）。
 *
 * 読むのは値だけの純粋な表（`functions/src/game/v4/` の `cook.ts`・`content4.ts`・`streets.ts`・`photo.ts`・`catalog.ts`・
 * `story.ts`）で、鍵も通信も要らない。
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import "./simload.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "list.gen.mjs");
const V4 = join(HERE, "..", "..", "..", "functions", "src", "game", "v4");
const load = (name) => import(pathToFileURL(join(V4, `${name}.ts`)).href);
const [cook, quiz, eats, photo, content, catalog] =
  await Promise.all(["cook", "quiz.gen", "streets", "photo", "content4", "catalog"].map(load));

const row = (x) => `  ${JSON.stringify(x)},`;
const table = (name, note, list) => {
  if (!list.length) throw new Error(`${name} が空（ゲームの表が読めていない）`);
  return `/** ${note} */\nexport const ${name} = [\n${list.map(row).join("\n")}\n];\n`;
};

const body = `/**
 * **試算の中身（自動生成。手で直さない）。** 焼き直しは \`node tools/game/v4sim/list.mjs --write\`。
 */
${table("CITY_LIST", "行き先（地域の素材2つ・珍しい品2つ・山札の食材の並び）", content.CITIES4.map((c) => (
    { id: c.id, regional: c.regional, rares: c.rares, pick: c.pick, shake: c.shake })))}
${table("RECIPE_LIST", "料理（段・材料・はじめの配りものか・章が渡すか）", cook.RECIPES4.map((r) => (
    { id: r.id, tier: r.tier, uses: r.uses, starter: r.starter, story: r.story, pet: r.pet })))}
${table("STREET_LIST", "飲食店街と、そこに出るお店の料理（店の建物つき）と、屋台の置き場（奥は珍しい料理だけ）", eats.STREETS4.map((s) => ({
    id: s.id,
    dishes: quiz.QUIZ_DISHES4.filter((d) => s.cities.includes(d.city)).map((d) => ({ id: d.id, city: d.city, rarity: eats.RARITY4[d.id], shop: eats.SHOP_OF4[d.id] })),
    carts: eats.CARTS4.filter((c) => c.street === s.id).map((c) => ({ id: c.id, back: !!c.back })),
  })))}
${table("MARK_LIST", "名所（建つ順。希少度と、進みに効くものの鍵。`shot` は撮ると効く名所）", photo.landmarks4().map((m) => {
    const q = catalog.likesOf4(m.plot.id);
    return { id: m.plot.id, order: m.order, rarity: m.rarity, likes: q.keys, shot: q.shot };
  }))}`;

if (process.argv.includes("--write")) {
  writeFileSync(OUT, body);
  console.log(`書いた: ${OUT}`);
} else {
  let old = "";
  try { old = readFileSync(OUT, "utf8"); } catch { /* 無ければ違う */ }
  if (old !== body) {
    console.log("list.gen.mjs がゲームの表と違う（node tools/game/v4sim/list.mjs --write で焼き直す）");
    process.exit(1);
  }
  console.log("list.gen.mjs はゲームの表と同じ");
}
