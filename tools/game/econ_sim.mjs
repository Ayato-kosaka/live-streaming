/**
 * **島のくらし（第2版）の経済と習熟度を、何十日ぶんも回して確かめる試算。**（決定の記録 0068。第1版の星・注文・届けるに
 * 掛かる試算と、畑だけの試算 `farm_sim.mjs` は、ここに畳んで外した）
 *
 *   node --no-warnings tools/game/econ_sim.mjs                 # 全部の筋書きを種 20 個で回し、帯の表を出す
 *   node --no-warnings tools/game/econ_sim.mjs --json          # 同じものを JSON で
 *   node --no-warnings tools/game/econ_sim.mjs solo            # 1つの筋書きだけ（種 20 個）
 *   node --no-warnings tools/game/econ_sim.mjs real --seeds 5  # 種の数を変える
 *
 * 終了コード 0=決まり（G-63）を1つも破らず、回した筋書きで測れる帯（G-116・G-122・G-124 と G-64 の残る行）にも全部入った /
 * 1=決まりを破った、または帯の外れがある（どれが・何が、を出す）/ 2=回せなかった（無い筋書き）。
 *
 * ## 何を回すか
 *
 * 決まりは `site/content/game.ts` を**そのまま**読む（写しを持たない）。島の共同クエスト（名所・施設）は口と同じ
 * `stepIsland` で進める。1人ひとりは「いつ島を開くか」の型（毎日2回・こまめ・30分おき・広告・投げ銭・はじめて・園芸だけ・
 * 冒険だけ）を持ち、開いたときに口と同じ順で動く: 受け取る（おつかい・かまど・畑）→ 病院 → 買う（ペット・レシピ・種の袋）→
 * ペットにご飯 → 作る・植える・おつかいに出す → 時短（はじめのジュエル・広告・投げ銭のジュエル）→ 余りを売店に売る・市場に出す →
 * ペットと歩く。
 *
 * - **作るもの**: 持っているレシピのうち材料のそろうもので、次に開くまでの待ちあたりの経験値がいちばん多いもの。
 *   やり込む人（`builds`）は、進んでいる共同クエストに名前の出ている料理・冒険の長さ・作物を先に選ぶ（ほかの人は開いた回の半分）
 * - **おつかい**: 行ける長さのうち、次に開く時刻までの待ちあたりの持ち帰りがいちばん多いもの
 * - **売る**: 持っているレシピを開いたかまどの数の2回ぶん作れる材料と、料理2皿ずつを残し、残りを買い取りの高い順に売店へ
 *   （1日の上限まで）。上限のあとは市場に出す（めやすの段）。材料が足りないときは市場のいちばん安い出品から、無ければ売店で買う
 * - **ペット**（G-99・G-125〜G-127）: 手持ちが「いちばん安い持っていない子の値段＋次のレシピの値段」に届いたら、レシピより先に迎える
 *   （はじめての人は迎えない）。開くたびに型の `walkSec` 秒ぶん連れて歩き、満腹度が `PET.feedAt` 以下なら作ったことのある料理をあげる
 *
 * ## 何を確かめるか
 *
 * - **決まり（G-63。破ったら 1）**: コイン・素材・料理が帳簿と1つもずれない／残高・持ち物が負にならない／市場の値段が段の中／
 *   ひとりのおつかいの持ち帰りが「休まず回した上限」を超えない／何も持たずに始めた人も、おつかいだけで最初の料理まで行ける
 * - **帯**（`BANDS`。種を `SEEDS` 個変えて、中央値と悪い側の1割の点で判定する。運営の決定 6-24 と同じ）:
 *   習熟度（G-116）・島クエストと名所（G-122）・コイン（G-124）・G-64 の残る行（素材の比・名所の日数・はじめのジュエル・ペット屋）
 *
 * 帯の判定は `judge()`、表は `toMarkdown()`。`site/selftest/game_rules_selftest.mjs` が対照つきで回す。
 */

import * as G from "../../site/content/game.ts";

const DAY = 1440;
const MS = 60_000;
const DAY_MS = DAY * MS;

/* ------------------------------------------------------------ 種つきの乱数 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const every = (from, to, step) => {
  const out = [];
  for (let m = from; m <= to; m += step) out.push(m);
  return out;
};

/* ------------------------------------------------------------ 遊ぶ人の型 */

const FIVE = [7 * 60, 12 * 60 + 15, 17 * 60, 20 * 60, 23 * 60];
const THREE = [9 * 60, 13 * 60, 22 * 60];

/**
 * 型。`checkins` は1日の中で島を開く時刻（分）、`miss` はその回を開かない確率。`walkSec` は開いた1回に近景で歩く秒（ペットの満腹度）。
 * `ads` は1日に見る広告の回数、`jewelsPerMonth` は月に付くジュエル（投げ銭 ¥100 ごとに1つ）。`builds` はやり込む人
 * （共同クエストの中身を毎回見て合わせる）。`only` は1つの趣味だけ（園芸だけ・冒険だけ。G-124 の比）。
 * `quitDay` の日にやめる。`tutorial` は案内の動き（`jewel` ジュエルですすめる・`wait-bread` パンが焼けるのを待つ・`medium` 中の冒険を選ぶ）
 */
export const TYPES = {
  beginner: { label: "はじめて（3日でやめる）", checkins: THREE, miss: 0.2, quitDay: 3, walkSec: 60, tutorial: "jewel", noPets: true },
  waitBread: { label: "はじめて（パンが焼けるのを待つ）", checkins: THREE, miss: 0.2, quitDay: 3, walkSec: 60, tutorial: "wait-bread", noPets: true },
  pickMedium: { label: "はじめて（案内で中の冒険を選ぶ）", checkins: THREE, miss: 0.2, quitDay: 3, walkSec: 60, tutorial: "medium", noPets: true },
  casual: { label: "毎日2回だけ", checkins: [8 * 60, 21 * 60 + 30], miss: 0.15, walkSec: 120 },
  daily: { label: "毎日こまめ（5回）", checkins: FIVE, miss: 0.1, walkSec: 90, builds: true },
  master: { label: "料理をきわめる（5回）", checkins: FIVE, miss: 0.1, walkSec: 90 },
  hardcore: { label: "30分おき（9〜23時）", checkins: every(9 * 60, 23 * 60, 30), miss: 0.05, walkSec: 30, builds: true },
  ads: { label: "こまめ＋広告4回", checkins: FIVE, miss: 0.1, walkSec: 90, ads: 4, builds: true },
  jewel: { label: "こまめ＋月¥10,000の投げ銭", checkins: FIVE, miss: 0.1, walkSec: 90, jewelsPerMonth: 100, builds: true },
  farmer: { label: "園芸だけ（5回）", checkins: FIVE, miss: 0.1, walkSec: 90, only: "farm", noPets: true },
  adventurer: { label: "冒険だけ（5回）", checkins: FIVE, miss: 0.1, walkSec: 90, only: "errand", noPets: true },
  empty: { label: "何も持たずに始める（毎日2回）", checkins: [8 * 60, 21 * 60 + 30], miss: 0, walkSec: 60, empty: true, noPets: true },
};

/** やり込む人でない人が、開いた回に共同クエストの中身を見る割合 */
export const QUEST_LOOK = 0.5;

/**
 * **本番の実測**（2026-12-08。決定の記録 0054。取り方は `docs/island-game.md` G-62）。数だけを持つ。
 * - `loggedIn`: 島にログインしたことのある人（`islandUsers` の件数）。いまの島はここからあやとを除いた6人
 * - `regulars`: 章の配信のチャットに4本に1本以上来た人の数（名前は持たない）
 * - `buildingsTenths`: バルカン章の10週で、建物の候補が立った街歩きの回（1回に1軒）23本の、1週あたりの10倍
 */
export const REAL = { loggedIn: 7, regulars: 25, buildingsTenths: 23 };

/** 型の組（人数）。いまの島は6人（REAL.loggedIn − 1）、常連の島は25人、40人の島はその割合を伸ばしたもの */
export const MIXES = {
  real: { casual: 2, daily: 2, master: 1, beginner: 1 },
  regular: { beginner: 6, casual: 8, daily: 5, hardcore: 2, master: 1, ads: 1, jewel: 2 },
  big: { beginner: 10, casual: 13, daily: 8, hardcore: 3, master: 2, ads: 2, jewel: 2 },
  solo: { casual: 1 },
  small3: { daily: 1, casual: 2 },
  casual3: { casual: 3 },
  casual2: { casual: 2 },
  casual1: { casual: 1 },
  farm: { farmer: 3, adventurer: 3, daily: 3 },
  newbies: { beginner: 4, waitBread: 3, pickMedium: 3 },
  empty: { empty: 1 },
};

/**
 * 筋書き。`days` は回す日数、`weekly` は毎週の増え（街歩き1回につき1軒の名所。G-67。中身は表 G-118 の行を順に写す）。
 */
export const SCENARIOS = {
  real: { label: "いまの島（6人・毎週の増えつき）", mix: "real", days: 250, weekly: true },
  regular: { label: "常連の島（25人・毎週の増えつき）", mix: "regular", days: 120, weekly: true },
  big: { label: "40人の島（毎週の増えつき）", mix: "big", days: 60, weekly: true },
  solo: { label: "島に1人（毎日2回）", mix: "solo", days: 14 },
  small3: { label: "3人の島（毎週の増えつき）", mix: "small3", days: 120, weekly: true },
  casual3: { label: "1日2回の人だけの3人の島（毎週の増えつき）", mix: "casual3", days: 120, weekly: true },
  casual2: { label: "1日2回の人だけの2人の島（毎週の増えつき）", mix: "casual2", days: 120, weekly: true },
  casual1: { label: "1日2回の人だけの1人の島（毎週の増えつき）", mix: "casual1", days: 120, weekly: true },
  farm: { label: "園芸だけ・冒険だけ・こまめが3人ずつの島（8週）", mix: "farm", days: 56 },
  newbies: { label: "はじめての10人（案内の動きが違う）", mix: "newbies", days: 3 },
  empty: { label: "何も持たずに始めた1人", mix: "empty", days: 30 },
};

/** 判定に使う種の数（中央値と悪い側の1割の点。運営の決定 6-24） */
export const SEEDS = 20;
export const seedList = (n = SEEDS) => Array.from({ length: n }, (_, i) => (20261209 + i * 7919) >>> 0);

/** 定常（13週目から） */
export const STEADY_FROM = 91;
/** 経験値と素材の比を測る日 */
export const XP_DAY = 90;

/** 案内の1段にかかる秒（押す・読む）。案内で最初の料理まで: かまどを押す・料理を選ぶ・材料を入れる・ジュエルですすめる・受け取る */
export const TUTORIAL_STEP_SEC = 20;
export const TUTORIAL_STEPS = ["かまどを押す", "料理を選ぶ", "材料を入れる", "ジュエルですすめる", "受け取る"];

export const perWeek = (tenths, week) => Math.floor((tenths * week) / 10) - Math.floor((tenths * (week - 1)) / 10);

const STARTER_DISH = G.GAME_RECIPES.find((r) => r.starter).slug;

/**
 * 回すあいだは動かない値（並び・値段・時間）の控え。決まりの数を変えて回し直すときのために、`simulate` のたびに作り直す
 */
let C = null;
function resetCache() {
  const lvs = (h) => Array.from({ length: G.findHobby(h).max + 1 }, (_, i) => i);
  const table = (ids, h, f) => Object.fromEntries(ids.map((id) => [id, lvs(h).map((lv) => (lv ? f(id, lv) : 0))]));
  const slugs = G.GAME_RECIPES.map((r) => r.slug);
  C = {
    order: G.recipeOrder(),
    crops: G.cropOrder(),
    sell: new Map(),
    stall: new Map(),
    cook: table(slugs, "cook", G.cookMinutes),
    errand: table(G.ERRAND_TIERS.map((t) => t.id), "errand", G.errandMinutes),
    grow: table(G.CROPS.map((c) => c.id), "farm", G.growMinutes),
    value: Object.fromEntries(slugs.map((s) => [s, G.dishValue(s)])),
    xp: Object.fromEntries(slugs.map((s) => [s, G.cookXp(s)])),
    uses: Object.fromEntries(slugs.map((s) => {
      const r = G.findRecipe(s);
      return [s, [...Object.entries(r.uses).map(([id, n]) => [G.materialKey(id), n]), ...Object.entries(r.dishes ?? {}).map(([d, n]) => [G.dishKey(d), n])]];
    })),
    recipePrice: Object.fromEntries(slugs.map((s) => [s, G.recipePrice(s)])),
    recipeLevel: Object.fromEntries(slugs.map((s) => [s, G.recipeLevel(s)])),
    cropLevel: Object.fromEntries(G.CROPS.map((c) => [c.id, G.cropLevel(c.id)])),
    seedPrice: Object.fromEntries(G.CROPS.map((c) => [c.id, G.seedPrice(c.id)])),
  };
}
const memo = (map, key, f) => {
  let v = map.get(key);
  if (v === undefined) map.set(key, (v = f()));
  return v;
};
const sellPrice = (k) => memo(C.sell, k, () => G.stallSellPrice(k));
const stallPrice = (k) => memo(C.stall, k, () => G.stallPrice(k));
const cookMin = (slug, lv) => C.cook[slug][lv];
const errandMin = (tier, lv) => C.errand[tier][lv];
const growMin = (crop, lv) => C.grow[crop][lv];
const HOBBY_IDS = G.HOBBIES.map((h) => h.id);
const maxOf = (id) => G.findHobby(id).max;

/* ------------------------------------------------------------ 案内（式だけで決まる） */

/**
 * 案内（G-86・G-50）: はじめの配りものと、はじめのジュエルだけで、最初の料理（ジュエルですすめる）と、いちばん短いおつかい（ジュエルで
 * すすめる）まで。最初の料理までの秒・払いきれたか・余り・案内のうちに Lv2 に届いた人の割合（山札の頭の札で決まるので、種ごとに数える）
 */
export function tutorial(seeds = seedList(200)) {
  const r = G.findRecipe(STARTER_DISH);
  const canCook = Object.entries(r.uses).every(([id, n]) => (G.STARTER.bag[G.materialKey(id)] ?? 0) >= n);
  const cookJ = G.jewelsToFinish(G.cookMinutes(STARTER_DISH, 1) * MS);
  const errJ = G.jewelsToFinish(G.errandMinutes(G.TUTORIAL_ERRAND.id, 1) * MS);
  let lv2 = 0;
  for (const seed of seeds) {
    const cook = G.cookXp(STARTER_DISH) + G.DISCOVERY_XP;
    const haul = G.errandHaul(seed, 0, 0, G.TUTORIAL_ERRAND.id, 0);
    const errand = G.errandXp(G.TUTORIAL_ERRAND.id) + new Set(haul.cards).size * G.DISCOVERY_XP;
    if (G.hobbyLevel("cook", cook) >= 2 || G.hobbyLevel("errand", errand) >= 2) lv2++;
  }
  return {
    canCook,
    firstDishSec: TUTORIAL_STEPS.length * TUTORIAL_STEP_SEC,
    paid: canCook && cookJ + errJ <= G.SKIP.starterJewels ? 1 : 0,
    left: G.SKIP.starterJewels - (cookJ + errJ),
    lv2Share: lv2 / seeds.length,
  };
}

/* ------------------------------------------------------------ 帳簿 */

function addTo(m, k, n) {
  m[k] = (m[k] ?? 0) + n;
  if (m[k] === 0) delete m[k];
}

/* ------------------------------------------------------------ 1人 */

function newPerson(w, id, type) {
  const T = TYPES[type];
  const p = {
    id,
    type,
    T,
    seed: (w.seed ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0,
    quit: false,
    coins: 0,
    bag: {},
    xp: { errand: 0, farm: 0, cook: 0, pet: 0 },
    dex: new Set(),
    recipes: new Set([STARTER_DISH]),
    seeds: new Set(G.starterSeeds()),
    pets: [],
    pet: null,
    petState: {},
    jewels: { starter: 0, tip: 0 },
    hens: {},
    stoves: {},
    fields: {},
    drawn: 0,
    count: 0,
    harvestN: 0,
    rares: {},
    day: "",
    stallBought: 0,
    stallSold: 0,
    adsLeft: 0,
    /*
     * 島の人は、はじめから「直近に遊んだ人」として数える（本番の島は第1版からの数え札を引き継ぐので、第2版の最初の名所も
     * 島の人数で置かれる。0 から数えると、島で最初に受け取った1人の人数で置かれ、その日のうちに建ってしまう）
     */
    lastActive: 0,
    st: {
      cards: 0,
      errandCoins: 0,
      stallSales: 0,
      marketSales: 0,
      spent: { recipe: 0, seed: 0, pet: 0, heal: 0, stall: 0, fee: 0 },
      cooks: 0,
      harvests: 0,
      errands: 0,
      levelDay: { errand: { 1: 0 }, farm: { 1: 0 }, cook: { 1: 0 }, pet: { 1: 0 } },
      firstPetDay: null,
      secondPetDay: null,
      petLv4Day: null,
      firstCookDay: null,
      starterGoneDay: null,
      sick: 0,
      xpAt: null,
      cardsAt: null,
    },
  };
  if (!T.empty) {
    p.coins = G.STARTER.coins;
    w.ledger.coinsIn += G.STARTER.coins;
    for (const [k, n] of Object.entries(G.STARTER.bag)) {
      addTo(p.bag, k, n);
      addTo(w.ledger.made, k, n);
    }
    p.jewels.starter = G.SKIP.starterJewels;
  }
  return p;
}

const levelOf = (p, h) => G.hobbyLevel(h, p.xp[h]);

function gainXp(p, h, n, now) {
  const before = levelOf(p, h);
  p.xp[h] += n;
  const after = levelOf(p, h);
  for (let lv = before + 1; lv <= after; lv++) p.st.levelDay[h][lv] = now / DAY_MS;
  if (h === "pet" && after >= 4 && p.st.petLv4Day === null) p.st.petLv4Day = now / DAY_MS;
}

function discover(p, key, now) {
  if (p.dex.has(key)) return;
  p.dex.add(key);
  const h = G.dexHobby(key);
  if (h) gainXp(p, h, G.DISCOVERY_XP, now);
}

/** 次に開く時刻（ms。`at` 以上で、予定の開く時刻のうち最初のもの。開かない回も予定には入れる） */
function nextCheckin(p, at) {
  const day = Math.floor(at / DAY_MS);
  const min = (at - day * DAY_MS) / MS;
  for (const c of p.T.checkins) if (c >= min) return day * DAY_MS + c * MS;
  return (day + 1) * DAY_MS + p.T.checkins[0] * MS;
}

/* ------------------------------------------------------------ 島 */

function newWorld(name, seed) {
  return {
    name,
    seed,
    r: rng(seed),
    now: 0,
    people: [],
    book: { open: {}, base: {}, people: {}, first: null },
    tally: { cooks: {}, errands: {}, harvests: {} },
    market: [],
    nextListing: 1,
    lastStep: -Infinity,
    ledger: { coinsIn: 0, coinsOut: 0, made: {}, used: {} },
    violations: [],
    added: [],
    maxBuilding: 0,
  };
}

function activeCount(w, now) {
  return w.people.filter((p) => now - p.lastActive <= G.QUEST.activeDays * DAY_MS).length;
}

function step(w, now) {
  w.book = G.stepIsland(w.book, w.tally, activeCount(w, now), now);
  w.lastStep = now;
  w.needs = null;
  w.maxBuilding = Math.max(w.maxBuilding, G.buildingPlots(w.book).length);
}

const openOf = (w, kind) => G.openFacilities(kind, w.book.open);

/**
 * 進んでいる共同クエスト（置かれて建っていない名所と、施設ごとに次の1つ）で、まだ届いていない中身（`left` は残りの数）。
 * 開いた1回のうちは同じ答え（作る・植える・出すの3つで読む）
 */
function openNeeds(w) {
  if (w.needsAt === w.now && w.needs) return w.needs;
  const out = [];
  const s = { ...w.tally, base: w.book.base, people: w.book.people };
  const xs = [
    ...G.PLOTS.filter((p) => w.book.base[p.id] && !w.book.open[p.id]),
    ...G.FACILITY_KINDS.map((k) => G.nextFacility(k, w.book.open)).filter((f) => f && w.book.base[f.id]),
  ];
  for (const x of xs) {
    const pr = G.questProgress(x, s);
    x.needs.forEach((n, i) => {
      if (pr[i].now < pr[i].goal) out.push({ ...n, of: x.id, left: pr[i].goal - pr[i].now, goal: pr[i].goal });
    });
  }
  w.needsAt = w.now;
  w.needs = out;
  return out;
}

/** 中身のうち、名前の出ているもの（料理・長さ・作物）ごとの残りの合計。やり込む人は、残りの多いものから合わせる */
function wanted(w, look, kind, field) {
  const out = new Map();
  if (!look) return out;
  for (const n of openNeeds(w)) if (n.kind === kind && n[field]) out.set(n[field], (out.get(n[field]) ?? 0) + n.left);
  return out;
}

/** 名前の出ている長さごとの、いちばん少ない残り（あと少しで届く中身）。冒険は、これの少ない長さから出す */
function nearest(w, look) {
  const out = new Map();
  if (!look) return out;
  for (const n of openNeeds(w)) if (n.kind === "errand" && n.tier) out.set(n.tier, Math.min(out.get(n.tier) ?? Infinity, n.left));
  return out;
}

/* ------------------------------------------------------------ 売店と市場 */

function rollDay(p, now) {
  const d = G.adDay(now);
  if (p.day === d) return;
  p.day = d;
  p.stallBought = 0;
  p.stallSold = 0;
  p.stallCoins = 0;
  p.adsLeft = p.T.ads ?? 0;
}

function spend(w, p, coins, kind) {
  if (coins > p.coins) throw new Error(`残高が足りない ${p.id} ${kind}`);
  p.coins -= coins;
  p.st.spent[kind] += coins;
  w.ledger.coinsOut += coins;
}

/** 素材1つを手に入れる（市場のいちばん安い出品が売店の値段以下なら市場、無ければ売店）。買えなければ false */
function buyOne(w, p, key, now) {
  const stall = stallPrice(key);
  let best = null;
  for (const l of w.market) {
    if (l.key !== key || l.left <= 0 || l.seller === p.id || l.expiresAt <= now) continue;
    if (l.price <= stall && (!best || l.price < best.price)) best = l;
  }
  if (best && p.coins >= best.price) {
    p.coins -= best.price;
    best.left -= 1;
    const seller = w.people[best.seller];
    const fee = G.marketFee(best.price);
    seller.coins += best.price - fee;
    seller.st.marketSales += best.price - fee;
    seller.st.spent.fee += fee;
    w.ledger.coinsOut += fee;
    addTo(p.bag, key, 1);
    if (best.left === 0) w.market.splice(w.market.indexOf(best), 1);
    return true;
  }
  if (key.startsWith("m:") && p.stallBought < G.STALL.perDay && p.coins >= stall) {
    spend(w, p, stall, "stall");
    p.stallBought++;
    addTo(p.bag, key, 1);
    addTo(w.ledger.made, key, 1);
    return true;
  }
  return false;
}

/**
 * 残す数（作るのに要る材料・ご飯と材料の料理・植える作物）。残りを売る。
 * レシピ・種・かまどは増えるだけなので、数が同じなら前の答えのまま（開くたびに数え直さない）
 */
function keepOf(w, p) {
  const at = `${p.recipes.size}:${p.seeds.size}:${openOf(w, "stove").length}`;
  if (p.keepAt !== at) {
    p.keepAt = at;
    p.keep = countKeep(w, p);
  }
  return p.keep;
}

function countKeep(w, p) {
  const keep = {};
  if (p.T.only === "errand") return keep;
  if (p.T.only === "farm") {
    for (const c of p.seeds) keep[G.materialKey(c)] = 2;
    return keep;
  }
  const stoves = Math.max(1, openOf(w, "stove").length);
  for (const slug of p.recipes) {
    const r = G.findRecipe(slug);
    for (const [id, n] of Object.entries(r.uses)) {
      const k = G.materialKey(id);
      keep[k] = Math.max(keep[k] ?? 0, n * stoves * 2);
    }
    for (const [d, n] of Object.entries(r.dishes ?? {})) {
      const k = G.dishKey(d);
      keep[k] = Math.max(keep[k] ?? 0, n * stoves * 2);
    }
    const k = G.dishKey(slug);
    keep[k] = Math.max(keep[k] ?? 0, 2);
  }
  for (const c of p.seeds) {
    const k = G.materialKey(c);
    keep[k] = (keep[k] ?? 0) + 2;
  }
  return keep;
}

function sellSurplus(w, p, now) {
  const keep = keepOf(w, p);
  const surplus = [];
  if (p.stallSold >= G.STALL.sellPerDay && w.market.filter((l) => l.seller === p.id).length >= G.MARKET.maxListings) return;
  for (const k in p.bag) {
    const n = p.bag[k] - (keep[k] ?? 0);
    if (n > 0) surplus.push([k, n]);
  }
  surplus.sort((a, b) => sellPrice(b[0]) - sellPrice(a[0]));
  for (const [k, n0] of surplus) {
    let n = n0;
    const c = sellPrice(k);
    /* 売れる個数を先に決めて、まとめて渡す（個数・1日の点数・1日のコインのいちばん狭いところまで。どれも整数） */
    const sold = Math.min(n, G.STALL.sellPerDay - p.stallSold, c > 0 ? Math.floor(((G.STALL.sellCoins ?? Infinity) - p.stallCoins) / c) : Infinity);
    if (sold > 0) {
      p.stallCoins += c * sold;
      addTo(p.bag, k, -sold);
      addTo(w.ledger.used, k, sold);
      p.coins += c * sold;
      p.st.stallSales += c * sold;
      w.ledger.coinsIn += c * sold;
      p.stallSold += sold;
      n -= sold;
    }
    /* 売店の上限のあとは市場に出す（めやすの段。1人の出品の上限まで） */
    if (n > 0) {
      const mine = w.market.filter((l) => l.seller === p.id).length;
      const qty = [...G.MARKET.lots].reverse().find((q) => q <= n);
      if (mine < G.MARKET.maxListings && qty) {
        addTo(p.bag, k, -qty);
        w.market.push({ id: w.nextListing++, key: k, price: G.priceSteps(k)[1], qty, left: qty, seller: p.id, expiresAt: now + G.MARKET.hours * 3600_000 });
      }
    }
  }
}

function expireMarket(w, now) {
  for (let i = w.market.length - 1; i >= 0; i--) {
    const l = w.market[i];
    if (l.expiresAt > now) continue;
    addTo(w.people[l.seller].bag, l.key, l.left);
    w.market.splice(i, 1);
  }
}

/* ------------------------------------------------------------ 受け取る */

function collect(w, p, now) {
  for (const [hen, j] of Object.entries(p.hens)) {
    if (!j || j.endsAt > now) continue;
    const h = G.errandHaul(p.seed, p.drawn, p.count, j.tier, j.bonus);
    const roll = G.rareRoll(p.seed, p.count, j.tier);
    p.drawn += h.cards.length;
    p.count++;
    p.hens[hen] = null;
    for (const c of h.cards) {
      addTo(p.bag, G.materialKey(c), 1);
      addTo(w.ledger.made, G.materialKey(c), 1);
      discover(p, G.dexKey.found(c), now);
    }
    p.coins += h.coins;
    p.st.errandCoins += h.coins;
    p.st.cards += h.cards.length;
    p.st.errands++;
    w.ledger.coinsIn += h.coins;
    if (roll !== null) {
      const it = G.rareFor(roll, p.rares);
      if (it) {
        p.rares[it.id] = 1;
        discover(p, `r:${it.id}`, now);
      }
    }
    gainXp(p, "errand", G.errandXp(j.tier), now);
    addTo(w.tally.errands, j.tier, 1);
    p.lastActive = now;
  }
  for (const [st, j] of Object.entries(p.stoves)) {
    if (!j || j.endsAt > now) continue;
    p.stoves[st] = null;
    const k = G.dishKey(j.slug);
    addTo(p.bag, k, 1);
    addTo(w.ledger.made, k, 1);
    discover(p, G.dexKey.dish(j.slug), now);
    gainXp(p, "cook", C.xp[j.slug], now);
    addTo(w.tally.cooks, j.slug, 1);
    p.st.cooks++;
    if (p.st.firstCookDay === null) p.st.firstCookDay = now / DAY_MS;
    p.lastActive = now;
  }
  for (const [f, j] of Object.entries(p.fields)) {
    if (!j || j.endsAt > now) continue;
    p.fields[f] = null;
    const n = G.harvestYield(p.seed, p.harvestN, j.fert);
    p.harvestN++;
    const k = G.materialKey(j.crop);
    addTo(p.bag, k, n);
    addTo(w.ledger.made, k, n);
    discover(p, G.dexKey.crop(j.crop), now);
    gainXp(p, "farm", G.farmXp(j.crop), now);
    addTo(w.tally.harvests, j.crop, n);
    p.st.harvests++;
    p.lastActive = now;
  }
}

/* ------------------------------------------------------------ 買う */

const nextRecipe = (p) => C.order.find((s) => !p.recipes.has(s)) ?? null;

function buyThings(w, p, now) {
  if (p.T.only) {
    if (p.T.only === "farm") buySeeds(w, p);
    return;
  }
  /* ペット（G-99・運営の決定 6-19）: いちばん安い持っていない子＋次のレシピの値段に届いたら、レシピより先に */
  if (!p.T.noPets) {
    const pet = [...G.PETS].filter((x) => !p.pets.includes(x.id)).sort((a, b) => a.price - b.price)[0];
    const nr = nextRecipe(p);
    if (pet && G.petLevel(pet.id) <= levelOf(p, "pet") && p.coins >= pet.price + (nr ? C.recipePrice[nr] : 0)) {
      spend(w, p, pet.price, "pet");
      p.pets.push(pet.id);
      p.petState[pet.id] = { full: G.PET.full, sick: false };
      if (!p.pet) p.pet = pet.id;
      discover(p, G.dexKey.pet(pet.id), now);
      if (p.st.firstPetDay === null) p.st.firstPetDay = now / DAY_MS;
      else if (p.st.secondPetDay === null) p.st.secondPetDay = now / DAY_MS;
    }
  }
  for (;;) {
    const nr = nextRecipe(p);
    if (!nr || C.recipeLevel[nr] > levelOf(p, "cook") || p.coins < C.recipePrice[nr]) break;
    spend(w, p, C.recipePrice[nr], "recipe");
    p.recipes.add(nr);
  }
  buySeeds(w, p);
}

function buySeeds(w, p) {
  for (const c of C.crops) {
    if (p.seeds.has(c) || C.cropLevel[c] > levelOf(p, "farm")) continue;
    if (p.coins < C.seedPrice[c]) break;
    spend(w, p, C.seedPrice[c], "seed");
    p.seeds.add(c);
  }
}

/* ------------------------------------------------------------ ペット */

function feedPet(w, p, now) {
  const id = p.pet;
  if (!id) return;
  const s = p.petState[id];
  if (s.sick) return;
  while (s.full <= G.PET.feedAt) {
    let best = null;
    for (const [k, n] of Object.entries(p.bag)) {
      if (!k.startsWith("d:") || n <= 0) continue;
      const slug = k.slice(2);
      if (!p.dex.has(G.dexKey.dish(slug))) continue;
      const score = G.petFeedXp(slug) / sellPrice(k);
      if (!best || score > best.score) best = { slug, k, score };
    }
    if (!best) return;
    addTo(p.bag, best.k, -1);
    addTo(w.ledger.used, best.k, 1);
    s.full = G.fullAfterFeed(s.full);
    gainXp(p, "pet", G.petFeedXp(best.slug), now);
  }
}

function walkPet(p) {
  const id = p.pet;
  if (!id) return;
  const s = p.petState[id];
  if (s.sick) return;
  s.full = G.fullAfterWalk(s.full, (p.T.walkSec ?? 0) * G.WALK_SPEED);
  if (s.full <= 0) {
    s.sick = true;
    p.st.sick++;
  }
}

function healPet(w, p) {
  for (const id of p.pets) {
    const s = p.petState[id];
    if (!s.sick || p.coins < G.healPrice(id)) continue;
    spend(w, p, G.healPrice(id), "heal");
    s.sick = false;
    s.full = G.PET.healFull;
  }
  if (p.pet && p.petState[p.pet].sick) p.pet = p.pets.find((x) => !p.petState[x].sick) ?? null;
}

/* ------------------------------------------------------------ 作る・植える・おつかい */

function hasAll(p, slug) {
  for (const [k, n] of C.uses[slug]) if ((p.bag[k] ?? 0) < n) return false;
  return true;
}

/** 足りない材料を買いそろえる（素材だけ。3つまで・手持ちの半分まで。料理の材料は自分で作る）。そろったら true */
function fillFor(w, p, slug, now) {
  const r = G.findRecipe(slug);
  for (const [d, n] of Object.entries(r.dishes ?? {})) if ((p.bag[G.dishKey(d)] ?? 0) < n) return false;
  const want = [];
  let cost = 0;
  for (const [id, n] of Object.entries(r.uses)) {
    const k = G.materialKey(id);
    const lack = n - (p.bag[k] ?? 0);
    for (let i = 0; i < lack; i++) want.push(k);
    if (lack > 0) cost += stallPrice(k) * lack;
  }
  if (want.length > 3 || cost > p.coins / 2) return false;
  for (const k of want) if (!buyOne(w, p, k, now)) return false;
  return true;
}

function startCooks(w, p, now, look) {
  const lv = levelOf(p, "cook");
  const want = wanted(w, look, "dish", "slug");
  let owned = null;   // 作りたい順。空いたかまどが在るときに1度だけ並べる（同じ回のうちは変わらない）
  for (const f of openOf(w, "stove")) {
    if (p.stoves[f.id]) continue;
    const score = (slug) => {
      const dur = cookMin(slug, lv) * MS;
      const gap = nextCheckin(p, now + dur) - now;
      return (want.get(slug) ?? 0) * 1e3 + C.xp[slug] / gap + C.value[slug] * 1e-12;
    };
    if (!owned) {
      const sc = new Map([...p.recipes].map((s) => [s, score(s)]));
      owned = [...p.recipes].sort((a, b) => sc.get(b) - sc.get(a));
    }
    let pick = owned.find((s) => hasAll(p, s));
    if (!pick || (want.size && !want.has(pick))) {
      const q = owned.find((s) => want.has(s) && (hasAll(p, s) || fillFor(w, p, s, now)));
      if (q) pick = q;
    }
    if (!pick) pick = owned.find((s) => fillFor(w, p, s, now));
    if (!pick) return;
    const r = G.findRecipe(pick);
    for (const [id, n] of Object.entries(r.uses)) {
      addTo(p.bag, G.materialKey(id), -n);
      addTo(w.ledger.used, G.materialKey(id), n);
    }
    for (const [d, n] of Object.entries(r.dishes ?? {})) {
      addTo(p.bag, G.dishKey(d), -n);
      addTo(w.ledger.used, G.dishKey(d), n);
    }
    p.stoves[f.id] = { slug: pick, startedAt: now, endsAt: now + cookMin(pick, lv) * MS };
  }
}

function startFarms(w, p, now, look) {
  const lv = levelOf(p, "farm");
  const want = wanted(w, look, "crop", "crop");
  for (const f of openOf(w, "field")) {
    if (p.fields[f.id]) continue;
    const held = (c) => p.bag[G.materialKey(c)] ?? 0;
    const crops = [...p.seeds].sort((a, b) => (want.get(b) ?? 0) - (want.get(a) ?? 0) || held(a) - held(b));
    let pick = crops.find((c) => held(c) >= 1);
    if (!pick) pick = crops.find((c) => buyOne(w, p, G.materialKey(c), now));
    if (!pick) return;
    addTo(p.bag, G.materialKey(pick), -1);
    addTo(w.ledger.used, G.materialKey(pick), 1);
    p.fields[f.id] = { crop: pick, fert: false, startedAt: now, endsAt: now + growMin(pick, lv) * MS };
  }
}

function pickTier(p, now, want, forceTier) {
  const lv = levelOf(p, "errand");
  const ok = G.ERRAND_TIERS.filter((t) => G.errandLevel(t.id) <= lv);
  if (forceTier && ok.some((t) => t.id === forceTier)) return forceTier;
  /*
   * 共同クエストを見た人は、名前の出ている長さのうち、あと少しで届く中身のある長さに出す（長い冒険で短い条件は埋まらない。G-117）。
   * 出した分だけ残りを減らすので、鶏が2羽いれば、近い順に2つの長さへ分かれる
   */
  const named = ok.filter((t) => (want.get(t.id) ?? 0) > 0).sort((a, b) => want.get(a.id) - want.get(b.id));
  if (named.length) {
    want.set(named[0].id, want.get(named[0].id) - 1);
    return named[0].id;
  }
  let best = null;
  for (const t of ok) {
    const dur = errandMin(t.id, lv) * MS;
    const gap = nextCheckin(p, now + dur) - now;
    const rate = (t.cards + G.errandBonus(t.id, lv)) / gap;
    if (!best || rate > best.rate || (rate === best.rate && t.minutes > best.t.minutes)) best = { t, rate };
  }
  return best.t.id;
}

function startErrands(w, p, now, look, forceTier) {
  const lv = levelOf(p, "errand");
  const want = nearest(w, look);
  for (const f of openOf(w, "hen")) {
    if (p.hens[f.id]) continue;
    const tier = pickTier(p, now, want, forceTier);
    p.hens[f.id] = { tier, bonus: G.errandBonus(tier, lv), startedAt: now, endsAt: now + errandMin(tier, lv) * MS };
  }
}

/* ------------------------------------------------------------ 時短 */

function jobsOf(p) {
  const out = [];
  for (const j of Object.values(p.hens)) if (j) out.push(j);
  for (const j of Object.values(p.stoves)) if (j) out.push(j);
  return out;
}

/** 案内の時短（`tutorialSkip`）: はじめのジュエルが残っているあいだ、はじめのジュエルで払える用事を1つずつ終わらせる */
function tutorialSkips(w, p, now) {
  for (let i = 0; i < 4 && p.jewels.starter > 0; i++) {
    const me = { jewels: { n: p.jewels.starter + p.jewels.tip, starter: p.jewels.starter, debt: 0, nextExpiry: null }, hens: p.hens, stoves: p.stoves };
    const s = G.tutorialSkip(me, now);
    if (!s) return;
    /* パンが焼けるのを待つ人は、最初のパンには使わない（次の用事で使う） */
    if (p.T.tutorial === "wait-bread" && p.stoves[s.job] && p.st.cooks === 0) return;
    const job = p.hens[s.job] ?? p.stoves[s.job];
    p.jewels.starter -= s.jewels;
    job.endsAt = now;
    collect(w, p, now);
    if (p.jewels.starter === 0 && p.st.starterGoneDay === null) p.st.starterGoneDay = now / DAY_MS;
    startCooks(w, p, now, false);
    startErrands(w, p, now, false, "s");
  }
}

function paidSkips(w, p, now) {
  const use = (minutes, take) => {
    const js = jobsOf(p).filter((j) => j.endsAt > now).sort((a, b) => a.endsAt - b.endsAt);
    if (!js.length) return false;
    take();
    js[0].endsAt = Math.max(now, js[0].endsAt - minutes * MS);
    if (js[0].endsAt <= now) {
      collect(w, p, now);
      startCooks(w, p, now, false);
      startErrands(w, p, now, false);
    }
    return true;
  };
  while (p.adsLeft > 0 && use(G.SKIP.adMinutes, () => p.adsLeft--));
  while (p.jewels.tip > 0 && use(G.SKIP.jewelMinutes, () => p.jewels.tip--));
}

/* ------------------------------------------------------------ 1回開く */

function checkIn(w, p, now) {
  w.now = now;
  rollDay(p, now);
  expireMarket(w, now);
  collect(w, p, now);
  healPet(w, p);
  buyThings(w, p, now);
  feedPet(w, p, now);
  const look = p.T.builds || w.r() < QUEST_LOOK;
  const first = p.st.cooks === 0 && p.st.errands === 0 && !jobsOf(p).length;
  const tier = first && p.T.tutorial ? (p.T.tutorial === "medium" ? "m" : "s") : null;
  if (!p.T.only) startCooks(w, p, now, look);
  if (p.T.only !== "errand") startFarms(w, p, now, look);
  if (p.T.only !== "farm") startErrands(w, p, now, look, tier);
  if (p.T.tutorial) tutorialSkips(w, p, now);
  paidSkips(w, p, now);
  sellSurplus(w, p, now);
  walkPet(p);
  if (now - w.lastStep >= 10 * MS) step(w, now);
}

/* ------------------------------------------------------------ 毎週の増え（名所） */

function addWeekly(w, week) {
  const order = G.plotOrder().filter((p) => !p.id.startsWith("sim-"));
  for (let k = 0; k < perWeek(REAL.buildingsTenths, week); k++) {
    const tpl = order[w.added.length % order.length];
    const id = `sim-w${week}-${k}`;
    G.PLOTS.push({ ...tpl, id, seen: { ...tpl.seen, date: `2099-${String(week).padStart(3, "0")}-${k}` } });
    G.PLOTS_DRAWN.push(id);
    w.added.push(id);
  }
}

function removeAdded(w) {
  for (const id of w.added) {
    G.PLOTS.splice(G.PLOTS.findIndex((p) => p.id === id), 1);
    G.PLOTS_DRAWN.splice(G.PLOTS_DRAWN.indexOf(id), 1);
  }
}

/* ------------------------------------------------------------ 決まり（G-63） */

function audit(w) {
  const bad = (m) => {
    if (w.violations.length < 20) w.violations.push(m);
  };
  const coins = w.people.reduce((a, p) => a + p.coins, 0);
  if (coins !== w.ledger.coinsIn - w.ledger.coinsOut) bad(`コインが帳簿とずれた: 手元 ${coins} / 帳簿 ${w.ledger.coinsIn - w.ledger.coinsOut}`);
  const have = {};
  for (const p of w.people) {
    if (p.coins < 0) bad(`残高が負: ${p.id}`);
    for (const [k, n] of Object.entries(p.bag)) {
      if (n < 0) bad(`持ち物が負: ${p.id} ${k} ${n}`);
      addTo(have, k, n);
    }
  }
  for (const l of w.market) {
    addTo(have, l.key, l.left);
    if (!G.priceSteps(l.key).includes(l.price)) bad(`市場の値段が段の外: ${l.key} ${l.price}`);
  }
  const keys = new Set([...Object.keys(have), ...Object.keys(w.ledger.made), ...Object.keys(w.ledger.used)]);
  for (const k of keys) {
    const want = (w.ledger.made[k] ?? 0) - (w.ledger.used[k] ?? 0);
    if ((have[k] ?? 0) !== want) bad(`持ち物が帳簿とずれた: ${k} 手元 ${have[k] ?? 0} / 帳簿 ${want}`);
  }
}

/** ひとりのおつかいの持ち帰りの上限（おつかい鶏の上限の数で、いちばん縮んだ長さを休まず回したとき。`minutes` 分で） */
export function errandCap(minutes) {
  const lv = maxOf("errand");
  let perMin = 0;
  for (const t of G.ERRAND_TIERS) perMin = Math.max(perMin, (t.cards + G.errandBonus(t.id, lv)) / G.errandMinutes(t.id, lv));
  return Math.ceil(perMin * minutes * G.HENS.length);
}

/* ------------------------------------------------------------ 回す */

/** 調べもの用の差し込み口（`hooks.day(day, w)` を毎日の終わりに呼ぶ）。帯の判定は使わない */
export const hooks = { day: null };

/** 1つの筋書きを1つの種で回す。返すのは測った数（人ごと・島ごと）と、破った決まり */
export function simulate(name, seed = seedList(1)[0]) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error(`無い筋書き: ${name}`);
  resetCache();
  const w = newWorld(name, seed);
  let id = 0;
  for (const [type, n] of Object.entries(MIXES[sc.mix])) for (let i = 0; i < n; i++) w.people.push(newPerson(w, id++, type));
  const inflow = [];
  try {
    for (let day = 0; day < sc.days; day++) {
      if (sc.weekly && day % 7 === 0) addWeekly(w, day / 7 + 1);
      const ev = [];
      for (const p of w.people) {
        if (p.T.quitDay !== undefined && day >= p.T.quitDay) {
          p.quit = true;
          continue;
        }
        p.T.checkins.forEach((m, i) => {
          if ((day === 0 && i === 0) || w.r() >= p.T.miss) ev.push({ t: day * DAY_MS + m * MS, p });
        });
        if (p.T.jewelsPerMonth && day % 30 === 0) p.jewels.tip += p.T.jewelsPerMonth;
      }
      ev.sort((a, b) => a.t - b.t || a.p.id - b.p.id);
      const before = w.people.map((p) => p.st.errandCoins + p.st.stallSales);
      for (const e of ev) checkIn(w, e.p, e.t);
      step(w, (day + 1) * DAY_MS - MS);
      const got = w.people.reduce((a, p, i) => a + p.st.errandCoins + p.st.stallSales - before[i], 0);
      inflow.push({ day, coins: got, players: w.people.filter((p) => !p.quit).length });
      if (day + 1 === XP_DAY)
        for (const p of w.people) {
          p.st.xpAt = { ...p.xp };
          p.st.cardsAt = p.st.cards;
        }
      if (day % 7 === 6) audit(w);
      hooks.day?.(day, w);
      for (const p of w.people) if (p.st.cards > errandCap((day + 1) * DAY)) w.violations.push(`おつかいの持ち帰りが上限を超えた: ${p.id}`);
    }
    audit(w);
    /* 回し終わりに建っていない名所の、中身ごとの進み（どこで止まったかを読む） */
    w.needs = null;
    w.stuck = openNeeds(w).map((n) => `${n.of} ${n.kind}:${n.slug ?? n.crop ?? n.tier ?? "どれでも"} 残り${n.left}/${n.goal}`);
  } finally {
    removeAdded(w);
  }
  const order = G.plotOrder().filter((x) => !x.id.startsWith("sim-"));
  const starsOf = (pid) => (pid.startsWith("sim-") ? order[w.added.indexOf(pid) % order.length].stars : G.PLOTS.find((x) => x.id === pid).stars);
  const plots = [];
  for (const [pid, b] of Object.entries(w.book.base)) {
    const t = b[G.PLACED_KEY];
    if (t === undefined) continue;
    const open = w.book.open[pid];
    plots.push({
      id: pid,
      added: pid.startsWith("sim-"),
      stars: starsOf(pid),
      placedDay: t / DAY_MS,
      lag: open === undefined ? null : (open - t) / DAY_MS,
      sameDay: open !== undefined && Math.floor(open / DAY_MS) === Math.floor(t / DAY_MS),
    });
  }
  const facilities = {};
  for (const f of [...G.STOVES, ...G.FIELDS, ...G.HENS]) if (f.needs) facilities[f.id] = w.book.open[f.id] === undefined ? null : w.book.open[f.id] / DAY_MS;
  return {
    name,
    seed,
    days: sc.days,
    people: w.people.map((p) => ({ id: p.id, type: p.type, xp: p.xp, st: p.st, coins: p.coins, pets: p.pets, quit: p.quit, recipes: p.recipes.size })),
    plots,
    facilities,
    inflow,
    maxBuilding: w.maxBuilding,
    stuck: w.stuck ?? [],
    violations: w.violations,
  };
}

/* ------------------------------------------------------------ 帯（判定） */

/** 分位点（0〜1。並べて線形で補う）。届かなかった（null・Infinity）は大きい側に置く */
export function quantile(xs, q) {
  const s = xs.map((x) => (x === null || x === undefined || Number.isNaN(x) ? Infinity : x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  if (!Number.isFinite(s[lo]) || !Number.isFinite(s[hi])) return Number.isFinite(s[lo]) && i === lo ? s[lo] : s[hi];
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

/**
 * 帯（`docs/island-game.md` G-116・G-122・G-124、G-64 の残る行）。`lo`・`hi` は端（含む。`after` のある帯は `lo` を含まず「より後」）。
 * `bad` は悪い側（`hi` 大きいほど悪い・`lo` 小さいほど悪い・`both` 両側）。判定は中央値と、悪い側の1割の点
 * （大きいほど悪いなら9割の点、小さいほど悪いなら1割の点、両側なら両方）が、どれも帯の中
 */
export const BANDS = {
  tutorialLv2: { what: "案内のうちに少なくとも1つの趣味が Lv2（はじめての人の割合。G-116）", lo: 1, hi: 1, unit: "", bad: "lo" },
  tutorialSec: { what: "案内: 最初の料理まで（G-64）", lo: 0, hi: 180, unit: "秒", bad: "hi" },
  tutorialPaid: { what: "案内: はじめのジュエルで2つとも払いきる（G-64）", lo: 1, hi: 1, unit: "", bad: "lo" },
  tutorialLeft: { what: "案内: はじめのジュエルの余り（G-50）", lo: 0, hi: 0, unit: "個", bad: "both" },
  starterGone: { what: "はじめのジュエル: 案内の動きが違う人が使い切るまで（G-64）", lo: 0, hi: 1, unit: "日", bad: "hi" },
  cookLv6Casual: { what: "毎日2回の人が、クッキング Lv6 まで（いまの島。G-116）", lo: 21, hi: 42, unit: "日", bad: "both" },
  maxDaily: { what: "こまめの人が、クッキング・野鳥冒険・園芸の上限まで（どれも。いまの島。G-116）", lo: 60, hi: 120, unit: "日", bad: "both" },
  cookMaxCasual: { what: "毎日2回の人が、クッキングの上限まで（いまの島。G-116）", lo: 120, after: true, hi: Infinity, unit: "日", bad: "lo" },
  xpDaily: { what: "こまめの人の経験値 ÷ 毎日2回の人（趣味ごと・90日。常連の島。G-116）", lo: 1.1, hi: 2.5, unit: "倍", bad: "both" },
  xpHard: { what: "30分おきの人の経験値 ÷ 毎日2回の人（趣味ごと・90日。G-116）", lo: 0, hi: 3.0, unit: "倍", bad: "hi" },
  xpPaid: { what: "広告・投げ銭の人の経験値 ÷ こまめの人（趣味ごと・90日。G-116）", lo: 0, hi: 1.5, unit: "倍", bad: "hi" },
  petLv4: { what: "こまめの人が最初の1匹から、ペット Lv4 まで（いまの島。G-116）", lo: 42, hi: 112, unit: "日", bad: "both" },
  cardsDaily: { what: "こまめの人の素材 ÷ 毎日2回の人（90日。常連の島。G-64）", lo: 1.1, hi: 1.6, unit: "倍", bad: "both" },
  cardsHard: { what: "30分おきの人の素材 ÷ 毎日2回の人（G-64）", lo: 0, hi: 2.0, unit: "倍", bad: "hi" },
  cardsPaid: { what: "広告・投げ銭の人の素材 ÷ こまめの人（G-64）", lo: 0, hi: 1.5, unit: "倍", bad: "hi" },
  soloFacility: { what: "島に1人で、かまど2基目・畑2区画目・おつかい鶏2羽目まで（どれも。G-122）", lo: 0, hi: 7, unit: "日", bad: "hi" },
  realLast: { what: "いまの島で、かまど5基目・畑6区画目まで（G-122）", lo: 60, hi: 120, unit: "日", bad: "both" },
  realHen3: { what: "いまの島で、おつかい鶏3羽目まで（G-122）", lo: 30, hi: 90, unit: "日", bad: "both" },
  bigAll: { what: "40人の島で、全部の施設が開くまで（G-122）", lo: 14, after: true, hi: Infinity, unit: "日", bad: "lo" },
  starRatio: { what: "名所: いまの島で ★3 の中央値 ÷ ★1 の中央値（G-122）", lo: 2, hi: Infinity, unit: "倍", bad: "lo" },
  plotAdded: { what: "名所: いまの島で、毎週足した名所が置かれてから建つまで（島ごとの中央値。G-64）", lo: 2, hi: 7, unit: "日", bad: "both" },
  plotAddedMax: { what: "名所: 同じ、いちばん遅いもの（G-64）", lo: 0, hi: 14, unit: "日", bad: "hi" },
  plotSameDay: { what: "名所: 置いた日に建つもの（いまの島・人の少ない島・40人の島。G-64）", lo: 0, hi: 0, unit: "軒", bad: "hi" },
  plotFirst: { what: "名所: はじめに表に在る名所が置かれてから建つまで（いまの島。中央値。G-64）", lo: 0, hi: 10, unit: "日", bad: "hi" },
  plotFirstMax: { what: "名所: 同じ、いちばん遅いもの（G-64）", lo: 0, hi: 28, unit: "日", bad: "hi" },
  plotSmall: { what: "名所: 人の少ない島で、置かれた名所が建つまで（はじめの表と毎週足したものの両方。中央値。どの島も。G-64）", lo: 0, hi: 14, unit: "日", bad: "hi" },
  plotSmall3Max: { what: "名所: 3人の島の、いちばん遅いもの（G-64）", lo: 0, hi: 21, unit: "日", bad: "hi" },
  plotP90: { what: "名所: 3人の島・1日2回の人だけの3人の島の9割点（G-64）", lo: 0, hi: 21, unit: "日", bad: "hi" },
  plotBuilding: { what: "名所: 建設中の同時の軒数（いまの島・人の少ない島。G-35）", lo: 0, hi: G.QUEST.maxBuilding, unit: "軒", bad: "hi" },
  plotBig: { what: "名所: 40人の島で、毎週足した名所が建つまで（中央値。G-64）", lo: 1, hi: Infinity, unit: "日", bad: "lo" },
  inflow: { what: "島に入るコイン（お礼と買い取り。1人1日。いまの島の全期間。G-124）", lo: 170, hi: 300, unit: "コイン", bad: "both" },
  inflowSteady: { what: "島に入るコイン（13週目からの定常。G-124）", lo: 170, hi: 300, unit: "コイン", bad: "both" },
  farmRatio: { what: "園芸だけの人の1日のコイン ÷ 冒険だけの人（G-124）", lo: 0.5, hi: Infinity, unit: "倍", bad: "lo" },
  stallLoop: { what: "売店の中の輪（売店で材料を買って作り、売店に売る）で損をしない料理（G-124）", lo: 0, hi: 0, unit: "品", bad: "hi" },
  errandCheapest: { what: "冒険が素材のいちばん安い道（お礼で買える素材 ÷ 持ち帰る素材。いちばん大きい長さ。G-124）", lo: 0, hi: 0.9999, unit: "倍", bad: "hi" },
  firstPet: { what: "ペット屋: こまめの人が最初の1匹を迎えるまで（いまの島・常連の島。G-64）", lo: 28, hi: 84, unit: "日", bad: "both" },
  secondPet: { what: "ペット屋: いちばん早い人の2匹目（G-64）", lo: 56, after: true, hi: Infinity, unit: "日", bad: "lo" },
  emptyStart: { what: "何も持たずに始めた人が、おつかいだけで最初の料理まで（G-63）", lo: 0, hi: 30, unit: "日", bad: "hi" },
};

const ofType = (res, types) => res.people.filter((p) => types.includes(p.type));
const levelDay = (p, h, lv) => p.st.levelDay[h][lv] ?? Infinity;
const ratio = (a, b) => (b > 0 && Number.isFinite(a) ? a / b : null);
const med = (xs) => quantile(xs, 0.5);

/** 種を変えて回した結果（筋書き → 種ごとの結果の並び）から、帯ごとの値の並びを作る。回していない筋書きの帯は空 */
export function measure(runs) {
  const v = {};
  const all = (name) => runs[name] ?? [];
  const t = tutorial();
  Object.assign(v, { tutorialLv2: [t.lv2Share], tutorialSec: [t.firstDishSec], tutorialPaid: [t.paid], tutorialLeft: [t.left] });
  v.starterGone = all("newbies").flatMap((r) => r.people.map((p) => p.st.starterGoneDay ?? Infinity));
  v.cookLv6Casual = all("real").flatMap((r) => ofType(r, ["casual"]).map((p) => levelDay(p, "cook", 6)));
  v.maxDaily = all("real").flatMap((r) => ofType(r, ["daily"]).flatMap((p) => ["cook", "errand", "farm"].map((h) => levelDay(p, h, maxOf(h)))));
  v.cookMaxCasual = all("real").flatMap((r) => ofType(r, ["casual"]).map((p) => levelDay(p, "cook", maxOf("cook"))));
  const xpRatio = (r, a, b) =>
    ["cook", "errand", "farm"].map((h) => ratio(med(ofType(r, a).map((p) => p.st.xpAt?.[h] ?? 0)), med(ofType(r, b).map((p) => p.st.xpAt?.[h] ?? 0))));
  v.xpDaily = all("regular").flatMap((r) => xpRatio(r, ["daily"], ["casual"]));
  v.xpHard = all("regular").flatMap((r) => xpRatio(r, ["hardcore"], ["casual"]));
  v.xpPaid = all("regular").flatMap((r) => [...xpRatio(r, ["ads"], ["daily"]), ...xpRatio(r, ["jewel"], ["daily"])]);
  v.petLv4 = all("real").flatMap((r) =>
    ofType(r, ["daily"])
      .filter((p) => p.st.firstPetDay !== null && p.st.firstPetDay <= r.days - 112)
      .map((p) => (p.st.petLv4Day ?? Infinity) - p.st.firstPetDay),
  );
  const cardRatio = (r, a, b) => ratio(med(ofType(r, a).map((p) => p.st.cardsAt ?? 0)), med(ofType(r, b).map((p) => p.st.cardsAt ?? 0)));
  v.cardsDaily = all("regular").map((r) => cardRatio(r, ["daily"], ["casual"]));
  v.cardsHard = all("regular").map((r) => cardRatio(r, ["hardcore"], ["casual"]));
  v.cardsPaid = all("regular").flatMap((r) => [cardRatio(r, ["ads"], ["daily"]), cardRatio(r, ["jewel"], ["daily"])]);
  v.soloFacility = all("solo").flatMap((r) => ["stove-2", "field-2", "hen-2"].map((fid) => r.facilities[fid] ?? Infinity));
  v.realLast = all("real").flatMap((r) => ["stove-5", "field-6"].map((fid) => r.facilities[fid] ?? Infinity));
  v.realHen3 = all("real").map((r) => r.facilities["hen-3"] ?? Infinity);
  v.bigAll = all("big").map((r) => Math.max(...Object.values(r.facilities).map((x) => x ?? Infinity)));
  v.starRatio = all("real").map((r) => {
    const lag = (s) => med(r.plots.filter((x) => x.stars === s).map((x) => x.lag ?? Infinity));
    return ratio(lag(3), lag(1));
  });
  /* 毎週足した名所は、置かれてから14日たったものだけ数える（回し終わりの直前に置かれたものを「届かない」と読まない） */
  const addedLags = (r) => r.plots.filter((x) => x.added && x.placedDay <= r.days - 14).map((x) => x.lag ?? Infinity);
  const maxOrNull = (xs) => (xs.length ? Math.max(...xs) : null);
  v.plotAdded = all("real").map((r) => med(addedLags(r)));
  v.plotAddedMax = all("real").map((r) => maxOrNull(addedLags(r)));
  v.plotSameDay = ["real", "small3", "casual3", "casual2", "casual1", "big"].flatMap((n) => all(n).map((r) => r.plots.filter((x) => x.sameDay).length));
  const firstLags = (r) => r.plots.filter((x) => !x.added).map((x) => x.lag ?? Infinity);
  v.plotFirst = all("real").map((r) => med(firstLags(r)));
  v.plotFirstMax = all("real").map((r) => maxOrNull(firstLags(r)));
  /* 人の少ない島は、はじめの表が章のうちに置き終わらないので、置かれた名所の全部で測る（はじめの表も毎週足したものも。置かれてから14日たったもの） */
  const placedLags = (r) => r.plots.filter((x) => x.placedDay <= r.days - 14).map((x) => x.lag ?? Infinity);
  v.plotSmall = ["small3", "casual3", "casual2", "casual1"].flatMap((n) => all(n).map((r) => med(placedLags(r))));
  v.plotSmall3Max = all("small3").map((r) => maxOrNull(placedLags(r)));
  v.plotP90 = ["small3", "casual3"].flatMap((n) => all(n).map((r) => quantile(placedLags(r), 0.9)));
  v.plotBuilding = ["real", "small3", "casual3", "casual2", "casual1"].flatMap((n) => all(n).map((r) => r.maxBuilding));
  v.plotBig = all("big").map((r) => med(addedLags(r)));
  const perDay = (r, from) => {
    const xs = r.inflow.filter((x) => x.day >= from);
    const pd = xs.reduce((a, x) => a + x.players, 0);
    return pd ? xs.reduce((a, x) => a + x.coins, 0) / pd : null;
  };
  v.inflow = all("real").map((r) => perDay(r, 0));
  v.inflowSteady = all("real").map((r) => perDay(r, STEADY_FROM - 1));
  v.farmRatio = all("farm").map((r) => {
    const per = (type) => med(ofType(r, [type]).map((p) => (p.st.errandCoins + p.st.stallSales + p.st.marketSales) / r.days));
    return ratio(per("farmer"), per("adventurer"));
  });
  v.stallLoop = [G.GAME_RECIPES.filter((r) => G.stallLoop(r.slug).sell >= G.stallLoop(r.slug).cost).length];
  v.errandCheapest = [Math.max(...marketChecks().map((x) => x.buys / x.cards))];
  v.firstPet = ["real", "regular"].flatMap((n) => all(n).flatMap((r) => ofType(r, ["daily"]).map((p) => p.st.firstPetDay ?? Infinity)));
  const seconds = ["real", "regular"].flatMap((n) => all(n).flatMap((r) => r.people.map((p) => p.st.secondPetDay ?? Infinity)));
  v.secondPet = seconds.length ? [Math.min(...seconds)] : [];
  v.emptyStart = all("empty").map((r) => r.people[0].st.firstCookDay ?? Infinity);
  for (const k of Object.keys(v)) if (!v[k].length) delete v[k];
  return v;
}

/** 冒険が素材のいちばん安い道（G-61・G-124）: お礼のコインで売店・市場のいちばん安い段から買える素材の数と、持ち帰る素材の数 */
export function marketChecks() {
  const cheapest = Math.min(...G.MATERIALS.map((m) => Math.min(G.priceSteps(G.materialKey(m.id))[0], G.stallPrice(G.materialKey(m.id)))));
  return G.ERRAND_TIERS.map((t) => ({ tier: t.id, cards: t.cards, buys: t.coins[1] / cheapest, perHour: (t.cards / t.minutes) * 60 }));
}

/** 帯ごとの判定。値の無い帯は「測れない」（落とす。0 を「通った」と読まない） */
export function judge(v, B = BANDS) {
  const rows = [];
  for (const [id, b] of Object.entries(B)) {
    const xs = v[id];
    if (!xs || !xs.length) {
      rows.push({ id, what: b.what, ok: false, measured: false, got: "測れない", band: bandWord(b) });
      continue;
    }
    const m = quantile(xs, 0.5);
    const lo10 = quantile(xs, 0.1);
    const hi90 = quantile(xs, 0.9);
    const inBand = (x) => x !== null && (b.after ? x > b.lo : x >= b.lo) && x <= b.hi;
    const checks = [m];
    if (b.bad === "hi" || b.bad === "both") checks.push(hi90);
    if (b.bad === "lo" || b.bad === "both") checks.push(lo10);
    rows.push({ id, what: b.what, ok: checks.every(inBand), measured: true, med: m, lo10, hi90, n: xs.length, got: `中央値 ${fmt(m)}・1割 ${fmt(lo10)}・9割 ${fmt(hi90)}（${xs.length}）`, band: bandWord(b) });
  }
  return rows;
}

const fmt = (x) => (x === null || x === undefined ? "—" : x === Infinity ? "届かない" : Number.isInteger(x) ? String(x) : x.toFixed(2));
function bandWord(b) {
  if (b.hi === Infinity) return `${fmt(b.lo)}${b.unit}${b.after ? "より後" : "以上"}`;
  if (b.lo === b.hi) return `${fmt(b.lo)}${b.unit}`;
  if (b.lo === 0) return `${fmt(b.hi)}${b.unit}以下`;
  return `${fmt(b.lo)}〜${fmt(b.hi)}${b.unit}`;
}

/** 筋書きを種 `n` 個で回す */
export function runAll(names = Object.keys(SCENARIOS), n = SEEDS) {
  const runs = {};
  for (const name of names) runs[name] = seedList(n).map((s) => simulate(name, s));
  return runs;
}

export function toMarkdown(rows) {
  const out = ["| 確かめること | 試算（中央値・1割・9割。数） | 帯 | 判定 |", "| --- | --- | --- | --- |"];
  for (const r of rows) out.push(`| ${r.what} | ${r.got} | ${r.band} | ${r.ok ? "入った" : "外れ"} |`);
  return out.join("\n");
}

/* ------------------------------------------------------------ CLI */

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const si = args.indexOf("--seeds");
  const n = si >= 0 ? Number(args[si + 1]) : SEEDS;
  const names = args.filter((a, i) => !a.startsWith("--") && !(si >= 0 && i === si + 1));
  for (const name of names) {
    if (!SCENARIOS[name]) {
      console.error(`無い筋書き: ${name}（${Object.keys(SCENARIOS).join("・")}）`);
      process.exit(2);
    }
  }
  const runs = runAll(names.length ? names : Object.keys(SCENARIOS), n);
  const violations = Object.values(runs).flatMap((rs) => rs.flatMap((r) => r.violations.map((x) => `${r.name}（種 ${r.seed}）: ${x}`)));
  /* 筋書きを絞ったときは、その筋書きで測れる帯だけを出す（式だけで決まる案内・売店の輪・冒険の道は絞っても出す） */
  const rows = judge(measure(runs)).filter((r) => r.measured || !names.length);
  if (json) console.log(JSON.stringify({ violations, rows }, null, 1));
  else {
    console.log(violations.length ? `決まりを破った（${violations.length}）` : "決まり（G-63）: 破ったものは無い");
    for (const x of violations.slice(0, 30)) console.log(`- ${x}`);
    console.log("");
    console.log(toMarkdown(rows));
  }
  process.exit(violations.length || rows.some((r) => !r.ok) ? 1 : 0);
}
