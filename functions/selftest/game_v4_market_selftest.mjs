/**
 * **島のくらし Ver.4 の市場が、仕様（`docs/island-game-v4.md` 19章 V-B06-1〜V-B06-3・V-B04-2・
 * V-B05-1・V-B07-3、移行の仕様 VM-38）どおりか。**（段12。#1773）
 *
 *     node functions/selftest/game_v4_market_selftest.mjs
 *     BREAK=mk-order node functions/selftest/game_v4_market_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`。取引は読んだ書類と問いが
 * 書き換わっていたらやり直す）で回す。本番にも資格情報にも触らない。**2人（とそれ以上）の利用者で、
 * 本物の口（`/game/v4/act`）を叩いて**、出品 → 購入 → 受け取り → 期限切れの戻りを通す。
 * 期待する値は、この見張りが K と売店の買い取り値と仕様の条から別に組む（受け口の関数の答えを写さない）。
 *
 * 足（確かめ）の名前の頭は MK。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）が1本以上ある
 * （`docs/island-standards.md` §15）。
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {
  LIB,
  REPO,
  UID,
  blind,
  build,
  caller,
  fixedCrypto,
  load,
  makeDb,
  runAll,
  task4,
} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

/**
 * `lib/` の1枚が読み込む `lib/` の名前を全部（自分を含む）。細工を、読み込みの道の中の名前にだけ渡すため。
 * @param {string} name `game/v4/engine` など
 * @param {Set<string>} seen 辿った名前
 * @return {Set<string>} 名前
 */
function closure(name, seen = new Set()) {
  if (seen.has(name)) return seen;
  seen.add(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\("(\.[^"]+)"\)/g)) {
    const abs = resolve(dirname(file), m[1]);
    closure(abs.slice(LIB.length + 1), seen);
  }
  return seen;
}

/** 美食家の在庫は大きいので一式で1つだけ読み、ほかの読み込みに差す */
const STOCK = "game/v4/quiz.gen";
const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k) && k !== STOCK));

const cache = new Map();
/**
 * 細工を当てた一式を読み込む（同じ細工なら控えを返す）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load(STOCK, {holder});
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg, ...stubs}});
  const env = {
    patches,
    holder,
    qg,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    mk: one("game/v4/market"),
    pc: one("game/v4/parts/cook"),
    sh: one("game/v4/shop"),
    bk: one("game/v4/book"),
    ck: one("game/v4/cook"),
    go: one("game/v4/gourmet"),
    ph: one("game/v4/photo"),
    cat: one("game/v4/catalog"),
    sv: one("game/v4/serve"),
    st: one("game/v4/stamina"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const MIN = 60_000;
const ISL = "balkans";
/** 出す人（テスター）・買う人（テスター）・もう1人の買う人（あやと） */
const SELLER = UID.t;
const BUYER = UID.a;
const OTHER = UID.owner;
const AUTH = {[SELLER]: "Bearer t", [BUYER]: "Bearer a", [OTHER]: "Bearer owner"};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;
/** 試しの出品の入れ物（この見張りが VM-38 と表1-2 から組む） */
const LP = "gameTrial/market/gameListings/";

let opN = 0;
const newOp = () => `op-market-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 操作の文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: SELLER, now: T0, world: {island: ISL, landmarks: 0, tripSlots: 1}, seed: 7, op: "",
    place: "trial", ...over};
}

/**
 * 遊んでいる人の書類（導入クエストは終えた形・その日のデイリーは空。持ち物とコインは渡したもの）。
 * @param {object} env 一式
 * @param {string} uid 本人
 * @param {object} o `{coins, bag}`
 * @return {object} 書類
 */
function life(env, uid, {coins = 1000, bag = {}} = {}) {
  const K = env.K;
  const c = ctx({uid});
  const s = env.en.fresh4(uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  const evs = K["K-77"].map((x) => x.ev);
  s.intro = {done: Object.fromEntries(evs.map((ev) => [ev, c.now])), seen: {}};
  s.coins = coins;
  s.bag = {...bag};
  s.bagAt = Object.fromEntries(Object.keys(bag).map((k) => [k, c.now]));
  return env.en.me4(s, c, env.reg).s;
}

/** 基本の食材（売店が売る品。BAL-11 の高い段を見るため） */
const basicFood = (env) => env.sh.saleFoods4()[0];
/** はじめのレシピの料理の鍵（星3） */
const dishKey = (env) => `d:${env.ck.starterRecipe().id}:3`;

/**
 * 2人以上で本物の口を叩く場（偽の置き場・時計・1日の枠）。関所はテスター `t`・`a` と、あやと。
 * @param {object} env 一式
 * @param {object} docs uid → 書類
 * @return {object} 道具
 */
function place(env, docs) {
  const f = makeDb();
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t, UID.a])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const {call, quota} = caller(http, clock);
  for (const [uid, d] of Object.entries(docs)) f.docs.set(TR(uid), {v: structuredClone(d), ver: 0});
  const post = async (uid, body) => {
    const r = await call("POST", "/game/v4/act", AUTH[uid], {op: newOp(), ...body});
    return {status: r.status, ...r.body};
  };
  const me = async (uid) => (await call("GET", "/game/v4/me", AUTH[uid])).body;
  const doc = (uid) => f.docs.get(TR(uid))?.v;
  const listings = () => [...f.docs].filter(([p]) => p.startsWith(LP))
    .map(([p, d]) => ({id: p.slice(LP.length), ...d.v}));
  const bag = (uid, key) => Number(doc(uid)?.bag?.[key]) || 0;
  const coins = (uid) => Number(doc(uid)?.coins) || 0;
  /** 書類を手で書き換える（改造した端末の見本を作るため。版を上げて、読みかけの取引をやり直させる） */
  const set = (uid, fn) => {
    const d = f.docs.get(TR(uid));
    fn(d.v);
    d.ver += 1;
  };
  return {f, clock, call, quota, post, me, doc, listings, bag, coins, set};
}

/**
 * 出す（口が通すことまで確かめる）。
 * @param {object} p 場
 * @param {string} uid 出す人
 * @param {string} key 品
 * @param {number} lot 個数
 * @param {number} step 段
 * @return {Promise<object>} 答え
 */
async function list(p, uid, key, lot, step) {
  const r = await p.post(uid, {type: "market.list", key, lot, step});
  need(r.ok, `出せない（${key} ×${lot} 段${step}: ${r.status} ${r.why}）`);
  return r;
}

/** この見張りが組む、段ごとの値段（売店の買い取り値 × K-58 の段。丸めて同じなら1つ上げる） */
function pricesOf(env, key) {
  const base = env.pc.sellPrice(key);
  const out = [];
  for (const t of env.K["K-58"].tiers) {
    const p = Math.max(1, Math.round(base * t));
    out.push(out.length && p <= out[out.length - 1] ? out[out.length - 1] + 1 : p);
  }
  return out;
}
/** この見張りが組む手数料（K-58。切り捨て、最低1） */
const feeOf = (env, total) => Math.max(1, Math.floor(total * env.K["K-58"].fee));
/** 1つの出品が何回に分けて売れても、取る手数料の合計は「売れた合計」の手数料（V-B06-2） */
const feeStep = (env, sold, n, price) => feeOf(env, (sold + n) * price) - (sold > 0 ? feeOf(env, sold * price) : 0);

/** 島の中のコインの合計（人の書類 ＋ 出品に貯まった売り上げ） */
function coinSum(p, uids) {
  return uids.reduce((a, u) => a + p.coins(u), 0) +
    p.listings().reduce((a, l) => a + (Number(l.proceeds) || 0), 0);
}
/** その品の合計（人の持ち物 ＋ 出品の残り） */
function itemSum(p, uids, key) {
  return uids.reduce((a, u) => a + p.bag(u, key), 0) +
    p.listings().filter((l) => l.key === key).reduce((a, l) => a + (Number(l.left) || 0), 0);
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 出せる品（V-B06-1） ---------------- */

add("MK-1 出せるのは食材・料理・動画素材・写真素材（星ごと）・珍品だけで、種類は移行の仕様 表1-4 の「市場」の列と同じ。バフの品・知らない珍品・レシピ・ジュエル・コインそのもの・星の形の違う鍵は、形で断って1日の枠も使わず何も書かない（V-B06-1・V-B06-2・G-95）", async (env) => {
  const {mk, pc} = env;
  /* 表1-4 の「市場」の列から、出せる頭と出せない頭を読む（この見張りが仕様から組む） */
  const doc = readFileSync(join(REPO, "docs/island-game-v4-migration.md"), "utf8");
  const t14 = doc.slice(doc.indexOf("**表1-4"), doc.indexOf("**表1-5"));
  const rows = [...t14.matchAll(/^\| [^|]+ \| `([a-z]):[^`]*` \| [^|]+ \| [^|]+ \| ([^|]+) \|/gm)]
    .map((m) => ({head: m[1], ok: m[2].trim() === "出せる"}));
  need(rows.length >= 5, `表1-4 が読めない（${rows.length} 行）`);
  const want = rows.filter((r) => r.ok).map((r) => r.head).sort();
  const got = mk.MARKET_KINDS4.map((k) => k.head).sort();
  need(same(got, want), `出せる種類が表1-4 と違う: ${got} / 表 ${want}`);
  need(rows.some((r) => r.head === "b" && !r.ok) && !got.includes("b"), "バフの品を出せる");
  need(["m", "r"].every((h) => mk.MARKET_KINDS4.find((k) => k.head === h).star === false) &&
    ["d", "v", "f"].every((h) => mk.MARKET_KINDS4.find((k) => k.head === h).star === true),
  "星を持つ品の鍵に星が入らない（表1-4・V-B06-2）");
  /* 出せるかは「種類の表にある ∧ 売店の買い取り値がある」だけで決まる（写真素材は買い取り値が入れば出せる） */
  const keys = [];
  for (const f of env.cat.FOODS4) keys.push(`m:${f}`, `m:${f}:3`);
  for (const r of env.ck.RECIPES4) keys.push(`d:${r.id}`, `d:${r.id}:1`, `d:${r.id}:9`);
  for (const d of env.qg.QUIZ_DISHES4) keys.push(`v:${d.id}:2`, `v:${d.id}`);
  const marks = env.ph.landmarks4().map((m) => m.plot.id);
  for (const id of [...marks, "landmark-1", "x"]) keys.push(`f:${id}:3`, `f:${id}`);
  for (const id of env.cat.RARES4) keys.push(`r:${id}`, `r:${id}:3`);
  keys.push("b:spelieve", "r:x", "recipe:x", "jewel", "coins", "x:y", "m:", "d::3");
  let listable = 0;
  for (const key of keys) {
    const head = key.split(":")[0];
    const kind = mk.MARKET_KINDS4.find((k) => k.head === head);
    const parts = key.split(":");
    const shapeOk = !!kind && parts.length === (kind.star ? 3 : 2) && parts[1] !== "" &&
      (!kind.star || (Number.isInteger(Number(parts[2])) && Number(parts[2]) >= 1 && Number(parts[2]) <= env.K["K-53"]));
    const p = shapeOk ? pc.sellPrice(key) : null;
    const expect = shapeOk && Number.isInteger(p) && p > 0;
    need((mk.marketPrices4(key) !== null) === expect, `${key}: 出せるかが「種類の表 ∧ 売店の買い取り値」と違う`);
    if (expect) listable += 1;
  }
  need(listable >= env.cat.FOODS4.length + env.ck.RECIPES4.length, `出せる鍵が少なすぎる（${listable}）`);
  /* 名所写真家の段（段7）が写真素材の買い取り値を足したので、撮れる名所の写真素材は全部出せる */
  need(marks.length > 0 && marks.every((id) => mk.marketPrices4(`f:${id}:3`) !== null),
    "撮れる名所の写真素材が出せない（段7の買い取り値が読めていない）");
  need(env.cat.RARES4.length > 0 && env.cat.RARES4.every((id) => mk.marketPrices4(`r:${id}`) !== null), "出せない珍品がある（V-B06-1）");
  /* 口: 形で断る（400・枠を使わない・何も書かない） */
  const food = basicFood(env);
  const p = place(env, {[SELLER]: life(env, SELLER, {bag: {"b:spelieve": 2, [`m:${food}`]: 3}})});
  p.doc(SELLER).rares = {"dragon-shaver": 1, "x": 1};
  const before = p.f.stats.writes.length;
  for (const key of ["b:spelieve", "r:x", "r:dragon-shaver:3", "recipe:x", "jewel", "coins", `m:${food}:3`,
    `d:${env.ck.starterRecipe().id}`, `d:${env.ck.starterRecipe().id}:9`]) {
    const r = await p.post(SELLER, {type: "market.list", key, lot: 1, step: 0});
    need(r.status === 400 && r.why === "bad-request", `${key} を出す本文を形で断らない（${r.status} ${r.why}）`);
    const b = await p.post(BUYER, {type: "market.buy", key, qty: 1, maxStep: 0});
    need(b.status === 400, `${key} を買う本文を形で断らない（${b.status} ${b.why}）`);
  }
  need(p.f.stats.writes.length === before, "形で断った本文で何か書いた");
  need(![...p.quota.keys()].some((k) => k.startsWith("game4-act_")), "形で断った本文が1日の枠を使った");
  need(p.bag(SELLER, "b:spelieve") === 2, "バフの品が持ち物から減った");
  return true;
});

/* ---------------- 値段の段と手数料（V-B06-2・V-B07-3） ---------------- */

add("MK-2 値段は売店の買い取り値 × K-58 の段からしか選べない。いちばん低い段は買い取り値、売店が売る品のいちばん高い段は売店の販売値を超えない。手数料は K-58（切り捨て、最低1）で、どの額でも 0 より大きい（V-B06-2・V-B07-3・BAL-11）", (env) => {
  const {K, mk, pc, sh} = env;
  const tiers = K["K-58"].tiers;
  need(tiers[0] >= 1 && tiers.every((t, i) => i === 0 || t > tiers[i - 1]), `K-58 の段が低い順でない・買い取り値より下がある: ${tiers}`);
  const keys = [...env.cat.FOODS4.map((f) => `m:${f}`)];
  for (const r of env.ck.RECIPES4) for (let s = 1; s <= K["K-53"]; s++) keys.push(`d:${r.id}:${s}`);
  for (const d of env.qg.QUIZ_DISHES4) for (let s = 1; s <= K["K-53"]; s++) keys.push(`v:${d.id}:${s}`);
  for (const m of env.ph.landmarks4()) for (let s = 1; s <= K["K-53"]; s++) keys.push(`f:${m.plot.id}:${s}`);
  let sold = 0;
  for (const key of keys) {
    const got = mk.marketPrices4(key);
    const want = pricesOf(env, key);
    need(got && same(got, want), `${key}: 段の値段が 買い取り値 × K-58 と違う（${got} / ${want}）`);
    need(got.length === tiers.length && got[0] === pc.sellPrice(key), `${key}: いちばん低い段が売店の買い取り値でない`);
    need(got.every((x, i) => i === 0 || x > got[i - 1]), `${key}: 段の値段が上がっていない`);
    const sale = sh.salePrice(key);
    if (sale !== null) {
      sold += 1;
      need(got[got.length - 1] <= sale, `${key}: いちばん高い段 ${got[got.length - 1]} が売店の販売値 ${sale} を超える（売店で買って市場で売る輪）`);
    }
  }
  need(sold > 0, "売店が売る品で、いちばん高い段を確かめていない");
  for (let total = 1; total <= 600; total++) {
    const f = mk.marketFee4(total);
    need(f === feeOf(env, total) && f > 0, `額 ${total} の手数料 ${f} が K-58 の式と違う・0 になる`);
  }
  need(mk.MARKET_SLOTS4 === K["K-58"].slots && mk.MARKET_HOURS4 === K["K-58"].expiryHours,
    "口数・期限が K-58 と違う");
  return true;
});

/* ---------------- 2人で通す（V-B06-2・G-43・G-44） ---------------- */

add("MK-3 2人で、出品 → 購入 → 受け取り → 期限切れの戻りまで通る。安いものから、同じ値段なら早く出したものから売れ、自分の出品は買えない。取り下げは手数料なしで戻る（V-B06-2・G-43・G-44）", async (env) => {
  const {K} = env;
  const food = `m:${basicFood(env)}`;
  const dish = dishKey(env);
  const pr = pricesOf(env, food);
  const p = place(env, {
    [SELLER]: life(env, SELLER, {coins: 100, bag: {[food]: 10, [dish]: 2}}),
    [BUYER]: life(env, BUYER, {coins: 1000}),
  });
  /* L1: 段1（高い）を先に出す。L2・L3: 段0 を1分ずつあとに出す */
  const l1 = await list(p, SELLER, food, 1, 1);
  p.clock.t += MIN;
  const l2 = await list(p, SELLER, food, 1, 0);
  p.clock.t += MIN;
  const l3 = await list(p, SELLER, food, 3, 0);
  need(p.bag(SELLER, food) === 5, `出した分が持ち物から出ない（${p.bag(SELLER, food)}）`);
  need(l1.got.market.price === pr[1] && l2.got.market.price === pr[0], "出品の値段が段の値段でない");
  /* 自分の出品は買えない（売り台にも出ない） */
  const self = await p.post(SELLER, {type: "market.buy", key: food, qty: 1, maxStep: 4});
  need(!self.ok && self.why === "sold-out", `自分の出品を買えた（${self.why}）`);
  need(!(await p.me(SELLER)).me.market.board.some((x) => x.key === food), "自分の出品が自分の売り台に出る");
  /* 買う: 2個 → 段0 の L2（早い）から1個、L3 から1個。段1 の L1 は残る */
  const b1 = await p.post(BUYER, {type: "market.buy", key: food, qty: 2, maxStep: 1});
  need(b1.ok && b1.got.market.n === 2 && b1.got.market.coins === 2 * pr[0], `安いものから買えない（${JSON.stringify(b1.got ?? b1.why)}）`);
  const by = (r) => p.listings().find((l) => l.id === r.got.market.id);
  need(by(l2).left === 0 && by(l2).status === "done" && by(l3).left === 2 && by(l1).left === 1,
    `同じ値段で早く出したものから売れない（L2 ${by(l2).left}・L3 ${by(l3).left}・L1 ${by(l1).left}）`);
  need(p.bag(BUYER, food) === 2 && p.coins(BUYER) === 1000 - 2 * pr[0], "買った品とコインが合わない");
  /* 段0 までで3個 → L3 の残り2だけ（段1 の L1 は買わない） */
  const b2 = await p.post(BUYER, {type: "market.buy", key: food, qty: 3, maxStep: 0});
  need(b2.ok && b2.got.market.n === 2 && by(l1).left === 1, `「この段まで」を超えて買った（${JSON.stringify(b2.got)}）`);
  /* 受け取り: 売れた分から手数料を引いたもの */
  /* 手数料は出品1つごとに、売れた合計で1回分: L2 は1個、L3 は1個と2個に分かれて売れた3個 */
  const net = (n) => n * pr[0] - feeOf(env, n * pr[0]);
  const want = net(1) + net(3);
  need(by(l2).proceeds === pr[0] - feeOf(env, pr[0]), `出品に貯まった売り上げが 値段 − 手数料 でない（${by(l2).proceeds}）`);
  need(p.coins(SELLER) === 100, "買う人の取引で、出した人の書類にコインが入った（G-94）");
  const c1 = await p.post(SELLER, {type: "market.claim"});
  need(c1.ok && c1.got.market.coins === want && p.coins(SELLER) === 100 + want, `受け取りが合わない（${JSON.stringify(c1.got)} / ${want}）`);
  need(by(l2).live === false && by(l3).live === false && by(l1).live === true, "受け取ったあとの片づきの印が違う");
  /* 取り下げ: 残り1が戻り、手数料は無い */
  const cx = await p.post(SELLER, {type: "market.cancel", id: l1.got.market.id});
  need(cx.ok && cx.got.market.n === 1 && cx.got.market.coins === 0 && by(l1).status === "cancelled" && p.bag(SELLER, food) === 6,
    `取り下げで残りが戻らない（${JSON.stringify(cx.got ?? cx.why)}）`);
  /* 取り下げ直しは「済んでいる」、売れた品の取り下げは「売り場から下がっている」（字が別。何も動かない） */
  const cx2 = await p.post(SELLER, {type: "market.cancel", id: l1.got.market.id});
  const cs = await p.post(SELLER, {type: "market.cancel", id: l2.got.market.id});
  need(!cx2.ok && cx2.why === "already" && !cs.ok && cs.why === "gone" && p.bag(SELLER, food) === 6,
    `取り下げ直し ${cx2.why}・売れた品 ${cs.why}`);
  /* ほかの人の出品は下げられない */
  const l4 = await list(p, SELLER, dish, 1, 0);
  const steal = await p.post(BUYER, {type: "market.cancel", id: l4.got.market.id});
  need(!steal.ok && steal.why === "gone" && by(l4).status === "open", "ほかの人の出品を下げられた");
  /* 期限切れ: K-58 の時間が過ぎると売り台から消え、買えず、受け取ると戻る */
  p.clock.t += K["K-58"].expiryHours * H - 1;
  need((await p.me(BUYER)).me.market.board.some((x) => x.key === dish), "期限の前に売り台から消えた");
  p.clock.t += 2;
  need(!(await p.me(BUYER)).me.market.board.some((x) => x.key === dish), "期限が過ぎても売り台に出る");
  const late = await p.post(BUYER, {type: "market.buy", key: dish, qty: 1, maxStep: 4});
  need(!late.ok && late.why === "sold-out" && p.bag(BUYER, dish) === 0, "期限の過ぎた出品を買えた");
  const mine = (await p.me(SELLER)).me.market.mine.find((x) => x.id === l4.got.market.id);
  need(mine && mine.left === 1, "期限の過ぎた出品が自分の出品から消えた（受け取れない）");
  const c2 = await p.post(SELLER, {type: "market.claim"});
  need(c2.ok && c2.got.market.n === 1 && p.bag(SELLER, dish) === 2 && by(l4).live === false,
    `期限の過ぎた出品が受け取りで戻らない（${JSON.stringify(c2.got ?? c2.why)}）`);
  return true;
});

/* ---------------- コインを生まない（V-B04-2・V-B05-1） ---------------- */

add("MK-4 売り買いはコインを生まない: 2人のコインと出品に貯まった売り上げの合計は、手数料の分だけ減り、品の数は変わらない。取り下げと期限切れの戻りでは減らない（V-B04-2・V-B05-1）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const dish = dishKey(env);
  const p = place(env, {
    [SELLER]: life(env, SELLER, {coins: 50, bag: {[food]: 20, [dish]: 3}}),
    [BUYER]: life(env, BUYER, {coins: 2000, bag: {[food]: 1}}),
  });
  const who = [SELLER, BUYER];
  const items = () => [itemSum(p, who, food), itemSum(p, who, dish)];
  const it0 = items();
  let fees = 0;
  const c0 = coinSum(p, who);
  await list(p, SELLER, food, 10, 2);
  await list(p, SELLER, dish, 3, 4);
  await list(p, BUYER, food, 1, 0);
  need(coinSum(p, who) === c0 && same(items(), it0), "出しただけでコインか品が動いた");
  for (const [key, qty, max] of [[food, 4, 2], [dish, 2, 4], [food, 3, 4], [dish, 1, 4]]) {
    const before = p.listings().map((l) => ({...l}));
    const r = await p.post(BUYER, {type: "market.buy", key, qty, maxStep: max});
    need(r.ok, `買えない（${r.why}）`);
    for (const l of p.listings()) {
      const was = before.find((x) => x.id === l.id);
      const n = (was?.left ?? 0) - l.left;
      if (n > 0) fees += feeStep(env, was?.sold ?? 0, n, l.price);
    }
    need(coinSum(p, who) === c0 - fees, `買ったあとの合計が 手数料の分だけ減っていない（${coinSum(p, who)} / ${c0 - fees}）`);
    need(same(items(), it0), `買ったあとに品の数が変わった（${items()} / ${it0}）`);
  }
  need(fees > 0, "手数料が1度も引かれていない（コインの出口が無い）");
  await p.post(SELLER, {type: "market.claim"});
  p.clock.t += env.K["K-58"].expiryHours * H + 1;
  await p.post(SELLER, {type: "market.claim"});
  await p.post(BUYER, {type: "market.claim"});
  need(coinSum(p, who) === c0 - fees && same(items(), it0), "受け取り・期限切れの戻りで、コインか品が増えた・減った");
  return true;
});

/* ---------------- 同時に買う（取引の中で数え直す） ---------------- */

add("MK-13 ほかの人が先に買った品で断られた答えは、その品をもう売り台に並べない（ほかのサーバーが売った回でも）。頼んだ数に足りないと、頼んだ数と買えた数の両方を返す（総点検 R5・N8）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const p = place(env, {
    [SELLER]: life(env, SELLER, {coins: 0, bag: {[food]: 9}}),
    [BUYER]: life(env, BUYER, {coins: 500}),
  });
  const on = (me) => me.market.board.some((x) => x.key === food);
  const l = await list(p, SELLER, food, 1, 0);
  need(on((await p.me(BUYER)).me), "出した品が売り台に出ない");
  /* ほかのサーバーで売れた: 書類だけが変わり、このサーバーの売り台の控えは古いまま */
  const d = p.f.docs.get(LP + l.got.market.id);
  d.v = {...d.v, left: 0, sold: 1, status: "done"};
  d.ver += 1;
  const no = await p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0});
  need(!no.ok && no.why === "sold-out" && !on(no.me), `売り切れと答えたのに、売り台にまだ並ぶ（${no.why}）`);
  await list(p, SELLER, food, 3, 0);
  const few = await p.post(BUYER, {type: "market.buy", key: food, qty: 5, maxStep: 0});
  need(few.ok && few.got.market.n === 3 && few.got.market.want === 5, `頼んだ数と買えた数が分からない（${JSON.stringify(few.got ?? few.why)}）`);
  return true;
});

add("MK-5 同じ出品を2人が同時に買っても、売れるのは残りの数まで。取り下げと買いがぶつかっても、品もコインも増えない（取引の中で数え直す。いまの G-94）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const p = place(env, {
    [SELLER]: life(env, SELLER, {coins: 0, bag: {[food]: 3}}),
    [BUYER]: life(env, BUYER, {coins: 500}),
    [OTHER]: life(env, OTHER, {coins: 500}),
  });
  const who = [SELLER, BUYER, OTHER];
  const c0 = coinSum(p, who);
  const i0 = itemSum(p, who, food);
  const l = await list(p, SELLER, food, 1, 0);
  const retries = p.f.stats.retries;
  const [a, b] = await Promise.all([
    p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0}),
    p.post(OTHER, {type: "market.buy", key: food, qty: 1, maxStep: 0}),
  ]);
  need([a, b].filter((r) => r.ok).length === 1 && [a, b].some((r) => !r.ok && r.why === "sold-out"),
    `最後の1個が2回売れた・どちらも買えない（${a.ok}/${a.why} ${b.ok}/${b.why}）`);
  need(p.f.stats.retries > retries, "ぶつかった取引がやり直していない（偽物が見張れていない）");
  need(p.bag(BUYER, food) + p.bag(OTHER, food) === 1, "買えた品の数が残りの数と違う");
  const price = pricesOf(env, food)[0];
  need(coinSum(p, who) === c0 - feeOf(env, price) && itemSum(p, who, food) === i0, "同時に買って、コインか品が増えた");
  need(p.listings().find((x) => x.id === l.got.market.id).left === 0, "出品の残りが 0 にならない");
  /* 取り下げと買いが同時 */
  const l2 = await list(p, SELLER, food, 1, 0);
  const c1 = coinSum(p, who);
  const [x, y] = await Promise.all([
    p.post(SELLER, {type: "market.cancel", id: l2.got.market.id}),
    p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0}),
  ]);
  need(x.ok !== y.ok, `取り下げと買いが両方通った・両方断られた（${x.ok}/${x.why} ${y.ok}/${y.why}）`);
  need(itemSum(p, who, food) === i0, "取り下げと買いがぶつかって、品が増えた・減った");
  need(coinSum(p, who) === c1 - (y.ok ? feeOf(env, price) : 0), "取り下げと買いがぶつかって、コインが増えた");
  return true;
});

/* ---------------- 期限切れが窓を埋めても買える（G-44） ---------------- */

add("MK-6 期限の過ぎた出品が買いの窓を埋めていても、その先の売り中が買える。見かけた期限切れは売り台から下げ、出した人はあとで受け取れる（G-44・いまの #1633 の見直し 1）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const pr = pricesOf(env, food);
  const p = place(env, {
    [SELLER]: life(env, SELLER, {coins: 0}),
    [OTHER]: life(env, OTHER, {coins: 0, bag: {[food]: 1}}),
    [BUYER]: life(env, BUYER, {coins: 500}),
  });
  /* 期限の過ぎた安い出品を、買いの窓の数だけ（出した人の書類を通さず、置き場に直に） */
  const n = env.mk.BUY_SCAN4;
  for (let i = 0; i < n; i++) {
    const id = `${String(i).padStart(4, "0")}${"a".repeat(28)}`;
    p.f.docs.set(`${LP}${id}`, {v: {island: ISL, seller: SELLER, key: food, price: pr[0], step: 0, qty: 1,
      left: 1, sold: 0, proceeds: 0, createdAt: T0 - 100 * H + i, expiresAt: T0 - H, status: "open",
      live: true, updatedAt: T0 - 100 * H}, ver: 0});
  }
  p.clock.t += MIN;
  const ok = await list(p, OTHER, food, 1, 0);
  const r = await p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0});
  need(r.ok && r.got.market.n === 1, `期限切れの先の売り中に届かない（${r.why}）`);
  need(p.listings().find((l) => l.id === ok.got.market.id).left === 0, "売り中の出品から売れていない");
  const old = p.listings().filter((l) => l.seller === SELLER);
  need(old.length === n && old.every((l) => l.status === "done" && l.live === true && l.left === 1),
    "見かけた期限切れを売り台から下げない・出した人の分を消した");
  const c = await p.post(SELLER, {type: "market.claim"});
  need(c.ok && c.got.market.n === n && p.bag(SELLER, food) === n, `下げた期限切れを受け取れない（${JSON.stringify(c.got ?? c.why)}）`);
  return true;
});

/* ---------------- 試しの入れ物（VM-38） ---------------- */

add("MK-7 切り替えの前は、出品を試しの入れ物の下（gameTrial/market/gameListings）にだけ書き、いまの市場の入れ物（gameListings）と本番の書類（gamePlayers）には1つも書かない。切り替えのあとは本番の gameListings（VM-38・表1-2）", async (env) => {
  const food = `m:${basicFood(env)}`;
  need(env.sv.sidePath("trial", "listings") === "gameTrial/market/gameListings" &&
    env.sv.sidePath("live", "listings") === "gameListings", "出品の入れ物の道が表1-2 と違う");
  const p = place(env, {
    [SELLER]: life(env, SELLER, {bag: {[food]: 5}}),
    [BUYER]: life(env, BUYER, {coins: 500}),
  });
  const l = await list(p, SELLER, food, 3, 0);
  await p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0});
  await p.post(SELLER, {type: "market.claim"});
  await p.post(SELLER, {type: "market.cancel", id: l.got.market.id});
  const bad = p.f.stats.writes.filter((w) => !w.startsWith("gameTrial/"));
  need(!bad.length, `試しの入れ物の外に書いた: ${[...new Set(bad)].join(", ")}`);
  need(p.f.stats.writes.some((w) => w.startsWith(LP)), "試しの出品を書いていない（見張れていない）");
  need(![...p.f.docs.keys()].some((k) => k.startsWith("gameListings/")), "いまの市場の入れ物に出品がある");
  return true;
});

/* ---------------- 名前を出さない・相手を選べない（G-41・G-42） ---------------- */

add("MK-8 名前を出さない・相手を選べない: 売り台と答えに、出した人・出品の id・出した時刻が入らず、本文に値段・相手・個数の外れを書いても効かない（G-41・G-42・G-95）", async (env) => {
  const {K} = env;
  const food = `m:${basicFood(env)}`;
  const pr = pricesOf(env, food);
  const p = place(env, {
    [SELLER]: life(env, SELLER, {bag: {[food]: 10}}),
    [OTHER]: life(env, OTHER, {bag: {[food]: 10}}),
    [BUYER]: life(env, BUYER, {coins: 500}),
  });
  /* 改造した端末: 値段・出した人・期限を本文に書く → 効かない */
  const l = await p.post(SELLER, {type: "market.list", key: food, lot: 1, step: 2, price: 1, seller: BUYER,
    expiresAt: T0 + 9999 * H, qty: 99, left: 99});
  need(l.ok, `余計な欄のある本文で出せない（${l.why}）`);
  const d = p.listings().find((x) => x.id === l.got.market.id);
  need(d.price === pr[2] && d.seller === SELLER && d.qty === 1 && d.left === 1 &&
    d.expiresAt === T0 + K["K-58"].expiryHours * H, `本文の値段・相手・数・期限が効いた: ${JSON.stringify(d)}`);
  p.clock.t += MIN;
  const cheap = await list(p, OTHER, food, 1, 0);
  /* 出してから買うまでに時を進める。買う人の持ち物は「手に入れた時刻」（`bagAt`）を返すので、同じ時刻に買うと、
     自分が買った時刻を出品の時刻の漏れと見分けられない（2026-12-15。持ち物の返り値に時刻が入ってから赤だった） */
  p.clock.t += MIN;
  /* 改造した端末: 出品の id・相手・値段を書いて買う → いちばん安いものから、出品の値段で */
  const b = await p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 4, id: l.got.market.id,
    seller: SELLER, price: 1});
  need(b.ok && b.got.market.coins === pr[0] && p.listings().find((x) => x.id === cheap.got.market.id).left === 0,
    `本文で相手・値段を選べた（${JSON.stringify(b.got)}）`);
  /* 決まった口・段・上限の外は形で断る */
  for (const body of [
    {type: "market.list", key: food, lot: 2, step: 0},
    {type: "market.list", key: food, lot: 1, step: K["K-58"].tiers.length},
    {type: "market.list", key: food, lot: 1, step: -1},
    {type: "market.list", key: food, lot: 1.5, step: 0},
    {type: "market.buy", key: food, qty: env.mk.MARKET_BUY_MAX4 + 1, maxStep: 0},
    {type: "market.buy", key: food, qty: 0, maxStep: 0},
    {type: "market.buy", key: food, qty: 1, maxStep: K["K-58"].tiers.length},
    {type: "market.cancel", id: "not-an-id"},
  ]) {
    const r = await p.post(SELLER, body);
    need(r.status === 400 && r.why === "bad-request", `${JSON.stringify(body)} を形で断らない（${r.status} ${r.why}）`);
  }
  /* 改造した端末: 持っていない数を出す・足りないコインで買う・受け取りを2度送る → 断られ、何も動かない */
  const n0 = p.listings().length;
  const poor = await p.post(OTHER, {type: "market.list", key: food, lot: 10, step: 0});
  need(!poor.ok && poor.why === "no-item" && p.bag(OTHER, food) === 9 && p.listings().length === n0,
    `持っていない数を出せた（${poor.why}・${p.bag(OTHER, food)}）`);
  const c0 = p.coins(OTHER);
  p.set(OTHER, (d) => (d.coins = pr[2] - 1));
  const broke = await p.post(OTHER, {type: "market.buy", key: food, qty: 1, maxStep: 4});
  need(!broke.ok && broke.why === "coins" && p.coins(OTHER) === pr[2] - 1 && p.bag(OTHER, food) === 9 &&
    p.listings().find((x) => x.id === l.got.market.id).left === 1, `足りないコインで買えた（${broke.why}）`);
  p.set(OTHER, (d) => (d.coins = c0));
  const once = await p.post(OTHER, {type: "market.claim"});
  const twice = await p.post(OTHER, {type: "market.claim"});
  need(once.ok && !twice.ok && twice.why === "already" && p.coins(OTHER) === c0 + once.got.market.coins,
    `受け取りを2度できた（${JSON.stringify(twice.got ?? twice.why)}）`);
  /* 答えに、ほかの人の名前・出品の id・出した時刻が入らない */
  const seen = JSON.stringify([await p.me(BUYER), b]);
  for (const bad of [SELLER, OTHER, l.got.market.id, cheap.got.market.id, String(T0 + MIN)]) {
    need(!seen.includes(bad), `買う人の答えに ${bad.slice(0, 8)}… が入る`);
  }
  const board = (await p.me(BUYER)).me.market.board;
  need(board.length && board.every((x) => same(Object.keys(x).sort(), ["key", "prices", "steps"]) &&
    x.steps.every((s) => same(Object.keys(s).sort(), ["price", "qty", "step"]))), `売り台の欄が多い: ${JSON.stringify(board)}`);
  return true;
});

/* ---------------- 口数と受け取らずに持てる数（V-B06-2・G-42） ---------------- */

add("MK-9 1人が同時に出しておけるのは K-58 の口数まで。受け取らずに持てる出品にも上限があり、超えたら先に受け取る（V-B06-2・G-42）", async (env) => {
  const {K, mk} = env;
  const food = `m:${basicFood(env)}`;
  const slots = K["K-58"].slots;
  const cap = mk.MARKET_UNCLAIMED4;
  const p = place(env, {[SELLER]: life(env, SELLER, {bag: {[food]: cap + slots + 5}})});
  for (let i = 0; i < slots; i++) await list(p, SELLER, food, 1, 0);
  const no = await p.post(SELLER, {type: "market.list", key: food, lot: 1, step: 0});
  need(!no.ok && no.why === "listing-limit", `口数 ${slots} を超えて出せた（${no.why}）`);
  /* 期限で空いた口には出せるが、受け取らずに持てる数を超えたら断る */
  while ((await p.me(SELLER)).me.market.unclaimed.n < cap) {
    p.clock.t += K["K-58"].expiryHours * H + 1;
    const free = Math.min(slots, cap - (await p.me(SELLER)).me.market.unclaimed.n);
    for (let i = 0; i < free; i++) await list(p, SELLER, food, 1, 0);
  }
  p.clock.t += K["K-58"].expiryHours * H + 1;
  const full = await p.post(SELLER, {type: "market.list", key: food, lot: 1, step: 0});
  need(!full.ok && full.why === "claim-first", `受け取らずに ${cap} 件を超えて出せた・口数の上限と同じ理由で断った（${full.why}）`);
  const c = await p.post(SELLER, {type: "market.claim"});
  need(c.ok && c.got.market.n === cap, `受け取りで全部戻らない（${JSON.stringify(c.got)}）`);
  const again = await p.post(SELLER, {type: "market.list", key: food, lot: 1, step: 0});
  need(again.ok, `受け取ったあとに出せない（${again.why}）`);
  return true;
});

/* ---------------- 買った品（V-B06-3） ---------------- */

add("MK-10 買った品は図鑑・最高品質・経験値・導入クエスト・デイリーのどれにも入らない。買った料理は食べる・売ることができ、買った動画素材と写真素材は売れる。市場の操作はスタミナを使わず、0 でもできる（V-B06-3・V-D03-3）", async (env) => {
  const dish = dishKey(env);
  const media = `v:${env.qg.QUIZ_DISHES4[0].id}:2`;
  const photo = `f:${env.ph.landmarks4()[0].plot.id}:2`;
  const buyer = life(env, BUYER, {coins: 1000});
  buyer.stamina = {v: 0, at: T0};
  /* その日のデイリーを置く（買うで進まないことを見る） */
  buyer.daily = {day: env.day.day4(T0), at: T0, tasks: [
    task4("cook", dish.slice(0, dish.lastIndexOf(":")), {id: "d1"}),
    task4("sellShop", dish, {id: "d2"}),
  ]};
  const seller = life(env, SELLER, {bag: {[dish]: 3, [media]: 2, [photo]: 2}});
  seller.stamina = {v: 0, at: T0};
  const p = place(env, {[SELLER]: seller, [BUYER]: buyer});
  await list(p, SELLER, dish, 3, 0);
  await list(p, SELLER, media, 1, 0);
  await list(p, SELLER, photo, 1, 0);
  const keep = (d) => JSON.stringify({dex: d.dex, best: d.best, seen: d.seen, xp: d.xp, rx: d.residentXp,
    intro: d.intro, daily: d.daily, cooked: d.cooked, fails: d.fails});
  const was = keep(p.doc(BUYER));
  const r = await p.post(BUYER, {type: "market.buy", key: dish, qty: 2, maxStep: 0});
  const m = await p.post(BUYER, {type: "market.buy", key: media, qty: 1, maxStep: 0});
  const f = await p.post(BUYER, {type: "market.buy", key: photo, qty: 1, maxStep: 0});
  need(r.ok && m.ok && f.ok, `スタミナ 0 で買えない（${r.why} ${m.why} ${f.why}）`);
  need(!r.got.progress && !m.got.progress && !f.got.progress, "買って進み（導入クエスト・デイリー・経験値）が付いた");
  need(keep(p.doc(BUYER)) === was, "買った品が図鑑・最高品質・経験値・導入クエスト・デイリーに入った");
  need(p.doc(BUYER).stamina.v === 0 && p.doc(SELLER).stamina.v === 0, "市場の操作でスタミナが動いた");
  need(!p.f.stats.writes.some((w) => w.startsWith("gameIsland")), "買って島の数え（共同クエスト）に書いた");
  const eat = await p.post(BUYER, {type: "dish.eat", key: dish});
  need(eat.ok && p.bag(BUYER, dish) === 1, `買った料理を食べられない（${eat.why}）`);
  const sell = await p.post(BUYER, {type: "shop.sell", key: dish, n: 1});
  need(sell.ok && p.bag(BUYER, dish) === 0, `買った料理を売店に売れない（${sell.why}）`);
  const sellM = await p.post(BUYER, {type: "shop.sell", key: media, n: 1});
  need(sellM.ok, `買った動画素材を売店に売れない（${sellM.why}）`);
  const sellF = await p.post(BUYER, {type: "shop.sell", key: photo, n: 1});
  need(sellF.ok && p.bag(BUYER, photo) === 0, `買った写真素材を売店に売れない（${sellF.why}）`);
  const dex = p.doc(BUYER).dex ?? {};
  need(!Object.keys(dex).some((k) => k === `d:${env.ck.starterRecipe().id}` || k.startsWith("o:")),
    "買った料理・動画素材が、食べる・売るのあとで図鑑に載った");
  need(!Object.keys(dex).some((k) => k.startsWith("l:")),
    "買った写真素材が、売るのあとで図鑑に載った");
  return true;
});

/* ---------------- 珍品（V-E04-2・V-B06-1・V-B06-3。決定の記録 0141） ---------------- */

/** 珍品の手元の数（`rares`） */
const rareN = (p, uid, key) => Number(p.doc(uid)?.rares?.[key.slice(2)]) || 0;
/** 珍品の合計（人の手元 ＋ 出品の残り） */
const rareSum = (p, uids, key) => uids.reduce((a, u) => a + rareN(p, u, key), 0) +
  p.listings().filter((l) => l.key === key).reduce((a, l) => a + (Number(l.left) || 0), 0);
/** 珍品を持つ人（見つけて図鑑に載り、手に持たせている。前からの書類なので `bagAt` に珍品の時刻は無い） */
function finder(env, uid, key, o = {}) {
  const s = life(env, uid, o);
  s.rares = {[key.slice(2)]: 1};
  s.dex = {...s.dex, [key]: T0 - 9 * H};
  s.wear = {...s.wear, item: key};
  return s;
}

add("MK-14 前から持っている珍品を出せて、取り下げ・期限切れ・売れた分の受け取りが食材と同じに通る。出しても・売れても、出した人の図鑑と着せ替えは残る。同じ1つを同時に2回出す・同時に2人が買うと、動くのは1つだけ（V-B06-1・V-E04-2）", async (env) => {
  const key = "r:gear";
  const pr = pricesOf(env, key);
  need(pr[0] === env.K["K-57"].buyback.rare, `いちばん低い段 ${pr[0]} が売店の買い取り値でない`);
  const p = place(env, {
    [SELLER]: finder(env, SELLER, key, {coins: 0}),
    [BUYER]: life(env, BUYER, {coins: 5000}),
    [OTHER]: life(env, OTHER, {coins: 5000}),
  });
  const who = [SELLER, BUYER, OTHER];
  const kept = () => p.doc(SELLER).dex[key] === T0 - 9 * H && p.doc(SELLER).wear.item === key;
  const view = (await p.me(SELLER)).me.market;
  need(view.sell.some((x) => x.key === key && x.n === 1 && same(x.prices, pr)) && view.names[key] && view.pics[key]?.endsWith(".webp"),
    `出せる品に珍品が並ばない・名前と絵が無い（${JSON.stringify([view.names, view.pics])}）`);
  /* 1つを同時に2回出す → 出るのは1つだけ */
  const two = await Promise.all([0, 1].map(() => p.post(SELLER, {type: "market.list", key, lot: 1, step: 0})));
  need(two.filter((r) => r.ok).length === 1 && two.some((r) => r.why === "no-item") && rareSum(p, who, key) === 1,
    `1つしか無い珍品が2回出た（${two.map((r) => r.why ?? "ok")}・合計 ${rareSum(p, who, key)}）`);
  need(rareN(p, SELLER, key) === 0 && kept(), "出したら、図鑑か着せ替えから消えた");
  /* 取り下げで戻る */
  const l1 = two.find((r) => r.ok).got.market.id;
  const cx = await p.post(SELLER, {type: "market.cancel", id: l1});
  need(cx.ok && rareN(p, SELLER, key) === 1 && p.bag(SELLER, key) === 0, `取り下げで珍品が手元に戻らない（${cx.why}）`);
  /* 期限切れで戻る */
  await list(p, SELLER, key, 1, 4);
  p.clock.t += env.K["K-58"].expiryHours * H + 1;
  const c1 = await p.post(SELLER, {type: "market.claim"});
  need(c1.ok && c1.got.market.n === 1 && rareN(p, SELLER, key) === 1, `期限切れの珍品が戻らない（${JSON.stringify(c1.got ?? c1.why)}）`);
  /* 2人が同時に買う → 売れるのは1つ */
  await list(p, SELLER, key, 1, 0);
  const [a, b] = await Promise.all([BUYER, OTHER].map((u) => p.post(u, {type: "market.buy", key, qty: 1, maxStep: 0})));
  need([a, b].filter((r) => r.ok).length === 1 && rareN(p, BUYER, key) + rareN(p, OTHER, key) === 1 && rareSum(p, who, key) === 1,
    `1つの珍品が2回売れた・消えた（${a.why ?? "ok"} ${b.why ?? "ok"}・合計 ${rareSum(p, who, key)}）`);
  const c2 = await p.post(SELLER, {type: "market.claim"});
  need(c2.ok && p.coins(SELLER) === pr[0] - feeOf(env, pr[0]), `売り上げが 値段 − 手数料 でない（${p.coins(SELLER)}）`);
  need(rareN(p, SELLER, key) === 0 && kept(), "売れたら、図鑑か着せ替えから消えた");
  const again = await p.post(SELLER, {type: "market.list", key, lot: 1, step: 0});
  need(!again.ok && again.why === "no-item", "売れて手元に無い珍品を、もう一度出せた");
  return true;
});

add("MK-15 市場で買った珍品は、図鑑にも図鑑の本数にも載らず、経験値・進みも増えない。手元に在るあいだだけ着せ替えに付けられ、売店に売ると外れる。買った人が旅で見つければ載る（V-E03-2・V-E04-1・V-A02-2・V-A02-3・V-C10-4・決定の記録 0141）", async (env) => {
  const key = "r:gear";
  const pr = pricesOf(env, key);
  const p = place(env, {
    [SELLER]: finder(env, SELLER, key, {coins: 0}),
    [BUYER]: life(env, BUYER, {coins: 5000}),
  });
  p.doc(SELLER).rares.gear = 2;
  await list(p, SELLER, key, 1, 0);
  await list(p, SELLER, key, 1, 0);
  const no = await p.post(BUYER, {type: "wear.set", item: key, pet: null});
  need(!no.ok && no.why === "not-dex", `買う前の珍品を持てた（${no.why}）`);
  const xp = (d) => JSON.stringify([d.xp, d.residentXp, d.intro, d.daily, d.best, d.dex]);
  const was = xp(p.doc(BUYER));
  const got = (await p.me(BUYER)).me.book;
  const r = await p.post(BUYER, {type: "market.buy", key, qty: 1, maxStep: 0});
  need(r.ok && rareN(p, BUYER, key) === 1 && p.doc(BUYER).dex?.[key] === undefined, `買えない・買った珍品が図鑑に載った（${r.why}）`);
  need(!r.got.progress && xp(p.doc(BUYER)) === was && p.coins(BUYER) === 5000 - pr[0], "買って図鑑・経験値・進みが増えた・コインが合わない");
  need(r.me.book.total.got === got.total.got && r.me.book.hand.some((x) => x.key === key && x.name),
    "図鑑の本数が増えた・手に持てる品に並ばない");
  /* 開き直しても載らない（始まる前に見つけた珍品と取り違えない） */
  p.clock.t += MIN;
  await p.me(BUYER);
  const w = await p.post(BUYER, {type: "wear.set", item: key, pet: null});
  need(w.ok && p.doc(BUYER).wear.item === key && p.doc(BUYER).dex?.[key] === undefined, `買った珍品を手に持てない・図鑑に載った（${w.why}）`);
  const r2 = await p.post(BUYER, {type: "market.buy", key, qty: 1, maxStep: 0});
  need(r2.ok && r2.me.book.wear.hand === 2, `2つ目を買えない・手元の数が返らない（${r2.why}）`);
  const s1 = await p.post(BUYER, {type: "shop.sell", key, n: 1});
  need(s1.ok && p.doc(BUYER).wear.item === key, `まだ1つ在るのに外れた（${s1.why}）`);
  const s2 = await p.post(BUYER, {type: "shop.sell", key, n: 1});
  need(s2.ok && rareN(p, BUYER, key) === 0 && p.doc(BUYER).wear.item === null && p.doc(BUYER).dex?.[key] === undefined,
    `最後の1つを売っても、手に持ったまま（${s2.why}）`);
  const w2 = await p.post(BUYER, {type: "wear.set", item: key, pet: null});
  need(!w2.ok && w2.why === "not-dex", "手元に無くなった珍品を持てた");
  return true;
});

add("MK-16 買った料理・動画素材・写真素材も、珍品と同じ決まり: 図鑑に載らず、手元に在るあいだ手に持て、同時に2回売っても減るのは1つで、無くなったら外れる。取り下げで戻った品は、また持てる（V-A02-2・V-A02-3・V-E03-2・#2057）", async (env) => {
  const goods = [dishKey(env), `v:${env.qg.QUIZ_DISHES4[0].id}:2`, `f:${env.ph.landmarks4()[0].plot.id}:2`];
  const {handKey4} = env.bk;
  for (const key of goods) {
    const hold = handKey4(key);
    const p = place(env, {[SELLER]: life(env, SELLER, {bag: {[key]: 1}}), [BUYER]: life(env, BUYER, {coins: 5000})});
    delete p.doc(BUYER).dex[hold];
    const was = JSON.stringify([p.doc(BUYER).xp, p.doc(BUYER).best, p.doc(BUYER).dex]);
    await list(p, SELLER, key, 1, 0);
    const r = await p.post(BUYER, {type: "market.buy", key, qty: 1, maxStep: 0});
    need(r.ok && JSON.stringify([p.doc(BUYER).xp, p.doc(BUYER).best, p.doc(BUYER).dex]) === was, `${key}: 買えない・経験値か最高品質か図鑑が動いた（${r.why}）`);
    const w = await p.post(BUYER, {type: "wear.set", item: hold, pet: null});
    need(w.ok && p.doc(BUYER).wear.item === hold, `${key}: 買った品を持てない（${w.why}）`);
    /* 市場に出すと手元から無くなって外れ、取り下げで戻っても付け直さない */
    const l = await list(p, BUYER, key, 1, 0);
    need(p.doc(BUYER).wear.item === null, `${key}: 市場に出しても、手に持ったまま`);
    const id = l?.id ?? l?.got?.market?.id ?? p.listings().find((x) => x.seller === BUYER && x.status === "open")?.id;
    const cx = await p.post(BUYER, {type: "market.cancel", id});
    need(cx.ok && p.doc(BUYER).wear.item === null, `${key}: 取り下げられない・勝手に付け直した（${cx.why}）`);
    need((await p.post(BUYER, {type: "wear.set", item: hold, pet: null})).ok, `${key}: 戻った品を持てない`);
    const two = await Promise.all([0, 1].map(() => p.post(BUYER, {type: "shop.sell", key, n: 1})));
    need(two.filter((x) => x.ok).length === 1 && two.some((x) => x.why === "no-item") && p.bag(BUYER, key) === 0,
      `${key}: 1つしか無い品が2回売れた（${two.map((x) => x.why ?? "ok")}）`);
    need(p.doc(BUYER).wear.item === null, `${key}: 売っても、手に持ったまま`);
  }
  return true;
});

add("MK-17 前の版の部品が持ち物に入れた珍品（`bag` の `r:`）は、次の取引で手元の数に1度だけ移り、増えも消えもしない。売り買いが始まる前に見つけたのに図鑑に無い珍品（手に入れた時刻が無い）は載り、買っただけの珍品は載らない。変わりの無い書類は書き換えない（V-E04-2・移行の仕様 表1-4）", async (env) => {
  const s = life(env, SELLER, {coins: 0});
  s.rares = {gear: 1};
  s.bag = {...s.bag, "r:gear": 1, "r:boza": 1};
  s.bagAt = {...s.bagAt, "r:boza": T0 - H};
  const p = place(env, {[SELLER]: s});
  for (let i = 0; i < 2; i++) {
    const me = (await p.me(SELLER)).me;
    const rows = me.bag.items.filter((x) => x.tab === "rare");
    need(rows.length === 2 && rows.find((x) => x.key === "r:gear")?.n === 2 && rows.find((x) => x.key === "r:boza")?.n === 1,
      `${i + 1}回目に開いて、珍品の数が合わない（${JSON.stringify(rows.map((x) => [x.key, x.n]))}）`);
  }
  const r = await p.post(SELLER, {type: "shop.sell", key: "r:gear", n: 2});
  const d = p.doc(SELLER);
  need(r.ok && !d.rares.gear && d.rares.boza === 1 && !Object.keys(d.bag).some((k) => k.startsWith("r:")), `移した珍品を売れない・二重に残る（${r.why}・${JSON.stringify([d.bag, d.rares])}）`);
  need(d.dex["r:boza"] === undefined && d.dex["r:gear"] !== undefined, `図鑑のそろえ方が違う（${JSON.stringify(d.dex)}）`);
  const {settleRares4} = env.bk;
  const before = JSON.stringify(d);
  need(settleRares4(d) === 0 && JSON.stringify(d) === before, "そろっている書類を書き換えた");
  return true;
});

/* ---------------- 売り台の控え ---------------- */

add("MK-11 売り台は取引の外で読み、温かいインスタンスで30秒まで持つ。自分の取引で書いた出品は次の答えにすぐ出る（いまの BOARD_CACHE_MS と同じ）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const pr = pricesOf(env, food);
  const p = place(env, {
    [SELLER]: life(env, SELLER, {bag: {[food]: 5}}),
    [BUYER]: life(env, BUYER, {coins: 100}),
  });
  const qty = async () => (await p.me(BUYER)).me.market.board.find((x) => x.key === food)?.steps[0]?.qty ?? 0;
  need((await qty()) === 0, "空の売り台に品がある");
  /* ほかのインスタンスが書いた出品（置き場に直に）: 控えの間は出ず、過ぎたら出る */
  p.f.docs.set(`${LP}${"b".repeat(32)}`, {v: {island: ISL, seller: OTHER, key: food, price: pr[0], step: 0, qty: 1,
    left: 1, sold: 0, proceeds: 0, createdAt: T0, expiresAt: T0 + 9 * H, status: "open", live: true}, ver: 0});
  need((await qty()) === 0, "控えの間に、ほかのインスタンスの出品を読み直した（毎回読むと読みが増える）");
  p.clock.t += env.mk.BOARD_CACHE_MS4;
  need((await qty()) === 1, "控えの時間が過ぎても、売り台が古いまま");
  /* 自分（このインスタンス）の取引で書いた出品は、すぐ出る */
  await list(p, SELLER, food, 3, 0);
  need((await qty()) === 4, `このインスタンスで書いた出品が売り台にすぐ出ない（${await qty()}）`);
  return true;
});

/* ---------------- 分けて売れたときの手数料（V-B06-2） ---------------- */

add("MK-12 1つの出品は、何回に分けて売れても、受け取る額がまとめて売れたときと同じ（売れた合計 − その手数料）。残りが戻ったときも、売れた分の合計で計算する（V-B06-2）", async (env) => {
  const food = `m:${basicFood(env)}`;
  const pr = pricesOf(env, food);
  const LOT = 10;
  const want = (n, step) => n * pr[step] - feeOf(env, n * pr[step]);
  /* 1こずつ・まちまち・まとめて。どれも同じ受け取り */
  for (const cut of [Array(LOT).fill(1), [3, 1, 4, 2], [LOT]]) {
    for (const step of [0, pr.length - 1]) {
      const p = place(env, {
        [SELLER]: life(env, SELLER, {bag: {[food]: LOT}}),
        [BUYER]: life(env, BUYER, {coins: 5000}),
      });
      await list(p, SELLER, food, LOT, step);
      for (const qty of cut) {
        const b = await p.post(BUYER, {type: "market.buy", key: food, qty, maxStep: step});
        need(b.ok, `買えない（${b.why}）`);
      }
      const c = await p.post(SELLER, {type: "market.claim"});
      need(c.ok && c.got.market.coins === want(LOT, step),
        `値段 ${pr[step]} を ${cut.join("+")} で売ると、受け取りが ${c.got?.market?.coins}（まとめて売れたら ${want(LOT, step)}）`);
    }
  }
  /* 途中まで売れて期限が来た出品も、売れた分の合計で計算する */
  const p = place(env, {
    [SELLER]: life(env, SELLER, {bag: {[food]: LOT}}),
    [BUYER]: life(env, BUYER, {coins: 5000}),
  });
  await list(p, SELLER, food, LOT, 0);
  for (let i = 0; i < 3; i++) await p.post(BUYER, {type: "market.buy", key: food, qty: 1, maxStep: 0});
  p.clock.t += env.K["K-58"].expiryHours * H + 1;
  const c = await p.post(SELLER, {type: "market.claim"});
  need(c.ok && c.got.market.coins === want(3, 0) && p.bag(SELLER, food) === LOT - 3,
    `3こだけ売れた出品の受け取りが違う（${JSON.stringify(c.got)}・手元 ${p.bag(SELLER, food)}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "mk-staleboard": {why: "直す前: 断ったときに、売り台の控えを捨てない",
    patches: B("game/v4/serve", "const asked = out.ok ? [] :", "const asked = true ? [] :"), red: ["MK-13"]},
  "mk-nowant": {why: "直す前: 買えた数だけを返す",
    patches: B("game/v4/parts/market", "want: b.qty", "ok: 1"), red: ["MK-13"]},
  "mk-cancelwhy": {why: "直す前: 取り下げ直しも、売れた品と同じ「もう無い」で断る",
    patches: B("game/v4/parts/market", "why: \"already\" };\n        if (l.status !== \"open\")", "why: \"gone\" };\n        if (l.status !== \"open\")"), red: ["MK-3"]},
  "mk-buff": {why: "バフの品（b:）を出せる種類に足す",
    patches: B("game/v4/market", "{ head: \"f\", star: true, what: \"写真素材\" },",
      "{ head: \"f\", star: true, what: \"写真素材\" },\n    { head: \"b\", star: false, what: \"バフ\" },"),
    red: ["MK-1"]},
  "mk-tier": {why: "いちばん低い段を、売店の買い取り値より下げる（段に 0.9 を掛ける）",
    patches: B("game/v4/market", "const p = Math.max(1, Math.round(base * t));", "const p = Math.max(1, Math.round(base * t * 0.9));"),
    red: ["MK-2", "MK-12", "MK-14", "MK-15"]},
  "mk-fee0": {why: "手数料を引かない（売り買いがコインの出口にならない）",
    patches: B("game/v4/market", "return Math.max(1, Math.floor(total * Number(k_gen_1.K[\"K-58\"].fee)));", "return 0;"),
    red: ["MK-2", "MK-3", "MK-4", "MK-5", "MK-12", "MK-14"]},
  "mk-feeeach": {why: "手数料を、売れた1回ごとに切り捨てる（前の形。安い品を1こずつ売ると受け取りが減る）",
    patches: B("game/v4/market", "marketFee4((l.sold + n) * l.price) -\n                (l.sold > 0 ? marketFee4(l.sold * l.price) : 0)", "marketFee4(n * l.price)"),
    red: ["MK-3", "MK-4", "MK-12"]},
  "mk-onefull": {why: "受け取り待ちの上限も、口数の上限と同じ理由で断る（前の形。画面が「受け取って」と言えない）",
    patches: B("game/v4/parts/market", "why: \"claim-first\"", "why: \"listing-limit\""),
    red: ["MK-9"]},
  "mk-order": {why: "同じ値段なら、あとに出したものから売る",
    patches: B("game/v4/market", "a.createdAt - b.createdAt ||", "b.createdAt - a.createdAt ||"),
    red: ["MK-3"]},
  "mk-self": {why: "自分の出品も買える",
    patches: B("game/v4/market", "l.price <= maxPrice && l.seller !== uid)", "l.price <= maxPrice)"),
    red: ["MK-3"]},
  "mk-expiry": {why: "期限の過ぎた出品も売る",
    patches: B("game/v4/market", "return l.status === \"open\" && l.expiresAt > now && l.left > 0;",
      "return l.status === \"open\" && l.left > 0;"),
    red: ["MK-3", "MK-6"]},
  "mk-mint": {why: "買う人のコインを減らさない（売り買いがコインを生む）",
    patches: B("game/v4/parts/market", "s.coins = s.coins - f.spent;\n", ""),
    red: ["MK-3", "MK-4", "MK-5", "MK-15"]},
  "mk-race": {why: "買いの候補を取引の外で読む（同時の買いで数え直さない）",
    patches: B("game/v4/serve", "side: await readSide(db, tx, route, reads, job.now, job.uid)", "side: await readSide(db, null, route, reads, job.now, job.uid)"),
    red: ["MK-5", "MK-14"]},
  "mk-sweep": {why: "期限切れを下げた買いを、やり直さない",
    patches: B("game/v4/serve", "await once4(db, job, reg) : first;", "first : first;"),
    red: ["MK-6"]},
  "mk-trial": {why: "試しの出品を、いまの市場の入れ物（gameListings）に書く",
    patches: B("game/v4/serve", "return route === \"trial\" ? `${shape_1.NAMES.trial}/${shape_1.NAMES.trialMarket}/${name}` :",
      "return route === \"trial\" ? name :"),
    red: ["MK-3", "MK-4", "MK-5", "MK-6", "MK-7", "MK-8", "MK-11", "MK-13", "MK-14"]},
  "mk-anon": {why: "売り台に出した人を出す",
    patches: B("game/v4/market", ".map(([step, v]) => ({ step, price: v.price, qty: v.qty })),",
      ".map(([step, v]) => ({ step, price: v.price, qty: v.qty, by: [...ls].find((l) => l.key === key && l.step === step)?.seller })),"),
    red: ["MK-8"]},
  "mk-at": {why: "買った品の「手に入れた時刻」に、出品の時刻を写す（出した時刻が買う人に漏れる）",
    patches: B("game/v4/parts/market", "(0, bag_1.addItem4)(s, island, b.key, f.bought, c.now);",
      "(0, bag_1.addItem4)(s, island, b.key, f.bought, byId.get(f.fills[0].id).createdAt);"),
    red: ["MK-8"]},
  "mk-lot": {why: "決まった口の外の個数でも出せる",
    patches: B("game/v4/parts/market", "if (!prices || !isInt(lot) || !market_1.MARKET_LOTS4.includes(lot))", "if (!prices || !isInt(lot) || lot < 1)"),
    red: ["MK-8"]},
  "mk-slots": {why: "口数を数えない（いくつでも同時に出せる）",
    patches: B("game/v4/parts/market", "if (openNow >= market_1.MARKET_SLOTS4)", "if (openNow >= Infinity)"),
    red: ["MK-9"]},
  "mk-dex": {why: "買った料理を図鑑に載せる",
    patches: B("game/v4/parts/market", "(0, bag_1.addItem4)(s, island, b.key, f.bought, c.now);",
      "(0, bag_1.addItem4)(s, island, b.key, f.bought, c.now);\n        s.dex = Object.assign(Object.assign({}, s.dex), { [b.key.split(\":\").slice(0, 2).join(\":\")]: c.now });"),
    red: ["MK-10", "MK-15", "MK-16"]},
  "mk-rarekind": {why: "珍品を、出せる種類に入れない（前の形）",
    patches: B("game/v4/market", "{ head: \"r\", star: false, what: \"珍品\" },", ""),
    red: ["MK-1", "MK-14", "MK-15"]},
  "mk-rarebag": {why: "珍品の数を減らさない（出しても・売っても手元に残る。何度でも売れる）",
    patches: B("game/v4/bag", "if (rare)\n        s.rares = box;", "if (rare)\n        void box;"),
    red: ["MK-14", "MK-15", "MK-17"]},
  "mk-raregone": {why: "珍品を売ったら、図鑑からも消す",
    patches: B("game/v4/bag", "if (rare)\n        s.rares = box;", "if (rare) {\n        s.rares = box;\n        const { [key]: _x, ...d } = s.dex;\n        s.dex = d;\n    }"),
    red: ["MK-14", "MK-17"]},
  "mk-hand": {why: "買った品を、手元に在っても持てない（前の形）",
    patches: B("game/v4/book", " || inHand4(s, dexKey) > 0;", ";"),
    red: ["MK-15", "MK-16"]},
  "mk-keep": {why: "手元から無くなっても、手に持ったままにする",
    patches: B("game/v4/engine", "(0, book_1.dropHeld4)(work);", ""),
    red: ["MK-15", "MK-16"]},
  "mk-rarebook": {why: "手元に在る珍品を、買った品でも図鑑に載せる（前の形）",
    patches: B("game/v4/book", "[`r:${id}`]) !== undefined)\n            continue;", "[`r:${id}`]) === \"x\")\n            continue;"),
    red: ["MK-15", "MK-17"]},
  "mk-settle": {why: "前の版が持ち物に入れた珍品を、手元の数に移さない",
    patches: B("game/v4/engine", " + (0, book_1.settleRares4)(s)", ""),
    red: ["MK-17"]},
  "mk-events": {why: "買うと、作った・売店で売ったと数える（デイリーと導入クエストが進む）",
    patches: B("game/v4/parts/market", "got: { market: { did: \"buy\", key: b.key,",
      "did: [{ ev: \"cook\", on: \"d:raisin-walnut-bread\" }, { ev: \"sellShop\", on: b.key }], got: { market: { did: \"buy\", key: b.key,"),
    red: ["MK-10"]},
  "mk-cache": {why: "売り台を控えずに毎回読む",
    patches: B("game/v4/serve", "if (kept && r.cacheMs && Math.abs(now - kept.at) < r.cacheMs) {", "if (false) {"),
    red: ["MK-11"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`MK-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
/* どの足にも、赤くする対照が1本ある */
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({
  title: "島のくらし Ver.4 の市場（段12）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
