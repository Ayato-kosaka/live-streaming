/**
 * **島のくらし Ver.4 の図鑑と着せ替え・あやと島カードとの統合が、仕様（`docs/island-game-v4.md` 17章
 * V-E03-1〜V-E03-6・V-A01-1・V-A02-1〜V-A02-4・V-A03-1・V-E05-1・V-E06-1・V-E07-1・V-F04-1、
 * 22章 V-H03-1〜V-H03-6、K-55）どおりか。**（段10。#1771）
 *
 *     node functions/selftest/game_v4_book_selftest.mjs
 *     BREAK=bk-best node functions/selftest/game_v4_book_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を回す（受け口 `act4` と、口 `/game/v4/*` は偽の Firestore で）。本番にも
 * 資格情報にも触らない。期待する値は、この見張りが仕様の表（移行の文書 表1-5）・K・一覧・`streams/` の
 * 議事録のファイル名から別に組む（受け口の関数の答えを写さない）。
 *
 * 足の頭: BK（図鑑）・WR（着せ替え）・CD（あやと島カードとの統合）。どの足にも、守りを1本外すと
 * 赤くなる対照（`BREAK=`）が1本以上ある（`docs/island-standards.md` §15）。字だけを見る足
 * （書き込みの場所・カードの置き場の名前）は、細工を当てた `lib/` の字を読む（`textOf`）。
 */

import {existsSync, readFileSync, readdirSync} from "node:fs";
import {dirname, join, relative, resolve} from "node:path";
import {
  EATS,
  CHANNELS,
  LIB,
  REPO,
  UID,
  blind,
  build,
  caller,
  fixedCrypto,
  load,
  makeDb,
  nextEat,
  runAll,
  ownAll,
} from "./game_harness.mjs";
import {must, readArray} from "../../tools/sprites/tsread.mjs";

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

/** `lib/game/v4/` の全部の `.js`（在庫の写しを除く。`game/v4/parts/cook` などの名前） */
const V4 = (() => {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, {withFileTypes: true})) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".js")) out.push(relative(LIB, p).replace(/\.js$/, ""));
    }
  };
  walk(join(LIB, "game/v4"));
  return out.filter((n) => n !== STOCK).sort();
})();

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
  /** 細工を当てた `lib/` の字（字だけを見る足が読む） */
  const textOf = (name) => {
    let src = readFileSync(join(LIB, `${name}.js`), "utf8");
    for (const [from, to] of patches[name] ?? []) src = src.split(from).join(to);
    return src;
  };
  const env = {
    patches,
    holder,
    qg,
    textOf,
    K: one("game/v4/k.gen").K,
    rules: one("game/rules.gen"),
    day: one("game/v4/day"),
    book: one("game/v4/book"),
    bv: one("game/v4/bookview"),
    ck: one("game/v4/cook"),
    go: one("game/v4/gourmet"),
    c4: one("game/v4/content4"),
    tr: one("game/v4/travel"),
    ph: one("game/v4/photo"),
    sh: one("game/v4/shop"),
    sf: one("game/v4/shelf"),
    pet: one("game/v4/pet"),
    al: one("game/v4/alert4"),
    it: one("game/v4/items"),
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
const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTBOOKBOOKBOOKBOOK";
/** 名所が8つ建った島（名所写真家が撮れる） */
const W8 = {island: ISL, landmarks: 8, tripSlots: 1, eats: EATS};
/** 見本の料理（ペットのご飯にもなる1品）。最初のレシピ（K-66）とは限らないので、作る前にレシピを持たせる（#1817 で最初のレシピが替わった） */
const STARTER = "hottarakashi-bread";
const SLOT = "trip-1";

let opN = 0;
const newOp = () => `op-book-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => JSON.parse(JSON.stringify(v));

/**
 * 操作の文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: ME, now: T0, world: W8, seed: 7, op: "", place: "trial", ...over};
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
  if (!p) return {ok: false, why: "bad-request", s: raw};
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}
/** 画面に返す形 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg);

/**
 * 遊んでいる人の書類（導入クエストを終えた形・その日のデイリーは空・旅歩きとクッキングと美食家と
 * 名所写真家が開いている・名所写真家は Lv6〈星の上限を上げる〉）。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @return {object} 書類
 */
function life(env, c = ctx()) {
  const K = env.K;
  const s = ownAll(env.en.fresh4(c.uid, c.now, ISL), c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  const evs = K["K-77"].map((x) => x.ev);
  s.intro = {done: Object.fromEntries(evs.map((ev) => [ev, c.now])), seen: {}};
  s.hobbies = Object.fromEntries(["travel", "cook", "gourmet", "photo"]
    .map((h) => [h, {at: c.now, by: "level"}]));
  s.xp = {...s.xp, photo: K["K-51"].cum[5]};
  s.coins = 5000;
  return env.en.me4(s, c, env.reg).s;
}

/* ---------------------------------------------------------------- 遊びを終える手前まで */

/**
 * クッキング: 見本の料理をコンロ1で始め、合図を全部ちょうどで押した、終える手前。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @return {object} `{s, c, body}`（終える操作の本文と、その文脈）
 */
function cookBefore(env, s, c) {
  const r = env.ck.recipe4(STARTER);
  const s0 = clone(s);
  s0.recipes = [...new Set([...(s0.recipes ?? []), STARTER])];
  for (const [f, k] of Object.entries(r.uses)) s0.bag[`m:${f}`] = (s0.bag[`m:${f}`] ?? 0) + k;
  const start = act(env, s0, {type: "cook.start", stove: 1, recipe: STARTER}, c);
  need(start.ok, `調理を始められない（${start.why}）`);
  let cur = start.s;
  let p = start.got.cook.play;
  let now = c.now;
  for (let guard = 0; guard < 40 && !p.done && p.next; guard++) {
    const i = p.next.i;
    now += Math.max(0, p.next.at - p.clock);
    const sh = act(env, cur, {type: "cook.show", stove: 1, i}, {...c, now});
    need(sh.ok, `合図 ${i} を出せない（${sh.why}）`);
    now += 100;
    const st = act(env, sh.s, {type: "cook.step", stove: 1, i, t: p.next.at}, {...c, now});
    need(st.ok, `合図 ${i} を送れない（${st.why}）`);
    cur = st.s;
    p = st.got.cook.play;
  }
  if (!p.done) now += Math.max(0, p.durMs - p.clock);
  return {s: cur, c: {...c, now}, body: {type: "cook.end", stove: 1}};
}

/**
 * 美食家: 次に開く店に入り、全部正しく答えた、終える手前。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} was 文脈（店が開く時刻まで進めて返す）
 * @param {string} how `right` か `wrong`
 * @return {object} `{s, c, body, dish}`
 */
function gourmetBefore(env, s, was, how = "right") {
  const w = nextEat(env.go, s, was.world, was.now);
  const c = {...was, now: w.now};
  const e = act(env, s, w.body, c);
  need(e.ok, `入れない（${e.why}）`);
  let cur = e.s;
  const qs = cur.play.gourmet.plan.qs;
  for (let i = 0; i < qs.length; i++) {
    const picked = qs[i].opts.flatMap((o, j) => ((how === "right") === !!o.ok ? [j] : []));
    const a = act(env, cur, {type: "gourmet.answer", i, picked}, c);
    need(a.ok, `問い ${i} に答えられない（${a.why}）`);
    cur = a.s;
  }
  return {s: cur, c, body: {type: "gourmet.finish"}, dish: w.dish};
}

/**
 * 名所写真家: 撮影を始め、撮る名所を `lm` にして、3回の判定（星）を `judges` にした、終える手前。
 * 判定の決まりは名所写真家の見張り（`game_v4_photo`）が見る。ここは終えるところから先だけを見る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {string | null} lm 名所（null なら始めたときのまま）
 * @param {number[]} judges 3回の星（外れは 0）
 * @return {object} `{s, c, body, lm}`
 */
function photoBefore(env, s, c, lm = null, judges = [2, 0, 0]) {
  const a = act(env, s, {type: "photo.start"}, c);
  need(a.ok, `撮影を始められない（${a.why}）`);
  const cur = clone(a.s);
  const p = cur.play.photo;
  if (lm) p.plan.lm = lm;
  p.steps = judges.map((j, i) => ({i, input: {t: 1000 * (i + 1)}, judge: j, at: c.now + 1000 * (i + 1)}));
  return {s: cur, c: {...c, now: c.now + 5000}, body: {type: "photo.finish"}, lm: p.plan.lm};
}

/**
 * 旅歩き: ティラナへの旅が帰ってきた、受け取る手前（持ち帰りはその都市の地域の素材2つと、珍品の当たり）。
 * 持ち帰りの決め方は旅歩きの見張り（`game_v4_travel`）が見る。ここは受け取るところから先だけを見る。
 * その都市の珍品は、1つを残して見つけて手元に持っている（残りの1つが、初めてでも2度目でも当たりになる）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @return {object} `{s, c, body}`
 */
function tripBefore(env, s, c) {
  const city = env.c4.CITIES4[0];
  const cur = clone(s);
  cur.trips = {[SLOT]: {city: city.id, ride: "walk", startedAt: c.now - H, endsAt: c.now - 1,
    haul: {items: Object.fromEntries(city.regional.map((f) => [`m:${f}`, 1])), coins: 3},
    rare: null, hit: true, xp: 10, buff: null, old: false}};
  for (const id of city.rares.slice(1)) {
    cur.rares = {...cur.rares, [id]: 1};
    cur.dex = {...cur.dex, [`r:${id}`]: c.now - DAY};
  }
  return {s: cur, c, body: {type: "trip.take", slot: SLOT}};
}

/**
 * 市場: ほかの人が出した品1つを買う手前（決定の記録 0141）。取引の中の書きは市場の見張り（`game_v4_market`）が見る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {string} key 品の鍵
 * @return {object} `{s, c, body}`
 */
function buyBefore(env, s, c, key) {
  const row = {id: "a".repeat(32), data: {island: ISL, seller: "uidOTHERSELLER", key, price: 1, step: 0, qty: 1, left: 1, sold: 0,
    proceeds: 0, createdAt: c.now - H, expiresAt: c.now + H, status: "open", live: true, updatedAt: c.now - H}};
  return {s: clone(s), c: {...c, side: {cands: [row]}}, body: {type: "market.buy", key, qty: 1, maxStep: 0}};
}

/** 市場で買える、手に持つ絵のある4種類の品（持ち物の鍵と、手に持つときの鍵） */
const goods4 = (env) => {
  const lm = env.ph.landmarks4()[0].plot.id;
  const o = env.qg.QUIZ_DISHES4[0].id;
  return [[`d:${STARTER}:3`, `d:${STARTER}`], [`v:${o}:2`, `o:${o}`], [`f:${lm}:2`, `l:${lm}`], ["r:gear", "r:gear"]];
};

/**
 * ペット: 趣味を開き、はじめの子を迎えて、その子の物語の最後の手順（連れて帰る）の手前（決定の記録 0092。
 * 図鑑に載るのは連れて帰ったとき）。迎える決まりはペットの見張り（`game_v4_pet`）が見る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @return {object} `{s, c, body, pet}`
 */
function bringBefore(env, s, c) {
  const cur = clone(s);
  const pet = env.rules.PETS[0].id;
  const S = `pet:${pet}`;
  cur.hobbies = {...cur.hobbies, pet: {at: c.now, by: "level"}};
  const steps = env.it.itemSteps4(S);
  const done = {...(cur.story?.done ?? {})};
  for (const st of steps.slice(0, -1)) done[`${S}:${st}`] = c.now;
  cur.story = {...(cur.story ?? {}), done, items: [...(cur.story?.items ?? []), S]};
  return {s: cur, c, body: {type: "story.step", step: steps[steps.length - 1]}, pet};
}

/**
 * ペットの芸: 迎えた子が、はじめの芸をあと1回の練習で覚える、芸の練習の手前。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @return {object} `{s, c, body}`
 */
function trickBefore(env, s, c) {
  const a = bringBefore(env, s, c);
  const cur = clone(finish(env, a).s);
  const id = a.pet;
  const first = env.c4.PET_TRICKS4[0].id;
  cur.petState[id].tricks = {[first]: env.pet.trickNeed(1) - 1};
  return {s: cur, c, body: {type: "pet.care", pet: id, kind: "trick"}};
}

/** 図鑑を書く操作ごとの、終える手前までの道具（`BOOK_OPS4` の操作に1つずつ） */
const BEFORE = {
  "cook.end": cookBefore,
  "gourmet.finish": gourmetBefore,
  "photo.finish": (env, s, c) => photoBefore(env, s, c),
  "trip.take": tripBefore,
  "story.step": bringBefore,
  "pet.care": trickBefore,
};

/**
 * 図鑑に初めて載っても、趣味の経験値を上乗せしない操作（ペットの芸。移行の文書 表2-15・表2-17 の
 * V-C10-4・K-55。迎えた子は、ほかの部と同じく上乗せする）。
 * 芸は、図鑑に載った芸の次を練習するので、もう載っていた回は次の芸の練習の数が進む（その子の様子
 * `petState` だけが違う。報酬ではない）
 */
const NO_BONUS = new Set(["pet.care"]);
const OWN_STATE = {"pet.care": ["petState"]};

/**
 * 終える操作を通す。
 * @param {object} env 一式
 * @param {object} b `{s, c, body}`
 * @return {object} 結果
 */
function finish(env, b) {
  const r = act(env, b.s, b.body, b.c);
  need(r.ok, `${b.body.type} が通らない（${r.why}）`);
  return r;
}

/** 書類の欄のうち、図鑑・最高品質・経験値・時刻と控えを除いたもの（図鑑の報酬の差を見る） */
const rest = (s) => {
  const o = clone(s);
  for (const k of ["dex", "best", "xp", "ops", "rev", "updatedAt"]) delete o[k];
  return o;
};

/**
 * 図鑑のすべての鍵（まだのものも）。画面は影絵の鍵を返さないので、一覧から別に組む（移行の文書 表1-5）。
 * @param {object} env 一式
 * @return {string[]} 鍵
 */
function allKeys(env) {
  const cities = env.c4.CITIES4;
  const pets = env.rules.PETS.map((p) => p.id);
  return [...new Set([
    ...env.ck.RECIPES4.map((r) => `d:${r.id}`),
    ...env.qg.QUIZ_DISHES4.map((d) => `o:${d.id}`),
    ...env.ph.landmarks4().map((m) => `l:${m.plot.id}`),
    ...cities.map((c) => `t:${c.id}`),
    ...cities.flatMap((c) => c.regional.map((f) => `m:${f}`)),
    ...cities.flatMap((c) => c.rares.map((r) => `r:${r}`)),
    ...pets.map((id) => `p:${id}`),
    ...pets.flatMap((id) => env.c4.PET_TRICKS4.map((t) => `k:${id}.${t.id}`)),
  ])];
}
/** 図鑑の項目を鍵で引く（入れ子も） */
function findItem(book, key) {
  let hit = null;
  const walk = (xs) => {
    for (const x of xs) {
      if (x.key === key && !hit) hit = x;
      if (x.items) walk(x.items);
    }
  };
  for (const p of book.parts) walk(p.items);
  return hit;
}

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`・`UID.a`）。キャラクターを引いた回数を数える。
 * @param {object} env 一式
 * @return {object} `{call, post, me, f, asked}`
 */
function v4Caller(env) {
  const f = makeDb();
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t, UID.a])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const c = caller(http, clock);
  const asked = {n: 0};
  const has = c.deps.hasCharacter;
  c.deps.hasCharacter = async (id) => {
    asked.n += 1;
    return has(id);
  };
  const post = async (tok, body) => {
    const r = await c.call("POST", "/game/v4/act", tok, {op: newOp(), ...body});
    return {status: r.status, ...r.body};
  };
  const me = async (tok) => (await c.call("GET", "/game/v4/me", tok)).body;
  return {...c, f, post, me, asked, clock};
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 図鑑の部と鍵（V-E03-1） ---------------- */

add("BK-1 図鑑の部は料理・外食・名所・旅の記録・ペットの5つで、食材だけの部は無い。鍵の種類・最高品質を持つか・品の枠に付けられるかは移行の文書 表1-5 と同じで、部ごとの分母は一覧の数（V-E03-1）", (env) => {
  const doc = readFileSync(join(REPO, "docs/island-game-v4-migration.md"), "utf8");
  const t15 = doc.slice(doc.indexOf("**表1-5"), doc.indexOf("### 1.5"));
  const label = {"料理": "cook", "外食": "dine", "名所": "sight", "ペット": "pet", "ペットの芸": "pet"};
  const rows = [...t15.matchAll(/^\| ([^|]+) \| `([a-z]):[^`]*` \| ([^|]+) \| ([^|]+) \|$/gm)].map((m) => ({
    part: label[m[1].trim()] ?? (m[1].startsWith("旅の記録") ? "trip" : `?${m[1].trim()}`),
    head: m[2], best: m[3].trim().startsWith("持つ"), wear: m[4].trim().startsWith("できる")}));
  need(rows.length === 8, `表1-5 が読めない（${rows.length} 行）`);
  const got = env.book.BOOK_KINDS4.map((k) => ({part: k.part, head: k.head, best: k.best, wear: k.wear}));
  need(same(got, rows), `鍵の種類が表1-5 と違う: ${JSON.stringify(got)}`);
  const b = view(env, life(env)).book;
  need(same(b.parts.map((p) => p.id), ["cook", "dine", "sight", "trip", "pet"]), `部の並び: ${b.parts.map((p) => p.id)}`);
  const parts = new Set(got.map((k) => k.part));
  for (const p of parts) {
    need(got.some((k) => k.part === p && k.head !== "m"), `食材だけの部がある: ${p}`);
  }
  const of = Object.fromEntries(b.parts.map((p) => [p.id, p.of]));
  const cities = env.c4.CITIES4;
  const trip = cities.length + new Set(cities.flatMap((c) => c.regional)).size +
    new Set(cities.flatMap((c) => c.rares)).size;
  const want = {cook: env.ck.RECIPES4.length, dine: env.qg.QUIZ_DISHES4.length, sight: env.ph.landmarks4().length,
    trip, pet: env.rules.PETS.length * (1 + env.c4.PET_TRICKS4.length)};
  need(same(of, want), `分母が一覧の数と違う: ${JSON.stringify(of)} / ${JSON.stringify(want)}`);
  need(b.total.of === Object.values(want).reduce((a, x) => a + x, 0) && b.total.got === 0, "全体の数が部の和でない");
  return true;
});

/* ---------------- 自分の手で手に入れたものだけ（V-E03-2） ---------------- */

add("BK-2 図鑑と最高品質を書くのは入口（book の firstDex）だけで、呼ぶのは作った・食べた・撮った・旅で見つけたところだけ。市場で買った品（料理・動画素材・写真素材・珍品の4つとも）と売店で買った食材は、買っても付けても売っても食べても、図鑑にも図鑑の数にも載らない。手元に在るあいだは品の枠に付けられる（V-E03-2・V-A02-2・決定の記録 0141）", async (env) => {
  /* 字: 書類の dex・best に書く・消す字は book だけ */
  const bad = [];
  for (const n of V4) {
    const t = env.textOf(n);
    const hits = [...t.matchAll(/\.(dex|best)\s*=(?!=)|delete [^;\n]*\.(dex|best)\b/g)];
    if (hits.length && n !== "game/v4/book") bad.push(`${n}: ${hits[0][0]}`);
  }
  need(!bad.length, `入口の外で図鑑・最高品質を書く: ${bad.join(" / ")}`);
  /* 動き: 市場で買う → 食べる・売る */
  const p = v4Caller(env);
  const dish = `d:${STARTER}:3`;
  const media = `v:${env.qg.QUIZ_DISHES4[0].id}:2`;
  const photo = `f:${env.ph.landmarks4()[0].plot.id}:2`;
  const seller = life(env, ctx({uid: UID.t}));
  seller.bag = {[dish]: 2, [media]: 1, [photo]: 1};
  seller.bagAt = {[dish]: T0, [media]: T0, [photo]: T0};
  seller.rares = {gear: 1};
  const buyer = life(env, ctx({uid: UID.a}));
  buyer.stamina = {v: 0, at: T0};
  p.f.docs.set(`gameTrial/${ISL}_${UID.t}`, {v: seller, ver: 0});
  p.f.docs.set(`gameTrial/${ISL}_${UID.a}`, {v: buyer, ver: 0});
  const goods = goods4(env);
  need(same(goods.map(([k]) => k), [dish, media, photo, "r:gear"]), "見本の品が違う");
  for (const [key] of goods) {
    const l = await p.post("Bearer t", {type: "market.list", key, lot: 1, step: 0});
    need(l.ok, `出せない（${key}: ${l.why}）`);
  }
  for (const [key, hold] of goods) {
    const w0 = await p.post("Bearer a", {type: "wear.set", item: hold, pet: null});
    need(!w0.ok && w0.why === "not-dex", `買う前の品を付けた（${hold}: ${w0.why}）`);
    const r = await p.post("Bearer a", {type: "market.buy", key, qty: 1, maxStep: 0});
    need(r.ok, `買えない（${key}: ${r.why}）`);
    const w1 = await p.post("Bearer a", {type: "wear.set", item: hold, pet: null});
    need(w1.ok && w1.me.book.wear.item === hold && w1.me.book.wear.hold, `買った品を付けられない（${hold}: ${w1.why}）`);
    need(w1.me.book.total.got === 0, `買った品が図鑑の数に入った（${hold}）`);
  }
  const food = `m:${env.sh.saleFoods4()[0]}`;
  const sb = await p.post("Bearer a", {type: "shop.buy", key: food, n: 1});
  need(sb.ok, `売店で買えない（${sb.why}）`);
  const e = await p.post("Bearer a", {type: "dish.eat", key: dish});
  const s1 = await p.post("Bearer a", {type: "shop.sell", key: media, n: 1});
  const s2 = await p.post("Bearer a", {type: "shop.sell", key: photo, n: 1});
  const s3 = await p.post("Bearer a", {type: "shop.sell", key: "r:gear", n: 1});
  need([e, s1, s2, s3].every((r) => r.ok), `食べる・売るができない（${[e, s1, s2, s3].map((r) => r.why)}）`);
  const d = p.f.docs.get(`gameTrial/${ISL}_${UID.a}`).v;
  need(same(d.dex ?? {}, {}) && same(d.best ?? {}, {}), `買った品が図鑑に載った: ${JSON.stringify(d.dex)}`);
  const b = (await p.me("Bearer a")).me.book;
  need(b.total.got === 0, "買った品が図鑑の数に入った");
  return true;
});

/* ---------------- 最高品質は下がらない・記録は失われない（V-E03-3） ---------------- */

add("BK-3 最高品質は下がらず、載った時刻も動かない。品を売る・食べる・市場に出す・持ち物から無くなる（編集に入れる・ご飯にあげる）でも、図鑑の記録と最高品質は残る（V-E03-3）", async (env) => {
  let s = life(env);
  /* 名所: 星2 で撮って、あとで星1 */
  const lm = env.ph.landmarks4()[0].plot.id;
  const a = finish(env, photoBefore(env, s, ctx(), lm, [2, 0, 0]));
  need(a.got.photo.star === 2 && a.s.best[`l:${lm}`] === 2, `星2 で載らない（${a.got.photo.star}）`);
  const at = a.s.dex[`l:${lm}`];
  const c2 = ctx({now: T0 + DAY});
  const b = finish(env, photoBefore(env, env.en.me4(a.s, c2, env.reg).s, c2, lm, [1, 0, 0]));
  need(b.got.photo.star === 1 && b.s.best[`l:${lm}`] === 2 && b.s.dex[`l:${lm}`] === at,
    `最高品質が下がった・載った時刻が動いた（${b.s.best[`l:${lm}`]}）`);
  s = b.s;
  /* 料理（作った）・外食（食べた） */
  const c3 = ctx({now: T0 + 2 * DAY});
  s = finish(env, cookBefore(env, env.en.me4(s, c3, env.reg).s, c3)).s;
  const g = gourmetBefore(env, s, c3);
  s = finish(env, g).s;
  const keys = [`l:${lm}`, `d:${STARTER}`, `o:${g.dish}`];
  const before = view(env, s, c3).book;
  const rec = (book) => keys.map((k) => {
    const x = findItem(book, k);
    return {k, at: x?.at, best: x?.best};
  });
  need(rec(before).every((x) => x.at && x.best >= 1), `記録が無い: ${JSON.stringify(rec(before))}`);
  /* 売る・食べる・市場に出す */
  const bag = Object.keys(s.bag).filter((k) => /^(d|v|f):/.test(k));
  need(bag.length >= 3, `持ち物の料理・素材が足りない: ${bag}`);
  const dishKey = bag.find((k) => k.startsWith("d:"));
  /* ご飯にあげる（迎えた子の満腹度を空にして、同じ皿をもう1皿持たせてから） */
  const pre = bringBefore(env, s, c3);
  s = finish(env, pre).s;
  const pet = pre.pet;
  s.petState[pet] = {...s.petState[pet], full: 0, fullAt: c3.now};
  s.bag[dishKey] += 1;
  const fed = act(env, s, {type: "pet.feed", pet, key: dishKey}, c3);
  need(fed.ok, `ご飯にあげられない（${fed.why}）`);
  s = fed.s;
  const eat = act(env, s, {type: "dish.eat", key: dishKey}, c3);
  if (eat.ok) s = eat.s;
  const list = act(env, s, {type: "market.list", key: dishKey, lot: 1, step: 0}, c3);
  if (list.ok) s = list.s;
  for (const k of Object.keys(s.bag).filter((x) => /^(d|v|f):/.test(x))) {
    const r = act(env, s, {type: "shop.sell", key: k, n: s.bag[k]}, c3);
    need(r.ok, `売れない（${k}: ${r.why}）`);
    s = r.s;
  }
  need(!Object.keys(s.bag).some((k) => /^(d|v|f):/.test(k)), "売り切れない");
  /* 持ち物から無くなる（編集に入れる・ご飯にあげる。どの操作で無くなっても同じ） */
  s.bag = {};
  s.bagAt = {};
  const after = view(env, s, c3).book;
  need(same(rec(after), rec(before)), `記録が変わった: ${JSON.stringify(rec(after))} / ${JSON.stringify(rec(before))}`);
  return true;
});

/* ---------------- 出典（V-E03-5・V-E03-4 の配信への入口） ---------------- */

add("BK-4 図鑑の項目は、元になった配信（日付と動画）を持つ。外食・名所・旅の記録はサーバーが返し、どれも streams/ の議事録に在る配信。料理は料理の記録（site/content/recipes.ts）の配信で、全部のレシピに在る（V-E03-5・V-E03-4）", (env) => {
  const s = life(env);
  const keys = allKeys(env);
  s.dex = Object.fromEntries(keys.map((k, i) => [k, T0 - i * MIN]));
  const b = view(env, s).book;
  need(b.total.got === b.total.of, "全部を載せても数が分母に届かない");
  const streamOf = (src) => {
    const [y, m] = src.date.split("-");
    const dir = join(REPO, "streams", y, m);
    return existsSync(dir) && readdirSync(dir).some((f) => f.startsWith(`${src.date}_`) && f.includes(`_${src.v}.`));
  };
  const miss = [];
  for (const k of keys) {
    const head = k.split(":")[0];
    const x = findItem(b, k);
    if (head === "d" || head === "p" || head === "k") continue;
    if (!x.src || !/^\d{4}-\d{2}-\d{2}$/.test(x.src.date) || !x.src.v) miss.push(`${k}: 出典が無い`);
    else if (!streamOf(x.src)) miss.push(`${k}: ${x.src.date} ${x.src.v} の配信が streams/ に無い`);
  }
  need(!miss.length, miss.slice(0, 4).join(" / "));
  /* 料理: 料理の記録の配信 */
  const rec = readFileSync(join(REPO, "site/content/recipes.ts"), "utf8");
  const rows = must(readArray(rec, "RECIPES", {keys: ["slug"], nested: {streams: ["videoId", "date"]}}),
    "recipes.ts の RECIPES");
  const vids = Object.fromEntries(rows.map((r) => [r.slug, r.streams.some((x) => x.videoId && x.date)]));
  const noVid = env.ck.RECIPES4.map((r) => r.id).filter((id) => !vids[id]);
  need(!noVid.length, `料理の記録に配信の無いレシピ: ${noVid}`);
  return true;
});

/* ---------------- 並び・影絵・分母（V-E03-4） ---------------- */

add("BK-5 載ったものは載った時刻の新しい順に先頭、まだのものはそのあとに、もとの並び（料理はレシピの値段の順・名所は見た日の順）で影絵にする。影絵は鍵も名前・出典・絵・星も返さない（料理の失敗の記録だけ付く。名所の正体は撮れるまで明かさない）（V-E03-4・V-C06-2・いまの G-141）", (env) => {
  const K = env.K;
  const s = life(env);
  const rs = env.ck.RECIPES4;
  const got = [rs[3].id, rs[0].id, rs[7].id];
  got.forEach((id, i) => {
    s.dex[`d:${id}`] = T0 - (3 - i) * H;
    s.best[`d:${id}`] = 2;
  });
  const failed = rs[5].id;
  s.fails = {[failed]: T0 - DAY};
  const ms = env.ph.landmarks4();
  s.dex[`l:${ms[2].plot.id}`] = T0 - H;
  /* 持っているレシピ（作る前でも鍵だけ返す。#384 ⑭）は、まだのものの中で、持っていないレシピより前に置く */
  const own = new Set(s.recipes ?? []);
  need(own.size > 0 && rs.some((r) => !own.has(r.id) && !got.includes(r.id)), "見本の前提（持っているレシピと持っていないレシピ）が崩れた");
  const b = view(env, s).book;
  const cook = b.parts.find((p) => p.id === "cook");
  const priceOf = (r) => K["K-33"].byTier[r.tier - 1];
  const rest0 = rs.map((r, i) => ({r, i})).filter(({r}) => !got.includes(r.id))
    .sort((x, y) => Number(own.has(y.r.id)) - Number(own.has(x.r.id)) || priceOf(x.r) - priceOf(y.r) || x.i - y.i)
    .map(({r}) => `d:${r.id}`);
  const want = [...[...got].reverse().map((id) => `d:${id}`),
    ...rest0.map((k) => (own.has(k.slice(2)) ? k : null))];
  need(same(cook.items.map((x) => x.key), want), `料理の並び: ${cook.items.map((x) => x.key).slice(0, 5)}`);
  need(cook.got === 3 && cook.of === rs.length, `料理の数: ${cook.got}/${cook.of}`);
  /* 失敗の印は、もとの並び（持っている順・値段の順）の、その料理の位置に付く。影絵には開き方（how と、要る旅歩きのレベル travel）だけ足してよい */
  const shadows = cook.items.filter((y) => y.at === null);
  shadows.forEach((x, i) => {
    const allow = x.own ? ["key", "at", "own", "failed"] : ["key", "at", "failed", "how", "travel"];
    const extra = Object.keys(x).filter((k) => !allow.includes(k));
    need(!extra.length, `影絵に ${extra} が付いた（${i}）`);
    need(!!x.failed === (rest0[i] === `d:${failed}`), `失敗の記録の印が違う（${rest0[i]}）`);
  });
  const sight = b.parts.find((p) => p.id === "sight");
  need(same(sight.items.map((x) => x.key), [`l:${ms[2].plot.id}`, ...ms.slice(1).map(() => null)]),
    "名所の並びが、撮った名所が先頭・ほかは影絵でない");
  /* 影絵は、どの部でも鍵・名前・出典・絵・星を返さない。撮っていない名所の id は答えのどこにも無い */
  for (const p of b.parts) {
    const walk = (xs) => xs.forEach((x) => {
      if (x.at === null && !x.own) {
        need(x.key === null && !("name" in x) && !("src" in x) && !("art" in x) && !("best" in x),
          `影絵が中身を返す（${p.id}: ${JSON.stringify(x).slice(0, 80)}）`);
      }
      if (x.items) walk(x.items);
    });
    walk(p.items);
  }
  const text = JSON.stringify(b);
  const leak = ms.filter((m, i) => i !== 2 && text.includes(`"l:${m.plot.id}"`)).map((m) => m.plot.id);
  need(!leak.length, `撮っていない名所の鍵が答えに在る: ${leak.slice(0, 3)}`);
  return true;
});

/* ---------------- 報酬は K-55 と着せ替えだけ（V-E03-6・K-55） ---------------- */

add("BK-6 図鑑を書く操作の一覧（BOOK_OPS4）は、入口を呼ぶ部品と一致する。一覧の操作ごとに、初めて載った回ともう載っていた回の差は、その趣味の経験値 K-55 と図鑑の欄だけで、コイン・島民経験値・進み・持ち物は同じ（V-E03-6・K-55）", (env) => {
  const K = env.K;
  const ops = env.book.BOOK_OPS4;
  const partOf = {};
  for (const p of env.reg.parts) for (const o of p.ops) partOf[o.type] = p.name;
  for (const op of Object.keys(ops)) need(partOf[op], `一覧の操作が受け口に無い: ${op}`);
  /* 字: 入口を呼ぶファイル → 部品の名前（parts/<名前> か <名前>）。一覧の部品と同じ */
  const callers = new Set();
  for (const n of V4) {
    if (n === "game/v4/book" || n === "game/v4/mastery") continue;
    if (/\bfirstDex\)?\(/.test(env.textOf(n))) callers.add(n.replace(/^game\/v4\/(parts\/)?/, ""));
  }
  const listed = new Set(Object.keys(ops).map((op) => partOf[op]));
  need(same([...callers].sort(), [...listed].sort()),
    `図鑑を書く部品と一覧が違う: 書く ${[...callers].sort()} / 一覧 ${[...listed].sort()}` +
    "（図鑑を書く操作を足したら、book.ts の BOOK_OPS4 に1行足す）");
  need(!/\.coins\b|residentXp|title/i.test(env.textOf("game/v4/book").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")),
    "図鑑の入口がコイン・島民経験値・称号に触る");
  /* 動き: 操作ごとの差 */
  for (const op of Object.keys(ops)) {
    const mk = BEFORE[op];
    need(mk, `差を見る道具が無い: ${op}（この見張りの BEFORE に足す）`);
    const pre = mk(env, life(env), ctx());
    const A = finish(env, pre);
    const added = Object.keys(A.s.dex).filter((k) => pre.s.dex[k] === undefined);
    need(added.length >= 1, `${op}: 図鑑に載らない`);
    need(added.every((k) => ops[op].includes(k.split(":")[0])), `${op}: 一覧に無い鍵を載せた: ${added}`);
    const pre2 = clone(pre);
    pre2.s.dex = {...pre2.s.dex, ...Object.fromEntries(added.map((k) => [k, T0 - DAY]))};
    const B = finish(env, pre2);
    need(Object.keys(B.s.dex).length === Object.keys(pre2.s.dex).length, `${op}: もう載っていたのに増えた`);
    need(A.s.coins === B.s.coins && A.s.residentXp === B.s.residentXp, `${op}: 初めて載ったときにコインか島民経験値が増えた`);
    need(same(A.got.progress ?? null, B.got.progress ?? null), `${op}: 進み（導入クエスト・デイリー・島民レベル）が違う`);
    const own = (x) => {
      const o = rest(x);
      for (const k of OWN_STATE[op] ?? []) delete o[k];
      return o;
    };
    need(same(own(A.s), own(B.s)), `${op}: 図鑑と経験値のほかの欄が違う`);
    const diff = Object.keys(A.s.xp).map((h) => [h, A.s.xp[h] - B.s.xp[h]]).filter(([, d]) => d !== 0);
    if (NO_BONUS.has(op)) need(!diff.length, `${op}: ペットの芸に上乗せが入った: ${JSON.stringify(diff)}`);
    else need(diff.length === 1 && diff[0][1] === K["K-55"], `${op}: 上乗せが K-55（${K["K-55"]}）の1つでない: ${JSON.stringify(diff)}`);
  }
  return true;
});

/* ---------------- 個人の達成・置かないもの（V-E06-1・V-A01-1・V-E05-1・V-E07-1・V-F04-1） ---------------- */

add("BK-7 画面に返す形に、図鑑の集めた数と分母・最高品質・島民レベル・趣味のレベル・着せ替えがある。称号・実績の記念・DIY・家と家具の操作と欄は無い（V-E06-1・V-A01-1・V-E05-1・V-E07-1・V-F04-1）", (env) => {
  const s = life(env);
  s.dex[`d:${STARTER}`] = T0;
  s.best[`d:${STARTER}`] = 3;
  const v = view(env, s);
  need(typeof v.resident.level === "number" && v.hobbies.every((h) => typeof h.level === "number"), "島民レベル・趣味のレベルが無い");
  need(v.book.total.got === 1 && v.book.total.of > 1 && v.book.parts.every((p) => p.of >= p.got), "図鑑の数と分母が無い");
  need(findItem(v.book, `d:${STARTER}`).best === 3, "最高品質が無い");
  need(v.book.wear && "item" in v.book.wear && "pet" in v.book.wear, "着せ替えが無い");
  const banned = /title|achiev|badge|trophy|diy|craft|furniture|house|home|称号|実績|家具/i;
  const opsBad = Object.keys(env.reg.ops).filter((t) => banned.test(t));
  need(!opsBad.length, `置かない操作がある: ${opsBad}`);
  const fields = Object.keys(env.en.fresh4(ME, T0, ISL)).filter((k) => banned.test(k));
  need(!fields.length, `置かない欄がある: ${fields}`);
  return true;
});

add("BK-8 料理の部は、開いたレシピと開いていないレシピを分けて返す: 持っているがまだ作っていないレシピは鍵と own を返し（名前・星・出典は返さない）、持っていないレシピは鍵を返さず、開き方だけを返す（物語で開くレシピは story、ほかは在りか。「レシピ屋で買える」の shop は、いま棚に並ぶものだけ）。ほかの部の影絵にも、手に入れ方だけを付け、外食の shop も棚に並ぶものだけにする（#384 ⑭・V-C03-7）", (env) => {
  const s = life(env);
  const rs = env.ck.RECIPES4;
  const story = new Set(Object.keys(env.c4.CHAPTER_ITEMS4.recipe));
  /* 店のレシピを1つ足して持たせる（作らない）。物語で開くレシピは持たせない */
  const shopOne = rs.find((r) => !story.has(r.id) && !(s.recipes ?? []).includes(r.id));
  need(!!shopOne && story.size > 0, "見本の前提（店のレシピ・物語で開くレシピ）が崩れた");
  s.recipes = [...(s.recipes ?? []), shopOne.id];
  for (const id of story) need(!s.recipes.includes(id), "見本の前提（物語で開くレシピを持っていない）が崩れた");
  const own = new Set(s.recipes);
  const cook = view(env, s).book.parts.find((p) => p.id === "cook");
  const opened = cook.items.filter((x) => x.own);
  need(same(opened.map((x) => x.key.slice(2)).sort(), rs.filter((r) => own.has(r.id) && s.dex?.[`d:${r.id}`] === undefined).map((r) => r.id).sort()),
    `開いたレシピ: ${opened.map((x) => x.key)}`);
  for (const x of opened) need(x.at === null && !("name" in x) && !("best" in x) && !("src" in x), `開いたレシピが中身を返す（${x.key}）`);
  const locked = cook.items.filter((x) => x.key === null);
  need(locked.length === rs.filter((r) => !own.has(r.id) && s.dex?.[`d:${r.id}`] === undefined).length, `開いていないレシピの数: ${locked.length}`);
  const storyN = locked.filter((x) => x.how === "story").length;
  need(storyN === story.size && locked.every((x) => x.how), `開き方: 物語 ${storyN}・無し ${locked.filter((x) => !x.how).length}`);
  /* 「レシピ屋で買える」の数は、いつでもレシピ屋の棚の数と同じ（前は、棚が空でも13マスが「レシピ屋で買える」だった。2026-12-22 の点検） */
  const T = env.K["K-51"].cum;
  const darkOf = (x, id) => view(env, x).book.parts.find((p) => p.id === id).items.filter((i) => i.key === null);
  const book = (x) => darkOf(x, "cook");
  const n = (xs, how) => xs.filter((x) => x.how === how).length;
  for (const cookLv of [1, 2, 4]) {
    for (const trip of [1, 3, 4, 6]) {
      const x = {...life(env), xp: {cook: T[cookLv - 1], travel: T[trip - 1]}};
      const dark = book(x);
      need(n(dark, "shop") === env.ck.shelf(x).length, `クッキング Lv${cookLv}・旅歩き Lv${trip}: 図鑑の「買える」${n(dark, "shop")}／棚 ${env.ck.shelf(x).length}`);
      /* 材料の街の旅歩きのレベルを待つものは、要るレベルを添える（どのレシピかは言わない） */
      need(dark.filter((i) => i.travel).every((i) => i.how === "wait" && i.travel > trip), `Lv${cookLv}・${trip}: 要るレベルの付きかたが違う（${JSON.stringify(dark.find((i) => i.travel))}）`);
    }
  }
  need(book({...life(env), xp: {}}).some((i) => i.travel), "旅歩きのレベルを待つレシピが、要るレベルを返さない");
  /* 買って物語のとちゅうのものを「買える」と言わない */
  const bought = {...life(env), xp: {cook: T[1], travel: T[5]}};
  const one = env.ck.shelf(bought)[0].id;
  const after = book({...bought, story: {done: {}, ...bought.story, items: [...(bought.story?.items ?? []), `recipe:${one}`]}});
  need(n(after, "bought") === 1 && n(after, "shop") === n(book(bought), "shop") - 1, `買ったレシピの開き方: とちゅう ${n(after, "bought")}・買える ${n(after, "shop")}`);
  /* どの部の影絵にも、手に入れ方を付ける（料理だけに付けていたので、ほかの図鑑は「？？？」が並ぶだけだった） */
  const WAYS = {dine: ["story", "bought", "shop", "later"], sight: ["shot", "veil", "build", "grow"], trip: ["trip", "rare", "goal", "bought", "story", "wait", "far"], pet: ["adopt"]};
  const parts = view(env, s).book.parts;
  /* 見本の人は全部の料理を受け取っている。受け取って、まだ食べていない料理は影絵にせず、名前を返す（VU-94）。影絵は、はじめたばかりの人で見る */
  const mine = parts.find((p) => p.id === "dine").items.filter((x) => x.at === null);
  need(mine.length > 0 && mine.every((x) => x.own && x.key && x.name && !x.how), `受け取った料理が影絵のまま（${JSON.stringify(mine.find((x) => !x.own))}）`);
  const none = view(env, {...s, story: env.en.fresh4(ME, T0, ISL).story}).book.parts;
  for (const [id, ways] of Object.entries(WAYS)) {
    const part = (id === "dine" ? none : parts).find((p) => p.id === id);
    need(!!part, `図鑑の部 ${id} が無い`);
    const dark = part.items.flatMap((x) => (id === "trip" ? x.items : [x])).filter((x) => x.at === null);
    need(dark.length > 0 && dark.every((x) => ways.includes(x.how)), `${id} の影絵に、手に入れ方が無い（${JSON.stringify(dark.find((x) => !ways.includes(x.how)))}）`);
  }
  /* 外食の「買える」も、美食家の棚に並んでいる数だけ */
  for (const lv of [1, 2, 4]) {
    /* 見本の人は全部の料理を受け取っているので、物語の欄をはじめたばかりの人のものに替える */
    const x = {...life(env), xp: {gourmet: T[lv - 1]}, story: env.en.fresh4(ME, T0, ISL).story};
    const shelf = env.sf.dishShelf4(x);
    need(n(darkOf(x, "dine"), "shop") === shelf.length, `美食家 Lv${lv}: 図鑑の「買える」${n(darkOf(x, "dine"), "shop")}／棚 ${shelf.length}`);
    if (lv > 1) continue;
    need(shelf.length > 0 && n(darkOf(x, "dine"), "later") > 0, `見本の前提（いま買える料理と、まだ並ばない料理がある）が崩れた（${shelf.length}・${JSON.stringify(darkOf(x, "dine").map((i) => i.how))}）`);
    const y = darkOf({...x, story: {done: {}, ...x.story, items: [...(x.story?.items ?? []), `dish:${shelf[0].id}`]}}, "dine");
    need(n(y, "bought") === 1 && n(y, "shop") === shelf.length - 1, `買った料理の開き方: とちゅう ${n(y, "bought")}・買える ${n(y, "shop")}`);
  }
  return true;
});

add("BK-9 外食は、まだ → 見かけた → レシピがある → 食べた の4つの段で埋まる。まだの料理は、名前を明かさずに出会える通りだけを返し、見かけた料理は名前と会った日を返す。数に入れるのは食べたものだけで、いま開いているか・次はいつかは、どの段でも返さない（V-E03-1・V-C04-13・V-C04-15）", (env) => {
  const DISH = env.qg.QUIZ_DISHES4.find((d) => d.id === "bakery");
  const at = (x) => {
    const b = view(env, x).book;
    const items = b.parts.find((p) => p.id === "dine").items;
    return {items, got: b.total.got, one: items.find((i) => i.key === `o:${DISH.id}` || i.met?.id === DISH.id)};
  };
  const none = {...life(env), story: env.en.fresh4(ME, T0, ISL).story, met: {}};
  const a = at(none);
  need(!a.one, `会っていない料理の名前を返した（${JSON.stringify(a.one)}）`);
  need(a.items.every((i) => i.at !== null || (typeof i.street === "string" && i.key === null)), "まだの料理に、出会える通りが無い");
  const b = at({...none, met: {[DISH.id]: T0 - 1000}});
  need(b.one && b.one.key === null && b.one.met.name === DISH.name && b.one.met.at === T0 - 1000 && b.one.street, `見かけた料理が残らない（${JSON.stringify(b.one ?? null)}）`);
  /* 見かけたのに棚に並んでいない料理は、並ぶ習熟度を返す。棚に並んでいる料理には付けない（V-C04-13） */
  for (const lv of [1, 2, 3, 4]) {
    const x = {...none, xp: {gourmet: env.K["K-51"].cum[lv - 1]}, met: Object.fromEntries(env.qg.QUIZ_DISHES4.map((d) => [d.id, T0]))};
    const need4 = new Map(env.sf.dishTable4().map((r) => [r.d.id, r.level]));
    const off = view(env, x).book.parts.find((p) => p.id === "dine").items.filter((i) => i.met).filter((i) => i.met.level !== (need4.get(i.met.id) > lv ? need4.get(i.met.id) : undefined));
    need(!off.length, `Lv${lv}: 見かけた料理の、並ぶレベルが違う（${JSON.stringify(off[0] ?? null)}）`);
  }
  const own = {...none, met: {[DISH.id]: T0 - 1000}, story: {...none.story, done: {...(none.story?.done ?? {}), [`dish:${DISH.id}`]: T0}}};
  const c = at(own);
  need(c.one?.own && c.one.name === DISH.name && c.one.at === null, `レシピを持つ料理の段が違う（${JSON.stringify(c.one ?? null)}）`);
  need(a.got === b.got && b.got === c.got, "食べていない料理を、図鑑の数に入れた");
  const d = at({...own, dex: {...own.dex, [`o:${DISH.id}`]: T0}});
  need(d.one?.at === T0 && d.got === a.got + 1, "食べた料理が数に入らない");
  need([a, b, c, d].every((x) => !/openAt|closeAt|backAt|litAt|"seat/.test(JSON.stringify(x.items))), "図鑑が、開いているか・いつ開くかを返した");
  return true;
});

/* ---------------- 着せ替え（V-A02-1〜V-A02-4） ---------------- */

add("WR-1 着せ替えの枠は品1枠とペット1枠だけ（衣装・帽子・靴の枠を受けない）。付け替えはスタミナを使わず 0 でもでき、1回の中の段の呼び出しでもない（V-A02-1）", (env) => {
  const s = life(env);
  s.dex[`d:${STARTER}`] = T0;
  s.stamina = {v: 0, at: T0};
  const r = act(env, s, {type: "wear.set", item: `d:${STARTER}`, pet: null, hat: "gear", shoes: "boots", x: 0.5}, ctx());
  need(r.ok, `付けられない（${r.why}）`);
  need(same(Object.keys(r.s.wear).sort(), ["item", "pet", "s", "x", "y"]), `枠が品とペットの2つでない: ${Object.keys(r.s.wear)}`);
  need(r.s.wear.item === `d:${STARTER}` && r.s.wear.x === 0.5, "付けた品・位置が書かれない");
  need(same(Object.keys(view(env, r.s).book.wear).sort(), ["hold", "item", "pet", "s", "x", "y"]), "画面の着せ替えの欄が2枠でない");
  const def = env.reg.ops["wear.set"];
  need(!def.stamina && !def.inPlay && !def.hobby, "付け替えがスタミナ・1回の段・趣味の関所を持つ");
  need(r.s.stamina.v === 0 && !r.got.progress, "付け替えでスタミナか進みが動いた");
  return true;
});

add("WR-2 品の枠に付けられるのは、図鑑に自分で載せたか、いま手元に在って、手に持つ絵のある対象（料理・外食・名所・珍品）だけ。どちらでもない品・絵の無い珍品・都市・素材・ペットの鍵は断る。売店は付けられる品を売らない（V-A02-2・決定の記録 0141）", (env) => {
  let s = life(env);
  s = finish(env, cookBefore(env, s, ctx())).s;
  const g = gourmetBefore(env, s, ctx());
  s = finish(env, g).s;
  const p = photoBefore(env, s, ctx());
  s = finish(env, p).s;
  const t = finish(env, tripBefore(env, s, ctx()));
  s = t.s;
  const rare = t.got.trip.rare;
  need(rare, "珍品を見つけない");
  for (const item of [`d:${STARTER}`, `o:${g.dish}`, `l:${p.lm}`, `r:${rare}`]) {
    const r = act(env, s, {type: "wear.set", item, pet: null});
    need(r.ok && view(env, r.s).book.wear.item === item && view(env, r.s).book.wear.hold, `付けられない（${item}: ${r.why}）`);
  }
  const notMine = env.ck.RECIPES4.find((r) => s.dex[`d:${r.id}`] === undefined).id;
  const n1 = act(env, s, {type: "wear.set", item: `d:${notMine}`, pet: null});
  need(!n1.ok && n1.why === "not-dex", `図鑑にも手元にも無い料理を付けた（${n1.why}）`);
  const h1 = clone(s);
  h1.bag[`d:${notMine}:3`] = 1;
  const y1 = act(env, h1, {type: "wear.set", item: `d:${notMine}`, pet: null});
  need(y1.ok && y1.s.dex[`d:${notMine}`] === undefined, `手元に在る料理を付けられない・図鑑に載った（${y1.why}）`);
  /* 絵の無い珍品（新しい珍品は全部描いたので、1つの絵の鍵を外した写しで見る） */
  const bare = env.c4.NEW_RARES4[0];
  const envNo = envOf({...env.patches, "game/v4/content4": [...(env.patches["game/v4/content4"] ?? []),
    [`art: "${bare.art}"`, "art: null"]]});
  need(!envNo.c4.NEW_RARES4[0].art, "絵の鍵を外せない（見本が組めない）");
  s.dex[`r:${bare.id}`] = T0;
  const n2 = act(envNo, s, {type: "wear.set", item: `r:${bare.id}`, pet: null});
  need(!n2.ok && n2.why === "no-art", `絵の無い珍品を付けた（${n2.why}）`);
  for (const k of [`t:${env.c4.CITIES4[0].id}`, `m:${env.c4.CITIES4[0].regional[0]}`, `p:${env.rules.PETS[0].id}`]) {
    s.dex[k] = T0;
    const r = act(env, s, {type: "wear.set", item: k, pet: null});
    need(!r.ok, `付けられない種類を付けた（${k}）`);
  }
  for (const k of [`d:${STARTER}`, `o:${g.dish}`, `l:${p.lm}`, `r:${rare}`]) {
    need(!env.en.parseAct4({op: newOp(), type: "shop.buy", key: k, n: 1}, env.reg), `売店で買える: ${k}`);
  }
  /* 手元に在るだけの食材は、手に持つ種類でないので付けられない */
  const f0 = clone(s);
  f0.bag = {...f0.bag, "m:flour": 1};
  need(!act(env, f0, {type: "wear.set", item: "m:flour", pet: null}).ok, "手元の食材を付けた");
  return true;
});

add("WR-3 付けた品は、品を売っても食べても、持ち物から無くなっても外れず、同じ絵で描く（図鑑の記録から描く）（V-A02-3）", (env) => {
  let s = finish(env, cookBefore(env, life(env), ctx())).s;
  const w = act(env, s, {type: "wear.set", item: `d:${STARTER}`, pet: null});
  need(w.ok, `付けられない（${w.why}）`);
  s = w.s;
  const was = view(env, s).book.wear;
  const key = Object.keys(s.bag).find((k) => k.startsWith(`d:${STARTER}:`));
  const eat = act(env, s, {type: "dish.eat", key});
  if (eat.ok) s = eat.s;
  const left = Number(s.bag[key]) || 0;
  if (left) {
    const sell = act(env, s, {type: "shop.sell", key, n: left});
    need(sell.ok, `売れない（${sell.why}）`);
    s = sell.s;
  }
  need(!s.bag[key], "皿が残っている");
  s.bag = {};
  const now = view(env, s).book.wear;
  need(now.item === `d:${STARTER}` && same(now.hold, was.hold) && now.hold, `品が外れた・絵が変わった: ${JSON.stringify(now)}`);
  return true;
});

add("BK-10 珍品は、手元の数（`rares`）と図鑑の記録（`dex` の `r:`）を別に持つ。売って手元が 0 になっても、図鑑の時刻・集めた数・着せ替えは残る。売り買いが始まる前に見つけたのに図鑑に無い珍品だけが、次の取引で図鑑に載る（手に入れた時刻を持つ珍品は、買っただけかもしれないので載せない。V-E03-2・V-E04-2・V-A02-3・決定の記録 0141）", (env) => {
  const {settleRares4} = env.book;
  /* 前から持っている人（`bagAt` に珍品の時刻は無い） */
  let s = life(env);
  s.rares = {gear: 1};
  s.dex["r:gear"] = T0 - DAY;
  s = act(env, s, {type: "wear.set", item: "r:gear", pet: null}).s;
  const was = view(env, s).book;
  const sell = act(env, s, {type: "shop.sell", key: "r:gear", n: 1});
  need(sell.ok && !sell.s.rares.gear, `前から持っている珍品を売れない（${sell.why}）`);
  const now = view(env, sell.s).book;
  need(sell.s.dex["r:gear"] === T0 - DAY && same(findItem(now, "r:gear"), findItem(was, "r:gear")) && now.total.got === was.total.got,
    "売ったら図鑑の記録が変わった");
  need(same(now.wear, was.wear) && now.wear.item === "r:gear" && now.wear.hold && now.wear.hand === undefined, "売ったら着せ替えから外れた・買っただけの品と言った");
  const off = act(env, sell.s, {type: "wear.set", item: null, pet: null});
  const on = act(env, off.s, {type: "wear.set", item: "r:gear", pet: null});
  need(on.ok, `売ったあとに、もう一度持たせられない（${on.why}）`);
  /* 始まる前に見つけたのに図鑑に無い書類は、次の取引で載る。買った品（時刻つき）は載らない。そろっていれば何も書かない */
  const odd = clone(sell.s);
  odd.rares = {boza: 1, carousel: 1};
  odd.bagAt = {...odd.bagAt, "r:carousel": T0 - H};
  need(settleRares4(odd) === 1 && odd.dex["r:boza"] !== undefined && odd.dex["r:carousel"] === undefined &&
    settleRares4(odd) === 0 && odd.rares.boza === 1 && odd.rares.carousel === 1,
  "手元の珍品の図鑑のそろえ方が違う・2度直した");
  return true;
});

/**
 * 手元から品が無くなる道の全部（操作の本文）。ご飯は、自分で作って図鑑に載った料理だけなので（V-C09）、買っただけの
 * 品では通らない
 */
const LEAVES = [
  {id: "shop.sell", of: "dvfr", body: (key) => ({type: "shop.sell", key, n: 1})},
  {id: "market.list", of: "dvfr", body: (key) => ({type: "market.list", key, lot: 1, step: 0})},
  {id: "dish.eat", of: "d", body: (key) => ({type: "dish.eat", key})},
  {id: "edit.add", of: "vf", body: (key) => ({type: "edit.add", items: {[key]: 1}})},
];

add("BK-11 買っただけの品（料理・動画素材・写真素材・珍品の4つとも）を手に持っていて、最後の1つが手元から無くなると外れる: 売店で売る・市場に出す・食べる・編集に入れる・そのほか（書類から消えた）のどれでも。まだ1つ残っていれば外れず、星のちがう同じ品も手元と数える。外れた品は、また手元に来ても付け直さない。図鑑に自分で載せた品は、どの道でも外れない（V-A02-3・決定の記録 0141）", (env) => {
  /* 字: 品を減らす関数を呼ぶ部品に、この表に無い操作が足されていないか（減る操作の型を、受け口の一覧から数える） */
  const takers = V4.filter((n) => n !== "game/v4/bag" && /\btakeItem4\)?\(/.test(env.textOf(n))).map((n) => n.replace("game/v4/", "")).sort();
  need(same(takers, ["parts/cook", "parts/market", "pet", "shop", "studio"]), `品を減らす所が増えた・減った（LEAVES を見直す）: ${takers}`);
  for (const [key, hold] of goods4(env)) {
    /* 買って、付ける */
    const bought = finish(env, buyBefore(env, life(env), ctx(), key)).s;
    need(bought.dex[hold] === undefined, `${key}: 買った品が図鑑に載った`);
    const w = act(env, bought, {type: "wear.set", item: hold, pet: null});
    need(w.ok, `${key}: 付けられない（${w.why}）`);
    const b0 = view(env, w.s).book;
    need(b0.wear.item === hold && b0.wear.hold && b0.wear.hand === 1, `${key}: 付けた品と手元の数が返らない（${JSON.stringify(b0.wear)}）`);
    const row = b0.hand.filter((x) => x.key === hold);
    need(row.length === 1 && row[0].wear && row[0].at > 0 && (key.startsWith("d:") || row[0].name),
      `${key}: 着せ替えの一覧に出す品が返らない（${JSON.stringify(b0.hand)}）`);
    need(!findItem(b0, hold)?.at && !findItem(b0, hold)?.wear, `${key}: 買った品が図鑑の部に載った`);
    const leaves = LEAVES.filter((x) => x.of.includes(key[0]));
    for (const lv of leaves) {
      const s = clone(w.s);
      /* お腹（スタミナ）と編集所は、食べる・編集に入れるが通る形にする */
      s.stamina = {v: 1, at: T0};
      const gone = act(env, s, lv.body(key));
      need(gone.ok, `${key}: ${lv.id} が通らない（${gone.why}）`);
      need(gone.s.wear.item === null && view(env, gone.s).book.wear.hold === null, `${key}: ${lv.id} で手元から無くなったのに外れない`);
      need(!view(env, gone.s).book.hand.length, `${key}: ${lv.id} のあとも、手に持てる品に並ぶ`);
      /* 戻っても付け直さない（自分では付けられる） */
      const back = finish(env, buyBefore(env, gone.s, ctx(), key)).s;
      need(back.wear.item === null && act(env, back, {type: "wear.set", item: hold, pet: null}).ok, `${key}: 戻った品を勝手に付け直した・付けられない`);
      /* もう1つ在る（星のちがう同じ品でも）なら外れない */
      const two = clone(s);
      if (key.startsWith("r:")) two.rares = {...two.rares, gear: 2};
      else two.bag[key.replace(/\d$/, "1")] = 1;
      need(view(env, two).book.wear.hand === 2 && view(env, two).book.hand.filter((x) => x.key === hold).length === 1, `${key}: 星のちがう品を合わせて数えない`);
      const one = act(env, two, lv.body(key));
      need(one.ok && one.s.wear.item === hold && view(env, one.s).book.wear.hand === 1, `${key}: ${lv.id} で、まだ1つ在るのに外れた`);
      /* 自分で載せた品は外れない */
      const own = clone(s);
      own.dex[hold] = T0 - DAY;
      const kept = act(env, own, lv.body(key));
      need(kept.ok && kept.s.wear.item === hold && view(env, kept.s).book.wear.hold, `${key}: ${lv.id} で、自分で載せた品が外れた`);
    }
    /* 操作によらず消えた書類（版を戻したあいだなど）: 開いた時に外れる */
    const lost = clone(w.s);
    lost.bag = {};
    lost.rares = {};
    need(env.en.me4(lost, ctx(), env.reg).s.wear.item === null, `${key}: 手元に無い書類を開いても外れない`);
  }
  return true;
});

add("BK-12 市場で動画素材を買っただけの、まだ食べていない外食の料理は、手には持てるが、どの段も動かさない: 図鑑は「まだ」（通りの名前だけ）のまま、看板は「まだ会っていない」のまま、店にも入れない。のぞけば「見かけた」、レシピで「レシピがある」になり、そのあいだも手に持てる。食べると図鑑に載り、手元から無くなっても持てる。食べる前に手放せば、見かけた記録だけが残って手から外れる（V-E03-1・V-E03-2・V-A02-2・V-C04-13）", (env) => {
  const DISH = env.qg.QUIZ_DISHES4.find((d) => d.id === "bakery");
  const hold = `o:${DISH.id}`, key = `v:${DISH.id}:3`;
  const at = (x) => {
    const v = view(env, x), items = v.book.parts.find((p) => p.id === "dine").items;
    const sign = v.gourmet.streets.flatMap((st) => st.signs).filter((g) => g.dish?.id === DISH.id);
    return {one: items.find((i) => i.key === hold || i.met?.id === DISH.id), got: v.book.total.got, sign: sign[0]?.face ?? "new",
      hand: v.book.hand.some((h) => h.key === hold), wear: v.book.wear};
  };
  const none = {...life(env), story: env.en.fresh4(ME, T0, ISL).story, met: {}};
  const was = at(none);
  const bought = finish(env, buyBefore(env, none, ctx(), key)).s;
  const w = act(env, bought, {type: "wear.set", item: hold, pet: null});
  need(w.ok, `買った動画素材の料理を手に持てない（${w.why}）`);
  const a = at(w.s);
  need(!a.one && a.sign === "new" && a.got === was.got && !w.s.met?.[DISH.id], `買っただけで段が動いた（${JSON.stringify(a)}）`);
  need(a.hand && a.wear.item === hold, "買った品が、手に持てる品に並ばない");
  need(!env.go.owns4(w.s, DISH.id) && !env.go.met4(w.s, DISH.id), "買っただけで、レシピがある・会ったことになった");
  /* のぞいた → レシピを受け取った（どちらも、手に持てる理由は変わらない） */
  const met = {...w.s, met: {[DISH.id]: T0}};
  const b = at(met);
  need(b.one?.key === null && b.one.met?.id === DISH.id && !b.one.own && b.sign === "met" && b.hand && b.wear.item === hold && b.got === was.got,
    `のぞいたあとの段が違う（${JSON.stringify(b)}）`);
  const own = {...met, story: {...met.story, done: {...(met.story?.done ?? {}), [`dish:${DISH.id}`]: T0}}};
  const c = at(own);
  need(c.one?.own && c.one.at === null && c.sign === "own" && c.hand && c.wear.item === hold && c.got === was.got, `レシピを持ったあとの段が違う（${JSON.stringify(c)}）`);
  /* 食べた: 図鑑の側に移り、売っても外れない */
  const ate = {...own, dex: {...own.dex, [hold]: T0}};
  const d = at(ate);
  need(d.one?.at === T0 && d.one.wear && !d.hand && d.got === was.got + 1, `食べたあとの段が違う（${JSON.stringify(d)}）`);
  const kept = act(env, ate, {type: "shop.sell", key, n: 1});
  need(kept.ok && at(kept.s).wear.item === hold, `食べた料理の品が、売ったら外れた（${kept.why}）`);
  /* 食べる前に売った: 見かけた記録は残り、手からは外れる */
  const sold = act(env, met, {type: "shop.sell", key, n: 1});
  const e = at(sold.s);
  need(sold.ok && e.one?.met?.id === DISH.id && e.sign === "met" && !e.hand && e.wear.item === null, `手放したあとの段が違う（${JSON.stringify(e)}）`);
  return true;
});

add("WR-4 着せ替えとペットの枠は、キャラクターの有無で変えない（口はキャラクターを引かない）。キャラクターの無いテスターも、あるテスターも、同じように付けられる（V-A02-4・V-A03-1）", async (env) => {
  const p = v4Caller(env);
  for (const [tok, uid] of [["Bearer t", UID.t], ["Bearer a", UID.a]]) {
    const s = life(env, ctx({uid}));
    s.dex[`d:${STARTER}`] = T0;
    p.f.docs.set(`gameTrial/${ISL}_${uid}`, {v: s, ver: 0});
    const r = await p.post(tok, {type: "wear.set", item: `d:${STARTER}`, pet: null});
    need(r.ok && r.me.book.wear.item === `d:${STARTER}`, `${tok}: 付けられない（${r.status} ${r.why}）`);
  }
  need(p.asked.n === 0, `Ver.4 の口がキャラクターを引いた（${p.asked.n} 回）`);
  return true;
});

/* ---------------- あやと島カードとの統合（22章） ---------------- */

add("CD-1 動画素材・外食と写真素材・名所の絵は、美食家と名所写真家が返すのと同じ写真の道・配信・日付を1本で引く（カードの写真があればそれ、無ければ独自の絵。ビデオの印とカメラの印）。書類には鍵だけを持ち、写真の道を写さない（V-H03-1・V-H03-2）", (env) => {
  const pub = join(REPO, "site/public");
  for (const d of env.qg.QUIZ_DISHES4) {
    for (const head of ["v", "o"]) {
      const m = env.bv.mediaRef4(`${head}:${d.id}:2`.split(":").slice(0, head === "v" ? 3 : 2).join(":"));
      need(m && m.photo === d.photo && m.card === d.card && m.v === d.v && m.date === d.date && m.mark === "video",
        `${head}:${d.id}: 美食家の料理と違う絵`);
    }
    need(d.card === d.photo.startsWith("/travel/"), `${d.id}: カードの印が写真の置き場と合わない`);
    need(existsSync(join(pub, d.photo)), `${d.id}: 写真が無い（${d.photo}）`);
  }
  for (const lm of env.ph.landmarks4()) {
    const lv = env.ph.landmarkView(lm);
    for (const k of [`f:${lm.plot.id}:3`, `l:${lm.plot.id}`]) {
      const m = env.bv.mediaRef4(k);
      need(m && m.photo === lv.photo && m.card === lv.card && m.v === lm.plot.seen.videoId && m.date === lm.plot.seen.date &&
        m.mark === "camera", `${k}: 名所写真家の絵と違う`);
    }
  }
  let s = life(env);
  const g = gourmetBefore(env, s, ctx());
  s = finish(env, g).s;
  const p = photoBefore(env, s, ctx());
  s = finish(env, p).s;
  const b = view(env, s).book;
  for (const k of [`o:${g.dish}`, `l:${p.lm}`]) {
    need(same(findItem(b, k).art, env.bv.mediaRef4(k)), `${k}: 図鑑の絵が共通の参照と違う`);
  }
  /* 操作の控え（ops）は、同じ番号の2度目に返す答えの写しなので除く */
  const doc = JSON.stringify({...s, ops: []});
  need(!/\.webp|\/travel\/|\/guide\/|\/game\/lo\//.test(doc), "書類に写真の道を写した（同じ画像を二重に持つ）");
  return true;
});

add("CD-2 ゲームの素材を手に入れても、記念のカード・投げ銭の台帳・キャラクターの書類に触らない（カードの持ち主にならず、合わせる権利も付かない）。記念のカードはゲームの売店・市場に出せない（V-H03-3・V-H03-4）", (env) => {
  const cards = /islandCards|islandStreamEventImage|islandTips|islandCharacter|islandDonors/;
  const hits = V4.filter((n) => cards.test(env.textOf(n)));
  need(!hits.length, `Ver.4 の遊びがカード・台帳・キャラクターの置き場を読む・書く: ${hits}`);
  for (const key of ["card:abc__def", "c:abc", "k:abc"]) {
    for (const body of [{type: "shop.sell", key, n: 1}, {type: "market.list", key, lot: 1, step: 0},
      {type: "shop.buy", key, n: 1}]) {
      need(!env.en.parseAct4({op: newOp(), ...body}, env.reg), `カードの鍵を受ける: ${body.type} ${key}`);
    }
  }
  return true;
});

add("CD-3 ゲームの口の答えは、素材の絵と出典（配信と日付）だけを返し、カードの持ち主・視聴者さんの名前・チャンネル・uid を返さない（V-H03-5）", async (env) => {
  const p = v4Caller(env);
  const s = life(env, ctx({uid: UID.a}));
  const ks = allKeys(env);
  s.dex = Object.fromEntries(ks.map((k, i) => [k, T0 - i * MIN]));
  p.f.docs.set(`gameTrial/${ISL}_${UID.a}`, {v: s, ver: 0});
  const body = await p.me("Bearer a");
  const text = JSON.stringify(body);
  need(!text.includes(UID.a) && !text.includes(CHANNELS["Bearer a"]), "答えに uid かチャンネルが入った");
  const badKeys = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        if (/^(uid|channelId|owner|holder|holders|donor|tipper|icon)$/i.test(k)) badKeys.push(k);
        walk(x);
      }
    }
  };
  walk(body);
  need(!badKeys.length, `人を指す欄がある: ${badKeys}`);
  const ok = new Set(["key", "at", "name", "best", "n", "failed", "src", "art", "wear", "walk", "items", "street", "met"]);
  const items = [];
  const each = (xs) => xs.forEach((x) => {
    items.push(x);
    if (x.items) each(x.items);
  });
  body.me.book.parts.forEach((pp) => each(pp.items));
  for (const x of items) {
    const extra = Object.keys(x).filter((k) => !ok.has(k));
    need(!extra.length, `図鑑の項目に ${extra} がある（${x.key}）`);
    if (x.art) need(same(Object.keys(x.art).sort(), ["card", "date", "mark", "photo", "v"]), `絵の欄: ${Object.keys(x.art)}`);
    if (x.src) need(Object.keys(x.src).every((k) => ["date", "v", "t"].includes(k)), `出典の欄: ${Object.keys(x.src)}`);
  }
  return true;
});

add("WR-5 ペットの趣味が閉じているあいだは、迎えていた子・連れていた子を、着せ替え・図鑑の「連れて歩ける」・アラートの札・ペットの欄に出さず、着せ替えでも選べない。書類（迎えた子・様子・連れていた子）は変えず、趣味が開けば同じ子がそのまま出る（V-C09-5 の改め。#1872・決定の記録 0098）", (env) => {
  const P = env.rules.PETS[0].id;
  const s = life(env);
  s.dex[`d:${STARTER}`] = T0;
  s.dex[`p:${P}`] = T0;
  s.pets = [P];
  s.petState = {[P]: {bond: 12, energy: 3, energyAt: T0, full: 40, fullAt: T0}};
  s.wear = {...s.wear, pet: P};
  need(!s.hobbies.pet, "見本が崩れている（ペットの趣味が開いている）");
  const keep = (x) => JSON.stringify({pets: x.pets, petState: x.petState, pet: x.wear.pet});
  const was = keep(s);
  const walkOf = (x) => view(env, x).book.parts.find((pp) => pp.id === "pet").items.filter((i) => i.walk).map((i) => i.key);
  /* 閉じている: どこにも出ない */
  const v0 = view(env, s);
  need(v0.book.wear.pet === null, `閉じているのに着せ替えに子が出る（${v0.book.wear.pet}）`);
  need(!walkOf(s).length, `閉じているのに連れて歩ける子がいる（${walkOf(s)}）`);
  need(env.al.alertCard4(s).pet === null, "閉じているのにアラートの札に子が出る");
  need(!(v0.pet?.pets ?? []).length, "閉じているのにペットの欄に子が出る");
  const r1 = act(env, s, {type: "wear.set", item: null, pet: P});
  need(!r1.ok && r1.why === "no-pet", `閉じているのに子を選べた（${r1.why}）`);
  const r2 = act(env, s, {type: "wear.set", item: `d:${STARTER}`, pet: null});
  need(r2.ok && r2.s.wear.item === `d:${STARTER}`, `閉じているあいだ品を付けられない（${r2.why}）`);
  need(keep(r2.s) === was && keep(s) === was, "閉じているあいだに書類（迎えた子・様子・連れていた子）が変わった");
  need(view(env, r2.s).book.wear.pet === null, "品を付け替えたら閉じた子が出た");
  /* 開く: 同じ子がそのまま戻る */
  const o = clone(r2.s);
  o.hobbies = {...o.hobbies, pet: {at: T0, by: "level"}};
  const v1 = view(env, o);
  need(v1.book.wear.pet === P, `開いても連れていた子が戻らない（${v1.book.wear.pet}）`);
  need(same(walkOf(o), [`p:${P}`]), `開いても連れて歩ける子に戻らない（${walkOf(o)}）`);
  need(env.al.alertCard4(o).pet === P, "開いてもアラートの札に子が戻らない");
  need(same((v1.pet?.pets ?? []).map((x) => x.id), [P]) && v1.pet.pets[0].bond === 12, "開いてもペットの欄に同じ子が戻らない");
  const r3 = act(env, o, {type: "wear.set", item: null, pet: P});
  need(r3.ok && r3.s.wear.pet === P, `開いたのに子を選べない（${r3.why}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const join2 = (...ps) => Object.assign({}, ...ps);
const breaks = {
  "bk-part": {why: "地域の素材を料理の部に入れる（表1-5 と違う部）",
    patches: B("game/v4/book", "{ head: \"m\", part: \"trip\", best: false, wear: false }",
      "{ head: \"m\", part: \"cook\", best: false, wear: false }"),
    red: ["BK-1"]},
  "bk-buy": {why: "市場で買った料理を図鑑に載せる",
    patches: B("game/v4/parts/market", "(0, bag_1.addItem4)(s, island, b.key, f.bought, c.now);",
      "(0, bag_1.addItem4)(s, island, b.key, f.bought, c.now);\n        s.dex = Object.assign(Object.assign({}, s.dex), { [b.key.split(\":\").slice(0, 2).join(\":\")]: c.now });"),
    red: ["BK-2", "BK-11"]},
  "bk-nohand": {why: "手元に在るだけの品は付けられない（前の形）",
    patches: B("game/v4/book", " || inHand4(s, dexKey) > 0;", ";"),
    red: ["BK-2", "BK-11", "BK-12", "WR-2"]},
  "bk-nodrop": {why: "手元から無くなっても、着せ替えから外さない",
    patches: B("game/v4/book", "s.wear = Object.assign(Object.assign({}, s.wear), { item: null });\n    return true;", "return false;"),
    red: ["BK-11"]},
  "bk-dropown": {why: "自分で載せた品も、手元から無くなったら外す",
    patches: B("game/v4/book", "typeof item !== \"string\" || mayHold4(s, item)", "typeof item !== \"string\" || inHand4(s, item) > 0"),
    red: ["BK-10", "BK-11", "BK-12", "WR-1", "WR-3", "WR-4", "WR-5"]},
  "bk-star": {why: "手元の数を、星のちがう品で合わせない（最初の1種類だけ見る）",
    patches: B("game/v4/book", "n += have;", "n = n || have;"),
    red: ["BK-11"]},
  "bk-settleall": {why: "買った珍品（手に入れた時刻を持つ）も、次の取引で図鑑に載せる",
    patches: B("game/v4/book", "[`r:${id}`]) !== undefined)\n            continue;", "[`r:${id}`]) === \"x\")\n            continue;"),
    red: ["BK-2", "BK-10", "BK-11"]},
  "bk-best": {why: "最高品質を、いまの星で上書きする",
    patches: B("game/v4/book", "if (star > was)", "if (star !== was)"),
    red: ["BK-3"]},
  "bk-sell": {why: "品を持ち物から出したら、図鑑の記録も消す",
    patches: B("game/v4/bag", "const box = Object.assign({}, (rare ? s.rares : s.bag));",
      "if (s.dex) delete s.dex[key.split(\":\").slice(0, 2).join(\":\")];\n    const box = Object.assign({}, (rare ? s.rares : s.bag));"),
    red: ["BK-2", "BK-3", "BK-10", "BK-11", "WR-3"]},
  "bk-src": {why: "旅の記録の都市に、元になった配信を付けない",
    patches: B("game/v4/bookview", "fill: () => ({ name: c.name, src: c.src }) });", "fill: () => ({ name: c.name }) });"),
    red: ["BK-4"]},
  "bk-order": {why: "載ったものを古い順に並べる",
    patches: B("game/v4/bookview", ".sort((a, b) => Number(b.x.at) - Number(a.x.at) || a.i - b.i)",
      ".sort((a, b) => Number(a.x.at) - Number(b.x.at) || a.i - b.i)"),
    red: ["BK-5"]},
  "bk-own": {why: "持っているがまだ作っていないレシピも、影絵にする",
    patches: B("game/v4/bookview", "        if (x.own)", "        if (false && x.own)"),
    red: ["BK-8", "BK-9", "BK-12"]},
  "bk-how": {why: "開いていないレシピの開き方を、どれも「レシピ屋で買う」にする",
    patches: B("game/v4/bookview", "it.how = HOW_OF4[w.where];", "it.how = \"shop\";"),
    red: ["BK-8"]},
  "bk-shelf": {why: "直す前: 棚に並んでいなくても、章が渡さないレシピは全部「レシピ屋で買える」と言う",
    patches: B("game/v4/bookview", "it.how = HOW_OF4[w.where];", "it.how = r.story ? \"story\" : \"shop\";"),
    red: ["BK-8"]},
  "bk-how2": {why: "料理のほかの部の影絵に、手に入れ方を付けない（直す前）",
    patches: B("game/v4/bookview", "if (it.at === null)\n        it.how = how;", "if (false)\n        it.how = how;"),
    red: ["BK-8"]},
  "bk-met": {why: "のぞいて見かけた料理を、図鑑に残さない",
    patches: B("game/v4/bookview", "typeof met === \"number\" ?", "false ?"),
    red: ["BK-9", "BK-12"]},
  "bk-boughtmet": {why: "動画素材を手元に持つだけで、見かけたことにする（看板が影絵に変わる）",
    patches: B("game/v4/gourmet", "typeof ((_a = s.met) === null || _a === void 0 ? void 0 : _a[dish]) === \"number\"", "Object.keys(s.bag || {}).some((k) => k.startsWith(`v:${dish}:`))"),
    red: ["BK-12"]},
  "bk-lv": {why: "見かけた料理が、いつレシピ屋に並ぶかを返さない（直す前）",
    patches: B("game/v4/bookview", "row.level > lv", "false"),
    red: ["BK-9"]},
  "bk-dine": {why: "棚に並んでいない外食の料理も「レシピ屋で買える」と言う（直す前）",
    patches: B("game/v4/bookview", "HOW_OF4[where]);", "where === \"chapter\" ? \"story\" : \"shop\");"),
    red: ["BK-8"]},
  "bk-leak": {why: "影絵に鍵と名前と出典を残す",
    patches: B("game/v4/bookview", "        if (x.at !== null)\n            return Object.assign(Object.assign({}, x), kids);",
      "        if (true)\n            return Object.assign(Object.assign({}, x), kids);"),
    red: ["BK-5", "BK-8", "BK-9", "BK-12"]},
  "bk-pet": {why: "迎えた子が図鑑に初めて載っても、上乗せ（K-55）を足さない",
    patches: B("game/v4/story", "(0, mastery_1.gainHobbyXp)(s, \"pet\", (0, mastery_1.dexBonus)());",
      "(0, mastery_1.gainHobbyXp)(s, \"pet\", 0);"),
    red: ["BK-6"]},
  "bk-coin": {why: "図鑑に初めて載ったら、コインを10付ける",
    patches: B("game/v4/book", "if (first)\n        s.dex = ", "if (first)\n        s.coins = (Number(s.coins) || 0) + 10, s.dex = "),
    red: ["BK-6"]},
  "bk-ops": {why: "図鑑を書く操作の一覧から、撮影を終えるを外す",
    patches: B("game/v4/book", "\"photo.finish\": [\"l\"],", ""),
    red: ["BK-6"]},
  "bk-title": {why: "称号を受け取る操作を足す",
    patches: B("game/v4/parts/book", "ops: [wearOp],", "ops: [wearOp, Object.assign({}, wearOp, { type: \"title.claim\" })],"),
    red: ["BK-7"]},
  "wr-slot": {why: "帽子の枠を受けて書類に書く",
    patches: B("game/v4/parts/book", "s.wear = { item: b.item, pet,", "s.wear = { hat: b.hat, item: b.item, pet,"),
    red: ["WR-1"]},
  "wr-dex": {why: "図鑑に載っていない品も、品の枠に付けられる",
    patches: join2(
      B("game/v4/bookview", "return (0, book_1.mayHold4)(s, key) && holdArt4(key) !== null;",
        "return holdArt4(key) !== null;"),
      B("game/v4/parts/book", "return { ok: false, why: \"not-dex\" };", "{}")),
    red: ["BK-2", "WR-2"]},
  "wr-bag": {why: "付けた品を、持ち物にあるあいだだけ描く",
    patches: B("game/v4/bookview", "return (0, book_1.mayHold4)(s, key) && holdArt4(key) !== null;",
      "return (0, book_1.mayHold4)(s, key) && holdArt4(key) !== null &&\n        Object.keys(s.bag || {}).some((k) => k.startsWith(key + \":\"));"),
    red: ["BK-2", "BK-10", "BK-11", "BK-12", "WR-1", "WR-2", "WR-3", "WR-4", "WR-5"]},
  "wr-char": {why: "キャラクターを持つ人（テスター a）だけが付けられる",
    patches: B("game/v4/parts/book", "run(s, b) {", "run(s, b, c) {\n        if (c.uid !== \"uidAAAAAAAAAAAAAAAAAAAAAAAAA\") return { ok: false, why: \"no-character\" };"),
    red: ["BK-10", "BK-11", "BK-12", "WR-1", "WR-2", "WR-3", "WR-4", "WR-5"]},
  "wr-petshut": {why: "ペットの趣味が閉じていても、迎えた子を出して選べる（判定を外す）",
    patches: B("game/v4/bookview", "return typeof id === \"string\" && !!((_a = s.hobbies) === null || _a === void 0 ? void 0 : _a.pet) &&",
      "return typeof id === \"string\" && true &&"),
    red: ["WR-5"]},
  "cd-ref": {why: "図鑑の外食の絵を、美食家の写真と別の絵にする",
    patches: B("game/v4/bookview", "return d ? { photo: d.photo, card: d.card,", "return d ? { photo: \"/game/x.webp\", card: false,"),
    red: ["CD-1"]},
  "cd-own": {why: "図鑑の部品が、記念のカードの置き場に触る",
    patches: B("game/v4/parts/book", "name: \"book\",", "name: \"book\", side: \"islandCards\","),
    red: ["CD-2"]},
  "cd-uid": {why: "図鑑の項目に、持ち主の uid を付ける",
    patches: B("game/v4/bookview", "{ key: e.key, at: got ? Number(at) || 0 : null }",
      "{ key: e.key, at: got ? Number(at) || 0 : null, owner: s.uid }"),
    red: ["CD-3"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`BK-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の図鑑と着せ替え・あやと島カードとの統合（段10）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
