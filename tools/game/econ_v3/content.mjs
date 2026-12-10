/**
 * **経済の見直し（#1685）の試算が読む「中身」。** 料理・素材・作物・ペット・名所・施設の**顔ぶれ**だけを
 * `site/content/game.ts` から読む（写しを持たない）。値段・時間・経験値は読まない——それは案（`models.mjs`）が決める。
 *
 * 新しい料理・作物・ペット・島を足したときは、`game.ts` に行が増えればここにも自動で入る。
 * 案の側は「行ごとの式」で値を出すので、足した行にも同じ決め方で値が付く（表に書き足すのは例外の行だけ）。
 */
import * as G from "../../../site/content/game.ts";

export function loadContent() {
  const materials = G.MATERIALS.map((m) => ({ id: m.id, name: m.name, cards: m.cards, value: G.materialValue(m.id) }));
  const recipes = G.GAME_RECIPES.map((r) => ({
    slug: r.slug,
    uses: { ...r.uses },
    kinds: Object.keys(r.uses).length,
    pieces: Object.values(r.uses).reduce((a, b) => a + b, 0),
    starter: !!r.starter,
    /** いまの解放レベル（クッキング）。案が別の並びを持たない限り、これを使う */
    level: G.recipeLevel(r.slug),
    input: G.inputValue(r.slug),
    /** いまの調理時間（分）。現行の案だけが使う */
    nowMinutes: r.minutes,
    nowPrice: G.recipePrice(r.slug),
  }));
  const crops = G.CROPS.map((c) => ({ id: c.id, level: G.cropLevel(c.id), value: G.materialValue(c.id), nowMinutes: G.cropMinutes(c.id), nowSeed: G.seedPrice(c.id) }));
  const pets = G.PETS.map((p) => ({ id: p.id, name: p.name, price: p.price, level: G.petLevel(p.id) }));
  const plots = G.plotOrder().map((p) => ({ id: p.id, stars: p.stars, needs: p.needs.map((n) => ({ ...n })) }));
  const facilities = [...G.STOVES, ...G.FIELDS, ...G.HENS].map((f) => ({ id: f.id, kind: f.kind, needs: f.needs ? f.needs.map((n) => ({ ...n })) : null }));
  const hobbies = Object.fromEntries(G.HOBBIES.map((h) => [h.id, h.max]));
  const rares = G.RARE_ITEMS.map((r) => r.id);
  return {
    materials,
    recipes,
    crops,
    pets,
    plots,
    facilities,
    hobbies,
    rares,
    levelXp: [...G.LEVEL_XP],
    petLevels: [...G.PET_LEVELS],
    questScale: (n) => G.questScale(n),
    quest: { maxBuilding: G.QUEST.maxBuilding, placeEveryDays: G.QUEST.placeEveryDays, activeDays: G.QUEST.activeDays },
    starter: { coins: G.STARTER.coins, bag: { flour: G.STARTER.bag["m:flour"] ?? 0 } },
    pet: { ...G.PET },
    walkSpeed: G.WALK_SPEED,
    /** いまの値（現行の案だけが読む） */
    now: {
      errands: G.ERRAND_TIERS.map((t) => ({ id: t.id, min: t.minutes, cards: t.cards, coins: [...t.coins], xp: G.errandXp(t.id), rare: G.RARE_CHANCE[t.id], level: G.errandLevel(t.id) })),
      stall: { ...G.STALL },
      market: { fee: G.MARKET.fee },
      dishValue: Object.fromEntries(G.GAME_RECIPES.map((r) => [r.slug, G.dishValue(r.slug)])),
      cookXp: Object.fromEntries(G.GAME_RECIPES.map((r) => [r.slug, G.cookXp(r.slug)])),
      petFeedXp: Object.fromEntries(G.GAME_RECIPES.map((r) => [r.slug, G.petFeedXp(r.slug)])),
      farmXp: Object.fromEntries(G.CROPS.map((c) => [c.id, G.farmXp(c.id)])),
      farmYield: G.FARM.yield,
      speedup: { cook: G.COOK_LEVELS.map((x) => x.speedup), farm: [...G.FARM_SPEEDUP], errand: G.ERRAND_LEVELS.map((x) => x.speedup) },
    },
  };
}
