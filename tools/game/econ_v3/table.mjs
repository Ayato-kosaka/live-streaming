/**
 * **案の値の一覧を Markdown の表で出す**（提案書に貼る表の元。手で写さない）。
 *
 *   node --no-warnings tools/game/econ_v3/table.mjs        # 推奨の案（B）といまの値を並べる
 *   node --no-warnings tools/game/econ_v3/table.mjs A      # ほかの案
 */
import { loadContent } from "./content.mjs";
import { makeModels } from "./models.mjs";
import { recipeBySlug } from "../../../site/content/recipes.ts";

const content = loadContent();
const models = makeModels(content);
const M = models[process.argv[2] ?? "B"];
const now = models.now;
const name = Object.fromEntries(content.materials.map((m) => [m.id, m.name]));
/** 料理の表示名（無い料理は slug のまま） */
const dishName = (slug) => recipeBySlug(slug)?.name ?? slug;
const L = [];

L.push(`## 作物（区画1つ・1回）`, "");
L.push("| 作物 | 解放 | 育つ時間（いま→案） | 収穫（いま→案） | 種（いま: 袋を1回→案: 植えるたび） | 1時間あたりの価値（案。種を引く） | 経験値（いま→案） |");
L.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const c of content.crops) {
  const a = M.crops[c.id];
  const n = now.crops[c.id];
  const perH = ((a.yield * c.value - a.seed) / (a.growMin / 60)).toFixed(0);
  L.push(`| ${name[c.id]} | Lv${c.level} | ${n.growMin}分 → ${a.growMin}分 | ${n.yield}個 → ${a.yield}個 | ${n.seedOnce} → ${a.seed} | ${perH} | ${n.xp} → ${a.xp} |`);
}
L.push("", `## 料理（1皿）`, "");
L.push("| 料理 | 解放 | 材料の価値 | 操作（秒） | 売店の値（いま→案） | 買った材料での利幅（案） | 経験値（いま→案） | レシピの値段（いま→案） |");
L.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const r of [...content.recipes].sort((a, b) => a.level - b.level || a.input - b.input)) {
  const a = M.recipes[r.slug];
  const n = now.recipes[r.slug];
  L.push(
    `| ${dishName(r.slug)} | Lv${r.level} | ${r.input} | ${a.attnSec} | ${n.sell}（調理 ${r.nowMinutes}分） → ${a.sell} | ${(((a.sell - r.input) / r.input) * 100).toFixed(0)}%（+${a.sell - r.input}） | ${n.xp} → ${a.xp} | ${n.price} → ${a.price} |`,
  );
}
L.push("", `## 冒険（1回）`, "");
L.push("| 長さ | 時間 | 素材（いま→案） | コイン（いま→案） | 経験値（いま→案） | めずらしい品の確率（いま→案） | 1時間あたりの価値（案。素材は価値で数える） |");
L.push("| --- | --- | --- | --- | --- | --- | --- |");
const avgCard = content.materials.reduce((a, m) => a + m.value * m.cards, 0) / content.materials.reduce((a, m) => a + m.cards, 0);
for (const e of M.errands) {
  const n = now.errands.find((x) => x.id === e.id);
  const coin = (e.coins[0] + e.coins[1]) / 2;
  const perH = ((e.cards * avgCard + coin + e.rare * (M.rareSell ?? 0)) / (e.min / 60)).toFixed(0);
  L.push(`| ${e.id} | ${e.min}分 | ${n.cards} → ${e.cards} | ${n.coins.join("〜")} → ${e.coins.join("〜")} | ${n.xp} → ${e.xp} | ${n.rare} → ${e.rare} | ${perH} |`);
}
L.push("", `素材1枚の平均の価値: ${avgCard.toFixed(1)}（山札の出やすさで重み付け）`, "");
L.push(`## ペット`, "");
L.push("| ペット | いま | 案 | 病院代（80%。案） |");
L.push("| --- | --- | --- | --- |");
for (const p of content.pets) L.push(`| ${p.name} | ${p.price} | ${M.petPrice[p.id]} | ${Math.ceil((M.petPrice[p.id] * content.pet.healRate) / 10) * 10} |`);
L.push("", `## 売店・市場`, "");
L.push(`- 素材: 価値で売り、価値 × ${M.material.flour.sell / M.material.flour.value >= 0.69 ? "0.7" : (M.material.flour.sell / M.material.flour.value).toFixed(2)} で買い取る`);
L.push(`- 上限: ${M.stall.caps ? JSON.stringify(M.stall.caps) : "無し"}（いま: 買う ${now.stall.caps.buy}個/日・売る ${now.stall.caps.sell}個/日・${now.stall.caps.coins}コイン/日）`);
L.push(`- 料理の値の下がり: ${M.stall.decay ? `同じ料理を1日に ${M.stall.decay.free} 皿までは満額、そのあと1皿ごとに ${M.stall.decay.perUnit * 100}% 下がる（下限 ${M.stall.decay.floor * 100}%。日が変われば戻る）` : "無し"}`);
L.push(`- 市場の手数料: ${M.market.fee * 100}%（いま ${now.market.fee * 100}%）`);
L.push(`- めずらしい品の買い取り（2つ目から）: ${M.rareSell ?? "無し"}`);
console.log(L.join("\n"));
