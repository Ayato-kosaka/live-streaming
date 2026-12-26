/**
 * **島のくらし Ver.4 の時間短縮（ジュエル・広告）が、仕様（`docs/island-game-v4.md` V-D06-6・V-C01-6・
 * V-B08-9・V-D03-8・V-X07-2、いまの `docs/island-game.md` G-50〜G-57。読み方は移行の文書の表8-6）
 * どおりか。**
 *
 *     node functions/selftest/game_v4_boost_selftest.mjs
 *     BREAK=jw-free node functions/selftest/game_v4_boost_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K（K-21・K-44・K-65・K-76）と仕様の条から別に組む（受け口の関数の答えを
 * 写さない）。**旅に効く広告の進め方と日の区切りは、数値の試算（`tools/game/v4sim/`）と突き合わせる**
 * （SIM-1。BAL-05・BAL-41）。
 *
 * 足（確かめ）は条ごと。名前の頭は 対象 D6（V-D06-6）・スタミナ D3（V-D03-8）・旅 C1（V-C01-6）・
 * 編集 B8（V-B08-9）・広告の回数 AD1・広告の券 AD2・ジュエルの台帳 JW・対象が無い NT・引き継ぎ X7
 * （V-X07-2）・口 API・言い張り LK・試算 SIM。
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
  EATS,
  seedEats,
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

/* 本番の口と同じく、広告（見本）の目印は既定で無い（G-57）。足ごとに付けて戻す */
delete process.env.GAME_ADS_MOCK;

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
    st: one("game/v4/stamina"),
    go: one("game/v4/gourmet"),
    bag: one("game/v4/bag"),
    sv: one("game/v4/serve"),
    sh: one("game/v4/shape"),
    led: one("game/ledger"),
    rules: one("game/rules.gen"),
    red: one("game/reducer"),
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
const SEC = 1000;
const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const ISL = "balkans";
const ME = UID.t;
const TR = (uid) => `gameTrial/${ISL}_${uid}`;
const LV = (uid) => `gamePlayers/${ISL}_${uid}`;
/** 日本時間の日時 */
const jst = (y, mo, d, h, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h - 9, mi, s);
/** 日本時間0時で替わる日付（K-76 の `hourJst` が 0 のとき。この見張りが別に組む） */
const jstDay = (t) => new Date(t + 9 * H).toISOString().slice(0, 10);

let opN = 0;
const newOp = () => `op-boost-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (o) => Object.fromEntries(Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)));

/**
 * 操作の文脈（広告は既定で出せる。試しの書類と同じ）。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: ME, now: T0, world: {island: ISL, landmarks: 1, eats: EATS}, seed: 7, op: "", place: "trial", ads: true,
    ...over};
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
/** 画面に返す形 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg);

/**
 * 操作が通ることを確かめて、書類を返す。
 * @param {object} r 結果
 * @param {string} what 何をしたか
 * @return {object} 書類
 */
function ok(r, what) {
  need(r.ok, `${what} が通らない（${r.why}）`);
  return r.s;
}

/**
 * 遊んでいる人の書類。導入クエストは終えた形・その日のデイリーは空。
 * @param {object} env 一式
 * @param {object} o `{c: 文脈, media: {鍵: 個数}}`
 * @return {object} 書類
 */
function life(env, {c = ctx(), media = {}} = {}) {
  const K = env.K;
  const s = env.en.fresh4(c.uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  const out = env.en.me4(s, c, env.reg).s;
  out.hobbies = Object.fromEntries(["travel", "gourmet", "photo"].map((h) => [h, {at: c.now, by: "level"}]));
  for (const [key, n] of Object.entries(media)) env.bag.addItem4(out, out.island, key, n, c.now);
  return out;
}

/** 料理の動画素材の鍵（いちばん普通の料理・星3） */
function V(env) {
  const dish = Object.entries(env.go.RARITY4).find(([, r]) => r === "common")?.[0];
  need(dish, "普通の料理の見本が無い");
  return `v:${dish}:3`;
}
const goBus = {type: "trip.go", city: "tirana", ride: "bus"};
const TRIP = {target: "trip", slot: "trip-1"};
const EDIT = {target: "edit"};
/** 1本の時間（Lv1。K-44 の基礎。分） */
const editMin = (K) => K["K-44"].baseMin;
/** いますぐ終えるのに使うジュエル（残り ÷ K-65 の jewelMin 分 の切り上げ。この見張りが組む） */
const costOf = (K, restMs) => Math.ceil(restMs / (K["K-65"].jewelMin * MIN));

/**
 * ジュエル1件（いまの台帳の `lotDoc` で作る。本番の台帳と同じ形）。
 * @param {object} env 一式
 * @param {number} n 数
 * @param {object} o `{at: 付いた時刻, days: 期限の日数, source}`
 * @return {object} 書類
 */
function lot(env, n, {at = T0 - DAY, days = 180, source = "tip"} = {}) {
  return env.led.lotDoc({id: "x", n, source, ref: "x", now: at, days}, 0).doc;
}

/**
 * 偽の置き場に書類と台帳を置き、Ver.4 の口を叩く道具を返す（叩くのはテスター `UID.t`）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} o `{live: 切り替えのあと, lots: {id: 書類}, now}`
 * @return {object} 道具
 */
function place(env, s, {live = false, lots = {}, now = T0} = {}) {
  const f = makeDb();
  seedEats(f.docs);
  const P = live ? LV(ME) : TR(ME);
  f.docs.set(P, {v: structuredClone(s), ver: 0});
  for (const [id, d] of Object.entries(lots)) f.docs.set(`${P}/jewels/${id}`, {v: structuredClone(d), ver: 0});
  if (live) f.docs.set("gameConfig/switch", {v: {mode: "v4"}, ver: 0});
  env.holder.db = f.db;
  const clock = {t: now};
  const gate = {open: false, testers: new Set([UID.t])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const {call, quota} = caller(http, clock);
  const post = async (body, op = newOp()) => {
    const r = await call("POST", "/game/v4/act", "Bearer t", {op, ...body});
    return {status: r.status, ...r.body};
  };
  const lotsNow = () => Object.fromEntries([...f.docs].filter(([k]) => k.startsWith(`${P}/jewels/`))
    .map(([k, d]) => [k.split("/").pop(), structuredClone(d.v)]));
  return {f, P, clock, call, quota, post, lots: lotsNow,
    doc: () => structuredClone(f.docs.get(P).v),
    uses: (kind = "game4-act") => quota.get(`${kind}_${ME}`) ?? 0};
}
/** 旅に出た人の書類（バスの旅1つ。T0 に出た） */
const onTrip = (env) => ok(act(env, life(env), goBus), "旅に出る");
/**
 * 編集所に入れた人の書類。
 * @param {object} env 一式
 * @param {number} n 入れる本数
 * @param {object} c 文脈
 * @return {object} 書類
 */
function editing(env, n, c = ctx()) {
  const vk = V(env);
  return ok(act(env, life(env, {c, media: {[vk]: n}}), {type: "edit.add", items: {[vk]: n}}, c), "編集所に入れる");
}
/** 広告（見本）の目印を付けて回し、戻す */
async function withAdsMock(on, run) {
  const had = process.env.GAME_ADS_MOCK;
  if (on) process.env.GAME_ADS_MOCK = "1";
  else delete process.env.GAME_ADS_MOCK;
  try {
    return await run();
  } finally {
    if (had === undefined) delete process.env.GAME_ADS_MOCK;
    else process.env.GAME_ADS_MOCK = had;
  }
}
/** 券を出して、見終わる時間（いまの G-56 の `SKIP.adMinMs`）を待ち、広告で進める（口から） */
async function watchAd(env, p, aim) {
  const t = await p.post({type: "boost.ticket"});
  need(t.ok, `券が出ない（${t.why}）`);
  p.clock.t += env.rules.SKIP.adMinMs;
  return p.post({...aim, ticket: t.got.ad.ticket});
}

/** 時間短縮で動かしてはいけない欄（クールダウンの4系統・スタミナ・休む・遊びの途中・買い物の数え） */
const KEEP = ["local", "petState", "rest", "buffs", "play", "playDay", "stall", "decks", "xp", "residentXp"];
/**
 * 動かしてはいけない欄を、同じ時刻の取引の頭を通して読む（スタミナは、いまの値）。
 * @param {object} env 一式
 * @param {object} raw 書類
 * @param {number} now いま
 * @return {string} 欄の写し
 */
function keepAt(env, raw, now) {
  const s = env.en.me4(structuredClone(raw), ctx({now}), env.reg).s;
  return JSON.stringify([...KEEP.map((k) => s[k] ?? null), env.st.staminaNow(s, now)]);
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 効く先（V-D06-6・V-D03-8） ---------------- */

add("D6-1 時間短縮が効くのは旅と編集の1本だけ。クールダウン（採集ポイント・空席・撮影の機会・ペット）とスタミナを名指す本文は形で断り（400・1日の枠を使わない・何も書かない）、縮めても、クールダウン・スタミナ・経験値の欄は1つも動かない（V-D06-6）", async (env) => {
  const K = env.K;
  const bad = ["stamina", "gather", "point", "seat", "photo", "pet", "cooldown", "local", "cook", "rest", "trips",
    "", "TRIP", "Edit"];
  for (const target of bad) {
    need(refusedByShape(env, {type: "boost.jewel", target}), `「${target}」を対象にジュエルの本文を受ける`);
    need(refusedByShape(env, {type: "boost.ad", target, ticket: "0123456789abcdef"}), `「${target}」を対象に広告の本文を受ける`);
  }
  for (const slot of ["trip-x", "trip-", "pick-1", "seat-1", 1, null]) {
    need(refusedByShape(env, {type: "boost.jewel", target: "trip", slot}), `旅枠でない「${slot}」を受ける`);
  }
  for (const t of ["boost.jewel", "boost.ticket", "boost.ad", "trial.jewels"]) {
    const d = env.reg.ops[t];
    need(d && d.hobby === undefined && d.stamina === undefined && !d.inPlay, `${t} が趣味・スタミナ・段の呼び出しに結びつく`);
  }
  /* 口から: クールダウンとスタミナを名指すと 400・枠を使わない・何も書かない */
  let s = ok(act(env, editing(env, 4), goBus), "旅と編集");
  const pt = view(env, s).gather.points.find((x) => x.kind === "pick");
  s = ok(act(env, s, {type: "gather", point: pt.id}), "採集してクールダウンを作る");
  need(s.local?.[ISL]?.points?.[pt.id] !== undefined, "見本の前提（採集ポイントの待ちが在る）が崩れた");
  s.stamina = {v: 2, at: T0};
  const p = place(env, s, {lots: {a: lot(env, 99)}});
  const w0 = p.f.stats.writes.length;
  for (const target of ["stamina", "gather", "pet", "seat", "photo"]) {
    const r = await p.post({type: "boost.jewel", target, slot: "trip-1", id: pt.id});
    need(r.status === 400 && r.why === "bad-request", `「${target}」を口が 400 で断らない（${r.status}・${r.why}）`);
  }
  need(p.uses() === 0 && p.f.stats.writes.length === w0, "形で断った本文で、1日の枠を使うか書く");
  /* 縮めても動かない（ジュエルと広告を、同じ書類から別々に） */
  const used = [];
  for (const aim of [TRIP, EDIT]) {
    const j = await p.post({type: "boost.jewel", ...aim});
    need(j.ok, `ジュエルで縮められない（${j.why}）`);
    used.push(j.got.boost);
  }
  need(keepAt(env, p.doc(), p.clock.t) === keepAt(env, s, p.clock.t), "ジュエルで、クールダウン・スタミナ・経験値の欄が動く");
  const q = place(env, s);
  for (const aim of [TRIP, EDIT]) {
    const a = await watchAd(env, q, {type: "boost.ad", ...aim});
    need(a.ok, `広告で縮められない（${a.why}）`);
  }
  need(keepAt(env, q.doc(), q.clock.t) === keepAt(env, s, q.clock.t), "広告で、クールダウン・スタミナ・経験値の欄が動く");
  need(used[0].jewels === costOf(K, K["K-21"].bus * MIN), `旅のジュエルが ${used[0].jewels}`);
  return true;
});

add("D3-8 スタミナを、ジュエル・広告で戻す道が無い: 減っているときに旅と編集を縮めても、スタミナは1も戻らない。戻す操作も置かない（V-D03-8）", async (env) => {
  let s = ok(act(env, editing(env, 4), goBus), "旅と編集");
  s.stamina = {v: 1, at: T0};
  const p = place(env, s, {lots: {a: lot(env, 99)}});
  const st0 = (await p.call("GET", "/game/v4/me", "Bearer t")).body.me.stamina.v;
  need(st0 < env.st.staminaRuleOf(s).max, `見本の前提（スタミナが減っている）が崩れた（${st0}）`);
  for (const aim of [TRIP, EDIT]) {
    const r = await p.post({type: "boost.jewel", ...aim});
    need(r.ok, `ジュエルで縮められない（${r.why}）`);
    need(r.me.stamina.v === st0, `ジュエルで縮めたらスタミナが ${st0} → ${r.me.stamina.v}`);
  }
  const q = place(env, s);
  for (const aim of [TRIP, EDIT]) {
    const a = await watchAd(env, q, {type: "boost.ad", ...aim});
    const want = Math.floor(env.st.staminaNow(env.en.me4(structuredClone(s), ctx({now: q.clock.t}), env.reg).s, q.clock.t));
    need(a.ok && a.me.stamina.v === want, `広告で縮めたらスタミナが ${want} → ${a.me?.stamina?.v}（${a.why}）`);
  }
  for (const target of ["stamina", "energy", "full"]) {
    const r = await q.post({type: "boost.jewel", target});
    need(r.status === 400, `スタミナを戻す本文を受ける（${target}）`);
  }
  const refill = Object.keys(env.reg.ops).filter((t) => /(stamina|energy|refill|heal)/i.test(t) &&
    /(jewel|ad|boost|buy)/i.test(t));
  need(!refill.length, `ジュエル・広告でスタミナを戻す操作が在る: ${refill}`);
  return true;
});

/* ---------------- 旅（V-C01-6） ---------------- */

add("C1-6 旅: ジュエルは残りを、いますぐ終える（数は 残り ÷ K-65 の jewelMin 分 の切り上げ）。広告は K-65 の adMin 分早め、いまより前には戻さない。どちらで縮めても、持ち帰る中身・珍品の当たり・経験値は、縮めずに待った旅と1つも違わない（V-C01-6）", async (env) => {
  const K = env.K;
  const s = onTrip(env);
  const t0 = s.trips["trip-1"];
  const ride = K["K-21"].bus * MIN;
  need(t0.endsAt === T0 + ride, "見本の前提（バスの旅の時間）が崩れた");
  /* 縮めずに待つ */
  const w = place(env, s, {now: T0 + ride});
  const plain = await w.post({type: "trip.take", slot: "trip-1"});
  need(plain.ok, `待った旅を受け取れない（${plain.why}）`);
  /* ジュエル: 5分たってから */
  const j = place(env, s, {lots: {a: lot(env, 40)}, now: T0 + 5 * MIN});
  const jr = await j.post({type: "boost.jewel", ...TRIP});
  const want = costOf(K, ride - 5 * MIN);
  need(jr.ok && jr.got.boost.jewels === want && jr.got.boost.ms === ride - 5 * MIN,
    `ジュエルの数か縮めた分が違う（${jr.got?.boost?.jewels} / ${want}・${jr.why}）`);
  const tj = j.doc().trips["trip-1"];
  need(tj.endsAt === T0 + 5 * MIN, "ジュエルで、いますぐ終わらない");
  need(same({...tj, endsAt: 0}, {...t0, endsAt: 0}), "ジュエルで縮めたら、旅の終わる時刻のほかが変わる");
  need(j.lots().a.left === 40 - want, `台帳から ${40 - j.lots().a.left} 減った（${want}）`);
  const jt = await j.post({type: "trip.take", slot: "trip-1"});
  /* 広告: 1回目は adMin 分・2回目は残りがそれより短いので、いまで止まる */
  const a = place(env, s);
  const a1 = await watchAd(env, a, {type: "boost.ad", ...TRIP});
  const wait = env.rules.SKIP.adMinMs;
  need(a1.ok && a.doc().trips["trip-1"].endsAt === T0 + ride - K["K-65"].adMin * MIN && a1.got.boost.ms === K["K-65"].adMin * MIN,
    `広告1回で K-65 の ${K["K-65"].adMin} 分早まらない（${a1.why}）`);
  const a2 = await watchAd(env, a, {type: "boost.ad", ...TRIP});
  need(a2.ok && a.doc().trips["trip-1"].endsAt === T0 + 2 * wait,
    `残りが ${K["K-65"].adMin} 分より短い旅が、いまで止まらない（${a.doc().trips["trip-1"]?.endsAt - T0}）`);
  need(a2.got.boost.ms === T0 + ride - K["K-65"].adMin * MIN - (T0 + 2 * wait), "いまで止めた分の数が違う");
  const at = await a.post({type: "trip.take", slot: "trip-1"});
  for (const [name, r, p] of [["ジュエル", jt, j], ["広告", at, a]]) {
    need(r.ok, `${name}で縮めた旅を受け取れない（${r.why}）`);
    need(same(r.got.trip, plain.got.trip), `${name}で縮めた旅の持ち帰りが違う: ${JSON.stringify(r.got.trip)} / ${JSON.stringify(plain.got.trip)}`);
    const d = p.doc();
    const dw = w.doc();
    need(same(d.xp, dw.xp) && d.residentXp === dw.residentXp && d.coins === dw.coins &&
      same(sorted(d.bag), sorted(dw.bag)) && same(sorted(d.rares), sorted(dw.rares)),
    `${name}で縮めた旅で、経験値・コイン・持ち物・珍品が違う`);
  }
  return true;
});

/* ---------------- 編集（V-B08-9） ---------------- */

add("B8-9 編集: ジュエルはいちばん早く終わる1本を、いますぐ終える（ほかの1本は動かさない）。広告は K-65 の adMin 分を早く終わる1本から当て、余りは次の1本へ。どちらで縮めても、受け取るコインは縮めずに待ったときと同じ（V-B08-9）", async (env) => {
  const K = env.K;
  const m = editMin(K) * MIN;
  const vk = V(env);
  /* 1本目を T0、2本目を T0+4分に入れる（枠2つ。終わる時刻がずれる） */
  let s = life(env, {media: {[vk]: 3}});
  s = ok(act(env, s, {type: "edit.add", items: {[vk]: 1}}), "1本目");
  s = ok(act(env, s, {type: "edit.add", items: {[vk]: 2}}, ctx({now: T0 + 4 * MIN})), "2本目と3本目");
  /* 縮めずに待つ */
  const w = place(env, s, {now: T0 + 4 * MIN + 2 * m});
  const plain = await w.post({type: "edit.take"});
  need(plain.ok && plain.got.edit.taken.n === 3, `待った3本を受け取れない（${plain.why}）`);
  /* ジュエル: T0+5分（1本目の残り5分・2本目の残り9分） */
  const j = place(env, s, {lots: {a: lot(env, 10)}, now: T0 + 5 * MIN});
  const before = j.doc().edit.lanes;
  const jr = await j.post({type: "boost.jewel", ...EDIT});
  need(jr.ok && jr.got.boost.jewels === costOf(K, m - 5 * MIN), `ジュエルの数が違う（${jr.got?.boost?.jewels}・${jr.why}）`);
  const e = j.doc().edit;
  need(e.done.length === 1, `いちばん早い1本だけが上がらない（上がった ${e.done.length} 本）`);
  const second = Object.values(before).find((l) => l.endsAt === T0 + 4 * MIN + m);
  need(second && Object.values(e.lanes).some((l) => l.endsAt === second.endsAt),
    "ジュエルで、いちばん早い1本のほかの1本も縮む");
  j.clock.t = T0 + 5 * MIN + m;
  const jt = await j.post({type: "edit.take"});
  /* 広告: T0+5分に券・見終わって adMin 分（5分 + 9分 + 10分 < adMin） */
  const a = place(env, s, {now: T0 + 5 * MIN});
  const ar = await watchAd(env, a, {type: "boost.ad", ...EDIT});
  const now = T0 + 5 * MIN + env.rules.SKIP.adMinMs;
  const spent = (T0 + m - now) + (T0 + 4 * MIN + m - now) + m;
  need(ar.ok && a.doc().edit.done.length === 3, `広告の ${K["K-65"].adMin} 分が、次の1本へ回らない（${a.doc().edit.done.length} 本・${ar.why}）`);
  need(Math.abs((Number(a.doc().edit.boost) || 0) - (K["K-65"].adMin * MIN - spent)) < 1,
    `広告の余り（${(K["K-65"].adMin * MIN - spent) / MIN}分）が残らない（${a.doc().edit.boost}）`);
  const at = await a.post({type: "edit.take"});
  for (const [name, r] of [["ジュエル", jt], ["広告", at]]) {
    need(r.ok && r.got.edit.taken.n === 3 && r.got.edit.taken.coins === plain.got.edit.taken.coins,
      `${name}で縮めた編集の報酬が違う（${r.got?.edit?.taken?.coins} / ${plain.got.edit.taken.coins}・${r.why}）`);
  }
  return true;
});

/* ---------------- 広告（いまの G-56・G-57） ---------------- */

add("AD1 広告は1人1日 K-65 の adPerDay 回まで（券も見終わりも断る）。日は日本時間0時で替わり、23:59:59 はまだ同じ日。いまの版が朝4時の日付で書いた回数は前の日として読む（VM-37）", (env) => {
  const K = env.K;
  const per = K["K-65"].adPerDay;
  need(K["K-76"].hourJst === 0, "見本の前提（日本時間0時）が崩れた");
  const wait = env.rules.SKIP.adMinMs;
  let s = editing(env, K["K-42"]);
  let t = T0;
  for (let i = 0; i < per; i++) {
    const tk = act(env, s, {type: "boost.ticket"}, ctx({now: t}));
    s = ok(tk, `${i + 1}回目の券`);
    t += wait;
    const r = act(env, s, {type: "boost.ad", ...EDIT, ticket: tk.got.ad.ticket}, ctx({now: t}));
    s = ok(r, `${i + 1}回目の広告`);
    need(r.got.ads.left === per - i - 1 && view(env, s, ctx({now: t})).boost.ads.left === per - i - 1,
      `${i + 1}回目のあとの残りが違う`);
    t += MIN;
  }
  need(same(s.ads, {day: jstDay(T0), used: per}), `回数の書き方が違う: ${JSON.stringify(s.ads)}`);
  const over = act(env, s, {type: "boost.ticket"}, ctx({now: t}));
  need(!over.ok && over.why === "ad-limit", `${per + 1}回目の券が出る（${over.why}）`);
  /* 上限に達したあとに残った券（改造した端末が先に取った券）でも断る */
  const held = {...s, adTicket: {id: "0123456789abcdef", at: t - wait, exp: t + MIN}};
  const r4 = act(env, held, {type: "boost.ad", ...EDIT, ticket: "0123456789abcdef"}, ctx({now: t}));
  need(!r4.ok && r4.why === "ad-limit", `${per + 1}回目の広告で進む（${r4.why}）`);
  /* 日本時間 23:59:59 は同じ日・0:00 で戻る */
  const late = jst(2026, 12, 20, 23, 59, 59);
  const full = {...editing(env, K["K-42"], ctx({now: late})), ads: {day: "2026-12-20", used: per}};
  need(act(env, full, {type: "boost.ticket"}, ctx({now: late})).why === "ad-limit", "23:59:59 に回数が戻る");
  const mid = jst(2026, 12, 21, 0, 0, 0);
  const next = act(env, full, {type: "boost.ticket"}, ctx({now: mid}));
  need(next.ok && view(env, next.s, ctx({now: mid})).boost.ads.left === per, `日本時間0時に回数が戻らない（${next.why}）`);
  const r = act(env, next.s, {type: "boost.ad", ...EDIT, ticket: next.got.ad.ticket}, ctx({now: mid + wait}));
  need(r.ok && same(r.s.ads, {day: "2026-12-21", used: 1}), "次の日の1回目が、その日の1回目として数わらない");
  /* いまの版の朝4時の日付（12/21 3:00 はまだ 12/20 の日）は、前の日として読む */
  const v3 = {...s, ads: {day: "2026-12-20", used: 4}};
  const three = jst(2026, 12, 21, 3, 0, 0);
  need(act(env, v3, {type: "boost.ticket"}, ctx({now: three})).ok, "いまの版の朝4時の日付の回数を、今日の分として読む");
  return true;
});

add("AD2 広告の券（いまの G-56）: 券を出してから決まった時間（SKIP.adMinMs）がたつまでは進まず、券は残る。違う券・切れた券（TICKET_MS）・使った券・前の券は断る。対象が無ければ券を残す。本番の書類では GAME_ADS_MOCK が無ければ広告を出さない（G-57）", async (env) => {
  const K = env.K;
  const wait = env.rules.SKIP.adMinMs;
  const life0 = editing(env, 20);
  const tk = act(env, life0, {type: "boost.ticket"});
  let s = ok(tk, "券");
  const id = tk.got.ad.ticket;
  need(tk.got.ad.waitMs === wait && same(s.adTicket, {id, at: T0, exp: T0 + env.red.TICKET_MS}), `券の形が、いまの版と違う: ${JSON.stringify(s.adTicket)}`);
  const ad = (raw, ticket, now, aim = EDIT) => act(env, raw, {type: "boost.ad", ...aim, ticket}, ctx({now}));
  const early = ad(s, id, T0 + wait - 1);
  need(!early.ok && early.why === "not-done" && same(early.s.adTicket, s.adTicket), `見終わる前に進む・券が消える（${early.why}）`);
  need(ad(s, "ffffffffffffffff", T0 + wait).why === "ticket", "出していない券で進む");
  need(ad(s, id, T0 + env.red.TICKET_MS).why === "ticket", "切れた券で進む");
  /* 対象が無ければ断り、券は残る */
  const bare = {...life(env), adTicket: s.adTicket};
  const none = ad(bare, id, T0 + wait, TRIP);
  need(!none.ok && none.why === "no-trip" && same(none.s.adTicket, s.adTicket) && !none.s.ads?.used,
    `対象の無い広告で、券か回数が動く（${none.why}）`);
  const done = ad(s, id, T0 + wait);
  s = ok(done, "見終わった券");
  need(s.adTicket === null, "使った券が残る");
  need(ad(s, id, T0 + wait + SEC).why === "ticket", "使った券でもう一度進む");
  /* 新しい券を出すと、前の券は使えない */
  const a1 = act(env, s, {type: "boost.ticket"}, ctx({now: T0 + MIN, seed: 1}));
  const a2 = act(env, a1.s, {type: "boost.ticket"}, ctx({now: T0 + MIN, seed: 2}));
  need(a1.got.ad.ticket !== a2.got.ad.ticket && ad(a2.s, a1.got.ad.ticket, T0 + MIN + wait).why === "ticket",
    "前の券で進む");
  /* 本番の書類: GAME_ADS_MOCK が無ければ出さない。試しの書類はいつも見本を出す */
  for (const [live, mock, on] of [[true, false, false], [true, true, true], [false, false, true]]) {
    await withAdsMock(mock, async () => {
      const p = place(env, life0, {live});
      const r = await p.post({type: "boost.ticket"});
      const tag = `${live ? "本番" : "試し"}・目印${mock ? "あり" : "なし"}`;
      need(on ? r.ok : (!r.ok && r.why === "ad-off"), `${tag}: 広告の券が ${r.ok ? "出る" : r.why}`);
      need(r.me.boost.ads.on === on && r.me.boost.ads.left === (on ? K["K-65"].adPerDay : 0), `${tag}: 画面の広告の欄が違う`);
    });
  }
  return true;
});

/* ---------------- ジュエルの台帳（いまの G-53・G-54） ---------------- */

add("JW1 ジュエル: はじめのジュエルから、そのあとは消える日の近いものから使う。切れたもの・取り消したもの・使い切ったものは使わない。足りない・負い目があるときは何も書かずに断る。1件ずつの欄は残りと使えるかのほかを変えない（G-53・G-54）", async (env) => {
  const K = env.K;
  /* 台帳の3件にまたがって使わせるので、ジュエル4つぶんの残りの旅にする（長さは K-65 から。旅の時間 K-21 には寄りかからない） */
  const rest = 4 * K["K-65"].jewelMin * MIN;
  const trip = onTrip(env);
  const s = {...trip, trips: {...trip.trips, "trip-1": {...trip.trips["trip-1"], endsAt: T0 + rest}}};
  const cost = costOf(K, rest);
  const lots = {
    soon: lot(env, 2, {at: T0 - 170 * DAY}),
    later: lot(env, cost + 3),
    starter: lot(env, 1, {at: T0 - 2 * DAY, source: "starter"}),
    gone: lot(env, 50, {at: T0 - 200 * DAY}),
    revoked: {...lot(env, 50, {at: T0 - 300 * DAY + DAY}), revoked: true},
    empty: {...lot(env, 9), left: 0, usable: false},
  };
  const p = place(env, s, {lots});
  const r = await p.post({type: "boost.jewel", ...TRIP});
  need(r.ok && r.got.boost.jewels === cost, `通らない（${r.why}）`);
  const got = p.lots();
  /* はじめ1 → 消える日の近い2 → 残りを後のものから */
  const want = {starter: 0, soon: 0, later: cost + 3 - (cost - 3)};
  for (const [id, left] of Object.entries(want)) {
    need(got[id].left === left && got[id].usable === left > 0, `${id} の残りが ${got[id].left}（${left}）`);
    const keep = (x) => ({...x, left: 0, usable: false});
    need(same(keep(got[id]), keep(lots[id])), `${id} の、残りのほかの欄が変わる`);
  }
  for (const id of ["gone", "revoked", "empty"]) need(same(got[id], lots[id]), `${id} を使う・書き換える`);
  need(r.me.boost.jewels.n === want.later, `画面のジュエルの数が ${r.me.boost.jewels.n}`);
  /* 足りない */
  const short = place(env, s, {lots: {a: lot(env, cost - 1), gone: lots.gone}});
  const sr = await short.post({type: "boost.jewel", ...TRIP});
  need(!sr.ok && sr.why === "jewels" && same(short.lots().a, lot(env, cost - 1)) &&
    short.doc().trips["trip-1"].endsAt === T0 + rest, `足りないのに使う・縮む（${sr.why}）`);
  /* ちょうど */
  const just = place(env, s, {lots: {a: lot(env, cost)}});
  need((await just.post({type: "boost.jewel", ...TRIP})).ok && just.lots().a.left === 0, "ちょうどの数で使えない");
  /* 負い目 */
  const owe = place(env, {...s, jewelDebt: 3}, {lots: {a: lot(env, 99)}});
  const or = await owe.post({type: "boost.jewel", ...TRIP});
  need(!or.ok && or.why === "jewels" && owe.lots().a.left === 99, `負い目があるのに使える（${or.why}）`);
  return true;
});

add("NT1 対象が無い: 旅の無い旅枠・もう帰った旅・編集中の1本が無い編集所は、ジュエルも広告も断り、何も使わない", async (env) => {
  const K = env.K;
  const cases = [
    ["旅の無い旅枠", life(env), TRIP, "no-trip", T0],
    ["帰った旅", onTrip(env), TRIP, "no-target", T0 + K["K-21"].bus * MIN],
    ["空の編集所", life(env), EDIT, "no-target", T0],
    ["上がった編集", editing(env, 1), EDIT, "no-target", T0 + editMin(K) * MIN],
  ];
  for (const [name, s, aim, why, now] of cases) {
    const p = place(env, s, {lots: {a: lot(env, 20)}, now});
    const r = await p.post({type: "boost.jewel", ...aim});
    need(!r.ok && r.why === why && p.lots().a.left === 20, `${name}: ジュエルで ${r.ok ? "通る" : r.why}（${why}）`);
    const t = await p.post({type: "boost.ticket"});
    p.clock.t += env.rules.SKIP.adMinMs;
    const a = await p.post({type: "boost.ad", ...aim, ticket: t.got.ad.ticket});
    need(!a.ok && a.why === why && p.doc().adTicket?.id === t.got.ad.ticket && !p.doc().ads?.used,
      `${name}: 広告で ${a.ok ? "通る" : a.why}・券か回数が動く`);
  }
  return true;
});

/* ---------------- 引き継ぎ（V-X07-2・VM-38） ---------------- */

add("X7-2 ジュエルは、いまの台帳（gamePlayers/<島>_<uid>/jewels）をそのまま使う。試しの書類は試しの台帳（gameTrial の下）だけを読み書きし、本番の台帳と書類に1つも書かない。試しのジュエルを受け取る操作は本番では 403（V-X07-2・VM-38）", async (env) => {
  const K = env.K;
  need(env.sv.sidePath("live", "jewels", ME) === `${LV(ME)}/${env.led.JEWELS}` &&
    env.sv.sidePath("trial", "jewels", ME) === `${TR(ME)}/${env.led.JEWELS}`, "台帳の道が違う");
  const s = onTrip(env);
  const cost = costOf(K, K["K-21"].bus * MIN);
  /* 本番: いまの台帳の1件（投げ銭）から使う */
  await withAdsMock(false, async () => {
    const p = place(env, s, {live: true, lots: {tip_1: lot(env, 10)}});
    const r = await p.post({type: "boost.jewel", ...TRIP});
    need(r.ok && p.lots().tip_1.left === 10 - cost, `本番でいまの台帳から使えない（${r.why}）`);
    const sum = env.led.jewelSummary(Object.entries(p.lots()).map(([id, v]) => env.led.grantOf(id, v)), 0, p.clock.t);
    need(r.me.boost.jewels.n === sum.n && r.me.place === "live", "本番の画面の数が、いまの台帳の数え方と違う");
    need(p.f.stats.writes.every((w) => w.startsWith(LV(ME))), `本番で、ほかの道に書く: ${p.f.stats.writes}`);
    const tj = await p.post({type: "trial.jewels"});
    need(tj.status === 403 && tj.why === "closed" && p.lots().tip_1.left === 10 - cost, "本番で試しのジュエルを受け取れる");
  });
  /* 試し: 本番の台帳が在っても読まない。受け取ったジュエルは試しの台帳に入る */
  const p = place(env, s);
  p.f.docs.set(`${LV(ME)}/jewels/tip_1`, {v: lot(env, 99), ver: 0});
  const no = await p.post({type: "boost.jewel", ...TRIP});
  need(!no.ok && no.why === "jewels", "試しの書類で、本番の台帳のジュエルを使える");
  const tj = await p.post({type: "trial.jewels"});
  const n = Math.ceil(Math.max(...Object.values(K["K-21"])) / K["K-65"].jewelMin);
  need(tj.ok && tj.got.jewels === n && tj.me.boost.jewels.n === n, `試しのジュエルが ${tj.got?.jewels}（${n}）`);
  const r = await p.post({type: "boost.jewel", ...TRIP});
  need(r.ok && r.me.boost.jewels.n === n - cost, `試しの台帳から使えない（${r.why}）`);
  need(p.f.docs.get(`${LV(ME)}/jewels/tip_1`).v.left === 99, "試しで本番の台帳が減る");
  const bad = p.f.stats.writes.filter((w) => !w.startsWith(`${TR(ME)}`));
  need(!bad.length && p.f.stats.writes.some((w) => w.startsWith(`${TR(ME)}/jewels/`)), `試しの外に書く: ${bad}`);
  return true;
});

/* ---------------- 口 ---------------- */

add("API-1 口: 画面の欄（ジュエルの残り・1つで進む分・広告の残り・旅と編集ごとのジュエルの数・試しの数）が K と台帳から出る。同じ操作の番号を2度送っても、2度は使わない。操作は game4-act で数える", async (env) => {
  const K = env.K;
  const s = ok(act(env, editing(env, 2), goBus), "旅と編集");
  const p = place(env, s, {now: T0 + 3 * MIN});
  const v = (await p.call("GET", "/game/v4/me", "Bearer t")).body.me.boost;
  const n = Math.ceil(Math.max(...Object.values(K["K-21"])) / K["K-65"].jewelMin);
  need(same(v, {jewels: {n: 0, debt: 0, nextExpiry: null}, jewelMin: K["K-65"].jewelMin, adMin: K["K-65"].adMin,
    ads: {on: true, left: K["K-65"].adPerDay, perDay: K["K-65"].adPerDay, waitSec: Math.ceil(env.rules.SKIP.adMinMs / SEC)},
    trips: {"trip-1": costOf(K, K["K-21"].bus * MIN - 3 * MIN)}, edit: costOf(K, editMin(K) * MIN - 3 * MIN), trial: n}),
  `画面の欄が違う: ${JSON.stringify(v)}`);
  /* ジュエル1つと広告1回は、同じ分だけ進む（決定の記録 0056 決定1・0131。片方だけ変えると、投げ銭のお礼が無料の広告より弱くなる） */
  need(v.jewelMin === v.adMin, `ジュエル1つ（${v.jewelMin} 分）と広告1回（${v.adMin} 分）の進む分が違う`);
  const g = await p.post({type: "trial.jewels"});
  need(g.ok && g.me.boost.jewels.n === n && g.me.boost.jewels.nextExpiry === p.clock.t + env.rules.SKIP.jewelDays * DAY,
    "試しのジュエルの数か期限が違う");
  const op = newOp();
  const a = await p.post({type: "boost.jewel", ...TRIP}, op);
  const b = await p.post({type: "boost.jewel", ...TRIP}, op);
  const want = n - costOf(K, K["K-21"].bus * MIN - 3 * MIN);
  need(a.ok && b.me.boost.jewels.n === want && p.doc().ops.filter((x) => x.id === op).length <= 1,
    `同じ番号で2度使う（${b.me.boost.jewels.n} / ${want}）`);
  need(p.uses("game4-act") === 3 && p.uses("game4-play") === 0, `数える枠が違う（act ${p.uses()}）`);
  return true;
});

/* ---------------- 言い張れないこと ---------------- */

add("LK-1 改造した画面が、縮める量・使うジュエルの数・ジュエルの残り・広告の回数・券を言い張れない（余計な欄は無視・作った券は断る・ジュエルや回数を書く操作が無い）", async (env) => {
  const K = env.K;
  const s = ok(act(env, editing(env, 2), goBus), "旅と編集");
  const lie = {jewels: 0, cost: 0, n: 0, ms: 9e9, by: "ad", left: 999, used: 0, ads: {day: "2099-01-01", used: 0},
    adTicket: {id: "0123456789abcdef", at: 0, exp: 9e15}, endsAt: 0, jewelDebt: 0, lots: [{id: "a", left: 999}],
    day: "2099-01-01", amount: 1e9, ticket: undefined};
  const runs = [];
  for (const extra of [{}, lie]) {
    const p = place(env, s, {lots: {a: lot(env, 20)}, now: T0 + MIN});
    const j = await p.post({type: "boost.jewel", ...TRIP, ...extra});
    const a = await watchAd(env, p, {type: "boost.ad", ...EDIT, ...extra});
    runs.push({j: j.got, a: a.got, lots: p.lots(), doc: p.doc()});
  }
  const [clean, forged] = runs;
  need(same(clean.j, forged.j) && same(clean.a, forged.a), `余計な欄で、縮めた量か数が変わる: ${JSON.stringify(forged.j)}`);
  need(same(clean.lots, forged.lots), "余計な欄で、台帳の残りが変わる");
  need(same(clean.doc.trips, forged.doc.trips) && same(clean.doc.edit, forged.doc.edit) &&
    same(clean.doc.ads, forged.doc.ads) && forged.doc.jewelDebt === clean.doc.jewelDebt, "余計な欄で、書類が変わる");
  need(clean.j.boost.jewels === costOf(K, K["K-21"].bus * MIN - MIN), "使うジュエルの数が K から出ない");
  /* 作った券・出していない券 */
  const p = place(env, s, {now: T0 + MIN});
  const fake = await p.post({type: "boost.ad", ...EDIT, ticket: "0123456789abcdef"});
  need(!fake.ok && fake.why === "ticket" && !p.doc().ads?.used, "作った券で進む");
  for (const ticket of ["", "XYZ", "0123", "g".repeat(16), "a".repeat(33), 12345678]) {
    need(refusedByShape(env, {type: "boost.ad", ...EDIT, ticket}), `形の違う券を受ける: ${ticket}`);
  }
  /* ジュエルの数・回数・券を書ける操作が無い（ジュエルを付けるのは試しの書類の1つだけ） */
  const types = Object.keys(env.reg.ops).filter((x) => /jewel|boost|ad\b|ticket|ads/.test(x)).sort();
  need(same(types, ["boost.ad", "boost.jewel", "boost.ticket", "trial.jewels"]), `ジュエルや広告に触る操作が違う: ${types}`);
  need(env.reg.ops["trial.jewels"].trialOnly === true, "試しのジュエルが、本番でも受け取れる");
  return true;
});

/* ---------------- 試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CHECKS = await import(pathToFileURL(join(REPO, "tools/game/v4sim/checks.mjs")).href);
const SIM_SRC = readFileSync(join(REPO, "tools/game/v4sim/sim.mjs"), "utf8");
const balOk = (k, id) => {
  const got = CHECKS.CHECKS.find((x) => x.id === id).measure(CHECKS.makeCtx(k));
  need(got.ok, `${id} が通らない（${got.value}）`);
};

add("SIM-1 旅に効く広告の進め方（いまより前に戻さない）と、広告の回数の日の区切りが、試算と同じ。付せんの特典は1日1回。BAL-05・BAL-41 が通る", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  for (const id of ["K-21", "K-44", "K-65", "K-73", "K-76"]) need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  /* 試算の watchAd（秒）: tr.end = max(t, tr.end - adMin*60) */
  need(SIM_SRC.includes("tr.end = Math.max(st.t, tr.end - a.adMin * 60);"), "試算の広告の進め方が変わった（見張りを直す）");
  const wait = env.rules.SKIP.adMinMs;
  for (const restMin of [1, 10, 29, 30, 31, 45, 60, 179]) {
    const s = onTrip(env);
    const now = T0 + wait;
    s.trips["trip-1"] = {...s.trips["trip-1"], endsAt: now + restMin * MIN};
    s.adTicket = {id: "0123456789abcdef", at: T0, exp: T0 + 9 * MIN};
    const r = act(env, s, {type: "boost.ad", ...TRIP, ticket: "0123456789abcdef"}, ctx({now}));
    const simEnd = Math.max(now / SEC, (now + restMin * MIN) / SEC - k["K-65"].value.adMin * 60) * SEC;
    need(r.ok && r.s.trips["trip-1"].endsAt === simEnd, `残り ${restMin} 分の旅が、試算と違う時刻になる（${(r.s.trips["trip-1"]?.endsAt - now) / MIN}）`);
  }
  /* 日の区切り: 試算の gameDay（秒）と day4 が同じ時刻で替わる */
  const base = jst(2026, 12, 21, 0, 0, 0);
  const sim0 = jst(2026, 12, 1, 0, 0, 0);
  for (const off of [-SEC, 0, SEC, 4 * H, DAY - SEC, DAY]) {
    const a = env.day.day4(base + off) === env.day.day4(base - SEC);
    const b = SIM.gameDay(k, (base + off - sim0) / SEC) === SIM.gameDay(k, (base - SEC - sim0) / SEC);
    need(a === b, `日本時間0時から ${off / MIN} 分の日の区切りが、試算と違う`);
  }
  need(K["K-73"].perDay === 1, "付せんの特典が1日1回でない");
  balOk(k, "BAL-05");
  balOk(k, "BAL-41");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const PB = "game/v4/parts/boost";
const BO = "game/v4/boost";
const breaks = {
  "d6-any": {why: "どの名前の対象も受ける（クールダウンやスタミナも名指せる）",
    patches: B(BO, "return b.target === \"edit\" ? { target: \"edit\" } : null;",
      "return typeof b.target === \"string\" ? { target: b.target } : null;"),
    red: ["D6-1", "D3-8"]},
  "d6-local": {why: "縮めるときに、クールダウンの欄も消す",
    patches: B(BO, "function shorten(s, aim, ms, lanes, now) {\n", "function shorten(s, aim, ms, lanes, now) {\n    s.local = {};\n"),
    red: ["D6-1"]},
  "d3-refill": {why: "ジュエルで縮めるとき、スタミナも戻す（受け口の見張りを「食べた」で通す）",
    patches: {[PB]: [
      ["type: \"boost.jewel\",", "type: \"boost.jewel\", stamina: \"eat\","],
      ["const ms = (0, boost_1.shorten)(s, aim, rest, (0, boost_1.lanesAt)(c), c.now);",
        "const ms = (0, boost_1.shorten)(s, aim, rest, (0, boost_1.lanesAt)(c), c.now);\n        s.stamina = { v: s.stamina.v + 3, at: s.stamina.at };"],
    ]},
    red: ["D6-1", "D3-8"]},
  "c1-haul": {why: "縮めた旅の持ち帰りのコインを0にする",
    patches: B(BO, "Object.assign(Object.assign({}, t), { endsAt })",
      "Object.assign(Object.assign({}, t), { endsAt, haul: Object.assign(Object.assign({}, t.haul), { coins: 0 }) })"),
    red: ["C1-6"]},
  "b8-star": {why: "時間短縮で上がった編集の1本を、星1の報酬にする",
    patches: B("game/v4/studio", "e.done.push({ key: l.key, at: now });",
      "e.done.push({ key: l.key.replace(/:\\d+$/, \":1\"), at: now });"),
    red: ["B8-9"]},
  "b8-latest": {why: "編集のジュエルを、いちばん遅く終わる1本の残りで数える",
    patches: B(BO, "rest = Math.min(rest, l.endsAt - now);", "rest = Math.max(rest === Infinity ? 0 : rest, l.endsAt - now);"),
    red: ["B8-9"]},
  "ad-cap": {why: "広告の見終わりで、1日の回数を見ない",
    patches: B(PB, "if (used >= k_gen_1.K[\"K-65\"].adPerDay)\n            return { ok: false, why: \"ad-limit\" };", ""),
    red: ["AD1"]},
  "ad-day": {why: "広告の回数を、日が替わっても戻さない",
    patches: B(BO, "if (!(0, shape_1.isObj)(a) || a.day !== (0, day_1.day4)(now))", "if (!(0, shape_1.isObj)(a))"),
    red: ["AD1"]},
  "ad-4am": {why: "ゲームの日の区切りを、日本時間の朝4時にする（いまの版のまま）",
    patches: B("game/v4/day", "const d = new Date(now + JST_MS - k_gen_1.K[\"K-76\"].hourJst * 3600000);",
      "const d = new Date(now + JST_MS - 4 * 3600000);"),
    red: ["AD1", "SIM-1"]},
  "ad-wait": {why: "券を出してすぐの見終わりでも進める",
    patches: B(PB, "if (c.now - t.at < boost_1.AD_WAIT_MS4)\n            return { ok: false, why: \"not-done\" };", ""),
    red: ["AD2"]},
  "ad-reuse": {why: "使った券を消さない（同じ券で何度も進める）",
    patches: B(PB, "s.adTicket = null;", ""),
    red: ["AD2"]},
  "ad-exp": {why: "切れた券も使える",
    patches: B(PB, "if (!t || t.id !== b.ticket || t.exp <= c.now) {", "if (!t || t.id !== b.ticket) {"),
    red: ["AD2"]},
  "ad-live": {why: "本番の書類でも、目印なしで広告（見本）を出す",
    patches: B("game/v4/serve", "return route === \"trial\" || process.env.GAME_ADS_MOCK === \"1\";", "return true;"),
    red: ["AD2"]},
  "jw-free": {why: "使うジュエルの数を0にする",
    patches: B(BO, "return rest > 0 ? Math.ceil(rest / jewelMs4()) : 0;", "return 0;"),
    red: ["D6-1", "C1-6", "B8-9", "JW1", "X7-2", "API-1", "LK-1"]},
  "jw-half": {why: "ジュエル1つで進む分を、広告1回の半分にする（決定の記録 0131 の前の形）",
    patches: B("game/v4/k.gen", "\"jewelMin\": 30", "\"jewelMin\": 15"),
    red: ["API-1", "SIM-1"]},
  "jw-short": {why: "足りなくても、あるだけ使って縮める",
    patches: B(PB, "const used = (0, ledger_1.spend)((0, boost_1.lotsOf)(rows), cost, c.now);",
      "const used = (0, ledger_1.spend)((0, boost_1.lotsOf)(rows), cost, c.now) || (0, boost_1.lotsOf)(rows).map((g) => ({ id: g.id, left: 0 }));"),
    red: ["JW1", "X7-2"]},
  "jw-debt": {why: "負い目があっても使える",
    patches: B(PB, "if ((Number(s.jewelDebt) || 0) > 0)\n            return { ok: false, why: \"jewels\" };", ""),
    red: ["JW1"]},
  "jw-nowrite": {why: "使ったジュエルを台帳に書かない",
    patches: B(PB, "return { ok: true, puts: (0, boost_1.lotPuts)(rows, used),", "return { ok: true, puts: [],"),
    red: ["C1-6", "JW1", "X7-2", "API-1"]},
  "nt-edit": {why: "編集中の1本が無くても、ジュエルと広告を受ける",
    patches: B(BO, "return rest === null ? { why: \"no-target\" } : rest;", "return rest === null ? 1 : rest;"),
    red: ["NT1"]},
  "x7-path": {why: "試しの書類のジュエルを、本番の台帳で読み書きする",
    patches: B("game/v4/serve", "if (col === \"jewels\")\n        return `${pathOf(route, uid)}/${shape_1.NAMES.jewels}`;",
      "if (col === \"jewels\")\n        return `${pathOf(\"live\", uid)}/${shape_1.NAMES.jewels}`;"),
    red: ["D6-1", "D3-8", "C1-6", "B8-9", "JW1", "X7-2", "LK-1"]},
  "x7-trial": {why: "試しのジュエルを、本番の書類でも受け取れる",
    patches: B(PB, "type: \"trial.jewels\",\n    trialOnly: true,", "type: \"trial.jewels\","),
    red: ["X7-2", "LK-1"]},
  "api-look": {why: "画面を返すとき、ジュエルの台帳を読まない",
    patches: B(PB, "look: (c) => [(0, boost_1.jewelRead)(c.now)],", "look: (c) => [],"),
    red: ["JW1", "X7-2", "API-1"]},
  "lk-trust": {why: "使うジュエルの数を、画面が送った数で決める",
    patches: {[PB]: [
      ["parse: (b) => (0, boost_1.aimOf)(b),",
        "parse: (b) => (0, boost_1.aimOf)(b) && Object.assign((0, boost_1.aimOf)(b), typeof b.jewels === \"number\" ? { jewels: b.jewels } : {}),"],
      ["const cost = (0, boost_1.jewelCost4)(rest);", "const cost = typeof aim.jewels === \"number\" ? aim.jewels : (0, boost_1.jewelCost4)(rest);"],
    ]},
    red: ["LK-1"]},
  "sim-nocap": {why: "広告で縮めた旅を、いまより前の時刻に戻す",
    patches: B(BO, "const endsAt = Math.max(now, t.endsAt - ms);", "const endsAt = t.endsAt - ms;"),
    red: ["C1-6", "SIM-1"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`D6-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の時間短縮（ジュエル・広告）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
