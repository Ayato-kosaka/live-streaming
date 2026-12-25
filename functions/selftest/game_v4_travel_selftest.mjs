/**
 * **島のくらし Ver.4 の旅歩きと趣味の習熟度が、仕様（`docs/island-game-v4.md` 10章・16章）どおりか。**
 * （段4。#1765）
 *
 *     node functions/selftest/game_v4_travel_selftest.mjs
 *     BREAK=tr-early node functions/selftest/game_v4_travel_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **旅の式は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1・SIM-2）。
 *
 * 足（確かめ）は条ごと。名前の頭は 旅 TR・都市の中身 CT・習熟度の上乗せ LB・珍品 RA・習熟度 XP・
 * 行動の数え EV・スタミナ ST・移行の形 MIG・試算との突き合わせ SIM。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {
  copy,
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

const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k)));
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
  const holder = {};
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    st: one("game/v4/stamina"),
    tr: one("game/v4/travel"),
    ma: one("game/v4/mastery"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    cat: one("game/v4/catalog"),
    ga: one("game/v4/gather"),
    co: one("game/v4/cook"),
    c4: one("game/v4/content4"),
    it: one("game/v4/items"),
    rules: one("game/rules.gen"),
    mig: one("game/v4/migrate"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
    /** 細工を足して読み直す（K の差し替え。J-6・J-7・SIM-1） */
    with: (extra) => envOf(merge(patches, extra)),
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
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTTRAVELTRAVELTRAV";
const W1 = {island: ISL, landmarks: 1};
const RIDES = ["walk", "bus", "mini", "flix"];

let opN = 0;
const newOp = () => `op-travel-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const total = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
const sorted = (o) => Object.fromEntries(Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)));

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

/** 取引の頭を通した、その日の書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/**
 * 始めた人の書類。導入クエストは終えた形（旅は前に出した人）・その日のデイリーは空にして、旅の数えだけを見る。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @param {number} lv 旅歩きのレベル（K-51 のその段のはじめの経験値にする）
 * @return {object} 書類
 */
function quiet(env, c = ctx(), lv = 1) {
  const s = ownAll(env.en.fresh4(c.uid, c.now), c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(env.K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  s.xp = {...s.xp, travel: env.K["K-51"].cum[lv - 1]};
  return me(env, s, c);
}
/** 画面に返す形の旅歩きの欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).travel;
const go = (city, ride) => ({type: "trip.go", city, ride});
const take = (slot) => ({type: "trip.take", slot});
const capLv = (K) => K["K-51"].cap;
/**
 * 旅歩きのレベルの上乗せ（V-C02-7）を、この見張りが K-22 の `levelBonus` から別に読む（Lv1 から順。表より上は最後の数）。
 * @param {object} K K
 * @param {number} lv レベル
 * @return {number} 枚数
 */
function bonusOf(K, lv) {
  const t = K["K-22"].levelBonus ?? [];
  return t.length ? t[Math.min(lv, t.length) - 1] : 0;
}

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

/* ---------------- 旅（10章 V-C01） ---------------- */

add("TR-1 都市と乗り物を選んで出し、待って、受け取る。時間は K-21 の4段（はじめての旅だけ K-83）。旅のあいだもほかの操作ができ、取り消す操作は無い（V-C01-1・V-C01-2・V-C01-3）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  const v0 = view(env, s0, c);
  need(same(v0.rides.map((r) => r.id), RIDES) && v0.rides.every((r) => r.min === K["K-21"][r.id]),
    "乗り物の4段とかかる時間が K-21 と違う");
  need(same(v0.rides.map((r) => r.name), ["徒歩", "市バス", "ミニバス", "FlixBus"]), "乗り物の4段の名前が違う");
  const a = act(env, s0, go("tirana", "walk"), c);
  need(a.ok, `旅に出せない（${a.why}）`);
  const t = a.s.trips["trip-1"];
  need(a.got.sent.slot === "trip-1" && t.startedAt === c.now && t.endsAt === c.now + K["K-21"].walk * MIN &&
    a.got.sent.endsAt === t.endsAt, "出発と帰る時刻が K-21 と違う");
  /* 旅のあいだも採集できる（キャラクターは島に残る） */
  const p = env.en.view4(a.s, c, env.reg).gather.points.find((x) => x.kind === "pick");
  const b = act(env, a.s, {type: "gather", point: p.id}, c);
  need(b.ok && b.s.trips["trip-1"], `旅のあいだにほかの操作ができない（${b.why}）`);
  const part = env.parts.PARTS.find((x) => x.name === "travel");
  need(part && same(part.ops.map((o) => o.type).sort(), ["trip.go", "trip.take"]),
    "旅歩きの操作が「出す・受け取る」の2つでない（取り消すなどが在る）");
  const stray = Object.keys(env.reg.ops).filter((k) => /^trip\./.test(k) && !["trip.go", "trip.take"].includes(k));
  need(!stray.length, `旅を動かす操作がほかに在る: ${stray.join(",")}`);
  const r = act(env, b.s, take("trip-1"), ctx({now: t.endsAt}));
  need(r.ok, `帰った旅を受け取れない（${r.why}）`);
  const got = r.got.trip;
  need(total(got.items) === K["K-22"].items.walk && got.coins === K["K-22"].coins.walk,
    "持ち帰りの数とコインが K-22 と違う");
  for (const [k, n] of Object.entries(got.items)) {
    need((r.s.bag[k] ?? 0) - (b.s.bag[k] ?? 0) === n && r.s.bagAt[k] === t.endsAt, `${k} が持ち物に入らない`);
  }
  need(r.s.coins - b.s.coins === got.coins + (r.got.progress?.coins ?? 0), "コインが入らない");
  need(!r.s.trips["trip-1"] && !view(env, r.s, ctx({now: t.endsAt})).trips.length, "受け取った旅が残った");
  /* はじめての旅（旅に出るをまだしていない人）だけは、どの乗り物でも K-83 の長さで帰る。画面に出す時間も同じ。持ち帰る数と
     コインは変わらず、2回目からは K-21（決定の記録 0115） */
  const first = K["K-83"].min;
  need(first > 0 && first < K["K-21"].walk, `はじめての旅の長さ ${first} 分が、徒歩より短くない`);
  for (const ride of ["walk", "bus"]) {
    const s1 = copy(s0);
    s1.intro = {done: {}, seen: {}};
    need(view(env, s1, c).rides.every((x) => x.min === first), "はじめての旅の前に、画面の時間が K-83 でない");
    const g = act(env, s1, go("tirana", ride), c);
    need(g.ok && g.got.sent.endsAt === c.now + first * MIN && g.s.trips["trip-1"].endsAt === g.got.sent.endsAt,
      `はじめての旅（${ride}）の帰る時刻が K-83 でない`);
    need(total(g.s.trips["trip-1"].haul.items) === K["K-22"].items[ride], "はじめての旅の持ち帰る数が違う");
    need(view(env, g.s, c).rides.every((x) => x.min === K["K-21"][x.id]), "出したあとも、画面の時間がはじめての旅のまま");
  }
  return true;
});

add("TR-2 帰る前には受け取れない。帰ったあとは、受け取るまでいつまでも待つ（V-C01-3）", (env) => {
  const s0 = quiet(env);
  const a = act(env, s0, go("tirana", "bus"));
  const end = a.s.trips["trip-1"].endsAt;
  need(!view(env, a.s, ctx({now: end - 1})).trips[0].ready && view(env, a.s, ctx({now: end})).trips[0].ready,
    "帰ったかの印が帰る時刻とずれる");
  for (const now of [T0, T0 + MIN, end - 1]) {
    const e = act(env, a.s, take("trip-1"), ctx({now}));
    need(!e.ok && e.why === "not-yet" && e.s.trips["trip-1"] && same(e.s.bag, a.s.bag) && e.s.coins === a.s.coins,
      `帰る前（${(now - T0) / MIN} 分）に受け取れた（${e.why}）`);
  }
  const late = act(env, a.s, take("trip-1"), ctx({now: end + 400 * DAY}));
  need(late.ok && total(late.got.trip.items) === env.K["K-22"].items.bus, `400日後に受け取れない（${late.why}）`);
  const none = act(env, a.s, take("trip-2"), ctx({now: end}));
  need(!none.ok && none.why === "no-trip", `旅の無い旅枠を受け取れた（${none.why}）`);
  need(env.en.parseAct4({type: "trip.take", op: newOp(), slot: "hen-1"}, env.reg) === null &&
    env.en.parseAct4({type: "trip.take", op: newOp()}, env.reg) === null, "旅枠でない本文を受けた");
  return true;
});

add("TR-3 中身は出発で決まる: 離れて戻っても・受け取る時機と取引の種が違っても・時間を縮めても・同じ番号の2度目でも引き直さない（V-C01-6・V-E04-1）", (env) => {
  const K = env.K;
  const s0 = quiet(env, ctx({seed: 11}), 4);
  for (const [city, ride] of [["skopje", "bus"], ["tirana", "flix"]]) {
    const a = act(env, s0, go(city, ride), ctx({seed: 11}));
    need(a.ok, `出せない（${a.why}）`);
    const rec = copy(a.s.trips["trip-1"]);
    need(total(rec.haul.items) === K["K-22"].items[ride] && rec.xp === K["K-26"][ride] && typeof rec.hit === "boolean",
      "出発で中身を決めて書類に残さない");
    const back = me(env, a.s, ctx({now: T0 + 30 * MIN, seed: 99}));
    need(same(back.trips["trip-1"], rec), "開き直すと旅の中身が変わった");
    const end = rec.endsAt;
    const outs = [[end, 1], [end + 3 * H, 2], [end + 2 * DAY, 3]].map(([now, seed]) =>
      act(env, back, take("trip-1"), ctx({now, seed})));
    /* 時間短縮（ジュエル・広告）で帰る時刻を縮めた形 */
    const short = copy(back);
    short.trips["trip-1"].endsAt = T0 + 31 * MIN;
    outs.push(act(env, short, take("trip-1"), ctx({now: T0 + 31 * MIN, seed: 4})));
    for (const o of outs) {
      need(o.ok, `受け取れない（${o.why}）`);
      need(same(sorted(o.got.trip.items), sorted(rec.haul.items)) && o.got.trip.coins === rec.haul.coins,
        `受け取る時機・種・時間短縮で持ち帰りが変わった: ${JSON.stringify(o.got.trip.items)} / ${JSON.stringify(rec.haul.items)}`);
      need(o.got.trip.xp === outs[0].got.trip.xp && o.got.trip.rare === outs[0].got.trip.rare,
        "受け取る時機・種・時間短縮で経験値か珍品が変わった");
    }
    const op = newOp();
    const o1 = act(env, back, {...take("trip-1"), op}, ctx({now: end}));
    const o2 = act(env, o1.s, {...take("trip-1"), op}, ctx({now: end + H, seed: 5}));
    need(o2.again && same(o2.got, o1.got) && same(o2.s.bag, o1.s.bag), "同じ番号の2度目で引き直した");
  }
  return true;
});

add("TR-4 同時に出せる数は島の旅枠の数。旅枠は一人ずつで、ほかの人と取り合わない（V-C01-4）", async (env) => {
  const tr = env.tr;
  const W3 = {...W1, tripSlots: 3};
  let s = quiet(env, ctx({world: W3}));
  for (const [i, city] of ["tirana", "skopje", "tirana"].entries()) {
    const r = act(env, s, go(city, "walk"), ctx({world: W3}));
    need(r.ok && r.got.sent.slot === `trip-${i + 1}`, `${i + 1} 本目を出せない（${r.why}）`);
    s = r.s;
  }
  const full = act(env, s, go("skopje", "walk"), ctx({world: W3}));
  need(!full.ok && full.why === "full", `旅枠を超えて出せた（${full.why}）`);
  const one = act(env, quiet(env), go("tirana", "walk"));
  const one2 = act(env, one.s, go("skopje", "walk"));
  need(!one2.ok && one2.why === "full", "島の旅枠が読めないときに、はじめの1つより多く出せた");
  const t2 = T0 + env.K["K-21"].walk * MIN;
  const back = act(env, s, take("trip-2"), ctx({now: t2, world: W3}));
  const again = act(env, back.s, go("skopje", "bus"), ctx({now: t2, world: W3}));
  need(again.ok && again.got.sent.slot === "trip-2", "受け取って空いた旅枠に出せない");
  const T = 1;
  need(tr.tripSlotsOf({}) === 1 && tr.tripSlotsOf(null) === 1 && tr.tripSlotsOf({"trip-2": T}) === 2 &&
    tr.tripSlotsOf({"hen-2": T, "hen-3": T}) === 3 && tr.tripSlotsOf({"trip-2": T, "hen-2": T}) === 2 &&
    tr.tripSlotsOf({"field-1": T, "stove-2": T}) === 1, "島の書類から旅枠の数を読み違える");
  /* 口を通して: 島に旅枠が2つ。あやととテスターが、それぞれ2本ずつ出せる */
  const f = makeDb();
  const {call} = v4Caller(env, f);
  await f.db.doc(`gameIsland/${ISL}`).set({island: ISL, open: {"hen-2": T0 - DAY}});
  f.stats.writes.length = 0;
  for (const who of ["Bearer owner", "Bearer t"]) {
    // 口が作る始めた人の書類が持つ行き先は、第2話が渡すティラナだけ（ほかはレシピ屋で買う。決定の記録 0092）
    for (const city of ["tirana", "tirana"]) {
      const r = await call("POST", "/game/v4/act", who, {...go(city, "walk"), op: newOp()});
      need(r.status === 200 && r.body.ok, `${who}: ${city} へ出せない（${r.status}・${r.body.why}）`);
    }
    const r3 = await call("POST", "/game/v4/act", who, {...go("tirana", "walk"), op: newOp()});
    need(r3.body.ok === false && r3.body.why === "full", `${who}: 島の旅枠を超えて出せた`);
    const m = await call("GET", "/game/v4/me", who);
    need(m.body.me.travel.slots === 2 && m.body.me.travel.trips.length === 2, `${who}: 画面の旅枠が島と違う`);
  }
  need(f.stats.writes.length && f.stats.writes.every((p) => p.startsWith("gameTrial/")),
    `旅で人ごとの書類の外に書いた: ${[...new Set(f.stats.writes)].join(",")}`);
  return true;
});

add("TR-5 画面には都市・乗り物・かかる時間と帰る時刻だけを出し、持ち帰る数・確率・山札の種を返さない（V-C01-5・V-C02-6）", (env) => {
  const s0 = quiet(env, ctx({seed: 123456}), 4);
  const a = act(env, s0, go("tirana", "flix"), ctx({seed: 123456}));
  need(a.ok, `出せない（${a.why}）`);
  const whole = env.en.view4(a.s, ctx(), env.reg);
  const v = whole.travel;
  need(same(Object.keys(a.got.sent).sort(), ["city", "endsAt", "ride", "slot"]), "出したときに中身を返した");
  need(same(Object.keys(v.trips[0]).sort(), ["city", "endsAt", "old", "ready", "ride", "slot", "startedAt"]),
    `出ている旅に余計な欄: ${Object.keys(v.trips[0]).join(",")}`);
  // owned: 行き先を持っているか（レシピ屋で買って物語を終えたか。決定の記録 0092）。数や確率ではない
  need(v.cities.every((c) => same(Object.keys(c).sort(), ["id", "lv", "name", "open", "owned", "rares"])) &&
    v.rides.every((r) => same(Object.keys(r).sort(), ["id", "lv", "min", "name", "open"])),
    "都市・乗り物に数や確率の欄が在る");
  const txt = JSON.stringify(whole);
  for (const word of ["\"haul\"", "\"hit\"", "\"drawn\"", "\"decks\"", String(a.s.decks.tirana.seed)]) {
    need(!txt.includes(word), `画面に ${word} を返した`);
  }
  return true;
});

add("TR-6 同じ長さなら、都市によらず食材の数・コイン・経験値・時間が同じ（V-C02-1・V-C02-4・V-C02-5・K-21・K-22・K-26）", (env) => {
  const K = env.K;
  const s0 = quiet(env, ctx(), capLv(K));
  const plus = bonusOf(K, capLv(K));
  for (const c of env.tr.CITIES4) {
    for (const ride of RIDES) {
      const r = act(env, copy(s0), go(c.id, ride));
      need(r.ok, `${c.id}・${ride}: 出せない（${r.why}）`);
      const t = r.s.trips["trip-1"];
      need(total(t.haul.items) === K["K-22"].items[ride] + plus && t.haul.coins === K["K-22"].coins[ride] &&
        t.xp === K["K-26"][ride] && t.endsAt - t.startedAt === K["K-21"][ride] * MIN,
      `${c.id}・${ride}: 規模が長さで決まらない（食材 ${total(t.haul.items)}・コイン ${t.haul.coins}・経験値 ${t.xp}）`);
    }
  }
  const k = K["K-22"];
  for (let i = 1; i < RIDES.length; i++) {
    const [p, q] = [RIDES[i - 1], RIDES[i]];
    need(K["K-21"][q] > K["K-21"][p] && k.items[q] > k.items[p] && k.coins[q] > k.coins[p],
      `${q} が ${p} より長いのに、量かコインが多くない`);
  }
  return true;
});

add("TR-7 都市は配信の順に並び、乗り物の段とともに旅歩きのレベル（K-25）で開く。開いたら受け取りで知らせる（V-C02-2・V-C02-7）", (env) => {
  const K = env.K;
  const k25 = K["K-25"];
  const ids = env.tr.CITIES4.map((c) => c.id);
  need(same(ids, ["tirana", "skopje", "sofia", "bucharest", "timisoara", "belgrade"]), `都市が配信の順でない: ${ids}`);
  need(ids.length === k25.cities.length, "都市の数と K-25 の都市の行の数が違う");
  for (let lv = 1; lv <= capLv(K); lv++) {
    const s = quiet(env, ctx(), lv);
    const v = view(env, s);
    need(v.level === lv, `経験値 ${K["K-51"].cum[lv - 1]} が Lv${lv} にならない`);
    v.cities.forEach((c, i) => need(c.lv === k25.cities[i] && c.open === lv >= k25.cities[i],
      `Lv${lv}: ${c.id} の開き方が K-25 と違う`));
    v.rides.forEach((r) => need(r.lv === k25.vehicles[r.id] && r.open === lv >= k25.vehicles[r.id],
      `Lv${lv}: ${r.id} の開き方が K-25 と違う`));
    for (const [i, id] of ids.entries()) {
      for (const ride of RIDES) {
        const open = lv >= k25.cities[i] && lv >= k25.vehicles[ride];
        const r = act(env, s, go(id, ride));
        need(open ? r.ok : !r.ok && r.why === "level", `Lv${lv}: ${id}・${ride} を${open ? "出せない" : "出せた"}（${r.why}）`);
      }
    }
  }
  /* Lv1 の上限の手前で受け取ると Lv2 になり、Lv2 で開く都市と乗り物を知らせる */
  const s = quiet(env);
  s.xp.travel = K["K-51"].cum[1] - 1;
  const a = act(env, s, go("tirana", "walk"));
  const r = act(env, a.s, take("trip-1"), ctx({now: T0 + H}));
  const wantC = ids.filter((_, i) => k25.cities[i] === 2);
  const wantR = RIDES.filter((x) => k25.vehicles[x] === 2);
  need(r.ok && same(r.got.trip.level, {from: 1, to: 2}) && same(r.got.trip.opened, {cities: wantC, rides: wantR}),
    `レベルが上がって開いたものを知らせない: ${JSON.stringify(r.got.trip?.opened)}`);
  return true;
});

add("TR-8 一般の食材は都市ごとの山札から順にめくる。1周の割合は K-23 で、種はサーバーが決める（V-C02-6）", (env) => {
  const K = env.K;
  const d = K["K-23"].deck;
  const city = env.tr.CITIES4[0];
  const n = d.pick + d.shake + d.regionalA + d.regionalB;
  /* 1周の札（この見張りが都市の表と K-23 から組む） */
  const want = {};
  const deal = (pool, c) => pool.forEach((f, j) => {
    const k = Math.floor(c / pool.length) + (j < c % pool.length ? 1 : 0);
    if (k) want[`m:${f}`] = (want[`m:${f}`] ?? 0) + k;
  });
  deal(city.pick, d.pick);
  deal(city.shake, d.shake);
  deal([city.regional[0]], d.regionalA);
  deal([city.regional[1]], d.regionalB);
  const per = K["K-22"].items.walk;
  need(n % per === 0, "見本の前提（徒歩の数で1周が割り切れる）が崩れた");
  const order = {};
  for (const seed of [7, 8, 9]) {
    let s = quiet(env, ctx({seed}));
    let now = T0;
    const cycles = [{}, {}];
    const seq = [];
    for (let i = 0; i < (2 * n) / per; i++) {
      const a = act(env, s, go(city.id, "walk"), ctx({now, seed: seed + i}));
      need(a.ok, `出せない（${a.why}）`);
      const items = a.s.trips["trip-1"].haul.items;
      for (const [k, m] of Object.entries(items)) {
        const cy = cycles[Math.floor((i * per) / n)];
        cy[k] = (cy[k] ?? 0) + m;
        seq.push(`${k}×${m}`);
      }
      now = a.s.trips["trip-1"].endsAt;
      s = act(env, a.s, take("trip-1"), ctx({now, seed: seed + i})).s;
    }
    for (const cy of cycles) need(same(sorted(cy), sorted(want)), `1周の札が K-23 の割合でない: ${JSON.stringify(cy)}`);
    need(s.decks[city.id].drawn === 2 * n && s.decks[city.id].count === (2 * n) / per, "山札の進みを控えない");
    order[seed] = seq.join(" ");
  }
  need(new Set(Object.values(order)).size > 1, "人（取引の種）が違っても山札の並びが同じ");
  const p = env.en.parseAct4({type: "trip.go", op: newOp(), city: "tirana", ride: "walk", seed: 1, items: 99}, env.reg);
  need(p && same(p.act.body, {city: "tirana", ride: "walk"}), "本文の都市と乗り物の外（種・数）を読んだ");
  need(env.en.parseAct4({type: "trip.go", op: newOp(), city: "paris", ride: "walk"}, env.reg) === null &&
    env.en.parseAct4({type: "trip.go", op: newOp(), city: "tirana", ride: "taxi"}, env.reg) === null,
  "無い都市・乗り物を受けた");
  return true;
});

/* ---------------- 都市の中身（V-C02-3・V-C02-4） ---------------- */

add("CT-1 都市ごとに、拾う・揺するの食材と、地域の素材2種と、珍品1つ以上を決め、どれも一覧と名前の表に在る（V-C02-3）", (env) => {
  const foods = new Set(env.cat.FOODS4);
  const pools = env.ga.GATHER_FOODS;
  const pick = new Set(pools.pick.map((x) => x.food));
  const shake = new Set(pools.shake.map((x) => x.food));
  const rares = new Set(env.cat.RARES4);
  const names = view(env, quiet(env)).names;
  for (const c of env.tr.CITIES4) {
    need(c.pick.length > 0 && c.shake.length > 0 && c.pick.every((f) => pick.has(f)) && c.shake.every((f) => shake.has(f)),
      `${c.id}: 拾う・揺するの山札が無いか、その採集で出ない食材がある`);
    need(c.regional.length === 2 && c.regional.every((f) => foods.has(f) && !pick.has(f) && !shake.has(f)),
      `${c.id}: 地域の素材が2種でないか、採集で出る食材か一覧に無い食材`);
    need(c.regional.every((f) => env.co.foodClass(f) === "regional"), `${c.id}: 地域の素材を地域の値打ち（K-57）で読まない`);
    need(c.rares.length >= 1, `${c.id}: 珍品が無い`);
    for (const r of c.rares) {
      need(rares.has(r), `${c.id}: 珍品の一覧に無い ${r}`);
      const n = names.rares[r];
      need(n && n.name && n.name !== r, `${c.id}: 珍品 ${r} の名前が画面に届かない`);
    }
    const own = c.regional[0];
    need(env.cat.foodName4(own) !== own && (names.foods[own] === env.cat.foodName4(own)),
      `${c.id}: その都市の素材 ${own} の名前が画面に届かない`);
  }
  return true;
});

add("CT-2 後の都市を上位互換にしない: どの都市にもそこでしか出ない素材と珍品が在り、山札の割合と量の規模は後ろで増えない（V-C02-4・BAL-09）", (env) => {
  const K = env.K;
  const cities = env.tr.CITIES4;
  /* そこでしか出ない素材: 地域の素材の1つ目は、ほかの都市の山札のどこにも無い */
  const inDeck = (c) => new Set([...c.pick, ...c.shake, ...c.regional]);
  for (const c of cities) {
    const own = c.regional[0];
    const also = cities.filter((x) => x !== c && inDeck(x).has(own)).map((x) => x.id);
    need(!also.length, `${c.id} の素材 ${own} が ${also} でも出る`);
  }
  /* そこでしか出ない珍品: どの珍品も1つの都市にだけ在り、一覧の珍品はどれもどこかの都市に在る */
  const owner = {};
  for (const c of cities) {
    for (const r of c.rares) {
      need(!owner[r], `${r} が ${owner[r]} と ${c.id} の2つの都市に在る`);
      owner[r] = c.id;
    }
  }
  need(Object.keys(owner).length === new Set(env.cat.RARES4).size, "どの都市にも置いていない珍品がある");
  /* 山札の割合はどの都市も同じ（K-23）。違うのは中身だけ */
  const d = K["K-23"].deck;
  for (const c of cities) {
    const cards = env.tr.deckCards(c);
    const own = cards.filter((f) => f === c.regional[0]).length;
    need(cards.length === d.pick + d.shake + d.regionalA + d.regionalB && own === d.regionalA,
      `${c.id}: 山札の枚数か、その都市の素材の枚数が K-23 と違う（${cards.length}・${own}）`);
  }
  need(new Set(cities.map((c) => [...env.tr.deckCards(c)].sort().join(","))).size === cities.length, "中身が同じ都市がある");
  /* 量の規模: どのレベル・どの乗り物でも、後ろの都市の食材とコインが前の都市より多くない */
  for (let lv = 1; lv <= capLv(K); lv++) {
    for (const ride of RIDES) {
      const h = cities.map((_, i) => env.tr.haulSize(ride, i, lv));
      for (let i = 1; i < h.length; i++) {
        need(h[i].items <= h[i - 1].items && h[i].coins <= h[i - 1].coins,
          `Lv${lv}・${ride}: ${cities[i].id} の量が ${cities[i - 1].id} より多い（${h[i].items}・${h[i].coins}）`);
      }
    }
  }
  return true;
});

add("CT-3 どの都市の素材も、少なくとも1皿のレシピが使う。足した皿は配信で作った料理の記録に在る（BAL-09・V-C03-7）", (env) => {
  const recipes = env.co.RECIPES4;
  const foods = new Set(env.cat.FOODS4);
  for (const c of env.tr.CITIES4) {
    const own = c.regional[0];
    const by = recipes.filter((r) => (r.uses[own] ?? 0) > 0).map((r) => r.id);
    need(by.length > 0, `${c.id}: その都市の素材 ${own} を使うレシピが無い`);
  }
  for (const r of recipes) {
    need(Object.keys(r.uses).every((f) => foods.has(f)), `${r.id}: 一覧に無い食材を使う`);
    need(env.cat.isDish(r.id) && env.cat.knownBagKey4(`d:${r.id}:1`), `${r.id}: 料理の一覧に無い`);
  }
  /* 足した皿（いまの料理の表に無いもの）は、料理の記録（site/content/recipes.ts）の slug */
  const now = new Set(env.rules.GAME_RECIPES.map((r) => r.slug));
  const added = recipes.filter((r) => !now.has(r.id));
  need(added.length === env.c4.NEW_DISHES4.length, "足した皿の数が中身の表と違う");
  for (const r of added) need(RECIPE_SRC.includes(`slug: "${r.id}",`), `${r.id}: 配信で作った料理の記録に無い`);
  return true;
});

/* ---------------- 習熟度の上乗せ（V-C02-7） ---------------- */

add("LB-1 旅歩きのレベルの上乗せは K-22 の levelBonus のとおりの決まった数で、どの乗り物にも付き、山札の続きからめくる。コインには付けない（V-C02-7）", (env) => {
  const K = env.K;
  const t = K["K-22"].levelBonus;
  need(Array.isArray(t) && t.length === capLv(K) && t.some((n) => n > 0), "K-22 に上乗せの表が無い");
  need(t.every((n, i) => Number.isInteger(n) && n >= 0 && (i === 0 || n >= t[i - 1])), "上乗せがレベルとともに減る");
  const city = env.tr.CITIES4[0];
  for (let lv = 1; lv <= capLv(K); lv++) {
    for (const ride of RIDES) {
      if (lv < K["K-25"].vehicles[ride]) continue;
      for (const seed of [7, 8, 9]) {
        const s = quiet(env, ctx({seed}), lv);
        const r = act(env, s, go(city.id, ride), ctx({seed}));
        need(r.ok, `Lv${lv}・${ride}: 出せない（${r.why}）`);
        const trip = r.s.trips["trip-1"];
        const n = K["K-22"].items[ride] + bonusOf(K, lv);
        need(total(trip.haul.items) === n, `Lv${lv}・${ride}・種 ${seed}: 食材が ${total(trip.haul.items)}（K のとおりなら ${n}）`);
        need(trip.haul.coins === K["K-22"].coins[ride], `Lv${lv}・${ride}: コインに上乗せが付いた（${trip.haul.coins}）`);
        /* 山札の続き: 1周目のはじめから n 枚が、そのまま持ち帰りになる */
        const deck = r.s.decks[city.id];
        need(deck.drawn === n, `Lv${lv}・${ride}: 山札の進みが持ち帰りの数と違う（${deck.drawn}）`);
        const want = {};
        for (let j = 0; j < n; j++) {
          const k = `m:${env.tr.cardAt4(city, deck.seed, j)}`;
          want[k] = (want[k] ?? 0) + 1;
        }
        need(same(sorted(trip.haul.items), sorted(want)), `Lv${lv}・${ride}: 上乗せの札が山札の続きでない`);
      }
    }
  }
  return true;
});

/* ---------------- 珍品（V-E04） ---------------- */

add("RA-1 珍品の当たりは出発で K-24 の確率で引き、どれかは受け取りで選ぶ。図鑑に無いものが先（市場で買って手元に在るだけのものを含む。見つけて図鑑に載る）、全部載っていれば手元に無いもの（売ったもの）。図鑑に載っていて手元に在るものは重ねて出ず、全部そうなら出ない（V-E04-1・決定の記録 0141）", (env) => {
  const K = env.K;
  const tr = env.tr;
  const s0 = quiet(env, ctx(), capLv(K));
  const N = 6000;
  for (const ride of RIDES) {
    let hits = 0;
    for (let i = 0; i < N; i++) {
      const s = copy(s0);
      const r = tr.dispatchTrip(s, "tirana", ride, 1, (i * 7919 + 13) >>> 0, T0);
      need(!("why" in r), `出せない（${r.why}）`);
      if (s.trips["trip-1"].hit) hits++;
    }
    const p = K["K-24"][ride];
    const tol = 4 * Math.sqrt((p * (1 - p)) / N) + 1e-9;
    need(Math.abs(hits / N - p) <= tol, `${ride}: 当たりの割合 ${(hits / N).toFixed(4)} が K-24 の ${p} と違う`);
  }
  /* その都市の珍品が全部、図鑑に載っていて手元にも在る都市では当たらない（どの都市にも珍品が在る。V-C02-3） */
  for (const c of tr.CITIES4) {
    const owned = {...s0, rares: Object.fromEntries(c.rares.map((r) => [r, 1])),
      dex: {...s0.dex, ...Object.fromEntries(c.rares.map((r) => [`r:${r}`, T0]))}};
    for (let i = 0; i < 200; i++) {
      const w = copy(owned);
      tr.dispatchTrip(w, c.id, "flix", 1, i, T0);
      need(!w.trips["trip-1"].hit, `${c.id}: 持てる珍品が無いのに当たった`);
    }
  }
  /* 同じ都市へ並べて出した2本が両方当たった: 先に受け取ったほうが持ち帰り、あとのほうは当たりが無くなる */
  const W2 = {...W1, tripSlots: 2};
  let s = quiet(env, ctx({world: W2}), capLv(K));
  const [rare, ...rest] = tr.findCity("tirana").rares;
  s.rares = Object.fromEntries(rest.map((x) => [x, 1]));
  s = act(env, s, go("tirana", "flix"), ctx({world: W2})).s;
  s = act(env, s, go("tirana", "flix"), ctx({world: W2})).s;
  s.trips["trip-1"].hit = true;
  s.trips["trip-2"].hit = true;
  const end = s.trips["trip-2"].endsAt;
  const first = act(env, s, take("trip-2"), ctx({now: end, world: W2}));
  need(first.ok && first.got.trip.rare === rare && first.s.rares[rare] === 1, "当たった旅で、その都市の珍品を持ち帰らない");
  const second = act(env, first.s, take("trip-1"), ctx({now: end, world: W2}));
  need(second.ok && second.got.trip.rare === null && second.s.rares[rare] === 1 &&
    total(second.got.trip.items) === K["K-22"].items.flix + bonusOf(K, capLv(K)),
  "全部持っているのに、同じ珍品をもう1つ持ち帰った・食材まで無くした");
  /* 都市に珍品を足した日（決定の記録 0112）: 前からの品を持っている人は、持っている品が減らず、まだの品が次に出る */
  for (const c of tr.CITIES4) {
    for (const had of c.rares) {
      const left = c.rares.filter((x) => x !== had);
      const g = act(env, {...quiet(env, ctx(), capLv(K)), rares: {[had]: 1}}, go(c.id, "walk"));
      g.s.trips["trip-1"].hit = true;
      const got = act(env, g.s, take("trip-1"), ctx({now: g.s.trips["trip-1"].endsAt}));
      need(got.ok && got.got.trip.rare === (left[0] ?? null) && got.s.rares[had] === 1,
        `${c.id}: ${had} を持っている人の次の当たりが、まだの品でない`);
    }
    /* 売った人（図鑑に在って手元に無い）: 図鑑に無いものが先。図鑑がそろったら、売った品がまた出る。手元に在る品は二重にならない */
    if (!c.rares.length) continue; // 珍品の無い都市は CT-1・CT-2 が見る
    const dexOf = (ids) => Object.fromEntries(ids.map((r) => [`r:${r}`, T0 - 1000]));
    const next = (rares, dex) => {
      const g = act(env, {...quiet(env, ctx(), capLv(K)), rares, dex}, go(c.id, "walk"));
      g.s.trips["trip-1"].hit = true;
      const got = act(env, g.s, take("trip-1"), ctx({now: g.s.trips["trip-1"].endsAt}));
      need(got.ok, `受け取れない（${got.why}）`);
      need(Object.values(got.s.rares).every((n) => n === 1), `${c.id}: 手元に在る珍品が2つになった（${JSON.stringify(got.s.rares)}）`);
      return got.got.trip;
    };
    const [a0] = c.rares;
    const other = c.rares[1] ?? null;
    const t1 = next({}, dexOf([a0]));
    need(t1.rare === (other ?? a0) && t1.rareFirst === (other !== null), `${c.id}: 売った人の次の当たりが、図鑑に無いものからでない（${t1.rare}）`);
    const t2 = next({}, dexOf(c.rares));
    need(t2.rare === a0 && t2.rareFirst === false, `${c.id}: 図鑑がそろって全部売った人に、珍品が出ない・初めてと言う（${t2.rare}）`);
    if (other) need(next({[a0]: 1}, dexOf(c.rares)).rare === other, `${c.id}: 手元に無いほうが出ない`);
    /* 市場で買っただけの人（手元に在って、図鑑に無い）: 旅で同じ品が見つかり、図鑑に載る。手元は2つになる */
    const b0 = {...quiet(env, ctx(), capLv(K)), rares: Object.fromEntries(c.rares.map((r) => [r, 1])),
      dex: dexOf(c.rares.slice(1))};
    b0.bagAt = {...b0.bagAt, ...Object.fromEntries(c.rares.map((r) => [`r:${r}`, T0 - 1000]))};
    const bg = act(env, b0, go(c.id, "walk"));
    need(bg.s.dex[`r:${a0}`] === undefined, `${c.id}: 買っただけの珍品が、旅に出ただけで図鑑に載った`);
    bg.s.trips["trip-1"].hit = true;
    const bt = act(env, bg.s, take("trip-1"), ctx({now: bg.s.trips["trip-1"].endsAt}));
    need(bt.ok && bt.got.trip.rare === a0 && bt.got.trip.rareFirst === true && bt.s.rares[a0] === 2 && bt.s.dex[`r:${a0}`] !== undefined,
      `${c.id}: 買っただけの珍品を、旅で見つけられない（${bt.got?.trip?.rare}）`);
    /* 図鑑がそろっても、売って手元に無ければ当たりを引く */
    let again = 0;
    for (let i = 0; i < 200; i++) {
      const w = {...copy(s0), rares: {}, dex: dexOf(c.rares)};
      tr.dispatchTrip(w, c.id, "flix", 1, i, T0);
      if (w.trips["trip-1"].hit) again++;
    }
    need(again > 0, `${c.id}: 売った人に、もう当たりが出ない`);
  }
  return true;
});

add("RA-2 珍品は食材の入れ物（`bag`）に混ぜず、手元の数の欄（`rares`）と図鑑に入る。受け取りの知らせでは食材より先に置く（V-E04-2・V-E04-3）", (env) => {
  const K = env.K;
  const s0 = quiet(env, ctx(), capLv(K));
  const a = act(env, s0, go("skopje", "bus"));
  a.s.trips["trip-1"].hit = true;
  const end = a.s.trips["trip-1"].endsAt;
  const r = act(env, a.s, take("trip-1"), ctx({now: end}));
  const rare = env.tr.findCity("skopje").rares[0];
  need(r.ok && r.got.trip.rare === rare, `珍品を持ち帰らない（${r.why}）`);
  need(r.s.rares[rare] === 1 && r.s.dex[`r:${rare}`] === end && r.s.bagAt[`r:${rare}`] === end, "珍品の欄・図鑑・手に入れた時刻に入らない");
  const keys = Object.keys(r.s.bag);
  need(!keys.some((k) => k.includes(rare)) && keys.every((k) => k.startsWith("m:")),
    `珍品か食材でないものが持ち物に入った: ${keys.join(",")}`);
  need(Object.keys(r.got.trip)[0] === "rare", "受け取りの知らせで、珍品が先に無い");
  return true;
});

/* ---------------- 習熟度（16章） ---------------- */

add("XP-1 旅歩きの経験値は受け取ったときに K-26 だけ入り、初めての都市だけ K-55 を足す。出したときには入らない（V-C01-7・V-C10-4）", (env) => {
  const K = env.K;
  const W2 = {...W1, tripSlots: 2};
  let s = quiet(env, ctx({world: W2}), 4);
  const x0 = s.xp.travel;
  const a = act(env, s, go("tirana", "mini"), ctx({world: W2}));
  const b = act(env, a.s, go("tirana", "flix"), ctx({world: W2}));
  need(b.s.xp.travel === x0, "出したときに経験値が入った");
  const t1 = b.s.trips["trip-1"].endsAt;
  const t2 = b.s.trips["trip-2"].endsAt;
  const r1 = act(env, b.s, take("trip-1"), ctx({now: t1, world: W2}));
  need(r1.got.trip.xp === K["K-26"].mini + K["K-55"] && r1.s.xp.travel === x0 + K["K-26"].mini + K["K-55"] &&
    r1.got.trip.firstCity && r1.s.dex["t:tirana"] === t1, "初めての都市の旅に K-26 と K-55 が入らない");
  const r2 = act(env, r1.s, take("trip-2"), ctx({now: t2, world: W2}));
  need(r2.got.trip.xp === K["K-26"].flix && r2.s.xp.travel === r1.s.xp.travel + K["K-26"].flix &&
    !r2.got.trip.firstCity, "2度目の都市にも K-55 を足した・K-26 と違う");
  s = r2.s;
  for (const k of ["cook", "gourmet", "photo", "pet"]) {
    need(s.xp[k] === 0, `旅でほかの趣味（${k}）の経験値が動いた`);
  }
  return true;
});

add("XP-2 習熟度のレベルは経験値だけで決まり（U-03 推奨 A: 券を置かない）、下がらない（V-C10-1・V-C10-5・V-C10-6）", (env) => {
  const K = env.K;
  const {cum, cap} = K["K-51"];
  let prev = 0;
  for (let xp = 0; xp <= cum[cum.length - 1] + 500; xp += 5) {
    const lv = env.ma.hobbyLevel4({xp: {travel: xp}}, "travel");
    need(lv >= prev && lv <= cap, `経験値 ${xp} でレベルが下がった・上限を超えた`);
    prev = lv;
  }
  cum.forEach((c, i) => {
    need(env.ma.hobbyLevel4({xp: {travel: c}}, "travel") === Math.min(cap, i + 1), `K-51 の ${i + 1} 段目の境が違う`);
    if (c > 0) need(env.ma.hobbyLevel4({xp: {travel: c - 1}}, "travel") === i, `K-51 の ${i + 1} 段目の手前で上がった`);
  });
  /* 券のような2つ目の条件を見ない: 図鑑・持ち物・券らしい欄が空でも、経験値どおりのレベル */
  const bare = {xp: {travel: cum[5]}, dex: {}, bag: {}, tickets: {travel: 0}};
  need(env.ma.hobbyLevel4(bare, "travel") === 6, "経験値の外の条件でレベルを止めた");
  /* 足す口は、負の数・数でないものでもレベルを下げない */
  const s = {xp: {travel: cum[3]}};
  for (const n of [-1000, -1, NaN, Infinity, "x", 0.9]) {
    const g = env.ma.gainHobbyXp(s, "travel", n);
    need(g.to >= g.from && s.xp.travel >= cum[3] && Number.isFinite(s.xp.travel), `${n} を足すとレベルが下がった・壊れた`);
  }
  const g = env.ma.gainHobbyXp(s, "travel", 2.7);
  need(g.xp === 2 && s.xp.travel === cum[3] + 2, "経験値の端数を切り捨てない");
  /* 書類の旅の経験値が負でも（壊れた書類）、受け取りでレベルを下げない */
  const q = quiet(env, ctx(), 3);
  const a = act(env, q, go("tirana", "walk"));
  a.s.trips["trip-1"].xp = -9999;
  const r = act(env, a.s, take("trip-1"), ctx({now: T0 + H}));
  need(r.ok && r.s.xp.travel >= q.xp.travel && r.got.trip.level.to >= r.got.trip.level.from, "受け取りでレベルが下がった");
  return true;
});

const K51 = "\"K-51\": { \"cum\": [0, 60, 160, 320, 600, 1200, 2300, 4000, 6600, 10500], \"cap\": 10 },";
add("XP-3 J-7 の答えが B になっても、K-51 の差し替えだけで、レベルと開く都市・乗り物が替わる", (env) => {
  const fast = [0, 30, 80, 160, 300, 600, 1000, 1600, 2500, 4000];
  const e2 = env.with({"game/v4/k.gen": [[K51, `"K-51": { "cum": ${JSON.stringify(fast)}, "cap": 10 },`]]});
  need(same(e2.K["K-51"].cum, fast), "見本の差し替えが当たらない");
  const k25 = e2.K["K-25"];
  for (let i = 0; i < fast.length; i++) {
    const s = quiet(e2);
    s.xp.travel = fast[i];
    const v = view(e2, s);
    need(v.level === i + 1, `差し替えた K-51 で、経験値 ${fast[i]} が Lv${i + 1} にならない（${v.level}）`);
    need(v.rides.every((r) => r.open === i + 1 >= k25.vehicles[r.id]), `Lv${i + 1}: 乗り物の開き方が差し替えに付いてこない`);
    const r = act(e2, s, go("tirana", "flix"));
    need(r.ok === i + 1 >= k25.vehicles.flix, `Lv${i + 1}: FlixBus の出せる・出せないが差し替えに付いてこない`);
  }
  return true;
});

/* ---------------- 行動の数え（導入クエスト・デイリー） ---------------- */

/**
 * 導入クエストの途中（旅に出る手順の手前）の書類。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @return {object} 書類
 */
function introAt(env, c) {
  const s = ownAll(env.en.fresh4(c.uid, c.now), c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: [
    task4("trip", "t:tirana", {id: "d0"})]};
  s.intro = {done: {pick: c.now, shake: c.now}, seen: {}};
  return me(env, s, c);
}

add("EV-1 出すと dispatch、2度目から dispatch2、2つ目の都市へ初めて出すと trip2city、受け取ると receiveTrip とデイリーの旅を数える（K-77・V-B02）", (env) => {
  const W2 = {...W1, tripSlots: 2};
  const c = ctx({world: W2});
  const s = introAt(env, c);
  const a = act(env, s, go("tirana", "walk"), c);
  need(a.ok && a.s.intro.done.dispatch === T0 && a.got.progress.intro.includes("dispatch"),
    "初めて旅に出して、導入クエストの手順が進まない");
  const seen = (x) => x.s.intro.seen ?? {};
  need(!seen(a).dispatch2 && !seen(a).trip2city, "1本目で「もう一度」か「2つ目の都市」を数えた");
  need(a.s.daily.tasks[0].n === 0, "出しただけでデイリーの旅を数えた（受け取ったときに数える）");
  const b = act(env, a.s, go("tirana", "walk"), c);
  need(seen(b).dispatch2 === 1 && !seen(b).trip2city, "同じ都市へもう一度出して、dispatch2 だけを数えない");
  const t = b.s.trips["trip-1"].endsAt;
  need(t === T0 + env.K["K-83"].min * MIN, "はじめての旅が K-83 の長さで帰らない");
  const r = act(env, b.s, take("trip-1"), ctx({now: t, world: W2}));
  need(r.ok && seen(r).receiveTrip === 1 && r.s.daily.tasks[0].done === t && r.got.progress.daily.includes("d0"),
    "受け取って、受け取りとデイリーの旅を数えない");
  const d = act(env, r.s, go("skopje", "walk"), ctx({now: t, world: W2}));
  need(seen(d).trip2city === 1, "2つ目の都市へ初めて出して trip2city を数えない");
  /* もう1つの枠は2回目の旅なので、K-21 の徒歩の時間で帰る */
  const t2 = T0 + env.K["K-21"].walk * MIN;
  const e = act(env, d.s, take("trip-2"), ctx({now: t2, world: W2}));
  const f = act(env, e.s, go("skopje", "walk"), ctx({now: t2, world: W2}));
  need(f.ok && seen(f).trip2city === 1, "行ったことのある都市へ出して trip2city をもう一度数えた");
  return true;
});

const STEP3 = "{ \"stage\": 1, \"ev\": \"dispatch\", \"xp\": 50, \"label\": \"初めて旅に出る\" }";
add("EV-2 J-6 の答えが B になっても、K-77 の差し替えだけで、受け取るだけの手順に替わる", (env) => {
  const e2 = env.with({"game/v4/k.gen": [[STEP3,
    "{ \"stage\": 1, \"ev\": \"receiveTrip\", \"xp\": 50, \"label\": \"旅を受け取る\" }"]]});
  need(e2.K["K-77"][2].ev === "receiveTrip", "見本の差し替えが当たらない");
  const c = ctx();
  const s = introAt(e2, c);
  const a = act(e2, s, go("tirana", "walk"), c);
  need(a.ok && a.s.intro.done.receiveTrip === undefined, "出しただけで、受け取る手順を済ませた");
  const t = a.s.trips["trip-1"].endsAt;
  const r = act(e2, a.s, take("trip-1"), ctx({now: t}));
  need(r.ok && r.s.intro.done.receiveTrip === t && r.got.progress.intro.includes("receiveTrip"),
    "差し替えた K-77 で、受け取って手順が進まない");
  return true;
});

/* ---------------- スタミナ（V-D03） ---------------- */

add("ST-1 旅歩きはスタミナを使わない: 0 でも出せて受け取れ、出す・受け取るで量が変わらない（V-D03-2・V-D03-3）", (env) => {
  const step = env.K["K-13"].secPerPoint * 1000;
  for (const v of [0, env.K["K-11"]]) {
    const s = quiet(env);
    s.stamina = {v, at: T0};
    const a = act(env, s, go("tirana", "walk"));
    need(a.ok && env.st.staminaNow(a.s, T0) === v, `スタミナ ${v}: 出せない・量が変わった（${a.why}）`);
    const t = a.s.trips["trip-1"].endsAt;
    const r = act(env, a.s, take("trip-1"), ctx({now: t}));
    const want = Math.min(env.K["K-11"], v + Math.floor((t - T0) / step));
    need(r.ok && env.st.staminaNow(r.s, t) === want, `スタミナ ${v}: 受け取れない・量が変わった（${r.why}）`);
  }
  const part = env.parts.PARTS.find((x) => x.name === "travel");
  need(part.ops.every((o) => !o.stamina), "旅歩きの操作がスタミナを書いている");
  return true;
});

/* ---------------- 移行の形（移行の仕様 2章 VM-16・表1-3） ---------------- */

/**
 * いまの形の書類（移行の見張り `game_v4_migrate_selftest.mjs` の見本と同じ欄）。
 * @param {object} extra 上書き
 * @return {object} 書類
 */
function oldPlayer(extra = {}) {
  return {
    island: ISL, uid: ME, made: T0 - 100 * H, coins: 100,
    bag: {"m:flour": 2}, bagAt: {"m:flour": T0 - 50 * H}, recipes: [], seen: [],
    cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0}, dex: {},
    seeds: ["flour"], fert: 0, farmN: 0, hens: {}, stoves: {}, farm: {},
    wear: {dish: null, x: 0.5, y: 0.5, s: 1}, pets: [], petState: {}, walkAt: 0,
    rares: {}, tutorial: {cook: false, errand: false},
    deck: {seed: 777, drawn: 0, count: 0}, ads: {day: "2026-12-19", n: 1},
    stall: {day: "2026-12-19", n: 2, sold: 0, coins: 0}, jewelDebt: 0,
    ops: [], rev: 3, updatedAt: T0 - H,
    ...extra,
  };
}

add("MIG-1 移行が書く旅（前の冒険）を、この段がそのまま受け取る: 持ち帰り・コイン・珍品・経験値は書いたとおり、都市の上乗せは付けない（移行の仕様 VM-16・表1-3）", (env) => {
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const raw = oldPlayer({
      hens: {"hen-1": {tier: "l", startedAt: T0 - 9 * H, endsAt: T0 - H},
        "hen-2": {tier: "m", startedAt: T0 - H, endsAt: T0 + H}},
      deck: {seed, drawn: 0, count: 0}, xp: {errand: 100, cook: 0, farm: 0, pet: 0}});
    const out = env.mig.migratePlayer(copy(raw), {now: T0});
    need(out.kind === "write", `移行が書かない（${out.kind}）`);
    if (Object.values(out.doc.trips).some((t) => t.rare)) found = out.doc;
  }
  need(found, "見本の種の中に、珍品を持ち帰る前の冒険が無い");
  const doc = found;
  need(same(Object.keys(doc.trips).sort(), ["trip-1", "trip-2"]), "旅枠の番号が野鳥の番号と揃わない");
  const allow = new Set(["city", "ride", "startedAt", "endsAt", "haul", "rare", "hit", "xp", "buff", "old"]);
  for (const t of Object.values(doc.trips)) {
    const extra = Object.keys(t).filter((k) => !allow.has(k));
    need(!extra.length, `移行が、この段の読まない欄を書いた: ${extra.join(",")}`);
    need(t.old === true && t.city === null && t.ride === null, "前の冒険の印か、都市・乗り物の空きが違う");
    need(Object.keys(t.haul.items).every((k) => env.cat.FOODS4.includes(k.slice(2)) && k.startsWith("m:")),
      "前の冒険の持ち帰りに、この段の持ち物で読めない鍵がある");
  }
  const c = ctx({now: T0 + 2 * H});
  let s = me(env, doc, c);
  const v = view(env, s, c);
  need(v.trips.length === 2 && v.trips.every((t) => t.old && t.city === null && t.ready),
    "画面で前の冒険を、受け取れる旅として出さない");
  for (const slot of ["trip-1", "trip-2"]) {
    const t = s.trips[slot];
    const before = {coins: s.coins, xp: s.xp.travel, bag: {...s.bag}, rares: {...s.rares}, dex: {...s.dex}};
    const r = act(env, s, take(slot), c);
    need(r.ok, `${slot}: 受け取れない（${r.why}）`);
    need(same(sorted(r.got.trip.items), sorted(t.haul.items)) && r.got.trip.coins === t.haul.coins,
      `${slot}: 持ち帰りが移行の書いたとおりでない`);
    for (const [k, n] of Object.entries(t.haul.items)) need(r.s.bag[k] - (before.bag[k] ?? 0) === n, `${slot}: ${k} が入らない`);
    need(r.s.xp.travel - before.xp === Math.max(0, t.xp) && !r.got.trip.firstCity,
      `${slot}: 経験値が移行の書いたとおりでない・都市の上乗せを付けた`);
    const wantRare = t.rare && !before.rares[t.rare] ? t.rare : null;
    need(r.got.trip.rare === wantRare && (!wantRare || r.s.rares[wantRare] === 1), `${slot}: 珍品が移行の書いたとおりでない`);
    need(!Object.keys(r.s.dex).some((k) => k.startsWith("t:") && !before.dex[k]), `${slot}: 都市の図鑑に載せた`);
    s = r.s;
  }
  return true;
});

/* ================================================================ 数値の試算との突き合わせ */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_SRC = readFileSync(join(REPO, "tools/game/v4sim/sim.mjs"), "utf8");
/** 配信で作った料理の記録（足した皿の出どころ。CT-3） */
const RECIPE_SRC = readFileSync(join(REPO, "site/content/recipes.ts"), "utf8");
const SIM_KS = ["K-21", "K-22", "K-23", "K-24", "K-25", "K-26", "K-51", "K-55"];
const K24 = "\"K-24\": { \"walk\": 0.01, \"bus\": 0.04, \"mini\": 0.1, \"flix\": 0.2 },";

add("SIM-1 旅の式は試算と同じ: 試算と同じ遊び方（ログアウト型・旅だけ・2週間）で、乗り物ごとの本数・受け取った数・コイン・旅歩きの経験値が日ごとに一致する。行き先をレシピ屋で買う時と払うコインも試算と同じ（V-C02-2・K-33）", (env) => {
  /* コインは旅の持ち帰りだけ（試算の帳簿の in.trip。地域の素材を売ったコインは含めない）。
   * 珍品の当たりは試算と乱数の並びが違うので、両方 0 にして都市の選び方を揃える（当たりの割合は RA-1 で見る）。
   * 行き先は買って物語を終えるまで行けない（V-C02-2・決定の記録 0092）。試算の型（allOpen）は切り替えの前の人で、
   * はじめの行き先（第2話が渡す）と、旅歩きのレベルまでの行き先を持って始まり（数値の仕様 3-13・V-C09-5 の形）、
   * ほかの行き先は回を閉じる前に買う。物語の手順の秒は数えない（試算の仮定） */
  const k = KSRC.cloneK();
  k["K-24"].value = {walk: 0, bus: 0, mini: 0, flix: 0};
  const e = env.with({"game/v4/k.gen": [[K24,
    "\"K-24\": { \"walk\": 0, \"bus\": 0, \"mini\": 0, \"flix\": 0 },"]]});
  const slots = 2;
  const persona = {label: "旅だけ（見張り）", days: 14, policy: "logout", start: "allOpen", startLevel: 1,
    island: {tripSlots: slots, stoves: 1, editSlots: 0, landmarks: 1},
    sessions: [{at: 480, len: 10}, {at: 750, len: 5}, {at: 1290, len: 15}]};
  const sim = SIM.simulate(k, persona, 1);
  const A = SIM.ASSUME;
  /* 試算の時計の進め方（`sim.mjs` の本ループ。1秒に切り上げ、短くても1歩） */
  const step = (d) => Math.max(A.tick, Math.ceil(d));
  const W = {...W1, tripSlots: slots};
  const D = k["K-21"].value;
  const items = k["K-22"].value.items;
  /* 試算の chooseLen・chooseCity と同じ選び方（遊ぶ人の選び方。開いているかは実装の画面で読む） */
  const visited = new Set();
  let lastCity = -1;
  const chooseLen = (v, gap) => {
    const ok = v.rides.filter((r) => r.open && D[r.id] * 60 <= gap).map((r) => r.id);
    if (!ok.length) return "walk";
    return ok.reduce((a, b) => (items[b] > items[a] ? b : a));
  };
  const chooseCity = (v) => {
    const cs = v.cities.map((c, i) => (c.open ? i : -1)).filter((i) => i >= 0);
    const fresh = cs.find((c) => !visited.has(c));
    if (fresh !== undefined) return fresh;
    const order = cs.map((_, i) => cs[(cs.indexOf(lastCity) + 1 + i) % cs.length]);
    return order.find((c) => CONTENT.CITIES[c].rares.length > 0) ?? order[0];
  };
  const list = [];
  for (let d = 0; d < persona.days; d++) {
    for (const S of persona.sessions) list.push({day: d, t0: d * 86400 + S.at * 60, t1: d * 86400 + (S.at + S.len) * 60});
  }
  let s = quiet(e, ctx({world: W}));
  /* 持って始める行き先は、試算の型と同じ（はじめの1都市と、K-25 で始めのレベルまでの都市）。コインも試算の型と同じ */
  const C25 = k["K-25"].value.cities;
  s = copy(s);
  e.tr.CITIES4.forEach((x, i) => {
    if (i > 0 && C25[i] > persona.startLevel) delete s.story.done[`trip:${x.id}`];
  });
  s.coins = 3000;
  const lens = {walk: 0, bus: 0, mini: 0, flix: 0};
  let received = 0;
  let coins = 0;
  /* 行き先を買った回（日・回の番号・都市）と払ったコイン */
  const bought = [];
  let spent = 0;
  const byDay = [];
  const c = (t) => ctx({now: T0 + t * 1000, world: W, seed: 1000 + t});
  const receive = (t) => {
    let n = 0;
    for (const x of view(e, s, c(t)).trips.filter((y) => y.ready)) {
      const r = act(e, s, take(x.slot), c(t));
      need(r.ok, `受け取れない（${r.why}）`);
      s = r.s;
      coins += r.got.trip.coins;
      received += 1;
      n += 1;
    }
    return n;
  };
  const dispatch = (t, gap) => {
    const v = view(e, s, c(t));
    if (v.trips.length >= v.slots) return false;
    const len = chooseLen(v, gap);
    const city = chooseCity(v);
    const r = act(e, s, go(e.tr.CITIES4[city].id, len), c(t));
    need(r.ok, `出せない（${r.why}）`);
    s = r.s;
    lens[len] += 1;
    visited.add(city);
    lastCity = city;
    return true;
  };
  /* 試算の buyTrip と同じ買い方（棚のいちばん前の行き先を、手元に K-33 と取り置きの分があれば買う）。
   * 物語（乗り場で話す・思い出の場面・受け取る）は、本物の操作で同じ時刻のうちに終える */
  const buy = (t, si) => {
    const row = e.en.view4(s, c(t), e.reg).shelf.travel[0];
    if (!row || s.coins < row.price + A.coinReserve) return false;
    const before = s.coins;
    const r = act(e, s, {type: "shelf.trip", city: row.id}, c(t));
    need(r.ok, `行き先を買えない（${r.why}）`);
    s = r.s;
    spent += before - s.coins;
    for (const st of e.it.itemSteps4(`trip:${row.id}`)) {
      const q = act(e, s, {type: "story.step", step: st}, c(t));
      need(q.ok, `${row.id} の物語を進められない（${st}・${q.why}）`);
      s = q.s;
    }
    need(view(e, s, c(t)).cities.find((x) => x.id === row.id)?.open, `${row.id} の物語を終えても行けない`);
    bought.push({day: Math.floor(t / 86400), session: si % persona.sessions.length, city: ids.indexOf(row.id)});
    return true;
  };
  const ids = e.tr.CITIES4.map((x) => x.id);
  for (let si = 0; si < list.length; si++) {
    const S = list[si];
    const nextGap = si + 1 < list.length ? list[si + 1].t0 : S.t1 + 86400;
    let t = S.t0;
    if (byDay[S.day] === undefined) byDay[S.day] = s.xp.travel;
    while (t < S.t1) {
      if (receive(t)) {
        t += step(A.admin);
        continue;
      }
      if (dispatch(t, nextGap - t)) {
        t += step(A.dispatch);
        continue;
      }
      break;
    }
    receive(t);
    while (dispatch(t, nextGap - t));
    while (buy(t, si));
  }
  /* 最後の回で出して、まだ帰っていない旅（帰る時刻・乗り物・都市） */
  const pending = Array.from({length: slots}, (_, i) => {
    const t = s.trips[`trip-${i + 1}`];
    return t ? {end: (t.endsAt - T0) / 1000, len: t.ride, city: ids.indexOf(t.city)} : null;
  });
  const want = {lens: sim.st.tripLens, received: sim.st.counts.trip, coins: sim.st.ledger.in.trip ?? 0,
    xp: sim.st.xp.travel, byDay: sim.st.xpByDay.map((x) => x.travel),
    pending: sim.st.trips.map((x) => (x ? {end: x.end, len: x.len, city: x.city} : null)),
    owned: [...sim.st.owned.cities].sort((a, b) => a - b), spent: sim.st.ledger.out.trip ?? 0};
  const got = {lens, received, coins, xp: s.xp.travel, byDay, pending,
    owned: e.tr.CITIES4.map((x, i) => (e.tr.cityOwned4(s, x.id) ? i : -1)).filter((i) => i >= 0), spent};
  need(same(got, want), `試算と違う:\n  実装 ${JSON.stringify(got)}\n  試算 ${JSON.stringify(want)}`);
  need(want.received > 20 && Object.values(want.lens).filter((n) => n > 0).length >= 3,
    "見本が旅を十分に回していない（乗り物の段が開くまで届かない）");
  /* 買う行き先が2つ以上あり、1つは回の途中でレベルが届いたあと（閉じる前に買い、次の回から行く形を見る） */
  need(bought.length >= 2 && bought.some((b) => b.session > 0), `見本が行き先を買う場面を通っていない: ${JSON.stringify(bought)}`);
  return true;
});

add("SIM-2 旅と習熟度の K は試算の写しと同じで、レベルの表と持ち帰りの式も試算と同じ（K-21〜K-26・K-51・K-55）", (env) => {
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, env.K[id]), `${id} の写しが正本と違う`);
  for (let xp = 0; xp <= 9000; xp += 10) {
    need(env.ma.hobbyLevel4({xp: {travel: xp}}, "travel") === SIM.hobbyLevel(k, xp), `経験値 ${xp} のレベルが試算と違う`);
  }
  /* 試算の式の字（変わったら、この見張りの写しも直す） */
  for (const src of [
    "Math.round(v(k, \"K-22\").items[len] * (1 + v(k, \"K-22\").citySizeStep * city))",
    "Math.round(v(k, \"K-22\").coins[len] * (1 + v(k, \"K-22\").citySizeStep * city))",
    "end: st.t + v(k, \"K-21\")[len] * 60",
    "if (!st.dex.city.has(tr.city)) { st.dex.city.add(tr.city); gainXp(st, \"travel\", v(k, \"K-55\")); }",
    "gainXp(st, \"travel\", v(k, \"K-26\")[tr.len]);",
    /* 「もう一度旅に出る」を2本目から数える（EV-1 と同じ読み。表2-9） */
    "if (again) intro(st, \"dispatch2\");",
  ]) {
    need(SIM_SRC.includes(src), `試算の式が変わった（この見張りの写しを直す）: ${src}`);
  }
  /* 後の都市ほど増やす割合（いまは 0）を入れても、実装は試算と同じ丸めで増やす */
  const e2 = env.with({"game/v4/k.gen": [["\"citySizeStep\": 0,", "\"citySizeStep\": 0.15,"]]});
  const k22 = e2.K["K-22"];
  for (let i = 0; i < e2.tr.CITIES4.length; i++) {
    for (const len of RIDES) {
      const h = e2.tr.haulSize(len, i, 1);  /* Lv1 は上乗せ 0 */
      need(h.items === Math.round(k22.items[len] * (1 + k22.citySizeStep * i)) &&
        h.coins === Math.round(k22.coins[len] * (1 + k22.citySizeStep * i)), `${i}・${len}: 都市の割合の丸めが試算と違う`);
    }
  }
  /* 上乗せ（V-C02-7）: 実装と試算が同じ表を同じに読み、試算は出発のときのレベルで足す */
  need(SIM_SRC.includes("+ levelBonus(k, lvOf(st, \"travel\"))"), "試算が上乗せを足していない（この見張りの写しを直す）");
  for (let lv = 1; lv <= capLv(env.K) + 2; lv++) {
    need(env.tr.levelBonus(lv) === SIM.levelBonus(k, lv), `Lv${lv}: 上乗せが試算と違う`);
  }
  /* K の表を差し替えれば、実装は直さずにその数を足す */
  const now = `"levelBonus": [${env.K["K-22"].levelBonus.join(", ")}]`;
  const alt = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const e3 = env.with({"game/v4/k.gen": [[now, `"levelBonus": [${alt.join(", ")}]`]]});
  for (let lv = 1; lv <= 10; lv++) {
    const h = e3.tr.haulSize("bus", 0, lv);
    need(h.items === e3.K["K-22"].items.bus + alt[lv - 1], `Lv${lv}: 上乗せが K のとおりでない`);
  }
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "tr-bag": {why: "受け取った食材を持ち物に入れない",
    patches: B("game/v4/travel", "(0, bag_1.addItem4)(s, island, key, n, now);", ""),
    red: ["TR-1", "MIG-1"]},
  "tr-early": {why: "帰る前でも受け取れる",
    patches: B("game/v4/travel", "if (!(now >= Number(t.endsAt)))", "if (false)"),
    red: ["TR-2"]},
  "tr-reroll": {why: "受け取りのときに、受け取る時刻で山札をめくり直す",
    patches: B("game/v4/travel",
      "const haulItems = (0, shape_1.isObj)(t.haul) && (0, shape_1.isObj)(t.haul.items) ? t.haul.items : {};",
      "const haulItems = t.city ? (() => { const o = {}; const n = Object.values(t.haul.items).reduce((a, b) => a + b, 0); " +
      "for (let j = 0; j < n; j++) { const k = `m:${cardAt4(findCity(t.city), now, j)}`; o[k] = (o[k] || 0) + 1; } return o; })() : t.haul.items;"),
    red: ["TR-3"]},
  "tr-slots": {why: "島の旅枠を読まず、いつも1つにする",
    patches: B("game/v4/parts/travel", "return Number.isInteger(n) && n >= 1 ? n : 1;", "return 1;"),
    red: ["TR-4", "RA-1", "XP-1", "EV-1", "SIM-1"]},
  "tr-leak": {why: "出ている旅の持ち帰りを画面に返す",
    patches: B("game/v4/travel", "ready: now >= Number(t.endsAt), old: !!t.old };",
      "ready: now >= Number(t.endsAt), old: !!t.old, haul: t.haul };"),
    red: ["TR-5"]},
  "tr-citysize": {why: "後の都市ほど量とコインを増やす（上位互換にする）",
    patches: B("game/v4/travel", "const grow = 1 + Number(k.citySizeStep) * cityIndex;",
      "const grow = 1 + 0.25 * cityIndex;"),
    red: ["TR-3", "TR-6", "CT-2", "SIM-1", "SIM-2"]},
  "tr-lock": {why: "レベルで開いていない都市・乗り物にも出せる",
    patches: B("game/v4/travel", "if (lv < cityLevel(i) || lv < rideLevel(ride))", "if (false)"),
    red: ["TR-7", "XP-3"]},
  "tr-deck": {why: "山札を順にめくらず、毎回でたらめに引く",
    /* Math.random だと、まれに偶然そろって赤にならない。呼ぶたびに進む決まった列にする（2026-12-13） */
    patches: B("game/v4/travel", "return cards[index - cycle * n];",
      "return cards[((globalThis.__trRe = (Math.imul(globalThis.__trRe ?? 0x9e3779b9, 1103515245) + 12345) >>> 0) >>> 16) % n];"),
    red: ["TR-8", "LB-1"]},
  "ct-rare2": {why: "同じ珍品を2つの都市に置く",
    patches: B("game/v4/content4", "regional: [\"white-beans\", \"chicken\"], rares: [\"gear\", \"donabe\"],",
      "regional: [\"white-beans\", \"chicken\"], rares: [\"gear\", \"donabe\", \"dragon-shaver\"],"),
    red: ["CT-2"]},
  "ct-norare": {why: "後ろの都市に珍品を置かない（いまの暫定の表の形）",
    patches: B("game/v4/content4", "rares: [\"commemorative-mic\", \"bananacake\"],",
      "rares: [],"),
    red: ["CT-1", "CT-2"]},
  "ct-noregion": {why: "地域の素材のかわりに、採集で出る食材を置く",
    patches: B("game/v4/content4", "regional: [\"sarmale-cabbage\", \"milk\"], rares: [\"carousel\"],",
      "regional: [\"sarmale-cabbage\", \"flour\"], rares: [\"carousel\"],"),
    red: ["CT-1"]},
  "ct-shared": {why: "その都市の素材を、ほかの都市でも出す（3種の組み替えの形）",
    patches: B("game/v4/content4", "regional: [\"danube-fish\", \"rice\"],",
      "regional: [\"sarmale-cabbage\", \"rice\"],"),
    red: ["CT-2"]},
  "ct-norecipe": {why: "ベオグラードの素材を使う皿を置かない",
    patches: B("game/v4/content4", "uses: { \"danube-fish\": 2, \"tomato\": 1, \"olive\": 1 },",
      "uses: { \"tomato\": 1, \"olive\": 1 },"),
    red: ["CT-3"]},
  "ct-madeup": {why: "配信で作っていない料理を足す",
    patches: B("game/v4/content4", "{ id: \"okonomiyaki\", tier: 1,", "{ id: \"cabbage-pancake\", tier: 1,"),
    red: ["CT-3"]},
  "lb-none": {why: "旅歩きのレベルの上乗せを足さない",
    patches: B("game/v4/travel", "items: Math.round(k.items[r] * grow) + levelBonus(level),",
      "items: Math.round(k.items[r] * grow),"),
    red: ["TR-6", "RA-1", "LB-1", "SIM-2"]},
  "lb-luck": {why: "上乗せを決まった数でなく、山札の種しだいで付ける",
    patches: B("game/v4/travel", "const size = haulSize(ride, i, lv);",
      "const size = haulSize(ride, i, lv); if (deck.seed % 2) size.items -= levelBonus(lv);"),
    red: ["TR-6", "LB-1"]},
  "lb-coins": {why: "上乗せをコインにも付ける",
    patches: B("game/v4/travel", "coins: Math.round(k.coins[r] * grow),",
      "coins: Math.round(k.coins[r] * grow) + levelBonus(level),"),
    red: ["TR-6", "LB-1", "SIM-1"]},
  "ra-rate": {why: "珍品の当たりを K-24 でなく半々で引く",
    patches: B("game/v4/travel", "< k_gen_1.K[\"K-24\"][ride] * (0, buff_1.rareMult)(boarded);",
      "< 0.5 * (0, buff_1.rareMult)(boarded);"),
    red: ["RA-1"]},
  "ra-dup": {why: "受け取りで、持っている珍品をもう1つ持ち帰る",
    patches: B("game/v4/travel", "rare = (_b = raresLeft(city, s)[0]) !== null && _b !== void 0 ? _b : null;",
      "rare = (_b = city.rares[0]) !== null && _b !== void 0 ? _b : null;"),
    red: ["RA-1"]},
  "ra-sold": {why: "一度見つけた珍品は、売って手元に無くても、もう出さない（前の形）",
    patches: B("game/v4/travel", "return [...c.rares.filter((r) => !known(r)),\n        ...c.rares.filter((r) => known(r) && !have(r))];", "return c.rares.filter((r) => !known(r));"),
    red: ["RA-1"]},
  "ra-bought": {why: "市場で買って手元に在る珍品は、旅で出さない（図鑑に載せる道が無くなる）",
    patches: B("game/v4/travel", "c.rares.filter((r) => !known(r))", "c.rares.filter((r) => !known(r) && !have(r))"),
    red: ["RA-1"]},
  "ra-order": {why: "図鑑に無いものを先にせず、都市の表の順に出す",
    patches: B("game/v4/travel", "return [...c.rares.filter((r) => !known(r)),\n        ...c.rares.filter((r) => known(r) && !have(r))];", "return c.rares.filter((r) => !known(r) || !have(r));"),
    red: ["RA-1"]},
  "ra-bag": {why: "珍品を持ち物にも入れる",
    patches: B("game/v4/travel", "(0, bag_1.addItem4)(s, island, `r:${rare}`, 1, now);",
      "(0, bag_1.addItem4)(s, island, `r:${rare}`, 1, now);\n    (0, bag_1.addItem4)(s, island, `m:${rare}`, 1, now);"),
    red: ["RA-2"]},
  "xp-dex": {why: "初めての都市の上乗せ（K-55）を付けない",
    patches: B("game/v4/travel", "(firstCity ? (0, mastery_1.dexBonus)() : 0)", "0"),
    red: ["XP-1", "SIM-1"]},
  "xp-early": {why: "経験値を、受け取りでなく出したときに入れる",
    patches: {"game/v4/travel": [
      ["const did = [{ ev: \"dispatch\", on }];", "(0, mastery_1.gainHobbyXp)(s, \"travel\", trip.xp); const did = [{ ev: \"dispatch\", on }];"],
      ["const xp = Math.max(0, Math.floor(Number(t.xp) || 0)) +", "const xp = (t.old ? Math.max(0, Math.floor(Number(t.xp) || 0)) : 0) +"]]},
    red: ["TR-7", "XP-1", "SIM-1"]},
  "xp-down": {why: "負の経験値を足すとレベルが下がる",
    patches: {"game/v4/mastery": [["const add = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;",
      "const add = Number.isFinite(n) ? Math.floor(n) : 0;"]],
    "game/v4/travel": [["const xp = Math.max(0, Math.floor(Number(t.xp) || 0)) +", "const xp = Math.floor(Number(t.xp) || 0) +"]]},
    red: ["XP-2"]},
  "xp-ticket": {why: "レベルに2つ目の条件（券）を置く",
    patches: B("game/v4/mastery", "return (0, catalog_1.level4)(Number((_a = s.xp) === null || _a === void 0 ? void 0 : _a[h]) || 0);",
      "return Math.min((0, catalog_1.level4)(Number((_a = s.xp) === null || _a === void 0 ? void 0 : _a[h]) || 0), " +
      "s.tickets && s.tickets[h] !== undefined ? 1 + s.tickets[h] : 99);"),
    red: ["XP-2"]},
  "xp-fixed": {why: "レベルの表を K-51 でなく、いまの値の写しで読む",
    patches: B("game/v4/mastery", "return (0, catalog_1.level4)(Number((_a = s.xp) === null || _a === void 0 ? void 0 : _a[h]) || 0);",
      "{ const x = Number((_a = s.xp) === null || _a === void 0 ? void 0 : _a[h]) || 0; return [0, 60, 160, 320, 600, 1200, 2300, 4000, 6600, 10500].filter((c) => x >= c).length; }"),
    red: ["XP-3"]},
  "ev-take": {why: "受け取っても行動を数えない",
    patches: B("game/v4/parts/travel", "did: [{ ev: \"receiveTrip\", on: r.city ? `t:${r.city}` : null }] };", "did: [] };"),
    red: ["EV-1", "EV-2"]},
  "ev-d2": {why: "1本目から「もう一度旅に出る」を数える",
    patches: B("game/v4/travel", "if (before > 0)\n        did.push({ ev: \"dispatch2\", on });", "did.push({ ev: \"dispatch2\", on });"),
    red: ["EV-1"]},
  "st-pay": {why: "旅に出るときにスタミナを使う",
    patches: {"game/v4/parts/travel": [
      ["type: \"trip.go\",\n    hobby: \"travel\",", "type: \"trip.go\", stamina: \"shake\",\n    hobby: \"travel\","],
      ["const r = (0, travel_1.dispatchTrip)(",
        "if (!require(\"../stamina\").payStamina(s, \"shake\", c.now)) return { ok: false, why: \"stamina\" }; const r = (0, travel_1.dispatchTrip)("]]},
    red: ["ST-1"]},
  "mig-rare": {why: "前の冒険の珍品を受け取りで捨てる",
    patches: B("game/v4/travel", "const r = typeof t.rare === \"string\" ? t.rare : null;", "const r = null;"),
    red: ["MIG-1"]},
  "tr-first": {why: "はじめての旅も K-21 の時間で帰る（第3話のあと、待つだけになる）",
    patches: B("game/v4/travel", "return firstTrip4(s) ?", "return false ?"),
    red: ["TR-1", "EV-1"]},
  "sim-k21": {why: "FlixBus の時間を K-21 の正本と違う値で読む",
    patches: B("game/v4/k.gen", "\"flix\": 480 },", "\"flix\": 420 },"),
    red: ["SIM-1", "SIM-2"]},
  "sim-k55": {why: "初めての都市の上乗せを K-55 の正本と違う値で読む",
    patches: B("game/v4/k.gen", "\"K-55\": 20,", "\"K-55\": 25,"),
    red: ["SIM-1", "SIM-2"]},
  "sim-own": {why: "買って物語を終えていない行き先にも、レベルが届けば出せる（V-C02-2 の前の形）",
    patches: {"game/v4/travel": [
      ["open: lv >= cityLevel(i) && cityOwned4(s, c.id),", "open: lv >= cityLevel(i),"],
      ["if (!cityOwned4(s, city.id))", "if (false)"]]},
    red: ["SIM-1"]},
  "sim-k33": {why: "行き先の値段を K-33 の正本と違う値で読む",
    patches: B("game/v4/k.gen", "\"trip\": [0, 150, 300, 450, 600, 800]", "\"trip\": [0, 150, 350, 450, 600, 800]"),
    red: ["SIM-1"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`TR-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の旅歩きと趣味の習熟度（段4）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
