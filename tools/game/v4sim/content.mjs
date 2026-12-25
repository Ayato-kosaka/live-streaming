/**
 * **試算の中身。** 都市・料理・お店の料理・名所は、ゲームの表から焼いた `list.gen.mjs`（`list.mjs`）を試算の形に直すだけで、
 * ここに一覧を書かない。食材は入れ替えがきかない（小麦の料理には小麦が要る）。
 */

import { CITY_LIST, RECIPE_LIST, STREET_LIST, MARK_LIST } from "./list.gen.mjs";

/** 拾う食材・揺する掘る食材（実装 `functions/src/game/v4/gather.ts` の `SPOT_FOODS` に出てくるもの） */
export const PICK_FOODS = ["tomato", "flour", "paprika", "honey", "spice"];
export const SHAKE_FOODS = ["olive", "potato", "carrot", "onion", "garlic"];

/** 都市（配信で行った順）。旅の山札は `pick`・`shake` の並びを頭から配り、地域の素材2つは `regional` */
export const CITIES = CITY_LIST;

/** 旅で持ち帰る、島で採れない素材 */
export const REG_FOODS = [...new Set(CITIES.flatMap((c) => c.regional))];
export const isReg = (f) => REG_FOODS.includes(f);

/** 物語で開くレシピ（V-C03-7・VS-15・VS-20）→ 開く回。レシピ屋に並ばず、コインで買わない */
const STORY = { "assassins-pasta": "c3", "hottarakashi-bread": "bread" };

/**
 * 料理。`pick`・`shake`・`reg` は拾う・揺する掘る・旅の素材の数、`foods` はその内訳、`tier` はレシピ屋に並ぶクッキングの
 * レベル。はじめの配りもの（K-66 の `recipe`）を先頭に、物語で開くパンを末尾に置く（案内と試算が、先頭をはじめの皿として読む）
 */
export const RECIPES = RECIPE_LIST.map((r) => {
  const n = (hit) => Object.entries(r.uses).filter(([f]) => hit(f)).reduce((a, [, q]) => a + q, 0);
  const o = { id: r.id, tier: r.tier, pick: n((f) => PICK_FOODS.includes(f)), shake: n((f) => SHAKE_FOODS.includes(f)), reg: n(isReg), foods: r.uses };
  if (o.pick + o.shake + o.reg !== n(() => true)) throw new Error(`${r.id} に、採れない・旅でも手に入らない材料がある`);
  return STORY[r.id] ? { ...o, story: STORY[r.id] } : o;
}).sort((a, b) => rank(a) - rank(b));
function rank(r) { return RECIPE_LIST.find((x) => x.id === r.id).starter ? -1 : r.story === "bread" ? 1 : 0; }

/** 飲食店街ごとのお店の料理・名所（建つ順） */
export const STREETS = STREET_LIST;
export const LANDMARKS = MARK_LIST;

/**
 * 物語の待ち（秒。物語の仕様 VS-20 のほったらかしパンの発酵8時間・二度目2時間。K ではない。実装は
 * `functions/src/game/v4/story.ts` の `STORY_WAIT_MS`）
 */
export const STORY_WAIT_SEC = { ferment: 8 * 3600, rest: 2 * 3600 };

export const PET_CARES = ["pet", "feed", "bath", "play", "trick", "walk"];

/** 1匹が覚える芸の数（実装の `functions/src/game/v4/content4.ts` の `PET_TRICKS4` と同じ6つ。V-C08-8） */
export const PET_TRICKS = ["sit", "paw", "highfive", "spin", "roll", "jump"];
