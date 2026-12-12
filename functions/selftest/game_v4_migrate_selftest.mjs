/**
 * **島のくらし Ver.4 への移行が、移行の設計（`docs/island-game-v4-migration.md`）どおりか。**
 *
 *     node functions/selftest/game_v4_migrate_selftest.mjs
 *     BREAK=s05 node functions/selftest/game_v4_migrate_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている・約束に見張りの無いものがある）。
 *
 * 本物の `lib/game/v4/*.js`（変換）と `lib/game/reducer.js`（いまの受け取りの計算）を、
 * 偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない（VM-37）。
 *
 * - 4.1 見本の書類15件（S-01〜S-15）: 期待する結果は、この見張りが**いまの決まり**
 *   （`rules.gen`）と K から別に計算する（変換の関数の答えを写さない）
 * - 4.2 冪等（I-1〜I-3）: 2回流す・途中で止めて流し直す・戻しを2回流す
 * - 4.4 件数の突き合わせ（C-01〜C-12）: 正しい移行で通り、わざと崩した「後」で落ちる
 * - 4.5 `lifeOf` の落とし穴（L-1・L-2）
 * - そのほか: 57行の行き先・K の写し・K-62 の前提・置き場の名前・目印・下見・実行の記録・
 *   ご判断待ちの分岐（6.2・6.3）
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写しで回し直して、狙った確かめだけが赤くなるかを見る（§15）。
 * 最後に、表0-1 の約束（約1〜約13）ごとの見張りの表を出し、見張りの無い約束があれば 2 で終わる。
 */

import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {FUNCTIONS, REPO, blind, build, load, makeDb, runAll} from "./game_harness.mjs";

build();

/** 移行の時刻（保守の窓の中） */
const T = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const CTX = {now: T};
const SLUG = "assassins-pasta";
const SLUG2 = "chicken-cream-stew";

/* ================================================================ 読み込み */

/* 読み込みの道（細工が当たる lib の名前）。細工は道の中の名前にだけ渡す */
const CHAIN = {
  "game/rules.gen": ["game/rules.gen"],
  "game/reducer": ["game/reducer", "game/rules.gen"],
  "game/v4/k.gen": ["game/v4/k.gen"],
  "game/v4/shape": ["game/v4/shape"],
  "game/v4/catalog": ["game/v4/catalog", "game/rules.gen", "game/v4/k.gen", "game/v4/shape"],
};
CHAIN["game/v4/migrate"] = ["game/v4/migrate", "game/v4/answers", "game/reducer",
  ...CHAIN["game/v4/catalog"]];
CHAIN["game/v4/store"] = ["game/v4/store", ...CHAIN["game/v4/migrate"]];
CHAIN["game/v4/read"] = ["game/v4/read", ...CHAIN["game/v4/migrate"]];

const only = (patches, chain) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => chain.includes(k)));
const merge = (a, b) => {
  const out = {...a};
  for (const [k, v] of Object.entries(b)) out[k] = [...(out[k] ?? []), ...v];
  return out;
};

const cache = new Map();
/**
 * 細工を当てた一式を読み込む（同じ細工なら控えを返す）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const one = (name) => load(name, {holder: {}, patches: only(patches, CHAIN[name])});
  const env = {
    patches,
    R: one("game/rules.gen"),
    reducer: one("game/reducer"),
    K: one("game/v4/k.gen").K,
    S: one("game/v4/shape"),
    C: one("game/v4/catalog"),
    M: one("game/v4/migrate"),
    st: one("game/v4/store"),
    rd: one("game/v4/read"),
    /** 細工を足して読み直す（S-06 の対応表・L-1 の偽の一覧） */
    with: (extra) => envOf(merge(patches, extra)),
  };
  cache.set(key, env);
  return env;
}

/* いまの口の名前（細工を当てない。置き場の名前の確かめだけに使う） */
const LEDGER = load("game/ledger", {holder: {}});
const STORE3 = load("game/store", {holder: {}});
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const KCHECK = spawnSync(process.execPath, [join(FUNCTIONS, "tools/v4k.mjs"), "--check"],
  {encoding: "utf8"});

/* ================================================================ 見本 */

const P = (uid) => `gamePlayers/balkans_${uid}`;

/**
 * 始めた人の書類（いまの形）。
 * @param {string} uid 偽の uid
 * @param {object} extra 足す欄
 * @return {object} 中身
 */
function player(uid, extra = {}) {
  return {
    island: "balkans", uid, made: T - 100 * H, coins: 100,
    bag: {"m:flour": 2}, bagAt: {"m:flour": T - 50 * H}, recipes: [SLUG], seen: [],
    cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0}, dex: {},
    seeds: ["flour"], fert: 0, farmN: 0, hens: {}, stoves: {}, farm: {},
    wear: {dish: null, x: 0.5, y: 0.5, s: 1}, pets: [], petState: {}, walkAt: 0,
    rares: {}, tutorial: {cook: false, errand: false},
    deck: {seed: 777, drawn: 0, count: 0}, ads: {day: "2026-12-19", n: 1},
    stall: {day: "2026-12-19", n: 2, sold: 0, coins: 0}, jewelDebt: 0,
    ops: [], rev: 3, updatedAt: T - H,
    ...extra,
  };
}

/** 島の書類（いまの形）。開いた施設・名所・進んでいる島クエスト */
function islandDoc() {
  return {
    island: "balkans",
    cooks: {[SLUG]: 6}, harvests: {flour: 30}, errands: {s: 4, m: 2},
    open: {"field-1": T - 90 * H, "field-2": T - 80 * H, "field-3": T - 70 * H,
      "hen-2": T - 60 * H, "stove-1": T - 95 * H, "stove-2": T - 50 * H,
      "white-stairs": T - 40 * H},
    base: {}, people: {}, first: T - 99 * H, rolledAt: T - H,
  };
}

/**
 * 島クエスト（作物を含む名所の予定地）を、割合 `ratio` 前後まで進めた島と数え札。
 * @param {object} env 一式
 * @param {number} people 始まったときの人数
 * @return {{snap: object, ratio: number, id: string}} 写しと、いまの決まりで読んだ割合
 */
function questIsland(env, people) {
  const {R} = env;
  const id = "queue-diner";
  const plot = R.PLOTS.find((p) => p.id === id);
  if (!plot) blind(`予定地 ${id} が無い`);
  const zero = {cooks: {}, errands: {}, harvests: {}};
  const base = {[id]: {...R.questSnapshot(plot.needs, zero), "t:placed": T - 30 * H}};
  const tally = {cooks: {}, errands: {}, harvests: {}};
  for (const n of plot.needs) {
    const g = R.questGoal(n, people);
    const have = Math.round(g * 0.4);
    if (n.kind === "dish") tally.cooks[n.slug] = (tally.cooks[n.slug] ?? 0) + have;
    if (n.kind === "crop") tally.harvests[n.crop] = (tally.harvests[n.crop] ?? 0) + have;
  }
  const isl = {...islandDoc(), base, people: {[id]: people}};
  const t = R.questTotal({id, needs: plot.needs}, {...tally, base, people: {[id]: people}});
  const snap = {
    "gameIsland/balkans": isl,
    "gameIsland/balkans/shards/0": {cooks: tally.cooks, harvests: tally.harvests,
      errands: {}, active: {}},
  };
  return {snap, ratio: t.have / t.need, id};
}

/**
 * 移行の全部を通す見本の写し（始めていない人・写し済み・第1版の書類は入れない。
 * それぞれの見本の足で別に確かめる）。
 * @param {object} env 一式
 * @return {object} 写し
 */
function sample(env) {
  const {R} = env;
  const s = {
    [P("a1")]: player("a1", {
      hens: {"hen-1": {tier: "m", startedAt: T - 5 * H, endsAt: T - 3 * H}},
      stoves: {"stove-1": {slug: SLUG, startedAt: T - 2 * H, endsAt: T - H}},
      farm: {"field-1": {crop: "flour", startedAt: T - 9 * H, endsAt: T - H, fert: true}},
      seeds: ["flour", "tomato"], fert: 2, farmN: 3, cooked: {[SLUG]: 2},
      bag: {"m:flour": 3, "m:veg": 3, [`d:${SLUG}`]: 1}, rares: {gear: 1},
      xp: {errand: 1100, cook: 300, farm: 120, pet: 0},
      dex: {"c:flour": T - 70 * H, "m:flour": T - 80 * H, [`d:${SLUG}`]: T - 60 * H},
      pets: ["kuro"], petState: {kuro: {full: 20, sick: true}}, walkAt: T - 2 * H,
    }),
    [P("a2")]: player("a2", {
      hens: {"hen-1": {tier: "s", startedAt: T - H, endsAt: T + H},
        "hen-2": {tier: "l", startedAt: T - 2 * H, endsAt: T + 6 * H}},
      deck: {seed: 31337, drawn: 5, count: 2}, xp: {errand: 600, cook: 50, farm: 0, pet: 0},
    }),
    [P("a3")]: player("a3", {
      stoves: {"stove-1": {slug: SLUG2, startedAt: T - H, endsAt: T + H}},
      recipes: [SLUG, SLUG2], cooked: {[SLUG2]: 1}, dex: {[`d:${SLUG2}`]: T - 9 * H},
    }),
    [P("a4")]: player("a4", {coins: 5, seeds: ["flour", "onion", "garlic"], fert: 1}),
    [`${P("a1")}/jewels/g1`]: {n: 120, left: 80, at: T - 40 * H, island: "balkans"},
    [`${P("a4")}/jewels/g2`]: {n: 60, left: 60, at: T - 20 * H, island: "balkans"},
    "gameIsland/balkans": islandDoc(),
    "gameIsland/balkans/shards/0": {cooks: {[SLUG]: 4}, harvests: {flour: 20},
      errands: {s: 3, m: 2}, active: {a1: T - H}},
    "gameIsland/balkans/shards/1": {cooks: {[SLUG]: 2}, harvests: {flour: 10},
      errands: {s: 1}, active: {a2: T - 2 * H}},
    "gameListings/l1": {key: `d:${SLUG}`, price: 120, step: 0, qty: 2, left: 1, sold: 1,
      proceeds: 110, live: true, status: "open", island: "balkans", seller: "a1",
      createdAt: T - 10 * H, expiresAt: T + 10 * H, updatedAt: T - H},
    "gameListings/l2": {key: "m:flour", price: 30, step: 1, qty: 3, left: 3, sold: 0,
      proceeds: 0, live: true, status: "open", island: "balkans", seller: "a4",
      createdAt: T - 10 * H, expiresAt: T + 10 * H, updatedAt: T - H},
  };
  if (!R.STOVES.length) blind("かまどの一覧が空");
  return s;
}

/* ================================================================ 道具 */

const eq = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
/**
 * 鍵の順をそろえる（比べるため）。
 * @param {*} v 値
 * @return {*} そろえた値
 */
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  }
  return v;
}
const need = (cond, why) => {
  if (!cond) throw new Error(why);
};
/**
 * 1件を写す（写せなければ投げる）。
 * @param {object} env 一式
 * @param {object} raw 書類
 * @param {object} answers 答え
 * @return {object} 書く中身
 */
function one(env, raw, answers) {
  const r = env.M.migratePlayer(structuredClone(raw), {now: T, answers});
  need(r.kind === "write", `写らない: ${r.kind} ${JSON.stringify(r.unknown ?? r.why)}`);
  return r.doc;
}
/**
 * 偽の置き場に写しを置く。
 * @param {object} snap 写し
 * @param {object} sw 目印（null なら置かない）
 * @return {Promise<object>} `makeDb()` の一式
 */
async function seed(snap, sw = {mode: "stop", cutoverAt: T}) {
  const f = makeDb();
  for (const [p, d] of Object.entries(snap)) await f.db.doc(p).set(structuredClone(d));
  if (sw) await f.db.doc("gameConfig/switch").set(sw);
  f.stats.writes.length = 0;
  return f;
}
const dump = (f) => Object.fromEntries([...f.docs].map(([p, d]) => [p, d.v]));
const GAME = (p) => /^(gamePlayers|gameIsland|gameListings)\//.test(p);
const itemsOf = (cards) => {
  const out = {};
  for (const c of cards) out[`m:${c}`] = (out[`m:${c}`] ?? 0) + 1;
  return out;
};
const k04 = (env, ev) => env.K["K-04"].find((s) => s.ev === ev).xp;

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ------------------------------------------------------------ 4.1 見本の書類 */

add("S-01 始めていない書類は1バイトも書かない・台帳はそのまま", async (env) => {
  const {M} = env;
  const raw = {island: "balkans", uid: "n1", jewelDebt: 30};
  const snap = {[P("n1")]: raw, [`${P("n1")}/jewels/g9`]: {n: 30, left: 30, at: T - H},
    [P("a4")]: player("a4")};
  const plan = M.planMigrate(structuredClone(snap), CTX);
  need(!plan.stops.length, `止まった: ${plan.stops.join(" ")}`);
  need(!(P("n1") in plan.writes), "始めていない書類を書く予定にした");
  const f = await seed(snap);
  await env.st.runMigrate(f.db, "apply", CTX, "run-s01");
  need(eq(f.docs.get(P("n1")).v, raw), "始めていない書類が変わった");
  need(!f.stats.writes.some((p) => p.includes("/jewels/") || p === P("n1")),
    "始めていない書類か台帳に書いた");
  const isJ = (p) => p.includes("/jewels/");
  need(M.fingerprint(snap, isJ) === M.fingerprint(dump(f), isJ), "台帳の指紋が変わった");
  return true;
});

add("S-02 出ている冒険2件が、いまの計算の持ち帰りで受け取れる旅になる", (env) => {
  const {R} = env;
  const hens = {"hen-1": {tier: "m", startedAt: T - 5 * H, endsAt: T - 3 * H},
    "hen-2": {tier: "l", startedAt: T - H, endsAt: T + 7 * H}};
  const deck = {seed: 4242, drawn: 3, count: 1};
  const doc = one(env, player("s02", {hens, deck}));
  let drawn = deck.drawn;
  let count = deck.count;
  const rares = {};
  for (const [hen, trip] of [["hen-1", "trip-1"], ["hen-2", "trip-2"]]) {
    const j = hens[hen];
    const h = R.errandHaul(deck.seed, drawn, count, j.tier, 0);
    const roll = R.rareRoll(deck.seed, count, j.tier);
    const rare = roll === null ? null : R.rareFor(roll, rares);
    if (rare) rares[rare.id] = (rares[rare.id] ?? 0) + 1;
    drawn += h.cards.length;
    count += 1;
    const t = doc.trips[trip];
    need(t && t.old === true && t.city === null, `${trip} が旅になっていない`);
    need(eq(t.haul.items, itemsOf(h.cards)), `${trip} の持ち帰りがいまの計算と違う`);
    need(t.haul.coins === h.coins, `${trip} のコインがいまの計算と違う`);
    need(t.rare === (rare ? rare.id : null), `${trip} のめずらしい品が違う`);
    need(t.endsAt === j.endsAt && t.startedAt === j.startedAt, `${trip} の時刻が動いた`);
  }
  need(Object.keys(doc.trips).length === 2, "旅が2件でない");
  need(doc.deck === undefined && doc.hens === undefined, "山札か野鳥の欄が残った");
  need(doc.coins === 100, "旅の持ち帰りを移行で持ち物に入れた");
  return true;
});

add("S-03 仕上がった調理が皿になり、図鑑・島の料理の数え・経験値が付く", (env) => {
  const {R, C, K, M} = env;
  const raw = player("s03", {stoves: {"stove-1": {slug: SLUG, startedAt: T - 2 * H,
    endsAt: T - H}}, tutorial: {cook: true, errand: false}});
  const snap = {[P("s03")]: raw, "gameIsland/balkans": islandDoc(),
    "gameIsland/balkans/shards/0": {cooks: {[SLUG]: 4}, errands: {}, harvests: {}}};
  const plan = M.planMigrate(snap, CTX);
  need(!plan.stops.length, `止まった: ${plan.stops.join(" ")}`);
  const doc = plan.writes[P("s03")];
  const key = `d:${SLUG}:${K["K-61"]}`;
  need(doc.bag[key] === 1, `持ち物に ${key} が1つでない`);
  need(doc.cooked[SLUG] === 1, "作った回数が1増えていない");
  need(doc.dex[`d:${SLUG}`] === T && doc.best[`d:${SLUG}`] === K["K-61"], "図鑑か最高品質が無い");
  const disc = R.dexHobby(R.dexKey.dish(SLUG)) === "cook" ? R.DISCOVERY_XP : 0;
  const want = C.mapXp("cook", R.cookXp(SLUG) + disc);
  need(doc.xp.cook === want, `クッキングの経験値 ${doc.xp.cook}（期待 ${want}）`);
  need(doc.intro.done.cook === T, "調理を受け取ったのに料理の手順が終わっていない");
  const isl = plan.writes["gameIsland/balkans"];
  const sh = plan.writes["gameIsland/balkans/shards/0"];
  need(sh.cooks[SLUG] === 5 && sh.counts.cook === 5, "数え札に移行の皿が足されていない");
  need(isl.counts.cook === 5, "島の counts.cook に移行の皿が足されていない");
  return true;
});

add("S-04 実った区画が、いまの収穫の数の食材になり、園芸の経験値は legacy に残る", (env) => {
  const {R} = env;
  const raw = player("s04", {farm: {"field-1": {crop: "flour", startedAt: T - 9 * H,
    endsAt: T - H, fert: true}}, farmN: 4, deck: {seed: 999, drawn: 0, count: 0},
  xp: {errand: 0, cook: 0, farm: 300, pet: 0}});
  const doc = one(env, raw);
  const n = R.harvestYield(999, 4, true);
  need(doc.bag["m:flour"] === 2 + n, `小麦が ${doc.bag["m:flour"]}（期待 ${2 + n}）`);
  need(doc.farm === undefined && doc.farmN === undefined, "farm か farmN が残った");
  const disc = R.dexHobby(R.dexKey.crop("flour")) === "farm" ? R.DISCOVERY_XP : 0;
  need(doc.legacy.farmXp === 300 + R.farmXp("flour") + disc,
    `legacy.farmXp ${doc.legacy.farmXp}`);
  need(doc.legacy.harvest["m:flour"] === n, "収穫の控えが違う");
  return true;
});

add("S-05 種の袋と肥料がいまの値段でコインに返る", (env) => {
  const {R} = env;
  const doc = one(env, player("s05", {seeds: ["flour", "tomato", "onion"], fert: 3}));
  const want = R.seedPrice("tomato") + R.seedPrice("onion") + 3 * R.fertilizerPrice();
  need(doc.legacy.refund === want, `払い戻し ${doc.legacy.refund}（期待 ${want}）`);
  need(doc.coins === 100 + want, `コイン ${doc.coins}（期待 ${100 + want}）`);
  need(doc.seeds === undefined && doc.fert === undefined, "seeds か fert が残った");
  return true;
});

add("S-06 m:veg は野菜に配り直し、一覧に無い鍵は対応表で写すか止まる", (env) => {
  const mapped = env.with({"game/v4/catalog":
    [["exports.FOOD_MAP = {};", "exports.FOOD_MAP = {\"old-herb\": \"tomato\"};"]]});
  const raw = player("s06", {bag: {"m:veg": 2, "m:old-herb": 1, "m:tomato": 1},
    bagAt: {"m:old-herb": T - 2 * H}});
  const doc = one(mapped, raw);
  need(doc.bag["m:onion"] === 1 && doc.bag["m:carrot"] === 1, "m:veg が野菜に配り直されない");
  need(doc.bag["m:tomato"] === 2 && doc.bagAt["m:tomato"] === T - 2 * H,
    "対応表の鍵が写し先に入らない");
  need(!("m:veg" in doc.bag) && !("m:old-herb" in doc.bag), "古い鍵が残った");
  const plan = env.M.planMigrate({[P("s06")]: raw}, CTX);
  need(plan.stops.includes("人:bag:m:old-herb") && !Object.keys(plan.writes).length,
    "対応表に無い鍵で止まらない");
  return true;
});

add("S-07 趣味のレベルを下げず、野鳥冒険とクッキングを switch で開く", (env) => {
  const {R, C} = env;
  const doc = one(env, player("s07", {xp: {errand: 600, cook: 50, farm: 0, pet: 0}}));
  need(C.level4(doc.xp.travel) >= R.hobbyLevel("errand", 600), "旅歩きのレベルが下がった");
  need(C.level4(doc.xp.cook) >= R.hobbyLevel("cook", 50), "クッキングのレベルが下がった");
  need(doc.hobbies.travel?.by === "switch" && doc.hobbies.cook?.by === "switch",
    "旅歩きとクッキングが switch で開いていない");
  return true;
});

add("S-08 ペットは残り、病気は治り満腹度は上限・walkAt は消える（U-04 B）", (env) => {
  const {R, K} = env;
  const doc = one(env, player("s08", {pets: ["kuro"], petState: {kuro: {full: 0, sick: true}},
    walkAt: T - H}));
  need(eq(doc.pets, ["kuro"]), "ペットが残っていない");
  const p = doc.petState.kuro;
  need(eq(p, {full: R.PET.full, bond: 0, energy: K["K-17"].max, energyAt: T, care: {},
    tricks: {}}), `ペットの状態が違う: ${JSON.stringify(p)}`);
  need(doc.walkAt === undefined, "walkAt が残った");
  need(doc.hobbies.pet?.by === "switch", "ペットの趣味が開いていない");
  return true;
});

add("S-09 着せ替えの品・位置・大きさを保ち、キャラクターの書類は書かない", (env) => {
  const {M} = env;
  const a = player("s09a", {wear: {dish: SLUG, x: 0.31, y: 0.62, s: 1.4}});
  const b = player("s09b", {wear: {dish: "gear", x: 0.2, y: 0.7, s: 0.8, pet: "kuro"},
    pets: ["kuro"], rares: {gear: 1}});
  const snap = {[P("s09a")]: a, [P("s09b")]: b, "characters/c1": {wearing: {dish: SLUG}}};
  const plan = M.planMigrate(snap, CTX);
  const wa = plan.writes[P("s09a")]?.wear;
  const wb = plan.writes[P("s09b")]?.wear;
  need(eq(wa, {item: `d:${SLUG}`, x: 0.31, y: 0.62, s: 1.4, pet: null}), `料理: ${JSON.stringify(wa)}`);
  need(eq(wb, {item: "r:gear", x: 0.2, y: 0.7, s: 0.8, pet: "kuro"}), `珍品: ${JSON.stringify(wb)}`);
  need(!Object.keys(plan.writes).some((p) => p.startsWith("characters/")), "キャラクターを書いた");
  return true;
});

add("S-10 期限の過ぎた出品の鍵が星つきになり、preKey に元の鍵", (env) => {
  const {M, C, K} = env;
  const raw = {key: `d:${SLUG}`, price: 90, step: 2, qty: 3, left: 1, sold: 2, proceeds: 170,
    live: true, status: "expired", island: "balkans", seller: "s10",
    createdAt: T - 90 * H, expiresAt: T - 10 * H, updatedAt: T - 9 * H};
  const r = M.migrateListing(structuredClone(raw));
  need(r.kind === "write", `写らない: ${r.kind}`);
  const want = `d:${SLUG}:${K["K-61"]}`;
  need(r.doc.key === want && r.doc.preKey === raw.key, `鍵 ${r.doc.key} / ${r.doc.preKey}`);
  need(C.knownBagKey4(r.doc.key), "写した鍵を Ver.4 の持ち物で読めない");
  const rest = {...r.doc};
  delete rest.key;
  delete rest.preKey;
  const was = {...raw};
  delete was.key;
  need(eq(rest, was), "鍵のほかの欄が変わった");
  const done = M.migrateListing({...raw, live: false, status: "closed"});
  need(done.kind === "skip", "受け取り済みの出品を書いた");
  return true;
});

add("S-11 v が 4 の書類は書かない", (env) => {
  const {M} = env;
  const v4 = one(env, player("s11"));
  const r = M.migratePlayer(structuredClone(v4), CTX);
  need(r.kind === "skip" && r.why === "already", `写し済みを ${r.kind} にした`);
  return true;
});

add("S-12 操作の控え32件の番号が残り got が外れ、済みと読める", (env) => {
  const ops = Array.from({length: 32}, (_, i) => ({op: `op-${i}`, got: {coins: i}}));
  const doc = one(env, player("s12", {ops}));
  need(doc.ops.length === 32, `控えが ${doc.ops.length} 件`);
  need(doc.ops.every((o, i) => eq(o, {op: `op-${i}`, old: true})), "got が残ったか印が無い");
  need(env.rd.opDone4(doc, "op-7") && !env.rd.opDone4(doc, "op-x"), "済みと読めない");
  return true;
});

add("S-13 第1版の errand が旅になり、errand・orders・shelf は消える", (env) => {
  const {R} = env;
  const raw = player("s13", {errand: {tier: "s", startedAt: T - 2 * H, endsAt: T - H},
    orders: [{slug: SLUG}], shelf: {a: 1}, deck: {seed: 55, drawn: 0, count: 0}});
  delete raw.hens;
  const doc = one(env, raw);
  const h = R.errandHaul(55, 0, 0, "s", 0);
  need(doc.trips["trip-1"]?.old === true, "第1版の用事が旅になっていない");
  need(eq(doc.trips["trip-1"].haul.items, itemsOf(h.cards)), "持ち帰りがいまの計算と違う");
  for (const k of ["errand", "orders", "shelf", "hens"]) {
    need(doc[k] === undefined, `${k} が残った`);
  }
  return true;
});

add("S-14 島の開きを K-67 で写し、進んでいる島クエストの割合を保つ", (env) => {
  const {M, C, K} = env;
  const {snap, ratio, id} = questIsland(env, 2);
  const r = M.planMigrate(snap, CTX);
  need(!r.stops.length, `止まった: ${r.stops.join(" ")}`);
  const isl = r.writes["gameIsland/balkans"];
  const o = islandDoc().open;
  const tiers = (kind) => C.projects4().filter((p) => p.kind === kind).map((p) => p.tier)
    .sort((x, y) => x - y);
  /* K-67: 開いた畑（はじめの区画を除く）を旅枠の次の段へ、尽きたらコンロの次の段へ */
  const open = {"stove-1": o["stove-1"], "stove-2": o["stove-2"], "trip-2": o["hen-2"],
    "white-stairs": o["white-stairs"]};
  for (const f of ["field-2", "field-3"]) {
    const free = (kind, pre) => tiers(kind).map((t) => `${pre}-${t}`).find((x) => !(x in open));
    const to = free(K["K-67"].to, "trip") ?? free(K["K-67"].overflow, "stove");
    open[to] = o[f];
  }
  need(eq(isl.open, open), `開き: ${JSON.stringify(isl.open)}（期待 ${JSON.stringify(open)}）`);
  need(isl.legacy.open["field-1"] === o["field-1"], "はじめの区画が控えに無い");
  const p = C.landmark4(id);
  const now = C.progress4(p, isl.counts, isl.base[id]) / C.goal4(p, isl.people[id]);
  need(Math.abs(now - ratio) < 1e-9, `進み ${now}（いま ${ratio}）`);
  need(ratio > 0.3 && ratio < 0.5, `見本の割合が4割前後でない: ${ratio}`);
  need(isl.base[id]["t:placed"] === T - 30 * H, "置いた時刻が消えた");
  return true;
});

add("S-15 冒険を受け取ったことのある人は旅の手順を終えた扱い（M-2 B）", (env) => {
  const raw = player("s15", {tutorial: {cook: true, errand: false}});
  const doc = one(env, raw);
  need(doc.intro.done.dispatch === T && doc.intro.done.cook === undefined,
    `手順: ${JSON.stringify(doc.intro.done)}`);
  need(doc.residentXp === k04(env, "dispatch"), `島民経験値 ${doc.residentXp}`);
  need(doc.tutorial === undefined && doc.starterAt === raw.made, "tutorial か starterAt が違う");
  return true;
});

/* ------------------------------------------------------------ 4.2 冪等 */

add("I-1 2回流すと、2回目は1件も書かず指紋が同じ", async (env) => {
  const {M, st} = env;
  const f = await seed(sample(env));
  const r1 = await st.runMigrate(f.db, "apply", CTX, "run-1");
  need(r1.wrote > 0 && !r1.stops.length, `1回目が書かない: ${r1.why}`);
  const f1 = M.fingerprint(dump(f), GAME);
  f.stats.writes.length = 0;
  const r2 = await st.runMigrate(f.db, "apply", CTX, "run-2");
  need(!r2.stops.length, `2回目が止まった: ${r2.stops.join(" ")}`);
  need(r2.wrote === 0 && !f.stats.writes.some(GAME), `2回目に ${r2.wrote} 件書いた`);
  need(M.fingerprint(dump(f), GAME) === f1, "2回目で指紋が変わった");
  return true;
});

add("I-2 途中で止めて流し直しても、1人1回ずつ（払い戻し・旅・皿が二重にならない）", async (env) => {
  const {M, st} = env;
  const snap = sample(env);
  const f = await seed(snap);
  const players = Object.keys(snap).filter((p) => /^gamePlayers\/[^/]+$/.test(p)).sort();
  f.faults.push({when: (x) => x.path === players[3], err: new Error("止めた")});
  let stopped = false;
  try {
    await st.runMigrate(f.db, "apply", CTX, "run-1");
  } catch {
    stopped = true;
  }
  need(stopped, "途中で止まらなかった（偽物が壊れている）");
  need(players.slice(0, 3).every((p) => f.docs.get(p).v.v === 4) &&
    f.docs.get(players[3]).v.v === undefined, "3人目まで写した形になっていない");
  await st.runMigrate(f.db, "apply", CTX, "run-2");
  const pure = M.planMigrate(snap, CTX);
  for (const p of players) {
    const got = f.docs.get(p).v;
    const want = pure.writes[p];
    need(got.coins === want.coins && got.legacy.refund === want.legacy.refund,
      `${p.slice(-2)} のコインか払い戻しが二重`);
    need(Object.keys(got.trips).length === Object.keys(want.trips).length,
      `${p.slice(-2)} の旅の数が違う`);
  }
  const isl = f.docs.get("gameIsland/balkans").v;
  need(isl.counts.cook === pure.writes["gameIsland/balkans"].counts.cook,
    `島の料理の数え ${isl.counts.cook}（期待 ${pure.writes["gameIsland/balkans"].counts.cook}）`);
  return true;
});

add("I-3 戻しで移行の前に戻り、2回目の戻しは1件も書かない", async (env) => {
  const {M, st} = env;
  const snap = {...sample(env), "gameIsland/south": {island: "south", open: {},
    cooks: {}, errands: {}, harvests: {}}};
  const f = await seed(snap);
  const f0 = M.fingerprint(dump(f), GAME);
  await st.runMigrate(f.db, "apply", CTX, "run-1");
  need(M.fingerprint(dump(f), GAME) !== f0, "移行が何も書いていない（偽物が壊れている）");
  const b1 = await st.runRollback(f.db, "apply", T + H, "back-1");
  need(b1.ok, `戻しが断られた: ${b1.why}`);
  need(M.fingerprint(dump(f), GAME) === f0, "戻したあとが移行の前と違う");
  f.stats.writes.length = 0;
  const b2 = await st.runRollback(f.db, "apply", T + 2 * H, "back-2");
  need(b2.wrote === 0 && !f.stats.writes.some(GAME), `2回目の戻しで ${b2.wrote} 件書いた`);
  return true;
});

/* ------------------------------------------------------------ 4.4 件数の突き合わせ */

/**
 * 件数の突き合わせを1行ずつ確かめる足を作る。正しい移行で通り、`spoil` で崩した「後」で落ちる。
 * @param {string} id C-01〜C-12
 * @param {string} what 足の名前
 * @param {Function} spoil `(after, env) => void`（「後」の写しを崩す）
 * @param {Function} beside `(env) => 前にも後にもそのまま置く書類`（移行の外。
 *   始めていない人の書類の扱いは S-01 が見る。ここは数え方だけを見る）
 */
function addC(id, what, spoil, beside = () => ({})) {
  add(`${id} ${what}`, (env) => {
    const {M} = env;
    const snap = sample(env);
    const plan = M.planMigrate(snap, CTX);
    need(!plan.stops.length, `止まった: ${plan.stops.join(" ")}`);
    const before = M.measure({...snap, ...beside(env)});
    const after = {...M.applyPlan(snap, plan), ...beside(env)};
    const ok = M.reconcile(before, M.measure(after)).find((c) => c.id === id);
    need(ok?.ok, `正しい移行で落ちた: ${ok?.why}`);
    spoil(after, env);
    const bad = M.reconcile(before, M.measure(after)).find((c) => c.id === id);
    need(!bad.ok, `崩した「後」を通した: ${bad.why}`);
    return true;
  });
}
const PA = P("a1");
addC("C-01", "始めた人の書類の数と v", (a) => delete a[PA].v);
addC("C-02", "始めていない人の書類の数と v", (a) => {
  a[P("n1")].v = 4;
}, () => ({[P("n1")]: {island: "balkans", uid: "n1", jewelDebt: 5}}));
addC("C-03", "コインの合計 = 前 + 払い戻し", (a) => {
  a[PA].coins += 1;
});
addC("C-04", "進んでいる用事が旅になり、古い欄が残らない", (a) => {
  a[PA].stoves = {};
});
addC("C-05", "持ち物の個数（食材・料理・レシピ・珍品）", (a) => {
  a[PA].bag["m:flour"] -= 1;
});
addC("C-06", "趣味のレベルが下がらない", (a) => {
  a[PA].xp.travel = 0;
});
addC("C-07", "図鑑の鍵の数と最高品質", (a) => {
  delete a[PA].best[`d:${SLUG}`];
});
addC("C-08", "ジュエルの台帳の件数と指紋", (a) => {
  a[`${PA}/jewels/g1`].left -= 1;
});
addC("C-09", "読むときに落ちる鍵が0件", (a) => {
  a[PA].bag["m:zzz"] = 1;
});
addC("C-10", "島の開きの件数と時刻", (a) => {
  const o = a["gameIsland/balkans"].open;
  o["stove-2"] += 1;
});
addC("C-11", "出品の件数・残り・売り上げ", (a) => {
  a["gameListings/l1"].left += 1;
});
addC("C-12", "legacy と pre の在る書類の数", (a) => delete a[PA].pre);

/* ------------------------------------------------------------ 4.5 lifeOf の落とし穴 */

add("L-1 一覧から外した素材は lifeOf が落とし、移行はその鍵で止まる", (env) => {
  /* 偽の一覧: いまの読み手（lifeOf）と Ver.4 の一覧の両方から、お米を外す */
  const drop = ".map((m) => m.id)", cut0 = ".map((m) => m.id).filter((id) => id !== \"rice\")";
  const cut = env.with({
    "game/reducer": [[`MATERIAL_IDS = new Set(rules_gen_1.MATERIALS${drop})`,
      `MATERIAL_IDS = new Set(rules_gen_1.MATERIALS${cut0})`]],
    "game/v4/catalog": [[`exports.FOODS4 = rules_gen_1.MATERIALS${drop};`,
      `exports.FOODS4 = rules_gen_1.MATERIALS${cut0};`]],
  });
  const raw = player("l1", {bag: {"m:rice": 2, "m:flour": 1}});
  const life = cut.reducer.lifeOf(structuredClone(raw));
  need(life.bag["m:rice"] === undefined, "lifeOf が一覧に無い鍵を落とさない（落とし穴の確かめになっていない）");
  const plan = cut.M.planMigrate({[P("l1")]: raw}, CTX);
  need(plan.stops.includes("人:bag:m:rice") && !Object.keys(plan.writes).length,
    "一覧に無い鍵で止まらない");
  return true;
});

add("L-2 Ver.4 の読み手は鍵を落とさず、読めない鍵を数える", (env) => {
  const {rd} = env;
  const doc = one(env, player("l2"));
  doc.bag["m:zzz"] = 1;
  const r = rd.read4(doc);
  need(r.kind === "ok" && r.doc.bag["m:zzz"] === 1, "読めない鍵を落とした");
  need(eq(r.unknown, ["bag:m:zzz"]), `読めない鍵の数え: ${JSON.stringify(r.unknown)}`);
  need(rd.read4(player("l2b")).kind === "maintenance", "いまの形の書類を保守中と読まない");
  need(rd.read4({jewelDebt: 1}).kind === "not-started", "始めていない書類を読み違えた");
  return true;
});

/* ------------------------------------------------------------ そのほか */

add("57行 行き先の件数と、変換が57行の全部を通ること", (env) => {
  const {M} = env;
  const count = (a) => {
    const rows = M.rowsFor(a);
    const n = {keep: 0, convert: 0, drop: 0, new: 0};
    for (const r of rows) n[r.dest] += 1;
    need(new Set(rows.map((r) => r.id)).size === 57, "行が57でない");
    return `${n.keep}/${n.convert}/${n.drop}/${n.new}`;
  };
  const A = (U04) => ({U04, U06: "A", U10: "B", U10to: "travel", M2: "B", M1: "A"});
  need(count(undefined) === "23/25/7/2", `推奨: ${count(undefined)}`);
  need(count(A("A")) === "25/24/6/2" && count(A("C")) === "23/24/8/2", "U-04 の分岐の件数が違う");
  const snap = {...sample(env),
    [P("r1")]: player("r1", {adTicket: {day: "2026-12-19", n: 1}, jewelMonth: "2026-12",
      errand: {tier: "s", startedAt: T - 2 * H, endsAt: T - H}, orders: [], shelf: {}}),
  };
  delete snap[P("r1")].hens;
  const plan = M.planMigrate(snap, CTX);
  const seen = new Set([...plan.rows, ...M.NOT_WRITTEN]);
  const miss = M.rowsFor().map((r) => r.id).filter((id) => !seen.has(id));
  need(!miss.length, `通らない行: ${miss.join(" ")}`);
  return true;
});

add("K の写し functions の K が正本（tools/game/v4sim/k.mjs）と同じ", (env) => {
  const src = KSRC.cloneK();
  const want = Object.fromEntries(Object.keys(src).map((id) => [id, src[id].value]));
  need(eq(env.K, want), "lib の K が正本と違う（v4k.mjs --write を回す）");
  need(KCHECK.status === 0, `v4k.mjs --check: ${KCHECK.stdout.trim()}`);
  return true;
});

add("K-62 の前提 写しの表がいまの表と上限に合い、K-51 の上限がいまの上限以上", (env) => {
  const {R, K} = env;
  const k = K["K-62"];
  need(eq(k.oldCum, R.LEVEL_XP), "K-62 の oldCum がいまの LEVEL_XP と違う");
  const max = (id) => R.HOBBIES.find((h) => h.id === id).max;
  need(k.oldCap.travel === max("errand") && k.oldCap.cook === max("cook") &&
    k.oldCap.pet === max("pet"), "K-62 の oldCap がいまの上限と違う");
  need(["errand", "cook", "pet"].every((h) => K["K-51"].cap >= max(h)),
    "K-51 の上限がいまの上限より低い（VM-13）");
  return true;
});

add("名前 置き場の名前と書類 ID がいまの口と同じ", (env) => {
  const {S} = env;
  need(S.NAMES.players === LEDGER.PLAYERS && S.NAMES.jewels === LEDGER.JEWELS, "人と台帳");
  need(S.NAMES.islands === STORE3.ISLANDS && S.NAMES.shards === STORE3.SHARDS &&
    S.NAMES.listings === STORE3.LISTINGS, "島・数え札・出品");
  need(S.playerDocId("x9") === LEDGER.playerId("balkans", "x9"), "書類 ID");
  return true;
});

add("目印 stop でなければ書かず、読めない目印は保守中", async (env) => {
  const {S, st} = env;
  for (const sw of [null, {mode: "v3"}, {mode: "v4"}, {mode: "nope"}]) {
    const f = await seed(sample(env), sw);
    const r = await st.runMigrate(f.db, "apply", CTX, "run-x");
    need(!r.ok && r.wrote === 0 && !f.stats.writes.length,
      `目印 ${JSON.stringify(sw)} で書いた`);
  }
  const off = S.switchOf(undefined);
  need(off.mode === "stop" && !off.readable, "目印が無いのに読めた扱い");
  const v4 = S.switchOf({mode: "v4"});
  need(!S.v4Open(v4, false, player("o1")) && S.v4Open(v4, false, {made: 1, v: 4}),
    "v が 4 でない始めた人を通した");
  need(!S.v4Open(S.switchOf({mode: "check"}), false, null) &&
    S.v4Open(S.switchOf({mode: "check"}), true, null), "check で運営だけを通さない");
  return true;
});

add("下見 dry は1件も書かない", async (env) => {
  const f = await seed(sample(env));
  const r = await env.st.runMigrate(f.db, "dry", CTX, "dry-1");
  need(r.wrote === 0 && !f.stats.writes.length, `下見で ${f.stats.writes.length} 件書いた`);
  need(r.checks.length === 12, "下見が突き合わせを出さない");
  return true;
});

add("記録 実行の記録は件数と合否だけで、人を指す字を持たない", async (env) => {
  const f = await seed(sample(env));
  await env.st.runMigrate(f.db, "apply", CTX, "run-rec");
  const rec = f.docs.get("gameMigration/run-rec")?.v;
  need(rec, "記録が無い");
  need(eq(Object.keys(rec).sort(), ["at", "checks", "kind", "mode", "n", "ok", "rows",
    "stops", "why", "wrote"]), `記録の欄: ${Object.keys(rec).join(",")}`);
  need(typeof rec.stops === "number" && rec.checks.every((c) => eq(Object.keys(c).sort(),
    ["id", "ok"])), "記録に字の並びが入った");
  const text = JSON.stringify(rec);
  need(!/a[1-4]|gamePlayers|balkans_/.test(text), "記録に人を指す字が入った");
  return true;
});

add("答え U-04・U-06・U-10・M-2 の分岐（6.2・6.3）", (env) => {
  const {C, K, R} = env;
  const raw = player("u1", {pets: ["kuro"], petState: {kuro: {full: 10, sick: true}},
    walkAt: T - H, xp: {errand: 0, cook: 0, farm: 300, pet: 0},
    tutorial: {cook: false, errand: true}});
  const A = (o) => ({U04: "B", U06: "A", U10: "B", U10to: "travel", M2: "B", M1: "A", ...o});
  const a = one(env, raw, A({U04: "A"}));
  need(a.petState.kuro.full === 10 && a.petState.kuro.sick === true && a.walkAt === T - H,
    "U-04 A でいまのままにならない");
  need(!("full" in one(env, raw, A({U04: "C"})).petState.kuro), "U-04 C で満腹を置いた");
  const u6 = one(env, raw, A({U06: "C"}));
  need(eq(u6.bag, {}) && u6.local.balkans?.bag["m:flour"] === 2, "U-06 C で章の島に置かない");
  const farm = C.mapXp("farm", 300);
  const b = one(env, raw);
  need(one(env, raw, A({U10: "A"})).residentXp === b.residentXp + farm, "U-10 A");
  need(one(env, raw, A({U10: "C"})).xp.travel === b.xp.travel + farm, "U-10 C");
  need(eq(one(env, raw, A({M2: "A"})).intro.done, {}), "M-2 A で手順を終えた扱いにした");
  const m2c = one(env, raw, A({M2: "C"}));
  need(m2c.residentXp === 0 && m2c.intro.done.adoptPet === T && m2c.intro.done.cook === T,
    "M-2 C");
  need(b.residentXp === k04(env, "cook") + k04(env, "adoptPet"),
    `M-2 B の島民経験値 ${b.residentXp}`);
  need(K["K-61"] >= 1 && R.PET.full > 0, "前提");
  return true;
});

/* ================================================================ 約束の見張り */

/** 表0-1 の約束 → 見張る足（名前の頭） */
const PROMISES = {
  "約1 遊べていた趣味を開いたまま": ["S-07", "S-08"],
  "約2 ペットと世話を残す": ["S-08", "答え"],
  "約3 コイン・図鑑・着せ替え・ペットを引き継ぐ": ["C-03", "C-07", "S-09"],
  "約4 ジュエルの台帳を書き換えない": ["S-01", "C-08", "名前"],
  "約5 趣味のレベルを下げない": ["S-07", "C-06", "K-62"],
  "約6 進んでいる用事を失わせない": ["S-02", "S-03", "S-04", "S-13", "C-04"],
  "約7 園芸の品を失わせない": ["S-04", "S-05"],
  "約8 一覧から外して黙って消さない": ["S-06", "L-1", "L-2", "C-09"],
  "約9 レシピと珍品を取り上げない": ["C-05"],
  "約10 開いた施設と名所を閉じない": ["S-14", "C-10"],
  "約11 共同クエストの進みを失わせない": ["S-14"],
  "約12 出品と売り上げを受け取れる": ["S-10", "C-11"],
  "約13 着せ替えの品・位置・大きさ": ["S-09"],
};
console.log("# 約束（表0-1）→ 見張る足");
for (const [p, legs] of Object.entries(PROMISES)) {
  const have = legs.filter((l) => checks.some((c) => c.name.startsWith(l)));
  console.log(`  ${p}: ${have.join("・") || "（無い）"}`);
  if (have.length !== legs.length || !have.length) blind(`${p} の見張りが無い`);
}

/* ================================================================ 対照 */

const MJ = "game/v4/migrate";
const red = (patches, leg, why) => ({patches, red: [checks.find((c) => c.name.startsWith(leg)).name], why});
const P1 = (mod, from, to) => ({[mod]: [[from, to]]});
const C1 = (id, from) => red(P1(MJ, from, "true"), id, `${id} の突き合わせを外す`);

const breaks = {
  s01: red(P1(MJ, "return { kind: \"skip\", why: \"not-started\" };", "void 0;"), "S-01",
    "始めていない書類を飛ばさない"),
  s02: red(P1(MJ, "endsAt: job.endsAt,", "endsAt: now,"), "S-02", "旅の終わる時刻を移行の時刻にする"),
  s03: red(P1(MJ, "Object.entries(playerCooks)", "Object.entries({})"), "S-03",
    "移行で受け取った皿を島に足さない"),
  s04: red(P1(MJ, "const farmXp = (_j = life1.xp.farm)", "const farmXp = (_j = life0.xp.farm)"),
    "S-04", "収穫の経験値を園芸の控えに足さない"),
  s05: red(P1(MJ, "const refundFert = life0.fert * (0, rules_gen_1.fertilizerPrice)();",
    "const refundFert = 0;"), "S-05", "肥料を返さない"),
  s06: red(P1(MJ, "if (k === \"m:veg\" || life0.bag[k] !== undefined)", "if (true)"), "S-06",
    "lifeOf が落とした鍵を持ち物に戻さない"),
  s07: red(P1(MJ, "travel: { at: now, by: \"switch\" },", "travel: { at: now, by: \"level\" },"),
    "S-07", "旅歩きを switch で開かない"),
  s08: red(P1(MJ, "{ full: rules_gen_1.PET.full }", "{ full: was.full, sick: was.sick }"),
    "S-08", "病気を治さず満腹度を戻さない"),
  s09: red(P1(MJ, "(0, catalog_1.isRare)(w.dish) ? `r:${w.dish}` : null", "null"), "S-09",
    "珍品の着せ替えを外す"),
  s10: red(P1(MJ, "if (!(raw.status === \"open\" || raw.live === true)) {",
    "if (!(raw.status === \"open\")) {"), "S-10", "期限の過ぎた live の出品を写さない"),
  s11: red(P1(MJ, "    if (raw.v === shape_1.DATA_VERSION)\n        return { kind: \"skip\", why: \"already\" };\n    const unknown = unknownOfPlayer(raw);",
    "    const unknown = unknownOfPlayer(raw);"), "S-11", "写し済みの書類を飛ばさない"),
  s12: red(P1(MJ, ".map((o) => ({ op: o.op, old: true }));", ".map((o) => o);"), "S-12",
    "操作の控えの got を外さない"),
  s13: red(P1(MJ, "    for (const [k, v] of Object.entries(raw)) {\n        if (!exports.KNOWN3.includes(k))\n            doc[k] = v;",
    "    for (const [k, v] of Object.entries(raw)) {\n        if (!exports.KNOWN3.includes(k) || k === \"errand\")\n            doc[k] = v;"), "S-13",
  "第1版の errand を残す"),
  s14: red(P1(MJ, "b[carry] -= c.ratio *", "b[carry] -= 0 *"), "S-14", "島クエストの進みを写さない"),
  s15: red(P1(MJ, "evs.push(\"dispatch\");", "void 0;"), "S-15",
    "冒険を受け取った人の旅の手順を終えた扱いにしない"),
  i1: red(P1(MJ, "    if (raw.preKey !== undefined)\n        return { kind: \"skip\", why: \"already\" };\n", ""),
    "I-1", "写し済みの出品を飛ばさない"),
  i2: red(P1(MJ, ": s[p]);", ": {});"), "I-2",
    "前の回に写した人の皿を島に数えない"),
  i3: red(P1(MJ, "    if (raw.pre === null)\n        return { kind: \"delete\" };\n", ""), "I-3",
    "移行で作った数え札を戻しで消さない"),
  c01: C1("C-01", "b.started === a.started && a.v4 === a.started"),
  c02: C1("C-02", "b.notStarted === a.notStarted && a.notStartedWithV === 0"),
  c03: C1("C-03", "a.coins === b.coins + a.refund"),
  c04: C1("C-04", "a.oldTrips === b.oldJobs && a.leftover === 0"),
  c05: C1("C-05", "foodsOk && a.dishes === b.dishes + a.dishIn &&\n            a.recipes === b.recipes && a.rares === b.rares"),
  c06: C1("C-06", "levelDown.length === 0"),
  c07: C1("C-07", "a.dex >= b.dex - b.dexMerged && a.bestMismatch === 0"),
  c08: C1("C-08", "a.jewels === b.jewels && a.jewelPrint === b.jewelPrint"),
  c09: C1("C-09", "a.unknown === 0"),
  c10: C1("C-10", "a.openCount >= b.openCount && timesOk"),
  c11: C1("C-11", "a.listings === b.listings && a.listingLeft === b.listingLeft &&\n            a.listingProceeds === b.listingProceeds"),
  c12: C1("C-12", "a.legacyDocs === a.v4 && a.preDocs === a.v4"),
  l1: red(P1("game/reducer", "            delete bag[k];\n", "            void 0;\n"), "L-1",
    "lifeOf が一覧に無い鍵を落とさない（落とし穴が無い一覧で、見張りが空振りする）"),
  l2: red(P1("game/v4/read", "unknown: (0, migrate_1.unknownOfPlayer4)(raw) };", "unknown: [] };"),
    "L-2", "Ver.4 の読み手が読めない鍵を数えない"),
  rows: red(P1(MJ, "    has(\"walkAt\", \"R25\");\n", ""), "57行", "R25 を通さない"),
  k: red(P1("game/v4/k.gen", "\"idleMax\": 0.05,", "\"idleMax\": 0.06,"), "K の写し",
    "K の写しが正本からずれる"),
  k62: red(P1("game/rules.gen", "7500, 12000];", "7500, 12001];"), "K-62",
    "いまの表が K-62 の写しの表からずれる"),
  names: red(P1("game/v4/shape", "`${exports.LEDGER_PREFIX}_${uid}`", "`${exports.LEDGER_PREFIX}-${uid}`"),
    "名前", "書類 ID の形を変える"),
  sw: red(P1("game/v4/store", "if (!sw.readable || sw.mode !== \"stop\") {", "if (false) {"),
    "目印", "目印を見ずに書く"),
  dry: red(P1("game/v4/store", "if (mode === \"dry\") {", "if (false) {"), "下見",
    "下見でも書く"),
  rec: red(P1("game/v4/store", "stops: r.stops.length,", "stops: r.stops,"), "記録",
    "記録に止まる理由の字を入れる"),
  ans: red(P1(MJ, "if (a.U06 === \"C\") {", "if (false) {"), "答え", "U-06 C の分岐を外す"),
};

await runAll({
  title: "島のくらし Ver.4 への移行（4.1・4.2・4.4・4.5 ほか）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
