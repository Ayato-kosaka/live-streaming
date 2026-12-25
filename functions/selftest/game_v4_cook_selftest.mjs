/**
 * **島のくらし Ver.4 のクッキングが、仕様（`docs/island-game-v4.md` 11章・18章・7章 V-D03-6・
 * 19章 V-B07・23章 V-X08）どおりか。**（段5。#1766。島のコンロで並行に作る形〈決定の記録 0082〉に直した）
 *
 *     node functions/selftest/game_v4_cook_selftest.mjs
 *     BREAK=jd-twomiss node functions/selftest/game_v4_cook_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **合図の数・1品の長さ・合図の時刻・猶予・星の式は、数値の試算（`tools/game/v4sim/`）と試作
 * （`site/components/game/v4/cook.ts`）の両方と突き合わせる**（SIM・PROTO。式が違うと、試算の制約が通っても・
 * 試作で触った手触りでも、本番で崩れるため）。
 *
 * 足（確かめ）は条ごと。名前の頭は 調理とコンロ CK・合図の判定と星 JD・続きから RS・レシピ屋 RC・食べる EAT・
 * 売店 SH・はじめの配りもの GIFT・行動の数え EV・口 H・試算との突き合わせ SIM・試作との突き合わせ PROTO。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {
  EATS,
  seedEats,
  FUNCTIONS,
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

const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k)));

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
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    st: one("game/v4/stamina"),
    lv: one("game/v4/level"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    cat: one("game/v4/catalog"),
    cook: one("game/v4/cook"),
    q: one("game/v4/quality"),
    ga: one("game/v4/gather"),
    part: one("game/v4/parts/cook"),
    rules: one("game/rules.gen"),
    c4: one("game/v4/content4"),
    story: one("game/v4/story"),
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
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTCOOKCOOKCOOKCOOK";
const W1 = {island: ISL, landmarks: 1, eats: EATS};
/**
 * 並べて回す確かめの島（共同クエストでコンロの段を2つ開いた島。K-70 の3つ目の段）。はじめのコンロは1台（決定の記録 0097）
 * なので、2台より多く並べる確かめはこの島で回す。はじめの島の姿は CK-2 が W1 で確かめる
 */
const W3 = {...W1, stoveTier: 2};
/**
 * 調理の確かめに使う1品（ほったらかしパン。小麦2 だけで、合図1つ）。物語で開くレシピ（VS-20）なので、
 * 書類のレシピの欄に入れて使う（いまの版から持ち越した人も持っている）
 */
const BREAD = "hottarakashi-bread";
/** はじめの配りもののレシピ（物語の仕様 VS-16・V-B04-3。小麦2・はちみつ1。K-66 の `recipe`） */
const STARTER = "raisin-walnut-bread";
/** 章が渡すレシピ（V-C03-7・決定の記録 0092。第3話の暗殺者のパスタ・はじめの配りもののレシピ） */
const STORY_DISHES = ["assassins-pasta", "raisin-walnut-bread"];
/** ほったらかしパンを材料に使う料理（パンの物語を終えたあとに並ぶ。物語の仕様 表4-0 の注） */
const AJILLO = "ajillo";
/** レシピ屋で買う段1の1品（旅歩きの中身が足したお好み焼き） */
const BUY = "okonomiyaki";
/**
 * レシピの難しさの段の元（いまの料理は `recipeLevel`、旅歩きの中身が足した皿は表に書いた段）。
 * @param {object} env 一式
 * @param {string} id 料理
 * @return {number} 段（頭打ちの前）
 */
function levelOf(env, id) {
  const add = env.c4.NEW_DISHES4.find((d) => d.id === id);
  return add ? add.tier : env.rules.recipeLevel(id);
}
/** レシピの表の料理（いまの料理の表の後ろに、旅歩きの中身が足した皿。BAL-09） */
const dishIds = (env) => [...env.rules.GAME_RECIPES.map((r) => r.slug), ...env.c4.NEW_DISHES4.map((d) => d.id)];
/** 段1のもう1品（はじめの配りもののレシピ。コンロに別々の料理を並べる確かめに使う） */
const SECOND = STARTER;
/** 合図の多い料理（レシピが開く習熟度の高い1品。`multi` の一式で合図が4つ） */
const BIG = "biryani";

/**
 * **合図の多い料理を見る一式。** K-68 は 2026-12-16 に、どの料理も合図1つにした（1品目 60秒以内・押すのは1品に1回まで。
 * #384）。合図が2つ以上のときの決まり（1つ逃したら失敗・離れて戻る・押す順・1日の枠）は、K-68 で合図を増やしたときにも
 * 守る仕組みなので、Lv6 の合図を前の値（4つ）に戻した K で見る。いまの対照の細工はそのまま重ねる
 * @param {object} env いまの一式
 * @return {object} 合図の多い一式
 */
const MULTI_FROM = "\"signalsByLevel\": [1, 1, 1, 1, 1, 1]";
const MULTI_TO = "\"signalsByLevel\": [1, 1, 1, 1, 1, 4]";
function multi(env) {
  const kg = env.patches["game/v4/k.gen"] ?? [];
  return envOf({...env.patches, "game/v4/k.gen": [...kg, [MULTI_FROM, MULTI_TO]]});
}
/** クッキングが開く島民経験値（K-03 の cook の段に届く量。多めに） */
const OPEN_XP = 5000;

let opN = 0;
const newOp = () => `op-cook-${++opN}`;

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
  return {uid: ME, now: T0, world: W3, seed: 7, op: "", place: "trial", ...over};
}

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object | null} raw 書類
 * @param {object} body 本文（`op` が無ければ付ける）
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx()) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}

/** 取引の頭を通した、その日の書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/** 画面に返すクッキングの欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).cook;

/** 習熟度 lv に届く経験値（K-51 の累計） */
const xpOf = (K, lv) => K["K-51"].cum[lv - 1];
/** 星の上限（K-52 と K-53 から、この見張りが組む） */
function capOf(K, lv) {
  let cap = 1;
  for (const [at, s] of K["K-52"].capByLevel) if (lv >= at) cap = s;
  return Math.min(cap, K["K-53"]);
}
/**
 * 種から引く1つ目の数（0 以上 1 未満。mulberry32）。この見張りが別に書く（星は始めたときの種で引く。V-C03-5）。
 * @param {number} seed 種
 * @return {number} 引いた数
 */
function draw(seed) {
  const a = ((seed >>> 0) + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/**
 * 料理の星（K-71 の配分を習熟度で星4・星5 に寄せ、引いた数で読み、K-52 で頭打ち。この見張りが組む）。
 * @param {object} K 正本
 * @param {number} lv 始めたときの習熟度
 * @param {number} x 引いた数
 * @return {number} 星
 */
function starWant(K, lv, x) {
  const c = K["K-71"];
  const up = c.highPerLevel * (lv - 1);
  const d = c.starDist.map((p, i) => p + (i >= 3 ? up : 0) - (i === 0 ? 2 * up : 0));
  let acc = 0;
  let star = d.length;
  for (let i = 0; i < d.length; i++) {
    acc += d[i];
    if (x < acc) {
      star = i + 1;
      break;
    }
  }
  return Math.min(star, capOf(K, lv));
}
/**
 * 習熟度 lv で星が star になる種（この見張りの式で探す）。
 * @param {object} K 正本
 * @param {number} lv 習熟度
 * @param {number} star 星
 * @return {number} 種
 */
function seedFor(K, lv, star) {
  for (let seed = 1; seed < 100_000; seed++) if (starWant(K, lv, draw(seed)) === star) return seed;
  throw new Error(`Lv${lv} で星${star} の種が無い`);
}
/** 合図の数（K-68。レシピが開く習熟度ごと。この見張りが組む） */
const signalsWant = (K, tier) => {
  const by = K["K-68"].signalsByLevel;
  return by[Math.min(by.length, tier) - 1];
};
/** 1品の長さ（ms。K-68。レシピが開く習熟度ごと） */
const durWant = (K, tier) => {
  const by = K["K-68"].secByLevel;
  return by[Math.min(by.length, tier) - 1] * 1000;
};
/** 合図の出る時刻（ms。1品の長さを合図の数 + 1 に等しく割った区切り） */
const atWant = (n, dur) => Array.from({length: n}, (_, j) => Math.round((dur * (j + 1)) / (n + 1)));
/**
 * 合図が出ているあいだ（押せる猶予。ms。K-69: Lv1 で baseSec、Lv2 で +widenLv2、Lv10 で +widenLv10、間はまっすぐ）。
 * @param {object} K 正本
 * @param {number} lv 習熟度
 * @return {number} 猶予
 */
function graceWant(K, lv) {
  const w = K["K-69"];
  const widen = lv <= 1 ? 0 : lv >= 10 ? w.widenLv10 : w.widenLv2 + ((w.widenLv10 - w.widenLv2) * (lv - 2)) / 8;
  return Math.round(w.baseSec * (1 + widen) * 1000);
}
/** 料理の持ち物の鍵（V-E01-6。この見張りが組む） */
const dk = (dish, star) => `d:${dish}:${star}`;

/**
 * クッキングが開いた人の書類（持ち物・レシピ・習熟度・コインを決めて渡す。デイリーは空）。
 * @param {object} env 一式
 * @param {object} o 決めるもの
 * @return {object} 書類（読み出しのあと）
 */
/* 旅歩きは、どの街にも届くレベル（材料の採れる街に届かないレシピは並ばない。RC-2 だけが下げて見る） */
function cook(env, {xp = 0, bag = {}, coins = 1000, recipes = [BREAD], travel = 6, first = false, c = ctx()} = {}) {
  const s = env.en.fresh4(c.uid, c.now, c.world.island);
  /* 覚えているあいだ（K-84。CK-4 だけが見る）でなければ、導入クエストの「料理を10回」を終えた人にする */
  if (!first) s.intro = {...s.intro, done: {...s.intro.done, cook: c.now - DAY, [env.K["K-77"].find((x) => x.ev.startsWith("n:cook:")).ev]: c.now - DAY}};
  s.residentXp = OPEN_XP;
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.xp = {...s.xp, cook: xp, travel: xpOf(env.K, travel)};
  s.bag = {...bag};
  s.bagAt = Object.fromEntries(Object.keys(bag).map((k) => [k, c.now]));
  s.coins = coins;
  s.recipes = [...recipes];
  return me(env, s, c);
}

/** 1品ぶんの材料を n 品ぶん */
function stock(env, id, n) {
  const r = env.cook.recipe4(id);
  return Object.fromEntries(Object.entries(r.uses).map(([f, k]) => [`m:${f}`, k * n]));
}
/** いくつかの料理の材料を足し合わせる（`[[料理, 品数], …]`） */
function stockAll(env, pairs) {
  const out = {};
  for (const [id, n] of pairs) {
    for (const [key, k] of Object.entries(stock(env, id, n))) out[key] = (out[key] ?? 0) + k;
  }
  return out;
}
/** 書類の、コンロ no の1品（`play.cook.<番号>`） */
const pl = (s, no = 1) => s.play?.cook?.[String(no)];

/**
 * コンロ1台で1品を作る。`taps[j]` は j 番目の合図の押し方: 数（合図の時刻からの差 ms）か、`null`（押さずに逃した）。
 * 調理の時計が合図の時刻に届いた時刻に `cook.show` を送り、100ms あとに `cook.step` を送る。
 * 最後に、できあがりの時刻（失敗なら、すぐ）に `cook.end` を送る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} body 始める本文（`stove` が無ければ 1）
 * @param {Array<number | null>} taps 押し方
 * @param {object} c 文脈
 * @param {object} extra 終える本文に足す欄（画面が名乗る星など）
 * @return {object} `{start, s, before, play, end, now}`
 */
function play(env, s, body, taps, c = ctx(), extra = {}) {
  const stove = body.stove ?? 1;
  const start = act(env, s, {type: "cook.start", stove, ...body}, c);
  need(start.ok, `始められない（${start.why}）`);
  let cur = start.s;
  let p = start.got.cook.play;
  let now = c.now;
  for (const tap of taps) {
    if (p.done || !p.next) break;
    const i = p.next.i;
    now += Math.max(0, p.next.at - p.clock);
    const sh = act(env, cur, {type: "cook.show", stove, i}, {...c, now});
    need(sh.ok, `合図 ${i} を出せない（${sh.why}）`);
    /* 逃しは、合図の出ているあいだを見ていて過ぎたときだけ（V-X08-4） */
    now += tap === null ? p.grace : 100;
    const t = tap === null ? null : p.next.at + tap;
    const r = act(env, sh.s, {type: "cook.step", stove, i, t}, {...c, now});
    need(r.ok, `合図 ${i} を送れない（${r.why}）`);
    cur = r.s;
    p = r.got.cook.play;
  }
  if (!p.done) now += Math.max(0, p.durMs - p.clock);
  const end = act(env, cur, {type: "cook.end", stove, ...extra}, {...c, now});
  return {start, s: end.s, before: cur, play: p, end, now};
}

/* ---------------------------------------------------------------- 口 */

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @return {object} `{call, quota, clock}`
 */
function v4Caller(env, f) {
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  return {...caller(http, clock), clock};
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 調理（11章） ---------------- */

add("CK-1 コンロに入れると材料が1品ぶん減り、取り消しは無い。スタミナを使わず、スタミナ 0 でも作れる。材料が足りない・料理を選ばないときは何も書かない（V-C03-1・V-C03-11・V-D03-2・V-D03-3）", (env) => {
  const s0 = cook(env, {bag: {"m:flour": 9}});
  s0.stamina = {v: 0, at: T0};
  const r = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  need(r.ok && !r.got.cook.resumed && r.got.cook.stove === 1, `始められない（${r.why}）`);
  need(r.s.bag["m:flour"] === 7, `材料が1品ぶん（2）減らない（${r.s.bag["m:flour"]}）`);
  need(same(pl(r.s).paid, {items: {"m:flour": 2}}), "使った材料を、そのコンロの1品に控えない");
  need(env.st.staminaNow(r.s, T0) === 0 && r.s.stamina.v === 0, "調理でスタミナが動いた");
  need(!Object.keys(env.reg.ops).some((t) => /^cook\.(cancel|undo|abort|quit)/.test(t)), "調理を取り消す操作がある");
  const decl = env.part.cookPart.ops.filter((o) => o.stamina).map((o) => `${o.type}:${o.stamina}`);
  need(same(decl, ["dish.eat:eat"]), `スタミナに触ると書いた操作が、食べる1つでない: ${decl.join(",")}`);
  const poor = cook(env, {bag: {"m:flour": 1}});
  const no = act(env, poor, {type: "cook.start", stove: 1, recipe: BREAD});
  need(!no.ok && no.why === "no-material" && !no.write && same(no.s.bag, poor.bag) && !pl(no.s),
    `材料が足りないのに始めた・書いた（${no.why}）`);
  const nr = act(env, s0, {type: "cook.start", stove: 1, recipe: BIG});
  need(!nr.ok && nr.why === "no-recipe" && !nr.write, `持っていないレシピで始めた（${nr.why}）`);
  const bare = act(env, s0, {type: "cook.start", stove: 2});
  need(!bare.ok && bare.why === "no-play" && !bare.write, `空のコンロに、料理を選ばずに始めた（${bare.why}）`);
  return true;
});

add("CK-2 コンロははじめ1台（K-70 の最初の段。決定の記録 0097）で、島の発展の段で増える。1台に1品ずつ、別々の料理を並べて始められ、材料は1品ずつ使う。開いていないコンロには入れられず、埋まったコンロに重ねられない（V-C03-8・V-F02-1）", (env) => {
  const K = env.K;
  const by = K["K-70"].byTier;
  need(by[0] === 1 && env.cook.stovesOpen(W1) === by[0], `はじめのコンロが1台（K-70 の最初の段）でない（${env.cook.stovesOpen(W1)}）`);
  need(by[2] >= 3 && env.cook.stovesOpen(W3) === by[2], `並べて回す確かめの島のコンロが ${env.cook.stovesOpen(W3)}台`);
  for (let t = 0; t <= by.length + 1; t++) {
    need(env.cook.stovesOpen({...W1, stoveTier: t}) === by[Math.min(t, by.length - 1)], `発展の段 ${t}: コンロの台数が K-70 と違う`);
  }
  need(env.cook.STOVES_MAX === Math.max(...by), "コンロの番号の上限が K-70 の最後の段でない");
  const s0 = cook(env, {bag: stockAll(env, [[BREAD, 9], [SECOND, 1]]), recipes: [BREAD, SECOND]});
  const start = ctx({world: W1});
  const v0 = view(env, s0, start);
  need(v0.stoves === by[0] && same(v0.row.map((x) => [x.stove, x.play]), [[1, null]]),
    `画面のコンロの並びが、はじめの1台の空きでない（${JSON.stringify(v0.row)}）`);
  const over = act(env, s0, {type: "cook.start", stove: by[0] + 1, recipe: BREAD}, start);
  need(!over.ok && over.why === "stove" && !over.write, `開いていないコンロで始めた（${over.why}）`);
  const grown = ctx({world: {...W1, stoveTier: by.length - 1}});
  const last = act(env, s0, {type: "cook.start", stove: Math.max(...by), recipe: BREAD}, grown);
  need(last.ok && view(env, last.s, grown).row.length === Math.max(...by), `島の発展で増えたコンロで始められない（${last.why}）`);
  for (const stove of [0, -1, 1.5, "1", null, undefined, env.cook.STOVES_MAX + 1]) {
    need(env.en.parseAct4({type: "cook.start", op: newOp(), stove, recipe: BREAD}, env.reg) === null,
      `コンロの番号 ${String(stove)} を受けた`);
  }
  /* 3台に別々の料理を入れる */
  let s = s0;
  const flour = s0.bag["m:flour"];
  for (const [stove, recipe] of [[1, BREAD], [2, SECOND], [3, BREAD]]) {
    const r = act(env, s, {type: "cook.start", stove, recipe}, ctx({seed: 100 + stove}));
    need(r.ok && !r.got.cook.resumed && r.got.cook.play.recipe === recipe, `コンロ ${stove} に始められない（${r.why}）`);
    s = r.s;
  }
  const used = stockAll(env, [[BREAD, 2], [SECOND, 1]]);
  need(Object.entries(used).every(([key, n]) => (s.bag[key] ?? 0) === s0.bag[key] - n), `材料が1品ずつ減らない（${JSON.stringify(s.bag)}）`);
  need(same(Object.keys(s.play.cook).sort(), ["1", "2", "3"]) && new Set([1, 2, 3].map((no) => pl(s, no).id)).size === 3,
    "コンロごとに別の1品にならない");
  need(same(view(env, s).row.map((x) => x.play?.recipe ?? null), [BREAD, SECOND, BREAD, null]), "画面に、コンロごとの1品を返さない");
  /* 埋まったコンロに入れ直しても、そのコンロの1品の続きを返すだけ */
  const again = act(env, s, {type: "cook.start", stove: 2, recipe: BREAD});
  need(again.ok && again.got.cook.resumed && again.got.cook.play.recipe === SECOND && same(again.s.bag, s.bag) &&
    flour - s.bag["m:flour"] === used["m:flour"], "埋まったコンロに、もう1品を重ねた");
  return true;
});

add("CK-3 3台を並行して回す: 合図はコンロごとに出て、1台で押す・逃す・離れて戻るは、ほかのコンロに響かない。離れているあいだ、合図の出ていないコンロは次の合図の手前で止まって待ち、合図の残っていないコンロはできあがり、出ていた合図は引っ込んで手前から出し直す（V-C03-8・V-C03-11・V-X08-4）", (env) => {
  const hold = env.K["K-80"].holdMs;
  let s = cook(env, {bag: stock(env, BREAD, 3)});
  const t0 = [T0, T0 + 1000, T0 + 2000];
  for (const no of [1, 2, 3]) {
    const r = act(env, s, {type: "cook.start", stove: no, recipe: BREAD}, ctx({now: t0[no - 1], seed: 10 + no}));
    need(r.ok && !r.got.cook.resumed, `コンロ ${no} を始められない（${r.why}）`);
    s = r.s;
  }
  const at = pl(s, 1).plan.at[0];
  /* 合図の時刻より前には出せない */
  const early = act(env, s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + 10_000}));
  need(!early.ok && early.why === "early" && !early.write, `合図の時刻より前に合図を出せた（${early.why}）`);
  /* コンロ1: 合図が出て、押す */
  const sh1 = act(env, s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at}));
  const hit = act(env, sh1.s, {type: "cook.step", stove: 1, i: 0, t: at}, ctx({now: T0 + at + 300}));
  need(hit.ok && hit.got.cook.step.judge === "hit", `コンロ1 の合図を押せない（${hit.got?.cook?.step?.judge ?? hit.why}）`);
  /* コンロ2: 合図が出たまま押さずに、島を離れる（コンロ3 は合図の前） */
  const sh2 = act(env, hit.s, {type: "cook.show", stove: 2, i: 0}, ctx({now: t0[1] + at}));
  need(sh2.ok, `コンロ2 の合図を出せない（${sh2.why}）`);
  const away = sh2.s;
  need(same(pl(away, 1).steps.map((x) => x.judge), ["hit"]) && pl(away, 2).steps.length === 0 &&
    pl(away, 3).steps.length === 0 && pl(away, 3).shownAt === null, "1台の合図が、ほかのコンロの1品を動かした");
  /* 3時間あとに戻る */
  const back = ctx({now: T0 + 3 * H});
  const s1 = me(env, away, back);
  const [r1, r2, r3] = view(env, s1, back).row.map((x) => x.play);
  need(r1.done && !r1.failed && r1.clock === r1.durMs, `合図の残っていないコンロ1 が、離れているあいだにできあがらない（${r1.clock}）`);
  need(!r2.done && !r2.failed && r2.steps.length === 0 && !r2.shown && r2.clock === at - hold,
    `合図が出たまま離れたコンロ2 が、手前へ戻って待たない（${JSON.stringify(r2.steps)}・${r2.clock}）`);
  need(!r3.done && !r3.failed && r3.steps.length === 0 && !r3.shown && r3.clock === at - hold,
    `合図の出ていないコンロ3 が、次の合図の手前で止まらない（${r3.clock}／${at - hold}）`);
  /* 戻ったら、コンロ3 は続きから進み、合図を押せる */
  const re = act(env, s1, {type: "cook.start", stove: 3}, back);
  need(re.ok && re.got.cook.resumed && re.got.cook.play.clock === at - hold, `コンロ3 を続きから戻せない（${re.why}）`);
  const sh3 = act(env, re.s, {type: "cook.show", stove: 3, i: 0}, ctx({now: back.now + hold}));
  const hit3 = act(env, sh3.s, {type: "cook.step", stove: 3, i: 0, t: at}, ctx({now: back.now + hold + 400}));
  need(hit3.ok && hit3.got.cook.step.judge === "hit", "戻ってから出たコンロ3 の合図を押せない");
  /* コンロ2 は、戻って出し直した合図を、見ていて押さずに過ぎる（ここで初めて失敗する） */
  const sh4 = act(env, hit3.s, {type: "cook.show", stove: 2, i: 0}, ctx({now: back.now + hold + 400}));
  const miss = act(env, sh4.s, {type: "cook.step", stove: 2, i: 0, t: null}, ctx({now: back.now + hold + 401 + graceWant(env.K, 1)}));
  need(miss.ok && miss.got.cook.play.failed, `見ていて押さずに過ぎたコンロ2 が、失敗にならない（${sh4.why ?? miss.why}）`);
  /* できあがり: 1 と 3 は料理、2 は失敗 */
  let fin = miss.s;
  const done = ctx({now: back.now + hold + (pl(fin, 3).plan.durMs - at)});
  const got = {};
  for (const no of [1, 2, 3]) {
    const e = act(env, fin, {type: "cook.end", stove: no}, done);
    need(e.ok, `コンロ ${no} を終えられない（${e.why}）`);
    got[no] = e.got.cooked;
    fin = e.s;
  }
  need(!got[1].failed && got[2].failed && !got[3].failed && got[1].star >= 1 && got[3].star >= 1,
    `コンロごとの出来が違う（${JSON.stringify(got)}）`);
  need(fin.cooked[BREAD] === 2 && fin.fails[BREAD] === done.now && Object.keys(fin.play.cook).length === 0,
    "1品ずつ終えられない・作った数が合わない");
  return true;
});

/* ---------------- 合図の判定と星（11章・18章） ---------------- */

add("JD-1 合図の判定は押せた・逃したの2つだけ: 合図が出ているあいだ（猶予 K-69）に1回押せば、早くても遅くても押せた。猶予を過ぎた・押さなかったら逃した。画面が送る判定・星は読まない（V-C03-3・V-X08-1）", (env) => {
  const K = env.K;
  const g = graceWant(K, 1);
  const cases = [[0, "hit"], [1, "hit"], [Math.floor(g / 2), "hit"], [g, "hit"], [g + 1, "miss"], [g + 4000, "miss"], [null, "miss"]];
  for (const [dt, want] of cases) {
    const s0 = cook(env, {bag: stock(env, BREAD, 1)});
    const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
    const at = a.got.cook.play.next.at;
    const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at}));
    const t = dt === null ? null : at + dt;
    const r = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t, judge: "hit", grade: "perfect", star: 5},
      ctx({now: T0 + at + (dt === null ? g : 100)}));
    need(r.ok && r.got.cook.step.judge === want, `差 ${dt}ms が ${want} にならない（${r.got?.cook?.step?.judge ?? r.why}）`);
    need(same(pl(r.s).steps[0].input, {t}), "入力の外（画面の判定など）を書類に残した");
  }
  need(env.cook.isGrade("hit") && env.cook.isGrade("miss") && !["perfect", "ok", "good"].some(env.cook.isGrade),
    "判定に、押せた・逃したの外の段がある");
  /* 終えるときに星5・成功を名乗っても、星は種で決まる */
  const seed = seedFor(K, 1, 1);
  const p = play(env, cook(env, {bag: stock(env, BREAD, 1)}), {recipe: BREAD}, [0], ctx({seed}), {star: 5, failed: false});
  need(p.end.ok && p.end.got.cooked.star === 1, `画面が名乗った星を信じた（${p.end.got?.cooked?.star}）`);
  return true;
});

add("JD-2 猶予はクッキングの習熟度で広がる（K-69: Lv2 で +20%・Lv10 で +50%、間はまっすぐ）。猶予は始めたときの習熟度で決まり、途中で上がっても変えない（V-C03-3・16章）", (env) => {
  const K = env.K;
  const w = K["K-69"];
  need(graceWant(K, 1) === w.baseSec * 1000 && graceWant(K, 2) === Math.round(w.baseSec * (1 + w.widenLv2) * 1000) &&
    graceWant(K, 10) === Math.round(w.baseSec * (1 + w.widenLv10) * 1000), "見本の前提（K-69 の読み方）が崩れた");
  let prev = 0;
  for (const lv of [1, 2, 3, 6, 10]) {
    const g = graceWant(K, lv);
    need(g >= prev, `Lv${lv}: 猶予が狭くなった`);
    prev = g;
    for (const [dt, want] of [[g, "hit"], [g + 1, "miss"]]) {
      const s0 = cook(env, {xp: xpOf(K, lv), bag: stock(env, BREAD, 1)});
      const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
      const pp = a.got.cook.play;
      need(pp.lv === lv && pp.grace === g && view(env, s0).grace === g, `Lv${lv}: 猶予が K-69 から組んだ ${g}ms でない（${pp.grace}）`);
      const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + pp.next.at}));
      const r = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: pp.next.at + dt}, ctx({now: T0 + pp.next.at + 100}));
      need(r.ok && r.got.cook.step.judge === want, `Lv${lv}: 差 ${dt}ms が ${want} にならない（${r.got?.cook?.step?.judge}）`);
    }
  }
  /* 途中で習熟度が上がっても、始めたときの猶予のまま */
  const s0 = cook(env, {xp: 0, bag: stock(env, BREAD, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  const up = structuredClone(a.s);
  up.xp.cook = xpOf(K, 10);
  const at = a.got.cook.play.next.at;
  const b = act(env, up, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at}));
  const r = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: at + graceWant(K, 1) + 1}, ctx({now: T0 + at + 100}));
  need(r.ok && r.got.cook.step.judge === "miss", "途中で上がった習熟度で猶予を広げた");
  return true;
});

add("JD-3 合図を1つ逃したら失敗: そのあとの合図は出さず、すぐ終えられ、材料は戻らず、料理も経験値も無く、失敗の記録を1度だけ残す。全部押せたら成功（V-C03-4）", (env0) => {
  const env = multi(env0);
  const K = env.K;
  const n = signalsWant(K, levelOf(env, BIG));
  need(n >= 2, "見本の前提（合図の多い料理）が崩れた");
  const lv6 = xpOf(K, 6);
  const fresh = () => cook(env, {xp: lv6, recipes: [BIG], bag: stock(env, BIG, 1)});
  const ok = play(env, fresh(), {recipe: BIG}, Array(n).fill(0));
  need(ok.end.ok && !ok.end.got.cooked.failed && ok.end.got.cooked.hit === n, `全部押せたのに成功にしない（${JSON.stringify(ok.end.got?.cooked)}）`);
  /* 2つ目を逃す */
  const fl = play(env, fresh(), {recipe: BIG}, Array.from({length: n}, (_, j) => (j === 1 ? null : 0)));
  need(fl.play.failed && fl.play.done && fl.play.next === null && fl.play.steps.length === 2,
    `逃したあとも合図を出した・終えられない（${fl.play.steps.length} 個）`);
  const more = act(env, fl.before, {type: "cook.show", stove: 1, i: 2}, ctx({now: fl.now}));
  need(!more.ok && more.why === "bad-request", "失敗のあとの合図を出せた");
  const got = fl.end.got.cooked;
  need(fl.end.ok && got.failed && got.star === null && got.xp === 0 && got.miss === 1 && got.hit === 1, `失敗にならない（${JSON.stringify(got)}）`);
  need(!Object.keys(fl.s.bag).some((key) => key.startsWith("d:")) && Object.keys(stock(env, BIG, 1)).every((key) => !fl.s.bag[key]),
    "失敗で料理ができた・材料が戻った");
  need(fl.s.xp.cook === lv6 && !fl.s.dex?.[`d:${BIG}`] && !fl.s.cooked?.[BIG], "失敗が経験値・図鑑・作った数になった");
  need(fl.s.fails?.[BIG] === fl.now && !pl(fl.s), "失敗の記録を残さない・1品をコンロから下ろさない");
  /* 最後の合図だけ逃しても失敗。2度目の失敗で、最初の記録を書き換えない */
  const later = ctx({now: T0 + DAY});
  const bag = stock(env, BIG, 1);
  const again = me(env, {...fl.s, bag, bagAt: Object.fromEntries(Object.keys(bag).map((k) => [k, later.now]))}, later);
  const fl2 = play(env, again, {recipe: BIG}, Array.from({length: n}, (_, j) => (j === n - 1 ? null : 0)), later);
  need(fl2.end.got.cooked.failed && fl2.play.steps.length === n, "最後の合図を逃しても失敗にしない");
  need(fl2.s.fails[BIG] === fl.now, "2度目の失敗で、最初の失敗の記録を書き換えた");
  need(same(view(env, fl2.s, later).fails, [{dish: BIG, at: fl.now}]), "画面に失敗の記録を返さない");
  return true;
});

add("JD-4 星は押す上手さでは決めず、始めたときの習熟度で寄せた K-71 の確率で引き、習熟度の星の上限（K-52）で頭打ちにする。猶予の頭で押しても終わりで押しても、同じ種なら同じ星（V-C03-5・V-E01-4）", (env) => {
  const K = env.K;
  for (const lv of [1, 3, 4, 6, 10]) {
    for (let seed = 1; seed <= 12; seed++) {
      const c = ctx({seed});
      const want = starWant(K, lv, draw(seed));
      const fresh = () => cook(env, {xp: xpOf(K, lv), bag: stock(env, BREAD, 1)});
      const fast = play(env, fresh(), {recipe: BREAD}, [0], c);
      const slow = play(env, fresh(), {recipe: BREAD}, [graceWant(K, lv)], c);
      need(fast.end.got.cooked.star === want && slow.end.got.cooked.star === want && fast.play.cap === capOf(K, lv),
        `Lv${lv} 種${seed}: 星が K-71 から引いた ${want} でない（頭 ${fast.end.got.cooked.star}・終わり ${slow.end.got.cooked.star}）`);
    }
  }
  /* 習熟度が上がると高い星が出やすく、上限の外の星は出ない */
  const tally = (lv) => {
    const d = [0, 0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) d[env.cook.starOfSeed(lv, seed)]++;
    return d;
  };
  const d1 = tally(1);
  const d4 = tally(4);
  const d10 = tally(10);
  need(d1[4] + d1[5] === 0 && d4[5] === 0 && d10[5] > 0, "星の上限（K-52）の外の星が出た・上限の星が出ない");
  need(d10[4] + d10[5] > d4[4] + d4[5] && d10[1] < d1[1], "習熟度が上がっても、高い星が出やすくならない");
  return true;
});

add("JD-5 成功した調理ごとに経験値（K-32。星が高いほど多い）と、初めての料理に上乗せ（K-55）。図鑑・最高品質・作った回数を付け、できた料理は星ごとに持つ（V-C03-10・V-E01-3）", (env) => {
  const K = env.K;
  const s0 = cook(env, {bag: stock(env, BREAD, 2)});
  const a = play(env, s0, {recipe: BREAD}, [0], ctx({seed: seedFor(K, 1, 3)}));
  const xp1 = K["K-32"].base + K["K-32"].perStar * (3 - 1) + K["K-55"];
  need(a.end.got.cooked.star === 3 && a.end.got.cooked.xp === xp1 && a.s.xp.cook === xp1 && a.end.got.cooked.first,
    `初めての経験値が K-32 + K-55 でない（${a.s.xp.cook}／${xp1}）`);
  need(a.s.dex[`d:${BREAD}`] === a.now && a.s.best[`d:${BREAD}`] === 3 && a.s.cooked[BREAD] === 1,
    "図鑑・最高品質・作った回数を付けない");
  const c2 = ctx({now: T0 + H, seed: seedFor(K, 1, 1)});
  const b = play(env, me(env, a.s, c2), {recipe: BREAD, stove: 2}, [0], c2);
  const xp2 = K["K-32"].base;
  need(b.end.got.cooked.star === 1 && b.end.got.cooked.xp === xp2 && b.s.xp.cook === xp1 + xp2 && !b.end.got.cooked.first,
    `2度目の経験値が K-32 だけでない（${b.s.xp.cook - xp1}／${xp2}）`);
  need(b.s.dex[`d:${BREAD}`] === a.now && b.s.best[`d:${BREAD}`] === 3 && b.s.cooked[BREAD] === 2,
    "最高品質が下がった・図鑑の初めての時刻を書き換えた・作った回数が1品ずつでない");
  need(b.s.bag[dk(BREAD, 3)] === 1 && b.s.bag[dk(BREAD, 1)] === 1, "できた料理を、星ごとに1皿ずつ持たない");
  return true;
});

add("JD-6 合図の数はレシピが開く習熟度で決まり（K-68 の signalsByLevel）、1品の長さは合図の数から（K-68）、合図は1品を等しく割った時刻に出る。どの料理も同じ操作で、まだ出ていない合図の時刻・種は画面に返さない（V-C03-2・V-C03-6・表1-7）", (env) => {
  const K = env.K;
  const tiers = K["K-33"].byTier.length;
  need(same(env.part.cookPart.ops.map((o) => o.type),
    ["cook.start", "cook.show", "cook.step", "cook.end", "recipe.buy", "dish.eat", "shop.sell"]), "料理ごとの操作がある・操作が足りない");
  const all = env.cook.RECIPES4;
  need(same(all.map((r) => r.id), dishIds(env)), "レシピの表が、いまの料理の表と足した皿の並びでない");
  for (const r of all) {
    const tier = Math.min(tiers, Math.max(1, levelOf(env, r.id)));
    const n = signalsWant(K, tier);
    const dur = durWant(K, r.tier);
    const at = atWant(n, dur);
    const s0 = cook(env, {recipes: [r.id], bag: stock(env, r.id, 1)});
    const vr = view(env, s0).recipes.find((x) => x.id === r.id);
    need(vr && vr.signals === n && vr.sec === dur / 1000 && vr.level === tier, `${r.id}: 画面のレシピの合図の数・秒が違う`);
    const a = act(env, s0, {type: "cook.start", stove: 1, recipe: r.id});
    need(a.ok, `${r.id}: 始められない（${a.why}）`);
    const pp = a.got.cook.play;
    need(pp.n === n && pp.durMs === dur && same(pl(a.s).plan.at, at),
      `${r.id}: 合図の数・長さ・時刻が K-68 と違う（${pp.n}・${pp.durMs}・${pl(a.s).plan.at}）`);
    let s = a.s;
    let p = pp;
    for (let i = 0; i < n; i++) {
      const shown = JSON.stringify([p, view(env, s, ctx({now: T0 + at[i]}))]);
      need(!/"(seed|plan|paid|shownAt)"/.test(shown) && same(Object.keys(p.next).sort(), ["at", "i"]) &&
        p.next.i === i && p.next.at === at[i], `${r.id}: 画面に種・控え・先の合図を返した（合図 ${i}）`);
      const b = act(env, s, {type: "cook.show", stove: 1, i}, ctx({now: T0 + at[i]}));
      const st = act(env, b.s, {type: "cook.step", stove: 1, i, t: at[i]}, ctx({now: T0 + at[i] + 100}));
      need(st.ok && st.got.cook.step.judge === "hit", `${r.id}: 合図 ${i} を押せない`);
      s = st.s;
      p = st.got.cook.play;
    }
    need(p.next === null && !p.done, `${r.id}: 合図が終わったら、1品の長さを待たずにできあがった`);
    const fin = act(env, s, {type: "cook.end", stove: 1}, ctx({now: T0 + dur}));
    need(fin.ok && !fin.got.cooked.failed, `${r.id}: 1品の長さで終えられない（${fin.why}）`);
  }
  return true;
});

/**
 * 前の決まり（決定の記録 0123）で火にかけた1品にする: 合図が押すまで消えない（`calm`）。入れ替えの日に、火に載っている品
 * @param {object} s 遊ぶ人の状態
 * @return {object} 写し
 */
const oldCalm = (s) => {
  const out = structuredClone(s);
  const plan = pl(out).plan;
  delete plan.learn;
  plan.calm = true;
  plan.grace = plan.durMs;
  return out;
};

add("CK-4 料理を覚えているあいだ（導入クエストの「料理を10回」まで）は、合図が K-84 の秒ですぐ1つ出て、押せる猶予が K-69 の graceTimes 倍になる。押さずに過ぎれば焦げ、焦げた品の材料はその場で返る（経験値も回数も付かない）。1品目の長さは変わらず、2品目からは火の時間が短く、10回を終えたら猶予も返す決まりも無くなる（K-84・V-C03-14・決定の記録 0134）", (env) => {
  const K = env.K;
  const k84 = K["K-84"];
  const at = k84.signalSec * 1000;
  need(at < 10_000, "はじめての合図まで、10秒を超えて待たせる");
  const uses = env.cook.recipe4(BREAD).uses;
  const held = (s) => Object.fromEntries(Object.keys(uses).map((f) => [f, s.bag[`m:${f}`] ?? 0]));
  const s0 = cook(env, {first: true, bag: stock(env, BREAD, 2)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  const p0 = a.got.cook.play;
  const grace = graceWant(K, 1) * k84.graceTimes;
  need(p0.calm === false && p0.n === 1 && p0.next.at === at && p0.grace === grace && p0.durMs === durWant(K, 1), `はじめての1品の合図が違う（${JSON.stringify(p0)}）`);
  need(at + grace < k84.againSec * 1000, "合図の猶予が、2品目からの火の時間からはみ出す");
  /* ふつうの猶予を過ぎても、覚えているあいだは押せる */
  const sh = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at}));
  const tLate = at + graceWant(K, 1) + 1_000;
  const slow = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: tLate}, ctx({now: T0 + tLate}));
  need(slow.ok && slow.got.cook.step.judge === "hit", "延ばした猶予の中なのに押せない");
  const end = act(env, slow.s, {type: "cook.end", stove: 1}, ctx({now: T0 + p0.durMs}));
  need(end.ok && !end.got.cooked.failed && end.got.cooked.back === undefined && end.s.intro.seen.cook === 1, `1品の長さで受け取れない（${end.why}）`);
  /* 押さずに過ぎたら焦げる。片づけると、使った材料がそのまま返る */
  const burnt = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: T0 + at + grace + 10}));
  need(burnt.ok && burnt.got.cook.play.failed, "押さずに過ぎても焦げない");
  const swept = act(env, burnt.s, {type: "cook.end", stove: 1}, ctx({now: T0 + at + grace + 500}));
  need(swept.ok && swept.got.cooked.failed && same(swept.got.cooked.back, uses) && same(held(swept.s), held(s0)),
    `焦げた品の材料が返らない（${JSON.stringify(swept.got?.cooked)}）`);
  need((swept.s.intro.seen.cook ?? 0) === 0 && swept.got.cooked.xp === 0, "焦げた品で、回数・経験値が進んだ");
  /* 送り直しても二重に返さない */
  const again = act(env, swept.s, {type: "cook.end", stove: 1}, ctx({now: T0 + at + grace + 900}));
  need(!again.ok || same(held(again.s), held(swept.s)), "片づけを送り直すと、材料がもう1度返る");
  /* 出したまま離れて戻っても、焦げていない。合図がもう一度出る */
  const late = ctx({now: T0 + at + 600_000});
  const left = act(env, sh.s, {type: "cook.start", stove: 1}, late);
  need(left.ok && !left.got.cook.play.failed && left.got.cook.play.next?.i === 0, "合図を出したまま離れただけで、焦げた");
  const two = act(env, end.s, {type: "cook.start", stove: 1, recipe: BREAD}, ctx({now: T0 + H}));
  const need10 = Number(K["K-77"].find((x) => x.ev.startsWith("n:cook:")).ev.split(":")[2]);
  const p2 = two.got.cook.play;
  need(p2.grace === grace && p2.n === 1 && p2.next.at === at && p2.durMs === k84.againSec * 1000 && p2.durMs < p0.durMs,
    `2品目が、覚えているあいだの合図でない・火の時間が短くならない（${JSON.stringify(p2)}）`);
  /* 回数を1つ残すまで延びていて、終えたらふつうの合図 */
  const at9 = structuredClone(end.s);
  at9.intro.seen.cook = need10 - 1;
  const last = act(env, at9, {type: "cook.start", stove: 1, recipe: BREAD}, ctx({now: T0 + H}));
  need(last.got.cook.play.grace === grace, `${need10}回目の品で、もうふつうの合図になる`);
  /* 何品か作るごとに、いま作った料理の材料を渡す（K-84 の treatEvery・treatDishes）。ほかの回は渡さない */
  for (const n of [k84.treatEvery - 1, k84.treatEvery, k84.treatEvery + 1]) {
    const w = structuredClone(sh.s);
    w.intro.seen.cook = n - 1;
    const hit = act(env, w, {type: "cook.step", stove: 1, i: 0, t: at}, ctx({now: T0 + at}));
    const r = act(env, hit.s, {type: "cook.end", stove: 1}, ctx({now: T0 + p0.durMs}));
    const got = Object.fromEntries(Object.keys(uses).map((f) => [f, (r.s.bag[`m:${f}`] ?? 0) - (w.bag[`m:${f}`] ?? 0)]));
    const want = Object.fromEntries(Object.entries(uses).map(([f, x]) => [f, n === k84.treatEvery ? x * k84.treatDishes : 0]));
    need(r.ok && same(got, want) && !!r.got.cooked.treat === (n === k84.treatEvery), `${n}品目に渡した材料が違う（${JSON.stringify(got)}）`);
  }
  const done = structuredClone(end.s);
  done.intro.seen.cook = need10;
  const after = act(env, done, {type: "cook.start", stove: 1, recipe: BREAD}, ctx({now: T0 + H}));
  const pa = after.got.cook.play;
  need(pa.next.at === atWant(1, durWant(K, 1))[0] && pa.grace === graceWant(K, 1), "覚え終えたのに、延びた合図のまま");
  const c1 = act(env, after.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + H + pa.next.at}));
  const c2 = act(env, c1.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: T0 + H + pa.next.at + pa.grace + 10}));
  const c3 = act(env, c2.s, {type: "cook.end", stove: 1}, ctx({now: T0 + H + pa.next.at + pa.grace + 500}));
  need(c3.ok && c3.got.cooked.failed && c3.got.cooked.back === undefined && same(held(c3.s), held(after.s)), "覚え終えたのに、焦げた品の材料が返る");
  return true;
});

add("CK-5 前の決まりで火にかけた1品（合図が押すまで消えない `calm`。決定の記録 0123）は、入れ替えのあとも、始めたときの決まりのまま終えられる。過ぎても・離れても焦げず、新しい1品には付かない（決定の記録 0134）", (env) => {
  const K = env.K;
  const at = K["K-84"].signalSec * 1000;
  const s0 = cook(env, {first: true, bag: stock(env, BREAD, 2)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  need(!pl(a.s).plan.calm, "新しい1品に、前の決まりが付いている");
  const old = oldCalm(a.s);
  const dur = pl(old).plan.durMs;
  /* 出たまま10分。次の呼び出しの頭でも逃した扱いにせず、離れて戻っても残る */
  const sh = act(env, old, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at}));
  const late = ctx({now: T0 + at + 600_000});
  const kept = pl(me(env, sh.s, late));
  need(kept.steps.length === 0 && kept.shownAt !== null, "押さずに10分過ぎた合図を、逃した扱いにした・引っ込めた");
  const back = act(env, sh.s, {type: "cook.start", stove: 1}, late);
  need(back.ok && back.got.cook.resumed && back.got.cook.play.calm === true && !back.got.cook.play.failed && back.got.cook.play.next?.i === 0, "離れて戻ったら、合図が無い・こげた");
  const no = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: T0 + at + 100}));
  need(no.ok && !no.got.cook.play.failed, "押さずに過ぎたと届いたら、こげた");
  const fast = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: dur}, ctx({now: T0 + at + 100}));
  need(fast.ok && !fast.got.cook.play.done && fast.got.cook.play.clock <= at + 100 + K["K-80"].earlyMs, `先の時刻を言うと早くできあがる（${fast.got?.cook.play.clock}）`);
  const slow = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: at + 20_000}, ctx({now: T0 + at + 20_000}));
  const end = act(env, slow.s, {type: "cook.end", stove: 1}, ctx({now: T0 + dur}));
  need(end.ok && !end.got.cooked.failed && end.s.intro.seen.cook === 1, `1品の長さで受け取れない（${end.why}）`);
  return true;
});

/* ---------------- 続きから（V-X08-4・V-C03-11） ---------------- */

add("RS-1 途中で離れて戻っても、同じコンロの1品を続きから進める: 押せた合図を保ち、合図の並び・種を引き直さず、材料を重ねて使わず、K-63 の始めた回数にも数えない。終えるまで、そのコンロに次の1品は入れない（空いているほかのコンロには入れられる）（V-X08-4・V-C03-11・V-C03-8）", (env) => {
  const K = env.K;
  const s0 = cook(env, {xp: xpOf(K, 6), recipes: [BIG, BREAD], bag: stockAll(env, [[BIG, 1], [BREAD, 2]])});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BIG});
  const plan = structuredClone(pl(a.s).plan);
  const at = plan.at;
  const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0]}));
  const r0 = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: at[0]}, ctx({now: T0 + at[0] + 800}));
  need(r0.got.cook.step.judge === "hit", "見本の前提（押せた）が崩れた");
  const c2 = ctx({now: T0 + 2 * H, seed: 999});
  const back = act(env, me(env, r0.s, c2), {type: "cook.start", stove: 1, recipe: BREAD}, c2);
  need(back.ok && back.got.cook.resumed && pl(back.s).id === pl(a.s).id && back.got.cook.play.recipe === BIG, `続きから戻らない（${back.why}）`);
  need(same(pl(back.s).plan, plan) && pl(back.s).seed === pl(a.s).seed, "戻ったら合図の並び・種を引き直した");
  need(same(back.s.bag, a.s.bag) && same(back.s.playDay, a.s.playDay), "戻ったら材料を重ねて使った・始めた回数に数えた");
  need(same(back.got.cook.play.steps, [{i: 0, judge: "hit"}]), "押せた合図を保たない");
  const again = act(env, back.s, {type: "cook.step", stove: 1, i: 0, t: null}, c2);
  need(again.ok && again.got.cook.already && again.got.cook.step.judge === "hit" && pl(again.s).steps[0].judge === "hit",
    "押せた合図を、送り直しで判定し直した");
  /* 空いているほかのコンロには、別の1品を入れられる */
  const other = act(env, again.s, {type: "cook.start", stove: 2, recipe: BREAD}, c2);
  need(other.ok && !other.got.cook.resumed && pl(other.s, 1).id === pl(a.s).id && same(pl(other.s, 1).steps, pl(again.s).steps) &&
    other.s.bag["m:flour"] === a.s.bag["m:flour"] - stock(env, BREAD, 1)["m:flour"],
  "ほかのコンロに別の1品を入れられない・入れたら続きの1品が動いた");
  return true;
});

add("RS-2 合図が出ていたあいだに離れて戻る・もう1台で開くと、その合図は引っ込んで手前から出し直し、材料も鍋も失わない。何度くり返しても同じ。前の画面の「押さずに過ぎた」は、引っ込めた合図を逃したにしない。合図の出ていないあいだに離れると、時計は次の合図の手前で止まって待ち、戻ってから合図を出す。合図が残っていなければ、離れていてもできあがる（V-C03-11・V-X08-4）", (env0) => {
  const env = multi(env0);
  const K = env.K;
  const hold = env.K["K-80"].holdMs;
  const s0 = cook(env, {xp: xpOf(K, 6), recipes: [BIG], bag: stock(env, BIG, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BIG});
  const {at, durMs} = pl(a.s).plan;
  /* 合図0 が出たまま離れ、締め切りの前に開き直す */
  const shown = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0]}));
  const c1 = ctx({now: T0 + at[0] + 1000});
  const back = act(env, me(env, shown.s, c1), {type: "cook.start", stove: 1}, c1);
  const p = back.got.cook.play;
  const at0 = (x) => x.steps.length === 0 && !x.failed && !x.shown && x.next?.i === 0 && x.clock === at[0] - hold;
  need(back.ok && at0(p), `合図が出たまま0.6秒離れて戻ると、手前から出し直さない（${JSON.stringify(p)}）`);
  /* 開いたまま置いてあった前の画面が、猶予のあとに「押さずに過ぎた」と言ってくる（スマホの横でPCを開いた） */
  const stale = act(env, back.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: T0 + at[0] + p.grace + 1}));
  need(stale.ok && stale.got.cook.already && stale.got.cook.step.judge === "wait" && !stale.got.cook.play.failed && stale.s.play.cook["1"].steps.length === 0,
    `ほかの端末で開いた鍋を、前の画面の言い分で焦がした（${JSON.stringify(stale.got?.cook ?? stale.why)}）`);
  /* 出し直した合図にも、出してすぐの「押さずに過ぎた」は効かない。くり返し離れても焦げず、最後は押せる */
  let z = stale.s;
  let tz = c1.now;
  for (let k = 0; k < 5; k++) {
    tz += hold;
    const s2 = act(env, z, {type: "cook.show", stove: 1, i: 0}, ctx({now: tz}));
    const old = act(env, s2.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: tz + 500}));
    const b2 = act(env, old.s, {type: "cook.start", stove: 1}, ctx({now: tz + 700}));
    need(s2.ok && old.ok && b2.ok && at0(b2.got.cook.play), `${k + 1}回目に離れて戻ると、手前から出し直さない（${JSON.stringify(b2.got?.cook?.play ?? s2.why)}）`);
    z = b2.s;
    tz += 700;
  }
  const sz = act(env, z, {type: "cook.show", stove: 1, i: 0}, ctx({now: tz + hold}));
  const hz = act(env, sz.s, {type: "cook.step", stove: 1, i: 0, t: at[0] + 10}, ctx({now: tz + hold + 10}));
  need(hz.ok && hz.got.cook.step.judge === "hit", "出し直した合図を押せない");
  /* 始めてすぐ3時間離れる: 合図0 の手前で止まり、逃した扱いにしない */
  const c3 = ctx({now: T0 + 3 * H});
  const idle = act(env, me(env, a.s, c3), {type: "cook.start", stove: 1}, c3);
  const q = idle.got.cook.play;
  need(idle.ok && q.steps.length === 0 && !q.failed && !q.shown && q.next.i === 0 && q.clock === at[0] - hold,
    `離れているあいだ、合図0 の手前で止まらない（${q.clock}／${at[0] - hold}・${JSON.stringify(q.steps)}）`);
  /* 合図0 を押してから3時間離れる: 合図1 の手前で止まり、戻ってから出して押せる */
  const sh0 = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0]}));
  const h0 = act(env, sh0.s, {type: "cook.step", stove: 1, i: 0, t: at[0]}, ctx({now: T0 + at[0] + 200}));
  const away = act(env, me(env, h0.s, c3), {type: "cook.start", stove: 1}, c3);
  const w = away.got.cook.play;
  need(same(w.steps, [{i: 0, judge: "hit"}]) && w.next.i === 1 && !w.shown && w.clock === at[1] - hold,
    `押したあと離れているあいだ、合図1 の手前で止まらない（${w.clock}／${at[1] - hold}）`);
  let s = away.s;
  let now = c3.now + hold;
  for (let i = 1; i < at.length; i++) {
    const x = act(env, s, {type: "cook.show", stove: 1, i}, ctx({now}));
    const y = act(env, x.s, {type: "cook.step", stove: 1, i, t: at[i]}, ctx({now: now + 1}));
    need(x.ok && y.ok && y.got.cook.step.judge === "hit", `戻ってから出した合図 ${i} を押せない（${x.why ?? y.why}）`);
    s = y.s;
    now += i + 1 < at.length ? at[i + 1] - at[i] : 0;
  }
  /* 合図を全部押してから離れると、離れているあいだにできあがる */
  const later = ctx({now: now + 3 * H});
  const fin = view(env, me(env, s, later), later).row[0].play;
  need(fin.done && !fin.failed && fin.clock === durMs, `合図の残っていない1品が、離れているあいだにできあがらない（${fin.clock}）`);
  return true;
});

add("RS-3 出した合図の締め切り（出した時刻 + 猶予 + 通信の幅）を過ぎても画面が何も言ってこなければ、見ていないとみなして引っ込める（逃したにしない）。締め切りまでは出たまま。見ていて押さずに過ぎたと送ったあとの「押した」は通さない（VM-10）", (env) => {
  const s0 = cook(env, {bag: stock(env, BREAD, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  const plan = pl(a.s).plan;
  const shownAt = T0 + plan.at[0];
  const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: shownAt}));
  need(pl(b.s).shownAt === shownAt, "出した時刻をサーバーの時計で控えない");
  const due = shownAt + graceWant(env.K, 1) + env.K["K-80"].netMs;
  const onDue = me(env, b.s, ctx({now: due}));
  need(pl(onDue).steps.length === 0 && pl(onDue).shownAt === shownAt, "締め切りの前に逃した扱いにした");
  const after = me(env, b.s, ctx({now: due + 1}));
  need(pl(after).steps.length === 0 && pl(after).shownAt === null && view(env, after, ctx({now: due + 1})).row[0].play.clock === plan.at[0] - env.K["K-80"].holdMs,
    `締め切りを過ぎた合図を、引っ込めない・逃したにした（${JSON.stringify(pl(after).steps)}）`);
  /* 押さずに過ぎたと画面が送ったあとは、押したと言い直せない */
  const gone = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: null}, ctx({now: shownAt + graceWant(env.K, 1) + 1}));
  const again = act(env, gone.s, {type: "cook.step", stove: 1, i: 0, t: plan.at[0]}, ctx({now: shownAt + graceWant(env.K, 1) + 500}));
  need(gone.got.cook.step.judge === "miss" && again.ok && again.got.cook.already && again.got.cook.step.judge === "miss", "押さずに過ぎた合図を、あとから押せたに言い直せた");
  return true;
});

add("RS-5 電波が切れて遅れて届いた「押した」は、押した時刻が合図の出ているあいだなら押せたと判定する（締め切りを過ぎたあとでも、開き直したあとでも）。押した時刻が外れたものは押せたにせず、2度目は数え直さない（V-X08-4）", (env) => {
  const s0 = cook(env, {bag: stock(env, BREAD, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BREAD});
  const plan = pl(a.s).plan;
  const shownAt = T0 + plan.at[0];
  const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: shownAt}));
  const due = shownAt + graceWant(env.K, 1) + env.K["K-80"].netMs;
  const late = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: plan.at[0]}, ctx({now: due + 1}));
  need(late.ok && !late.got.cook.already && late.got.cook.step.judge === "hit" && !late.got.cook.play.failed && pl(late.s).steps.length === 1,
    `電波が切れた間に押した合図を、押せたにしない（${JSON.stringify(late.got?.cook?.step)}）`);
  need(late.got.cook.play.clock === plan.at[0], `直したあと、押した時刻から続かない（${late.got.cook.play.clock}）`);
  const twice = act(env, late.s, {type: "cook.step", stove: 1, i: 0, t: plan.at[0]}, ctx({now: due + 60_000}));
  need(twice.ok && twice.got.cook.already && twice.got.cook.step.judge === "hit", "直した「押した」の2度目を、もう一度数えた");
  const off = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: plan.at[0] + graceWant(env.K, 1) + 1}, ctx({now: due + 1}));
  need(!off.ok && off.why === "bad-request" && !pl(off.s).steps.length, `合図が消えたあとの時刻を、押せた・逃したにした（${off.why}）`);
  /* 開き直しで引っ込んだ合図にも、そのあとに届いた「押した」は通る（画面は閉じる前・もう1台で開く前に押していた） */
  const reopen = act(env, b.s, {type: "cook.start", stove: 1}, ctx({now: shownAt + 900}));
  const sent = act(env, reopen.s, {type: "cook.step", stove: 1, i: 0, t: plan.at[0] + 300}, ctx({now: shownAt + 950}));
  need(!reopen.got.cook.play.failed && sent.ok && sent.got.cook.step.judge === "hit" && !sent.got.cook.play.failed, "開き直しのあとに届いた「押した」を通さない");
  return true;
});

add("RS-4 押した言い分には限りを置く: 合図の時刻より前には出せず、出していない合図は押せず、順番を飛ばせず、合図より前・前に押した時刻より前の時刻は断る。出し直しで締め切りを延ばせない。できあがる前には終えられない（V-X08-2）", (env0) => {
  const env = multi(env0);
  const K = env.K;
  const early = env.K["K-80"].earlyMs;
  const s0 = cook(env, {xp: xpOf(K, 6), recipes: [BIG], bag: stock(env, BIG, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BIG});
  const {at} = pl(a.s).plan;
  const unseen = act(env, a.s, {type: "cook.step", stove: 1, i: 0, t: at[0]}, ctx({now: T0 + at[0]}));
  need(!unseen.ok && unseen.why === "bad-request" && !unseen.write, `出していない合図を押せた（${unseen.why}）`);
  const soon = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0] - early - 1}));
  need(!soon.ok && soon.why === "early" && !soon.write, `合図の時刻より前に出せた（${soon.why}）`);
  const skip = act(env, a.s, {type: "cook.show", stove: 1, i: 1}, ctx({now: T0 + at[1]}));
  need(!skip.ok && skip.why === "bad-request", "順番を飛ばして合図を出せた");
  const b = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0] - early}));
  need(b.ok, `合図の時刻の少し前（通信の揺れの幅）に出せない（${b.why}）`);
  const c0 = ctx({now: T0 + at[0] + 100});
  const before = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: at[0] - 1}, c0);
  need(!before.ok && before.why === "bad-request", "合図の時刻より前の時刻を受けた");
  const jump = act(env, b.s, {type: "cook.step", stove: 1, i: 1, t: at[1]}, c0);
  need(!jump.ok && jump.why === "bad-request", "順番を飛ばして押せた");
  const re = act(env, b.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0] + 2000}));
  need(re.ok && pl(re.s).shownAt === T0 + at[0] - early, "出し直しで、出した時刻（締め切り）を延ばした");
  const r0 = act(env, b.s, {type: "cook.step", stove: 1, i: 0, t: at[0] + 100}, c0);
  const c1 = act(env, r0.s, {type: "cook.show", stove: 1, i: 1}, ctx({now: T0 + at[1]}));
  const back = act(env, c1.s, {type: "cook.step", stove: 1, i: 1, t: at[0] + 99}, ctx({now: T0 + at[1] + 100}));
  need(!back.ok && back.why === "bad-request", "前に押した時刻より前の時刻を受けた");
  /* 合図を全部押しても、1品の長さに届くまでは終えられない */
  const one = act(env, cook(env, {bag: stock(env, BREAD, 1)}), {type: "cook.start", stove: 1, recipe: BREAD});
  const t1 = pl(one.s).plan.at[0];
  const dur = pl(one.s).plan.durMs;
  const first = act(env, one.s, {type: "cook.end", stove: 1}, ctx({now: T0 + 1000}));
  need(!first.ok && first.why === "not-done" && !first.write, `合図の前に終えられた（${first.why}）`);
  const os = act(env, one.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + t1}));
  const oh = act(env, os.s, {type: "cook.step", stove: 1, i: 0, t: t1}, ctx({now: T0 + t1}));
  const notYet = act(env, oh.s, {type: "cook.end", stove: 1}, ctx({now: T0 + dur - early - 1}));
  need(!notYet.ok && notYet.why === "not-done" && !notYet.write, `できあがる前に終えられた（${notYet.why}）`);
  const fin = act(env, oh.s, {type: "cook.end", stove: 1}, ctx({now: T0 + dur - early}));
  need(fin.ok && !fin.got.cooked.failed, `できあがりの時刻に終えられない（${fin.why}）`);
  return true;
});

/* ---------------- レシピ屋（V-C03-7・U-07） ---------------- */

add("RC-1 レシピ屋に並ぶのは、持っていない・難しさがクッキングの習熟度以下のレシピで、値段は K-33。買うとコインが減ってレシピが増える。習熟度が上がると幅が広がる（V-C03-7・U-07 A・16章）", (env) => {
  const K = env.K;
  const tiers = K["K-33"].byTier.length;
  const tierOf = (id) => Math.min(tiers, Math.max(1, levelOf(env, id)));
  let prev = -1;
  for (let lv = 1; lv <= 6; lv++) {
    const s = cook(env, {xp: xpOf(K, lv)});
    const shelf = view(env, s).shelf;
    const want = dishIds(env).filter((id) => id !== BREAD && id !== AJILLO && !STORY_DISHES.includes(id) &&
      tierOf(id) <= lv);
    need(same(shelf.map((x) => x.id).sort(), [...want].sort()), `Lv${lv}: 並ぶレシピが違う（${shelf.map((x) => x.id)}）`);
    need(shelf.every((x) => x.price === K["K-33"].byTier[tierOf(x.id) - 1]), `Lv${lv}: 値段が K-33 でない`);
    need(shelf.length >= prev, `Lv${lv}: 習熟度が上がって並ぶ幅が狭くなった`);
    prev = shelf.length;
  }
  const s = cook(env, {coins: 1000});
  const price = K["K-33"].byTier[tierOf(BUY) - 1];
  const r = act(env, s, {type: "recipe.buy", recipe: BUY});
  // 買うとレシピの物語が始まる。レシピは物語の最後の手順で開く（決定の記録 0092）
  need(r.ok && r.s.coins === 1000 - price && !(r.s.recipes ?? []).includes(BUY) &&
    (r.s.story.items ?? []).includes(`recipe:${BUY}`), `買えない・コインが K-33 だけ減らない・物語が始まらない（${r.why}）`);
  need(!view(env, r.s).shelf.some((x) => x.id === BUY), "買ったレシピがまだ並ぶ");
  const own = act(env, r.s, {type: "recipe.buy", recipe: BUY});
  need(!own.ok && own.why === "owned", "持っているレシピを買えた");
  const hi = env.rules.GAME_RECIPES.find((x) => tierOf(x.slug) > 1 && !STORY_DISHES.includes(x.slug)).slug;
  const ny = act(env, s, {type: "recipe.buy", recipe: hi});
  need(!ny.ok && ny.why === "not-yet" && !ny.write, `習熟度より難しいレシピを買えた（${ny.why}）`);
  const poor = cook(env, {coins: price - 1});
  const pc = act(env, poor, {type: "recipe.buy", recipe: BUY});
  need(!pc.ok && pc.why === "coins" && pc.s.coins === price - 1 && !pc.write, "コインが足りないのに買えた・書いた");
  return true;
});

add("RC-2 材料の採れる街に旅歩きのレベルが届いていないレシピは、並ばず買えない（並んでいるものは、どれも自分で材料をそろえられる）。届くと並ぶ。もう買った人は、足りない材料に要る旅歩きのレベルが分かる（前は、クッキング Lv1 の棚に並ぶお好み焼きを買うと、材料の街に行ける旅歩き Lv4 まで物語が止まった。V-C03-7・V-C02-4）", (env) => {
  const K = env.K;
  const cities = K["K-25"].cities;
  /* 食材 → 自分で手に入れるのに要る旅歩きのレベル（この見張りが、都市の表と K-25 から組む） */
  const own = new Set([...env.ga.GATHER_FOODS.pick, ...env.ga.GATHER_FOODS.shake].map((f) => f.food));
  const levelFor = (f) => {
    if (own.has(f)) return 1;
    const at = env.c4.CITIES4.map((c, i) => c.regional.includes(f) ? cities[i] : Infinity);
    return Math.min(...at);
  };
  const far = env.cook.RECIPES4.map((r) => [r.id, Math.max(...Object.keys(r.uses).map(levelFor))]);
  need(far.every(([, n]) => Number.isFinite(n)), `どこでも手に入らない材料がある（${far.filter(([, n]) => !Number.isFinite(n)).map(([id]) => id)}）`);
  need(far.some(([id, n]) => id === BUY && n > 1), "見本の前提（お好み焼きの材料は遠い街）が崩れた");
  for (let travel = 1; travel <= 6; travel++) {
    const s = cook(env, {xp: xpOf(K, 6), coins: 100000, recipes: [], travel});
    const ids = view(env, s).shelf.map((x) => x.id);
    for (const [id, n] of far) {
      if (id === BREAD || id === AJILLO || STORY_DISHES.includes(id)) continue;
      need(ids.includes(id) === (n <= travel), `旅歩き Lv${travel}: ${id}（要る Lv${n}）が${ids.includes(id) ? "並んだ" : "並ばない"}`);
      if (n <= travel) continue;
      const b = act(env, s, {type: "recipe.buy", recipe: id});
      need(!b.ok && b.why === "not-yet" && !b.write, `旅歩き Lv${travel}: 並んでいない ${id} を買えた（${b.why}）`);
    }
  }
  /* 並んだ品には材料を添える（買う前に見せる） */
  const row = view(env, cook(env, {recipes: []})).shelf.find((x) => x.id === BUY);
  need(same(row?.uses, env.cook.recipe4(BUY).uses), `棚の品に材料が無い（${JSON.stringify(row)}）`);
  /* もう買った人（前の棚で買った）: 足りない材料に、要る旅歩きのレベルが付く。届けば付かない */
  const need1 = (travel) => env.story.needsOf4(cook(env, {travel}), `own:recipe:${BUY}`).find((x) => x.food === "sarmale-cabbage");
  need(need1(1).level === levelFor("sarmale-cabbage") && need1(1).city === "timisoara", `行けない街のレベルが付かない（${JSON.stringify(need1(1))}）`);
  need(need1(6).level === undefined, "行ける街なのに、要るレベルが付いた");
  /* レベルが届いていても、行き先をまだ買っていない街は「旅で持ち帰る」と言わない（前は乗り場の鍵に当たった）。棚の品にも街の名前を添える */
  const TAV = "tavce-gravce";
  const beans = (extra) => env.story.needsOf4({...cook(env, {travel: 1}), ...extra}, `own:recipe:${TAV}`).find((x) => x.food === "white-beans");
  const st = (done, items) => ({story: {...cook(env, {}).story, done, items}});
  need(beans(st({}, [])).trip === "shelf", `買っていない街の在りか: ${JSON.stringify(beans(st({}, [])))}`);
  need(beans(st({}, ["trip:skopje"])).trip === "story", "買ってお話のとちゅうの街の在りかが違う");
  need(beans(st({"trip:skopje": T0}, ["trip:skopje"])).trip === undefined, "行ける街なのに、行き先の在りかが付いた");
  const away = (extra) => view(env, {...cook(env, {xp: xpOf(K, 2), recipes: [], travel: 1}), ...extra}).shelf.find((x) => x.id === TAV)?.away;
  need(same(away(st({}, [])), {"white-beans": "スコピエ"}), `棚の品が、まだ行けない街を言わない（${JSON.stringify(away(st({}, [])))}）`);
  need(away(st({"trip:skopje": T0}, ["trip:skopje"])) === undefined, "行ける街を、まだ行けないと言う");
  /* いくつかの街で採れる食材は、もう行ける街を言う */
  const chicken = (extra) => env.story.needsOf4({...cook(env, {travel: 6}), ...extra}, "own:chicken:1")[0];
  need(chicken(st({}, [])).trip === "shelf" && chicken(st({"trip:bucharest": T0}, [])).city === "bucharest" && !chicken(st({"trip:bucharest": T0}, [])).trip,
    `鶏肉の採れる街: ${JSON.stringify([chicken(st({}, [])), chicken(st({"trip:bucharest": T0}, []))])}`);
  return true;
});

/* ---------------- 食べる（V-D03-6） ---------------- */

add("EAT-1 料理を食べると K-14（材料の数 × 星の倍率）だけ戻り、1皿減る。上限のときは断って料理を減らさない。食材は食べられない（V-D03-6・V-C03-9）", (env) => {
  const K = env.K;
  const e = K["K-14"];
  const star = 3;
  const s0 = cook(env, {bag: {[dk(BREAD, star)]: 2}});
  s0.stamina = {v: 10, at: T0};
  const r = act(env, s0, {type: "dish.eat", key: dk(BREAD, star)});
  const gain = e.perIngredient * 2 * e.starMult[star - 1];
  need(r.ok && Math.abs(r.got.ate.gain - gain) < 1e-9 && env.st.staminaNow(r.s, T0) === Math.floor(10 + gain),
    `戻りが K-14 と違う（${r.got?.ate?.gain}／${gain}）`);
  need(r.s.bag[dk(BREAD, star)] === 1, "食べても料理が減らない");
  const full = cook(env, {bag: {[dk(BREAD, star)]: 1}});
  /* 上限は島民レベルで増える（K-11 ＋ K-74）ので、その人の上限で満タンにしておく */
  full.stamina = {v: env.st.staminaRuleOf(full).max, at: T0};
  const f = act(env, full, {type: "dish.eat", key: dk(BREAD, star)});
  need(!f.ok && f.why === "full" && f.s.bag[dk(BREAD, star)] === 1 && !f.write, `上限で食べた・料理を減らした（${f.why}）`);
  const none = act(env, s0, {type: "dish.eat", key: dk(BREAD, 5)});
  need(!none.ok && none.why === "no-item", "持っていない料理を食べた");
  need(env.en.parseAct4({type: "dish.eat", op: newOp(), key: "m:flour"}, env.reg) === null, "食材を食べる本文を受けた");
  return true;
});

/* ---------------- 売店（V-B07） ---------------- */

add("SH-1 売店に食材・料理を売ると K-57 の買い取り値（料理は K-56 × 材料 × K-54）が入り、星ごとに分けて持つ。1日に何個でも売れる（V-B07-1・V-B07-3・V-E01-6）", (env) => {
  const K = env.K;
  const bb = K["K-57"].buyback;
  const bag = {"m:flour": 5, "m:chicken": 2, [dk(BREAD, 1)]: 3, [dk(BREAD, 4)]: 1};
  let s = cook(env, {bag, coins: 0});
  const v = view(env, s);
  need(same(v.dishes.map((d) => d.key), [dk(BREAD, 4), dk(BREAD, 1)]), "星ごとに分けて持たない");
  const dish = (star) => Math.round(K["K-56"].factor * bb.basic * 2 * K["K-54"][star - 1]);
  const sales = [["m:flour", 5, 5 * bb.basic], ["m:chicken", 1, bb.regional], [dk(BREAD, 1), 2, 2 * dish(1)],
    [dk(BREAD, 4), 1, dish(4)]];
  let total = 0;
  for (const [key, n, coins] of sales) {
    const r = act(env, s, {type: "shop.sell", key, n});
    total += coins;
    need(r.ok && r.got.sold.coins === coins && r.s.coins === total, `${key}×${n}: 買い取り値が違う（${r.got?.sold?.coins}／${coins}）`);
    s = r.s;
  }
  need(s.bag[dk(BREAD, 1)] === 1 && !s.bag[dk(BREAD, 4)] && !s.bag["m:flour"], "売った数だけ持ち物から減らない");
  need(view(env, s).stall.coins === total, "その日の買い取りの合計を数えない");
  const over = act(env, s, {type: "shop.sell", key: dk(BREAD, 1), n: 5});
  need(!over.ok && over.why === "no-item", "持っている数より多く売れた");
  need(env.en.parseAct4({type: "shop.sell", op: newOp(), key: "m:nothing", n: 1}, env.reg) === null, "無い食材を売る本文を受けた");
  /* 1日の上限は無い（決定の記録 0106 の続き。前は1日の買い取りの合計で「今日の分はおしまい」になった） */
  need(K["K-57"].buybackCapPerDay === undefined, "K-57 に買い取りの1日の上限が残っている");
  let rich = cook(env, {bag: {"m:flour": 1000}, coins: 0});
  for (let i = 0; i < 10; i++) {
    const r = act(env, rich, {type: "shop.sell", key: "m:flour", n: 100});
    need(r.ok, `1日に ${(i + 1) * 100} 個目が売れない（${r.why}）`);
    rich = r.s;
  }
  need(rich.coins === 1000 * bb.basic && rich.stall.coins === rich.coins, "売ったぶんのコインが合わない");
  return true;
});

add("SH-2 売店で買った食材で星5 の料理を作って売っても、コインは増えない（BAL-10 の形。V-B07-3・V-B09-3）", (env) => {
  const K = env.K;
  const sale = K["K-57"].sale.basic;
  const top = K["K-53"];
  /* 星は種で引く（K-71）ので、Lv10 で星5 になる種で作る */
  const top5 = seedFor(K, 10, top);
  need(K["K-57"].buyback.basic <= sale, "基本の食材の買い取り値が販売値を超える");
  const basics = env.cook.RECIPES4.filter((r) => Object.keys(r.uses).every((f) => env.cook.foodClass(f) === "basic"));
  need(basics.length >= 2, "基本の食材だけの料理が見本に足りない");
  /* 売店で食材を買う操作は11段目。ここでは販売値（K-57 sale）でコインを引き、持ち物に足して代わりにする */
  let s = cook(env, {xp: xpOf(K, 10), coins: 100_000, recipes: basics.map((r) => r.id)});
  let now = T0;
  for (const r of basics) {
    for (let round = 0; round < 3; round++) {
      now += H;
      const c = ctx({now});
      const cost = Object.values(r.uses).reduce((a, n) => a + n, 0) * sale;
      const before = s.coins;
      s = structuredClone(s);
      s.coins -= cost;
      for (const [f, n] of Object.entries(r.uses)) {
        s.bag[`m:${f}`] = (s.bag[`m:${f}`] ?? 0) + n;
        s.bagAt[`m:${f}`] = now;
      }
      const p = play(env, me(env, s, c), {recipe: r.id}, Array(8).fill(0), {...c, seed: top5});
      need(p.end.got.cooked.star === top, `${r.id}: 見本の前提（星5）が崩れた（${p.end.got.cooked.star}）`);
      const sold = act(env, p.s, {type: "shop.sell", key: dk(r.id, top), n: 1}, ctx({now: p.now}));
      need(sold.ok, `${r.id}: 売れない（${sold.why}）`);
      s = sold.s;
      need(s.coins <= before, `${r.id}: 買って作って売ると増える（${before} → ${s.coins}）`);
    }
  }
  return true;
});

/* ---------------- はじめの配りもの（V-B04-3） ---------------- */

add("GIFT-1 始めた人に1度だけ、最初のレシピと、それを作れる材料（K-66）を渡す。最初のレシピは K-66 の recipe が名指すレーズンとくるみのパン（拾う食材だけ）で、いまの版の表の starter の印（ほったらかしパン）は読まない。物語で開くレシピは最初のレシピにしない（V-B04-3・物語の仕様 VS-16）", (env) => {
  const K = env.K;
  need(K["K-66"].recipe === STARTER, `K-66 の recipe がレーズンとくるみのパンでない（${K["K-66"].recipe}）`);
  const old = env.rules.GAME_RECIPES.find((r) => r.starter);
  need(old && old.slug === BREAD, "いまの版の表の starter の印を動かした（切り替えまで触らない）");
  const s = env.en.fresh4(ME, T0, ISL);
  need(same(s.recipes, [STARTER]), `最初のレシピを渡さない・ほかのレシピも渡した（${s.recipes}）`);
  const r = env.cook.recipe4(STARTER);
  // 最初のレシピは、渡す章が物語を兼ねるレシピ（章が渡すレシピの印。VS-16・決定の記録 0092）。ほったらかしパンにはしない
  need(env.cook.starterRecipe() === r && r.starter && r.story && r.id !== BREAD,
    "最初のレシピが K-66 の料理でない・章が渡すレシピの印が無い");
  need(env.cook.RECIPES4.filter((x) => x.starter).length === 1, "最初のレシピの印が1つでない");
  need(same(r.uses, {flour: 2, honey: 1}), `最初のレシピの材料が小麦2・はちみつ1 でない（${JSON.stringify(r.uses)}）`);
  const pick = new Set(env.ga.GATHER_FOODS.pick.map((f) => f.food));
  need(Object.keys(r.uses).every((f) => pick.has(f)), "最初のレシピに、拾う食材でないものが要る");
  const foods = Object.entries(s.bag).filter(([key]) => key.startsWith("m:"));
  const sum = foods.reduce((a, [, n]) => a + n, 0);
  need(sum === K["K-66"].pick + K["K-66"].shake, `材料の数が K-66 と違う（${sum}）`);
  need(foods.every(([key]) => r.uses[key.slice(2)]), "最初のレシピに使わない材料を渡した");
  const plates = Math.min(...Object.entries(r.uses).map(([f, n]) => Math.floor((s.bag[`m:${f}`] ?? 0) / n)));
  need(plates >= 1, "渡した材料で最初のレシピを1皿も作れない");
  need(s.bag["m:flour"] === 6 && s.bag["m:honey"] === 3, `K-66 の拾う食材9 を1皿の割合で配っていない（${JSON.stringify(s.bag)}）`);
  need(s.coins === K["K-66"].coins, "はじめのコインが K-66 と違う");
  /* 渡したものだけで、スタミナを使わずにコンロで作れる（V-D03-9） */
  const c = ctx();
  const opened = me(env, {...structuredClone(s), residentXp: OPEN_XP,
    daily: {day: env.day.day4(c.now), at: c.now, tasks: []}}, c);
  const go = act(env, opened, {type: "cook.start", stove: 1, recipe: STARTER}, c);
  need(go.ok, `渡したもので最初のレシピを作り始められない（${go.why}）`);
  const again = me(env, me(env, s));
  need(same(again.bag, s.bag) && same(again.recipes, s.recipes), "読み出しのたびに配り直した");
  return true;
});

/* ---------------- 物語で開くレシピ（V-C03-7・物語の仕様 VS-15・VS-19） ---------------- */

add("STORY-1 章が渡すレシピ（暗殺者のパスタ・はじめの配りもののレシピ）は、レシピの表（Ver.4 の側）に印を持ち、どの習熟度でもレシピ屋に並ばず、コインが足りていても recipe.buy で買えない（story で断り、何も書かない）。印は物語の骨組みのメインの章でレシピを開く手順と同じ料理と、K-66 の最初のレシピだけ。ほったらかしパンは第3話を終えると並び、アヒージョはパンの物語を終えると並ぶ。ほかのレシピは買うと物語が始まる（V-C03-7・VS-15・VS-16・VS-19・VS-20・決定の記録 0092）", (env) => {
  const marked = env.cook.RECIPES4.filter((r) => r.story).map((r) => r.id).sort();
  need(same(marked, [...STORY_DISHES].sort()), `章が渡すレシピの印が違う（${marked}）`);
  need(env.K["K-66"].recipe === STARTER, "見本の前提（はじめの配りもののレシピ）が崩れた");
  /* 物語の骨組み（story.ts）のメインの章でレシピを開く手順の料理 = 章が渡すレシピの表 */
  const rewards = env.story.STORY.filter((ch) => ch.kind === "main").flatMap((ch) => ch.steps
    .map((st) => env.story.rewardOf(st)).filter(Boolean).map((id) => `${ch.id}:${id}`)).sort();
  const want = Object.entries(env.c4.CHAPTER_ITEMS4.recipe).map(([id, x]) => `${x.chapter}:${id}`).sort();
  need(same(rewards, want), `物語の手順で開くレシピと、章が渡す表の章が違う（手順 ${rewards}・表 ${want}）`);
  for (let lv = 1; lv <= 10; lv++) {
    const s = cook(env, {xp: xpOf(env.K, lv), coins: 100000, recipes: []});
    const ids = view(env, s).shelf.map((x) => x.id);
    need(!ids.some((id) => STORY_DISHES.includes(id)), `Lv${lv}: 章が渡すレシピがレシピ屋に並んだ（${ids}）`);
    need(!env.cook.shelf(s).some((r) => r.story), `Lv${lv}: 並びに章が渡すレシピが入った`);
    for (const id of STORY_DISHES) {
      const b = act(env, s, {type: "recipe.buy", recipe: id});
      need(!b.ok && b.why === "story" && !b.write && b.s.coins === 100000 && !(b.s.recipes ?? []).includes(id),
        `Lv${lv}: 章が渡すレシピ ${id} を買えた・story で断らない・書いた（${b.why}）`);
    }
  }
  /* ほったらかしパン: 第3話を終えるまで並ばず、終えると並ぶ。買うと物語が始まり、アヒージョはパンの物語のあと */
  const hi = cook(env, {xp: xpOf(env.K, 10), coins: 100000, recipes: []});
  const ids0 = view(env, hi).shelf.map((x) => x.id);
  need(!ids0.includes(BREAD) && !ids0.includes(AJILLO), `第3話の前にパンかアヒージョが並んだ（${ids0}）`);
  const c3 = structuredClone(hi);
  c3.story = {...(c3.story ?? {}), done: {...(c3.story?.done ?? {}), c3: T0}};
  const ids1 = view(env, c3).shelf.map((x) => x.id);
  need(ids1.includes(BREAD) && !ids1.includes(AJILLO), `第3話のあとにパンが並ばない・アヒージョが並んだ（${ids1}）`);
  const bb = act(env, c3, {type: "recipe.buy", recipe: BREAD});
  need(bb.ok && (bb.s.story.items ?? []).includes(`recipe:${BREAD}`) && !(bb.s.recipes ?? []).includes(BREAD),
    `パンを買うと物語が始まらない（${bb.why}）`);
  const fin = structuredClone(bb.s);
  fin.story.done = {...fin.story.done, [`recipe:${BREAD}`]: T0};
  need(view(env, fin).shelf.some((x) => x.id === AJILLO), "パンの物語を終えてもアヒージョが並ばない");
  /* 印の無いレシピは買える（買うとそのレシピの物語が始まる。K-33 のコインの出口） */
  const buy = act(env, cook(env, {coins: 1000, recipes: []}), {type: "recipe.buy", recipe: BUY});
  need(buy.ok && (buy.s.story.items ?? []).includes(`recipe:${BUY}`), `印の無いレシピを買えない（${buy.why}）`);
  return true;
});

add("STORY-2 レシピを1つ開く関数（giveRecipe。物語の最後の手順と、章が渡す手順が呼ぶ）は、表のレシピを書類のレシピの欄に足すだけで、コイン・袋・島民経験値・趣味の経験値・行動の数え・物語の進みに触らない。2回開いても何も変わらず、表に無い料理は開かない。開いたレシピはコンロで作れ、レシピ屋では持っている扱い（V-C03-7・VS-19・決定の記録 0092）", (env) => {
  const c = ctx();
  const base = cook(env, {bag: stock(env, "assassins-pasta", 1), recipes: [STARTER], c});
  base.story = {done: {"c1:talk:bird.c1": c.now}};
  for (const id of ["assassins-pasta", BREAD, BUY]) {
    const s = structuredClone(base);
    const before = structuredClone(s);
    const ownBefore = s.recipes;
    need(env.cook.giveRecipe(s, id) === true, `${id}: 開いたのに true を返さない`);
    need(same(s.recipes, [...before.recipes, id]), `${id}: レシピの欄に1つだけ足していない（${s.recipes}）`);
    need(same(ownBefore, before.recipes), `${id}: 前のレシピの欄の並びを、その場で書き換えた`);
    const {recipes: _r1, ...rest} = s;
    const {recipes: _r0, ...rest0} = before;
    need(same(rest, rest0), `${id}: レシピの欄のほかを書き換えた（コイン・袋・経験値・行動の数え・物語の進み）`);
    /* 2回目は何も変えない */
    const once = structuredClone(s);
    need(env.cook.giveRecipe(s, id) === false && same(s, once), `${id}: 2回開いたら変わった`);
    /* 開いたレシピは、持っている扱い（買えない）で、コンロで作れる */
    const got = me(env, s, c);
    const b = act(env, got, {type: "recipe.buy", recipe: id}, c);
    need(!b.ok && b.why === "owned", `${id}: 開いたレシピを、まだ持っていない扱いにした（${b.why}）`);
    need(view(env, got).recipes.some((r) => r.id === id), `${id}: 開いたレシピが、持っているレシピに出ない`);
  }
  const p = structuredClone(base);
  need(env.cook.giveRecipe(p, "assassins-pasta"), "パスタを開けない");
  const go = act(env, me(env, p, c), {type: "cook.start", stove: 1, recipe: "assassins-pasta"}, c);
  need(go.ok, `開いたパスタをコンロで作り始められない（${go.why}）`);
  /* いまの版から持ち越した人（もう持っている）は何も変えない */
  const carried = structuredClone(base);
  carried.recipes = [BREAD, STARTER];
  const c0 = structuredClone(carried);
  need(env.cook.giveRecipe(carried, BREAD) === false && same(carried, c0), "持ち越したパンを開き直した");
  /* 表に無い料理は開かない */
  for (const id of ["no-such-dish", ""]) {
    const s = structuredClone(base);
    const s0 = structuredClone(s);
    need(env.cook.giveRecipe(s, id) === false && same(s, s0), `表に無い ${id || "（空）"} を開いた`);
  }
  /* レシピの欄が無い書類にも足せる */
  const bare = structuredClone(base);
  delete bare.recipes;
  need(env.cook.giveRecipe(bare, BREAD) === true && same(bare.recipes, [BREAD]), "レシピの欄が無い書類に足せない");
  return true;
});

/* ---------------- 行動の数え（K-77・V-G02） ---------------- */

add("EV-1 成功した調理は cook（最初のレシピでなければ cook2 も）として数え、失敗は数えない。買う・食べる・売るも、その行動として数える（K-77）", (env) => {
  const seen = (s, ev) => s.intro?.seen?.[ev] ?? 0;
  /* 最初のレシピは K-66 の料理（レーズンとくるみのパン）。物語で開いたパンは2つ目のレシピ */
  const s0 = cook(env, {bag: stockAll(env, [[STARTER, 2], [BREAD, 1]]), recipes: [STARTER, BREAD]});
  const fl = play(env, s0, {recipe: STARTER}, [null, null, null]);
  need(seen(fl.s, "cook") === 0, "失敗した調理を cook に数えた");
  const c1 = ctx({now: T0 + H});
  const a = play(env, me(env, fl.s, c1), {recipe: STARTER}, [0, 0, 0], c1);
  need(seen(a.s, "cook") === 1 && seen(a.s, "cook2") === 0, "最初のレシピの調理を cook だけに数えない");
  const c2 = ctx({now: T0 + 2 * H});
  const b = play(env, me(env, a.s, c2), {recipe: BREAD}, [0, 0, 0], c2);
  need(seen(b.s, "cook2") === 1, "2つ目のレシピの調理を cook2 に数えない");
  const key = Object.keys(b.s.bag).find((k) => k.startsWith("d:"));
  const sold = act(env, b.s, {type: "shop.sell", key, n: 1}, c2);
  need(seen(sold.s, "sellShop") === 1, "売店で売ったのを数えない");
  const hungry = structuredClone(b.s);
  hungry.stamina = {v: 0, at: c2.now};
  const ate = act(env, hungry, {type: "dish.eat", key}, c2);
  need(ate.ok && seen(ate.s, "eat") === 1, "食べたのを数えない");
  return true;
});

/* ---------------- 口 ---------------- */

add("H-1 口を通しても、1回の呼び出しは1取引で、画面に返すのは出す合図だけ（種・控え・先の合図の時刻を返さない）。画面が送る判定は読まない（V-X08-1・V-X08-2・表1-7）", async (env) => {
  const tc = ctx({uid: UID.t});
  const doc = cook(env, {bag: stock(env, BREAD, 1), c: tc});
  const f = makeDb();
  seedEats(f.docs);
  f.docs.set(`gameTrial/${ISL}_${UID.t}`, {v: structuredClone(doc), ver: 0});
  const {call, clock} = v4Caller(env, f);
  const post = async (body) => {
    const w0 = f.stats.writes.length;
    const r = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...body});
    need(r.status === 200 && r.body.ok, `${body.type} が通らない（${r.status} ${r.body?.why}）`);
    need(f.stats.writes.length === w0 + 1, `${body.type}: 1回の呼び出しで書いたのが1回でない`);
    const text = JSON.stringify(r.body);
    need(!/"(seed|plan|paid|shownAt)"/.test(text), `${body.type}: 画面に種・控えを返した`);
    return r.body;
  };
  const st = await post({type: "cook.start", stove: 1, recipe: BREAD});
  const nx = st.got.cook.play.next;
  need(same(Object.keys(nx).sort(), ["at", "i"]), "出す合図の外を返した");
  clock.t = T0 + nx.at;
  await post({type: "cook.show", stove: 1, i: 0});
  clock.t += 200;
  const step = await post({type: "cook.step", stove: 1, i: 0, t: nx.at + 5000, judge: "hit", star: 5});
  need(step.got.cook.step.judge === "miss", "画面の判定を信じた");
  const m = await call("GET", "/game/v4/me", "Bearer t");
  need(m.status === 200 && same(m.body.me.cook.row[0].play.steps, [{i: 0, judge: "miss"}]) &&
    !/"(seed|plan|paid)"/.test(JSON.stringify(m.body)), "読み出しが判定を返さない・種や控えを返した");
  const saved = f.docs.get(`gameTrial/${ISL}_${UID.t}`).v;
  need(same(saved.play.cook["1"].steps[0].input, {t: nx.at + 5000}), "書類に入力の外を残した");
  return true;
});

add("QT-1 1日の枠は始めた1品で数える: 合図を出した・押した・終えるの呼び出しは game4-act を使わず、game4-play（K-63 × 1回の段の呼び出しの上限）で数える。始める呼び出しは game4-act（V-X08-2・K-63）", async (env0) => {
  const env = multi(env0);
  const K = env.K;
  const tc = ctx({uid: UID.t});
  const doc = cook(env, {xp: xpOf(K, 6), recipes: [BIG, BREAD], bag: stockAll(env, [[BIG, 1], [BREAD, 1]]), c: tc});
  const f = makeDb();
  seedEats(f.docs);
  f.docs.set(`gameTrial/${ISL}_${UID.t}`, {v: structuredClone(doc), ver: 0});
  const {call, quota, clock} = v4Caller(env, f);
  const post = async (body) => {
    const r = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...body});
    need(r.status === 200 && r.body.ok, `${body.type} が通らない（${r.status} ${r.body?.why}）`);
    return r.body;
  };
  const t0 = clock.t;
  const st = await post({type: "cook.start", stove: 1, recipe: BIG});
  let p = st.got.cook.play;
  let n = 0;
  while (p.next) {
    clock.t = t0 + p.next.at;
    await post({type: "cook.show", stove: 1, i: p.next.i});
    clock.t += 100;
    const r = await post({type: "cook.step", stove: 1, i: p.next.i, t: p.next.at});
    n++;
    p = r.got.cook.play;
  }
  need(n === signalsWant(K, levelOf(env, BIG)) && n >= 2, `見本の前提（合図の多い料理）が崩れた（${n}）`);
  clock.t = t0 + p.durMs;
  await post({type: "cook.end", stove: 1});
  const used = (kind) => quota.get(`${kind}_${UID.t}`) ?? 0;
  need(used("game4-act") === 1, `始める1回のほかに game4-act を使った（${used("game4-act")}）`);
  need(used("game4-play") === 2 * n + 1, `段の呼び出しを game4-play で数えない（${used("game4-play")} / ${2 * n + 1}）`);
  const inPlay = Object.values(env.reg.ops).filter((o) => o.inPlay).map((o) => o.type).sort();
  /* 段の呼び出しの印を付けてよい操作（段ごとに1行足す。段6で美食家の答える・終えるを、
     段7で名所写真家の撮る・終えるを足した） */
  const steps = ["cook.end", "cook.show", "cook.step", "gourmet.answer", "gourmet.finish",
    "photo.finish", "photo.shoot"];
  need(same(inPlay, [...steps].sort()), `段の呼び出しの印が違う: ${inPlay.join(",")}`);
  const cap = env.h4.V4_QUOTA["game4-play"];
  need(cap === K["K-63"] * env.h4.PLAY_CALLS && env.h4.PLAY_CALLS >= 2 * Math.max(...K["K-68"].signalsByLevel) + 1,
    `game4-play の上限が K-63 × 1回の段の呼び出しでない（${cap}）`);
  /* 1日の枠を使い切ると、新しい1品は始められない */
  quota.set(`game4-act_${UID.t}`, env.h4.V4_QUOTA["game4-act"]);
  const no = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), type: "cook.start", stove: 2, recipe: BREAD});
  need(no.status === 429, `game4-act を使い切ったのに始められた（${no.status}）`);
  return true;
});

/* ---------------- 数値の試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_KS = ["K-14", "K-51", "K-52", "K-53", "K-54", "K-56", "K-57", "K-68", "K-69", "K-70", "K-71"];

add("SIM-1 コンロの台数・合図の数・1品の長さ・合図の時刻・猶予・星・星の上限・習熟度の式は試算と同じ（試算の stovesOf・signalsOf・dishSec・signalTimes・signalWindow・cookStar・starCap・hobbyLevel と、全部のレシピ・Lv1〜12・種で一致する）", (env) => {
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, env.K[id]), `${id} の写しが正本と違う`);
  for (let t = 0; t <= 5; t++) {
    need(SIM.stovesOf(k, t) === env.cook.stovesOpen({...W1, stoveTier: t}), `発展の段 ${t}: コンロの台数が試算と違う`);
  }
  for (const r of [...env.cook.RECIPES4, ...CONTENT.RECIPES]) {
    const n = env.cook.signalsOf(r.tier);
    need(SIM.signalsOf(k, r) === n && SIM.dishSec(k, r) * 1000 === env.cook.dishMs(r.tier),
      `${r.id}: 合図の数・1品の長さが試算と違う（試算 ${SIM.signalsOf(k, r)}・${SIM.dishSec(k, r)}秒）`);
    need(same(SIM.signalTimes(k, r).map((x) => Math.round(x * 1000)), env.cook.signalTimes(n, env.cook.dishMs(r.tier))),
      `${r.id}: 合図の時刻が試算と違う`);
  }
  for (let lv = 1; lv <= 12; lv++) {
    need(Math.round(SIM.signalWindow(k, lv) * 1000) === env.cook.graceMs(lv), `Lv${lv}: 猶予が試算と違う`);
    for (let j = 0; j < 1000; j++) {
      const x = (j + 0.5) / 1000;
      need(SIM.cookStar(k, lv, () => x) === env.cook.cookStar(lv, x), `Lv${lv} 引いた数 ${x}: 星が試算と違う`);
    }
    for (let seed = 0; seed < 200; seed++) {
      need(SIM.cookStar(k, lv, SIM.rng(seed)) === env.cook.starOfSeed(lv, seed), `Lv${lv} 種${seed}: 種から引いた星が試算と違う`);
    }
  }
  /* 1品を通しで作っても、星は試算が同じ種から引く星 */
  for (const lv of [1, 6, 10]) {
    for (const seed of [3, 4, 5]) {
      const p = play(env, cook(env, {xp: xpOf(env.K, lv), bag: stock(env, BREAD, 1)}), {recipe: BREAD}, [0], ctx({seed}));
      need(p.end.got.cooked.star === SIM.cookStar(k, lv, SIM.rng(seed)), `Lv${lv} 種${seed}: できた料理の星が試算と違う`);
    }
  }
  for (let lv = 1; lv <= 15; lv++) need(SIM.starCap(k, lv) === env.q.starCap(lv), `Lv${lv}: 星の上限が試算と違う`);
  for (let xp = 0; xp <= 12_000; xp += 7) {
    need(SIM.hobbyLevel(k, xp) === env.cat.level4(xp), `経験値 ${xp}: 習熟度が試算と違う`);
  }
  return true;
});

add("SIM-2 料理の値打ちと食べた戻り・星の倍率の式は試算と同じ（いまの料理の表の全部と試算のレシピの全部・星1〜5 で一致する）", (env) => {
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, env.K[id]), `${id} の写しが正本と違う`);
  for (let star = 1; star <= env.K["K-53"]; star++) {
    need(SIM.starMult(k, star) === env.q.starMult(star), `星${star}: 倍率が試算と違う`);
  }
  for (const r of env.cook.RECIPES4) {
    const shape = env.cook.shapeOf(r);
    for (let star = 1; star <= env.K["K-53"]; star++) {
      need(SIM.dishValue(k, shape, star) === env.cook.dishValue(r, star), `${r.id} 星${star}: 売値が試算と違う`);
      need(Math.abs(SIM.eatRestore(k, shape, star) - env.st.eatGain(env.cook.ingredientCount(r), star)) < 1e-9,
        `${r.id} 星${star}: 食べた戻りが試算と違う`);
    }
  }
  /* 試算のレシピの形でも同じ（試算の R01〜R20 を実装の式に通す） */
  for (const r of CONTENT.RECIPES) {
    const uses = {};
    if (r.pick) uses.flour = r.pick;
    if (r.shake) uses.olive = r.shake;
    if (r.reg) uses.chicken = r.reg;
    const fake = {id: r.id, tier: r.tier, uses, starter: false};
    for (let star = 1; star <= env.K["K-53"]; star++) {
      need(SIM.dishValue(k, r, star) === env.cook.dishValue(fake, star), `${r.id} 星${star}: 売値が試算と違う`);
    }
  }
  const ks = CONTENT.RECIPES.map((r) => r.tier);
  need(Math.min(...ks) === 1 && Math.max(...ks) === env.K["K-33"].byTier.length &&
    env.cook.RECIPES4.every((r) => r.tier >= 1 && r.tier <= env.K["K-33"].byTier.length), "難しさの段の幅が試算と違う");
  return true;
});

/* ---------------- 試作との突き合わせ ---------------- */

const PROTO_FILES = ["k.ts", "run.ts", "cook.ts"];
const PROTO_DIR = join(REPO, "site/components/game/v4");
/** 試作を書き出して読む（試作のファイルは読むだけ。書き換えない） */
async function proto() {
  const dir = mkdtempSync(join(tmpdir(), "gv4-cook-proto-"));
  for (const f of PROTO_FILES) {
    const src = readFileSync(join(PROTO_DIR, f), "utf8");
    writeFileSync(join(dir, f), src.replace(/from "\.\/(\w+)"/g, "from \"./$1.js\""));
  }
  execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"),
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "node", "--lib", "es2022,dom",
      "--skipLibCheck", "--outDir", dir, ...PROTO_FILES.map((f) => join(dir, f))], {stdio: "inherit"});
  const m = {};
  for (const f of PROTO_FILES) {
    Object.assign(m, await import(pathToFileURL(join(dir, f.replace(/\.ts$/, ".js"))).href));
  }
  return m;
}
let PROTO = null;
try {
  PROTO = await proto();
} catch (e) {
  blind(`試作を読めない: ${String(e).slice(0, 200)}`);
}

add("PROTO-1 合図の数・1品の長さ・合図の時刻・猶予・星の式と、離れて戻ったときに止める時刻は、試作（site/components/game/v4/cook.ts）と同じ（レシピ Lv1〜6・Lv1〜12・種300）", (env) => {
  const K = env.K;
  const P = PROTO;
  const ck = P.COOK_K;
  need(same(ck.secByLevel, K["K-68"].secByLevel) &&
    same(ck.signalsByLevel, K["K-68"].signalsByLevel) && ck.graceSec === K["K-69"].baseSec &&
    ck.widenLv2 === K["K-69"].widenLv2 && ck.widenLv10 === K["K-69"].widenLv10 && ck.stoves === K["K-70"].byTier[0] &&
    same(ck.starDist, K["K-71"].starDist) && ck.highPerLevel === K["K-71"].highPerLevel &&
    P.COOK_HOLD_MS === env.K["K-80"].holdMs, "試作の値が K と違う");
  for (let level = 1; level <= K["K-68"].signalsByLevel.length; level++) {
    const n = P.signalsFor(ck, level);
    const dur = P.dishMs(ck, level);
    need(n === env.cook.signalsOf(level) && dur === env.cook.dishMs(level) && same(P.signalTimes(n, dur), env.cook.signalTimes(n, dur)),
      `レシピ Lv${level}: 合図の数・長さ・時刻が試作と違う`);
  }
  for (let lv = 1; lv <= 12; lv++) {
    need(P.graceMs(ck, lv) === env.cook.graceMs(lv), `Lv${lv}: 猶予が試作と違う`);
    for (let j = 0; j < 1000; j++) {
      const x = (j + 0.5) / 1000;
      need(P.cookStar(ck, lv, x) === env.cook.cookStar(lv, x), `Lv${lv} 引いた数 ${x}: 星が試作と違う`);
    }
    for (let seed = 0; seed < 300; seed++) {
      need(P.cookStar(ck, lv, P.rng(seed)()) === env.cook.starOfSeed(lv, seed), `Lv${lv} 種${seed}: 種から引いた星が試作と違う`);
    }
  }
  /* 離れて戻ったとき、次の合図の手前で止める時刻が同じ（始めてすぐ離れる・合図0 を押してから離れる） */
  const s0 = cook(env, {xp: xpOf(K, 6), recipes: [BIG], bag: stock(env, BIG, 1)});
  const a = act(env, s0, {type: "cook.start", stove: 1, recipe: BIG});
  const {at} = pl(a.s).plan;
  const later = ctx({now: T0 + 3 * H});
  const rec = {id: BIG, name: BIG, level: levelOf(env, BIG), art: ""};
  let r = P.newCook(1, rec, 6, ck, 0, "1");
  r = P.cookBack(P.cookLeave(P.cookTick(r, 1000, 1000), 1000), 3 * H);
  const srv0 = view(env, me(env, a.s, later), later).row[0].play.clock;
  need(same(r.at, at) && r.elapsed === srv0, `始めてすぐ離れたときに止める時刻が試作と違う（試作 ${r.elapsed}／実装 ${srv0}）`);
  const sh = act(env, a.s, {type: "cook.show", stove: 1, i: 0}, ctx({now: T0 + at[0]}));
  const h = act(env, sh.s, {type: "cook.step", stove: 1, i: 0, t: at[0]}, ctx({now: T0 + at[0]}));
  let q = P.newCook(1, rec, 6, ck, 0, "1");
  q = P.cookTap(P.cookTick(q, at[0], at[0]), at[0], at[0]);
  q = P.cookBack(P.cookLeave(q, at[0]), 3 * H);
  const srv1 = view(env, me(env, h.s, later), later).row[0].play.clock;
  need(q.marks[0]?.g === "hit" && q.elapsed === srv1, `押してから離れたときに止める時刻が試作と違う（試作 ${q.elapsed}／実装 ${srv1}）`);
  return true;
});

/* ================================================================ 対照 */

/** 1つのファイルに1つの細工 */
const B = (name, from, to) => ({[name]: [[from, to]]});

const breaks = {
  "ck-pay": {why: "コンロに入れても材料を使わない",
    patches: B("game/v4/parts/cook", "(0, bag_1.takeItem4)(s, isl, `m:${f}`, n);", ""),
    red: ["CK-1", "CK-2", "JD-3", "RS-1", "CK-4"]},
  "ck-stove": {why: "開いていないコンロでも始める",
    patches: B("game/v4/parts/cook", "if (!open && (b.stove > (0, cook_1.stovesOpen)(c.world) ||", "if (!open && (false ||"),
    red: ["CK-2"]},
  "ck-k70": {why: "島の発展の段を見ず、コンロをいつもはじめの台数にする",
    patches: B("game/v4/cook", "return by[Math.min(tier, by.length - 1)];", "return by[0];"),
    /* はじめ1台にしてから（決定の記録 0097）、並べて回す確かめ（CK-3・JD-5・RS-1）は発展した島（W3）で回すので、一緒に赤くなる */
    red: ["CK-2", "CK-3", "JD-5", "RS-1", "SIM-1"]},
  "ck-shared": {why: "コンロの番号を見ず、どのコンロも1台目の1品にする",
    patches: B("game/v4/play", "return `cook.${no}`;", "return `cook.1`;"),
    red: ["CK-2", "CK-3", "RS-1"]},
  "trust-client": {why: "画面が送った判定を信じる",
    patches: {"game/v4/parts/cook": [
      ["{ stove: b.stove, i: b.i, t: b.t } : null;", "{ stove: b.stove, i: b.i, t: b.t, judge: b.judge } : null;"],
      ["(q, i, input) => (0, cook_1.judgeInput)(q, i, input)", "(q, i, input) => b.judge || (0, cook_1.judgeInput)(q, i, input)"]]},
    red: ["JD-1", "H-1"]},
  "jd-grace": {why: "押せたかを、押した時刻の精度（合図から 150ms 以内）で決める",
    patches: B("game/v4/cook", "t <= plan.at[i] + plan.grace ?", "t <= plan.at[i] + 150 ?"),
    red: ["CK-4", "JD-1", "JD-2", "JD-4", "RS-5"]},
  "jd-widen": {why: "習熟度で猶予を広げない",
    patches: B("game/v4/cook", "return Math.round(w.baseSec * (1 + widen) * 1000);", "return Math.round(w.baseSec * 1000);"),
    red: ["JD-2", "JD-4", "SIM-1", "PROTO-1"]},
  "jd-twomiss": {why: "逃した合図が1つでは失敗にしない（2つで失敗）",
    patches: B("game/v4/cook", "return p.steps.some((x) => x.judge === \"miss\");",
      "return p.steps.filter((x) => x.judge === \"miss\").length >= 2;"),
    red: ["CK-3", "CK-4", "JD-3", "EV-1"]},
  "jd-skill": {why: "押すのが遅いと、星を引き直す（押す上手さで星が変わる）",
    patches: B("game/v4/parts/cook", "(0, cook_1.starOfSeed)(plan.lv, p.seed);",
      "(0, cook_1.starOfSeed)(plan.lv, p.seed + (p.steps.some((st) => st.input && st.input.t > plan.at[st.i]) ? 1 : 0));"),
    red: ["JD-4"]},
  "jd-k71": {why: "習熟度で高い星を出やすくしない",
    patches: B("game/v4/cook", "const up = c.highPerLevel * (lv - 1);", "const up = 0;"),
    red: ["JD-4", "SH-2", "SIM-1", "PROTO-1"]},
  "jd-cap": {why: "星の上限（K-52）で頭打ちにしない",
    patches: B("game/v4/cook", "return Math.min(star, (0, quality_1.starCap)(lv));", "return star;"),
    red: ["JD-4", "SIM-1", "PROTO-1"]},
  "jd-first": {why: "初めての料理に K-55 を上乗せしない",
    patches: B("game/v4/cook", "(first ? Number(k_gen_1.K[\"K-55\"]) : 0)", "0"),
    red: ["JD-5"]},
  "jd-reveal": {why: "画面に、まだ出していない合図の時刻も返す",
    patches: B("game/v4/parts/cook", "return { i, at: q.at[i] };", "return { i, at: q.at[i], plan: q.at };"),
    red: ["JD-6", "H-1"]},
  "jd-even": {why: "合図の時刻を、1品の長さを等しく割った区切りにしない",
    patches: B("game/v4/cook", "Math.round((durMs * (j + 1)) / (n + 1))", "Math.round((durMs * (j + 1)) / (n + 2))"),
    red: ["CK-4", "JD-6", "SIM-1", "PROTO-1", "CK-3"]},
  "jd-dur": {why: "どの料理も、いちばんやさしい料理と同じ長さにする",
    patches: B("game/v4/cook", "return Math.round(by[i] * 1000);", "return Math.round(by[0] * 1000);"),
    red: ["JD-6", "SIM-1", "PROTO-1"]},
  "ck-first": {why: "はじめての1品も、ふつうの合図（30秒待って3秒）にする",
    patches: B("game/v4/parts/cook", "(0, cook_1.makePlan)(rec, (0, cook_1.cookLevel)(s), (0, level_1.learnCook4)(s))", "(0, cook_1.makePlan)(rec, (0, cook_1.cookLevel)(s))"),
    red: ["CK-4", "CK-5"]},
  "ck-first-only": {why: "2品目から、ふつうの合図に戻す",
    patches: B("game/v4/level", "return n < need ? n : null;", "return n < 1 ? n : null;"),
    red: ["CK-4"]},
  "ck-back": {why: "覚えているあいだに焦げた品の材料を返さない",
    patches: B("game/v4/parts/cook", "if (plan.learn) {", "if (false) {"),
    red: ["CK-4"]},
  "ck-calm-pass": {why: "前の決まりの1品も、押さずに過ぎたと言われたら合図を待たせる・逃したにする",
    patches: B("game/v4/cook", "if (plan.calm)\n        return t === null || Number.isFinite(t) ? \"hit\" : null;", ""),
    red: ["CK-5"]},
  "ck-back-all": {why: "覚え終えたあとも、焦げた品の材料を返す",
    patches: B("game/v4/parts/cook", "if (plan.learn) {", "if (true) {"),
    red: ["CK-4", "JD-3"]},
  "ck-grace": {why: "覚えているあいだの猶予を延ばさない",
    patches: B("game/v4/cook", "graceMs(lv) * k.graceTimes", "graceMs(lv)"),
    red: ["CK-4"]},
  "ck-calm-fast": {why: "前の決まりの1品で、言った時刻のまま進める",
    patches: B("game/v4/cook", "Math.min(plan.durMs, past, t)", "Math.min(plan.durMs, t)"),
    red: ["CK-5"]},
  "rs-replan": {why: "続きから戻らず、新しい1品を始め直す",
    patches: B("game/v4/play", "if (cur)\n        return { play: cur, resumed: true };",
      "if (cur && false)\n        return { play: cur, resumed: true };"),
    red: ["CK-2", "CK-3", "CK-4", "RS-1", "RS-2", "RS-5", "CK-5"]},
  "rs-rejudge": {why: "判定の済んだ合図を、送り直しで判定し直す",
    patches: B("game/v4/play", "if (i < p.steps.length)\n        return { step: p.steps[i], already: true };",
      "if (i < p.steps.length)\n        p.steps = p.steps.slice(0, i);"),
    red: ["RS-1", "RS-3", "RS-5"]},
  "rs-leave": {why: "直す前: 合図が出ていたあいだに離れて戻ると、逃した扱いにする",
    patches: B("game/v4/parts/cook", "(0, play_1.pullShown)(r.play);",
      "{ const q = r.play; if (q.shownAt !== null && !plan.calm) q.steps = [...q.steps, { i: q.steps.length, input: null, judge: \"miss\", at: c.now }]; q.shownAt = null; }"),
    red: ["RS-2", "RS-5"]},
  "rs-stay": {why: "合図が出ていたあいだに離れて戻っても、出たままにする（残りの間で押すしかない）",
    patches: B("game/v4/parts/cook", "(0, play_1.pullShown)(r.play);", "void 0;"),
    red: ["RS-2"]},
  "rs-stale": {why: "出ていない合図・出したばかりの合図の「押さずに過ぎた」を、逃したにする（もう1台で開くと焦げる）",
    patches: B("game/v4/parts/cook", "if (b.t === null && !passed(p, plan, c.now)) {", "if (false) {"),
    red: ["RS-2"]},
  "rs-hold": {why: "離れているあいだも、調理の時計を次の合図の先まで進める",
    patches: B("game/v4/cook", "const stop = left ? (hold ? near : Infinity) : plan.durMs;",
      "const stop = left ? Infinity : plan.durMs;"),
    red: ["CK-3", "RS-2", "RS-3", "PROTO-1"]},
  "rs-deadline": {why: "出した合図に締め切りを置かない（見ていない鍋の時計が、合図の先まで進む）",
    patches: B("game/v4/cook", "return shownAt + x.grace + k_gen_1.K[\"K-80\"].netMs;", "return null;"),
    red: ["CK-3", "RS-3", "RS-5"]},
  "rs-burn": {why: "直す前: 締め切りを過ぎた合図を、離れていただけでも逃したにする",
    patches: B("game/v4/play", "return due !== null && now > due && pullShown(p);",
      "if (due === null || now <= due) return false; p.steps = [...p.steps, { i: p.steps.length, input: null, judge: \"miss\", at: due }]; return pullShown(p);"),
    red: ["CK-3", "CK-4", "RS-3", "RS-5"]},
  "rs-late": {why: "電波が切れて遅れて届いた「押した」を、逃したままにする",
    patches: B("game/v4/parts/cook", "return p.called === i &&", "return false &&"),
    red: ["RS-5"]},
  "rs-early": {why: "合図の時刻より前でも、合図を出せる",
    patches: B("game/v4/parts/cook", "< plan.at[b.i] - k_gen_1.K[\"K-80\"].earlyMs) {", "< -1) {"),
    red: ["CK-3", "RS-4"]},
  "rs-noshow": {why: "出していない合図も押せる",
    patches: B("game/v4/parts/cook", "if (!seen || b.t < floor || early) {", "if (b.t < floor || early) {"),
    red: ["RS-4", "RS-5"]},
  "rs-reshow": {why: "出し直すたびに、出した時刻（締め切り）を延ばす",
    patches: B("game/v4/play", "if (p.shownAt === null)\n        p.shownAt = now;", "p.shownAt = now;"),
    red: ["RS-4"]},
  "rs-notdone": {why: "できあがる前でも終えられる",
    patches: B("game/v4/parts/cook", "if (!(0, cook_1.doneOf)(p, plan, c.now))\n            return { ok: false, why: \"not-done\" };",
      "if (false)\n            return { ok: false, why: \"not-done\" };"),
    red: ["RS-4"]},
  "rc-shelf": {why: "習熟度に関わらず、全部のレシピを並べる",
    patches: B("game/v4/cook", "!own.has(r.id) && r.tier <= lv &&", "!own.has(r.id) &&"),
    red: ["RC-1"]},
  "rc-far": {why: "直す前: 材料の採れる街に行けるかを見ずに並べる",
    patches: B("game/v4/cook", "recipeTravel4(r) <= trip)", "true)"),
    red: ["RC-2"]},
  "story-shelf": {why: "章が渡すレシピもレシピ屋に並べる（並ぶので買える）",
    patches: B("game/v4/items", "if (!it || chapterGiven4(it))", "if (!it)"),
    red: ["RC-1", "STORY-1"]},
  "need-owned": {why: "直す前: 行き先を買っていない街の材料も「旅で持ち帰る」とだけ案内する（レベルだけを見る）",
    patches: B("game/v4/shelf", "level <= lv && (0, travel_1.cityOwned4)(s, c.id)", "level <= lv"),
    red: ["RC-2"]},
  "story-buy": {why: "物語で開くレシピを、習熟度が足りない扱いで断る（story で断らない）",
    patches: B("game/v4/parts/cook", "if (r.story)\n            return { ok: false, why: \"story\" };", ""),
    red: ["STORY-1"]},
  "story-mark": {why: "章が渡すレシピの印を、暗殺者のパスタに付けない",
    patches: B("game/v4/content4", "\"assassins-pasta\": { chapter: \"c3\",", "\"assassins-pastaX\": { chapter: \"c3\","),
    red: ["RC-1", "STORY-1"]},
  "story-again": {why: "もう持っているレシピも、開くたびに欄に足す",
    patches: B("game/v4/cook", "if (own.includes(r.id))\n        return false;\n    s.recipes = [...own, r.id];",
      "s.recipes = [...own, r.id];"),
    red: ["STORY-2"]},
  "bread-early": {why: "ほったらかしパンを、第3話を終える前からレシピ屋に並べる",
    patches: B("game/v4/items", "\"recipe:hottarakashi-bread\": \"c3\",", ""),
    red: ["STORY-1"]},
  "eat-take": {why: "食べても料理を減らさない",
    patches: B("game/v4/parts/cook", "(0, bag_1.takeItem4)(s, c.world.island, b.key, 1);", ""),
    red: ["EAT-1"]},
  "sh-cap": {why: "直す前: 売店の買い取りを、1日の合計で止める",
    patches: B("game/v4/parts/cook", "const paid = soldToday(s, c.now);", "const paid = soldToday(s, c.now); if (paid + coins > 1000) return { ok: false, why: \"limit\" };"),
    red: ["SH-1"]},
  "sh-star8": {why: "星5 の倍率を、調査の魚の値（8倍）にする",
    patches: B("game/v4/quality", "const m = k_gen_1.K[\"K-54\"][star - 1];",
      "const m = star === 5 ? 8 : k_gen_1.K[\"K-54\"][star - 1];"),
    red: ["SH-2", "SIM-2"]},
  "gift-none": {why: "始めた人に最初のレシピと材料を渡さない",
    patches: B("game/v4/engine", "(0, cook_1.giveStarter)(s, island, now);", ""),
    red: ["GIFT-1"]},
  "gift-old": {why: "最初のレシピを、K-66 ではなく、いまの版の表の starter の印（ほったらかしパン）から引く",
    patches: B("game/v4/cook", "const STARTER = k_gen_1.K[\"K-66\"].recipe;",
      "const STARTER = rules_gen_1.GAME_RECIPES.find((r) => r.starter).slug;"),
    red: ["GIFT-1", "EV-1", "STORY-1"]},
  "qt-act": {why: "段の呼び出しも game4-act の枠で数える",
    patches: B("game/v4/http4",
      "(parsed === null || parsed === void 0 ? void 0 : parsed.def.inPlay) ? \"game4-play\" : \"game4-act\"", "\"game4-act\""),
    red: ["QT-1"]},
  "ev-cook2": {why: "2つ目のレシピの調理を cook2 に数えない",
    patches: B("game/v4/parts/cook", "const second = !!starter && dish !== starter.id;", "const second = false;"),
    red: ["EV-1"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`CK-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 のクッキング（段5）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
