/**
 * **「ゲームの仕様」のページ（`/me/game-rules`）に出す一覧を、サーバーの表と関数から写す。**（V-X04-1・決定の記録 0132）
 *
 *   node functions/tools/v4book.mjs            # 写したものを出すだけ
 *   node functions/tools/v4book.mjs --write    # site/components/game/v4/book4.gen.ts に書く
 *   node functions/tools/v4book.mjs --check    # ずれていたら 1 で落ちる
 *
 * 終了コード 0=同じ / 1=ずれている / 2=写せなかった。**`v4k.mjs --write` の終わりにも走る**（数を直したときは、そちらの1回で足りる）。
 *
 * ## なぜ写すのか
 *
 * 素材・料理・行き先・店・名所の一覧と、売値・確率・時間の式は `functions/src/game/v4/` に在る。サイトは `functions/` を
 * `import` できないので、面に出すには写しが要る。ここは**サーバーの関数をそのまま呼んで**、名前と、計算し終えた数を写す
 * （式を書き直さない。書き直すと、式が変わった日にこの面だけが前の数を出す）。
 *
 * - 1つの K を読むだけの数（スタミナの上限・手数料など）は写さない。面が `k4.gen.ts` から読む
 * - 料理・アプリ・国・話の題の名前は `site/content/` と物語の台本から取る（名前の正はそちら）
 * - 投げ銭のジュエルと広告が、本番で動いているかは、本番の設定（`functions/.env.live-streaming-d3cac`）から読む
 *
 * ずれたら `functions/selftest/game_v4_pages_selftest.mjs` の「X04-1 一覧の写し」が落ちる。
 */

import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {register} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const REPO = process.env.V4BOOK_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE = join(REPO, "site");
const V4 = join(REPO, "functions", "src", "game", "v4");
const ENV = join(REPO, "functions", ".env.live-streaming-d3cac");
const OUT = process.env.V4BOOK_OUT || join(SITE, "components", "game", "v4", "book4.gen.ts");

/** 写せなかった。**何も書かずに落ちる**（§15） */
function nothing(why) {
  console.error(`写せません: ${why}`);
  process.exit(2);
}

/* TS のまま読む（Node の型の取り除き）。`@/…` と拡張子の無い import を .ts に向ける */
register("data:text/javascript," + encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json")
  ? {...r, importAttributes: {...(ctx.importAttributes || {}), type: "json"}} : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try { return json(await next(spec + ext, ctx), ctx); } catch {}
    }
    throw e;
  }
}`));
process.removeAllListeners("warning");

const from = (dir) => async (file) => {
  try {
    return await import(pathToFileURL(join(dir, file)).href);
  } catch (e) {
    return nothing(`${file} を読めない: ${String(e?.message ?? e).slice(0, 200)}`);
  }
};
const server = from(V4);
const site = from(SITE);

const {K} = await server("k.gen.ts");
const C4 = await server("content4.ts");
const catalog = await server("catalog.ts");
const chapter = await server("chapter.ts");
const cook = await server("cook.ts");
const cooldown = await server("cooldown.ts");
const gather = await server("gather.ts");
const gourmet = await server("gourmet.ts");
const items = await server("items.ts");
const level = await server("level.ts");
const market = await server("market.ts");
const pet = await server("pet.ts");
const photo = await server("photo.ts");
const quality = await server("quality.ts");
const shelf = await server("shelf.ts");
const shop = await server("shop.ts");
const stamina = await server("stamina.ts");
const story = await server("story.ts");
const travel = await server("travel.ts");
const tip4 = await server("tip4.ts");
const buff = await server("buff.ts");
const rules = await server("../rules.gen.ts");
const {recipeBySlug} = await site("content/recipes.ts");
const {APPS, PAST_APPS} = await site("content/apps.ts");
const {COUNTRIES, AHEAD_COUNTRIES} = await site("content/countries.ts");
const {CHAPTERS, chapterLabel} = await site("components/game/v4/story/script.ts");

const STARS = Array.from({length: Number(K["K-53"])}, (_, i) => i + 1);
const LVS = Array.from({length: K["K-51"].cap}, (_, i) => i + 1);
const uniq = (xs) => [...new Set(xs)];

/* ------------------------------------------------------------ 名前 */

const cityName = (id) => C4.CITIES4.find((c) => c.id === id)?.name ?? id;
const country = (slug) => COUNTRIES.find((c) => c.slug === slug)?.name ??
  AHEAD_COUNTRIES.find((c) => c.slug === slug)?.name ?? slug;
const dishName = (id) => recipeBySlug(id)?.name ?? CHAPTERS[`recipe:${id}`]?.title ?? id;
const appName = (slug) => [...APPS, ...PAST_APPS].find((a) => a.slug === slug)?.name ?? slug;
/** 話の番号だけ（「第3話」。中身の物語は題） */
const chapterNo = (id) => {
  const c = CHAPTERS[id];
  return c ? (id.includes(":") ? `「${c.title}」` : c.no) : id;
};

/* ------------------------------------------------------------ 素材・料理 */

const spots = Object.fromEntries(gather.POINT_KINDS.map((k) => [k, gather.SPOT_FOODS[k]]));
const gatherRows = gather.POINT_KINDS.flatMap((kind) =>
  uniq(spots[kind].map((s) => s.food)).map((food) => ({
    kind, food, verb: spots[kind].find((s) => s.food === food).verb,
    spots: spots[kind].filter((s) => s.food === food).length,
    /* 出やすさは場所の数ではなく、同時に採れる数で決まる（採ったポイントは、同じ食材の場所にだけ戻る。`poolsOf`） */
    points: gather.poolsOf(kind).find((p) => p.food === food)?.points.length ?? 0,
  })));

const foods = catalog.FOODS4.map((id) => ({
  id, name: catalog.foodName4(id),
  gather: gatherRows.filter((g) => g.food === id).map((g) => g.verb),
  cities: C4.CITIES4.filter((c) => travel.deckCards(c).includes(id)).map((c) => c.name),
  buy: shop.foodSalePrice(id),
  sell: cook.foodValue(id),
  dishes: cook.RECIPES4.filter((r) => r.uses[id]).length,
}));

const dishes = cook.RECIPES4.map((r) => {
  const given = r.starter ? "はじめの配りもの" :
    items.chapterGiven4({kind: "recipe", id: r.id}) ? chapterNo(C4.CHAPTER_ITEMS4.recipe[r.id].chapter) : null;
  const after = items.SHELF_AFTER4[items.storyId4("recipe", r.id)];
  return {
    /* もらうレシピは、レベルを見ずに持ち物へ入る（レベルは、レシピ屋に並ぶ条件だけ） */
    id: r.id, name: dishName(r.id), level: given ? null : r.tier,
    uses: Object.entries(r.uses).map(([id, n]) => ({id, name: catalog.foodName4(id), n})),
    given, price: given ? null : cook.recipePrice4(r),
    after: after ? chapterNo(after) : null,
    travel: given ? null : cook.recipeTravel4(r),
    sell: STARS.map((s) => cook.dishValue(r, s)),
    eat: STARS.map((s) => stamina.eatGain(cook.ingredientCount(r), s)),
    pet: r.pet,
  };
});

/* ------------------------------------------------------------ 旅 */

const cities = C4.CITIES4.map((c, i) => {
  const cards = travel.deckCards(c);
  return {
    id: c.id, name: c.name, level: travel.cityLevel(i),
    given: C4.CHAPTER_ITEMS4.trip[c.id] ? chapterNo(C4.CHAPTER_ITEMS4.trip[c.id].chapter) : null,
    price: C4.CHAPTER_ITEMS4.trip[c.id] ? null : shelf.tripPrice4(i),
    only: catalog.foodName4(c.regional[0]),
    cards: uniq(cards).map((id) => ({id, name: catalog.foodName4(id), share: cards.filter((x) => x === id).length / cards.length})),
    rares: c.rares.map((id) => ({id, ...catalog.rareInfo4(id)})),
  };
});
/** 山札の枚数。同じ行き先の荷物は、この数ごとにちょうど上の割合になる（`cardAt4`） */
const decks = uniq(C4.CITIES4.map((c) => travel.deckCards(c).length));
if (decks.length !== 1) nothing("山札の枚数が行き先で違う（面は1つの数で書いている）");
const deck = decks[0];
const rides = travel.RIDES4.map((id) => ({
  id, name: travel.RIDE_NAMES[id], level: travel.rideLevel(id), min: travel.rideMs(id) / 60_000,
  items: travel.haulSize(id, 0, 1).items, coins: travel.haulSize(id, 0, 1).coins,
}));

/* ------------------------------------------------------------ 料理の1品・星（サーバーの引きを細かく刻んで数える） */

const FINE = 20_000;
const cookStars = LVS.map((lv) => {
  const n = STARS.map(() => 0);
  for (let i = 0; i < FINE; i++) n[cook.cookStar(lv, (i + 0.5) / FINE) - 1] += 1;
  return n.map((x) => x / FINE);
});
/** 1品の長さ。段ごとの秒の表が在ればレシピの段から、無ければ合図の数から（K-68 の形で決まる） */
const dishMs = (tier) => cook.dishMs(K["K-68"].secByLevel ? tier : cook.signalsOf(tier));
const tiers = K["K-33"].byTier.map((_, i) => ({level: i + 1, signals: cook.signalsOf(i + 1), sec: dishMs(i + 1) / 1000}));
const grace = LVS.map((lv) => cook.graceMs(lv) / 1000);

/* ------------------------------------------------------------ 美食家・名所写真家 */

const meals = shelf.dishTable4().map((r) => ({
  id: r.d.id, name: r.d.name, shop: r.d.shop, city: r.d.city, photo: r.d.photo, street: r.street, rarity: r.rarity, level: r.level,
  given: r.chapter ? chapterNo(C4.CHAPTER_ITEMS4.dish[r.d.id].chapter) : null,
  price: r.chapter ? null : r.price,
}));
const streets = gourmet.STREETS4.map((s) => ({id: s.id, name: s.name}));
/**
 * 1つの通りの席に出る料理の、1席あたりの割合（合計 1）。引き方は `gourmet.ts` の `drawSeat`・`streetDishes` のとおり:
 * 引く対象と重みは `poolOf`、先の席に出た料理は引き直す、出ていない料理が1つも無いときだけ重なる。
 * 料理をぜんぶ持っていて、どれも食べたことがある人の割合。サーバーの `streetDishes` を大勢ぶん呼んだ割合と同じなことは、
 * `functions/selftest/game_v4_pages_selftest.mjs` が見る。
 */
const seatShare = (street, lv) => {
  const pool = gourmet.poolOf(street, lv);
  const seats = gourmet.seatCount();
  const out = {};
  (function draw(seat, p, taken) {
    if (seat === seats) return;
    const left = pool.filter((x) => !taken.includes(x.d.id));
    const from = left.length ? left : pool;
    const sum = from.reduce((a, x) => a + x.w, 0);
    for (const x of from) {
      out[x.d.id] = (out[x.d.id] ?? 0) + p * x.w / sum / seats;
      draw(seat + 1, p * x.w / sum, [...taken, x.d.id]);
    }
  })(0, 1, []);
  return out;
};
const meet = LVS.map((lv) => Object.assign({}, ...gourmet.STREETS4.map((s) => seatShare(s, lv))));

const marks = photo.landmarks4();
const top = LVS[LVS.length - 1];
const pool = photo.landmarkPool4({landmarks: marks.length}, top);
const poolSum = pool.reduce((a, x) => a + x.w, 0);
/* 建てる量は、段の量の表（K-85）が在ればその段、無ければ共同クエストの表（K-60）。どちらも1人あたりの量。
   段は、島クエストの画面に出る点にそろえる（`coop.ts` の `POINT` と同じく、料理1回の点を掛ける） */
const steps = K["K-85"];
/* 効くもの（料理・お店の料理・街・食材と、並びの前の名所の写真）は、点を数える側と同じ `likesOf4` から引く */
const LIKED = {
  d: dishName, o: (id) => meals.find((m) => m.id === id)?.name, t: cityName, m: catalog.foodName4,
  l: (id) => `${marks.find((m) => m.plot.id === id)?.plot.name}の写真`,
};
const liked = (id) => {
  const {keys, shot} = catalog.likesOf4(id);
  return [...keys, ...(shot ? [shot] : [])].map((key) => LIKED[key[0]](key.slice(2)));
};
const landmarks = marks.map((m) => {
  const at = chapter.islandPlots4(chapter.islandOfDate4(m.plot.seen.date)).findIndex((p) => p.id === m.plot.id);
  return {
    id: m.plot.id, name: m.plot.name, country: country(m.plot.country), rarity: m.rarity, level: photo.unlockLv(m.order),
    need: steps ? steps.unit.cook * steps.step[Math.min(at, steps.step.length - 1)] : catalog.goal4(catalog.landmark4(m.plot.id), 1),
    share: (pool.find((x) => x.m.plot.id === m.plot.id)?.w ?? 0) / poolSum,
    likes: steps ? liked(m.plot.id) : [],
  };
});
const shots = LVS.map((lv) => {
  const hit = photo.hitRate(lv);
  const cap = quality.starCap(lv);
  const d = STARS.map(() => 0);
  photo.starDist4(lv).forEach((p, i) => { d[Math.min(cap, i + 1) - 1] += p * hit; });
  return {miss: 1 - hit, stars: d};
});

/* ------------------------------------------------------------ 島クエスト */

const PEOPLE = [1, 3, 5, 10];
const projects = catalog.projects4().filter((p) => p.kind !== "landmark").sort((a, b) => a.kind.localeCompare(b.kind) || a.tier - b.tier)
  .map((p) => ({kind: p.kind, tier: p.tier, count: p.count, need: PEOPLE.map((n) => catalog.goal4(p, n))}));
/* 遊び1回の点（島クエストの画面に出る点と同じ） */
const weights = steps ? steps.unit : K["K-60"].weights;

/* ------------------------------------------------------------ 編集所・売店・市場 */

const some = {video: (r) => meals.find((m) => m.rarity === r)?.id, photo: (r) => landmarks.find((m) => m.rarity === r)?.id};
const media = ["video", "photo"].flatMap((kind) => gourmet.RARITIES4.map((rarity) => {
  const id = some[kind](rarity);
  if (!id) return nothing(`珍しさ ${rarity} の${kind === "video" ? "店の料理" : "名所"}が無い`);
  return {kind, rarity, edit: STARS.map((s) => shop.editReward4(kind, s, rarity)),
    direct: STARS.map((s) => shop.mediaPrice(`${kind === "video" ? "v" : "f"}:${id}:${s}`))};
}));
const editMin = LVS.map((lv) => gourmet.editMs4(lv) / 60_000);
const apps = buff.BUFFS4.map((b) => ({id: b.app, name: appName(b.app), hobby: b.hobby, on: b.on, price: buff.buffPrice(b.app), uses: buff.buffUses(b.app)}));

/* ------------------------------------------------------------ ペット・レベル・物語 */

const pets = rules.PETS.map((p) => ({id: p.id, name: p.name, art: p.art, from: p.from}));
const cares = pet.CARES4.map((id) => ({id, energy: pet.energyCost(id)}));
const tricks = C4.PET_TRICKS4.map((t) => t.name);
const trickNeed = LVS.map((lv) => pet.trickNeed(lv));

/** 表に出す島民レベルの段（表の長さ。ゲームの数ではない） */
const RESIDENT = Array.from({length: 20}, (_, i) => i + 1);
const staminaMax = RESIDENT.map((lv) => cooldown.staminaMax(lv));
/* 機能の名前と絵は、画面の表（`screens/feature4.ts`）から面が引く */
const features = level.FEATURES4.map((f) => ({stage: f.stage, id: f.id}));
const chapters = story.STORY.filter((c) => c.kind === "main").map((c) => ({
  id: c.id, title: chapterLabel(c.id), level: story.levelOfChapter(c),
  xp: story.chapterGate(c.id)?.xp ?? null, coins: story.chapterGate(c.id)?.coins ?? null,
}));
const waits = [
  ...Object.values(story.STORY_WAIT_MS).map((ms) => ({title: CHAPTERS["recipe:hottarakashi-bread"].title, min: ms / 60_000})),
  ...Object.entries(K["K-81"].min).map(([k, min]) => ({title: CHAPTERS[k.replace(/\.\d+$/, "")]?.title ?? k, min})),
];
const starter = cook.starterRecipe();

/* ------------------------------------------------------------ 休む・合図（サーバーの関数に、時間を進めて聞く） */

/**
 * 休む場所で、空から満タンまでの秒（島民レベル1）。休んでいるあいだも、何もしないときの戻りが足されるので、
 * K-75 だけでは出ない。満タンになる最初の ms を `staminaNow` に聞く。
 */
const restFull = (() => {
  const empty = {residentXp: 0, stamina: {v: 0, at: 0}, rest: {at: 0}};
  const full = (ms) => stamina.staminaNow(empty, ms) >= staminaMax[0];
  let hi = 1000;
  while (!full(hi) && hi < 1e9) hi *= 2;
  if (!full(hi)) return nothing("休んでも満タンにならない");
  let lo = 0;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (full(mid)) hi = mid; else lo = mid;
  }
  return hi / 1000;
})();
const rest = {point: restFull / staminaMax[0], full: restFull};
/** 料理を覚えている途中は、合図が押すまで消えないか（消えなければ失敗しない） */
const calm = cook.makePlan(cook.RECIPES4[0], 1, 0).calm === true;

/* ------------------------------------------------------------ ジュエルと広告（本番で動いているかも） */

let yen = 1;
while (rules.jewelsForTip(yen) < 1 && yen < 100_000) yen += 1;
if (rules.jewelsForTip(yen) !== 1) nothing("ジュエル1つが付く額を、投げ銭の式から読めない");
if (!existsSync(ENV)) nothing(`${ENV} が無い`);
const on = (name) => readFileSync(ENV, "utf8").split("\n").some((l) => l.trim() === `${name}=1`);
const jewel = {yen, days: rules.SKIP.jewelDays, live: on("GAME_JEWEL_TIPS")};
const ad = {waitSec: rules.SKIP.adMinMs / 1000, live: on("GAME_ADS_MOCK")};
const tip = {letters: tip4.TIP_LETTERS4, parts: tip4.TIP_PARTS4};

/* ------------------------------------------------------------ 書く */

const BOOK = {
  foods, gather: gatherRows.map((g) => ({...g, name: catalog.foodName4(g.food)})), dishes, cities, deck, rides,
  cookStars, tiers, grace, meals, streets, meet, landmarks, shots, shotsPerTurn: photo.SHOTS4,
  people: PEOPLE, activeDays: rules.QUEST.activeDays, projects, weights, media, editMin, apps,
  market: {kinds: market.MARKET_KINDS4.map((k) => k.what), lots: market.MARKET_LOTS4, buyMax: market.MARKET_BUY_MAX4, unclaimed: market.MARKET_UNCLAIMED4,
    feeMin: market.marketFee4(1)},
  pets, cares, tricks, trickNeed, staminaMax, rest, calm, features, chapters, waits,
  starter: starter ? {id: starter.id, name: dishName(starter.id)} : null, jewel, ad, tip,
};

/* 空の一覧・数でない数のまま写さない（読み方が外れると、中身の無い表が静かに出る） */
(function look(v, path) {
  if (typeof v === "number" && !Number.isFinite(v)) nothing(`${path} が数でない`);
  if (v === undefined) nothing(`${path} が無い`);
  if (Array.isArray(v) && !v.length && !/\.(gather|cities|rares|likes)$/.test(path)) nothing(`${path} が空`);
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) look(x, `${path}.${k}`);
})(BOOK, "一覧");

/** 小さな端数の字（0.30000000000000004）を写しに残さない */
const tidy = (_, v) => typeof v === "number" ? Number(v.toPrecision(12)) : v;
const row = (v) => JSON.stringify(v, tidy);
const body = Object.entries(BOOK).map(([k, v]) => Array.isArray(v) && typeof v[0] === "object" ?
  `  ${k}: [\n${v.map((x) => `    ${row(x)},`).join("\n")}\n  ],` : `  ${k}: ${row(v)},`).join("\n");

const text = `/**
 * **手で直さない。正本は functions/src/game/v4/ の表と関数**（「ゲームの仕様」のページ \`Rules4.tsx\` の一覧。V-X04-1）
 *
 * \`functions/tools/v4book.mjs --write\`（\`v4k.mjs --write\` の終わりにも走る）が、サーバーの関数を呼んで写したもの。
 * ずれたら \`functions/selftest/game_v4_pages_selftest.mjs\` が落ちる。
 */

import type { Feature4 } from "./api4";

export type Rarity4 = "common" | "uncommon" | "rare";
/** 並びの番号は、趣味のレベル − 1（\`cookStars\`・\`grace\`・\`meet\`・\`shots\`・\`editMin\`・\`trickNeed\`）か、星 − 1（\`sell\`・\`eat\`・\`edit\`・\`direct\`・\`stars\`） */
export type Book4 = {
  foods: { id: string; name: string; gather: string[]; cities: string[]; buy: number | null; sell: number; dishes: number }[];
  /** \`spots\` は場所の数、\`points\` は同時に採れる数 */
  gather: { kind: string; food: string; verb: string; spots: number; points: number; name: string }[];
  /** \`level\`・\`travel\` は、レシピ屋に並ぶレベル（もらうレシピは null） */
  dishes: {
    id: string; name: string; level: number | null; uses: { id: string; name: string; n: number }[]; given: string | null; price: number | null;
    after: string | null; travel: number | null; sell: number[]; eat: number[]; pet: boolean;
  }[];
  cities: {
    id: string; name: string; level: number; given: string | null; price: number | null; only: string;
    cards: { id: string; name: string; share: number }[]; rares: { id: string; name: string; art: string | null }[];
  }[];
  /** 荷物の食材が、ちょうど \`cities.cards\` の割合になる個数（山札の枚数） */
  deck: number;
  rides: { id: string; name: string; level: number; min: number; items: number; coins: number }[];
  cookStars: number[][];
  tiers: { level: number; signals: number; sec: number }[];
  grace: number[];
  meals: {
    id: string; name: string; shop: string; city: string; photo: string; street: string; rarity: Rarity4; level: number;
    given: string | null; price: number | null;
  }[];
  streets: { id: string; name: string }[];
  /** 料理 → その通りの1席に出る割合（まだ出会えない料理は無い） */
  meet: Record<string, number>[];
  /** \`need\` は1人あたりの建てる量、\`share\` は全部の名所が撮れるときの出やすさ */
  landmarks: { id: string; name: string; country: string; rarity: Rarity4; level: number; need: number; share: number; likes: string[] }[];
  shots: { miss: number; stars: number[] }[];
  shotsPerTurn: number;
  /** \`projects.need\` の並び（島の人数） */
  people: number[];
  /** 島で遊んでいる人数に数える、直近の日数 */
  activeDays: number;
  projects: { kind: string; tier: number; count: string; need: number[] }[];
  weights: Record<string, number>;
  media: { kind: "video" | "photo"; rarity: Rarity4; edit: number[]; direct: number[] }[];
  editMin: number[];
  apps: { id: string; name: string; hobby: string; on: string; price: number; uses: number }[];
  market: { kinds: string[]; lots: number[]; buyMax: number; unclaimed: number; /** 手数料の最低額 */ feeMin: number };
  pets: { id: string; name: string; art: string; from: string }[];
  cares: { id: string; energy: number }[];
  tricks: string[];
  trickNeed: number[];
  /** 島民レベル − 1 の並び */
  staminaMax: number[];
  /** 休む場所で1戻るまで・空から満タンまでの秒（島民レベル1。何もしないときの戻りも足した速さ） */
  rest: { point: number; full: number };
  /** 料理を覚えている途中は、合図が押すまで消えないか */
  calm: boolean;
  features: { stage: string; id: Feature4 }[];
  chapters: { id: string; title: string; level: number; xp: number | null; coins: number | null }[];
  waits: { title: string; min: number }[];
  starter: { id: string; name: string } | null;
  /** \`live\` は、本番の設定で動いているか */
  jewel: { yen: number; days: number; live: boolean };
  ad: { waitSec: number; live: boolean };
  /** 付箋の特典が付く長さと、書いてあることの数（決定の記録 0138） */
  tip: { letters: number; parts: number };
};

export const BOOK4: Book4 = {
${body}
};
`;

const count = `素材 ${foods.length}・料理 ${dishes.length}・行き先 ${cities.length}・店の料理 ${meals.length}・名所 ${landmarks.length}`;
if (process.argv.includes("--check")) {
  if ((existsSync(OUT) ? readFileSync(OUT, "utf8") : "") !== text) {
    console.error(`ずれています: ${OUT} を node functions/tools/v4book.mjs --write で写し直してください`);
    process.exit(1);
  }
  console.log(`同じです（${count}）`);
} else if (process.argv.includes("--write")) {
  writeFileSync(OUT, text);
  console.log(`書きました: ${OUT}（${count}）`);
} else {
  process.stdout.write(text);
}
