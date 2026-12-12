/**
 * **クッキングの部品**（段5。`docs/island-game-v4.md` 11章・18章・7章 V-D03-6・
 * 19章 V-B07。#1766）。操作は7つ（本文 → 何を → 出す行動）。
 *
 * - `cook.start` `{recipe, plates}` → 材料を皿数ぶん使って1回を始める。残っている
 *   1回があれば、本文を読まずに続きから
 * - `cook.show` `{i}` → 合図 i を出した（サーバーの時計で控える。締め切りはここから）
 * - `cook.step` `{i, t}` → 合図 i を押した、遊んでいる時間の時刻 `t`（押さずに
 *   過ぎた・離れたは `null`）。サーバーが判定する
 * - `cook.end` `{}` → 星を決めて、料理・経験値・図鑑・最高品質・失敗の記録を付け、
 *   1回を消す → 成功なら `cook`（最初のレシピでなければ `cook2` も）
 * - `recipe.buy` `{recipe}` → レシピ屋でコインで買う（K-33。並ぶ幅は習熟度。
 *   U-07 の推奨 A）→ `buyRecipe`
 * - `dish.eat` `{key}` → 料理を1皿食べてスタミナを戻す（K-14。上限なら断る）→ `eat`
 * - `shop.sell` `{key, n}` → 食材・料理・動画素材を売店に売る（K-57 の買い取り値と1日の上限）
 *   → `sellShop`（メディア素材は `sellMedia` も。動画素材は段11・写真素材は段7で足した。
 *   値は `shop.ts` の `mediaPrice`）
 *
 * - **判定はサーバー**（V-X08-1）。画面が送るのは押した時刻だけで、判定・星・料理の数は送らせない。
 *   何を信じ、何を信じないかは `cook.ts` の頭と PR の表
 * - 1回の形は `play.ts`（始める・段・締め切り・終える）。途中で離れて戻ったときは、判定の済んだ合図を
 *   保ち、合図の並びを引き直さず、材料を重ねて使わない（V-X08-4・V-C03-11）。続きを開く呼び出し
 *   （2度目の `cook.start`）は、出ていた合図を逃した扱いにする（出ていたあいだに離れたのと同じ）
 * - `cook.show`・`cook.step`・`cook.end` は始めた1回の中の段の呼び出し
 *   （`inPlay`）。1日の枠は `game4-act` を使わず `game4-play` で数える
 *   （V-X08-2。1回の数は `cook.start` の K-63 で数える。`http4.ts`）
 * - **スタミナを使わない**（V-D03-2・V-D03-3）。スタミナに触るのは食べる `dish.eat` だけで、`stamina: "eat"`
 *   を書く（受け口の見張りが、ほかの操作がスタミナを動かしたら断る）
 * - 共同クエストの数え（V-C03-12「島で作られた料理の数」）は、数え札を書く段（13段目）が `cook` の
 *   行動と `got.cooked` の皿数から数える
 */

import {addItem4, bagEntries4, itemCount4, takeItem4} from "../bag";
import {FOODS4} from "../catalog";
import {
  cookDeadline,
  cookDurMs,
  cookLevel,
  cookOutcome,
  cookXp,
  dishValue,
  doneOf,
  failedOf,
  foodValue,
  ingredientCount,
  judgeInput,
  makePlan,
  planOf,
  recipe4,
  recipePrice4,
  resumeClock,
  shelf,
  signalsOf,
  starterRecipe,
  stovesOpen,
  RECIPES4,
  type CookPlan,
  type Win,
} from "../cook";
import {day4} from "../day";
import {defineOp, type Ctx4, type Part4} from "../engine";
import {K} from "../k.gen";
import {
  beginPlay,
  endPlay,
  markShown,
  publicPlay,
  settlePlay,
  stepPlay,
} from "../play";
import {dishKey, parseDishKey, starCap} from "../quality";
import {mediaPrice} from "../shop";
import {eatGain, eatStamina} from "../stamina";
import {type Life4, type Play4} from "../shape";

/* ======================================================= 1回の形 */

/** 画面に返す1回（種・控え・先の合図の時刻を返さない） */
export type CookPlay4 = {
  id: string;
  startedAt: number;
  recipe: string;
  plates: number;
  n: number;
  durMs: number;
  lv: number;
  cap: number;
  steps: {i: number; judge: string}[];
  /** いま出す合図（判定の済んでいない最初の1つ）だけ。終わっていれば null */
  next: {i: number; at: number; lead: number; win: Win} | null;
  /** いまの合図を出した控えがあるか */
  shown: boolean;
  /** 続きから戻る、遊んでいる時間の時刻 */
  clock: number;
  failed: boolean;
  /** 終えられる（`cook.end` を呼べる） */
  done: boolean;
};

/**
 * 画面に返す1回。
 * @param {Play4} p 1回
 * @param {CookPlan} plan 中身
 * @return {CookPlay4} 形
 */
export function publicCook(p: Play4, plan: CookPlan): CookPlay4 {
  const failed = failedOf(p);
  const total = failed ? p.steps.length : plan.n;
  const pub = publicPlay(p, total, (x, i) => {
    const q = x as unknown as CookPlan;
    return {i, at: q.at[i], lead: q.lead, win: q.win};
  });
  return {
    id: pub.id, startedAt: pub.startedAt, recipe: plan.recipe,
    plates: plan.plates,
    n: plan.n, durMs: plan.durMs, lv: plan.lv, cap: starCap(plan.lv),
    steps: pub.steps, next: pub.next as CookPlay4["next"],
    shown: p.shownAt !== null && !failed, clock: resumeClock(p, plan),
    failed, done: doneOf(p, plan),
  };
}

/**
 * 残っている1回と中身（無い・形が違えば null）。
 * @param {Life4} s 書類
 * @return {{p: Play4, plan: CookPlan} | null} 1回
 */
function cur(s: Life4): {p: Play4; plan: CookPlan} | null {
  const p = s.play?.cook;
  const plan = p ? planOf(p) : null;
  return p && plan ? {p, plan} : null;
}

/**
 * 続きを開いた: 出ていて判定の済んでいない合図を、逃した扱いにする（V-X08-4）。
 * @param {Play4} p 1回（書き換える）
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 */
function leaveShown(p: Play4, plan: CookPlan, now: number): void {
  if (p.shownAt === null || failedOf(p) || p.steps.length >= plan.n) return;
  const miss = {i: p.steps.length, input: null, judge: "miss", at: now};
  p.steps = [...p.steps, miss];
  p.shownAt = null;
}

/* ======================================================= 調理 */

const maxPlates = Math.max(...K["K-31"].tiers);

const startOp = defineOp<{recipe: string | null; plates: number}>({
  type: "cook.start",
  hobby: "cook",
  parse(b) {
    const recipe = b.recipe === undefined ? null :
      typeof b.recipe === "string" && recipe4(b.recipe) ? b.recipe : undefined;
    const plates = b.plates === undefined ? 1 : b.plates;
    if (recipe === undefined || typeof plates !== "number" ||
      !Number.isInteger(plates) || plates < 1 || plates > maxPlates) {
      return null;
    }
    return {recipe, plates};
  },
  run(s, b, c) {
    const open = s.play?.cook;
    if (!open && !b.recipe) return {ok: false, why: "no-play"};
    const r = beginPlay(s, "cook", c.now, () => {
      const rec = recipe4(String(b.recipe));
      if (!rec || !(s.recipes ?? []).includes(rec.id)) {
        return {why: "no-recipe"};
      }
      if (b.plates > stovesOpen(c.world)) return {why: "stove"};
      const isl = c.world.island;
      for (const [f, n] of Object.entries(rec.uses)) {
        if (itemCount4(s, isl, `m:${f}`) < n * b.plates) {
          return {why: "no-material"};
        }
      }
      const items: Record<string, number> = {};
      for (const [f, n] of Object.entries(rec.uses)) {
        takeItem4(s, isl, `m:${f}`, n * b.plates);
        items[`m:${f}`] = n * b.plates;
      }
      const seed = c.seed >>> 0;
      return {id: c.op, seed, plan: makePlan(rec, b.plates, cookLevel(s), seed),
        paid: {items}};
    });
    if ("why" in r) return {ok: false, why: r.why};
    const plan = planOf(r.play);
    if (!plan) return {ok: false, why: "bad-play"};
    if (r.resumed) leaveShown(r.play, plan, c.now);
    const play = publicCook(r.play, plan);
    return {ok: true, got: {cook: {resumed: r.resumed, play}}};
  },
});

const showOp = defineOp<{i: number}>({
  type: "cook.show",
  hobby: "cook",
  inPlay: true,
  parse: (b) => typeof b.i === "number" && Number.isInteger(b.i) && b.i >= 0 &&
    b.i < 100 ? {i: b.i} : null,
  run(s, b, c) {
    const x = cur(s);
    if (!x) return {ok: false, why: "no-play"};
    if (doneOf(x.p, x.plan) || b.i !== x.p.steps.length) {
      return {ok: false, why: "bad-request"};
    }
    markShown(s, "cook", c.now);
    return {ok: true, got: {cook: {shown: b.i}}};
  },
});

const stepOp = defineOp<{i: number; t: number | null}>({
  type: "cook.step",
  hobby: "cook",
  inPlay: true,
  parse(b) {
    const okI = typeof b.i === "number" && Number.isInteger(b.i) &&
      b.i >= 0 && b.i < 100;
    const okT = b.t === null ||
      (typeof b.t === "number" && Number.isFinite(b.t) && b.t >= 0 &&
        b.t <= 3_600_000);
    return okI && okT ? {i: b.i as number, t: b.t as number | null} : null;
  },
  run(s, b, c) {
    const x = cur(s);
    if (!x) return {ok: false, why: "no-play"};
    const {p, plan} = x;
    if (b.i >= p.steps.length) {
      /* 失敗に届いたあとの合図は出さない。押した合図は、出した控えのあるものだけ（V-X08-2） */
      if (doneOf(p, plan)) return {ok: false, why: "bad-request"};
      if (b.t !== null) {
        const prev = p.steps.map((st) => (st.input as {t?: unknown} | null)?.t)
          .filter((t): t is number => typeof t === "number");
        const floor = Math.max(0, ...prev);
        const early = b.t < plan.at[b.i] - plan.lead;
        if (p.shownAt === null || b.t < floor || early) {
          return {ok: false, why: "bad-request"};
        }
      }
    }
    const out = stepPlay(s, "cook", b.i, {t: b.t}, c.now, plan.n,
      (q, i, input) => judgeInput(q as unknown as CookPlan, i, input));
    if ("why" in out) return {ok: false, why: out.why};
    const after = cur(s);
    if (!after) return {ok: false, why: "bad-play"};
    return {ok: true, got: {cook: {step: {i: out.step.i, judge: out.step.judge},
      already: out.already, play: publicCook(after.p, after.plan)}}};
  },
});

/** 調理を終えた結果（`got.cooked`） */
export type Cooked4 = {
  dish: string;
  plates: number;
  failed: boolean;
  star: number | null;
  perfect: number;
  ok: number;
  miss: number;
  /** 入ったクッキングの経験値 */
  xp: number;
  /** 初めて図鑑に載った */
  first: boolean;
};

const endOp = defineOp<Record<string, never>>({
  type: "cook.end",
  hobby: "cook",
  inPlay: true,
  parse: () => ({}),
  run(s, _b, c) {
    const x = cur(s);
    if (!x) return {ok: false, why: "no-play"};
    const {p, plan} = x;
    if (!doneOf(p, plan)) return {ok: false, why: "not-done"};
    const out = cookOutcome(p.steps.map((st) => st.judge), plan.n, plan.lv);
    endPlay(s, "cook");
    const dish = plan.recipe;
    const base = {dish, plates: plan.plates, perfect: out.perfect, ok: out.ok,
      miss: out.miss};
    if (out.failed || out.star === null) {
      /* 材料は始めたときに使ったまま。失敗の記録だけを残し、経験値にしない（V-C03-4） */
      if (s.fails?.[dish] === undefined) s.fails = {...s.fails, [dish]: c.now};
      const got: Cooked4 = {...base, failed: true, star: null, xp: 0,
        first: false};
      return {ok: true, got: {cooked: got}};
    }
    const star = out.star;
    addItem4(s, c.world.island, dishKey(dish, star), plan.plates, c.now);
    const dk = `d:${dish}`;
    const first = s.dex?.[dk] === undefined;
    if (first) s.dex = {...s.dex, [dk]: c.now};
    s.best = {...s.best, [dk]: Math.max(Number(s.best?.[dk]) || 0, star)};
    s.cooked = {...s.cooked, [dish]: (Number(s.cooked?.[dish]) || 0) + 1};
    const xp = cookXp(star, first);
    s.xp = {...s.xp, cook: (Number(s.xp?.cook) || 0) + xp};
    const starter = starterRecipe();
    const second = !!starter && dish !== starter.id;
    const events = ["cook", ...(second ? ["cook2"] : [])];
    const got: Cooked4 = {...base, failed: false, star, xp, first};
    return {ok: true, got: {cooked: got}, events};
  },
});

/* ======================================================= レシピ屋・食べる・売店 */

const buyOp = defineOp<{recipe: string}>({
  type: "recipe.buy",
  hobby: "cook",
  parse: (b) => typeof b.recipe === "string" && recipe4(b.recipe) ?
    {recipe: b.recipe} : null,
  run(s, b) {
    const r = recipe4(b.recipe);
    if (!r) return {ok: false, why: "bad-request"};
    if ((s.recipes ?? []).includes(r.id)) return {ok: false, why: "owned"};
    if (!shelf(s).some((x) => x.id === r.id)) {
      return {ok: false, why: "not-yet"};
    }
    const price = recipePrice4(r);
    if ((Number(s.coins) || 0) < price) return {ok: false, why: "coins"};
    s.coins = (Number(s.coins) || 0) - price;
    s.recipes = [...(s.recipes ?? []), r.id];
    return {ok: true, got: {bought: {recipe: r.id, coins: price}},
      events: ["buyRecipe"]};
  },
});

const eatOp = defineOp<{key: string}>({
  type: "dish.eat",
  stamina: "eat",
  parse(b) {
    const d = typeof b.key === "string" ? parseDishKey(b.key) : null;
    return d && recipe4(d.dish) ? {key: b.key as string} : null;
  },
  run(s, b, c) {
    const d = parseDishKey(b.key);
    const r = d ? recipe4(d.dish) : null;
    if (!d || !r) return {ok: false, why: "bad-request"};
    if (itemCount4(s, c.world.island, b.key) < 1) {
      return {ok: false, why: "no-item"};
    }
    const gain = eatGain(ingredientCount(r), d.star);
    if (!eatStamina(s, gain, c.now)) return {ok: false, why: "full"};
    takeItem4(s, c.world.island, b.key, 1);
    return {ok: true, got: {ate: {key: b.key, gain}}, events: ["eat"]};
  },
});

/**
 * 売店の買い取り値（1つ。K-57）。売れない品は null。メディア素材（動画素材 `v:` は段11・
 * 写真素材 `f:` は段7で足した）は `shop.ts` の `mediaPrice`。
 * @param {string} key 品の鍵
 * @return {number | null} コイン
 */
export function sellPrice(key: string): number | null {
  if (isMediaKey(key)) return mediaPrice(key);
  if (key.startsWith("m:")) {
    const f = key.slice(2);
    return FOOD_IDS.has(f) ? foodValue(f) : null;
  }
  const d = parseDishKey(key);
  const r = d ? recipe4(d.dish) : null;
  return d && r ? dishValue(r, d.star) : null;
}

/**
 * メディア素材の鍵か（動画素材 `v:`・写真素材 `f:`。表1-4）。
 * @param {string} key 品の鍵
 * @return {boolean} メディア素材か
 */
function isMediaKey(key: string): boolean {
  return key.startsWith("v:") || key.startsWith("f:");
}

/** 売れる食材（Ver.4 の食材の一覧。`catalog.ts` の `FOODS4`） */
const FOOD_IDS = new Set<string>(FOODS4);

/**
 * その日に売店で受け取ったコイン（K-57 の1日の上限で数える）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} コイン
 */
function soldToday(s: Life4, now: number): number {
  return s.stall?.day === day4(now) ? Number(s.stall.coins) || 0 : 0;
}

const sellOp = defineOp<{key: string; n: number}>({
  type: "shop.sell",
  parse(b) {
    const n = b.n === undefined ? 1 : b.n;
    if (typeof b.key !== "string" || sellPrice(b.key) === null ||
      typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 999) {
      return null;
    }
    return {key: b.key, n};
  },
  run(s, b, c) {
    const price = sellPrice(b.key);
    if (price === null) return {ok: false, why: "bad-request"};
    if (itemCount4(s, c.world.island, b.key) < b.n) {
      return {ok: false, why: "no-item"};
    }
    const coins = price * b.n;
    const paid = soldToday(s, c.now);
    if (paid + coins > K["K-57"].buybackCapPerDay) {
      return {ok: false, why: "limit"};
    }
    takeItem4(s, c.world.island, b.key, b.n);
    s.coins = (Number(s.coins) || 0) + coins;
    const day = day4(c.now);
    const same = s.stall?.day === day;
    s.stall = {day, n: same ? Number(s.stall.n) || 0 : 0,
      sold: (same ? Number(s.stall.sold) || 0 : 0) + b.n, coins: paid + coins};
    return {ok: true, got: {sold: {key: b.key, n: b.n, coins}},
      events: isMediaKey(b.key) ?
        ["sellShop", "sellMedia"] : ["sellShop"]};
  },
});

/* ======================================================= 画面に返す欄 */

/** 画面に返すクッキングの欄 */
export type CookView4 = {
  level: number;
  xp: number;
  /** 星の上限（K-52） */
  cap: number;
  /** 開いたコンロ（同時に作れる皿数） */
  stoves: number;
  /** 持っているレシピ（`can` はいまの材料で作れる皿数。コンロの数まで） */
  recipes: {id: string; tier: number; uses: Record<string, number>;
    signals: number; sec: number; can: number; starter: boolean}[];
  /** レシピ屋に並ぶもの */
  shelf: {id: string; tier: number; price: number}[];
  /** 持っている料理（星ごと。`value` は売店の買い取り値、`gain` は食べて戻るスタミナ） */
  dishes: {key: string; dish: string; star: number; n: number; value: number;
    gain: number}[];
  /** 持っている食材（`value` は売店の買い取り値） */
  foods: {key: string; food: string; n: number; value: number}[];
  /** 売店のその日の買い取り（K-57） */
  stall: {coins: number; cap: number};
  /** 失敗の記録（料理 → 初めて失敗した時刻。V-C03-4） */
  fails: {dish: string; at: number}[];
  play: CookPlay4 | null;
};

/**
 * 画面に返す形。
 * @param {Life4} s 書類
 * @param {Ctx4} c 文脈
 * @return {CookView4} 形
 */
export function cookView(s: Life4, c: Ctx4): CookView4 {
  const isl = c.world.island;
  const lv = cookLevel(s);
  const stoves = stovesOpen(c.world);
  const own = new Set(s.recipes ?? []);
  const recipes = RECIPES4.filter((r) => own.has(r.id)).map((r) => {
    let can = stoves;
    for (const [f, n] of Object.entries(r.uses)) {
      can = Math.min(can, Math.floor(itemCount4(s, isl, `m:${f}`) / n));
    }
    const signals = signalsOf(r.tier);
    return {id: r.id, tier: r.tier, uses: {...r.uses}, signals,
      sec: cookDurMs(signals) / 1000, can, starter: r.starter};
  });
  const dishes: CookView4["dishes"] = [];
  const foods: CookView4["foods"] = [];
  for (const [key, n] of bagEntries4(s, isl)) {
    const d = parseDishKey(key);
    const r = d ? recipe4(d.dish) : null;
    if (d && r) {
      dishes.push({key, dish: d.dish, star: d.star, n,
        value: dishValue(r, d.star),
        gain: Math.round(eatGain(ingredientCount(r), d.star) * 10) / 10});
      continue;
    }
    const v = key.startsWith("m:") ? sellPrice(key) : null;
    if (v !== null) foods.push({key, food: key.slice(2), n, value: v});
  }
  dishes.sort((a, b) => a.dish.localeCompare(b.dish) || b.star - a.star);
  foods.sort((a, b) => a.food.localeCompare(b.food));
  const x = cur(s);
  return {
    level: lv,
    xp: Number(s.xp?.cook) || 0,
    cap: starCap(lv),
    stoves,
    recipes,
    shelf: shelf(s).map((r) =>
      ({id: r.id, tier: r.tier, price: recipePrice4(r)})),
    dishes,
    foods,
    stall: {coins: soldToday(s, c.now), cap: K["K-57"].buybackCapPerDay},
    fails: Object.entries(s.fails ?? {})
      .filter(([d, at]) => recipe4(d) && typeof at === "number")
      .map(([dish, at]) => ({dish, at: at as number})),
    play: x ? publicCook(x.p, x.plan) : null,
  };
}

/** クッキングの部品 */
export const cookPart: Part4 = {
  name: "cook",
  ops: [startOp, showOp, stepOp, endOp, buyOp, eatOp, sellOp],
  settle: (s, now) => settlePlay(s, "cook", now, cookDeadline),
  view: (s, c) => cookView(s, c),
};
