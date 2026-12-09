/**
 * **口の見本。** `?gamemock=1` のときだけ、本物の口（`/island-api/game/*`）の代わりに答える。
 * 開くのは手元の配り（127.0.0.1・localhost）だけ（`local.ts`）。本番の面では、付けても本物の口のまま。
 * 見本で進めた案内・見た工事は、本物の島と別の鍵に残す（`local.ts` の `storeKey`）。
 *
 * 遊ぶ層の一周（料理・おつかい・畑・レシピ・種・市場・売店・図鑑・ペット）を、口ができる前に・この箱の中で
 * 確かめるためのもの。**決まりは `content/game.ts` の関数をそのまま使う**（写しを持たない）ので、
 * 持ち帰り・値段・経験値・レベル・島クエストの開きは本物と同じ式で決まる。断る理由（`Why`）も本物と同じ言葉を返す。
 * 第2版（決定の記録 0068）: 趣味ごとの経験値とレベル（G-108〜G-116）、施設と名所の島クエスト（`stepIsland`。G-117〜G-122）、
 * 売店の買い取り（G-123）、ペットの満腹度と病気（G-125〜G-127）。
 *
 * 遊ぶ層の束（`PlayLayer` から先）の中にしか無い。表紙の最初の読み込みには乗らない。
 *
 * `?gamemock=` に添えられる字（`,` で区切る）:
 *   `out`    … ログインしていない人から始める（ログインの板を見る）
 *   `ads`    … 広告の見本を出す（本物の広告は入れない。G-57）
 *   `jewels` … はじめのジュエル（`SKIP.starterJewels`）に加えて、少し多く持って始める
 *   `nochar` … 描いたキャラクターの無い人として振る舞う（`me.character` が false。`wear` は
 *              `no-character` で断る。G-28）。`?gamemock=1&nochar=1` でも同じ
 *   `char`   … 前の書きかた。**いまは既定がキャラクターを持っている人**なので、付けても変わらない
 *   `rich`   … コインを多く持って始める（ペット屋・レシピ屋・種屋を見るため）
 *   `levels` … 4つの趣味がそれぞれレベル4から始める（レベルで増えるものを見るため）
 *   `farm`・`pet`・`rares`・`rare` … 畑の育ち・ペット1匹目・めずらしい品3つ・おつかいで必ずめずらしい品
 *
 * 本物の口と同じく、はじめてのくらしには、はじめのジュエルを1度だけ配る（0051 決定5）。
 * `me.character` は本物と同じく `me()`（`GET /game/me`）の答えにだけ付ける。
 *
 * 時計を進める道（`window.__gameMock.advance(分)`）は、長いおつかいや調理を
 * 待たずに確かめるため。**見本の時計だけが進む**（本物の口には無い）。
 * `give`・`coins`・`jewels`・`xp`・`names` は、メニューの赤い点・+N・レベル・会話の名前の札を確かめるための道。
 */

import type { GameApi, MarketBody, ActBody, MeResult } from "./api";
import {
  DISCOVERY_XP,
  ERRAND_TIERS,
  FACILITY_KINDS,
  FARM,
  FIELDS,
  GAME_ISLAND,
  GAME_RECIPES,
  HENS,
  HOBBIES,
  LEVEL_XP,
  MARKET,
  PET,
  PETS,
  PLACED_KEY,
  PLOTS,
  SKIP,
  STALL,
  STARTER,
  STOVES,
  WALK_SPEED,
  WEAR_DEFAULT,
  WEAR_RANGE,
  cookMinutes,
  cookXp,
  cropLevel,
  dexHobby,
  dexKey,
  dishKey,
  errandBonus,
  errandHaul,
  errandLevel,
  errandMinutes,
  errandXp,
  facilitiesOf,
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
  isItemKey,
  isOpen,
  jewelsToFinish,
  marketFee,
  materialKey,
  needKey,
  petFeedXp,
  petLevel,
  plotOrder,
  priceSteps,
  questGoal,
  rareFor,
  rareRoll,
  recipeLevel,
  recipePrice,
  seedPrice,
  stallPrice,
  stallSellPrice,
  starterSeeds,
  stepIsland,
  tallyOf,
  tutorialSkip,
  type ActResult,
  type HobbyId,
  type IslandBook,
  type IslandState,
  type IslandTally,
  type ItemKey,
  type Listing,
  type MarketBoard,
  type Me,
  type QuestNeed,
  type Why,
} from "@/content/game";

const SEED = 20261208;
const MIN = 60_000;
const DAY = 86_400_000;
/** 見本の島で遊んでいる人数（島クエストの人数の係数。いまの島と同じくらい） */
const PEOPLE = 6;
/** 見本で建っている名所（オーナーが名指しした銅像の橋とスケート場のクリスマスマーケット、注記どおりのピラミッドの白い大階段） */
const MOCK_BUILT = ["white-stairs", "statue-bridge", "xmas-market-big"];
/** 見本で開いている施設（2口目のかまど・2枚目の畑・2羽目の鶏。次の施設は島クエストの途中） */
const MOCK_OPEN = ["stove-2", "field-2", "hen-2"];

/** 島の数（書き換えるので `IslandTally` の読み取り専用を外した形） */
type Tally = { [K in keyof IslandTally]: Record<string, number> };

type Other = { id: string; key: ItemKey; price: number; step: number; left: number; createdAt: number };

type World = {
  offset: number;
  signedIn: boolean;
  me: Me | null;
  drawn: number;
  errands: number;
  /** 島の数（料理の皿数・おつかいの長さごとの回数・作物の個数。自分以外の人のぶんを少し入れてある） */
  tally: Tally;
  /** 島クエストの控え（開いた時刻・始まったときの数・人数・最初の受け取り）。口と同じ `stepIsland` で進める */
  book: IslandBook;
  /** 自分の収穫の回数（豊作のくじの何回目） */
  farmN: number;
  /** 歩いた距離を前に受けた時刻（見本の時計） */
  walkAt: number;
  /** 売店で買った数・売った数（見本は日をまたがない） */
  stall: { n: number; sold: number; coins: number };
  others: Other[];
  ops: Map<string, ActResult>;
  nextId: number;
  /** 広告の券 → 出した時刻（本物の時計。見本の早回しでは縮めない） */
  adTickets: Map<string, number>;
};

let W: World | null = null;
let flags = new Set<string>();
/** 描いたキャラクターを持っている人か（既定は持っている。`nochar` で持っていない） */
const hasChar = () => !flags.has("nochar");

const now = () => Date.now() + (W?.offset ?? 0);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const wait = () => new Promise((ok) => setTimeout(ok, 140));

/**
 * 始まった島クエストの控えを、`share` の割合だけ進んだところに置く（見本の島の工事中の姿）。
 * 控え（`base`）は「いまの数 − 進んだ分」。いまの数が足りなければ 0 から
 */
function startAt(needs: readonly QuestNeed[], t: IslandTally, share: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of needs) {
    const k = needKey(n);
    out[k] = Math.max(0, tallyOf(k, t) - Math.floor(questGoal(n, PEOPLE) * share));
  }
  return out;
}

function world(): World {
  if (W) return W;
  const t = Date.now();
  /* 島には自分のほかにも遊んでいる人がいる、という見本。
     名所は、オーナーが最初に見る画面で3つの姿が並ぶようにする（第3周・配信の高「見本で1軒も建たない」）:
     建った（ピラミッドの白い大階段・銅像の橋・スケート場のクリスマスマーケット）・工事中（置く順の次の3軒。半分ほど進んでいる）・
     建つ前（残り。島には出ず、建物図鑑で「まだ」の影絵）。施設は2つ目まで開き、3つ目が島クエストの途中 */
  const tally: Tally = {
    cooks: { "hottarakashi-bread": 60, "assassins-pasta": 25, "choco-cheesecake": 16, "tavce-gravce": 8 },
    errands: { s: 60, m: 20, l: 8 },
    harvests: { flour: 80, tomato: 30, onion: 20 },
  };
  const open: Record<string, number> = {};
  const base: Record<string, Record<string, number>> = {};
  const people: Record<string, number> = {};
  for (const id of MOCK_OPEN) {
    open[id] = t - 10 * DAY;
    base[id] = {};
    people[id] = PEOPLE;
  }
  for (const kind of FACILITY_KINDS) {
    const f = facilitiesOf(kind).find((x) => !isOpen(x, open));
    if (f?.needs) {
      base[f.id] = startAt(f.needs, tally, 0.4);
      people[f.id] = PEOPLE;
    }
  }
  const building = plotOrder()
    .filter((p) => !MOCK_BUILT.includes(p.id))
    .slice(0, 3)
    .map((p) => p.id);
  /* 置いた時刻は、建ったものほど前 */
  [...MOCK_BUILT, ...building].forEach((id, i, all) => {
    const p = PLOTS.find((q) => q.id === id);
    if (!p) return;
    base[id] = { ...startAt(p.needs, tally, MOCK_BUILT.includes(id) ? 1 : 0.5), [PLACED_KEY]: t - (all.length - i) * DAY };
    people[id] = PEOPLE;
    if (MOCK_BUILT.includes(id)) open[id] = t - (all.length - i - 1) * DAY;
  });
  const others: Other[] = [];
  let n = 1;
  const seed = (key: ItemKey, step: number, left: number, ago: number) =>
    others.push({ id: `o${n++}`, key, price: priceSteps(key)[step], step, left, createdAt: t - ago * MIN });
  seed(materialKey("tomato"), 1, 4, 50);
  seed(materialKey("tomato"), 2, 6, 20);
  seed(materialKey("honey"), 2, 3, 30);
  seed(materialKey("honey"), 3, 5, 10);
  seed(materialKey("milk"), 1, 5, 40);
  seed(materialKey("olive"), 2, 5, 25);
  seed(materialKey("chicken"), 2, 4, 12);
  seed(materialKey("rice"), 3, 3, 60);
  seed(materialKey("spice"), 0, 8, 90);
  seed(dishKey("assassins-pasta"), 2, 1, 15);
  W = {
    offset: 0,
    signedIn: !flags.has("out"),
    me: null,
    drawn: 0,
    errands: 0,
    tally,
    book: { open, base, people, first: t - 20 * DAY },
    farmN: 0,
    walkAt: 0,
    stall: { n: 0, sold: 0, coins: 0 },
    others,
    ops: new Map(),
    nextId: 1,
    adTickets: new Map(),
  };
  return W;
}

/** 島の数を足したあと、口のまとめと同じく島クエストを進める（見本は1分を待たない） */
function roll(w: World) {
  w.book = stepIsland(w.book, w.tally, PEOPLE, now());
}

/** 開いている施設の、空の枠を `me` に足す（開いたばかりの施設も使える） */
function seats(w: World, me: Me) {
  for (const s of STOVES) if (isOpen(s, w.book.open) && !(s.id in me.stoves)) me.stoves[s.id] = null;
  for (const f of FIELDS) if (isOpen(f, w.book.open) && !(f.id in me.farm)) me.farm[f.id] = null;
  for (const h of HENS) if (isOpen(h, w.book.open) && !(h.id in me.hens)) me.hens[h.id] = null;
}

function newMe(w: World): Me {
  const starter = GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug);
  const t = now();
  const xp = {} as Record<HobbyId, number>;
  for (const h of HOBBIES) xp[h.id] = flags.has("levels") ? LEVEL_XP[3] : 0;
  const me: Me = {
    island: GAME_ISLAND,
    /* `rich` はペット屋・レシピ屋・種屋を見るための手元（いちばん高い1匹まで買える） */
    coins: flags.has("rich") ? 60000 : STARTER.coins,
    bag: { ...STARTER.bag },
    bagAt: Object.fromEntries(Object.keys(STARTER.bag).map((k) => [k, t])),
    recipes: starter,
    seen: starter,
    cooked: {},
    xp,
    dex: {},
    seeds: starterSeeds(),
    hens: {},
    errand: null,
    stoves: {},
    farm: {},
    fert: 0,
    wear: { ...WEAR_DEFAULT, pet: flags.has("pet") ? PETS[0].id : null },
    /* `pet` は1匹目を連れている人、`rares` はめずらしい品を3つとも持っている人（着せ替えを見るため） */
    pets: flags.has("pet") ? [PETS[0].id] : [],
    petState: flags.has("pet") ? { [PETS[0].id]: { full: PET.full, sick: false } } : {},
    rares: flags.has("rares") ? { gear: 1, "strawberry-yogurt": 1, "dragon-shaver": 1 } : {},
    /* はじめのジュエル。期限はほかのジュエルと同じ（付いた日から `SKIP.jewelDays`） */
    jewels: (() => {
      const n = SKIP.starterJewels + (flags.has("jewels") ? 6 : 0);
      return n > 0
        ? { n, nextExpiry: now() + SKIP.jewelDays * 86400_000, debt: 0, starter: SKIP.starterJewels }
        : { n: 0, nextExpiry: null, debt: 0, starter: 0 };
    })(),
    ads: { left: SKIP.adPerDay, perDay: SKIP.adPerDay, enabled: flags.has("ads") },
    /* 売店（G-123）。見本は日をまたがない */
    stall: {
      left: STALL.perDay,
      perDay: STALL.perDay,
      sellLeft: STALL.sellPerDay,
      sellPerDay: STALL.sellPerDay,
      sellCoinsLeft: STALL.sellCoins,
      sellCoins: STALL.sellCoins,
    },
    tutorial: { cook: true, errand: true },
    listings: [],
    now: t,
    rev: 1,
  };
  seats(w, me);
  /*
   * `farm` は島の畑の育ちを撮るための見本（決定の記録 0066 段9）: 門に近い区画から、実る・育つ・植えた を1つずつ。
   * 2つ目は肥料つき（光の粒）。見本の時計で進むので、待てば「育つ（作物が分かる）」の段も見られる
   */
  if (flags.has("farm")) {
    const ids = Object.keys(me.farm);
    const plant = (i: number, crop: "tomato" | "flour" | "onion", done: number, fert: boolean) => {
      if (!ids[i]) return;
      const span = growMinutes(crop, 1) * MIN;
      const startedAt = Math.round(t - span * done);
      me.farm[ids[i]] = { crop, fert, startedAt, endsAt: startedAt + span };
    };
    plant(0, "tomato", 1.2, false);
    plant(1, "flour", 0.5, true);
    plant(2, "onion", 0.1, false);
  }
  return me;
}

/** 出かけている鶏のうち、いちばん早く終わるもの（第1版の画面の `Me.errand`） */
function soonest(me: Me): string | null {
  let best: string | null = null;
  for (const h of HENS) {
    const j = me.hens[h.id];
    if (j && (best === null || j.endsAt < (me.hens[best]?.endsAt ?? Infinity))) best = h.id;
  }
  return best;
}

/** 読むたびに、時間で起きること（ほかの人の買い・売れ残りの戻り）を進める */
function settle(w: World) {
  const me = w.me;
  if (!me) return;
  const t = now();
  seats(w, me);
  const first = soonest(me);
  me.errand = first ? clone(me.hens[first]) : null;
  for (const l of me.listings) {
    if (l.status !== "open") continue;
    /* ほかの人が、出して1分たったものを1つずつ買っていく（見本の中の、名前の無い買い手） */
    const due = Math.floor((t - l.createdAt) / MIN);
    const want = Math.min(l.left, Math.max(0, due) - l.sold);
    if (want > 0) {
      const total = want * l.price;
      l.left -= want;
      l.sold += want;
      l.proceeds += total - marketFee(total);
    }
    /* 期限が過ぎたら売り台から下ろす。**残りは受け取るまで出品が持つ**（口と同じ。受け取りで袋に戻る） */
    if (l.left === 0 || t >= l.expiresAt) l.status = "done";
  }
  me.stall = {
    left: STALL.perDay - w.stall.n,
    perDay: STALL.perDay,
    sellLeft: STALL.sellPerDay - w.stall.sold,
    sellPerDay: STALL.sellPerDay,
    sellCoinsLeft: STALL.sellCoins - w.stall.coins,
    sellCoins: STALL.sellCoins,
  };
  me.now = t;
}

function give(me: Me, key: ItemKey, n: number) {
  me.bag[key] = (me.bag[key] ?? 0) + n;
  if (me.bag[key] <= 0) delete me.bag[key];
  if (n > 0) me.bagAt[key] = now();
  if (!(key in me.bag)) delete me.bagAt[key];
}

type Got = NonNullable<Extract<ActResult, { ok: true }>["got"]>;

/** 経験値を足す（口の `gain` と同じ） */
function gain(me: Me, hobby: HobbyId, n: number, got: Got) {
  if (!(n > 0)) return;
  me.xp[hobby] = (me.xp[hobby] ?? 0) + n;
  const x = (got.xp ??= {});
  x[hobby] = (x[hobby] ?? 0) + n;
}

/** 図鑑に初めて載せる（口の `discover` と同じ: 載ったら、その図鑑の趣味に +`DISCOVERY_XP`） */
function discover(me: Me, key: string, got: Got) {
  if (me.dex[key] !== undefined) return;
  const hobby = dexHobby(key);
  if (!hobby) return;
  me.dex[key] = now();
  (got.found ??= []).push(key);
  gain(me, hobby, DISCOVERY_XP, got);
}

const no = (why: Why, me?: Me): ActResult => ({ ok: false, why, ...(me ? { me: clone(me) } : {}) });

function doAct(w: World, me: Me, a: ActBody, got: Got): ActResult {
  const t = now();
  const lv = (h: HobbyId) => hobbyLevel(h, me.xp[h] ?? 0);
  const ok = (): ActResult => ({ ok: true, me: clone(me) });
  switch (a.type) {
    case "errand.start": {
      const tier = findErrand(a.tier);
      if (!tier) return no("bad-request", me);
      const level = lv("errand");
      if (level < errandLevel(tier.id)) return no("locked", me);
      const hen = a.hen ?? HENS.find((h) => isOpen(h, w.book.open) && !me.hens[h.id])?.id;
      if (!hen) return no("busy", me);
      const h = HENS.find((x) => x.id === hen);
      if (!h || !isOpen(h, w.book.open)) return no("bad-request", me);
      if (me.hens[hen]) return no("busy", me);
      const bonus = errandBonus(tier.id, level);
      me.hens[hen] = { tier: tier.id, startedAt: t, endsAt: t + errandMinutes(tier.id, level) * MIN, ...(bonus > 0 ? { bonus } : {}) };
      return ok();
    }
    case "errand.collect": {
      const hen = a.hen ?? HENS.map((h) => h.id).find((id) => (me.hens[id]?.endsAt ?? Infinity) <= t) ?? soonest(me);
      const e = hen ? me.hens[hen] : null;
      if (!hen || !e) return no("bad-request", me);
      if (e.endsAt > t) return no("not-done", me);
      const haul = errandHaul(SEED, w.drawn, w.errands, e.tier, e.bonus ?? 0);
      w.drawn += haul.cards.length;
      w.errands += 1;
      for (const c of haul.cards) give(me, materialKey(c), 1);
      me.coins += haul.coins;
      /* 口と同じ引き（見本は `rare` の旗で必ず出す） */
      const r = flags.has("rare") ? 0 : rareRoll(SEED, w.errands - 1, e.tier);
      const rare = r === null ? null : rareFor(r, me.rares);
      if (rare) me.rares[rare.id] = (me.rares[rare.id] ?? 0) + 1;
      me.hens[hen] = null;
      me.tutorial.errand = false;
      gain(me, "errand", errandXp(e.tier), got);
      for (const c of haul.cards) discover(me, dexKey.found(c), got);
      if (rare) discover(me, dexKey.rare(rare.id), got);
      w.tally.errands[e.tier] = (w.tally.errands[e.tier] ?? 0) + 1;
      roll(w);
      Object.assign(got, { cards: haul.cards, coins: haul.coins, ...(rare ? { rare: rare.id } : {}) });
      return ok();
    }
    case "cook.start": {
      if (!(a.stove in me.stoves)) return no("stove-closed", me);
      const r = findRecipe(a.slug);
      if (!r) return no("bad-request", me);
      if (!me.recipes.includes(r.slug)) return no("no-recipe", me);
      if (me.stoves[a.stove]) return no("busy", me);
      for (const [m, n] of Object.entries(r.uses)) if ((me.bag[`m:${m}`] ?? 0) < (n ?? 0)) return no("no-material", me);
      for (const [d, n] of Object.entries(r.dishes ?? {})) if ((me.bag[dishKey(d)] ?? 0) < n) return no("no-material", me);
      for (const [m, n] of Object.entries(r.uses)) give(me, `m:${m}`, -(n ?? 0));
      for (const [d, n] of Object.entries(r.dishes ?? {})) give(me, dishKey(d), -n);
      me.stoves[a.stove] = { slug: r.slug, startedAt: t, endsAt: t + cookMinutes(r.slug, lv("cook")) * MIN };
      return ok();
    }
    case "cook.collect": {
      const job = me.stoves[a.stove];
      if (!job) return no("bad-request", me);
      if (job.endsAt > t) return no("not-done", me);
      give(me, dishKey(job.slug), 1);
      me.cooked[job.slug] = (me.cooked[job.slug] ?? 0) + 1;
      if (!me.seen.includes(job.slug)) me.seen.push(job.slug);
      me.stoves[a.stove] = null;
      me.tutorial.cook = false;
      gain(me, "cook", cookXp(job.slug), got);
      discover(me, dexKey.dish(job.slug), got);
      w.tally.cooks[job.slug] = (w.tally.cooks[job.slug] ?? 0) + 1;
      roll(w);
      got.dishes = [job.slug];
      return ok();
    }
    case "farm.plant": {
      if (!findCrop(a.crop)) return no("bad-request", me);
      if (!(a.field in me.farm)) return no("field-closed", me);
      if (me.farm[a.field]) return no("busy", me);
      if (!me.seeds.includes(a.crop)) return no("no-seed", me);
      if ((me.bag[materialKey(a.crop)] ?? 0) < 1) return no("no-material", me);
      if (a.fert && me.fert < 1) return no("no-material", me);
      give(me, materialKey(a.crop), -1);
      if (a.fert) me.fert -= 1;
      me.farm[a.field] = { crop: a.crop, fert: !!a.fert, startedAt: t, endsAt: t + growMinutes(a.crop, lv("farm")) * MIN };
      return ok();
    }
    case "farm.harvest": {
      const job = me.farm[a.field];
      if (!job) return no("bad-request", me);
      if (job.endsAt > t) return no("not-done", me);
      const n = harvestYield(SEED, w.farmN, job.fert);
      w.farmN += 1;
      give(me, materialKey(job.crop), n);
      me.farm[a.field] = null;
      gain(me, "farm", farmXp(job.crop), got);
      discover(me, dexKey.crop(job.crop), got);
      w.tally.harvests[job.crop] = (w.tally.harvests[job.crop] ?? 0) + n;
      roll(w);
      Object.assign(got, { cards: Array(n).fill(job.crop), crop: job.crop, bumper: n > FARM.yield });
      return ok();
    }
    case "fert.buy": {
      if (!Number.isInteger(a.n) || a.n < 1 || a.n > FARM.fertilizer.maxBuy) return no("bad-request", me);
      if (me.fert + a.n > FARM.fertilizer.maxHold) return no("limit", me);
      const cost = fertilizerPrice() * a.n;
      if (me.coins < cost) return no("coins", me);
      me.coins -= cost;
      me.fert += a.n;
      got.spent = cost;
      return ok();
    }
    case "stall.buy": {
      /* 売店（G-123）: 素材だけ・めやすの値段・1日 `STALL.perDay` 個まで（口と同じ） */
      if (!a.key.startsWith("m:") || !Number.isInteger(a.n) || a.n < 1 || a.n > STALL.perDay) return no("bad-request", me);
      if (w.stall.n + a.n > STALL.perDay) return no("limit", me);
      const cost = stallPrice(a.key) * a.n;
      if (me.coins < cost) return no("coins", me);
      me.coins -= cost;
      give(me, a.key, a.n);
      w.stall.n += a.n;
      got.spent = cost;
      return ok();
    }
    case "stall.sell": {
      /* 売店の買い取り（G-123）: 素材・作物・料理を `stallSellPrice` で、1日 `STALL.sellPerDay` 個・`STALL.sellCoins` コインまで（口と同じ） */
      if (!isItemKey(a.key) || !Number.isInteger(a.n) || a.n < 1 || a.n > STALL.sellPerDay) return no("bad-request", me);
      if (w.stall.sold + a.n > STALL.sellPerDay) return no("limit", me);
      if ((me.bag[a.key] ?? 0) < a.n) return no("no-material", me);
      const coins = stallSellPrice(a.key) * a.n;
      if (w.stall.coins + coins > STALL.sellCoins) return no("limit", me);
      give(me, a.key, -a.n);
      me.coins += coins;
      w.stall.sold += a.n;
      w.stall.coins += coins;
      Object.assign(got, { sold: a.n, coins });
      return ok();
    }
    case "recipe.buy": {
      const r = findRecipe(a.slug);
      if (!r || me.recipes.includes(r.slug)) return no("bad-request", me);
      /* 口と同じく、クッキングのレベルの上限より高いレシピは並ばない（G-113） */
      if (lv("cook") < recipeLevel(r.slug)) return no("locked", me);
      const price = recipePrice(r.slug);
      if (me.coins < price) return no("coins", me);
      me.coins -= price;
      me.recipes.push(r.slug);
      if (!me.seen.includes(r.slug)) me.seen.push(r.slug);
      got.spent = price;
      return ok();
    }
    case "seed.buy": {
      if (!findCrop(a.crop)) return no("bad-request", me);
      if (me.seeds.includes(a.crop)) return no("owned", me);
      if (lv("farm") < cropLevel(a.crop)) return no("locked", me);
      const price = seedPrice(a.crop);
      if (me.coins < price) return no("coins", me);
      me.coins -= price;
      me.seeds.push(a.crop);
      Object.assign(got, { spent: price, seed: a.crop });
      return ok();
    }
    case "skip": {
      const id = a.job === "errand" ? soonest(me) : a.job;
      const job = id === null ? null : (me.hens[id] ?? me.stoves[id] ?? null);
      if (!job) return no("bad-request", me);
      const left = job.endsAt - t;
      if (left <= 0) return no("bad-request", me);
      if (a.source === "jewel") {
        const need = jewelsToFinish(left);
        if (me.jewels.debt > 0 || me.jewels.n < need) return no("jewels", me);
        me.jewels.n -= need;
        /* はじめのジュエルから先に使う（消える日の近いもの。口と同じ） */
        me.jewels.starter = Math.max(0, me.jewels.starter - need);
        job.endsAt = t;
      } else if (a.source === "ad") {
        if (!me.ads.enabled) return no("ad-off", me);
        const at = a.ticket ? w.adTickets.get(a.ticket) : undefined;
        if (at === undefined) return no("bad-request", me);
        /* 口と同じく、出してすぐの券では進まない（`SKIP.adMinMs`） */
        if (Date.now() - at < SKIP.adMinMs) return no("not-done", me);
        w.adTickets.delete(a.ticket!);
        job.endsAt = Math.max(t, job.endsAt - SKIP.adMinutes * MIN);
      } else return no("bad-request", me);
      return ok();
    }
    case "tutorial.end": {
      /* 口と同じ（運営の決定 6-5）: はじめのジュエルが残っていれば `tutorialSkip` の用事を終わらせ、残りは0にそろえる */
      if (!(me.jewels.starter > 0)) return ok();
      const s = tutorialSkip(me, t);
      const job = !s ? null : (me.hens[s.job] ?? me.stoves[s.job] ?? null);
      if (job) job.endsAt = t;
      me.jewels.n = Math.max(0, me.jewels.n - me.jewels.starter);
      me.jewels.starter = 0;
      if (me.jewels.n === 0) me.jewels.nextExpiry = null;
      return ok();
    }
    case "ad.ticket": {
      if (!me.ads.enabled) return no("ad-off", me);
      if (me.ads.left <= 0) return no("ad-limit", me);
      me.ads.left -= 1;
      const ticket = `ad${w.nextId++}`;
      w.adTickets.set(ticket, Date.now());
      got.ticket = ticket;
      return ok();
    }
    case "wear": {
      /* 口と同じく、描いたキャラクターの無い人には持たせない（G-28） */
      if (!hasChar()) return no("no-character", me);
      const v = a.wear;
      const inRange = (n: number, [lo, hi]: readonly [number, number]) => Number.isFinite(n) && n >= lo && n <= hi;
      if (!inRange(v.x, WEAR_RANGE.x) || !inRange(v.y, WEAR_RANGE.y) || !inRange(v.s, WEAR_RANGE.s)) return no("bad-request", me);
      if (v.dish !== null && !(me.cooked[v.dish] > 0) && !(findRare(v.dish) && me.rares[v.dish] > 0)) return no("bad-request", me);
      const pet = v.pet ?? null;
      if (pet !== null && !me.pets.includes(pet)) return no("bad-request", me);
      /* 病気の子は連れて歩けない（G-127） */
      if (pet !== null && me.petState[pet]?.sick) return no("sick", me);
      me.wear = { dish: v.dish, x: v.x, y: v.y, s: v.s, pet };
      return ok();
    }
    case "pet.buy": {
      const p = findPet(a.pet);
      if (!p) return no("bad-request", me);
      if (!hasChar()) return no("no-character", me);
      if (me.pets.includes(p.id)) return no("owned", me);
      if (lv("pet") < petLevel(p.id)) return no("locked", me);
      if (me.coins < p.price) return no("coins", me);
      me.coins -= p.price;
      me.pets.push(p.id);
      me.petState[p.id] = { full: PET.full, sick: false };
      discover(me, dexKey.pet(p.id), got);
      got.pet = p.id;
      return ok();
    }
    case "pet.feed": {
      /* 連れている子に、自分で作ったことのある料理を1皿（G-126） */
      const pet = me.wear.pet ?? null;
      const st = pet ? me.petState[pet] : undefined;
      if (!pet || !st) return no("bad-request", me);
      if (st.sick) return no("sick", me);
      if (!(me.cooked[a.slug] > 0)) return no("bad-request", me);
      if ((me.bag[dishKey(a.slug)] ?? 0) < 1) return no("no-material", me);
      if (st.full > PET.feedAt) return no("full", me);
      give(me, dishKey(a.slug), -1);
      st.full = fullAfterFeed(st.full);
      gain(me, "pet", petFeedXp(a.slug), got);
      got.full = st.full;
      return ok();
    }
    case "pet.walk": {
      /* 連れて歩いた距離だけ減る。受けるのは前の報告からの時間 × 歩く速さまで（G-125） */
      const pet = me.wear.pet ?? null;
      const st = pet ? me.petState[pet] : undefined;
      if (!pet || !st || st.sick) return no("bad-request", me);
      const sec = Math.min(PET.walkMaxGapSec, Math.max(0, (t - w.walkAt) / 1000));
      st.full = fullAfterWalk(st.full, Math.min(a.d, sec * WALK_SPEED));
      w.walkAt = t;
      if (st.full <= 0) {
        st.sick = true;
        me.wear = { ...me.wear, pet: null };
        got.sick = true;
      }
      got.full = st.full;
      return ok();
    }
    case "pet.heal": {
      const st = me.petState[a.pet];
      if (!me.pets.includes(a.pet) || !st || !st.sick) return no("bad-request", me);
      const price = healPrice(a.pet);
      if (me.coins < price) return no("coins", me);
      me.coins -= price;
      me.petState[a.pet] = { full: PET.healFull, sick: false };
      Object.assign(got, { spent: price, full: PET.healFull });
      return ok();
    }
  }
  return no("bad-request", me);
}

function doTrade(w: World, me: Me, a: MarketBody, got: Got): ActResult {
  const t = now();
  switch (a.type) {
    case "list": {
      if (!isItemKey(a.key) || !MARKET.lots.includes(a.lot) || !(a.step >= 0 && a.step < MARKET.steps.length)) return no("bad-request", me);
      if (me.listings.filter((l) => l.status === "open").length >= MARKET.maxListings) return no("listing-limit", me);
      if ((me.bag[a.key] ?? 0) < a.lot) return no("no-material", me);
      give(me, a.key, -a.lot);
      const l: Listing = {
        id: `l${w.nextId++}`,
        key: a.key,
        price: priceSteps(a.key)[a.step],
        step: a.step,
        qty: a.lot,
        left: a.lot,
        sold: 0,
        proceeds: 0,
        createdAt: t,
        expiresAt: t + MARKET.hours * 3600_000,
        status: "open",
      };
      me.listings.unshift(l);
      return { ok: true, me: clone(me) };
    }
    case "cancel": {
      const l = me.listings.find((x) => x.id === a.id);
      if (!l || l.status !== "open") return no("gone", me);
      give(me, l.key, l.left);
      l.left = 0;
      l.status = "cancelled";
      return { ok: true, me: clone(me) };
    }
    case "buy": {
      if (!isItemKey(a.key) || !(a.qty >= 1 && a.qty <= MARKET.maxBuy) || !(a.maxStep >= 0 && a.maxStep < MARKET.steps.length)) {
        return no("bad-request", me);
      }
      const cap = priceSteps(a.key)[a.maxStep];
      const pool = w.others.filter((o) => o.key === a.key && o.left > 0 && o.price <= cap).sort((x, y) => x.price - y.price || x.createdAt - y.createdAt);
      if (!pool.length) return no("sold-out", me);
      let bought = 0;
      let spent = 0;
      for (const o of pool) {
        if (bought >= a.qty) break;
        const n = Math.min(a.qty - bought, o.left, Math.floor((me.coins - spent) / o.price));
        if (n <= 0) break;
        o.left -= n;
        bought += n;
        spent += n * o.price;
      }
      if (!bought) return no("coins", me);
      me.coins -= spent;
      give(me, a.key, bought);
      if (a.key.startsWith("d:")) {
        const slug = a.key.slice(2);
        if (!me.seen.includes(slug)) me.seen.push(slug);
      }
      w.others = w.others.filter((o) => o.left > 0);
      Object.assign(got, { bought, spent });
      return { ok: true, me: clone(me) };
    }
    case "claim": {
      /* 口（`functions/src/game/store.ts` の claim）と同じ: 売り上げと、売り台から下りたものの残りを受け取る */
      let sum = 0;
      let touched = 0;
      for (const l of me.listings) {
        const back = l.status !== "open" || l.expiresAt <= t ? l.left : 0;
        if (l.proceeds <= 0 && back <= 0) continue;
        touched += 1;
        sum += l.proceeds;
        l.proceeds = 0;
        give(me, l.key, back);
        l.left -= back;
        if (l.status === "open" && l.expiresAt <= t) l.status = "done";
      }
      if (!touched) return no("gone", me);
      me.coins += sum;
      me.listings = me.listings.filter((l) => l.status === "open");
      got.coins = sum;
      return { ok: true, me: clone(me) };
    }
  }
  return no("bad-request", me);
}

/** 押した操作を受ける。**同じ番号の2度目は、前の答えをそのまま返す**（G-92）。断ったら何も変えない（G-95） */
async function receive(op: string, run: (w: World, me: Me, got: Got) => ActResult): Promise<ActResult> {
  await wait();
  const w = world();
  if (!w.signedIn) return { ok: false, why: "signin" };
  const done = w.ops.get(op);
  if (done) return clone(done);
  if (!w.me) w.me = newMe(w);
  settle(w);
  const before = clone(w.me);
  const keep = { tally: clone(w.tally), book: clone(w.book), stall: { ...w.stall } };
  const got: Got = {};
  const res = run(w, w.me, got);
  if (res.ok) {
    /* 上がったレベル（その場で1回。口と同じ） */
    const up = HOBBIES.map((h) => ({ hobby: h.id, level: hobbyLevel(h.id, w.me!.xp[h.id] ?? 0) }))
      .filter((x) => x.level > hobbyLevel(x.hobby, before.xp[x.hobby] ?? 0));
    if (up.length) got.up = up;
    settle(w);
    w.me.rev += 1;
    w.me.now = now();
    res.me = clone(w.me);
    if (Object.keys(got).length) res.got = got;
  } else {
    w.me = before;
    Object.assign(w, keep);
  }
  w.ops.set(op, clone(res));
  return res;
}

let opSeq = 0;
const opOf = () => `mock-${++opSeq}`;

export type MockApi = GameApi & { signIn(): void; signedIn(): boolean };

/** 見本の口。`flag` は `?gamemock=` の値 */
export function mockApi(flag: string): MockApi {
  flags = new Set(flag.split(",").map((s) => s.trim()));
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("nochar") === "1") flags.add("nochar");
  const api: MockApi = {
    async me(): Promise<MeResult> {
      await wait();
      const w = world();
      if (!w.signedIn) return { ok: false, why: "signin" };
      if (!w.me) w.me = newMe(w);
      settle(w);
      return { ok: true, me: { ...clone(w.me), character: hasChar() } };
    },
    async island(): Promise<IslandState> {
      await wait();
      const w = world();
      roll(w);
      return {
        island: GAME_ISLAND,
        cooks: clone(w.tally.cooks),
        errands: clone(w.tally.errands),
        harvests: clone(w.tally.harvests),
        open: clone(w.book.open),
        base: clone(w.book.base),
        people: clone(w.book.people),
        first: w.book.first ?? null,
        at: now(),
      };
    },
    async market(): Promise<MarketBoard> {
      await wait();
      const w = world();
      settle(w);
      const board: MarketBoard["board"] = {};
      for (const o of w.others) {
        const rows = (board[o.key] ??= []);
        const row = rows.find((r) => r.step === o.step);
        if (row) row.qty += o.left;
        else rows.push({ step: o.step, price: o.price, qty: o.left });
      }
      for (const rows of Object.values(board)) rows.sort((a, b) => a.step - b.step);
      return { board, at: now() };
    },
    act: (body) => receive(opOf(), (w, me, got) => doAct(w, me, body, got)),
    trade: (body) => receive(opOf(), (w, me, got) => doTrade(w, me, body, got)),
    /* キャラクターを持っている人（既定）は、住人名簿のはじめの1人の絵で歩く */
    async character() {
      await wait();
      if (!hasChar() || !world().signedIn) return null;
      const { RESIDENTS } = await import("@/content/residents");
      /* `?walkas=<絵>` で別の住人の絵になる（2つのタブで、ほかの人が歩いて見えるかを確かめる。`walkers.ts`） */
      const as = new URLSearchParams(window.location.search).get("walkas");
      if (as && RESIDENTS.some((r) => r.icon === as)) return as;
      return RESIDENTS.find((r) => r.icon)?.icon ?? null;
    },
    signIn() {
      world().signedIn = true;
    },
    signedIn: () => world().signedIn,
  };
  if (typeof window !== "undefined") {
    (window as unknown as { __gameMock?: unknown }).__gameMock = {
      /** 見本の時計を進める（分） */
      advance(min: number) {
        world().offset += min * MIN;
      },
      state: () => clone(world().me),
      tiers: ERRAND_TIERS.map((t) => t.id),
      /*
       * 確かめる道具が、持ち物とお金を口の外から動かす（メニューの赤い点と +N を見るため）。
       * 動かしたあとは `__gameScene.reload()` で読み直す（本物の口と同じく、読んだときに画面へ届く）
       */
      give(key: string, n: number) {
        const me = world().me;
        if (me && isItemKey(key)) give(me, key, n);
      },
      coins(n: number) {
        const me = world().me;
        if (me) me.coins = Math.max(0, me.coins + n);
      },
      jewels(n: number) {
        const me = world().me;
        if (me) me.jewels.n = Math.max(0, me.jewels.n + n);
      },
      /** 趣味の経験値を足す（レベルで増えるものを見るため。`hobby` は `HOBBIES` の id） */
      xp(hobby: HobbyId, n: number) {
        const me = world().me;
        if (me && hobby in me.xp) me.xp[hobby] = Math.max(0, me.xp[hobby] + n);
      },
      /** 口へ1つ送る（案内の一周を、板を押さずに進めるため）。送ったあとは `__gameScene.reload()` で読み直す */
      act: (body: ActBody) => receive(opOf(), (w, me, got) => doAct(w, me, body, got)),
      /*
       * 会話の札に出してよい名前の見本（icon → 名前）。本物は `useResidentShow`（本人が決めた人だけ）。
       * モックサーバーのときだけ遊ぶ層が読む（`PlayLayer.tsx` の nameOf）
       */
      names(map: Record<string, string>) {
        (window as unknown as { __gameNames?: Record<string, string> }).__gameNames = { ...map };
      },
    };
  }
  return api;
}
