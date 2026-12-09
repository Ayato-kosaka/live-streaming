/**
 * 島のくらし（ゲーム）の**決めるところ**（`docs/island-game.md` 4・5・7・10章）。
 *
 * `reduce(くらし, 操作, いま, 島, まわり)` → 新しいくらし・受け取ったもの・
 * 島へのはね返り（`effects`）。**置き場も時計も読まない**（時刻は口が
 * サーバーの時計で渡す。G-90）。結果（持ち帰り・できた皿・値段）はここで決まり、
 * 画面から来た値は「何をしたいか」しか使わない。
 *
 * - 数と計算は `rules.gen.ts`（`site/content/game.ts` の写し）だけを使う。
 *   ここに数を書き写さない（書いてあるのは、口の都合の数だけ: 控える操作の数・券の寿命）
 * - 同じ操作の番号（`op`）が2度来たら、**前の結果を返して何も変えない**（G-92）
 * - 断るときは `Why` の言葉を1つ返し、くらしは1文字も変えない（G-95）
 *
 * 置き場とのやりとり（取引・数え札）は `store.ts`、口は `http.ts`。
 */

import {
  CROPS,
  ERRAND_TIERS,
  FARM,
  FIELDS,
  GAME_RECIPES,
  MATERIALS,
  PLOTS,
  QUEST,
  SKIP,
  ORDERS,
  PLACED_KEY,
  STALL,
  STARTER,
  STOVES,
  WEAR_DEFAULT,
  WEAR_RANGE,
  adDay,
  buildingPlots,
  findPet,
  findRare,
  rareFor,
  rareRoll,
  cookMinutes,
  cropMinutes,
  dailyOrders,
  orderKey,
  DISH_CAP,
  deliverRoom,
  dishKey,
  errandHaul,
  findErrand,
  findRecipe,
  fertilizerPrice,
  findCrop,
  harvestYield,
  isBuilt,
  isOpen,
  jewelsToFinish,
  nextPlot,
  materialKey,
  questBase,
  recipePrice,
  recipeUnlocked,
  shelfAdds,
  stallPrice,
  tutorialSkip,
  type Act,
  type ActResult,
  type CookJob,
  type ErrandJob,
  type FarmJob,
  type IslandState,
  type ItemKey,
  type Listing,
  type MaterialId,
  type Me,
  type Order,
  type Wear,
  type Why,
} from "./rules.gen";
import {
  STARTER_GRANT,
  jewelSummary,
  spend,
  usable,
  type Grant,
  type LotUpdate,
} from "./ledger";

/* ------------------------------------------------------------------ 形 */

/** 受け取ったもの（`ActResult` の `got`） */
export type Got = NonNullable<Extract<ActResult, {ok: true}>["got"]>;

/** おつかいの山札。**種は画面に渡さない**（G-21） */
export type Deck = {seed: number; drawn: number; count: number};

/** 控えておく1操作。同じ番号が来たら `got` をそのまま返す */
export type OpRecord = {op: string; got?: Got};

/**
 * 広告の券。1枚だけ持つ（新しく出すと前のは消える）。1回きり・短い寿命。
 * `at` は出した時刻で、`SKIP.adMinMs` たつまでは時短に使えない
 */
export type AdTicket = {id: string; at: number; exp: number};

/** くらし（`gamePlayers/{島}_{uid}` の中身）。`Me` は、ここから作る */
export type Life = {
  island: string;
  uid: string;
  /** 作った時刻。**これが無い書類は、まだ始めていない**（ジュエルの欄だけ先にあることがある） */
  made: number;
  coins: number;
  bag: Record<ItemKey, number>;
  recipes: string[];
  /**
   * 一度レシピ屋に並んだ、まだ買っていないレシピ（`Me.shelf`）。料理を受け取るたびに足し（`shelfAdds`）、
   * 消さない。毎週足す料理で1つ前の料理が変わっても、ここに在るレシピは閉じない（0054）
   */
  shelf: string[];
  seen: string[];
  cooked: Record<string, number>;
  errand: ErrandJob | null;
  /** かまど → 用事。空のかまどは持たない */
  stoves: Record<string, CookJob>;
  /** 畑の区画 → 用事。空の区画は持たない（決定の記録 0060） */
  farm: Record<string, FarmJob>;
  /** 持っている肥料の数 */
  fert: number;
  /** これまでの収穫の回数（豊作のくじの何回目。`harvestYield`） */
  farmN: number;
  wear: Wear;
  /** 買ったペット（`PETS` の id。決定の記録 0061）。売れない・手放せない */
  pets: string[];
  /** おつかいで持ち帰っためずらしい品（id → 数）。売れない・市場に出せない */
  rares: Record<string, number>;
  /**
   * 案内（G-86）がまだその段を出すか。**その用事をまだ一度も受け取っていなければ true**。
   * 時短の出どころではない（案内の時短は、はじめに配るジュエル。0051 決定5）
   */
  tutorial: {cook: boolean; errand: boolean};
  deck: Deck;
  /** 広告で進めた回数（その日の分）。日付は `adDay` */
  ads: {day: string; used: number};
  /** 売店で買った素材の数（その日の分。運営の決定 6-2）。日付は `adDay` */
  stall: {day: string; n: number};
  /**
   * その日の住人の注文の板（`dailyOrders`）と、納めた注文の番号。日付は `adDay`（5-2）。
   * **その日はじめての操作で控え**、日中にレシピを買っても板を変えない（`refreshOrders`）
   */
  orders: {day: string; list: Order[]; done: number[]};
  adTicket: AdTicket | null;
  jewelDebt: number;
  ops: OpRecord[];
  rev: number;
};

/** 島の開き（`gameIsland/{島}` の中身のうち、ここで使うもの） */
export type IslandView = {
  cooks: Record<string, number>;
  /** 作物 → 島で収穫した回数（畑の区画の条件。決定の記録 0060） */
  harvests: Record<string, number>;
  /** おつかいの長さ → 島で受け取った回数（建設クエストの条件。G-35） */
  errands: Record<string, number>;
  /** 予定地 → 料理 → 届けた皿数（建設クエストの料理の条件。0054） */
  delivered: Record<string, Record<string, number>>;
  open: Record<string, number>;
  /**
   * 予定地 → 島に置かれたときの数（条件の鍵 `needKey` → 数。おつかいは3つの長さ全部。G-35）。
   * **一度書いた数は変えない。** 条件が足されて鍵が足りないときだけ、足りない鍵をそのときの数で足す
   */
  base: Record<string, Record<string, number>>;
  /** 予定地 → 置かれたまとめの、直近 `QUEST.activeDays` 日に遊んだ人数（`base` と一緒に1度だけ） */
  people: Record<string, number>;
  /**
   * 島で最初に料理かおつかいを受け取ったと分かったまとめの時刻（無ければ null）。予定地は、見た日の順に
   * ここから `QUEST.placeEveryDays` 日ごとに1つ置く（`plotDueAt`。4-4）。一度書いたら変えない
   */
  first?: number | null;
};

/** くらしの外から渡すもの */
export type Env = {
  /** 広告（見本）を出してよいか（`GAME_ADS_MOCK`） */
  adsOn: boolean;
  /** 新しい券の番号（乱数は口が作る。ここは純粋に保つ） */
  newId: string;
  /** その人のジュエル（ジュエルで進めるときだけ要る） */
  lots: readonly Grant[];
  /**
   * 描いたキャラクターを持つ人か（`wear` のときだけ口が引いて渡す。G-28）。
   * 引き当ては着せ替えの口と同じ（`wardrobe.ts`）。**true でなければ持たせない**
   */
  character?: boolean;
};

/** 島やほかの書類へのはね返り。`store.ts` が同じ取引の中で書く */
export type Effect =
  | {kind: "cook"; slug: string}
  | {kind: "harvest"; crop: string}
  | {kind: "errand"; tier: string}
  | {kind: "deliver"; plot: string; slug: string; n: number}
  | {kind: "jewels"; updates: LotUpdate[]};

/** 1操作の結果 */
export type Step =
  | {ok: true; life: Life; got?: Got; effects: Effect[]; dup?: boolean}
  | {ok: false; why: Why};

/** 控えておく操作の数。二度押し・再送・2つの端末なら十分に足りる */
export const OPS_KEEP = 32;
/** 広告の券の寿命（見本の広告を見終わるまで） */
export const TICKET_MS = 15 * 60_000;
/** 操作の番号の形。画面が付ける */
export const OP_ID = /^[A-Za-z0-9_-]{6,64}$/;
/** 券の番号の形 */
export const TICKET_ID = /^[a-f0-9]{32}$/;

/* ------------------------------------------------------------ 読む */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const STOVE_IDS = new Set(STOVES.map((s) => s.id));
const FIELD_IDS = new Set(FIELDS.map((f) => f.id));
const CROP_IDS = new Set(CROPS.map((c) => c.id as string));
const MATERIAL_IDS = new Set(MATERIALS.map((m) => m.id as string));
/**
 * 野菜を分ける前の袋の鍵（`m:veg`）を、分けたあとの野菜に順に配る（決定の記録 0060）。
 * 1枚あたりの値打ちは前と同じなので、数をそのまま配り直す
 */
const VEG_SPLIT = ["onion", "carrot", "potato", "paprika", "garlic"];
const SLUGS = new Set(GAME_RECIPES.map((r) => r.slug));
const TIERS = new Set(ERRAND_TIERS.map((t) => t.id as string));
const PLOT_IDS = new Set(PLOTS.map((p) => p.id));
/** 遊んだ人を数える窓（ミリ秒） */
const ACTIVE_MS = QUEST.activeDays * 86_400_000;

/**
 * 値が `[lo, hi]` の中の数か。
 * @param {unknown} v 値
 * @param {number[]} r 幅
 * @return {boolean} 中なら true
 */
function within(v: unknown, r: readonly number[]): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];
}

/**
 * 画面から来た本文を、操作として読む。**知っている欄だけを、形を確かめて**
 * 組み直す（知らない欄は捨てる）。読めなければ null（`bad-request`）。
 * @param {unknown} body 本文
 * @return {Act | null} 操作
 */
export function parseAct(body: unknown): Act | null {
  if (!isObj(body)) return null;
  const op = body.op;
  if (typeof op !== "string" || !OP_ID.test(op)) return null;
  const str = (k: string): string =>
    typeof body[k] === "string" ? (body[k] as string) : "";
  switch (body.type) {
  case "errand.start": {
    const tier = str("tier");
    return TIERS.has(tier) ?
      {op, type: "errand.start", tier: tier as "s" | "m" | "l"} : null;
  }
  case "errand.collect":
    return {op, type: "errand.collect"};
  case "cook.start": {
    const stove = str("stove");
    const slug = str("slug");
    return STOVE_IDS.has(stove) && SLUGS.has(slug) ?
      {op, type: "cook.start", stove, slug} : null;
  }
  case "cook.collect": {
    const stove = str("stove");
    return STOVE_IDS.has(stove) ? {op, type: "cook.collect", stove} : null;
  }
  case "recipe.buy": {
    const slug = str("slug");
    return SLUGS.has(slug) ? {op, type: "recipe.buy", slug} : null;
  }
  case "deliver": {
    const plot = str("plot");
    const slug = str("slug");
    const n = body.n;
    if (!PLOT_IDS.has(plot) || !SLUGS.has(slug)) return null;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 ||
      n > QUEST.maxDeliver) {
      return null;
    }
    return {op, type: "deliver", plot, slug, n};
  }
  case "order": {
    const i = body.i;
    const slug = str("slug");
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 ||
      i >= ORDERS.board + ORDERS.crops.cards ||
      (!SLUGS.has(slug) && !CROP_IDS.has(slug))) {
      return null;
    }
    /* 押した板の日付（6-3）。載っていれば形を見る */
    if (body.day !== undefined) {
      const day = str("day");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
      return {op, type: "order", i, slug, day};
    }
    return {op, type: "order", i, slug};
  }
  case "skip": {
    const job = str("job");
    const source = str("source");
    if (job !== "errand" && !STOVE_IDS.has(job)) return null;
    if (source === "ad") {
      const ticket = str("ticket");
      return TICKET_ID.test(ticket) ?
        {op, type: "skip", job, source, ticket} : null;
    }
    /* 出どころはジュエルと広告だけ。前の「はじめの1回」（`tutorial`）は形の違う要求 */
    if (source !== "jewel") return null;
    return {op, type: "skip", job, source};
  }
  case "farm.plant": {
    const field = str("field");
    const crop = str("crop");
    if (!FIELD_IDS.has(field) || !CROP_IDS.has(crop)) return null;
    if (body.fert !== undefined && typeof body.fert !== "boolean") return null;
    return {op, type: "farm.plant", field, crop: crop as MaterialId,
      fert: body.fert === true};
  }
  case "farm.harvest": {
    const field = str("field");
    return FIELD_IDS.has(field) ? {op, type: "farm.harvest", field} : null;
  }
  case "fert.buy": {
    const n = body.n;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 ||
      n > FARM.fertilizer.maxBuy) {
      return null;
    }
    return {op, type: "fert.buy", n};
  }
  case "stall.buy": {
    /* 売店は素材だけ（料理は売らない。6-2） */
    const key = str("key");
    const n = body.n;
    if (!key.startsWith("m:") || !MATERIAL_IDS.has(key.slice(2))) return null;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 ||
      n > STALL.perDay) {
      return null;
    }
    return {op, type: "stall.buy", key: key as ItemKey, n};
  }
  case "ad.ticket":
    return {op, type: "ad.ticket"};
  case "tutorial.end":
    return {op, type: "tutorial.end"};
  case "wear": {
    const w = body.wear;
    if (!isObj(w)) return null;
    const dish = w.dish;
    /* 品は料理か、めずらしい品（決定の記録 0061） */
    if (dish !== null && !(typeof dish === "string" &&
      (SLUGS.has(dish) || !!findRare(dish)))) {
      return null;
    }
    /* ペットは無し（null・欄なし）か、在るペット */
    const pet = w.pet ?? null;
    if (pet !== null && !(typeof pet === "string" && findPet(pet))) {
      return null;
    }
    if (!within(w.x, WEAR_RANGE.x) || !within(w.y, WEAR_RANGE.y) ||
      !within(w.s, WEAR_RANGE.s)) {
      return null;
    }
    return {op, type: "wear", wear: {dish, x: w.x, y: w.y, s: w.s, pet}};
  }
  case "pet.buy": {
    const pet = str("pet");
    return findPet(pet) ? {op, type: "pet.buy", pet} : null;
  }
  default:
    return null;
  }
}

/**
 * 数の入れ物を読む（負・小数・数でないものは落とす）。
 * @param {unknown} v 値
 * @return {Record<string, number>} 鍵 → 0 より大きい整数
 */
function counts(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    if (typeof n === "number" && Number.isInteger(n) && n > 0) out[k] = n;
  }
  return out;
}

/**
 * 用事を読む。形が違えば null。
 * @param {unknown} v 値
 * @param {string} key 用事の名前の欄（`tier` か `slug`）
 * @return {object | null} 用事
 */
function jobOf<T extends "tier" | "slug" | "crop">(
  v: unknown,
  key: T,
): ({startedAt: number; endsAt: number} & Record<T, string>) | null {
  if (!isObj(v)) return null;
  const s = v.startedAt;
  const e = v.endsAt;
  const name = v[key];
  if (typeof s !== "number" || typeof e !== "number") return null;
  if (typeof name !== "string") return null;
  return {startedAt: s, endsAt: e, [key]: name} as
    {startedAt: number; endsAt: number} & Record<T, string>;
}

/**
 * 書類の中身を、くらしとして読む。**まだ始めていなければ null**
 * （`made` が無い。投げ銭のジュエルの欄だけが先にあることがある）。
 * @param {Record<string, unknown>} v 中身
 * @return {Life | null} くらし
 */
export function lifeOf(v: Record<string, unknown>): Life | null {
  if (typeof v.made !== "number") return null;
  const deck = isObj(v.deck) ? v.deck : {};
  const stoves: Record<string, CookJob> = {};
  if (isObj(v.stoves)) {
    for (const [id, j] of Object.entries(v.stoves)) {
      const job = jobOf(j, "slug");
      if (job && STOVE_IDS.has(id)) stoves[id] = job;
    }
  }
  const farm: Record<string, FarmJob> = {};
  if (isObj(v.farm)) {
    for (const [id, j] of Object.entries(v.farm)) {
      const job = jobOf(j, "crop");
      if (job && FIELD_IDS.has(id) && CROP_IDS.has(job.crop)) {
        farm[id] = {...job, crop: job.crop as MaterialId,
          fert: isObj(j) && j.fert === true};
      }
    }
  }
  /* 野菜を分ける前の `m:veg` は、分けたあとの野菜に順に配り直す（0060） */
  const bag = counts(v.bag);
  const veg = bag["m:veg"] ?? 0;
  delete bag["m:veg"];
  for (let i = 0; i < veg; i++) {
    const k = materialKey(VEG_SPLIT[i % VEG_SPLIT.length] as MaterialId);
    bag[k] = (bag[k] ?? 0) + 1;
  }
  for (const k of Object.keys(bag)) {
    if (k.startsWith("m:") && !MATERIAL_IDS.has(k.slice(2))) delete bag[k];
  }
  const errand = jobOf(v.errand, "tier");
  const w = isObj(v.wear) ? v.wear : {};
  const wear: Wear = {
    dish: typeof w.dish === "string" ? w.dish : null,
    x: typeof w.x === "number" ? w.x : WEAR_DEFAULT.x,
    y: typeof w.y === "number" ? w.y : WEAR_DEFAULT.y,
    s: typeof w.s === "number" ? w.s : WEAR_DEFAULT.s,
    pet: typeof w.pet === "string" ? w.pet : null,
  };
  const t = isObj(v.tutorial) ? v.tutorial : {};
  const ads = isObj(v.ads) ? v.ads : {};
  const od = isObj(v.orders) ? v.orders : {};
  const st = isObj(v.stall) ? v.stall : {};
  const tk = isObj(v.adTicket) ? v.adTicket : null;
  const strs = (x: unknown): string[] =>
    Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : [];
  return {
    island: String(v.island ?? ""),
    uid: String(v.uid ?? ""),
    made: v.made,
    coins: typeof v.coins === "number" ? v.coins : 0,
    bag,
    recipes: strs(v.recipes),
    shelf: strs(v.shelf),
    seen: strs(v.seen),
    cooked: counts(v.cooked),
    errand: errand && TIERS.has(errand.tier) ?
      {...errand, tier: errand.tier as ErrandJob["tier"]} : null,
    stoves,
    farm,
    fert: Number.isInteger(v.fert) && (v.fert as number) > 0 ?
      v.fert as number : 0,
    farmN: Number(v.farmN) || 0,
    wear,
    pets: strs(v.pets).filter((x) => !!findPet(x)),
    rares: counts(v.rares),
    tutorial: {cook: t.cook === true, errand: t.errand === true},
    deck: {
      seed: Number(deck.seed) >>> 0,
      drawn: Number(deck.drawn) || 0,
      count: Number(deck.count) || 0,
    },
    ads: {day: String(ads.day ?? ""), used: Number(ads.used) || 0},
    stall: {day: String(st.day ?? ""), n: Number(st.n) || 0},
    orders: {
      day: String(od.day ?? ""),
      list: Array.isArray(od.list) ?
        (od.list as unknown[]).filter((o): o is Order => isObj(o) &&
          typeof o.slug === "string" &&
          /* 作物の注文（6-20）は作物の id、料理の注文は料理の slug */
          (o.crop === true ? CROP_IDS.has(o.slug) :
            o.crop === undefined && SLUGS.has(o.slug)) &&
          typeof o.n === "number" && typeof o.coins === "number") :
        [],
      done: Array.isArray(od.done) ?
        (od.done as unknown[]).filter((i): i is number =>
          typeof i === "number" && Number.isInteger(i)) :
        [],
    },
    adTicket: tk && typeof tk.id === "string" && typeof tk.exp === "number" ?
      {id: tk.id, at: Number(tk.at) || 0, exp: tk.exp} : null,
    jewelDebt: Number(v.jewelDebt) || 0,
    ops: Array.isArray(v.ops) ?
      (v.ops as unknown[]).filter((o): o is OpRecord =>
        isObj(o) && typeof o.op === "string") :
      [],
    rev: Number(v.rev) || 0,
  };
}

/**
 * はじめて遊ぶ人のくらし（`STARTER` と、最初の1品のレシピ）。
 * **ジュエルの負い目は、先にある書類から引き継ぐ**（投げ銭が先に来た人）。
 * @param {string} island 遊ぶ島
 * @param {string} uid その人
 * @param {number} seed 山札の種（口が乱数で作る）
 * @param {number} now いま
 * @param {Record<string, unknown>} had 先にある書類の中身
 * @return {Life} くらし
 */
export function starterLife(
  island: string,
  uid: string,
  seed: number,
  now: number,
  had: Record<string, unknown> = {},
): Life {
  const starters = GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug);
  return {
    island,
    uid,
    made: now,
    coins: STARTER.coins,
    bag: {...STARTER.bag},
    recipes: [...starters],
    shelf: [],
    seen: [...starters],
    cooked: {},
    errand: null,
    stoves: {},
    farm: {},
    fert: 0,
    farmN: 0,
    wear: {...WEAR_DEFAULT},
    pets: [],
    rares: {},
    tutorial: {cook: true, errand: true},
    deck: {seed: seed >>> 0, drawn: 0, count: 0},
    ads: {day: "", used: 0},
    stall: {day: "", n: 0},
    orders: {day: "", list: [], done: []},
    adTicket: null,
    jewelDebt: Number(had.jewelDebt) || 0,
    ops: [],
    rev: 1,
  };
}

/* ------------------------------------------------------------ 島 */

/**
 * 開いているかまど・建った予定地の id。開いた時刻が書いてあるもの・
 * 最初から開いているもの・数えが条件に届いたもの（G-31・G-33）。
 * かまどは、どの料理でも島の累計。予定地は島に置かれてからの数で、条件の全部を見る
 * （`base` に無い予定地は、まだ置かれていない。G-35）。
 * @param {IslandView} island 島の開き
 * @return {Set<string>} 開いている id
 */
export function opened(island: IslandView): Set<string> {
  const out = new Set<string>();
  for (const u of STOVES) {
    if (island.open[u.id] !== undefined || isOpen(u, island.cooks)) {
      out.add(u.id);
    }
  }
  for (const p of PLOTS) {
    if (island.open[p.id] !== undefined || isBuilt(p, island)) out.add(p.id);
  }
  for (const f of FIELDS) {
    if (island.open[f.id] !== undefined || isOpen(f, island.harvests)) {
      out.add(f.id);
    }
  }
  return out;
}

/**
 * 数え札1枚。料理の数・おつかいの長さごとの回数・予定地ごとの届けた皿数と、
 * 遊んだ人（uid → いちばん新しく受け取った・届けた時刻。人数を数えるだけに使い、答えには出さない）
 */
export type Shard = {
  cooks?: unknown;
  harvests?: unknown;
  errands?: unknown;
  delivered?: unknown;
  active?: unknown;
};

/**
 * 予定地 → 料理 → 数 の入れ物を読む（知らない予定地・料理と、正の整数でないものは落とす）。
 * @param {unknown} v 値
 * @return {Record<string, Record<string, number>>} 読めたもの
 */
function perPlot(v: unknown): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (!isObj(v)) return out;
  for (const [plot, m] of Object.entries(v)) {
    if (!PLOT_IDS.has(plot)) continue;
    for (const [slug, n] of Object.entries(counts(m))) {
      if (SLUGS.has(slug)) (out[plot] ??= {})[slug] = n;
    }
  }
  return out;
}

/**
 * 数え札を足し合わせて、島の開きを作り直す。**一度開いたものは閉じない**
 * （数え直しで数が減っても。G-33）。開いた時刻は、はじめて開いたと分かったとき。
 *
 * **予定地は、島に置かれてからの数で建つ**（G-35）。はじめてその予定地を見たまとめで、
 * そのときの数を条件の鍵ごとに `base` に控え（**一度書いた数は変えない**）、同じまとめで
 * 直近 `QUEST.activeDays` 日に遊んだ人数を `people` に控える（条件の数の係数。0054）。
 * 進みは「いま − base」。控えるのは開いたかを見る前なので、置いた日に建たない。
 * 条件が足されて鍵が足りないときは、足りない鍵だけ、そのときの数で足す（前の数は動かさない）。
 * かまどは島の累計のまま（`base` に載せない）。
 * @param {Shard[]} shards 数え札
 * @param {Record<string, number>} prevOpen いままでの開いた時刻
 * @param {Record<string, Record<string, number>>} prevBase いままでの置かれたときの数
 * @param {Record<string, number>} prevPeople いままでの置かれたときの人数
 * @param {number} now いま
 * @param {number | null} prevFirst いままでの最初の受け取りのまとめの時刻
 * @return {IslandView} 島の開き
 */
export function rollup(
  shards: ReadonlyArray<Shard>,
  prevOpen: Record<string, number>,
  prevBase: Record<string, Record<string, number>>,
  prevPeople: Record<string, number>,
  now: number,
  prevFirst: number | null = null,
): IslandView {
  const cooks: Record<string, number> = {};
  const harvests: Record<string, number> = {};
  const errands: Record<string, number> = {};
  const delivered: Record<string, Record<string, number>> = {};
  const seen = new Map<string, number>();
  for (const s of shards) {
    for (const [crop, n] of Object.entries(counts(s.harvests))) {
      if (CROP_IDS.has(crop)) harvests[crop] = (harvests[crop] ?? 0) + n;
    }
    for (const [slug, n] of Object.entries(counts(s.cooks))) {
      if (SLUGS.has(slug)) cooks[slug] = (cooks[slug] ?? 0) + n;
    }
    for (const [tier, n] of Object.entries(counts(s.errands))) {
      if (TIERS.has(tier)) errands[tier] = (errands[tier] ?? 0) + n;
    }
    for (const [plot, m] of Object.entries(perPlot(s.delivered))) {
      const d = (delivered[plot] ??= {});
      for (const [slug, n] of Object.entries(m)) d[slug] = (d[slug] ?? 0) + n;
    }
    if (isObj(s.active)) {
      for (const [uid, t] of Object.entries(s.active)) {
        if (typeof t === "number" && t > (seen.get(uid) ?? -Infinity)) {
          seen.set(uid, t);
        }
      }
    }
  }
  let active = 0;
  for (const t of seen.values()) if (t > now - ACTIVE_MS) active += 1;
  const base: Record<string, Record<string, number>> = {};
  for (const [id, b] of Object.entries(prevBase)) base[id] = {...b};
  const people: Record<string, number> = {...prevPeople};
  const tally = {errands, delivered};
  /* 最初の受け取りが分かったまとめの時刻。予定地はここから、待ちのあいだ1日1軒（5-4） */
  const any = Object.values(cooks).some((n) => n > 0) ||
    Object.values(errands).some((n) => n > 0);
  const first = typeof prevFirst === "number" && Number.isFinite(prevFirst) ?
    prevFirst : any ? now : null;
  for (const p of PLOTS) {
    const was = base[p.id];
    if (was === undefined) continue;
    for (const [k, n] of Object.entries(questBase(p, tally))) {
      if (!(k in was)) was[k] = n;
    }
    if (people[p.id] === undefined) people[p.id] = Math.max(1, active);
  }
  /* **一斉に置かない。** 1回のまとめで1軒まで: 絵のある予定地を見た日の順に、待ちのあいだ1日1軒、
     建設中が `QUEST.maxBuilding` 軒未満のときだけ（`nextPlot`）。人数は最低1人。置いた時刻も控える */
  const put = nextPlot({base, open: prevOpen, first}, now);
  if (put) {
    base[put.id] = {...questBase(put, tally), [PLACED_KEY]: now};
    people[put.id] = Math.max(1, active);
  }
  const open: Record<string, number> = {...prevOpen};
  for (const u of STOVES) {
    if (open[u.id] === undefined && isOpen(u, cooks)) open[u.id] = now;
  }
  for (const f of FIELDS) {
    if (open[f.id] === undefined && isOpen(f, harvests)) open[f.id] = now;
  }
  for (const p of PLOTS) {
    if (open[p.id] === undefined &&
      isBuilt(p, {errands, delivered, base, people})) {
      open[p.id] = now;
    }
  }
  return {cooks, harvests, errands, delivered, open, base, people, first};
}

/**
 * 島の開きを、口の答えの形にする。
 * @param {string} island 遊ぶ島
 * @param {IslandView} v 島の開き
 * @param {number} at まとめた時刻
 * @return {IslandState} 答え
 */
export function islandStateOf(
  island: string,
  v: IslandView,
  at: number,
): IslandState {
  const base: Record<string, Record<string, number>> = {};
  for (const [id, b] of Object.entries(v.base)) base[id] = {...b};
  const delivered: Record<string, Record<string, number>> = {};
  for (const [id, d] of Object.entries(v.delivered)) delivered[id] = {...d};
  return {
    island,
    cooks: {...v.cooks},
    errands: {...v.errands},
    harvests: {...v.harvests},
    delivered,
    open: {...v.open},
    base,
    people: {...v.people},
    first: v.first ?? null,
    at,
  };
}

/* ------------------------------------------------------------ 決める */

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** 画面に返す注文の板（`Me.orders`） */
type Board = Me["orders"];

/**
 * 建設中の予定地（置かれていて、まだ建っていない）。レシピの関所を外す料理を決める（5-3）。
 * @param {IslandView} island 島の開き
 * @return {string[]} 予定地の id
 */
function building(island: IslandView): string[] {
  const open = opened(island);
  return buildingPlots(island).filter((id) => !open.has(id));
}

/**
 * その日の注文の板を控える（日付が変わっていたら入れ替える）。**その日はじめての操作で
 * 1度だけ**作るので、日中にレシピを買っても板は変わらない（5-2）。
 * @param {Life} life くらし（書き換える）
 * @param {number} now いま
 */
export function refreshOrders(life: Life, now: number): void {
  const day = adDay(now);
  if (life.orders.day === day) return;
  life.orders = {
    day,
    list: dailyOrders(life.deck.seed, day, life.recipes, heldOf(life),
      heldCropOf(life)),
    done: [],
  };
}

/**
 * 手持ちの皿の数（注文の板を手持ちの少ない料理から選ぶため。運営の決定 6-1）。
 * @param {Life} life くらし
 * @return {function(string): number} 料理ごとの手持ち
 */
function heldOf(life: Life): (slug: string) => number {
  return (slug) => life.bag[dishKey(slug)] ?? 0;
}

/**
 * 手持ちの作物の数（作物の注文を手持ちの少ない作物から選ぶため。運営の決定 6-20）。
 * @param {Life} life くらし
 * @return {function(MaterialId): number} 作物ごとの手持ち
 */
function heldCropOf(life: Life): (id: MaterialId) => number {
  return (id) => life.bag[materialKey(id)] ?? 0;
}

/**
 * 画面に返す注文の板。控えがその日のものでなければ、いまのくらしから作る
 * （次の操作で控えるものと同じ）。
 * @param {Life} life くらし
 * @param {number} now いま
 * @return {Board} 板
 */
function ordersOf(life: Life, now: number): Board {
  const day = adDay(now);
  const o = life.orders.day === day ? life.orders :
    {
      day,
      list: dailyOrders(life.deck.seed, day, life.recipes, heldOf(life),
        heldCropOf(life)),
      done: [],
    };
  return {
    day: o.day,
    list: o.list.map((x, i) => ({...x, done: o.done.includes(i)})),
    left: Math.max(0, ORDERS.perDay - o.done.length),
    perDay: ORDERS.perDay,
  };
}

/**
 * **コインを使う**（使い道の口の形。5-7: 畑・ペット・終盤のレシピがここを通す）。
 * 足りなければ `coins` を返し、くらしは変えない。足りれば減らして null。
 * @param {Life} life くらし（書き換える）
 * @param {number} coins 使う数（正の整数）
 * @return {Why | null} 断る理由
 */
export function payCoins(life: Life, coins: number): Why | null {
  if (!Number.isInteger(coins) || coins <= 0) return "bad-request";
  if (life.coins < coins) return "coins";
  life.coins -= coins;
  return null;
}

/**
 * 袋に足す（0 になった鍵は消す）。
 * @param {Record<string, number>} bag 袋
 * @param {string} key 鍵
 * @param {number} n 足す数（負なら減らす）
 */
export function addToBag(
  bag: Record<string, number>,
  key: string,
  n: number,
): void {
  const v = (bag[key] ?? 0) + n;
  if (v > 0) bag[key] = v;
  else delete bag[key];
}

/**
 * 図鑑の「持っている」に足す（料理だけ）。
 * @param {string[]} seen 図鑑
 * @param {string} slug 料理
 */
export function addSeen(seen: string[], slug: string): void {
  if (!seen.includes(slug)) seen.push(slug);
}

/**
 * 1つの操作を決める。**同じ番号の2度目は前の結果を返し、何も変えない。**
 * 断ったら、くらしは1文字も変えない。
 * @param {Life} life いまのくらし
 * @param {Act} act 操作（`parseAct` を通ったもの）
 * @param {number} now いま（サーバーの時計）
 * @param {IslandView} island 島の開き
 * @param {Env} env まわり
 * @return {Step} 結果
 */
export function reduce(
  life: Life,
  act: Act,
  now: number,
  island: IslandView,
  env: Env,
): Step {
  const hit = life.ops.find((o) => o.op === act.op);
  if (hit) return {ok: true, life, got: hit.got, effects: [], dup: true};
  const no = (why: Why): Step => ({ok: false, why});
  const next = plain(life);
  refreshOrders(next, now);
  const effects: Effect[] = [];
  let got: Got | undefined;

  switch (act.type) {
  case "errand.start": {
    /* 同時に1つ。**終わっていても、受け取るまでは次を出せない**（G-20） */
    if (next.errand) return no("busy");
    const t = findErrand(act.tier);
    if (!t) return no("bad-request");
    next.errand = {
      tier: t.id,
      startedAt: now,
      endsAt: now + t.minutes * 60_000,
    };
    break;
  }
  case "errand.collect": {
    const e = next.errand;
    if (!e) return no("bad-request");
    if (e.endsAt > now) return no("not-done");
    const d = next.deck;
    const haul = errandHaul(d.seed, d.drawn, d.count, e.tier);
    for (const c of haul.cards) addToBag(next.bag, materialKey(c), 1);
    next.coins += haul.coins;
    /* まれに、めずらしい品（持っていない品から。数は `RARE_CHANCE`。決定の記録 0061）。
       引きは山札と別の種の流れで、素材とコインの数は変えない */
    const roll = rareRoll(d.seed, d.count, e.tier);
    const rare = roll === null ? null : rareFor(roll, next.rares);
    if (rare) next.rares[rare.id] = (next.rares[rare.id] ?? 0) + 1;
    d.drawn += haul.cards.length;
    d.count += 1;
    next.errand = null;
    next.tutorial.errand = false;
    /* **受け取ったおつかいだけを、島で1回だけ数える**（建設クエストの条件。G-35） */
    effects.push({kind: "errand", tier: e.tier});
    got = {
      cards: haul.cards as MaterialId[],
      coins: haul.coins,
      ...(rare ? {rare: rare.id} : {}),
    };
    break;
  }
  case "cook.start": {
    const r = findRecipe(act.slug);
    if (!r) return no("bad-request");
    if (!next.recipes.includes(r.slug)) return no("no-recipe");
    if (!opened(island).has(act.stove)) return no("stove-closed");
    if (next.stoves[act.stove]) return no("busy");
    /* 料理ごとに持てる数の上限（運営の決定 6-1）。かまどの中の同じ料理も数える */
    const cooking = Object.values(next.stoves)
      .filter((j) => j && j.slug === r.slug).length;
    /* `??` を使わない（tsc の一時の名がずれ、自己テストの細工が当たらなくなる） */
    const held = next.bag[dishKey(r.slug)] || 0;
    if (held + cooking >= DISH_CAP) {
      return no("full");
    }
    const need: Record<string, number> = {};
    for (const [m, n] of Object.entries(r.uses)) {
      need[materialKey(m as MaterialId)] = n ?? 0;
    }
    for (const [d, n] of Object.entries(r.dishes ?? {})) need[dishKey(d)] = n;
    for (const [k, n] of Object.entries(need)) {
      if ((next.bag[k] ?? 0) < n) return no("no-material");
    }
    /* **入れた瞬間に減る。取り消しは無い**（G-25） */
    for (const [k, n] of Object.entries(need)) addToBag(next.bag, k, -n);
    const minutes = cookMinutes(r.slug, next.cooked[r.slug] ?? 0);
    next.stoves[act.stove] = {
      slug: r.slug,
      startedAt: now,
      endsAt: now + minutes * 60_000,
    };
    break;
  }
  case "cook.collect": {
    const job = next.stoves[act.stove];
    if (!job) return no("bad-request");
    if (job.endsAt > now) return no("not-done");
    addToBag(next.bag, dishKey(job.slug), 1);
    next.cooked[job.slug] = (next.cooked[job.slug] ?? 0) + 1;
    addSeen(next.seen, job.slug);
    /* **いま並んだレシピを控える**（星が増えるのはここだけ）。あとで料理が足されて
       1つ前の料理が変わっても、控えたレシピは閉じない（0054） */
    next.shelf.push(...shelfAdds(next.cooked, next.recipes, next.shelf,
      building(island)));
    delete next.stoves[act.stove];
    next.tutorial.cook = false;
    /* **受け取った皿だけを、島で1回だけ数える**（G-32） */
    effects.push({kind: "cook", slug: job.slug});
    got = {dishes: [job.slug]};
    break;
  }
  case "farm.plant": {
    /* **種は無い**: 手持ちの作物を1つ植える（0060）。区画は島で開いたものだけ */
    if (!findCrop(act.crop)) return no("bad-request");
    if (!opened(island).has(act.field)) return no("field-closed");
    if (next.farm[act.field]) return no("busy");
    const k = materialKey(act.crop);
    if ((next.bag[k] ?? 0) < 1) return no("no-material");
    if (act.fert && next.fert < 1) return no("no-material");
    /* **植えた瞬間に減る。取り消しは無い**（かまどと同じ） */
    addToBag(next.bag, k, -1);
    if (act.fert) next.fert -= 1;
    next.farm[act.field] = {
      crop: act.crop,
      fert: act.fert,
      startedAt: now,
      endsAt: now + cropMinutes(act.crop) * 60_000,
    };
    break;
  }
  case "farm.harvest": {
    const job = next.farm[act.field];
    if (!job) return no("bad-request");
    if (job.endsAt > now) return no("not-done");
    const n = harvestYield(next.deck.seed, next.farmN, job.fert);
    next.farmN += 1;
    addToBag(next.bag, materialKey(job.crop), n);
    delete next.farm[act.field];
    /* **収穫した回だけを、島で1回だけ数える**（畑の区画の条件） */
    effects.push({kind: "harvest", crop: job.crop});
    got = {cards: Array<MaterialId>(n).fill(job.crop), crop: job.crop,
      bumper: n > FARM.yield};
    break;
  }
  case "fert.buy": {
    if (next.fert + act.n > FARM.fertilizer.maxHold) return no("limit");
    const cost = fertilizerPrice() * act.n;
    if (next.coins < cost) return no("coins");
    /* 肥料のコインは島から消える（出口） */
    next.coins -= cost;
    next.fert += act.n;
    got = {spent: cost};
    break;
  }
  case "stall.buy": {
    /* 売店（6-2）: 素材をめやすの値段で。1人1日 `STALL.perDay` 個まで（日付は `adDay`） */
    const day = adDay(now);
    const used = next.stall.day === day ? next.stall.n : 0;
    if (used + act.n > STALL.perDay) return no("limit");
    const cost = stallPrice(act.key) * act.n;
    if (next.coins < cost) return no("coins");
    /* 売店のコインは島から消える（出口） */
    next.coins -= cost;
    addToBag(next.bag, act.key, act.n);
    next.stall = {day, n: used + act.n};
    got = {spent: cost};
    break;
  }
  case "recipe.buy": {
    if (next.recipes.includes(act.slug)) return no("bad-request");
    /* **1つ前の料理を星まで作るまで、レシピ屋に並ばない**（熟練。G-24）。一度並んだものは閉じない */
    if (!recipeUnlocked(act.slug, next.cooked, next.shelf, building(island))) {
      return no("locked");
    }
    const price = recipePrice(act.slug);
    if (next.coins < price) return no("coins");
    next.coins -= price;
    next.recipes.push(act.slug);
    next.shelf = next.shelf.filter((x) => x !== act.slug);
    addSeen(next.seen, act.slug);
    got = {spent: price};
    break;
  }
  case "deliver": {
    /* **建設クエストに料理を届ける**（0054）。置かれていて、まだ建っていない予定地の、
       条件に在る料理だけ。届けた皿は手元から消える（取り消しは無い）。条件の残りより
       多く送られたら、残りの分だけ届けて、あとは手元に残す（島の開きは1分ごとの
       まとめなので、ほかの人と同時に届けると、少し超えることはある） */
    const plot = PLOTS.find((p) => p.id === act.plot);
    if (!plot) return no("bad-request");
    if (!plot.needs.some((n) => n.kind === "dish" && n.slug === act.slug)) {
      return no("bad-request");
    }
    if (island.base[plot.id] === undefined || opened(island).has(plot.id)) {
      return no("gone");
    }
    const key = dishKey(act.slug);
    if ((next.bag[key] ?? 0) < act.n) return no("no-material");
    const room = deliverRoom(plot, act.slug, island);
    if (room <= 0) return no("gone");
    const n = Math.min(act.n, room);
    addToBag(next.bag, key, -n);
    effects.push({kind: "deliver", plot: plot.id, slug: act.slug, n});
    got = {delivered: n};
    break;
  }
  case "order": {
    /* **住人の注文に納める**（5-2）。きょうの板の `i` 枚目。1人1日 `ORDERS.perDay` 枚まで。
       数えるのはくらしの中（同じ取引）なので、続けて押しても上限を超えない・同じ注文に2度納められない。
       2度目の同じ番号は上で返している。板は朝4時で入れ替わる（`refreshOrders`） */
    const o = next.orders.list[act.i];
    /* 板が朝4時で入れ替わったあとに前の板を押した（料理が違う）も `gone` */
    if (!o || o.slug !== act.slug) return no("gone");
    /* 前の板を朝4時をまたいで押した（同じ番に同じ料理が出ても、皿数とお礼が違いうる）も `gone`（6-3） */
    if (act.day !== undefined && act.day !== next.orders.day) return no("gone");
    if (next.orders.done.includes(act.i)) return no("gone");
    if (next.orders.done.length >= ORDERS.perDay) return no("limit");
    /* 料理の注文は皿、作物の注文（6-20）は作物を手持ちから納める */
    const key = orderKey(o);
    if ((next.bag[key] ?? 0) < o.n) return no("no-material");
    addToBag(next.bag, key, -o.n);
    next.coins += o.coins;
    next.orders.done.push(act.i);
    got = {filled: o.n, coins: o.coins};
    break;
  }
  case "skip": {
    const job = act.job === "errand" ? next.errand : next.stoves[act.job];
    if (!job) return no("bad-request");
    const remaining = job.endsAt - now;
    if (remaining <= 0) return no("bad-request");
    if (act.source === "jewel") {
      /* **負い目のあるあいだは使えない**（G-54）。消える日の近いものから */
      if (next.jewelDebt > 0) return no("jewels");
      const used = spend(env.lots, jewelsToFinish(remaining), now);
      if (!used) return no("jewels");
      effects.push({kind: "jewels", updates: used});
      job.endsAt = now;
    } else {
      /* 広告（見本）。**口が出した券を1回だけ**、日の上限まで（G-56） */
      if (!env.adsOn) return no("ad-off");
      const day = adDay(now);
      const usedToday = next.ads.day === day ? next.ads.used : 0;
      if (usedToday >= SKIP.adPerDay) return no("ad-limit");
      const t = next.adTicket;
      if (!t || t.id !== act.ticket || t.exp <= now) return no("bad-request");
      /* **出してすぐの券では進まない**（`SKIP.adMinMs`）。見本の広告を見ずに
         券と時短を続けて送るだけの道を塞ぐ。まだなら「できていない」と答え、
         券は残す（見終わってから同じ券で送り直せる） */
      if (now - t.at < SKIP.adMinMs) return no("not-done");
      next.adTicket = null;
      next.ads = {day, used: usedToday + 1};
      job.endsAt = Math.max(now, job.endsAt - SKIP.adMinutes * 60_000);
    }
    break;
  }
  case "tutorial.end": {
    /* **案内の最後の段**（運営の決定 6-5）。はじめのジュエルが残っていれば、案内の「すすめる」と同じ見方
       （`tutorialSkip`）で用事を1つ終わらせ、なお残る分は0にそろえる。投げ銭のジュエルには触らない。
       残りが無ければ何も変えずに通る（2つの端末から来ても、2度目は何もしない） */
    const lots = usable(env.lots, now)
      .filter((g) => g.source === STARTER_GRANT);
    if (!lots.length) break;
    const sum = jewelSummary(env.lots, next.jewelDebt, now);
    const s = tutorialSkip(
      {jewels: sum, errand: next.errand, stoves: next.stoves}, now);
    const job = !s ? null :
      s.job === "errand" ? next.errand : next.stoves[s.job];
    /* `tutorialSkip` は、はじめのジュエルの残りだけで払える用事しか返さない。
       使うのは、はじめの分だけ */
    if (job) job.endsAt = now;
    const updates = lots.map((g) => ({id: g.id, left: 0}));
    effects.push({kind: "jewels", updates});
    break;
  }
  case "ad.ticket": {
    if (!env.adsOn) return no("ad-off");
    const day = adDay(now);
    const usedToday = next.ads.day === day ? next.ads.used : 0;
    if (usedToday >= SKIP.adPerDay) return no("ad-limit");
    next.adTicket = {id: env.newId, at: now, exp: now + TICKET_MS};
    got = {ticket: env.newId};
    break;
  }
  case "wear": {
    /* **描いたキャラクターを持つ人だけ**（G-28。0051 決定2）。キャラクターの無い人は
       あやとの決まった姿で歩くので、持たせる枠そのものが無い（外すのも断る） */
    if (env.character !== true) return no("no-character");
    /* **一度自分で作った料理だけ**（G-27）。外す（null）は、持てる人ならいつでも。
       キャラクターを持たなくなった人の `wear.dish` は残るが、島でもアラートでも
       あやとの決まった姿で出るので、どこにも見えない */
    const d = act.wear.dish;
    /* 品は、一度自分で作った料理か、持っているめずらしい品（決定の記録 0061） */
    if (d !== null && !((next.cooked[d] ?? 0) >= 1) &&
      !((next.rares[d] ?? 0) >= 1)) {
      return no("bad-request");
    }
    /* ペットは、買ったものだけ */
    const pet = act.wear.pet ?? null;
    if (pet !== null && !next.pets.includes(pet)) return no("bad-request");
    next.wear = {...act.wear, pet};
    break;
  }
  case "pet.buy": {
    /* **1匹ずつ1度だけ。値段は口が決める。売る口は無い**（決定の記録 0061） */
    const p = findPet(act.pet);
    if (!p) return no("bad-request");
    /* **連れて歩けるのは、描いたキャラクターを持つ人だけ**（G-28・G-99）。迎えても歩けない子に、
       コインを払わせない */
    if (!env.character) return no("no-character");
    if (next.pets.includes(p.id)) return no("owned");
    if (next.coins < p.price) return no("coins");
    next.coins -= p.price;
    next.pets.push(p.id);
    got = {pet: p.id};
    break;
  }
  default:
    return no("bad-request");
  }

  next.ops = [...life.ops, {op: act.op, ...(got ? {got} : {})}]
    .slice(-OPS_KEEP);
  next.rev = life.rev + 1;
  return {ok: true, life: next, ...(got ? {got} : {}), effects};
}

/**
 * 同じ番号を控える（市場の操作。くらしの外の書類も書くので、`reduce` を通らない）。
 * @param {Life} life くらし（書き換える）
 * @param {string} op 操作の番号
 * @param {Got} got 受け取ったもの
 */
export function remember(life: Life, op: string, got?: Got): void {
  life.ops = [...life.ops, {op, ...(got ? {got} : {})}].slice(-OPS_KEEP);
  life.rev += 1;
}

/* ------------------------------------------------------------ 返す */

/**
 * 画面に返す形（`Me`）。**山札（種・何枚目）と券の番号と操作の控えは返さない。**
 * 欄はここで1つずつ選ぶ（くらしを丸ごと広げない）。
 * @param {Life} life くらし
 * @param {number} now いま
 * @param {IslandView} island 島の開き
 * @param {Grant[]} lots その人のジュエル
 * @param {Listing[]} listings その人の出品
 * @param {boolean} adsOn 広告を出せるか
 * @return {Me} 答え
 */
export function meOf(
  life: Life,
  now: number,
  island: IslandView,
  lots: readonly Grant[],
  listings: Listing[],
  adsOn: boolean,
): Me {
  const open = opened(island);
  const stoves: Record<string, CookJob | null> = {};
  for (const s of STOVES) {
    if (!open.has(s.id)) continue;
    const j = life.stoves[s.id];
    stoves[s.id] = j ?
      {slug: j.slug, startedAt: j.startedAt, endsAt: j.endsAt} :
      null;
  }
  const farm: Record<string, FarmJob | null> = {};
  for (const f of FIELDS) {
    if (!open.has(f.id)) continue;
    const j = life.farm[f.id];
    farm[f.id] = j ? {crop: j.crop, fert: j.fert, startedAt: j.startedAt,
      endsAt: j.endsAt} : null;
  }
  const day = adDay(now);
  const used = life.ads.day === day ? life.ads.used : 0;
  const e = life.errand;
  return {
    island: life.island,
    coins: life.coins,
    bag: {...life.bag},
    recipes: [...life.recipes],
    shelf: [...life.shelf],
    seen: [...life.seen],
    cooked: {...life.cooked},
    errand: e ? {tier: e.tier, startedAt: e.startedAt, endsAt: e.endsAt} : null,
    stoves,
    farm,
    fert: life.fert,
    wear: {...life.wear, pet: life.wear.pet ?? null},
    pets: [...life.pets],
    rares: {...life.rares},
    jewels: jewelSummary(lots, life.jewelDebt, now),
    ads: {
      left: adsOn ? Math.max(0, SKIP.adPerDay - used) : 0,
      perDay: SKIP.adPerDay,
      enabled: adsOn,
    },
    stall: {
      left: Math.max(0, STALL.perDay -
        (life.stall.day === adDay(now) ? life.stall.n : 0)),
      perDay: STALL.perDay,
    },
    orders: ordersOf(life, now),
    tutorial: {...life.tutorial},
    listings,
    now,
    rev: life.rev,
  };
}
