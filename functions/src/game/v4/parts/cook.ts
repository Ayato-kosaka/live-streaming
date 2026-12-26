/**
 * **クッキングの部品**（段5。`docs/island-game-v4.md` 11章・18章・7章 V-D03-6・
 * 19章 V-B07。#1766。島のコンロで作る形は決定の記録 0082・表8-1 の T-06）。
 * 操作は7つ（本文 → 何を → 出す行動）。
 *
 * - `cook.start` `{stove, recipe}` → 島のコンロ `stove`（1から）に、材料を1品ぶん使って料理を入れる。
 *   そのコンロに作りかけの1品があれば、本文のレシピを読まずに続きから
 * - `cook.show` `{stove, i}` → そのコンロの合図 i が出た（サーバーの時計で控える。締め切りはここから）
 * - `cook.step` `{stove, i, t}` → 合図 i を押した、調理の時計の時刻 `t`（見ていて押さずに過ぎたは
 *   `null`）。合図の出ているあいだなら押せた、過ぎていれば逃した。サーバーが判定する
 * - `cook.end` `{stove}` → できあがった（または逃して失敗した）1品を受け取る。星を K-71 の確率で決めて、
 *   料理・経験値・図鑑・最高品質・失敗の記録を付け、コンロを空ける → 成功なら `cook`
 *   （最初のレシピでなければ `cook2` も）
 * - `recipe.buy` `{recipe}` → レシピ屋でコインで買う（K-33。並ぶ幅は習熟度。
 *   U-07 の推奨 A）→ `buyRecipe`。買うとレシピの物語（`recipe:<料理>`）が始まり、物語の最後でレシピが開く
 *   （決定の記録 0092）。章が渡すレシピ（V-C03-7。第3話の暗殺者のパスタ）は `story` で断る
 * - `dish.eat` `{key}` → 料理を1皿食べてスタミナを戻す（K-14。上限なら断る）→ `eat`
 * - `shop.sell` `{key, n}` → 食材・料理・メディア素材・珍品を売店に売る（K-57 の買い取り値）
 *   → `sellShop`（メディア素材は `sellMedia` も。動画素材は段11・写真素材は段7で足した。
 *   値は `shop.ts` の `mediaPrice`）
 *
 * - **コンロごとに1品**（`play.cook.<コンロの番号>`。V-C03-8・表1-7）。空いているコンロには、ほかの
 *   コンロの1品と関係なく別の料理を入れられる。並ぶ台数は島の発展の段で決まる（K-70。はじめ1台）
 * - **判定はサーバー**（V-X08-1）。画面が送るのは合図が出たことと押した時刻だけで、判定・星・料理の数は
 *   送らせない。何を信じ、何を信じないかは `cook.ts` の頭と PR の表
 * - 1品の形は `play.ts`（始める・段・締め切り・終える）。島を離れているあいだは、合図が出ないので
 *   次の合図の手前で止まって待つ（`cookClock`）。途中で離れて戻ったときは、判定の済んだ合図を
 *   保ち、合図の並びを引き直さず、材料を重ねて使わない（V-X08-4・V-C03-11）。続きを開く呼び出し
 *   （作りかけのコンロへの `cook.start`）は、出ていた合図を引っ込め、手前から出し直す。離れた・ほかの端末で開いた・
 *   電波が切れただけでは逃した扱いにしない。逃しは、合図の出ている鍋を見ている画面が「押さずに過ぎた」と
 *   言ってきたときだけ
 * - `cook.show`・`cook.step`・`cook.end` は始めた1品の中の段の呼び出し
 *   （`inPlay`）。1日の枠は `game4-act` を使わず `game4-play` で数える
 *   （V-X08-2。1品の数は `cook.start` の K-63 で数える。`http4.ts`）
 * - **スタミナを使わない**（V-D03-2・V-D03-3）。スタミナに触るのは食べる `dish.eat` だけで、`stamina: "eat"`
 *   を書く（受け口の見張りが、ほかの操作がスタミナを動かしたら断る）
 * - 共同クエストの数え（V-C03-12「島で作られた料理の数」）は、数え札を書く段（13段目）が `cook` の
 *   行動から数える（成功した1品で1つ）
 */

import {addItem4, bagEntries4, itemCount4, takeItem4} from "../bag";
import {firstDex} from "../book";
import {FOODS4, isRare} from "../catalog";
import {
  cookClock,
  cookDeadline,
  cookLevel,
  cookXp,
  dishMs,
  dishValue,
  doneAtOf,
  doneOf,
  failedOf,
  foodValue,
  graceMs,
  ingredientCount,
  judgeInput,
  makePlan,
  planOf,
  recipe4,
  recipePrice4,
  shelf,
  signalsOf,
  starOfSeed,
  starterRecipe,
  stovesOpen,
  RECIPES4,
  STOVES_MAX,
  type CookPlan,
} from "../cook";
import {soonest4} from "../cooldown";
import {day4, dayEnd4} from "../day";
import {sourceOf4, type Did4} from "../did";
import {learnCook4} from "../level";
import {itemStarted4, startItem4, storyId4} from "../items";
import {defineOp, type Ctx4, type Part4} from "../engine";
import {K} from "../k.gen";
import {
  beginPlay,
  endPlay,
  markShown,
  playAt,
  pullShown,
  publicPlay,
  settlePlay,
  stepPlay,
  stoveRow,
  stoveSlot,
} from "../play";
import {dishKey, parseDishKey, starCap} from "../quality";
import {foodCity4} from "../shelf";
import {mediaPrice, NO_CAP4} from "../shop";
import {eatGain, eatStamina} from "../stamina";
import {type Life4, type Play4} from "../shape";
import {needAt4} from "../story";

/* ======================================================= 1品の形 */

/** 画面に返す1品（種・控え・先の合図の時刻を返さない） */
export type CookPlay4 = {
  /** コンロの番号（1から） */
  stove: number;
  id: string;
  startedAt: number;
  recipe: string;
  n: number;
  durMs: number;
  lv: number;
  cap: number;
  /** 合図が出ているあいだ（ms。K-69） */
  grace: number;
  steps: {i: number; judge: string}[];
  /** 次に出る合図（判定の済んでいない最初の1つ）だけ。逃したか、残っていなければ null */
  next: {i: number; at: number} | null;
  /** いまの合図が出ている控えがあるか */
  shown: boolean;
  /** 調理の時計（サーバーの時計で見積もった値。離れていたら、次の合図の手前で止まっている） */
  clock: number;
  failed: boolean;
  /** 終えられる（`cook.end` を呼べる） */
  done: boolean;
  /** 前の決まりで火にかけた1品か（合図が押すまで消えず、離れてもこげない。決定の記録 0135） */
  calm: boolean;
};

/**
 * 画面に返す1品。
 * @param {number} stove コンロの番号
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 * @return {CookPlay4} 形
 */
export function publicCook(
  stove: number,
  p: Play4,
  plan: CookPlan,
  now: number,
): CookPlay4 {
  const failed = failedOf(p);
  const total = failed ? p.steps.length : plan.n;
  const pub = publicPlay(p, total, (x, i) => {
    const q = x as unknown as CookPlan;
    return {i, at: q.at[i]};
  });
  return {
    stove, id: pub.id, startedAt: pub.startedAt, recipe: plan.recipe,
    n: plan.n, durMs: plan.durMs, lv: plan.lv, cap: starCap(plan.lv),
    grace: plan.grace,
    steps: pub.steps, next: pub.next as CookPlay4["next"],
    shown: p.shownAt !== null && !failed, clock: cookClock(p, plan, now),
    failed, done: doneOf(p, plan, now), calm: plan.calm === true,
  };
}

/**
 * コンロの作りかけの1品と中身（無い・形が違えば null）。
 * @param {Life4} s 書類
 * @param {number} stove コンロの番号
 * @return {{p: Play4, plan: CookPlan} | null} 1品
 */
function cur(s: Life4, stove: number): {p: Play4; plan: CookPlan} | null {
  const p = playAt(s, stoveSlot(stove));
  const plan = p ? planOf(p) : null;
  return p && plan ? {p, plan} : null;
}

/**
 * **「押さずに過ぎた」を、逃したにしてよいか**（V-X08-4）。合図がいま出ていて、出してから猶予が過ぎているときだけ。
 * 引っ込めた合図（離れて戻った・ほかの端末で開いた）への言い分は、前の画面が見ていた合図のことなので、逃しにしない。
 * `earlyMs` は、出したと届くまでの遅れと、届いてからの遅れの差の分。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} now いま
 * @return {boolean} 逃したにしてよいか
 */
function passed(p: Play4, plan: CookPlan, now: number): boolean {
  if (plan.calm) return true;
  return p.shownAt !== null &&
    now - p.shownAt >= plan.grace - K["K-80"].earlyMs;
}

/**
 * **引っ込めた合図への「押した」か**（V-X08-4「その時点までの入力で判定する」）。いちど出した合図で、押した時刻が
 * 出ているあいだなら、引っ込めたあとに届いても押せた（電波が切れた間に押した1回・スマホで押した直後にPCで開いた）。
 * @param {Play4} p 1品
 * @param {CookPlan} plan 中身
 * @param {number} i 合図
 * @param {number} t 押した、調理の時計の時刻
 * @return {boolean} 通してよいか
 */
function lateHit(p: Play4, plan: CookPlan, i: number, t: number): boolean {
  return p.called === i && judgeInput(plan, i, {t}) === "hit";
}

/**
 * コンロの番号の本文か（1〜K-70 のいちばん多い段）。
 * @param {unknown} x 本文の値
 * @return {boolean} 番号か
 */
function okStove(x: unknown): x is number {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 &&
    x <= STOVES_MAX;
}

/* ======================================================= 調理 */

const startOp = defineOp<{stove: number; recipe: string | null}>({
  type: "cook.start",
  hobby: "cook",
  parse(b) {
    const recipe = b.recipe === undefined ? null :
      typeof b.recipe === "string" && recipe4(b.recipe) ? b.recipe : undefined;
    if (recipe === undefined || !okStove(b.stove)) return null;
    return {stove: b.stove, recipe};
  },
  run(s, b, c) {
    const slot = stoveSlot(b.stove);
    const open = playAt(s, slot);
    if (!open && !b.recipe) return {ok: false, why: "no-play"};
    /* 新しく始めるのは、島のコンロの台数の中で、調理中の数が台数に届いていないときだけ（前の章から
       持ち越した調理は、台数を超えていても続ける。V-G04-4。同じ島のあいだは、空いたコンロが台数の中に
       在れば数も届いていない） */
    const busy = Object.keys(stoveRow(s.play?.cook)).length;
    if (!open && (b.stove > stovesOpen(c.world) ||
      busy >= stovesOpen(c.world))) {
      return {ok: false, why: "stove"};
    }
    const r = beginPlay<"no-material" | "no-recipe">(s, slot, c.now, () => {
      const rec = recipe4(String(b.recipe));
      if (!rec || !s.recipes.includes(rec.id)) {
        return {why: "no-recipe"};
      }
      const isl = c.world.island;
      for (const [f, n] of Object.entries(rec.uses)) {
        if (itemCount4(s, isl, `m:${f}`) < n) return {why: "no-material"};
      }
      const items: Record<string, number> = {};
      for (const [f, n] of Object.entries(rec.uses)) {
        takeItem4(s, isl, `m:${f}`, n);
        items[`m:${f}`] = n;
      }
      return {id: c.op, seed: c.seed >>> 0, paid: {items},
        plan: makePlan(rec, cookLevel(s), learnCook4(s))};
    });
    if ("why" in r) return {ok: false, why: r.why};
    const plan = planOf(r.play);
    if (!plan) return {ok: false, why: "bad-play"};
    if (r.resumed) pullShown(r.play);
    const play = publicCook(b.stove, r.play, plan, c.now);
    return {ok: true, got: {cook: {stove: b.stove, resumed: r.resumed, play}}};
  },
});

const showOp = defineOp<{stove: number; i: number}>({
  type: "cook.show",
  hobby: "cook",
  inPlay: true,
  parse: (b) => okStove(b.stove) && typeof b.i === "number" &&
    Number.isInteger(b.i) && b.i >= 0 && b.i < 100 ?
    {stove: b.stove, i: b.i} : null,
  run(s, b, c) {
    const x = cur(s, b.stove);
    if (!x) return {ok: false, why: "no-play"};
    const {p, plan} = x;
    if (failedOf(p) || b.i !== p.steps.length || b.i >= plan.n) {
      return {ok: false, why: "bad-request"};
    }
    /* 調理の時計が合図の時刻に届く前には出せない（早く出して1品を縮める道を作らない） */
    if (p.shownAt === null &&
      cookClock(p, plan, c.now, false) < plan.at[b.i] - K["K-80"].earlyMs) {
      return {ok: false, why: "early"};
    }
    markShown(s, stoveSlot(b.stove), c.now);
    return {ok: true, got: {cook: {stove: b.stove, shown: b.i}}};
  },
});

const stepOp = defineOp<{stove: number; i: number; t: number | null}>({
  type: "cook.step",
  hobby: "cook",
  inPlay: true,
  parse(b) {
    const okI = typeof b.i === "number" && Number.isInteger(b.i) &&
      b.i >= 0 && b.i < 100;
    const okT = b.t === null ||
      (typeof b.t === "number" && Number.isFinite(b.t) && b.t >= 0 &&
        b.t <= 3_600_000);
    return okStove(b.stove) && okI && okT ?
      {stove: b.stove, i: b.i as number, t: b.t as number | null} : null;
  },
  run(s, b, c) {
    const x = cur(s, b.stove);
    if (!x) return {ok: false, why: "no-play"};
    const {p, plan} = x;
    if (b.i >= p.steps.length) {
      /* 逃したあとの合図は出さない。押した合図は、出した控えのあるものだけ（V-X08-2） */
      if (failedOf(p) || b.i !== p.steps.length || b.i >= plan.n) {
        return {ok: false, why: "bad-request"};
      }
      /* 逃しにできない「押さずに過ぎた」: 何も決めず、いまの鍋を返す（画面はそこから続ける） */
      if (b.t === null && !passed(p, plan, c.now)) {
        return {ok: true, got: {cook: {stove: b.stove,
          step: {i: b.i, judge: "wait"}, already: true,
          play: publicCook(b.stove, p, plan, c.now)}}};
      }
      if (b.t !== null) {
        const prev = p.steps.map((st) => (st.input as {t?: unknown} | null)?.t)
          .filter((t): t is number => typeof t === "number");
        const floor = Math.max(0, ...prev);
        const early = b.t < plan.at[b.i];
        const seen = p.shownAt !== null || lateHit(p, plan, b.i, b.t);
        if (!seen || b.t < floor || early) {
          return {ok: false, why: "bad-request"};
        }
      }
    }
    const slot = stoveSlot(b.stove);
    const out = stepPlay(s, slot, b.i, {t: b.t}, c.now, plan.n,
      (q, i, input) => judgeInput(q as unknown as CookPlan, i, input));
    if ("why" in out) return {ok: false, why: out.why};
    const after = cur(s, b.stove);
    if (!after) return {ok: false, why: "bad-play"};
    return {ok: true, got: {cook: {stove: b.stove,
      step: {i: out.step.i, judge: out.step.judge},
      already: out.already,
      play: publicCook(b.stove, after.p, after.plan, c.now)}}};
  },
});

/**
 * 1品を始めたときに使った材料（鍵 `m:<食材>` → 数）。
 * @param {Play4} p 1品
 * @return {Record<string, number>} 材料
 */
function paidOf(p: Play4): Record<string, number> {
  const items = (p.paid as {items?: unknown} | null | undefined)?.items;
  const out: Record<string, number> = {};
  if (typeof items !== "object" || items === null) return out;
  for (const [key, n] of Object.entries(items)) {
    if (key.startsWith("m:") && typeof n === "number" && n > 0) out[key] = n;
  }
  return out;
}

/** 1品を受け取った結果（`got.cooked`） */
export type Cooked4 = {
  stove: number;
  dish: string;
  failed: boolean;
  star: number | null;
  /** 押せた合図の数 */
  hit: number;
  /** 覚えているあいだに渡した材料（食材 → 数）と、いくつ目の品か（K-84） */
  treat?: {n: number; items: Record<string, number>};
  /** 焦げた品の材料を、宿の人が渡し直したぶん（食材 → 数。覚えているあいだだけ。V-C03-14） */
  back?: Record<string, number>;
  /** 逃した合図の数 */
  miss: number;
  /** 入ったクッキングの経験値 */
  xp: number;
  /** 初めて図鑑に載った */
  first: boolean;
};

const endOp = defineOp<{stove: number}>({
  type: "cook.end",
  hobby: "cook",
  inPlay: true,
  parse: (b) => okStove(b.stove) ? {stove: b.stove} : null,
  run(s, b, c) {
    const x = cur(s, b.stove);
    if (!x) return {ok: false, why: "no-play"};
    const {p, plan} = x;
    if (!doneOf(p, plan, c.now)) return {ok: false, why: "not-done"};
    endPlay(s, stoveSlot(b.stove));
    const dish = plan.recipe;
    const hit = p.steps.filter((st) => st.judge === "hit").length;
    const miss = p.steps.length - hit;
    const base = {stove: b.stove, dish, hit, miss};
    if (failedOf(p)) {
      /* 失敗の記録だけを残し、経験値にしない（V-C03-4） */
      if (s.fails?.[dish] === undefined) s.fails = {...s.fails, [dish]: c.now};
      const got: Cooked4 = {...base, failed: true, star: null, xp: 0,
        first: false};
      /* 覚えているあいだは、使った材料をその場で渡し直す（V-C03-14。焦げる手ごたえは残し、材料は失わせない） */
      if (plan.learn) {
        const back: Record<string, number> = {};
        for (const [key, n] of Object.entries(paidOf(p))) {
          addItem4(s, c.world.island, key, n, c.now);
          back[key.slice(2)] = n;
        }
        got.back = back;
      }
      return {ok: true, got: {cooked: got}};
    }
    /* 星は押す上手さで決めず、始めたときの習熟度と種で引く（K-71。V-C03-5） */
    const star = starOfSeed(plan.lv, p.seed);
    addItem4(s, c.world.island, dishKey(dish, star), 1, c.now);
    const dk = `d:${dish}`;
    /* 図鑑と最高品質の入口は `book.ts` の1本（段10） */
    const first = firstDex(s, dk, c.now, star);
    s.cooked = {...s.cooked, [dish]: (s.cooked[dish] ?? 0) + 1};
    const xp = cookXp(star, first);
    s.xp = {...s.xp, cook: s.xp.cook + xp};
    const starter = starterRecipe();
    const second = !!starter && dish !== starter.id;
    const on = `d:${dish}` as const;
    const did: Did4[] = [{ev: "cook", on},
      ...(second ? [{ev: "cook2", on} as const] : [])];
    const got: Cooked4 = {...base, failed: false, star, xp, first};
    /* 覚えているあいだは、何品か作るごとに、いま作った料理の材料を渡す（同じ往復だけが10回続かない。K-84・V-C03-14） */
    const made = learnCook4(s);
    const t = K["K-84"];
    if (made !== null && (made + 1) % t.treatEvery === 0) {
      const items: Record<string, number> = {};
      for (const [f, n] of Object.entries(recipe4(dish)?.uses ?? {})) {
        addItem4(s, c.world.island, `m:${f}`, n * t.treatDishes, c.now);
        items[f] = n * t.treatDishes;
      }
      got.treat = {n: made + 1, items};
    }
    return {ok: true, got: {cooked: got}, did};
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
    const story = storyId4("recipe", r.id);
    // 持っている・物語のあいだ（買ってある）は、持っている扱いで断る
    if (s.recipes.includes(r.id) || itemStarted4(s, story)) {
      return {ok: false, why: "owned"};
    }
    /* 物語で開くレシピはレシピ屋で売らない（V-C03-7・物語の仕様 VS-19） */
    if (r.story) return {ok: false, why: "story"};
    if (!shelf(s).some((x) => x.id === r.id)) {
      return {ok: false, why: "not-yet"};
    }
    const price = recipePrice4(r);
    if (s.coins < price) return {ok: false, why: "coins"};
    /* 買うと、そのレシピの物語が始まる。レシピは物語の最後の手順で開く（V-C03-7・VS-19。決定の記録 0092） */
    if (!startItem4(s, story)) return {ok: false, why: "owned"};
    s.coins = s.coins - price;
    return {ok: true, got: {bought: {recipe: r.id, coins: price, story}},
      did: [{ev: "buyRecipe", on: `d:${r.id}`}]};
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
    return {ok: true, got: {ate: {key: b.key, gain}},
      did: [{ev: "eat", on: `d:${d.dish}`}]};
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
  /* 珍品はどれも同じ値（K-57 の `rare`。V-E04-2・V-C02-4） */
  if (key.startsWith("r:")) {
    return isRare(key.slice(2)) ? K["K-57"].buyback.rare : null;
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
 * その日に売店で受け取ったコイン。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {number} コイン
 */
function soldToday(s: Life4, now: number): number {
  return s.stall.day === day4(now) ? s.stall.coins : 0;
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
    takeItem4(s, c.world.island, b.key, b.n);
    s.coins = s.coins + coins;
    const day = day4(c.now);
    const same = s.stall.day === day;
    s.stall = {day, n: same ? s.stall.n : 0,
      sold: (same ? s.stall.sold : 0) + b.n, coins: paid + coins};
    return {ok: true, got: {sold: {key: b.key, n: b.n, coins}},
      did: [{ev: "sellShop", on: b.key},
        ...(isMediaKey(b.key) ?
          [{ev: "sellMedia", on: sourceOf4(b.key)} as const] : [])]};
  },
});

/* ======================================================= 画面に返す欄 */

/** 画面に返すクッキングの欄 */
export type CookView4 = {
  level: number;
  xp: number;
  /** 星の上限（K-52） */
  cap: number;
  /** 島に並んだコンロの台数（K-70） */
  stoves: number;
  /** いまの習熟度で、合図が出ているあいだ（ms。K-69。次に入れる1品から効く） */
  grace: number;
  /**
   * 持っているレシピ（`level` はレシピが開く習熟度、`signals`・`sec` は合図の数と1品の秒。
   * `can` はいまの材料で作れる品数。`got` は教わった順（0 が最初。台所の画面が、物語の手順に料理の
   * 指定が無いときに「最後に教わった料理」を最初に選ぶのに使う。VU-43）
   */
  recipes: {id: string; level: number; uses: Record<string, number>;
    signals: number; sec: number; can: number; starter: boolean;
    got: number}[];
  /**
   * レシピ屋に並ぶもの（`uses` は材料。買う前に、何が要るかを見せる）。`away` は、旅でしか採れない材料のうち、
   * 採れる街の行き先をまだ持っていないもの（食材 → 街の名前。買ってから行けないと知ることのないように）
   */
  shelf: {id: string; level: number; price: number;
    uses: Record<string, number>; away?: Record<string, string>}[];
  /** 持っている料理（星ごと。`value` は売店の買い取り値、`gain` は食べて戻るスタミナ） */
  dishes: {key: string; dish: string; star: number; n: number; value: number;
    gain: number}[];
  /** 持っている食材（`value` は売店の買い取り値） */
  foods: {key: string; food: string; n: number; value: number}[];
  /** 売店のその日の買い取り（K-57） */
  stall: {coins: number; cap: number};
  /** 失敗の記録（料理 → 初めて失敗した時刻。V-C03-4） */
  fails: {dish: string; at: number}[];
  /** 並んだコンロ（番号の順）と、その上の作りかけの1品 */
  row: {stove: number; play: CookPlay4 | null}[];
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
  const learned = s.recipes;
  const own = new Set(learned);
  const recipes = RECIPES4.filter((r) => own.has(r.id)).map((r) => {
    let can = Infinity;
    for (const [f, n] of Object.entries(r.uses)) {
      can = Math.min(can, Math.floor(itemCount4(s, isl, `m:${f}`) / n));
    }
    const signals = signalsOf(r.tier);
    return {id: r.id, level: r.tier, uses: {...r.uses}, signals,
      sec: dishMs(r.tier) / 1000, can: Number.isFinite(can) ? can : 0,
      starter: r.starter, got: learned.indexOf(r.id)};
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
  const busy = Object.keys(stoveRow(s.play?.cook)).map(Number);
  const last = Math.max(stoves, ...busy);
  const row: CookView4["row"] = [];
  for (let no = 1; no <= last; no++) {
    const x = cur(s, no);
    row.push({stove: no, play: x ? publicCook(no, x.p, x.plan, c.now) : null});
  }
  return {
    level: lv,
    xp: s.xp.cook,
    cap: starCap(lv),
    stoves,
    grace: graceMs(lv),
    recipes,
    shelf: shelf(s).map((r) => {
      const away = Object.fromEntries(Object.keys(r.uses).flatMap((f) => {
        const c = needAt4(f).includes("trip") ? foodCity4(s, f) : null;
        return c?.where ? [[f, c.name]] : [];
      }));
      return {id: r.id, level: r.tier, price: recipePrice4(r),
        uses: {...r.uses}, ...(Object.keys(away).length ? {away} : {})};
    }),
    dishes,
    foods,
    stall: {coins: soldToday(s, c.now), cap: NO_CAP4},
    fails: Object.entries(s.fails)
      .filter(([d, at]) => recipe4(d) && typeof at === "number")
      .map(([dish, at]) => ({dish, at: at as number})),
    row,
  };
}

/**
 * 取引の頭: どのコンロでも、出ていて締め切りを過ぎた合図を引っ込める（VM-10）。締め切りまで「押した」も「押さずに
 * 過ぎた」も届かないのは、画面が見ていない（離れた・電波が切れた）とき。
 * @param {Life4} s 書類（書き換える）
 * @param {number} now いま
 * @return {boolean} 書き換えたか
 */
function settleStoves(s: Life4, now: number): boolean {
  let moved = false;
  for (const no of Object.keys(stoveRow(s.play?.cook))) {
    if (settlePlay(s, stoveSlot(Number(no)), now, cookDeadline)) moved = true;
  }
  return moved;
}

/** クッキングの部品 */
export const cookPart: Part4 = {
  name: "cook",
  ops: [startOp, showOp, stepOp, endOp, buyOp, eatOp, sellOp],
  settle: settleStoves,
  view: (s, c) => cookView(s, c),
  /*
   * 押し終えた1品ができあがる時刻と、日の切れ目（売店で売った額）。鍋の合図は、画面が手元の時計で数える
   * （`clock` と `next` を渡してある）
   */
  next: (s, c) => soonest4([...Object.keys(stoveRow(s.play?.cook))
    .map((no) => {
      const x = cur(s, Number(no));
      return x ? doneAtOf(x.p, x.plan, c.now) : null;
    }), dayEnd4(c.now)], c.now),
};
