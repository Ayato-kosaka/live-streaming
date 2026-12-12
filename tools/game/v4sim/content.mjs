/**
 * **試算の仮の中身。** 本物の都市・レシピ・店・名所は配信から運営が足す（V-A06-2）ので、ここは数と形だけを持つ。
 * 数（6都市・22レシピ〈うち物語で開く2つ〉・3街×6店・8名所）は、第1章（バルカン）のいまの規模に近い仮定で、値の判定には効くが確定値ではない。
 */

/** 6都市。地域の素材2種と珍品2つずつ。並びは配信で行った順の仮定 */
export const CITIES = [0, 1, 2, 3, 4, 5].map((i) => ({
  id: `C${i + 1}`,
  regional: [`C${i + 1}-a`, `C${i + 1}-b`],
  rares: [`C${i + 1}-珍1`, `C${i + 1}-珍2`],
}));

/**
 * 22レシピ（はじめの配りもの1・レシピ屋で買う19・物語で開く2）。pick=拾う食材・shake=揺する掘る食材・
 * reg=地域の素材（city の都市のもの）の数。tier はレシピ屋に並ぶクッキングのレベル（1〜6）。
 * - 先頭の1品ははじめの配りもの（K-66 の recipe）。K-66 が料理の id で名指すので、実装と同じ料理の id
 *   （レーズンとくるみのパン。小麦2・はちみつ1 で、形は拾う3・揺する0・地域0）にする
 * - R02〜R20 はレシピ屋で買う仮のレシピ（id も仮）
 * - story の付いた2品は物語で開くレシピ（V-C03-7）で、レシピ屋に並ばず、コインで買わない。Ver.4 の2つ
 *   （`functions/src/game/v4/content4.ts` の `STORY_RECIPES4`）を、実装の表の段と形のまま置く（第3話の
 *   暗殺者のパスタ: 段3・小麦1 トマト2 スパイス1 オリーブ1。レシピの物語のほったらかしパン: 段1・小麦2）
 */
export const RECIPES = [
  { id: "raisin-walnut-bread", tier: 1, pick: 3, shake: 0, reg: 0, city: null },
  { id: "R02", tier: 1, pick: 1, shake: 1, reg: 1, city: 0 },
  { id: "R03", tier: 1, pick: 2, shake: 0, reg: 1, city: 1 },
  { id: "R04", tier: 1, pick: 1, shake: 2, reg: 0, city: null },
  { id: "R05", tier: 1, pick: 1, shake: 0, reg: 2, city: 0 },
  { id: "R06", tier: 1, pick: 0, shake: 1, reg: 2, city: 1 },
  { id: "R07", tier: 2, pick: 2, shake: 1, reg: 1, city: 2 },
  { id: "R08", tier: 2, pick: 1, shake: 1, reg: 2, city: 0 },
  { id: "R09", tier: 2, pick: 2, shake: 2, reg: 0, city: null },
  { id: "R10", tier: 2, pick: 1, shake: 2, reg: 1, city: 1 },
  { id: "R11", tier: 3, pick: 2, shake: 1, reg: 1, city: 3 },
  { id: "R12", tier: 3, pick: 1, shake: 1, reg: 2, city: 2 },
  { id: "R13", tier: 3, pick: 2, shake: 2, reg: 1, city: 0 },
  { id: "R14", tier: 4, pick: 2, shake: 1, reg: 2, city: 3 },
  { id: "R15", tier: 4, pick: 1, shake: 2, reg: 2, city: 4 },
  { id: "R16", tier: 4, pick: 3, shake: 2, reg: 0, city: null },
  { id: "R17", tier: 5, pick: 2, shake: 1, reg: 2, city: 4 },
  { id: "R18", tier: 5, pick: 2, shake: 2, reg: 1, city: 5 },
  { id: "R19", tier: 6, pick: 2, shake: 2, reg: 2, city: 5 },
  { id: "R20", tier: 6, pick: 3, shake: 1, reg: 2, city: 2 },
  { id: "assassins-pasta", tier: 3, pick: 4, shake: 1, reg: 0, city: null, story: "c3" },
  { id: "hottarakashi-bread", tier: 1, pick: 2, shake: 0, reg: 0, city: null, story: "bread" },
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
