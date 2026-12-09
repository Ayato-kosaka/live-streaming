/**
 * **口の見本。** `?gamemock=1` のときだけ、本物の口（`/island-api/game/*`）の代わりに答える。
 * 開くのは手元の配り（127.0.0.1・localhost）だけ（`local.ts`）。本番の面では、付けても本物の口のまま。
 * 見本で進めた案内・見た工事は、本物の島と別の鍵に残す（`local.ts` の `storeKey`）。
 *
 * 遊ぶ層の一周（料理・おつかい・レシピ・市場・図鑑）を、口ができる前に・この箱の中で
 * 確かめるためのもの。**決まりは `content/game.ts` の関数をそのまま使う**（写しを持たない）ので、
 * 持ち帰り・値段・熟練・開きは本物と同じ式で決まる。断る理由（`Why`）も本物と同じ言葉を返す。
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
 *
 * 本物の口と同じく、はじめてのくらしには、はじめのジュエルを1度だけ配る（0051 決定5）。
 * `me.character` は本物と同じく `me()`（`GET /game/me`）の答えにだけ付ける。
 *
 * 時計を進める道（`window.__gameMock.advance(分)`）は、長いおつかいや調理を
 * 待たずに確かめるため。**見本の時計だけが進む**（本物の口には無い）。
 * `give`・`coins`・`jewels`・`names` は、メニューの赤い点・+N・会話の名前の札を確かめるための道。
 */

import type { GameApi, MarketBody, ActBody, MeResult } from "./api";
import {
  ORDERS,
  buildingPlots,
  dailyOrders,
  tutorialSkip,
  orderKey,
  DISH_CAP,
  ERRAND_TIERS,
  GAME_ISLAND,
  GAME_RECIPES,
  MARKET,
  PLOTS,
  SKIP,
  STALL,
  stallPrice,
  STARTER,
  STOVES,
  FARM,
  FIELDS,
  WEAR_DEFAULT,
  WEAR_RANGE,
  cookMinutes,
  cropMinutes,
  deliverRoom,
  dishKey,
  errandHaul,
  findErrand,
  findRecipe,
  findCrop,
  fertilizerPrice,
  harvestYield,
  isBuilt,
  isItemKey,
  plotOrder,
  questBase,
  PLACED_KEY,
  isOpen,
  jewelsToFinish,
  marketFee,
  materialKey,
  priceSteps,
  recipePrice,
  recipeUnlocked,
  shelfAdds,
  type ActResult,
  type IslandState,
  type ItemKey,
  type Listing,
  type MarketBoard,
  type Me,
  type Why,
  PETS,
  findPet,
  findRare,
  rareFor,
  rareRoll,
} from "@/content/game";

const SEED = 20261208;
const MIN = 60_000;
const DAY = 86_400_000;
/** 見本で建っている名所（オーナーが名指しした銅像の橋とスケート場のクリスマスマーケット、注記どおりのピラミッドの白い大階段） */
const MOCK_BUILT = ["white-stairs", "statue-bridge", "xmas-market-big"];

type Other = { id: string; key: ItemKey; price: number; step: number; left: number; createdAt: number };

type World = {
  offset: number;
  signedIn: boolean;
  me: Me | null;
  drawn: number;
  errands: number;
  /** 島ぜんぶの受け取った料理（自分以外の人のぶんを少し入れてある） */
  cooks: Record<string, number>;
  /** 島ぜんぶの受け取ったおつかい（長さごと。建設クエストの条件。自分以外の人のぶんを少し入れてある） */
  islandErrands: Record<string, number>;
  /** 予定地 → 料理 → 届けた皿数（建設クエストの料理の条件。自分以外の人のぶんを少し入れてある） */
  delivered: Record<string, Record<string, number>>;
  /** 予定地 → 置かれたときの数（見本は建った3軒と工事中の3軒だけ。ほかは建つ前） */
  base: Record<string, Record<string, number>>;
  opened: Record<string, number>;
  /** 島ぜんぶの収穫した回数（作物ごと。畑の区画の条件。自分以外の人のぶんを少し入れてある） */
  harvests: Record<string, number>;
  /** 自分の収穫の回数（豊作のくじの何回目） */
  farmN: number;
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

function world(): World {
  if (W) return W;
  const t = Date.now();
  /* 島には自分のほかにも遊んでいる人がいる、という見本。かまどが3口開いている。
     名所は、オーナーが最初に見る画面で3つの姿が並ぶようにする（第3周・配信の高「見本で1軒も建たない」）:
     建った（ピラミッドの白い大階段・銅像の橋・スケート場のクリスマスマーケット）・工事中（置く順の次の3軒。半分ほど届いている）・
     建つ前（残り。島には出ず、建物図鑑で「まだ」の影絵） */
  const cooks: Record<string, number> = {
    "hottarakashi-bread": 3,
    "assassins-pasta": 25,
    "choco-cheesecake": 16,
    "tavce-gravce": 4,
  };
  /* 大の4回まで終えている（スケート場のクリスマスマーケットの条件が大を持つ）。長いおつかいは短い条件へ回る */
  const islandErrands: Record<string, number> = { s: 12, m: 7, l: 4 };
  const delivered: Record<string, Record<string, number>> = {};
  const building = plotOrder()
    .filter((p) => !MOCK_BUILT.includes(p.id))
    .slice(0, 3)
    .map((p) => p.id);
  for (const p of PLOTS) {
    delivered[p.id] = {};
    const share = MOCK_BUILT.includes(p.id) ? 1 : building.includes(p.id) ? 0.5 : 0;
    for (const n of p.needs) if (n.kind === "dish") delivered[p.id][n.slug] = Math.floor(n.count * share);
  }
  /* 置かれたときの数は全部 0（島の累計で数える。人数の係数は下の端）。置いた時刻は、建ったものほど前 */
  const base: Record<string, Record<string, number>> = {};
  [...MOCK_BUILT, ...building].forEach((id, i, all) => {
    const p = PLOTS.find((q) => q.id === id);
    if (p) base[id] = { ...questBase(p, { errands: {} }), [PLACED_KEY]: t - (all.length - i) * DAY };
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
    cooks,
    islandErrands,
    delivered,
    base,
    opened: {},
    /* 畑は3枚開いている（ほかの人も育てている、という見本） */
    harvests: { flour: 24, tomato: 10, onion: 8 },
    farmN: 0,
    others,
    ops: new Map(),
    nextId: 1,
    adTickets: new Map(),
  };
  noteOpen(W);
  return W;
}

/* 見本の控え（`base`）は数を 0 で持つので、島の累計で数える。口は置かれてからの数で数える（G-35） */
function noteOpen(w: World) {
  for (const u of STOVES) if (!(u.id in w.opened) && isOpen(u, w.cooks)) w.opened[u.id] = now();
  for (const u of FIELDS) if (!(u.id in w.opened) && isOpen(u, w.harvests)) w.opened[u.id] = now();
  for (const p of PLOTS) {
    if (!(p.id in w.opened) && isBuilt(p, { errands: w.islandErrands, delivered: w.delivered, base: w.base })) w.opened[p.id] = now();
  }
  /* 建ったら、置く順の次を工事中にする（口の nextPlot と同じく、建設中は3軒まで。見本は日を待たない） */
  const building = PLOTS.filter((p) => w.base[p.id] && !(p.id in w.opened)).length;
  if (building < 3) {
    const nx = plotOrder().find((p) => !w.base[p.id]);
    if (nx) w.base[nx.id] = { ...questBase(nx, { errands: w.islandErrands, delivered: w.delivered }), [PLACED_KEY]: now() };
  }
}

function newMe(w: World): Me {
  const starter = GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug);
  return {
    island: GAME_ISLAND,
    /* `rich` はペット屋を見るための手元（いちばん高い1匹まで買える） */
    coins: flags.has("rich") ? 60000 : STARTER.coins,
    bag: { ...STARTER.bag },
    recipes: starter,
    shelf: [],
    seen: starter,
    cooked: {},
    errand: null,
    stoves: Object.fromEntries(STOVES.filter((s) => isOpen(s, w.cooks)).map((s) => [s.id, null])),
    farm: (() => {
      const f: Me["farm"] = Object.fromEntries(FIELDS.filter((u) => isOpen(u, w.harvests)).map((u) => [u.id, null]));
      /*
       * `farm` は島の畑の育ちを撮るための見本（決定の記録 0066 段9）: 門に近い区画から、実る・育つ・植えた を1つずつ。
       * 2つ目は肥料つき（光の粒）。見本の時計で進むので、待てば「育つ（作物が分かる）」の段も見られる
       */
      if (flags.has("farm")) {
        const t = now();
        const ids = Object.keys(f);
        const plant = (i: number, crop: "tomato" | "flour" | "onion", done: number, fert: boolean) => {
          if (!ids[i]) return;
          const span = cropMinutes(crop) * MIN;
          const startedAt = Math.round(t - span * done);
          f[ids[i]] = { crop, fert, startedAt, endsAt: startedAt + span };
        };
        plant(0, "tomato", 1.2, false);
        plant(1, "flour", 0.5, true);
        plant(2, "onion", 0.1, false);
      }
      return f;
    })(),
    fert: 0,
    wear: { ...WEAR_DEFAULT, pet: flags.has("pet") ? PETS[0].id : null },
    /* `pet` は1匹目を連れている人、`rares` はめずらしい品を3つとも持っている人（着せ替えを見るため） */
    pets: flags.has("pet") ? [PETS[0].id] : [],
    rares: flags.has("rares") ? { gear: 1, "strawberry-yogurt": 1, "dragon-shaver": 1 } : {},
    /* はじめのジュエル。期限はほかのジュエルと同じ（付いた日から `SKIP.jewelDays`） */
    jewels: (() => {
      const n = SKIP.starterJewels + (flags.has("jewels") ? 6 : 0);
      return n > 0
        ? { n, nextExpiry: now() + SKIP.jewelDays * 86400_000, debt: 0, starter: SKIP.starterJewels }
        : { n: 0, nextExpiry: null, debt: 0, starter: 0 };
    })(),
    ads: { left: SKIP.adPerDay, perDay: SKIP.adPerDay, enabled: flags.has("ads") },
    /* 売店（6-2）。見本は日をまたがない */
    stall: { left: STALL.perDay, perDay: STALL.perDay },
    /* 見本は日をまたがない。板は最初の1品のレシピから（口と同じ `dailyOrders`） */
    orders: {
      day: "mock",
      list: dailyOrders(1, "mock", GAME_RECIPES.filter((r) => r.starter).map((r) => r.slug)).map((o) => ({ ...o, done: false })),
      left: ORDERS.perDay,
      perDay: ORDERS.perDay,
    },
    tutorial: { cook: true, errand: true },
    listings: [],
    now: now(),
    rev: 1,
  };
}

/** 読むたびに、時間で起きること（ほかの人の買い・売れ残りの戻り）を進める */
function settle(w: World) {
  const me = w.me;
  if (!me) return;
  const t = now();
  for (const id of STOVES.map((s) => s.id)) if (isOpen(STOVES.find((s) => s.id === id)!, w.cooks) && !(id in me.stoves)) me.stoves[id] = null;
  for (const f of FIELDS) if (isOpen(f, w.harvests) && !(f.id in me.farm)) me.farm[f.id] = null;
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
  me.now = t;
}

/** 建設中の予定地（口の `building` と同じ: 置かれていて、まだ建っていないもの） */
const building = (w: World) => buildingPlots({ base: w.base, open: w.opened });

function give(me: Me, key: ItemKey, n: number) {
  me.bag[key] = (me.bag[key] ?? 0) + n;
  if (me.bag[key] <= 0) delete me.bag[key];
}

const no = (why: Why, me?: Me): ActResult => ({ ok: false, why, ...(me ? { me: clone(me) } : {}) });

function doAct(w: World, me: Me, a: ActBody): ActResult {
  const t = now();
  switch (a.type) {
    case "errand.start": {
      if (me.errand) return no("busy", me);
      const tier = findErrand(a.tier);
      if (!tier) return no("bad-request", me);
      me.errand = { tier: tier.id, startedAt: t, endsAt: t + tier.minutes * MIN };
      return { ok: true, me: clone(me) };
    }
    case "errand.collect": {
      if (!me.errand) return no("gone", me);
      if (me.errand.endsAt > t) return no("not-done", me);
      const haul = errandHaul(SEED, w.drawn, w.errands, me.errand.tier);
      w.drawn += haul.cards.length;
      w.errands += 1;
      w.islandErrands[me.errand.tier] = (w.islandErrands[me.errand.tier] ?? 0) + 1;
      noteOpen(w);
      for (const c of haul.cards) give(me, materialKey(c), 1);
      me.coins += haul.coins;
      /* 口と同じ引き（見本は `rare` の旗で必ず出す） */
      const roll = flags.has("rare") ? 0 : rareRoll(SEED, w.errands - 1, me.errand.tier);
      const rare = roll === null ? null : rareFor(roll, me.rares);
      if (rare) me.rares[rare.id] = (me.rares[rare.id] ?? 0) + 1;
      me.errand = null;
      me.tutorial.errand = false;
      return { ok: true, me: clone(me), got: { cards: haul.cards, coins: haul.coins, ...(rare ? { rare: rare.id } : {}) } };
    }
    case "cook.start": {
      if (!(a.stove in me.stoves)) return no("stove-closed", me);
      if (me.stoves[a.stove]) return no("busy", me);
      const r = findRecipe(a.slug);
      if (!r) return no("bad-request", me);
      if (!me.recipes.includes(r.slug)) return no("no-recipe", me);
      /* 料理ごとに持てる数（6-1。口と同じ）: かまどの中の同じ料理も数える */
      const cooking = Object.values(me.stoves).filter((j) => j && j.slug === r.slug).length;
      if ((me.bag[dishKey(r.slug)] ?? 0) + cooking >= DISH_CAP) return no("full", me);
      for (const [m, n] of Object.entries(r.uses)) if ((me.bag[`m:${m}`] ?? 0) < (n ?? 0)) return no("no-material", me);
      for (const [d, n] of Object.entries(r.dishes ?? {})) if ((me.bag[dishKey(d)] ?? 0) < n) return no("no-material", me);
      for (const [m, n] of Object.entries(r.uses)) give(me, `m:${m}`, -(n ?? 0));
      for (const [d, n] of Object.entries(r.dishes ?? {})) give(me, dishKey(d), -n);
      me.stoves[a.stove] = { slug: r.slug, startedAt: t, endsAt: t + cookMinutes(r.slug, me.cooked[r.slug] ?? 0) * MIN };
      return { ok: true, me: clone(me) };
    }
    case "cook.collect": {
      const job = me.stoves[a.stove];
      if (!job) return no("gone", me);
      if (job.endsAt > t) return no("not-done", me);
      give(me, dishKey(job.slug), 1);
      me.cooked[job.slug] = (me.cooked[job.slug] ?? 0) + 1;
      if (!me.seen.includes(job.slug)) me.seen.push(job.slug);
      /* 口と同じく、いま並んだレシピを控える（あとで料理が足されても閉じない） */
      me.shelf.push(...shelfAdds(me.cooked, me.recipes, me.shelf, building(w)));
      w.cooks[job.slug] = (w.cooks[job.slug] ?? 0) + 1;
      noteOpen(w);
      me.stoves[a.stove] = null;
      me.tutorial.cook = false;
      return { ok: true, me: clone(me), got: { dishes: [job.slug] } };
    }
    case "farm.plant": {
      if (!(a.field in me.farm)) return no("field-closed", me);
      if (me.farm[a.field]) return no("busy", me);
      if (!findCrop(a.crop)) return no("bad-request", me);
      if ((me.bag[materialKey(a.crop)] ?? 0) < 1) return no("no-material", me);
      if (a.fert && me.fert < 1) return no("no-material", me);
      give(me, materialKey(a.crop), -1);
      if (a.fert) me.fert -= 1;
      me.farm[a.field] = { crop: a.crop, fert: !!a.fert, startedAt: t, endsAt: t + cropMinutes(a.crop) * MIN };
      return { ok: true, me: clone(me) };
    }
    case "farm.harvest": {
      const job = me.farm[a.field];
      if (!job) return no("gone", me);
      if (job.endsAt > t) return no("not-done", me);
      const n = harvestYield(SEED, w.farmN, job.fert);
      w.farmN += 1;
      give(me, materialKey(job.crop), n);
      w.harvests[job.crop] = (w.harvests[job.crop] ?? 0) + 1;
      noteOpen(w);
      me.farm[a.field] = null;
      return { ok: true, me: clone(me), got: { cards: Array(n).fill(job.crop), crop: job.crop, bumper: n > FARM.yield } };
    }
    case "fert.buy": {
      if (!Number.isInteger(a.n) || a.n < 1 || a.n > FARM.fertilizer.maxBuy) return no("bad-request", me);
      if (me.fert + a.n > FARM.fertilizer.maxHold) return no("limit", me);
      const cost = fertilizerPrice() * a.n;
      if (me.coins < cost) return no("coins", me);
      me.coins -= cost;
      me.fert += a.n;
      return { ok: true, me: clone(me), got: { spent: cost } };
    }
    case "stall.buy": {
      /* 売店（6-2）: 素材だけ・めやすの値段・1日 `STALL.perDay` 個まで（口と同じ） */
      if (!a.key.startsWith("m:") || !Number.isInteger(a.n) || a.n < 1 || a.n > STALL.perDay) return no("bad-request", me);
      if (a.n > me.stall.left) return no("limit", me);
      const cost = stallPrice(a.key) * a.n;
      if (me.coins < cost) return no("coins", me);
      me.coins -= cost;
      give(me, a.key, a.n);
      me.stall.left -= a.n;
      return { ok: true, me: clone(me), got: { spent: cost } };
    }
    case "recipe.buy": {
      const r = findRecipe(a.slug);
      if (!r || r.starter) return no("bad-request", me);
      if (me.recipes.includes(r.slug)) return no("bad-request", me);
      /* 口と同じく、建設中の予定地の条件の料理は関所なしで並ぶ（5-3。画面の ShopSheet とも同じ見方） */
      if (!recipeUnlocked(r.slug, me.cooked, me.shelf, building(w))) return no("locked", me);
      const price = recipePrice(r.slug);
      if (me.coins < price) return no("coins", me);
      me.coins -= price;
      me.recipes.push(r.slug);
      me.shelf = me.shelf.filter((x) => x !== r.slug);
      if (!me.seen.includes(r.slug)) me.seen.push(r.slug);
      return { ok: true, me: clone(me), got: { spent: price } };
    }
    case "deliver": {
      /* 口と同じ: 置かれていて建っていない予定地の、条件に在る料理だけ。足りなければ断り、残りより多ければ残りの分だけ */
      const plot = PLOTS.find((p) => p.id === a.plot);
      if (!plot || !plot.needs.some((n) => n.kind === "dish" && n.slug === a.slug)) return no("bad-request", me);
      if (!(Number.isInteger(a.n) && a.n >= 1)) return no("bad-request", me);
      if (plot.id in w.opened) return no("gone", me);
      if ((me.bag[dishKey(a.slug)] ?? 0) < a.n) return no("no-material", me);
      const room = deliverRoom(plot, a.slug, { errands: w.islandErrands, delivered: w.delivered, base: w.base });
      if (room <= 0) return no("gone", me);
      const n = Math.min(a.n, room);
      give(me, dishKey(a.slug), -n);
      const d = (w.delivered[plot.id] ??= {});
      d[a.slug] = (d[a.slug] ?? 0) + n;
      noteOpen(w);
      return { ok: true, me: clone(me), got: { delivered: n } };
    }
    case "order": {
      /* 口と同じ: きょうの板の i 枚目。納めた・料理が違うは gone、1日の枚数まで、皿が足りなければ断る */
      const o = me.orders.list[a.i];
      if (!o || o.slug !== a.slug || o.done) return no("gone", me);
      if (me.orders.left <= 0) return no("limit", me);
      /* 料理の注文は皿、作物の注文（6-20）は作物を納める */
      if ((me.bag[orderKey(o)] ?? 0) < o.n) return no("no-material", me);
      give(me, orderKey(o), -o.n);
      me.coins += o.coins;
      o.done = true;
      me.orders = { ...me.orders, left: me.orders.left - 1 };
      return { ok: true, me: clone(me), got: { filled: o.n, coins: o.coins } };
    }
    case "skip": {
      const job = a.job === "errand" ? me.errand : me.stoves[a.job];
      if (!job) return no("gone", me);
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
      return { ok: true, me: clone(me) };
    }
    case "tutorial.end": {
      /* 口と同じ（運営の決定 6-5）: はじめのジュエルが残っていれば `tutorialSkip` の用事を終わらせ、残りは0にそろえる */
      if (!(me.jewels.starter > 0)) return { ok: true, me: clone(me) };
      const s = tutorialSkip(me, t);
      const job = !s ? null : s.job === "errand" ? me.errand : me.stoves[s.job];
      if (job) job.endsAt = t;
      me.jewels.n = Math.max(0, me.jewels.n - me.jewels.starter);
      me.jewels.starter = 0;
      if (me.jewels.n === 0) me.jewels.nextExpiry = null;
      return { ok: true, me: clone(me) };
    }
    case "ad.ticket": {
      if (!me.ads.enabled) return no("ad-off", me);
      if (me.ads.left <= 0) return no("ad-limit", me);
      me.ads.left -= 1;
      const ticket = `ad${w.nextId++}`;
      w.adTickets.set(ticket, Date.now());
      return { ok: true, me: clone(me), got: { ticket } };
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
      me.wear = { dish: v.dish, x: v.x, y: v.y, s: v.s, pet };
      return { ok: true, me: clone(me) };
    }
    case "pet.buy": {
      const p = findPet(a.pet);
      if (!p) return no("bad-request", me);
      if (!hasChar()) return no("no-character", me);
      if (me.pets.includes(p.id)) return no("owned", me);
      if (me.coins < p.price) return no("coins", me);
      me.coins -= p.price;
      me.pets.push(p.id);
      return { ok: true, me: clone(me), got: { pet: p.id } };
    }
  }
  return no("bad-request", me);
}

function doTrade(w: World, me: Me, a: MarketBody): ActResult {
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
      let got = 0;
      let spent = 0;
      for (const o of pool) {
        if (got >= a.qty) break;
        const n = Math.min(a.qty - got, o.left, Math.floor((me.coins - spent) / o.price));
        if (n <= 0) break;
        o.left -= n;
        got += n;
        spent += n * o.price;
      }
      if (!got) return no("coins", me);
      me.coins -= spent;
      give(me, a.key, got);
      if (a.key.startsWith("d:")) {
        const slug = a.key.slice(2);
        if (!me.seen.includes(slug)) me.seen.push(slug);
      }
      w.others = w.others.filter((o) => o.left > 0);
      return { ok: true, me: clone(me), got: { bought: got, spent } };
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
      return { ok: true, me: clone(me), got: { coins: sum } };
    }
  }
  return no("bad-request", me);
}

/** 押した操作を受ける。**同じ番号の2度目は、前の答えをそのまま返す**（G-92） */
async function receive(op: string, run: (w: World, me: Me) => ActResult): Promise<ActResult> {
  await wait();
  const w = world();
  if (!w.signedIn) return { ok: false, why: "signin" };
  const done = w.ops.get(op);
  if (done) return clone(done);
  if (!w.me) w.me = newMe(w);
  settle(w);
  const res = run(w, w.me);
  if (res.ok) {
    w.me.rev += 1;
    w.me.now = now();
    res.me = clone(w.me);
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
      noteOpen(w);
      return {
        island: GAME_ISLAND,
        cooks: clone(w.cooks),
        errands: clone(w.islandErrands),
        harvests: clone(w.harvests),
        delivered: clone(w.delivered),
        base: clone(w.base),
        open: clone(w.opened),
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
    act: (body) => receive(opOf(), (w, me) => doAct(w, me, body)),
    trade: (body) => receive(opOf(), (w, me) => doTrade(w, me, body)),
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
      /** 口へ1つ送る（案内の一周を、板を押さずに進めるため）。送ったあとは `__gameScene.reload()` で読み直す */
      act: (body: ActBody) => receive(opOf(), (w, me) => doAct(w, me, body)),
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
