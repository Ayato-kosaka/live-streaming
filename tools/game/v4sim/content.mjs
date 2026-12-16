/**
 * **試算の仮の中身。** 本物の都市・レシピ・店・名所は配信から運営が足す（V-A06-2）ので、ここは数と形だけを持つ。
 * 数（6都市・22レシピ〈うち物語で開く2つ〉・3街×6店・8名所）は、第1章（バルカン）のいまの規模に近い仮定で、値の判定には効くが確定値ではない。
 */

/**
 * 6都市。地域の素材2種と珍品2つずつ。並びは配信で行った順の仮定。
 * `pick`・`shake` は旅の山札の拾う札・揺する札がどの食材になるか（実装 `functions/src/game/v4/content4.ts` の
 * `CITIES4` と同じ並び。山札の札は、この並びを頭から順に配る。`travel.ts` の `deckCards`）
 */
const CITY_FOODS = [
  { pick: ["flour", "tomato", "spice"], shake: ["olive", "garlic"] },     // ティラナ
  { pick: ["paprika", "tomato", "spice"], shake: ["onion", "potato"] },   // スコピエ
  { pick: ["spice", "paprika", "flour"], shake: ["onion", "carrot"] },    // ソフィア
  { pick: ["honey", "spice", "tomato"], shake: ["carrot", "onion"] },     // ブカレスト
  { pick: ["flour", "honey", "paprika"], shake: ["potato", "garlic"] },   // ティミショアラ
  { pick: ["honey", "flour", "tomato"], shake: ["garlic", "olive"] },     // ベオグラード
];
export const CITIES = CITY_FOODS.map((f, i) => ({
  id: `C${i + 1}`,
  regional: [`C${i + 1}-a`, `C${i + 1}-b`],
  rares: [`C${i + 1}-珍1`, `C${i + 1}-珍2`],
  pick: f.pick,
  shake: f.shake,
}));

/**
 * 22レシピ（はじめの配りもの1・レシピ屋で買う19・物語で開く2）。pick=拾う食材・shake=揺する掘る食材・
 * reg=地域の素材（city の都市のもの）の数。tier はレシピ屋に並ぶクッキングのレベル（1〜6）。
 * `foods` は拾う・揺する食材の内訳で、**食材は入れ替えがきかない**（小麦の料理には小麦が要る）。合計は pick + shake と同じ。
 * - 先頭の1品ははじめの配りもの（K-66 の recipe）。K-66 が料理の id で名指すので、実装と同じ料理の id
 *   （レーズンとくるみのパン。小麦2・はちみつ1）にする
 * - R02〜R20 はレシピ屋で買う仮のレシピ（id も仮）。内訳は実装の料理の表（`functions/src/game/v4/cook.ts` の
 *   `RECIPES4`）の使われ方に近い割合にした（拾う: 小麦・スパイス・トマト・はちみつ・パプリカの順に多い。揺する:
 *   オリーブ・玉ねぎの順に多い）
 * - 段1 でレシピ屋に並ぶものは、どれも地域の素材が要り、採集だけでは作れない（実装の段1 はお好み焼き〈ティミショアラの
 *   キャベツ2・小麦1〉だけ。R04 がその形）。採集だけで作れるのは、はじめの配りものと物語で開く2つ（導入クエストの
 *   料理の課題に使えるのはこの3つ）
 * - story の付いた2品は物語で開くレシピ（V-C03-7）で、レシピ屋に並ばず、コインで買わない。Ver.4 の2つ
 *   （`functions/src/game/v4/content4.ts` の `STORY_RECIPES4`）を、実装の表の段と形のまま置く（第3話の
 *   暗殺者のパスタ: 段3・小麦1 トマト2 スパイス1 オリーブ1。レシピの物語のほったらかしパン: 段1・小麦2）
 */
const R = (id, tier, foods, reg, city, story) => {
  const n = (set) => Object.entries(foods).filter(([f]) => set.includes(f)).reduce((a, [, q]) => a + q, 0);
  const r = { id, tier, pick: n(PICK_FOODS), shake: n(SHAKE_FOODS), reg, city, foods };
  return story ? { ...r, story } : r;
};
/** 拾う食材・揺する掘る食材（実装 `functions/src/game/v4/gather.ts` の `SPOT_FOODS` に出てくるもの） */
export const PICK_FOODS = ["tomato", "flour", "paprika", "honey", "spice"];
export const SHAKE_FOODS = ["olive", "potato", "carrot", "onion", "garlic"];
export const RECIPES = [
  R("raisin-walnut-bread", 1, { flour: 2, honey: 1 }, 0, null),
  R("R02", 1, { flour: 1, onion: 1 }, 1, 4),
  R("R03", 1, { spice: 1, tomato: 1 }, 1, 1),
  R("R04", 1, { flour: 1 }, 2, 4),
  R("R05", 1, { tomato: 1 }, 2, 4),
  R("R06", 1, { olive: 1 }, 2, 1),
  R("R07", 2, { flour: 1, paprika: 1, olive: 1 }, 1, 2),
  R("R08", 2, { spice: 1, onion: 1 }, 2, 0),
  R("R09", 2, { flour: 1, tomato: 1, olive: 1, onion: 1 }, 0, null),
  R("R10", 2, { tomato: 1, onion: 1, potato: 1 }, 1, 1),
  R("R11", 3, { flour: 1, spice: 1, olive: 1 }, 1, 3),
  R("R12", 3, { spice: 1, carrot: 1 }, 2, 2),
  R("R13", 3, { tomato: 1, spice: 1, olive: 1, garlic: 1 }, 1, 0),
  R("R14", 4, { honey: 2, olive: 1 }, 2, 3),
  R("R15", 4, { spice: 1, olive: 1, garlic: 1 }, 2, 4),
  R("R16", 4, { flour: 1, paprika: 1, tomato: 1, carrot: 1, olive: 1 }, 0, null),
  R("R17", 5, { spice: 2, onion: 1 }, 2, 4),
  R("R18", 5, { spice: 1, flour: 1, onion: 1, carrot: 1 }, 1, 5),
  R("R19", 6, { spice: 2, onion: 1, olive: 1 }, 2, 5),
  R("R20", 6, { flour: 2, spice: 1, onion: 1 }, 2, 2),
  R("assassins-pasta", 3, { flour: 1, tomato: 2, spice: 1, olive: 1 }, 0, null, "c3"),
  R("hottarakashi-bread", 1, { flour: 2 }, 0, null, "bread"),
];

/**
 * 物語の待ち（秒。物語の仕様 VS-20 のほったらかしパンの発酵8時間・二度目2時間。K ではない。実装は
 * `functions/src/game/v4/story.ts` の `STORY_WAIT_MS`）
 */
export const STORY_WAIT_SEC = { ferment: 8 * 3600, rest: 2 * 3600 };

/** 3つの飲食店街 × 6店。希少度は 普通3・やや珍しい2・珍しい1 */
const RAR6 = ["common", "common", "common", "uncommon", "uncommon", "rare"];
export const STREETS = [0, 1, 2].map((s) => ({
  id: `街${s + 1}`,
  dishes: RAR6.map((rarity, j) => ({ id: `街${s + 1}-${j + 1}`, rarity })),
}));

/** 8名所。並びは共同クエストで建つ順。希少度は建つ順と無関係に置く（V-C06-9） */
export const LANDMARKS = ["common", "common", "uncommon", "common", "uncommon", "common", "uncommon", "rare"]
  .map((rarity, i) => ({ id: `名所${i + 1}`, rarity, order: i }));

export const PET_CARES = ["pet", "feed", "bath", "play", "trick", "walk"];

/** 1匹が覚える芸の数（実装の `functions/src/game/v4/content4.ts` の `PET_TRICKS4` と同じ6つ。V-C08-8） */
export const PET_TRICKS = ["sit", "paw", "highfive", "spin", "roll", "jump"];
