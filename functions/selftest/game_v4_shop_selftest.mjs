/**
 * **島のくらし Ver.4 のアプリのバフ3つと売店が、仕様（`docs/island-game-v4.md` 9章 V-D04-1〜V-D04-7、
 * 19章 V-B07-1〜V-B07-4・V-B04-2・V-B05-1・V-B09-3）どおりか。**（段11。#1772）
 *
 *     node functions/selftest/game_v4_shop_selftest.mjs
 *     BREAK=bf-mult node functions/selftest/game_v4_shop_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **バフの効き目は数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1・SIM-2）。
 * **売店の輪が無いことは、全レシピ×全星を式から確かめる**（SH-3。V-B07-3・V-B09-3）。
 *
 * 足（確かめ）は条ごと。名前の頭は バフ BF（V-D04-n が BF-n）・売店 SH（V-B07-n が SH-n）・試算との突き合わせ SIM。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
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
  ownAll,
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
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    seed: one("game/v4/seed"),
    st: one("game/v4/stamina"),
    tr: one("game/v4/travel"),
    go: one("game/v4/gourmet"),
    ck: one("game/v4/cook"),
    ga: one("game/v4/gather"),
    bf: one("game/v4/buff"),
    sh: one("game/v4/shop"),
    pc: one("game/v4/parts/cook"),
    cat: one("game/v4/catalog"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  env.store = storeOf(patches);
  cache.set(key, env);
  return env;
}

/* ---------------------------------------------------------------- 島の画面の側 */

const nodeReq = createRequire(join(REPO, "functions", "package.json"));
const ts = nodeReq("typescript");
/**
 * 島の画面の TypeScript を1枚、JS にして読む（アプリの名前と紹介を、サーバーの表と突き合わせるため）。
 * @param {string} rel リポジトリからの道
 * @return {object} exports
 */
function loadSite(rel) {
  const src = readFileSync(join(REPO, rel), "utf8");
  const js = ts.transpileModule(src, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const mod = {exports: {}};
  const req = (id) => {
    throw new Error(`${rel} が知らないものを読む: ${id}`);
  };
  new Function("require", "module", "exports", js)(req, mod, mod.exports);
  return mod.exports;
}
const APPS = loadSite("site/content/apps.ts");
/**
 * 遊ぶ人の売店の画面（`screens/place/Store4.tsx`）の字。検証用の画面（`ShopBench.tsx`）ではなく、遊ぶ人が見るほうを見る
 * （2026-12-15。売店を遊ぶ人の画面に替えたあとも、見張りが検証用の画面を読んでいた）。細工 `site/Store4` で字を差し替えられる
 */
const STORE_REL = "site/components/game/v4/screens/place/Store4.tsx";
const STORE = readFileSync(join(REPO, STORE_REL), "utf8");
/**
 * 売店の画面の字に、細工（`site/Store4`）を当てる。当てる字が無ければ見張れない。
 * @param {object} patches 細工
 * @return {string} 字
 */
function storeOf(patches) {
  let src = STORE;
  for (const [from, to] of patches["site/Store4"] ?? []) {
    if (!src.includes(from)) blind(`${STORE_REL} に細工の字が無い: ${from.slice(0, 60)}`);
    src = src.replace(from, to);
  }
  return src;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTSHOPBUFFSHOPBUFF";
const W1 = {island: ISL, landmarks: 1, tripSlots: 3};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;
const APPS3 = ["spelieve", "nanikore", "nanitabeyo"];
/** アプリ → K-19 の鍵（この見張りが仕様 V-D04-2〜V-D04-4 から組む） */
const PRICE_KEY = {spelieve: "spelieve", nanikore: "audioGuide", nanitabeyo: "nanitabeyo"};
/** アプリ → 効く趣味 */
const HOBBY_OF = {spelieve: "travel", nanikore: "photo", nanitabeyo: "gourmet"};

let opN = 0;
const newOp = () => `op-shop-${++opN}`;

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
  return {uid: ME, now: T0, world: W1, seed: 7, op: "", place: "trial", ...over};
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
/** 形を見ただけで断られるか */
const refusedByShape = (env, body) => env.en.parseAct4({op: newOp(), ...body}, env.reg) === null;

/** 取引の頭を通した、その日の書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/**
 * 遊んでいる人の書類。導入クエストは終えた形（コインと経験値の入りを見ない）・その日のデイリーは空・コインは多め。
 * @param {object} env 一式
 * @param {object} o `{open: 開く趣味, coins, c: 文脈, travelLv}`
 * @return {object} 書類
 */
function quiet(env, {open = ["travel", "gourmet", "photo"], coins = 5000, c = ctx(), travelLv = null} = {}) {
  const K = env.K;
  const s = ownAll(env.en.fresh4(c.uid, c.now), c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  s.coins = coins;
  if (travelLv) s.xp = {...s.xp, travel: K["K-51"].cum[travelLv - 1]};
  const out = me(env, s, c);
  out.hobbies = Object.fromEntries(open.map((h) => [h, {at: c.now, by: "level"}]));
  /* 美食家を開いた人の席の料理を、先に決めておく（決めるのは次の読み。断った操作の「書かない」に混ぜない） */
  const set = me(env, out, c);
  set.hobbies = out.hobbies;
  return set;
}
/** 画面に返す形の売店の欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).shop;
const buy = (key, n = 1) => ({type: "shop.buy", key, n});
const use = (app) => ({type: "buff.use", app});
const bagOf = (s, key) => Number(s.bag?.[key]) || 0;
const capLv = (K) => K["K-51"].cap;

/**
 * バフを買って使う。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {string} app アプリ
 * @param {object} c 文脈
 * @return {object} 書類
 */
function buyUse(env, s, app, c = ctx()) {
  const b = act(env, s, buy(`b:${app}`), c);
  need(b.ok, `${app} を買えない（${b.why}）`);
  const u = act(env, b.s, use(app), c);
  need(u.ok, `${app} を使えない（${u.why}）`);
  return u.s;
}

/* ---------------------------------------------------------------- 美食家の1回 */

const gview = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).gourmet;
/** 空いている席の1つ目（飲食店街の順 → 席の番号の順） */
function firstFree(g) {
  for (const st of g.streets) {
    for (const x of st.seats) if (x.free) return {street: st.id, seat: x.seat, dish: x.dish};
  }
  return null;
}
/**
 * 入る → 答える（全部まちがえる・全部正しい）→ 終える。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {string} how `none`・`right`
 * @return {object} `{e, s, where, dined}`
 */
function meal(env, s, c, how = "none") {
  const w = firstFree(gview(env, s, c));
  need(w, "空いている席が無い");
  const e = act(env, s, {type: "gourmet.enter", street: w.street, seat: w.seat}, c);
  need(e.ok && !e.got.entered.resumed, `入れない（${e.why}）`);
  let cur = e.s;
  const qs = cur.play.gourmet.plan.qs;
  for (let i = 0; i < qs.length; i++) {
    const picked = how === "right" ? qs[i].opts.flatMap((o, j) => (o.ok ? [j] : [])) : [];
    const r = act(env, cur, {type: "gourmet.answer", i, picked}, c);
    need(r.ok, `問い ${i} に答えられない（${r.why}）`);
    cur = r.s;
  }
  const f = act(env, cur, {type: "gourmet.finish"}, c);
  need(f.ok, `終えられない（${f.why}）`);
  return {e, s: f.s, where: w, dined: f.got.dined, entered: e.s};
}
/** 席が戻るまでの時間（K-15 から、この見張りが組む） */
const seatMs = (K) => K["K-15"].recoverMin * MIN;

/* ---------------------------------------------------------------- 口 */

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @return {object} `{call, clock}`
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

/* ---------------- アプリのバフ（9章 V-D04） ---------------- */

add("BF-1 バフはあやとの3つのアプリ（apps.ts の slug）で、売店で K-19 のコインで買う。名前と紹介は画面が apps.ts から引き、字を書き写さない（V-D04-1）", (env) => {
  const K = env.K;
  const {bf} = env;
  need(same([...bf.BUFF_APPS4], APPS3), `バフのアプリが3つのアプリと違う: ${bf.BUFF_APPS4}`);
  for (const app of APPS3) {
    const a = APPS.appBySlug(app);
    need(a && a.name && a.tagline, `${app} が site/content/apps.ts に無い`);
    need(APPS.ALL_APPS.some((x) => x.slug === app), `${app} があやとの作ったアプリの一覧に無い`);
    /* 画面は名前を apps.ts から引く（字を書き写すと、アプリの名前を直した日にずれる） */
    need(!env.store.includes(a.name), `売店の画面が「${a.name}」を書き写している`);
  }
  need(/from "@\/content\/apps"/.test(env.store), "売店の画面が apps.ts を読まない");
  let s = quiet(env);
  const v = view(env, s);
  need(same(v.buffs.map((b) => b.app), APPS3), "売店に並ぶバフが3つのアプリと違う");
  for (const app of APPS3) {
    const price = K["K-19"][PRICE_KEY[app]];
    need(v.buffs.find((b) => b.app === app).price === price, `${app} の値段が K-19 と違う`);
    const before = s.coins;
    const r = act(env, s, buy(`b:${app}`));
    need(r.ok && r.got.bought.coins === price && r.s.coins === before - price, `${app} を K-19 の ${price} で買えない`);
    need(bagOf(r.s, `b:${app}`) === 1 && env.cat.knownBagKey4(`b:${app}`), `${app} の品が持ち物（b:）に入らない・読めない鍵になる`);
    s = r.s;
  }
  return true;
});

add("BF-2 スペリーブは使ったあとに出発する旅1回に付き、珍品の当たりの確率を K-20 倍にする。珍品の残っていない都市への旅には付かず次まで残り、付いた旅を受け取るまで効く（V-D04-2）", (env) => {
  const K = env.K;
  const {tr, seed: sd, bf} = env;
  const mult = K["K-20"].spelieveRareMult;
  const c = ctx();
  let s = buyUse(env, quiet(env, {travelLv: capLv(K)}), "spelieve", c);
  need(same(s.buffs.spelieve, {at: T0, left: 1, trip: null}), `使ったスペリーブの形が違う: ${JSON.stringify(s.buffs.spelieve)}`);
  /* ティラナの珍品を全部持っている → 付かない */
  s.rares = Object.fromEntries(tr.findCity("tirana").rares.map((x) => [x, 1]));
  let r = act(env, s, {type: "trip.go", city: "tirana", ride: "walk"}, c);
  need(r.ok && r.s.trips["trip-1"].buff === null && same(r.s.buffs.spelieve, {at: T0, left: 1, trip: null}),
    "珍品を全部持っている都市への旅にスペリーブが付いた");
  /* 2本目も、珍品の残っていない都市（ブカレスト。都市の表の珍品を全部持たせる）には付かず、次まで残る。
     どの都市にも珍品が在る（V-C02-3・#1798）ので「珍品の無い都市」は作らず、全部持っている形で見る */
  const bucharest = tr.CITIES4.find((x) => x.id === "bucharest");
  need(bucharest && bucharest.rares.length > 0, "見本の前提が崩れた（ブカレストに珍品が無い）");
  r.s.rares = {...r.s.rares, ...Object.fromEntries(bucharest.rares.map((x) => [x, 1]))};
  r = act(env, r.s, {type: "trip.go", city: "bucharest", ride: "walk"}, c);
  need(r.ok && r.s.trips["trip-2"].buff === null && same(r.s.buffs.spelieve, {at: T0, left: 1, trip: null}),
    "珍品を全部持っている2つ目の都市への旅にスペリーブが付いた");
  /* 珍品の残っている都市（スコピエ）の旅に付く */
  r = act(env, r.s, {type: "trip.go", city: "skopje", ride: "flix"}, c);
  need(r.ok && r.s.trips["trip-3"].buff === "spelieve" && same(r.s.buffs.spelieve, {at: T0, left: 0, trip: "trip-3"}),
    "珍品の残っている都市への旅にスペリーブが付かない");
  s = r.s;
  /* 別の旅を受け取っても切れない。付いた旅を受け取ったら終わる */
  const later = ctx({now: T0 + K["K-21"].flix * MIN});
  r = act(env, s, {type: "trip.take", slot: "trip-1"}, later);
  need(r.ok && r.s.buffs.spelieve?.trip === "trip-3", "付いていない旅を受け取ったら、スペリーブが切れた");
  r = act(env, r.s, {type: "trip.take", slot: "trip-3"}, later);
  need(r.ok && !r.s.buffs.spelieve, "付いた旅を受け取っても、スペリーブが残った");
  /* 当たりの確率: 同じ種で、付いていない旅は外れ・付いた旅は当たる（引きが K-24 と K-24 × K-20 のあいだ） */
  const p = K["K-24"].flix;
  let seed = 0;
  for (let x = 1; x < 20000 && !seed; x++) {
    const roll = tr.rareRoll4("skopje", sd.seedOf(`deck:skopje:${x}`), 0);
    if (roll >= p && roll < p * mult) seed = x;
  }
  need(seed, "見本の前提が崩れた（境の引きが見つからない）");
  const cs = ctx({seed});
  const plain = act(env, quiet(env, {travelLv: capLv(K), c: cs}), {type: "trip.go", city: "skopje", ride: "flix"}, cs);
  const boosted = act(env, buyUse(env, quiet(env, {travelLv: capLv(K), c: cs}), "spelieve", cs),
    {type: "trip.go", city: "skopje", ride: "flix"}, cs);
  need(plain.ok && plain.s.trips["trip-1"].hit === false, "見本の前提が崩れた（付いていない旅が当たった）");
  need(boosted.ok && boosted.s.trips["trip-1"].hit === true, `スペリーブの付いた旅が、確率 ${p} × ${mult} で当たらない`);
  need(bf.rareMult(true) === mult && bf.rareMult(false) === 1, "確率の倍率が K-20 と違う");
  return true;
});

add("BF-3 なにこれオーディオガイドは名所写真家のバフで、使うと K-20 回の撮影の機会のぶん減らない。残りの回数が書類に残り、段7は1行（spendBuff）で読める（V-D04-3）", (env) => {
  const K = env.K;
  const {bf} = env;
  const uses = K["K-20"].audioGuideUses;
  let s = buyUse(env, quiet(env), "nanikore");
  need(same(s.buffs.nanikore, {at: T0, left: uses, trip: null}), `使ったオーディオガイドの形が違う: ${JSON.stringify(s.buffs.nanikore)}`);
  need(bf.audioGuideLeft(s) === uses, "残りの回数を読めない");
  need(view(env, s).buffs.find((b) => b.app === "nanikore").active?.left === uses, "画面に残りの回数が出ない");
  /* 撮影の機会を使うたびに1つ減り、使い切ったら消える */
  for (let i = 1; i <= uses; i++) {
    need(bf.spendBuff(s, "nanikore") === true, `${i} 回目で効かない`);
    need(bf.audioGuideLeft(s) === uses - i, `${i} 回目のあとの残りが違う`);
  }
  need(!s.buffs.nanikore && bf.spendBuff(s, "nanikore") === false, "使い切ったあとも効く・書類に残る");
  /* 名所写真家が開いていなければ買えない・使えない */
  const shut = quiet(env, {open: ["travel", "gourmet"]});
  const b = act(env, shut, buy("b:nanikore"));
  need(!b.ok && b.why === "locked" && !b.write, `名所写真家が開いていないのに買えた（${b.why}）`);
  return true;
});

add("BF-4 なに食べよは美食家のバフで、K-20 回の入店のぶん、使った席がすぐ次の店で埋まる（戻った時刻で引き直す）。使い切ったら席はふつうに K-15 のあいだ準備中になる（V-D04-4）", (env) => {
  const K = env.K;
  const {go} = env;
  const uses = K["K-20"].nanitabeyoUses;
  let s = buyUse(env, quiet(env), "nanitabeyo");
  need(s.buffs.nanitabeyo?.left === uses, "使ったなに食べよの回数が K-20 と違う");
  const lv = go.gourmetLevel(s);
  for (let i = 0; i <= uses; i++) {
    const now = T0 + (i + 1) * MIN;
    const c = ctx({now});
    const m = meal(env, s, c);
    const st = go.STREETS4.find((x) => x.id === m.where.street);
    const used = m.entered.local[ISL].seats[m.where.street][m.where.seat];
    const seat = gview(env, m.s, c).streets.find((x) => x.id === m.where.street).seats[m.where.seat];
    if (i < uses) {
      need(used === now - seatMs(K), `${i + 1} 回目: 席を「戻る時間ぶん前に使った」と書かない`);
      const next = go.streetDishes(ISL, ME, st, m.s.local[ISL].seats[m.where.street], lv, now,
        go.ownedDishes4(m.s), go.freshDishes4(m.s))[m.where.seat];
      need(seat.free && seat.backAt === null && seat.dish?.id === next.id,
        `${i + 1} 回目: 使った席がすぐ次の店で埋まらない`);
      need((m.s.buffs.nanitabeyo?.left ?? 0) === uses - i - 1, `${i + 1} 回目のあとの残りが違う`);
    } else {
      need(!m.entered.buffs.nanitabeyo, "使い切ったのに書類に残る");
      need(used === now && !seat.free && seat.backAt === now + seatMs(K), "使い切ったあとも席がすぐ戻る");
    }
    s = m.s;
  }
  return true;
});

add("BF-5 同じバフは効いているあいだ重ねて使えない（品も減らない）。違う趣味のバフは同時に効き、旅枠が複数でもスペリーブは1度に旅1回。効き目は時間で切れず、口から読み直しても残る（V-D04-5）", async (env) => {
  const K = env.K;
  const c = ctx();
  let s = quiet(env, {travelLv: capLv(K)});
  for (const app of APPS3) {
    const r = act(env, s, buy(`b:${app}`, 2), c);
    need(r.ok, `${app} を2つ買えない`);
    s = r.s;
  }
  for (const app of APPS3) {
    const r = act(env, s, use(app), c);
    need(r.ok, `${app} を使えない（${r.why}）`);
    s = r.s;
  }
  need(APPS3.every((app) => s.buffs[app]), "違う趣味のバフが同時に効かない");
  for (const app of APPS3) {
    const again = act(env, s, use(app), c);
    need(!again.ok && again.why === "active" && !again.write, `${app} を効いているあいだに重ねて使えた`);
    need(bagOf(s, `b:${app}`) === 1, `${app} の品の数が違う`);
  }
  /* 旅枠3つに続けて出しても、スペリーブが付くのは1本だけ */
  for (const city of ["skopje", "sofia", "tirana"]) {
    const r = act(env, s, {type: "trip.go", city, ride: "walk"}, c);
    need(r.ok, `${city} へ出せない（${r.why}）`);
    s = r.s;
  }
  const boarded = Object.values(s.trips).filter((t) => t.buff === "spelieve").length;
  need(boarded === 1, `スペリーブの付いた旅が ${boarded} 本`);
  /* 時間で切れない（30日あとに開き直しても同じ） */
  const late = ctx({now: T0 + 30 * DAY});
  const s30 = me(env, s, late);
  need(same(s30.buffs, s.buffs), "時間が経つと効き目が変わる・切れる");
  /* 使い切れば、また使える */
  while (env.bf.spendBuff(s30, "nanitabeyo"));
  const re = act(env, s30, use("nanitabeyo"), late);
  need(re.ok && re.s.buffs.nanitabeyo?.left === K["K-20"].nanitabeyoUses, "使い切ったあとに、もう一度使えない");
  /* 口を通して: 買って使い、30日あとにログインし直しても残る */
  const f = makeDb();
  const sT = quiet(env, {c: ctx({uid: UID.t})});
  f.docs.set(TR(UID.t), {v: structuredClone(sT), ver: 0});
  const {call, clock} = v4Caller(env, f);
  const b = await call("POST", "/game/v4/act", "Bearer t", {...buy("b:nanitabeyo"), op: newOp()});
  need(b.status === 200 && b.body.ok, `口から買えない（${b.status}・${b.body?.why}）`);
  const u = await call("POST", "/game/v4/act", "Bearer t", {...use("nanitabeyo"), op: newOp()});
  need(u.status === 200 && u.body.ok, `口から使えない（${u.status}・${u.body?.why}）`);
  clock.t = T0 + 30 * DAY;
  const m = await call("GET", "/game/v4/me", "Bearer t");
  const got = m.body?.me?.shop?.buffs?.find((x) => x.app === "nanitabeyo");
  need(m.status === 200 && got?.active?.left === K["K-20"].nanitabeyoUses, "口から読み直すと、効き目が消えている");
  return true;
});

add("BF-6 バフはスタミナを戻さず・星を上げず・開いていないものを開かない。スタミナ 0 でも使え、バフなしでも同じ遊びができる（V-D04-6）", (env) => {
  const K = env.K;
  const {go, st} = env;
  /* スタミナ: 0 のまま使える。操作はスタミナを書かない */
  for (const type of ["shop.buy", "buff.use"]) need(env.reg.ops[type].stamina === undefined, `${type} がスタミナを書く`);
  let s = quiet(env, {travelLv: capLv(K)});
  s.stamina = {v: 0, at: T0};
  for (const app of APPS3) {
    s = buyUse(env, s, app);
    need(st.staminaNow(s, T0) === 0, `${app} を使ってスタミナが動いた`);
  }
  /* 星: なに食べよが効いていても、同じ答えなら同じ星（全部まちがえて星1） */
  const c = ctx({now: T0 + H});
  const plain = meal(env, quiet(env), c, "none");
  const withBuff = meal(env, buyUse(env, quiet(env), "nanitabeyo"), c, "none");
  need(withBuff.e.s.buffs.nanitabeyo, "見本の前提が崩れた（終えるときにバフが効いていない）");
  need(withBuff.dined.star === plain.dined.star && withBuff.dined.star === go.quizStar4(0, withBuff.dined.max, go.gourmetLevel(withBuff.s)),
    `なに食べよで星が変わった（${plain.dined.star} → ${withBuff.dined.star}）`);
  /* 開かない: 名所写真家が開いていなければ、持っていても使えず、趣味も開かない */
  const shut = quiet(env, {open: ["travel", "gourmet"]});
  shut.bag = {...shut.bag, "b:nanikore": 1};
  const u = act(env, shut, use("nanikore"));
  need(!u.ok && u.why === "locked" && !u.write, `開いていない趣味のバフを使えた（${u.why}）`);
  /* スペリーブがあっても、開いていない都市・乗り物には出せない */
  const low = buyUse(env, quiet(env, {travelLv: 1}), "spelieve");
  const far = env.tr.CITIES4.findIndex((x, i) => env.tr.cityLevel(i) > 1);
  const g = act(env, low, {type: "trip.go", city: env.tr.CITIES4[far].id, ride: "walk"});
  need(!g.ok && g.why === "level", "スペリーブで、開いていない都市に出せた");
  /* なに食べよで引き直した席にも、習熟度で出会える料理だけが出る */
  let sg = buyUse(env, quiet(env), "nanitabeyo");
  const lv = go.gourmetLevel(sg);
  for (let i = 0; i < K["K-20"].nanitabeyoUses; i++) {
    const m = meal(env, sg, ctx({now: T0 + (i + 1) * 7 * MIN}));
    sg = m.s;
    for (const street of gview(env, sg, ctx({now: T0 + (i + 1) * 7 * MIN})).streets) {
      const pool = go.poolOf(go.STREETS4.find((x) => x.id === street.id), lv).map((p) => p.d.id);
      for (const x of street.seats) need(!x.dish || pool.includes(x.dish.id), `習熟度で出会えない料理（${x.dish?.id}）が出た`);
    }
  }
  return true;
});

add("BF-7 クッキング・ペット・基本採集のバフは置かない。3つのアプリは旅歩き・美食家・名所写真家に1つずつ（V-D04-7）", (env) => {
  const {bf} = env;
  const hobbies = bf.BUFFS4.map((b) => b.hobby);
  need(same([...hobbies].sort(), ["gourmet", "photo", "travel"]), `バフの趣味が違う: ${hobbies}`);
  for (const b of bf.BUFFS4) need(HOBBY_OF[b.app] === b.hobby, `${b.app} の趣味が違う（${b.hobby}）`);
  need(view(env, quiet(env)).buffs.length === 3, "売店に並ぶバフが3つでない");
  for (const app of ["cook", "pet", "gather", "kitchen"]) {
    need(refusedByShape(env, use(app)) && refusedByShape(env, buy(`b:${app}`)), `${app} のバフを受けた`);
  }
  /* 効き目の口（spendBuff・boardTrip）を読むのは、旅歩きと美食家だけ（名所写真家は段7） */
  for (const name of ["cook", "gather", "stamina", "parts/cook", "parts/gather", "play"]) {
    const src = readFileSync(join(LIB, `game/v4/${name}.js`), "utf8");
    need(!/buff_1\./.test(src), `${name} がバフの効き目を読む`);
  }
  return true;
});

/* ---------------- 売店（19章 V-B07） ---------------- */

add("SH-1 売店は食材とアプリのバフを売り、食材・料理・動画素材を買い取る（珍品は SH-5）。買うとコインは出ていくだけで、生まれない（V-B07-1・V-B05-1・V-B04-2）", (env) => {
  const K = env.K;
  const {ga, ck, go} = env;
  const basic = [...ga.GATHER_FOODS.pick, ...ga.GATHER_FOODS.shake].map((x) => x.food);
  let s = quiet(env, {coins: 10_000});
  const v = view(env, s);
  need(same(v.foods.map((f) => f.food).sort(), [...new Set(basic)].sort()), "売店に並ぶ食材が基本の食材と違う");
  need(v.foods.every((f) => f.price === K["K-57"].sale.basic), "食材の値段が K-57 の販売値と違う");
  need(K["K-57"].saleCapPerDay === undefined && K["K-57"].buybackCapPerDay === undefined, "K-57 に1日の上限が残っている（決定の記録 0106 の続き）");
  let n = 0;
  for (const f of v.foods) {
    const before = s.coins;
    const r = act(env, s, buy(f.key, 2));
    need(r.ok && r.s.coins === before - 2 * K["K-57"].sale.basic && bagOf(r.s, f.key) === bagOf(s, f.key) + 2,
      `${f.food} を2つ買えない・コインが販売値ぶん減らない`);
    n += 2;
    need(view(env, r.s).bought.n === n, "その日に買った数を数えない");
    need(!r.got.progress, "売店で買って、コインや経験値が入った");
    s = r.s;
  }
  /* 売る: 食材・料理・動画素材 */
  const dish = ck.RECIPES4[0];
  const vdish = go.STREETS4.length && Object.keys(go.RARITY4)[0];
  const vkey = `v:${vdish}:3`;
  const rar = go.RARITY4[vdish];
  const vval = Math.round(Math.round(K["K-45"].base.video * K["K-54"][2] * K["K-45"].rarityMult[rar]) * K["K-46"].directShare);
  const seller = env.en.fresh4(ME, T0);
  seller.bag = {"m:flour": 1, [`d:${dish.id}:2`]: 1, [vkey]: 2};
  for (const [key, coins] of [["m:flour", K["K-57"].buyback.basic], [`d:${dish.id}:2`, null], [vkey, vval]]) {
    const before = Number(seller.coins) || 0;
    const r = act(env, seller, {type: "shop.sell", key, n: 1});
    need(r.ok && (coins === null || r.got.sold.coins === coins) && r.s.coins === before + r.got.sold.coins,
      `${key} を売店に売れない（${r.why}・${r.got?.sold?.coins}／${coins}）`);
    Object.assign(seller, r.s);
  }
  need((seller.intro.seen?.sellMedia ?? 0) >= 1, "動画素材を売っても「素材を売店で売る」を数えない");
  need(view(env, seller).media.length === 1 && view(env, seller).media[0].value === vval, "売れる動画素材を画面に出さない");
  return true;
});

add("SH-2 動画素材は売店で安く直接売れ、編集に回したほうが高い: 買い取り値は 編集の報酬（K-45 × K-54 × 希少度）× K-46 で、全部の外食×全星で報酬より安い（V-B07-2）", (env) => {
  const K = env.K;
  const {sh, go} = env;
  const k = KSRC.cloneK();
  need(K["K-46"].directShare > 0 && K["K-46"].directShare < 1, "K-46 が 0 と 1 のあいだにない");
  let n = 0;
  for (const dish of Object.keys(go.RARITY4)) {
    const rar = go.RARITY4[dish];
    for (let star = 1; star <= K["K-53"]; star++) {
      const edit = Math.round(K["K-45"].base.video * K["K-54"][star - 1] * K["K-45"].rarityMult[rar]);
      const direct = sh.mediaPrice(`v:${dish}:${star}`);
      need(direct === Math.round(edit * K["K-46"].directShare), `${dish} 星${star}: 買い取り値が K-45 × K-46 と違う（${direct}）`);
      need(direct === SIM.directSale(k, "video", star, rar), `${dish} 星${star}: 買い取り値が試算の directSale と違う`);
      need(direct > 0 && direct < edit, `${dish} 星${star}: 編集に回したほうが高くならない（${direct} / ${edit}）`);
      n += 1;
    }
  }
  need(n >= 10, "見本の前提が崩れた");
  return true;
});

add("SH-3 売店で買った食材で作って売るだけでは儲からない: 全レシピ×全星で料理の買い取り値 ≦ 材料の販売値。同じ品の買い取り値 ≦ 販売値、市場のいちばん低い段 ≧ 買い取り値。1日に何個でも買える（V-B07-3・V-B09-3）", (env) => {
  const K = env.K;
  const {ck, sh, pc} = env;
  /* 同じ品の買い取り値は販売値を超えない */
  for (const f of sh.saleFoods4()) {
    need(pc.sellPrice(`m:${f}`) <= sh.salePrice(`m:${f}`), `${f}: 買い取り値が販売値を超える`);
  }
  /* 全レシピ × 全星 */
  let closed = 0;
  let needsTrip = 0;
  for (const r of ck.RECIPES4) {
    const fromShop = Object.keys(r.uses).every((f) => sh.salePrice(`m:${f}`) !== null);
    for (let star = 1; star <= K["K-53"]; star++) {
      if (!fromShop) {
        needsTrip += 1;
        continue;
      }
      const cost = Object.entries(r.uses).reduce((a, [f, n]) => a + n * sh.salePrice(`m:${f}`), 0);
      const value = pc.sellPrice(`d:${r.id}:${star}`);
      need(value <= cost, `${r.id} 星${star}: 売店で買った材料 ${cost} から ${value} の料理になる（儲かる輪）`);
      closed += 1;
    }
  }
  need(closed > 0 && needsTrip > 0, `見本の前提が崩れた（売店の材料だけのレシピ ${closed}・旅の素材が要るレシピ ${needsTrip}）`);
  /* 市場のいちばん低い段は、売店の買い取り値を下回らない（K-58 は買い取り値の倍率） */
  need(Math.min(...K["K-58"].tiers) >= 1, "市場のいちばん低い段が、売店の買い取り値を下回る");
  /* 1日の上限は無い（決定の記録 0106 の続き。前は1日60個で「今日はおしまい」になった）。輪は値段の差だけで閉じる */
  let s = quiet(env, {coins: 100_000});
  for (let i = 0; i < 10; i++) {
    const r = act(env, s, buy("m:flour", 20));
    need(r.ok, `1日に ${(i + 1) * 20} 個目の食材が買えない（${r.why}）`);
    s = r.s;
  }
  need(s.stall.n === 200, "買った数の記録が合わない");
  return true;
});

add("SH-4 売店は料理・珍品・メディア素材・地域の素材を売らない（買う本文は形で断る）（V-B07-4）", (env) => {
  const K = env.K;
  const {ck, ga, cat, go, sh} = env;
  const basic = new Set([...ga.GATHER_FOODS.pick, ...ga.GATHER_FOODS.shake].map((x) => x.food));
  const keys = [];
  for (const r of ck.RECIPES4) for (let star = 1; star <= K["K-53"]; star++) keys.push(`d:${r.id}:${star}`);
  for (const d of Object.keys(go.RARITY4)) for (let star = 1; star <= K["K-53"]; star++) keys.push(`v:${d}:${star}`);
  for (const r of cat.RARES4) keys.push(`r:${r}`, `m:${r}`);
  const regional = cat.FOODS4.filter((f) => !basic.has(f));
  need(regional.length > 0, "見本の前提が崩れた（地域の素材が無い）");
  for (const f of regional) keys.push(`m:${f}`);
  keys.push("f:rila:1", "m:nothing", "b:nothing", "coins");
  for (const key of keys) {
    need(sh.salePrice(key) === null && refusedByShape(env, buy(key)), `売店が ${key} を売る`);
  }
  need(view(env, quiet(env)).foods.every((f) => basic.has(f.food)), "売店に基本の食材でないものが並ぶ");
  return true;
});

add("SH-5 売店は珍品をどれも同じ値（K-57 の `rare`）で買い取る。前から持っている人も売れ、売れるのは手元に在る数だけで、売っても図鑑と着せ替えは残る。値は料理のいちばん高い買い取り値より高い。画面には手元に在る珍品だけを、名前と値を付けて返す（V-B07-1・V-E04-2・V-C02-4）", (env) => {
  const {K, cat, ck} = env;
  const value = K["K-57"].buyback.rare;
  need(cat.RARES4.length > 0 && Number.isInteger(value) && value > 0, "珍品の値が無い");
  /* 料理のいちばん高い買い取り値を、本当に売って比べる */
  let top = 0;
  for (const r of ck.RECIPES4) {
    const s = quiet(env);
    s.bag[`d:${r.id}:${K["K-53"]}`] = 1;
    top = Math.max(top, act(env, s, {type: "shop.sell", key: `d:${r.id}:${K["K-53"]}`, n: 1}).got.sold.coins);
  }
  need(value > top, `珍品 ${value} が料理の最高 ${top} より高くない`);
  for (const id of cat.RARES4) {
    const key = `r:${id}`;
    const s = quiet(env, {coins: 10});
    /* 前から持っている人の書類（数と図鑑だけ。`bagAt` に珍品の時刻は無い） */
    s.rares = {[id]: 1};
    s.dex = {...s.dex, [key]: T0 - DAY};
    s.wear = {...s.wear, item: key};
    const row = view(env, s).rares;
    need(row.length === 1 && row[0].key === key && row[0].n === 1 && row[0].value === value && row[0].name,
      `${id}: 売店の欄に、名前・値つきで並ばない（${JSON.stringify(row)}）`);
    const many = act(env, s, {type: "shop.sell", key, n: 2});
    need(!many.ok && many.why === "no-item", `${id}: 手元より多く売れた（${many.why}）`);
    const r = act(env, s, {type: "shop.sell", key, n: 1});
    need(r.ok && r.got.sold.coins === value && r.s.coins === 10 + value, `${id}: ${value} で売れない（${r.why}・${r.got?.sold?.coins}）`);
    need(r.s.dex[key] === T0 - DAY && r.s.wear.item === key, `${id}: 売ったら図鑑か着せ替えから消えた`);
    const again = act(env, r.s, {type: "shop.sell", key, n: 1});
    need(!again.ok && again.why === "no-item" && again.s.coins === 10 + value, `${id}: 同じ1つを2度売れた（${again.why}）`);
    need(view(env, r.s).rares.length === 0, `${id}: 売ったあとも、売れる品に並ぶ`);
  }
  const s = quiet(env);
  s.rares = {x: 1};
  s.dex = {...s.dex, "r:gear": T0};
  need(!view(env, s).rares.some((x) => x.key === "r:gear"), "図鑑に在るだけの珍品が、売れる品に並ぶ");
  const no = act(env, s, {type: "shop.sell", key: "r:gear", n: 1});
  need(!no.ok && no.why === "no-item", `図鑑に在るだけの珍品を売れた（${no.why}）`);
  const p = env.en.parseAct4({op: newOp(), type: "shop.sell", key: "r:x", n: 1}, env.reg);
  need(!p || !env.en.act4(s, p.act, p.def, ctx({op: p.act.op}), env.reg).ok, "知らない珍品を売れた");
  return true;
});

add("SH-6 1つしか無い珍品の「売る」を同時に2回押しても、減るのは1つ・入るコインも1回分。同じ押した印の再送は1回と数える（V-E04-2・U-05）", async (env) => {
  const f = makeDb();
  const v = v4Caller(env, f);
  const s = quiet(env, {coins: 0, c: ctx({uid: UID.t})});
  s.rares = {gear: 1};
  s.dex = {...s.dex, "r:gear": T0 - DAY};
  f.docs.set(TR(UID.t), {v: s, ver: 0});
  const value = env.K["K-57"].buyback.rare;
  const sell = (op) => v.call("POST", "/game/v4/act", "Bearer t", {op, type: "shop.sell", key: "r:gear", n: 1});
  const same2 = newOp();
  const rs = await Promise.all([sell(same2), sell(newOp())]);
  const doc = f.docs.get(TR(UID.t)).v;
  const bodies = rs.map((r) => r.body);
  need(bodies.filter((b) => b.ok).length === 1 && bodies.some((b) => b.why === "no-item"), `同時の2回が両方通った・両方断られた（${bodies.map((b) => b.why ?? "ok")}）`);
  need(doc.coins === value && !(doc.rares.gear > 0) && doc.dex["r:gear"] === T0 - DAY, `コインか数が合わない（${doc.coins}・${JSON.stringify(doc.rares)}）`);
  await sell(same2);
  need(f.docs.get(TR(UID.t)).v.coins === value, "同じ押した印の再送で、もう1回売れた");
  return true;
});

/* ---------------- 試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CHECKS = await import(pathToFileURL(join(REPO, "tools/game/v4sim/checks.mjs")).href);

add("SIM-1 なに食べよの式は試算と同じ: 試算の doDine（なに食べよが残っていれば席を使わない）と、乱数の並び300手の入れる・入れないと残り・席の戻る時刻が一致する", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const f15 = k["K-15"].value;
  const cost = k["K-12"].value.dine;
  const uses = k["K-20"].value.nanitabeyoUses;
  const sim = {k, sta: k["K-11"].value, staT: 0, t: 0, seats: new Array(f15.streets * f15.seatsPerStreet).fill(0), nani: 0};
  let s = quiet(env, {coins: 1_000_000});
  const R = SIM.rng(41);
  let entered = 0;
  let buffed = 0;
  for (let i = 0; i < 300; i++) {
    sim.t += Math.floor(R() * 300);
    const now = T0 + sim.t * 1000;
    const c = ctx({now});
    /* 使い切ったら、試算の buyBuffs と同じく買い直して使う */
    if (!s.buffs?.nanitabeyo && i % 50 === 0) {
      s = buyUse(env, s, "nanitabeyo", c);
      sim.nani = uses;
    }
    const g = gview(env, s, c);
    const free = sim.seats.findIndex((x) => x <= sim.t);
    const canSim = SIM.stamina(sim) >= cost && free >= 0;
    const w = firstFree(g);
    const idx = w ? g.streets.findIndex((x) => x.id === w.street) * f15.seatsPerStreet + w.seat : -1;
    need(idx === free, `${i} 手目: 空いている1つ目の席が試算と違う（実装 ${idx} / 試算 ${free}）`);
    if (w) {
      const r = act(env, s, {type: "gourmet.enter", street: w.street, seat: w.seat}, c);
      need(r.ok === canSim, `${i} 手目: 入れるかが試算と違う（実装 ${r.ok}・${r.why} / 試算 ${canSim}）`);
      if (r.ok) {
        let cur = r.s;
        for (let q = 0; q < cur.play.gourmet.plan.qs.length; q++) cur = act(env, cur, {type: "gourmet.answer", i: q, picked: []}, c).s;
        s = act(env, cur, {type: "gourmet.finish"}, c).s;
        entered += 1;
      }
    }
    if (canSim) {
      if (sim.nani > 0) {
        sim.nani -= 1;
        buffed += 1;
      } else {
        sim.seats[free] = sim.t + f15.recoverMin * 60;
      }
      sim.sta = SIM.stamina(sim) - cost;
      sim.staT = sim.t;
    }
    need((s.buffs?.nanitabeyo?.left ?? 0) === sim.nani, `${i} 手目: なに食べよの残りが試算と違う`);
    need(env.st.staminaNow(s, now) === Math.floor(SIM.stamina(sim) + 1e-9), `${i} 手目: 残りのスタミナが試算と違う`);
    const after = gview(env, s, c);
    const backs = after.streets.flatMap((x) => x.seats.map((y) => (y.free ? 0 : (y.backAt - T0) / 1000)));
    const simBacks = sim.seats.map((x) => (x > sim.t ? x : 0));
    need(same(backs, simBacks), `${i} 手目: 席の戻る時刻が試算と違う（実装 [${backs}] / 試算 [${simBacks}]）`);
  }
  need(entered > 20 && buffed > 8 && K["K-12"].dine === cost, `見本の前提が崩れた（入れた ${entered}・バフで入った ${buffed}）`);
  return true;
});

add("SIM-2 スペリーブの式は試算と同じ: 出発の当たりは 引き < K-24 × K-20（試算の rp *= spelieveRareMult）。K-19・K-20 の写しは正本と同じで、バフの買い得の制約 BAL-29 が通る", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const {tr, seed: sd} = env;
  for (const id of ["K-19", "K-20", "K-24"]) need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  const mult = k["K-20"].value.spelieveRareMult;
  let hits = 0;
  for (let seed = 1; seed <= 160; seed++) {
    const c = ctx({seed});
    for (const ride of ["walk", "flix"]) {
      const s = buyUse(env, quiet(env, {travelLv: capLv(K), c}), "spelieve", c);
      const r = act(env, s, {type: "trip.go", city: "skopje", ride}, c);
      need(r.ok, `種${seed} ${ride}: 出せない`);
      const roll = tr.rareRoll4("skopje", sd.seedOf(`deck:skopje:${seed}`), 0);
      const rp = k["K-24"].value[ride] * mult;
      need(r.s.trips["trip-1"].hit === roll < rp, `種${seed} ${ride}: 当たりが試算の式と違う（引き ${roll.toFixed(4)}・確率 ${rp}）`);
      if (r.s.trips["trip-1"].hit) hits += 1;
    }
  }
  need(hits > 20, `見本の前提が崩れた（当たり ${hits}）`);
  const bal = CHECKS.CHECKS.find((x) => x.id === "BAL-29");
  const got = bal.measure(CHECKS.makeCtx(k));
  need(got.ok, `BAL-29 が通らない（${got.value}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "bf-price": {why: "オーディオガイドの値段を、スペリーブの K-19 で読む",
    patches: B("game/v4/buff", "{ app: \"nanikore\", hobby: \"photo\", price: \"audioGuide\", on: \"shot\" },",
      "{ app: \"nanikore\", hobby: \"photo\", price: \"spelieve\", on: \"shot\" },"),
    red: ["BF-1"]},
  "bf-norare": {why: "珍品の残っていない都市への旅にも、スペリーブを付ける",
    patches: B("game/v4/travel", "const boarded = left.length > 0 && (0, buff_1.boardTrip)(s, slot);",
      "const boarded = (0, buff_1.boardTrip)(s, slot);"),
    red: ["BF-2"]},
  "bf-mult": {why: "スペリーブの付いた旅でも、珍品の確率を上げない",
    patches: B("game/v4/buff", "return boarded ? Number(k_gen_1.K[\"K-20\"].spelieveRareMult) : 1;", "return 1;"),
    red: ["BF-2", "SIM-2"]},
  "bf-land": {why: "付いた旅を受け取っても、スペリーブを消さない",
    patches: B("game/v4/travel", "    (0, buff_1.landTrip)(s, slot);\n", ""),
    red: ["BF-2"]},
  "bf-twotrips": {why: "スペリーブを、付いた旅のあとに出す旅にも付ける",
    patches: B("game/v4/buff", "if (!b || b.trip !== null || b.left < 1)\n        return false;\n    s.buffs = Object.assign(Object.assign({}, s.buffs), { spelieve:",
      "if (!b)\n        return false;\n    s.buffs = Object.assign(Object.assign({}, s.buffs), { spelieve:"),
    red: ["BF-5"]},
  "bf-audio": {why: "オーディオガイドの回数を、なに食べよの K-20 で読む",
    patches: B("game/v4/buff", "if (app === \"nanikore\")\n        return u.audioGuideUses;", "if (app === \"nanikore\")\n        return u.nanitabeyoUses;"),
    red: ["BF-3"]},
  "bf-seat": {why: "なに食べよで使った席を、すぐ戻さない（回数だけ減らす）",
    patches: B("game/v4/gourmet", "? now - seatMs() : now;", "? now : now;"),
    red: ["BF-4", "SIM-1"]},
  "bf-stack": {why: "効いているあいだも、同じバフを重ねて使える（回数を足し直す）",
    patches: B("game/v4/buff", "if (activeBuff(s, app))\n        return { why: \"active\" };", ""),
    red: ["BF-5"]},
  "bf-expire": {why: "バフを、使ってから1日で切らす",
    patches: B("game/v4/buff", "const b = (0, shape_1.isObj)(s.buffs) ? s.buffs[app] : undefined;",
      "const b = (0, shape_1.isObj)(s.buffs) && !(s.updatedAt - Number((s.buffs[app] || {}).at) > 86400000) ? s.buffs[app] : undefined;"),
    red: ["BF-5"]},
  "bf-stamina": {why: "バフを使うと、スタミナを上限まで戻す",
    patches: B("game/v4/shop", "const r = (0, buff_1.startBuff)(s, app, now);",
      "s.stamina = { v: 100, at: now }; const r = (0, buff_1.startBuff)(s, app, now);"),
    red: ["BF-6", "SIM-1"]},
  "bf-star": {why: "なに食べよが効いているあいだ、星を1つ上げる",
    patches: B("game/v4/gourmet", "const star = quizStar4(pts, max, plan.lv);",
      "const star = Math.min(5, quizStar4(pts, max, plan.lv) + (s.buffs && s.buffs.nanitabeyo ? 1 : 0));"),
    red: ["BF-6"]},
  "bf-open": {why: "効く趣味が開いていなくても、バフを使える",
    patches: B("game/v4/shop", "if (!((_a = s.hobbies) === null || _a === void 0 ? void 0 : _a[def.hobby]))\n        return { why: \"locked\" };\n    const key",
      "const key"),
    red: ["BF-6"]},
  "bf-screen": {why: "売店の画面が、アプリの名前を apps.ts から引かずに書き写す",
    patches: {"site/Store4": [["import { appBySlug } from \"@/content/apps\";",
      "const appBySlug = (slug: string) => ({ slug, name: \"スペリーブ\", logo: null as string | null });"]]},
    red: ["BF-1"]},
  "bf-cook": {why: "クッキングのバフを足す",
    patches: B("game/v4/buff", "{ app: \"nanitabeyo\", hobby: \"gourmet\", price: \"nanitabeyo\", on: \"seat\" },\n];",
      "{ app: \"nanitabeyo\", hobby: \"gourmet\", price: \"nanitabeyo\", on: \"seat\" },\n    { app: \"kitchen\", hobby: \"cook\", price: \"nanitabeyo\", on: \"seat\" },\n];"),
    red: ["BF-1", "BF-7"]},
  "sh-media": {why: "動画素材を売店で買い取らない",
    patches: B("game/v4/parts/cook", "if (isMediaKey(key))\n        return (0, shop_1.mediaPrice)(key);\n", ""),
    red: ["SH-1"]},
  "sh-rare": {why: "珍品を売店で買い取らない（前の形）",
    patches: B("game/v4/parts/cook", "(0, catalog_1.isRare)(key.slice(2)) ? k_gen_1.K[\"K-57\"].buyback.rare : null", "null"),
    red: ["SH-5", "SH-6"]},
  "sh-rarekeep": {why: "珍品を売っても、手元の数を減らさない（何度でも売れる）",
    patches: B("game/v4/bag", "if (rare)\n        s.rares = box;", "if (rare)\n        void box;"),
    red: ["SH-5", "SH-6"]},
  "sh-raredex": {why: "珍品を売ったら、図鑑からも消す",
    patches: B("game/v4/bag", "if (rare)\n        s.rares = box;", "if (rare) {\n        s.rares = box;\n        const { [key]: _x, ...d } = s.dex;\n        s.dex = d;\n    }"),
    red: ["SH-5", "SH-6"]},
  "sh-rarecheap": {why: "珍品を、メディア素材と同じ小数の割合の値で買い取る（料理より安い）",
    patches: B("game/v4/k.gen", "\"rare\": 280", "\"rare\": 80"),
    red: ["SH-5"]},
  "sh-charge": {why: "食材を買っても、コインを取らない（売店でコインが生まれる）",
    patches: B("game/v4/shop", "s.coins = (Number(s.coins) || 0) - coins;\n    (0, bag_1.addItem4)", "(0, bag_1.addItem4)"),
    red: ["BF-1", "SH-1"]},
  "sh-share": {why: "動画素材の買い取りを、編集の報酬と同じにする（K-46 を掛けない）",
    patches: B("game/v4/shop", "return Math.round(editReward4(v.kind, v.star, v.rarity) *\n        k_gen_1.K[\"K-46\"].directShare);",
      "return Math.round(editReward4(v.kind, v.star, v.rarity));"),
    red: ["SH-1", "SH-2"]},
  "sh-loop": {why: "基本の食材の販売値を、料理にして売ると儲かる値まで下げる（K-57 を読まず 5 に）",
    patches: B("game/v4/shop", "return typeof p === \"number\" && p > 0 ? p : null;", "return typeof p === \"number\" && p > 0 ? 5 : null;"),
    red: ["SH-1", "SH-3"]},
  "sh-cap": {why: "直す前: 売店で買う食材を、1日60個で止める",
    patches: B("game/v4/shop", "const used = boughtToday(s, now);", "const used = boughtToday(s, now); if (!app && used + n > 60) return { why: \"limit\" };"),
    red: ["SH-3"]},
  "sh-regional": {why: "地域の素材も、基本の食材の販売値で売る",
    patches: B("game/v4/shop", "const p = sale[(0, cook_1.foodClass)(food)];", "const p = sale.basic;"),
    red: ["SH-1", "SH-3", "SH-4"]},
  "sh-dish": {why: "売店で料理も売る",
    patches: B("game/v4/shop", "if (key.startsWith(\"m:\"))\n        return foodSalePrice(key.slice(2));",
      "if (key.startsWith(\"d:\"))\n        return 40;\n    if (key.startsWith(\"m:\"))\n        return foodSalePrice(key.slice(2));"),
    red: ["SH-4"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`BF-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 のアプリのバフ3つと売店（段11）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
