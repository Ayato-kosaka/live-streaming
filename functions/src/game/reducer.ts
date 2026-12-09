/**
 * 島のくらし（ゲーム）の**決めるところ**（`docs/island-game.md` 4・5・7・10〜14章）。
 *
 * `reduce(くらし, 操作, いま, 島, まわり)` → 新しいくらし・受け取ったもの・
 * 島へのはね返り（`effects`）。**置き場も時計も読まない**（時刻は口が
 * サーバーの時計で渡す。G-90）。結果（持ち帰り・できた皿・値段・経験値）はここで決まり、
 * 画面から来た値は「何をしたいか」しか使わない。
 *
 * - 数と計算は `rules.gen.ts`（`site/content/game.ts` の写し）だけを使う。
 *   ここに数を書き写さない（書いてあるのは、口の都合の数だけ: 控える操作の数・券の寿命）
 * - 同じ操作の番号（`op`）が2度来たら、**前の結果を返して何も変えない**（G-92）
 * - 断るときは `Why` の言葉を1つ返し、くらしは1文字も変えない（G-95）
 * - 第2版（決定の記録 0068）: 経験値は趣味ごと（G-108〜G-116）。施設と名所は島の全員の共同クエスト
 *   （`stepIsland`。G-117〜G-122）。売店は買う・売る（G-123）。ペットは満腹度と病気（G-125〜G-127）
 *
 * 置き場とのやりとり（取引・数え札）は `store.ts`、口は `http.ts`。
 */

import {
  CROPS,
  ERRAND_TIERS,
  FARM,
  FIELDS,
  GAME_RECIPES,
  HENS,
  HOBBIES,
  MATERIALS,
  PET,
  QUEST,
  SKIP,
  STALL,
  STARTER,
  STOVES,
  WALK_SPEED,
  WEAR_DEFAULT,
  WEAR_RANGE,
  adDay,
  cookMinutes,
  cookXp,
  cropLevel,
  DISCOVERY_XP,
  dexHobby,
  dexKey,
  dishKey,
  errandBonus,
  errandHaul,
  errandLevel,
  errandMinutes,
  errandXp,
  farmXp,
  fertilizerPrice,
  findCrop,
  findErrand,
  findPet,
  findRare,
  findRecipe,
  fullAfterFeed,
  fullAfterWalk,
  growMinutes,
  harvestYield,
  healPrice,
  hobbyLevel,
  jewelsToFinish,
  materialKey,
  petFeedXp,
  petLevel,
  rareFor,
  rareRoll,
  recipeLevel,
  recipePrice,
  seedPrice,
  stallPrice,
  stallSellPrice,
  starterSeeds,
  stepIsland,
  tutorialSkip,
  type Act,
  type ActResult,
  type CookJob,
  type ErrandJob,
  type FarmJob,
  type HobbyId,
  type IslandState,
  type ItemKey,
  type Listing,
  type MaterialId,
  type Me,
  type PetState,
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
  /** 持ち物の鍵 → 最後に増えた時刻（G-140。袋に無い鍵は持たない） */
  bagAt: Record<ItemKey, number>;
  recipes: string[];
  seen: string[];
  cooked: Record<string, number>;
  /** 趣味 → 累計の経験値（G-108。レベルは読むたびに表から決める） */
  xp: Record<HobbyId, number>;
  /** 図鑑（`dexKey` → 載った時刻。G-110・G-141） */
  dex: Record<string, number>;
  /** 買った種の袋（作物。G-112） */
  seeds: string[];
  /** おつかい鶏 → 用事。空の鶏は持たない（G-120） */
  hens: Record<string, ErrandJob>;
  /** かまど → 用事。空のかまどは持たない */
  stoves: Record<string, CookJob>;
  /** 畑の区画 → 用事。空の区画は持たない（決定の記録 0060） */
  farm: Record<string, FarmJob>;
  /** 持っている肥料の数 */
  fert: number;
  /** これまでの収穫の回数（豊作のくじの何回目。`harvestYield`） */
  farmN: number;
  wear: Wear;
  /** 迎えたペット（`PETS` の id。決定の記録 0061）。売れない・手放せない */
  pets: string[];
  /** 迎えたペット → 満腹度と病気（G-125〜G-127） */
  petState: Record<string, PetState>;
  /** 歩いた距離を前に受けた時刻（`pet.walk`。送れる距離の上限を決める） */
  walkAt: number;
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
  /**
   * 売店で買った素材の数（`n`）と売った数（`sold`）と、売って受け取ったコイン（`coins`）。その日の分。日付は `adDay`（G-123）
   */
  stall: {day: string; n: number; sold: number; coins: number};
  adTicket: AdTicket | null;
  jewelDebt: number;
  ops: OpRecord[];
  rev: number;
};

/** 島の開き（`gameIsland/{島}` の中身のうち、ここで使うもの） */
export type IslandView = {
  /** 料理 → 島で受け取った皿数 */
  cooks: Record<string, number>;
  /** 作物 → 島で収穫した個数（豊作の分も。G-117） */
  harvests: Record<string, number>;
  /** おつかいの長さ → 島で受け取った回数 */
  errands: Record<string, number>;
  /** 開いた施設・建った名所 → 開いた時刻（はじめから在る施設は載らない） */
  open: Record<string, number>;
  /**
   * 始まった島クエスト・置かれた名所 → 始まったときの数（中身の鍵 `needKey` → 数。名所は置いた時刻も）。
   * **一度書いた数は変えない。** 中身が足されて鍵が足りないときだけ、足りない鍵をそのときの数で足す
   */
  base: Record<string, Record<string, number>>;
  /** 同じく → 始まったまとめの、直近 `QUEST.activeDays` 日に遊んだ人数（1度だけ） */
  people: Record<string, number>;
  /**
   * 島で最初に料理かおつかいを受け取ったと分かったまとめの時刻（無ければ null）。名所の予定地は、見た日の順に
   * ここから `QUEST.placeEveryDays` 日ごとに1つ置く（`nextPlot`。4-4）。一度書いたら変えない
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
   * 描いたキャラクターを持つ人か（`wear`・`pet.buy` のときだけ口が引いて渡す。G-28）。
   * 引き当ては着せ替えの口と同じ（`wardrobe.ts`）。**true でなければ持たせない**
   */
  character?: boolean;
};

/** 島やほかの書類へのはね返り。`store.ts` が同じ取引の中で書く */
export type Effect =
  | {kind: "cook"; slug: string}
  | {kind: "harvest"; crop: string; n: number}
  | {kind: "errand"; tier: string}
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
/** 1回に送れる歩いた距離の形の上限（それより大きい数は形の違う要求。受ける距離は時間で切る） */
export const WALK_MAX = WALK_SPEED * PET.walkMaxGapSec;

/* ------------------------------------------------------------ 読む */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const STOVE_IDS = new Set(STOVES.map((s) => s.id));
const FIELD_IDS = new Set(FIELDS.map((f) => f.id));
const HEN_IDS = new Set(HENS.map((h) => h.id));
const CROP_IDS = new Set(CROPS.map((c) => c.id as string));
const MATERIAL_IDS = new Set(MATERIALS.map((m) => m.id as string));
/**
 * 野菜を分ける前の袋の鍵（`m:veg`）を、分けたあとの野菜に順に配る（決定の記録 0060）。
 * 1枚あたりの値打ちは前と同じなので、数をそのまま配り直す
 */
const VEG_SPLIT = ["onion", "carrot", "potato", "paprika", "garlic"];
const SLUGS = new Set(GAME_RECIPES.map((r) => r.slug));
const TIERS = new Set(ERRAND_TIERS.map((t) => t.id as string));
const HOBBY_IDS = HOBBIES.map((h) => h.id);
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
 * 1〜`hi` の整数か。
 * @param {unknown} v 値
 * @param {number} hi 上限
 * @return {boolean} そうなら true
 */
function count1(v: unknown, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= hi;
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
  /* おつかい鶏は省ける。載っていれば在る鶏だけ */
  const hen = body.hen === undefined ? undefined : str("hen");
  if (hen !== undefined && !HEN_IDS.has(hen)) return null;
  switch (body.type) {
  case "errand.start": {
    const tier = str("tier");
    if (!TIERS.has(tier)) return null;
    return {op, type: "errand.start", tier: tier as "s" | "m" | "l",
      ...(hen ? {hen} : {})};
  }
  case "errand.collect":
    return {op, type: "errand.collect", ...(hen ? {hen} : {})};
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
  case "seed.buy": {
    const crop = str("crop");
    return CROP_IDS.has(crop) ?
      {op, type: "seed.buy", crop: crop as MaterialId} : null;
  }
  case "skip": {
    const job = str("job");
    const source = str("source");
    /* `errand` は、出かけている用事のうちいちばん早く終わるもの（第1版の画面のため） */
    if (job !== "errand" && !HEN_IDS.has(job) && !STOVE_IDS.has(job)) {
      return null;
    }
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
  case "fert.buy":
    return count1(body.n, FARM.fertilizer.maxBuy) ?
      {op, type: "fert.buy", n: body.n} : null;
  case "stall.buy": {
    /* 売店が売るのは素材だけ（料理は売らない。G-123） */
    const key = str("key");
    if (!key.startsWith("m:") || !MATERIAL_IDS.has(key.slice(2))) return null;
    return count1(body.n, STALL.perDay) ?
      {op, type: "stall.buy", key: key as ItemKey, n: body.n} : null;
  }
  case "stall.sell": {
    /* 買い取るのは素材・作物・料理（めずらしい品は袋に無い。G-123） */
    const key = str("key");
    const known = key.startsWith("m:") ? MATERIAL_IDS.has(key.slice(2)) :
      key.startsWith("d:") && SLUGS.has(key.slice(2));
    if (!known) return null;
    return count1(body.n, STALL.sellPerDay) ?
      {op, type: "stall.sell", key: key as ItemKey, n: body.n} : null;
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
  case "pet.feed": {
    const slug = str("slug");
    return SLUGS.has(slug) ? {op, type: "pet.feed", slug} : null;
  }
  case "pet.walk": {
    const d = body.d;
    return within(d, [0, WALK_MAX]) ? {op, type: "pet.walk", d} : null;
  }
  case "pet.heal": {
    const pet = str("pet");
    return findPet(pet) ? {op, type: "pet.heal", pet} : null;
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
 * 鍵 → 時刻・数の入れ物を読む（有限の数だけ）。
 * @param {unknown} v 値
 * @return {Record<string, number>} 鍵 → 数
 */
function numbers(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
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
 * おつかいの用事を読む（長さと上乗せ）。形が違えば null。
 * @param {unknown} v 値
 * @return {ErrandJob | null} 用事
 */
function errandJobOf(v: unknown): ErrandJob | null {
  const j = jobOf(v, "tier");
  if (!j || !TIERS.has(j.tier)) return null;
  const b = isObj(v) ? v.bonus : undefined;
  return {...j, tier: j.tier as ErrandJob["tier"],
    ...(typeof b === "number" && Number.isInteger(b) && b > 0 ?
      {bonus: b} : {})};
}

/**
 * 書類の中身を、くらしとして読む。**まだ始めていなければ null**
 * （`made` が無い。投げ銭のジュエルの欄だけが先にあることがある）。
 * 第1版の欄（`errand`・`orders`・`shelf`）は読まない。`errand` だけは1羽目の鶏の用事として引き継ぐ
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
  const hens: Record<string, ErrandJob> = {};
  if (isObj(v.hens)) {
    for (const [id, j] of Object.entries(v.hens)) {
      const job = errandJobOf(j);
      if (job && HEN_IDS.has(id)) hens[id] = job;
    }
  } else {
    const old = errandJobOf(v.errand);
    if (old) hens[HENS[0].id] = old;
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
  const bagAt: Record<string, number> = {};
  const at = numbers(v.bagAt);
  for (const k of Object.keys(bag)) if (at[k] !== undefined) bagAt[k] = at[k];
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
  const st = isObj(v.stall) ? v.stall : {};
  const tk = isObj(v.adTicket) ? v.adTicket : null;
  const strs = (x: unknown): string[] =>
    Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : [];
  const xpIn = numbers(v.xp);
  const xp = {} as Record<HobbyId, number>;
  for (const h of HOBBY_IDS) xp[h] = Math.max(0, Math.floor(xpIn[h] ?? 0));
  const pets = strs(v.pets).filter((x) => !!findPet(x));
  const petState: Record<string, PetState> = {};
  const ps = isObj(v.petState) ? v.petState : {};
  for (const id of pets) {
    const p = isObj(ps[id]) ? ps[id] as Record<string, unknown> : {};
    const full = typeof p.full === "number" && Number.isFinite(p.full) ?
      Math.min(PET.full, Math.max(0, p.full)) : PET.full;
    petState[id] = {full, sick: p.sick === true};
  }
  const seeds = strs(v.seeds).filter((c) => CROP_IDS.has(c));
  for (const c of starterSeeds()) if (!seeds.includes(c)) seeds.unshift(c);
  return {
    island: String(v.island ?? ""),
    uid: String(v.uid ?? ""),
    made: v.made,
    coins: typeof v.coins === "number" ? v.coins : 0,
    bag,
    bagAt,
    recipes: strs(v.recipes),
    seen: strs(v.seen),
    cooked: counts(v.cooked),
    xp,
    dex: numbers(v.dex),
    seeds,
    hens,
    stoves,
    farm,
    fert: Number.isInteger(v.fert) && (v.fert as number) > 0 ?
      v.fert as number : 0,
    farmN: Number(v.farmN) || 0,
    wear,
    pets,
    petState,
    walkAt: Number(v.walkAt) || 0,
    rares: counts(v.rares),
    tutorial: {cook: t.cook === true, errand: t.errand === true},
    deck: {
      seed: Number(deck.seed) >>> 0,
      drawn: Number(deck.drawn) || 0,
      count: Number(deck.count) || 0,
    },
    ads: {day: String(ads.day ?? ""), used: Number(ads.used) || 0},
    stall: {day: String(st.day ?? ""), n: Number(st.n) || 0,
      sold: Number(st.sold) || 0, coins: Number(st.coins) || 0},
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
 * はじめて遊ぶ人のくらし（`STARTER` と、最初の1品のレシピと、はじめの種の袋）。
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
  const xp = {} as Record<HobbyId, number>;
  for (const h of HOBBY_IDS) xp[h] = 0;
  const bagAt: Record<string, number> = {};
  for (const k of Object.keys(STARTER.bag)) bagAt[k] = now;
  return {
    island,
    uid,
    made: now,
    coins: STARTER.coins,
    bag: {...STARTER.bag},
    bagAt,
    recipes: [...starters],
    seen: [...starters],
    cooked: {},
    xp,
    dex: {},
    seeds: starterSeeds(),
    hens: {},
    stoves: {},
    farm: {},
    fert: 0,
    farmN: 0,
    wear: {...WEAR_DEFAULT},
    pets: [],
    petState: {},
    walkAt: 0,
    rares: {},
    tutorial: {cook: true, errand: true},
    deck: {seed: seed >>> 0, drawn: 0, count: 0},
    ads: {day: "", used: 0},
    stall: {day: "", n: 0, sold: 0, coins: 0},
    adTicket: null,
    jewelDebt: Number(had.jewelDebt) || 0,
    ops: [],
    rev: 1,
  };
}

/* ------------------------------------------------------------ 島 */

/**
 * 開いている施設・建った名所の id。はじめから在る施設と、開いた時刻が書いてあるもの（G-31・G-33）。
 * 届いた島クエストは、次のまとめ（1分に1回まで）で開く（`stepIsland`）
 * @param {IslandView} island 島の開き
 * @return {Set<string>} 開いている id
 */
export function opened(island: IslandView): Set<string> {
  const out = new Set<string>(Object.keys(island.open));
  for (const f of [...STOVES, ...FIELDS, ...HENS]) {
    if (f.needs === null) out.add(f.id);
  }
  return out;
}

/**
 * 数え札1枚。料理の数・おつかいの長さごとの回数・作物の個数と、
 * 遊んだ人（uid → いちばん新しく受け取った時刻。人数を数えるだけに使い、答えには出さない）
 */
export type Shard = {
  cooks?: unknown;
  harvests?: unknown;
  errands?: unknown;
  active?: unknown;
};

/**
 * 数え札を足し合わせて、島の開きを作り直す。**一度開いたものは閉じない**
 * （数え直しで数が減っても。G-33）。開いた時刻は、はじめて開いたと分かったとき。
 *
 * 共同クエスト（施設と名所）は `stepIsland` が進める: 始まった（置かれた）まとめで、そのときの数を
 * 中身の鍵ごとに `base` に控え（**一度書いた数は変えない**）、同じまとめで直近 `QUEST.activeDays` 日に
 * 遊んだ人数を `people` に控える（中身の数の係数）。進みは「いま − base」。控えるのが先なので、始めた日に開かない
 * @param {Shard[]} shards 数え札
 * @param {Record<string, number>} prevOpen いままでの開いた時刻
 * @param {Record<string, Record<string, number>>} prevBase いままでの始まったときの数
 * @param {Record<string, number>} prevPeople いままでの始まったときの人数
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
  const book = stepIsland(
    {open: {...prevOpen}, base, people: {...prevPeople},
      first: typeof prevFirst === "number" && Number.isFinite(prevFirst) ?
        prevFirst : null},
    {cooks, errands, harvests}, active, now);
  return {cooks, harvests, errands, open: book.open, base: book.base,
    people: book.people, first: book.first};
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
  return {
    island,
    cooks: {...v.cooks},
    errands: {...v.errands},
    harvests: {...v.harvests},
    open: {...v.open},
    base,
    people: {...v.people},
    first: v.first ?? null,
    at,
  };
}

/* ------------------------------------------------------------ 決める */

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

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
 * 持ち物の「最後に増えた時刻」を合わせる（G-140）。増えた鍵に `now` を書き、袋に無い鍵は消す。
 * 口の操作でも市場の操作でも、くらしを書く前に1回呼ぶ。
 * @param {Life} next 新しいくらし（書き換える）
 * @param {Record<string, number>} before 前の袋
 * @param {number} now いま
 */
export function touchBag(
  next: Life,
  before: Readonly<Record<string, number>>,
  now: number,
): void {
  for (const [k, n] of Object.entries(next.bag)) {
    if (n > (before[k] ?? 0)) next.bagAt[k] = now;
  }
  for (const k of Object.keys(next.bagAt)) {
    if (!(k in next.bag)) delete next.bagAt[k];
  }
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
 * 経験値を足す（G-110）。受け取ったもの（`got.xp`）にも足す。
 * @param {Life} next くらし（書き換える）
 * @param {HobbyId} hobby 趣味
 * @param {number} n 足す数
 * @param {Got} got 受け取ったもの（書き換える）
 */
function gain(next: Life, hobby: HobbyId, n: number, got: Got): void {
  if (!(n > 0)) return;
  next.xp[hobby] = (next.xp[hobby] ?? 0) + n;
  const xp = (got.xp ??= {});
  xp[hobby] = (xp[hobby] ?? 0) + n;
}

/**
 * 図鑑に初めて載せる（載っていれば何もしない）。載ったら、その図鑑の趣味に +`DISCOVERY_XP`（G-110）。
 * @param {Life} next くらし（書き換える）
 * @param {string} key 図鑑の鍵（`dexKey`）
 * @param {number} now いま
 * @param {Got} got 受け取ったもの（書き換える）
 */
function discover(next: Life, key: string, now: number, got: Got): void {
  if (next.dex[key] !== undefined) return;
  const hobby = dexHobby(key);
  if (!hobby) return;
  next.dex[key] = now;
  (got.found ??= []).push(key);
  gain(next, hobby, DISCOVERY_XP, got);
}

/**
 * 出かけている用事のうち、いちばん早く終わるおつかい鶏（無ければ null）。
 * @param {Record<string, ErrandJob>} hens おつかい鶏 → 用事
 * @return {string | null} おつかい鶏の id
 */
function soonestHen(hens: Readonly<Record<string, ErrandJob>>): string | null {
  let best: string | null = null;
  for (const h of HENS) {
    const j = hens[h.id];
    if (j && (best === null || j.endsAt < hens[best].endsAt)) best = h.id;
  }
  return best;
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
  const effects: Effect[] = [];
  const got: Got = {};
  const lv = (h: HobbyId) => hobbyLevel(h, next.xp[h] ?? 0);

  switch (act.type) {
  case "errand.start": {
    /* **開いたおつかい鶏の数だけ同時に出せる**（G-120）。行ける長さは野鳥冒険のレベルで決まる（G-111） */
    const t = findErrand(act.tier);
    if (!t) return no("bad-request");
    const level = lv("errand");
    if (level < errandLevel(t.id)) return no("locked");
    const open = opened(island);
    const hen = act.hen ??
      HENS.find((h) => open.has(h.id) && !next.hens[h.id])?.id;
    if (!hen) return no("busy");
    if (!open.has(hen)) return no("bad-request");
    /* **終わっていても、受け取るまでは次を出せない**（鶏ごと） */
    if (next.hens[hen]) return no("busy");
    const bonus = errandBonus(t.id, level);
    next.hens[hen] = {
      tier: t.id,
      startedAt: now,
      endsAt: now + errandMinutes(t.id, level) * 60_000,
      ...(bonus > 0 ? {bonus} : {}),
    };
    break;
  }
  case "errand.collect": {
    /* 鶏を省いたら、終わった鶏から（無ければいちばん早く終わる鶏を見て「まだ」と答える） */
    const hen = act.hen ?? HENS.map((h) => h.id)
      .find((id) => next.hens[id] && next.hens[id].endsAt <= now) ??
      soonestHen(next.hens);
    const e = hen ? next.hens[hen] : undefined;
    if (!hen || !e) return no("bad-request");
    if (e.endsAt > now) return no("not-done");
    const d = next.deck;
    const haul = errandHaul(d.seed, d.drawn, d.count, e.tier, e.bonus ?? 0);
    for (const c of haul.cards) addToBag(next.bag, materialKey(c), 1);
    next.coins += haul.coins;
    /* まれに、めずらしい品（持っていない品から。数は `RARE_CHANCE`。決定の記録 0061）。
       引きは山札と別の種の流れで、素材とコインの数は変えない */
    const roll = rareRoll(d.seed, d.count, e.tier);
    const rare = roll === null ? null : rareFor(roll, next.rares);
    if (rare) next.rares[rare.id] = (next.rares[rare.id] ?? 0) + 1;
    d.drawn += haul.cards.length;
    d.count += 1;
    delete next.hens[hen];
    next.tutorial.errand = false;
    /* 野鳥冒険の経験値と、図鑑（持ち帰った素材・めずらしい品。G-110・G-111） */
    gain(next, "errand", errandXp(e.tier), got);
    for (const c of haul.cards) discover(next, dexKey.found(c), now, got);
    if (rare) discover(next, dexKey.rare(rare.id), now, got);
    /* **受け取ったおつかいだけを、島で1回だけ数える**（共同クエストの中身。G-117） */
    effects.push({kind: "errand", tier: e.tier});
    got.cards = haul.cards as MaterialId[];
    got.coins = haul.coins;
    if (rare) got.rare = rare.id;
    break;
  }
  case "cook.start": {
    const r = findRecipe(act.slug);
    if (!r) return no("bad-request");
    if (!next.recipes.includes(r.slug)) return no("no-recipe");
    if (!opened(island).has(act.stove)) return no("stove-closed");
    if (next.stoves[act.stove]) return no("busy");
    const need: Record<string, number> = {};
    for (const [m, n] of Object.entries(r.uses)) {
      need[materialKey(m as MaterialId)] = n ?? 0;
    }
    for (const [dd, n] of Object.entries(r.dishes ?? {})) need[dishKey(dd)] = n;
    for (const [k, n] of Object.entries(need)) {
      if ((next.bag[k] ?? 0) < n) return no("no-material");
    }
    /* **入れた瞬間に減る。取り消しは無い**（G-25）。時短は始めた時点のレベル（G-115） */
    for (const [k, n] of Object.entries(need)) addToBag(next.bag, k, -n);
    next.stoves[act.stove] = {
      slug: r.slug,
      startedAt: now,
      endsAt: now + cookMinutes(r.slug, lv("cook")) * 60_000,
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
    delete next.stoves[act.stove];
    next.tutorial.cook = false;
    /* クッキングの経験値は基準の調理時間で（時短で縮めても変わらない。G-110） */
    gain(next, "cook", cookXp(job.slug), got);
    discover(next, dexKey.dish(job.slug), now, got);
    /* **受け取った皿だけを、島で1回だけ数える**（共同クエストの中身。G-117） */
    effects.push({kind: "cook", slug: job.slug});
    got.dishes = [job.slug];
    break;
  }
  case "farm.plant": {
    /* 植えるのは手持ちの作物を1つ（0060）。植えられるのは種の袋を買った作物だけ（袋は植える権利。G-112） */
    if (!findCrop(act.crop)) return no("bad-request");
    if (!opened(island).has(act.field)) return no("field-closed");
    if (next.farm[act.field]) return no("busy");
    if (!next.seeds.includes(act.crop)) return no("no-seed");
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
      endsAt: now + growMinutes(act.crop, lv("farm")) * 60_000,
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
    gain(next, "farm", farmXp(job.crop), got);
    discover(next, dexKey.crop(job.crop), now, got);
    /* **収穫した個数を、島で1回だけ数える**（共同クエストの作物は個数。豊作の分も。G-117） */
    effects.push({kind: "harvest", crop: job.crop, n});
    got.cards = Array<MaterialId>(n).fill(job.crop);
    got.crop = job.crop;
    got.bumper = n > FARM.yield;
    break;
  }
  case "fert.buy": {
    if (next.fert + act.n > FARM.fertilizer.maxHold) return no("limit");
    const cost = fertilizerPrice() * act.n;
    if (next.coins < cost) return no("coins");
    /* 肥料のコインは島から消える（出口） */
    next.coins -= cost;
    next.fert += act.n;
    got.spent = cost;
    break;
  }
  case "stall.buy": {
    /* 売店で買う（G-123）: 素材をめやすの値段で。1人1日 `STALL.perDay` 個まで（日付は `adDay`） */
    const day = adDay(now);
    const used = next.stall.day === day ? next.stall.n : 0;
    if (used + act.n > STALL.perDay) return no("limit");
    const cost = stallPrice(act.key) * act.n;
    if (next.coins < cost) return no("coins");
    /* 売店のコインは島から消える（出口） */
    next.coins -= cost;
    addToBag(next.bag, act.key, act.n);
    const same = next.stall.day === day;
    next.stall = {day, n: used + act.n, sold: same ? next.stall.sold : 0,
      coins: same ? next.stall.coins : 0};
    got.spent = cost;
    break;
  }
  case "stall.sell": {
    /* 売店に売る（G-123）: 素材・作物・料理を、めやすの `STALL.sellRate` 倍で。
       1人1日 `STALL.sellPerDay` 個まで、受け取るコインは `STALL.sellCoins` まで（超える分は売れない） */
    const day = adDay(now);
    const same = next.stall.day === day;
    const sold = same ? next.stall.sold : 0;
    const paid = same ? next.stall.coins : 0;
    if (sold + act.n > STALL.sellPerDay) return no("limit");
    if ((next.bag[act.key] ?? 0) < act.n) return no("no-material");
    const coins = stallSellPrice(act.key) * act.n;
    if (paid + coins > STALL.sellCoins) return no("limit");
    addToBag(next.bag, act.key, -act.n);
    /* 買い取りのコインは島に入る（入口。G-124） */
    next.coins += coins;
    next.stall = {day, n: same ? next.stall.n : 0, sold: sold + act.n,
      coins: paid + coins};
    got.sold = act.n;
    got.coins = coins;
    break;
  }
  case "recipe.buy": {
    if (next.recipes.includes(act.slug)) return no("bad-request");
    /* **買えるのは、クッキングのレベルの上限より安いか同じレシピだけ**（G-113） */
    if (lv("cook") < recipeLevel(act.slug)) return no("locked");
    const price = recipePrice(act.slug);
    if (next.coins < price) return no("coins");
    next.coins -= price;
    next.recipes.push(act.slug);
    addSeen(next.seen, act.slug);
    got.spent = price;
    break;
  }
  case "seed.buy": {
    /* **種の袋は作物ごとに一度だけ。一度買えばずっと植えられる**（G-112） */
    if (next.seeds.includes(act.crop)) return no("owned");
    if (lv("farm") < cropLevel(act.crop)) return no("locked");
    const price = seedPrice(act.crop);
    if (next.coins < price) return no("coins");
    next.coins -= price;
    next.seeds.push(act.crop);
    got.spent = price;
    got.seed = act.crop;
    break;
  }
  case "skip": {
    const henId = act.job === "errand" ? soonestHen(next.hens) :
      HENS.some((h) => h.id === act.job) ? act.job : null;
    const job = henId !== null ? next.hens[henId] : next.stoves[act.job];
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
      {jewels: sum, hens: next.hens, stoves: next.stoves}, now);
    const job = !s ? null :
      next.hens[s.job] ?? next.stoves[s.job] ?? null;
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
    got.ticket = env.newId;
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
    if (d !== null && !((next.cooked[d] || 0) >= 1) &&
      !((next.rares[d] || 0) >= 1)) {
      return no("bad-request");
    }
    /* ペットは、迎えた子だけ。病気の子は連れて歩けない（G-127） */
    const pet = act.wear.pet ?? null;
    if (pet !== null && !next.pets.includes(pet)) return no("bad-request");
    if (pet !== null && next.petState[pet]?.sick) return no("sick");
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
    /* 迎えられるのは、ペットのレベルの上限より安いか同じ子だけ（G-114） */
    if (lv("pet") < petLevel(p.id)) return no("locked");
    if (next.coins < p.price) return no("coins");
    next.coins -= p.price;
    next.pets.push(p.id);
    next.petState[p.id] = {full: PET.full, sick: false};
    discover(next, dexKey.pet(p.id), now, got);
    got.pet = p.id;
    break;
  }
  case "pet.feed": {
    /* **連れている子に、自分で作ったことのある料理を1皿**（G-126） */
    const pet = next.wear.pet ?? null;
    const st = pet ? next.petState[pet] : undefined;
    if (!pet || !st) return no("bad-request");
    if (st.sick) return no("sick");
    if (!((next.cooked[act.slug] ?? 0) >= 1)) return no("bad-request");
    const key = dishKey(act.slug);
    if ((next.bag[key] ?? 0) < 1) return no("no-material");
    if (st.full > PET.feedAt) return no("full");
    addToBag(next.bag, key, -1);
    st.full = fullAfterFeed(st.full);
    gain(next, "pet", petFeedXp(act.slug), got);
    got.full = st.full;
    break;
  }
  case "pet.walk": {
    /* **連れて歩いた距離だけ減る**（G-125）。受けるのは前の報告からの時間 × 歩く速さまで
       （時間は `PET.walkMaxGapSec` で切る）。時間・ログアウトでは減らない */
    const pet = next.wear.pet ?? null;
    const st = pet ? next.petState[pet] : undefined;
    if (!pet || !st || st.sick) return no("bad-request");
    const sec = Math.min(PET.walkMaxGapSec,
      Math.max(0, (now - next.walkAt) / 1000));
    const d = Math.min(act.d, sec * WALK_SPEED);
    st.full = fullAfterWalk(st.full, d);
    next.walkAt = now;
    /* **0% で病気**。着せ替えから外れ、動物病院へ帰る（G-127） */
    if (st.full <= 0) {
      st.sick = true;
      next.wear = {...next.wear, pet: null};
      got.sick = true;
    }
    got.full = st.full;
    break;
  }
  case "pet.heal": {
    /* **病院代を払うと治り、満腹度 `PET.healFull` で戻る**（G-127）。失うものは病院代だけ */
    const st = next.petState[act.pet];
    if (!next.pets.includes(act.pet) || !st || !st.sick) {
      return no("bad-request");
    }
    const price = healPrice(act.pet);
    if (next.coins < price) return no("coins");
    next.coins -= price;
    next.petState[act.pet] = {full: PET.healFull, sick: false};
    got.spent = price;
    got.full = PET.healFull;
    break;
  }
  default:
    return no("bad-request");
  }

  /* 上がったレベル（その場で1回、増えたものを1枚で見せる。G-108） */
  const up: {hobby: HobbyId; level: number}[] = [];
  for (const h of HOBBY_IDS) {
    const to = hobbyLevel(h, next.xp[h] ?? 0);
    if (to > hobbyLevel(h, life.xp[h] ?? 0)) up.push({hobby: h, level: to});
  }
  if (up.length) got.up = up;
  touchBag(next, life.bag, now);
  const out = Object.keys(got).length ? got : undefined;
  next.ops = [...life.ops, {op: act.op, ...(out ? {got: out} : {})}]
    .slice(-OPS_KEEP);
  next.rev = life.rev + 1;
  return {ok: true, life: next, ...(out ? {got: out} : {}), effects};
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
  const errandOf = (j: ErrandJob): ErrandJob => ({tier: j.tier,
    startedAt: j.startedAt, endsAt: j.endsAt,
    ...(j.bonus ? {bonus: j.bonus} : {})});
  const hens: Record<string, ErrandJob | null> = {};
  for (const h of HENS) {
    const j = life.hens[h.id];
    /* 出かけている鶏は、開いていなくても見せる（受け取れるように） */
    if (!open.has(h.id) && !j) continue;
    hens[h.id] = j ? errandOf(j) : null;
  }
  const first = soonestHen(life.hens);
  const day = adDay(now);
  const used = life.ads.day === day ? life.ads.used : 0;
  const st = life.stall.day === day ? life.stall : {n: 0, sold: 0, coins: 0};
  const petState: Record<string, PetState> = {};
  for (const [id, p] of Object.entries(life.petState)) petState[id] = {...p};
  return {
    island: life.island,
    coins: life.coins,
    bag: {...life.bag},
    bagAt: {...life.bagAt},
    recipes: [...life.recipes],
    seen: [...life.seen],
    cooked: {...life.cooked},
    xp: {...life.xp},
    dex: {...life.dex},
    seeds: [...life.seeds] as MaterialId[],
    hens,
    errand: first ? errandOf(life.hens[first]) : null,
    stoves,
    farm,
    fert: life.fert,
    wear: {...life.wear, pet: life.wear.pet ?? null},
    pets: [...life.pets],
    petState,
    rares: {...life.rares},
    jewels: jewelSummary(lots, life.jewelDebt, now),
    ads: {
      left: adsOn ? Math.max(0, SKIP.adPerDay - used) : 0,
      perDay: SKIP.adPerDay,
      enabled: adsOn,
    },
    stall: {
      left: Math.max(0, STALL.perDay - st.n),
      perDay: STALL.perDay,
      sellLeft: Math.max(0, STALL.sellPerDay - st.sold),
      sellPerDay: STALL.sellPerDay,
      sellCoinsLeft: Math.max(0, STALL.sellCoins - st.coins),
      sellCoins: STALL.sellCoins,
    },
    tutorial: {...life.tutorial},
    listings,
    now,
    rev: life.rev,
  };
}
