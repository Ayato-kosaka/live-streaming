/**
 * **島のくらし Ver.4 の美食家（飲食店街の空席・店と料理の出会い・食事のクイズ）が、仕様（`docs/island-game-v4.md`
 * 12章 V-C04・V-C05、16章の美食家の行、18章 V-E01-4、V-X08）どおりか。**（段6。#1767）
 *
 *     node functions/selftest/game_v4_gourmet_selftest.mjs
 *     BREAK=gm-noseat node functions/selftest/game_v4_gourmet_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **星・経験値・出会いの重み・空席の式は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1〜SIM-3）。
 * **出題の決まりは、試作の台（`site/components/game/v4/quiz.ts`）と突き合わせる**（QZ-5。同じ種で同じ並び）。
 *
 * 足（確かめ）は条ごと。名前の頭は 店と空席 GM・食事のクイズ QZ・試算との突き合わせ SIM。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {spawnSync} from "node:child_process";
import {existsSync, readFileSync} from "node:fs";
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

/** 在庫は一式で1つだけ読み、ほかの読み込みに差す（在庫から問題を外す確かめが、受け口の在庫にも効くように） */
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
  const qg = load(STOCK, {holder, patches: patches[STOCK] ? {[STOCK]: patches[STOCK]} : {}});
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg, ...stubs}});
  const env = {
    patches,
    holder,
    qg,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    st: one("game/v4/stamina"),
    go: one("game/v4/gourmet"),
    mig: one("game/v4/migrate"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/* ---------------------------------------------------------------- 試作の台（島の画面の側） */

const nodeReq = createRequire(join(REPO, "functions", "package.json"));
const ts = nodeReq("typescript");
/**
 * 試作の台の TypeScript を1枚、JS にして読む（画面の側の在庫と出題の決まりを、サーバーと突き合わせるため）。
 * @param {string} file `site/components/game/v4/` の中の名前
 * @param {object} mods 読み込む相手（`./k` など）
 * @return {object} exports
 */
function loadSite(file, mods = {}) {
  const src = readFileSync(join(REPO, "site/components/game/v4", file), "utf8");
  const js = ts.transpileModule(src, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const mod = {exports: {}};
  const req = (id) => {
    if (id in mods) return mods[id];
    throw new Error(`試作の台の ${file} が知らないものを読む: ${id}`);
  };
  new Function("require", "module", "exports", js)(req, mod, mod.exports);
  return mod.exports;
}
const SITE_K = loadSite("k.ts");
const SITE_RUN = loadSite("run.ts");
const SITE_QUIZ = loadSite("quiz.ts", {"./k": SITE_K, "./run": SITE_RUN});
const SITE_STOCK = loadSite("quizStock.ts");

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTGOURMETGOURMETGO";
const OTHER = "uidSELFTESTOTHEROTHEROTHERO";
const W1 = {island: ISL, landmarks: 1};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;

let opN = 0;
const newOp = () => `op-gourmet-${++opN}`;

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

/** 取引の頭を通した、その日の書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/**
 * 美食家を開いた人の書類（その日のデイリーは空にして、美食家の数えだけを見る）。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @param {boolean} open 美食家を開くか
 * @return {object} 書類
 */
function quiet(env, c = ctx(), open = true) {
  const s0 = ownAll(env.en.fresh4(c.uid, c.now), c.now);
  s0.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  const s = me(env, s0, c);
  if (!open) return s;
  s.hobbies = {...s.hobbies, gourmet: {at: c.now, by: "level"}};
  /* 開いたあとの読み出し（空いた席の料理が書類に決まる。V-C04-3） */
  return me(env, s, c);
}
/**
 * 画面に返す形の美食家の欄。画面ぜんぶ（`view4`）は1回の確かめで何百回も作ると重い（31周で300秒の上限に届いた。
 * 2026-12-23）ので、その欄を作る `gourmetView` を直に読む。`view4` の欄と同じことは GM-1 が確かめる
 */
const view = (env, s, c = ctx()) => env.go.gourmetView(s, c.world.island, c.uid, c.now);
/** 空いている席の1つ目（飲食店街の順 → 席の番号の順） */
function firstFree(g, skip = null) {
  for (const st of g.streets) {
    for (const x of st.seats) {
      if (x.free && !(skip && skip.street === st.id && skip.seat === x.seat)) {
        return {street: st.id, seat: x.seat, dish: x.dish};
      }
    }
  }
  return null;
}
const enterBody = (w, extra = {}) => ({type: "gourmet.enter", street: w.street, seat: w.seat, ...extra});
const planIn = (s) => s.play.gourmet.plan;
const rightOf = (q) => q.opts.flatMap((o, j) => (o.ok ? [j] : []));
const wrongOf = (q) => q.opts.flatMap((o, j) => (o.ok ? [] : [j]));
/** 席が戻るまでの時間（K-15 から、この見張りが組む） */
const seatMs = (K) => K["K-15"].recoverMin * MIN;
/** その習熟度になる最少の経験値（K-51 から） */
const xpFor = (K, lv) => K["K-51"].cum[Math.max(0, Math.min(lv, K["K-51"].cap) - 1)];
/** 星の上限（K-52・K-53 から、この見張りが組む） */
function capOf(K, lv) {
  let cap = 1;
  for (const [at, c] of K["K-52"].capByLevel) if (lv >= at) cap = c;
  return Math.min(cap, K["K-53"]);
}

/**
 * 残りの問いに全部答える。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {string | Function} how `right`・`wrong`・`none`、または問い → 選ぶ番号
 * @return {object} 書類
 */
function answerAll(env, s, c, how = "right") {
  let cur = s;
  const qs = planIn(cur).qs;
  for (let i = cur.play.gourmet.steps.length; i < qs.length; i++) {
    const picked = how === "right" ? rightOf(qs[i]) : how === "wrong" ? wrongOf(qs[i]) :
      typeof how === "function" ? how(qs[i], i) : [];
    const r = act(env, cur, {type: "gourmet.answer", i, picked}, c);
    need(r.ok, `問い ${i} に答えられない（${r.why}）`);
    cur = r.s;
  }
  return cur;
}

/**
 * 1回の食事を、入る → 全部答える → 終える まで回す。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} c 文脈
 * @param {string | Function} how 答え方
 * @param {object} where 席（無ければ空いている1つ目）
 * @return {object} `{e, f, s, dined, where}`
 */
function meal(env, s, c, how = "right", where = null) {
  const w = where ?? firstFree(view(env, s, c));
  need(w, "空いている席が無い");
  const e = act(env, s, enterBody(w), c);
  need(e.ok && !e.got.entered.resumed, `入れない・続きになった（${e.why}）`);
  const s1 = answerAll(env, e.s, c, how);
  const f = act(env, s1, {type: "gourmet.finish"}, c);
  need(f.ok, `終えられない（${f.why}）`);
  return {e, f, s: f.s, dined: f.got.dined, where: w};
}

/* ---------------------------------------------------------------- 口 */

/**
 * 偽の置き場（試しの書類に、美食家を開いた人を置く）。
 * @param {object} env 一式
 * @param {string[]} uids 置く人
 * @return {object} 偽の置き場
 */
function seedDb(env, uids) {
  const f = makeDb();
  for (const uid of uids) {
    const s = quiet(env, ctx({uid}));
    f.docs.set(TR(uid), {v: structuredClone(s), ver: 0});
  }
  return f;
}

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

/**
 * 口を通して1回の食事を回す。
 * @param {Function} call 口
 * @param {string} tok 本人
 * @param {Function} doc 書類を読む（正しい項目は、見張りがサーバーの書類から読む）
 * @return {Promise<object[]>} 返った本文の並び
 */
async function httpMeal(call, tok, doc) {
  const bodies = [];
  const m = await call("GET", "/game/v4/me", tok);
  bodies.push(m.body);
  const w = firstFree(m.body.me.gourmet);
  need(w, "口から見て空いている席が無い");
  const e = await call("POST", "/game/v4/act", tok, {...enterBody(w), op: newOp()});
  need(e.status === 200 && e.body.ok, `口から入れない（${e.status}・${e.body?.why}）`);
  bodies.push(e.body);
  const qs = doc().play.gourmet.plan.qs;
  for (let i = 0; i < qs.length; i++) {
    const r = await call("POST", "/game/v4/act", tok,
      {type: "gourmet.answer", i, picked: rightOf(qs[i]), op: newOp()});
    need(r.status === 200 && r.body.ok, `口から答えられない（${r.status}・${r.body?.why}）`);
    bodies.push(r.body);
  }
  const f = await call("POST", "/game/v4/act", tok, {type: "gourmet.finish", op: newOp()});
  need(f.status === 200 && f.body.ok, `口から終えられない（${f.status}・${f.body?.why}）`);
  bodies.push(f.body);
  return bodies;
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 店と空席（12.1） ---------------- */

add("GM-1 店と料理は在庫の料理と同じ並びで、飲食店街は K-15 の数。どの料理も1つの通りと希少度を持ち、どの通りにも普通の店がある（V-C04-1・V-C04-3）", (env) => {
  const K = env.K;
  const {go, qg} = env;
  const doc = quiet(env, ctx());
  need(same(env.en.view4(doc, ctx(), env.reg).gourmet, view(env, doc)), "画面ぜんぶ（view4）の美食家の欄が、その欄だけの読み出しと違う");
  const ids = qg.QUIZ_DISHES4.map((d) => d.id);
  need(ids.length > 0 && new Set(ids).size === ids.length, "料理が無い・重なる");
  need(same([...ids].sort(), Object.keys(go.RARITY4).sort()), "希少度の表と在庫の料理が違う");
  need(go.STREETS4.length === K["K-15"].streets, `飲食店街が K-15 の ${K["K-15"].streets} でない`);
  const cities = go.STREETS4.flatMap((s) => s.cities);
  need(new Set(cities).size === cities.length, "1つの街が2つの通りに入る");
  for (const d of qg.QUIZ_DISHES4) {
    const st = go.streetOf(d);
    need(st, `${d.id}（${d.city}）がどの通りにも入らない`);
    need(go.RARITIES4.includes(go.RARITY4[d.id]), `${d.id} の希少度が K-37 の鍵でない`);
  }
  for (const st of go.STREETS4) {
    const mine = qg.QUIZ_DISHES4.filter((d) => st.cities.includes(d.city));
    need(mine.length > 0, `${st.name} に店が無い（空の通り）`);
    need(mine.some((d) => go.RARITY4[d.id] === "common"), `${st.name} に普通の店が無い（始めた人が入れない）`);
  }
  return true;
});

add("GM-2 空席は本人だけのもので、通りごとに K-15 の数。1席ずつ K-15 の分のあとに戻り、ほかの人が入っても減らない（V-C04-2）", async (env) => {
  const K = env.K;
  const ms = seatMs(K);
  const c = ctx();
  const s0 = quiet(env, c);
  const g = view(env, s0, c);
  need(g.streets.length === K["K-15"].streets, "画面の通りの数が K-15 と違う");
  for (const st of g.streets) {
    need(st.seats.length === K["K-15"].seatsPerStreet && st.seats.every((x) => x.free && x.dish),
      `${st.name}: 席が K-15 の数でない・始めから空いていない`);
  }
  const A = {street: g.streets[0].id, seat: 0};
  const B = {street: g.streets[1].id, seat: 1};
  const a = meal(env, s0, c, "right", A);
  const cB = ctx({now: T0 + 3 * MIN});
  const b = meal(env, a.s, cB, "right", B);
  const seatOf = (gv, w) => gv.streets.find((x) => x.id === w.street).seats[w.seat];
  const at = (t) => view(env, b.s, ctx({now: t}));
  const v1 = at(T0 + ms - 1);
  need(!seatOf(v1, A).free && seatOf(v1, A).backAt === T0 + ms && !seatOf(v1, B).free,
    "使った席が K-15 の分より前に戻った・戻る時刻が違う");
  const others = v1.streets.flatMap((x) => x.seats.map((y) => ({...y, street: x.id})))
    .filter((y) => !(y.street === A.street && y.seat === A.seat) && !(y.street === B.street && y.seat === B.seat));
  need(others.every((y) => y.free), "使っていない席まで塞がった（席が1つずつでない）");
  const v2 = at(T0 + ms);
  need(seatOf(v2, A).free && !seatOf(v2, B).free && seatOf(v2, B).backAt === T0 + 3 * MIN + ms,
    "席が1つずつ戻らない");
  need(seatOf(at(T0 + 3 * MIN + ms), B).free, "2つ目の席が戻らない");
  /* 口を通して: テスターが全部の席を使っても、あやとの席は1つも減らない。書くのは人ごとの試しの書類だけ */
  const f = seedDb(env, [UID.t, UID.owner]);
  const {call} = v4Caller(env, f);
  const first = await call("GET", "/game/v4/me", "Bearer owner");
  const n = K["K-15"].streets * K["K-15"].seatsPerStreet;
  for (let i = 0; i < n; i++) await httpMeal(call, "Bearer t", () => f.docs.get(TR(UID.t)).v);
  const tm = await call("GET", "/game/v4/me", "Bearer t");
  need(tm.body.me.gourmet.streets.every((x) => x.seats.every((y) => !y.free)), "テスターの席が全部塞がらない");
  const after = await call("GET", "/game/v4/me", "Bearer owner");
  need(same(after.body.me.gourmet.streets, first.body.me.gourmet.streets),
    "ほかの人が入ると、自分の空席が減った・変わった");
  need(f.stats.writes.every((p) => p.startsWith("gameTrial/")), "美食家が人ごとの試しの書類の外に書いた");
  return true;
});

add("GM-3 席に出る店と料理は、席が戻った時刻・本人・席で決まり、開き直しても変わらない。準備中の席は戻る時刻だけを見せ、何が出るかを見せない（V-C04-3）", (env) => {
  const K = env.K;
  const {go} = env;
  const c = ctx();
  const s = quiet(env, c);
  const g1 = view(env, s, c);
  need(same(view(env, s, c), g1) && same(view(env, me(env, s, c), c).streets, g1.streets),
    "開き直すと、席に出る店と料理が変わった");
  /* 戻るたびに引き直し、人ごとに違う */
  const st = go.STREETS4[go.STREETS4.length - 1];
  const lv = 10;
  const seq = (uid) => Array.from({length: 80}, (_, i) =>
    go.seatDish(ISL, uid, st, 0, T0 + i * seatMs(K), lv)?.id);
  const mine = seq(ME);
  need(same(seq(ME), mine), "同じ席・同じ戻った時刻で、引く料理が変わった");
  need(new Set(mine).size > 1, "席が戻っても、出る料理が引き直されない");
  need(!same(seq(OTHER), mine), "人が違っても、出る料理の並びが同じ");
  /* 準備中の席: 戻る時刻だけ。押した料理と違う料理が出ていれば入らない */
  const w = firstFree(g1);
  const e = act(env, s, enterBody(w, {dish: w.dish.id}), c);
  need(e.ok && planIn(e.s).dish === w.dish.id, `画面に出た料理で入れない（${e.why}）`);
  const busy = view(env, e.s, ctx({now: T0 + MIN})).streets.find((x) => x.id === w.street).seats[w.seat];
  need(same(Object.keys(busy).sort(), ["at", "backAt", "dish", "free", "seat"]) && busy.dish === null && busy.at === null &&
    busy.free === false && busy.backAt === T0 + seatMs(K), `準備中の席が、何が出るかを見せた: ${JSON.stringify(busy)}`);
  const other = qgOther(env, w.dish.id);
  const bad = act(env, s, enterBody(w, {dish: other}), c);
  need(!bad.ok && bad.why === "gone" && !bad.write && !bad.s.play?.gourmet,
    `画面と違う料理で入った・断ったのに書いた（${bad.why}）`);
  return true;
});
/** ほかの料理の id */
const qgOther = (env, id) => env.qg.QUIZ_DISHES4.find((d) => d.id !== id).id;

add("GM-4 出会える店と料理は習熟度で増え、珍しい店ほど高いレベルで開き、レベルで出会いやすくなる（K-37）。出る店は時刻で変わらない（V-C04-4・V-C04-10）", (env) => {
  const K = env.K;
  const G = K["K-37"];
  const {go, qg} = env;
  const want = (rarity, lv) => (lv < G.unlockLv[rarity] ? 0 :
    G.weights[rarity] * (rarity === "rare" ? 1 + G.rarePerLevel * (lv - G.unlockLv.rare) : 1));
  for (const st of go.STREETS4) {
    let prevN = 0;
    let prevRare = 0;
    for (let lv = 1; lv <= K["K-51"].cap; lv++) {
      const pool = go.poolOf(st, lv);
      const ids = qg.QUIZ_DISHES4.filter((d) => st.cities.includes(d.city) && want(go.RARITY4[d.id], lv) > 0)
        .map((d) => d.id);
      need(same(pool.map((p) => p.d.id), ids), `${st.name} Lv${lv}: 出会える料理が K-37 と違う`);
      for (const p of pool) {
        need(Math.abs(p.w - want(go.RARITY4[p.d.id], lv)) < 1e-9, `${p.d.id} Lv${lv}: 重みが K-37 と違う`);
      }
      need(pool.length >= prevN, `${st.name}: レベルが上がって出会える料理が減った`);
      prevN = pool.length;
      const rare = pool.filter((p) => go.RARITY4[p.d.id] === "rare");
      const share = rare.reduce((a, p) => a + p.w, 0) / pool.reduce((a, p) => a + p.w, 0);
      if (rare.length && lv > G.unlockLv.rare) need(share > prevRare, `${st.name} Lv${lv}: 珍しい店に出会いやすくならない`);
      prevRare = share;
    }
  }
  /* 実際に引く数の割合（いちばん高いレベル・珍しい店のある通り） */
  const st = go.STREETS4.find((x) => qg.QUIZ_DISHES4.some((d) => x.cities.includes(d.city) && go.RARITY4[d.id] === "rare"));
  const lv = K["K-51"].cap;
  const pool = go.poolOf(st, lv);
  const tot = pool.reduce((a, p) => a + p.w, 0);
  const N = 6000;
  const hit = {};
  for (let i = 0; i < N; i++) {
    const d = go.seatDish(ISL, ME, st, i % 2, T0 + i * 7919, lv);
    hit[d.id] = (hit[d.id] ?? 0) + 1;
  }
  for (const p of pool) {
    const got = (hit[p.d.id] ?? 0) / N;
    need(Math.abs(got - p.w / tot) < 0.03, `${p.d.id}: 引いた割合 ${got.toFixed(3)} が重み ${(p.w / tot).toFixed(3)} と違う`);
  }
  /* 時刻: 使っていない席も、使って戻った席も、昼でも夜でも同じ店 */
  const s = quiet(env);
  const used = meal(env, s, ctx(), "none").s;
  for (const doc of [s, used]) {
    const day = Array.from({length: 24}, (_, h) => view(env, doc, ctx({now: T0 + DAY + h * H})).streets);
    need(day.every((x) => same(x, day[0])), "時刻で出る店が変わった");
  }
  return true;
});

add("GM-5 入店は無料で、スタミナを K-12 の dine だけ使い、その席を使う。空席が無いと入れず、断ったら何も変えない（V-C04-5・V-C04-2）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  const w = firstFree(view(env, s0, c));
  const e = act(env, s0, enterBody(w), c);
  need(e.ok && !e.got.entered.resumed, `空いている席に入れない（${e.why}）`);
  need(e.s.coins === s0.coins && same(e.s.bag, s0.bag), "入店でコイン・食材を使った");
  need(env.st.staminaNow(e.s, c.now) === K["K-11"] - K["K-12"].dine, "入店で使うスタミナが K-12 と違う");
  need(e.s.local[ISL].seats[w.street][w.seat] === c.now, "入った席を使ったことにしない");
  need(view(env, e.s, c).cost === K["K-12"].dine, "画面に出す入店のスタミナが K-12 と違う");
  /* 全部の席を使い切ると、どこにも入れない */
  let s = s0;
  const n = K["K-15"].streets * K["K-15"].seatsPerStreet;
  for (let i = 0; i < n; i++) {
    s.stamina = {v: K["K-11"], at: c.now};
    s = meal(env, s, c, "none").s;
  }
  const full = view(env, s, c);
  need(full.streets.every((x) => x.seats.every((y) => !y.free && y.dish === null)), "使い切ったのに空いている席がある");
  need(firstFree(full) === null, "使い切ったのに空いている席を返した");
  s.stamina = {v: K["K-11"], at: c.now};
  for (const st of full.streets) {
    for (const y of st.seats) {
      const r = act(env, s, enterBody({street: st.id, seat: y.seat}), c);
      need(!r.ok && r.why === "seat" && !r.write && !r.s.play?.gourmet &&
        env.st.staminaNow(r.s, c.now) === K["K-11"] && same(r.s.playDay, s.playDay),
      `空いていない席に入った・断ったのに使った（${st.id}-${y.seat}: ${r.why}）`);
    }
  }
  /* スタミナが足りなければ入らない。美食家を開いていなければ入らない */
  const poor = quiet(env, c);
  poor.stamina = {v: K["K-12"].dine - 1, at: c.now};
  const p = act(env, poor, enterBody(w), c);
  need(!p.ok && p.why === "stamina" && !p.write && !p.s.local?.[ISL]?.seats?.[w.street]?.[w.seat],
    `足りないのに入った・席を使った（${p.why}）`);
  const shut = quiet(env, c, false);
  const l = act(env, shut, enterBody(w), c);
  need(!l.ok && l.why === "locked" && !l.write, `美食家を開いていない人が入った（${l.why}）`);
  return true;
});

add("GM-6 途中で離れて戻っても、出題と判定済みの問いを引き直さず、二度払わず、席を重ねて使わない。どの席を押しても同じ1回の続き（V-C04-6・V-X08-4）", (env) => {
  const K = env.K;
  const c0 = ctx({seed: 11});
  const s0 = quiet(env, c0);
  const w = firstFree(view(env, s0, c0));
  const a = act(env, s0, enterBody(w), c0);
  need(a.ok && !a.got.entered.resumed, `入れない（${a.why}）`);
  const plan0 = structuredClone(planIn(a.s));
  const q0 = plan0.qs[0];
  const b = act(env, a.s, {type: "gourmet.answer", i: 0, picked: rightOf(q0)}, c0);
  need(b.ok && !b.got.answered.already, `1問目に答えられない（${b.why}）`);
  const pts0 = b.got.answered.pts;
  /* 30分離れて開き直し、別の通りの席を押す（口の種は取引ごとに変わる） */
  const t1 = T0 + 30 * MIN;
  const c1 = ctx({now: t1, seed: 99});
  const opened = me(env, b.s, c1);
  const v1 = view(env, opened, c1);
  need(v1.play && v1.play.id === a.got.entered.id && v1.play.next.i === 1 && v1.play.steps.length === 1,
    "開き直すと、続きの問いから出ない");
  const other = firstFree({streets: v1.streets.filter((x) => x.id !== w.street)});
  const r = act(env, opened, enterBody(other), c1);
  need(r.ok && r.got.entered.resumed && r.got.entered.id === a.got.entered.id, `続きにならない（${r.why}）`);
  need(same(planIn(r.s), plan0), "続きで、問いと選択肢の並びを引き直した");
  need(same(r.s.play.gourmet.steps, b.s.play.gourmet.steps), "続きで、判定の済んだ問いが変わった");
  need(env.st.staminaNow(r.s, t1) === env.st.staminaNow(opened, t1), "続きでスタミナを二度払った");
  need(same(r.s.local[ISL].seats, b.s.local[ISL].seats), "続きで、別の席を使った");
  /* 判定の済んだ問いの2度目は、前の判定を返すだけ。飛ばして先の問いには答えられない */
  const again = act(env, r.s, {type: "gourmet.answer", i: 0, picked: wrongOf(q0)}, c1);
  need(again.ok && again.got.answered.already && again.got.answered.pts === pts0 &&
    same(again.s.play.gourmet.steps, b.s.play.gourmet.steps), "判定の済んだ問いを判定し直した");
  const skip = act(env, r.s, {type: "gourmet.answer", i: 2, picked: []}, c1);
  need(!skip.ok && skip.why === "bad-request", `問いを飛ばして答えられた（${skip.why}）`);
  /* 終えるまで同じ趣味の次の1回を始めない: 最後まで答えて終えると、次は新しい1回 */
  const done = act(env, answerAll(env, r.s, c1, "right"), {type: "gourmet.finish"}, c1);
  need(done.ok, `続きを終えられない（${done.why}）`);
  const next = act(env, done.s, enterBody(firstFree(view(env, done.s, c1))), c1);
  need(next.ok && !next.got.entered.resumed &&
    env.st.staminaNow(next.s, t1) === env.st.staminaNow(done.s, t1) - K["K-12"].dine,
  "終えたあとの新しい1回で払わない・続きになった");
  return true;
});

add("GM-7 食事を終えると、星の付いた動画素材 v:<料理>:<星> が1つだけ入り、図鑑の外食に料理と最高品質が載る。最高品質は下がらない（V-C04-7・V-E01-4）", (env) => {
  const c = ctx();
  const s0 = quiet(env, c);
  const m = meal(env, s0, c, "right");
  const d = m.dined;
  const key = `v:${d.dish}:${d.star}`;
  need(d.item === key && d.dish === m.where.dish.id, "手に入れた動画素材の鍵が違う");
  const changed = Object.keys({...m.s.bag, ...s0.bag}).filter((k) => (m.s.bag[k] ?? 0) !== (s0.bag[k] ?? 0));
  need(same(changed, [key]) && m.s.bag[key] - (s0.bag[key] ?? 0) === 1, `持ち物の変わり方が動画素材1つでない: ${changed}`);
  need(m.s.dex[`o:${d.dish}`] === c.now && m.s.best[`o:${d.dish}`] === d.star && d.first, "図鑑の外食に載らない");
  /* 動画素材の鍵は Ver.4 の一覧で読める（読めない鍵として数えない。口が毎回「読めない鍵」を記録しない） */
  need(!env.mig.unknownOfPlayer4(m.s).length, `動画素材の鍵が読めない鍵に数えられた: ${env.mig.unknownOfPlayer4(m.s)}`);
  /* 前に高い星で食べた料理を、低い星で食べても下がらない。初めてではない */
  const c2 = ctx({now: T0 + H});
  const s1 = structuredClone(m.s);
  const w = firstFree(view(env, s1, c2));
  const k2 = `o:${w.dish.id}`;
  s1.dex = {...s1.dex, [k2]: T0 - DAY};
  s1.best = {...s1.best, [k2]: 5};
  const m2 = meal(env, s1, c2, "wrong", w);
  need(m2.dined.star === 1 && !m2.dined.first && m2.s.best[k2] === 5 && m2.s.dex[k2] === T0 - DAY,
    `最高品質が下がった・図鑑の日付が変わった（${m2.s.best[k2]}）`);
  need(m2.s.bag[`v:${w.dish.id}:1`] === (s1.bag[`v:${w.dish.id}:1`] ?? 0) + 1, "星1の動画素材が入らない");
  return true;
});

add("GM-8 店と料理には、店の名前・街・食べた日・配信・写真が付き、どの配信のどの料理かをたどれる（V-C04-1・V-C04-8）", (env) => {
  const c = ctx();
  const s = quiet(env, c);
  const g = view(env, s, c);
  const shown = g.streets.flatMap((x) => x.seats.map((y) => y.dish)).filter(Boolean);
  need(shown.length, "席に料理が出ていない");
  for (const d of shown) {
    const src = env.qg.QUIZ_DISHES4.find((x) => x.id === d.id);
    for (const k of ["name", "shop", "city", "date", "v", "photo", "card"]) {
      need(same(d[k], src[k]), `${d.id}: 画面の ${k} が在庫と違う`);
    }
    need(/^\d{4}-\d{2}-\d{2}$/.test(d.date) && /^[\w-]{11}$/.test(d.v), `${d.id}: 食べた日・配信が無い`);
    need(existsSync(join(REPO, "site/public", d.photo)), `${d.id}: 写真が島に無い（${d.photo}）`);
  }
  const e = act(env, s, enterBody(firstFree(g)), c);
  const pv = view(env, e.s, c).play;
  const src = env.qg.QUIZ_DISHES4.find((x) => x.id === planIn(e.s).dish);
  need(pv.dish.id === src.id && pv.dish.v === src.v && pv.dish.date === src.date &&
    pv.dish.intro === src.intro && pv.dish.memory === src.memory, "遊んでいる1回の料理に、出典と説明が付かない");
  return true;
});

add("GM-9 美食家の経験値は食事を終えたときだけ K-38（星で増える）、初めての料理は K-55 を足す。入っただけ・答えただけでは入らず、行動 dine も終えたときに1度（V-C04-9）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  s0.daily = {day: env.day.day4(c.now), at: c.now, tasks: [
    task4("dine", `o:${planIn(act(env, s0, enterBody(firstFree(view(env, s0, c))), c).s).dish}`)]};
  const e = act(env, s0, enterBody(firstFree(view(env, s0, c))), c);
  need(e.ok && same(e.s.xp, s0.xp) && e.s.daily.tasks[0].n === 0, "入っただけで経験値・デイリーが動いた");
  const s1 = answerAll(env, e.s, c, "right");
  need(same(s1.xp, s0.xp) && s1.daily.tasks[0].n === 0, "答えただけで経験値・デイリーが動いた");
  const f = act(env, s1, {type: "gourmet.finish"}, c);
  const x = K["K-38"];
  const star = f.got.dined.star;
  const want = x.base + x.perStar * (star - 1) + K["K-55"];
  need(f.ok && f.s.xp.gourmet - (s0.xp.gourmet ?? 0) === want && f.got.dined.xp === want,
    `初めての料理の経験値が K-38＋K-55 の ${want} でない（${f.s.xp.gourmet}）`);
  need(f.s.daily.tasks[0].done !== null, "食事を終えてもデイリーの「店で食べる」に数えない");
  const others = Object.keys(f.s.xp).filter((h) => h !== "gourmet" && f.s.xp[h] !== s0.xp[h]);
  need(!others.length, `ほかの趣味の経験値が動いた: ${others}`);
  /* 2度目の料理は K-55 を足さない */
  const c2 = ctx({now: T0 + H});
  const s2 = structuredClone(f.s);
  const w = firstFree(view(env, s2, c2));
  s2.dex = {...s2.dex, [`o:${w.dish.id}`]: T0 - DAY};
  const m2 = meal(env, s2, c2, "wrong", w);
  need(m2.s.xp.gourmet - s2.xp.gourmet === x.base, `2度目の料理の経験値が K-38 の星1 でない（${m2.dined.xp}）`);
  return true;
});

add("GM-10 1回の食事の報酬は1度だけ: 答え終える前は終えられず、終えたあとは同じ番号でも新しい番号でも二度付かない（V-X08-4）", (env) => {
  const c = ctx();
  const s0 = quiet(env, c);
  const e = act(env, s0, enterBody(firstFree(view(env, s0, c))), c);
  const early = act(env, e.s, {type: "gourmet.finish"}, c);
  need(!early.ok && early.why === "not-done" && !early.write, `答え終える前に終えられた（${early.why}）`);
  const s1 = answerAll(env, e.s, c, "right");
  const op = newOp();
  const f = act(env, s1, {type: "gourmet.finish", op}, c);
  need(f.ok, `終えられない（${f.why}）`);
  const again = act(env, f.s, {type: "gourmet.finish", op}, c);
  need(again.again && same(again.s.bag, f.s.bag) && same(again.s.xp, f.s.xp), "同じ番号の2度目で、報酬が二度付いた");
  const fresh = act(env, f.s, {type: "gourmet.finish"}, c);
  need(!fresh.ok && fresh.why === "no-play" && same(fresh.s.bag, f.s.bag) && same(fresh.s.xp, f.s.xp),
    `新しい番号で、終えた1回の報酬がもう一度付いた（${fresh.why}）`);
  const late = act(env, f.s, {type: "gourmet.answer", i: 0, picked: []}, c);
  need(!late.ok && late.why === "no-play", `終えた1回に答えられた（${late.why}）`);
  return true;
});

add("GM-11 1日の枠は始めた1回で数える: 答える・終えるは game4-act を使わず game4-play（K-63 × 1回の段の呼び出しの上限）で数え、入店は game4-act。1回の段の呼び出し（K-34 の問題数 + 1）は上限に収まる（V-X08-2・K-63）", async (env) => {
  const f = seedDb(env, [UID.t]);
  const {call, quota} = v4Caller(env, f);
  const doc = () => f.docs.get(TR(UID.t)).v;
  await httpMeal(call, "Bearer t", doc);
  const used = (kind) => quota.get(`${kind}_${UID.t}`) ?? 0;
  const calls = env.K["K-34"].questions + 1;
  need(used("game4-act") === 1, `入店のほかに game4-act を使った（${used("game4-act")}）`);
  need(used("game4-play") === calls, `答える・終えるを game4-play で数えない（${used("game4-play")} / ${calls}）`);
  const ops = env.parts.PARTS.find((p) => p.name === "gourmet").ops;
  const mark = Object.fromEntries(ops.map((o) => [o.type, !!o.inPlay]));
  need(same(mark, {"gourmet.enter": false, "gourmet.answer": true, "gourmet.finish": true}),
    `段の呼び出しの印が違う: ${JSON.stringify(mark)}`);
  need(calls <= env.h4.PLAY_CALLS && env.h4.V4_QUOTA["game4-play"] === env.K["K-63"] * env.h4.PLAY_CALLS,
    `1回の段の呼び出し ${calls} が上限 ${env.h4.PLAY_CALLS} に収まらない`);
  return true;
});

add("GM-12 同じ通りの空いた席に、同じ料理を並べない（2席に同じ店が2枚並ぶと、選べるのが1つに見える）。重ならない席の料理は席ごとの種のまま（seatDish と同じ）で、引き直した席の料理でも入れる（V-C04-3・K-15）", (env) => {
  const {go} = env;
  let clash = 0;
  let kept = 0;
  let entered = false;
  for (let i = 0; i < 120; i++) {
    const uid = `uidSELFTESTSEAT${String(i).padStart(12, "0")}`;
    const c = ctx({uid});
    const s = quiet(env, c);
    const lv = go.gourmetLevel(s);
    for (const st of view(env, s, c).streets) {
      const street = go.STREETS4.find((x) => x.id === st.id);
      const pool = go.poolOf(street, lv);
      const shown = st.seats.filter((x) => x.free && x.dish).map((x) => x.dish.id);
      if (pool.length >= 2) need(new Set(shown).size === shown.length, `${st.id}: 空いた席に同じ料理が並んだ（${shown.join("・")}）`);
      /* 席ごとの種で引いた料理（引き直す前） */
      const raw = st.seats.map((x) => go.seatDish(ISL, uid, street, x.seat, 0, lv)?.id ?? null);
      if (raw[0] && raw[0] === raw[1]) {
        clash += 1;
        need(st.seats[0].dish?.id === raw[0], `${st.id}: 先に引く席（番号の小さい席）の料理まで変わった`);
        if (!entered && st.seats[1].dish) {
          const w = {street: st.id, seat: 1, dish: st.seats[1].dish};
          const e = act(env, s, enterBody(w, {dish: w.dish.id}), c);
          need(e.ok && planIn(e.s).dish === w.dish.id, `引き直した席の料理で入れない（${e.why}）`);
          entered = true;
        }
      } else {
        kept += 1;
        need(same(st.seats.map((x) => x.dish?.id ?? null), raw), `${st.id}: 重ならない席の料理が、席ごとの種と違う`);
      }
    }
  }
  /* 重なりが起きない並びでは、この確かめは何も見ていない */
  need(clash > 0 && kept > 0 && entered, `席ごとの種で重なる人が見つからない（重なり ${clash}・重ならない ${kept}）`);
  return true;
});

add("GM-13 受け取って、まだ食べていない料理は、その街の通りの空いた席にかならず出て、入れる。画面に返す `dishes` は、持っている料理ごとに通り・食べたか・いま出ている席か空く時刻を持つ（珍しい料理〈ムサカ〉を買って物語を終えても、抽選で出ないままだった。利用者の付箋 2026-12-22）", (env) => {
  const {go} = env;
  const rare = Object.keys(go.RARITY4).filter((id) => go.RARITY4[id] === "rare");
  let entered = 0;
  for (const id of rare) {
    for (let i = 0; i < 30; i++) {
      const c = ctx({uid: `uidSELFTESTFRESH${String(i).padStart(12, "0")}`});
      const s = quiet(env, c);
      s.xp = {...s.xp, gourmet: xpFor(env.K, 10)};
      /* ほかの料理は食べたことがあり、この1つだけがまだ */
      s.dex = {...s.dex};
      for (const x of go.ownedDishes4(s)) if (x !== id) s.dex[`o:${x}`] = {at: T0, n: 1};
      delete s.dex[`o:${id}`];
      if (!go.ownedDishes4(s).has(id) || go.poolOf(go.streetOf(go.dishOf(id)), go.gourmetLevel(s)).every((p) => p.d.id !== id)) continue;
      const v = view(env, s, c);
      const row = v.dishes.find((d) => d.id === id);
      const st = v.streets.find((x) => x.id === row?.street);
      need(row && !row.eaten && row.streetName === st?.name, `${id}: 持っている料理の一覧に無い（${JSON.stringify(row)}）`);
      need(row.seat !== null && st.seats[row.seat].dish?.id === id, `${id}: 受け取ったのに、どの席にも出ない`);
      if (i === 0) {
        const e = act(env, s, enterBody({street: st.id, seat: row.seat, dish: st.seats[row.seat].dish}, {dish: id}), c);
        need(e.ok && planIn(e.s).dish === id, `${id}: 一覧の席に入れない（${e.why}）`);
        const w = view(env, e.s, c).dishes.find((d) => d.id === id);
        need(w.seat === null || w.seat !== row.seat, `${id}: 使った席に、まだ出ていると言う`);
        entered++;
      }
    }
  }
  need(entered > 0, "見本の前提: 珍しい料理に入れる人がいない");
  return true;
});

add("GM-14 席に1度出た店は、その席を使うまで変わらない。隣の席に入る前・入ったあと・食べ終えたあと・隣の席が戻ったあと・レベルが上がったあとで、同じ店のまま（V-C04-3。前は、片方の席に入るともう片方の店が別の料理に入れ替わった）", (env) => {
  const {go, K} = env;
  const ms = seatMs(K);
  let pairs = 0;
  let clash = 0;
  for (let i = 0; i < 60; i++) {
    const uid = `uidSELFTESTHOLD${String(i).padStart(13, "0")}`;
    const c = ctx({uid});
    const s = quiet(env, c);
    s.xp = {...s.xp, gourmet: xpFor(K, 1 + (i % 4))};
    /* 持っている料理は、街ごとに少ない順（序盤ほど起きやすい）。ほかは食べたことがある */
    const owned = [...go.ownedDishes4(s)];
    if (i % 2) for (const id of owned.slice(8)) delete s.story.done[`dish:${id}`];
    for (const id of owned) s.dex[`o:${id}`] = T0 - DAY;
    for (const st of view(env, s, c).streets) {
      for (const first of [0, 1]) {
        const other = 1 - first;
        const seat = (doc, now, k) => view(env, doc, ctx({uid, now})).streets.find((x) => x.id === st.id).seats[k];
        const a = seat(s, T0, first).dish;
        const b = seat(s, T0, other).dish;
        if (!a || !b) continue;
        pairs += 1;
        const street = go.STREETS4.find((x) => x.id === st.id);
        const raw = [0, 1].map((k) => go.seatDish(ISL, uid, street, k, 0, go.gourmetLevel(s), go.ownedDishes4(s))?.id);
        if (raw[0] === raw[1] && a.id !== b.id) clash += 1;
        const keep = (doc, now, when) => {
          const x = seat(doc, now, other);
          need(x.free && x.dish?.id === b.id, `${st.id}-${other}: ${when}、${b.id} が ${x.dish?.id ?? "準備中"} に替わった（隣で食べたのは ${a.id}）`);
        };
        const w = {street: st.id, seat: first, dish: a};
        const e = act(env, s, enterBody(w, {dish: a.id}), c);
        need(e.ok, `画面に出た料理で入れない（${e.why}）`);
        keep(e.s, T0 + 1, "隣の席に入ったあと");
        const d = meal(env, s, c, "right", w);
        keep(d.s, T0 + MIN, "隣で食べ終えたあと");
        keep(me(env, d.s, ctx({uid, now: T0 + 2 * MIN})), T0 + 2 * MIN, "開き直したあと");
        /* 隣の席が戻ったあと（戻った時刻の順が入れ替わる）も、戻った席が同じ店を並べない */
        const back = T0 + ms + MIN;
        keep(d.s, back, "隣の席が戻ったあと");
        const again = seat(d.s, back, first);
        const pool = go.poolOf(street, go.gourmetLevel(d.s), undefined, undefined, go.ownedDishes4(d.s));
        need(again.free && again.dish && (pool.length < 2 || again.dish.id !== b.id), `${st.id}-${first}: 戻った席が、隣と同じ店（${b.id}）を出した`);
        /* その店の席にも入れる（画面と、入る口が同じ店を読む） */
        const b2 = act(env, {...d.s, stamina: {v: K["K-11"], at: back}}, enterBody({street: st.id, seat: other}, {dish: b.id}), ctx({uid, now: back}));
        need(b2.ok && planIn(b2.s).dish === b.id, `残しておいた席に入れない（${b2.why}）`);
        /* レベルが上がっても（出会える料理が増えても）、出ている店は替わらない */
        const up = me(env, s, c);
        up.xp = {...up.xp, gourmet: xpFor(K, 10)};
        /* 1品しか出せず2席に並んでいた通りだけは、増えた料理に替わる（同じ店を2枚並べない。GM-12） */
        if (a.id !== b.id) keep(up, T0 + MIN, "レベルが上がったあと");
      }
    }
  }
  need(pairs > 0 && clash > 0, `見本の前提: 2席とも店の出る通り ${pairs}・席の種が重なる通り ${clash}`);
  return true;
});

add("GM-15 空いた席は、島のどこか（その料理の店か、その通りの屋台の置き場）に1つずつ開く。はじめての人の1軒目とはじめての料理は、かならずその料理の店。同じ所に2席は開かず、店が3・屋台が1の割合で、珍しい料理の屋台だけが奥に出る（V-C04-11・V-D05-10）", (env) => {
  const {go, qg} = env;
  need(qg.QUIZ_DISHES4.every((d) => go.SHOP_OF4[d.id]), "店を持たない料理がある");
  /* はじめての人: 持っている料理は1つだけ。その店が開き、もう1席は手前の屋台 */
  const c = ctx({uid: "uidSELFTESTFIRST0000000000000"});
  const n = quiet(env, c);
  for (const id of go.ownedDishes4(n)) if (id !== "sufllaqe") delete n.story.done[`dish:${id}`];
  const own = [...go.ownedDishes4(n)];
  const st = go.STREETS4.find((x) => x.cities.includes(qg.QUIZ_DISHES4.find((d) => d.id === own[0]).city));
  const first = view(env, n, c).streets.find((x) => x.id === st.id).seats;
  need(own.length === 1 && first.some((x) => x.at === `shop:${go.SHOP_OF4[own[0]]}`), `はじめての人の1軒目が、その料理の店に開かない（${first.map((x) => x.at).join("・")}）`);
  need(first.every((x) => x.at === `shop:${go.SHOP_OF4[own[0]]}` || go.CARTS4.some((k) => `cart:${k.id}` === x.at && !k.back)), "はじめての人の2軒目が、奥の屋台に出た");
  /* 何度も戻る席: 重ならない・割合・奥 */
  const n4 = {shop: 0, cart: 0};
  const street = go.STREETS4[2];
  const pool = qg.QUIZ_DISHES4.filter((d) => street.cities.includes(d.city)).map((d) => d.id);
  for (let i = 0; i < 1200; i++) {
    const dishes = [pool[i % pool.length], pool[(i + 1 + (i % (pool.length - 1))) % pool.length]];
    const a = {island: ISL, uid: `u${i % 7}`, street: street.id, day: `d${i % 5}`, dishes, backs: [T0 + i * MIN, T0 + i * 7 * MIN], eaten: () => true, first: false, busy: new Set()};
    const at = go.placeSeats4(a);
    need(same(at, go.placeSeats4(a)), "同じ席なのに、開く所が変わった");
    need(at[0] !== at[1], `2席が同じ所に開いた（${at[0]}）`);
    at.forEach((x, k) => {
      const cart = go.CARTS4.find((q) => `cart:${q.id}` === x);
      need(x === `shop:${go.SHOP_OF4[dishes[k]]}` || (cart && cart.street === street.id), `${dishes[k]} が ${x} に開いた`);
      if (cart) need(!!cart.back === (go.RARITY4[dishes[k]] === "rare"), `${dishes[k]}（${go.RARITY4[dishes[k]]}）が ${x} に出た`);
      n4[cart ? "cart" : "shop"] += 1;
    });
    /* はじめて食べる料理は、その料理の店 */
    const f = go.placeSeats4({...a, eaten: (id) => id !== dishes[1]});
    need(f[1] === `shop:${go.SHOP_OF4[dishes[1]]}`, `はじめて食べる ${dishes[1]} が ${f[1]} に開いた`);
  }
  const rate = n4.shop / (n4.shop + n4.cart);
  need(rate > 0.7 && rate < 0.8, `店に開く割合が ${rate.toFixed(2)}（4回に3回のはず）`);
  /* 入った所は1回のあいだ変わらず、画面が見せていた所からも入れる。違う通りの所・知らない字は、口が決めた所に直す */
  const s = quiet(env, c);
  const w = firstFree(view(env, s, c));
  const seat = view(env, s, c).streets.find((x) => x.id === w.street).seats[w.seat];
  const cart = go.CARTS4.find((k) => k.street === w.street);
  const far = go.CARTS4.find((k) => k.street !== w.street);
  for (const [at, want] of [[undefined, seat.at], [`cart:${cart.id}`, `cart:${cart.id}`], [`cart:${far.id}`, seat.at], ["shop:nowhere", seat.at]]) {
    const e = act(env, s, enterBody(w, {dish: w.dish.id, ...(at ? {at} : {})}), c);
    need(e.ok && view(env, e.s, c).play.at === want, `${at ?? "（無し）"} から入ると、入った所が ${e.ok ? view(env, e.s, c).play.at : e.why}（${want} のはず）`);
  }
  /* 前の版で始めた1回は所を持たない。その料理の店の席にもどれる */
  const old = act(env, s, enterBody(w, {dish: w.dish.id}), c).s;
  delete old.play.gourmet.plan.at;
  need(view(env, old, c).play.at === `shop:${go.SHOP_OF4[w.dish.id]}`, "前の版で始めた1回の店が分からない");
  return true;
});

add("GM-16 頼まれている料理（want）は、まだ食べていない料理の次に、空いた席へ先に出る（V-C04-3・デイリーの食べ歩き）", (env) => {
  const {go} = env;
  const s = quiet(env, ctx());
  const street = go.STREETS4[1];
  const own = go.ownedDishes4(s);
  const pool = go.poolOf(street, 10, undefined, undefined, own).map((x) => x.d.id);
  need(pool.length > 3, "見本の前提: 通りの料理が少ない");
  for (const id of pool)
    for (let i = 0; i < 6; i++) {
      const out = go.streetDishes(ISL, `w${i}`, street, [0, 0], 10, T0 + i * MIN, own, new Set(), [], new Set([id]));
      need(out.some((d) => d?.id === id), `頼まれている ${id} が、席に出ない（${out.map((d) => d?.id).join("・")}）`);
    }
  return true;
});

/* ---------------- 食事のクイズ（12.2） ---------------- */

/**
 * 写しの道具の `--check`。読むのは木にあるファイルだけで、対照の細工（読み込んだ `lib/` の字）に関わらないので、
 * 1度だけ起こす（対照ごとに起こすと、この自己テストの3割がここだった）
 */
let checked = null;
const quizCheck = () => (checked ??= spawnSync(process.execPath,
  [join(REPO, "functions/tools/v4quiz.mjs"), "--check"], {encoding: "utf8"}));

add("QZ-0 サーバーの在庫は、島の画面の在庫（quizStock.ts）と1字も違わない。写しの道具の --check が通る（在庫を2か所に手で写さない）", (env) => {
  need(same(env.qg.QUIZ_DISHES4, SITE_STOCK.QUIZ_DISHES), "店と料理が、島の画面の在庫と違う");
  need(same(env.qg.QUIZ_STOCK4, SITE_STOCK.QUIZ_STOCK), "問題が、島の画面の在庫と違う");
  const r = quizCheck();
  need(r.status === 0, `写しの道具の --check が落ちた（${r.status}: ${(r.stderr || r.stdout).slice(0, 200)}）`);
  return true;
});

add("QZ-1 1回は K-34 の数の問いで、1問の選択肢は K-34 の数、そのうち正しい項目は K-34 の数。A と B の問いが両方入る（V-C05-1・V-C05-5）", (env) => {
  const z = env.K["K-34"];
  const {go, qg} = env;
  for (const d of qg.QUIZ_DISHES4) {
    const stock = qg.QUIZ_STOCK4.filter((q) => q.dish === d.id);
    for (let seed = 1; seed <= 60; seed++) {
      const qs = go.makePlan(seed, d.id, []);
      need(qs.length === z.questions, `${d.id}: 問いが K-34 の ${z.questions} でない`);
      need(new Set(qs.map((q) => q.qid)).size === qs.length, `${d.id}: 同じ問いが2度出た`);
      need(new Set(qs.map((q) => q.kind)).size === 2, `${d.id} 種${seed}: A と B が両方入らない`);
      for (const q of qs) {
        const src = stock.find((x) => x.id === q.qid);
        const ok = q.opts.filter((o) => o.ok);
        need(q.opts.length === z.choices && ok.length === z.correct, `${q.qid}: 選択肢・正しい項目の数が K-34 と違う`);
        need(new Set(q.opts.map((o) => o.t)).size === q.opts.length, `${q.qid}: 選択肢が重なる`);
        need(q.opts.every((o) => (o.ok ? src.right : src.wrong).includes(o.t)), `${q.qid}: 正しい項目と誤りの項目が入れ替わった`);
      }
    }
  }
  return true;
});

add("QZ-2 問いにはヒントが付き、料理には紹介と思い出の1行が付く。配信を見ていない人にも画面で渡す（V-C05-2）", (env) => {
  const {qg} = env;
  need(qg.QUIZ_STOCK4.every((q) => q.hint.trim().length > 0), "ヒントの無い問いが在庫にある");
  need(qg.QUIZ_DISHES4.every((d) => d.intro.trim().length > 0 && d.memory.trim().length > 0), "紹介・思い出の無い料理がある");
  const c = ctx();
  const s0 = quiet(env, c);
  let s = act(env, s0, enterBody(firstFree(view(env, s0, c))), c).s;
  const qs = planIn(s).qs;
  for (let i = 0; i < qs.length; i++) {
    const v = view(env, s, c).play;
    need(v.next.i === i && v.next.hint === qs[i].hint && v.next.hint.length > 0 && v.next.q === qs[i].q,
      `問い ${i}: 画面にヒントが出ない`);
    need(v.dish.intro.length > 0 && v.dish.memory.length > 0, "画面に料理の紹介・思い出が出ない");
    s = act(env, s, {type: "gourmet.answer", i, picked: []}, c).s;
  }
  return true;
});

add("QZ-3 採点は二値でなく、問いごとに 選んだ正しい項目 −選んだ誤りの項目（0〜正しい項目の数）。合計の点で K-35 の星、習熟度の上限 K-52 で頭打ち（V-C05-3・V-E01-4）", (env) => {
  const K = env.K;
  const {go} = env;
  const q = go.makePlan(3, env.qg.QUIZ_DISHES4[0].id, [])[0];
  const nOk = rightOf(q).length;
  const seen = new Set();
  for (let mask = 0; mask < 1 << q.opts.length; mask++) {
    const picked = q.opts.flatMap((_, j) => (mask & (1 << j) ? [j] : []));
    const r = picked.filter((j) => q.opts[j].ok).length;
    const w = picked.length - r;
    const want = Math.min(nOk, Math.max(0, r - w));
    need(go.questionPts(q.opts, picked) === want, `選び方 ${picked} の点が ${want} でない`);
    seen.add(want);
  }
  need(seen.size === nOk + 1, "点が段階にならない（二値の採点）");
  const z = K["K-34"];
  const full = z.questions * z.correct;
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    for (let pts = 0; pts <= full; pts++) {
      const star = Math.min(capOf(K, lv), K["K-35"].starAt.filter((at) => pts >= at).length);
      need(go.quizStar4(pts, full, lv) === star, `Lv${lv}・${pts} 点の星が ${star} でない`);
    }
  }
  /* 口を通して: Lv1 で全部正しくても上限の星、上限の高いレベルでは5 */
  const c = ctx();
  const low = meal(env, quiet(env, c), c, "right");
  need(low.dined.star === capOf(K, 1) && low.dined.pts === low.dined.max, `Lv1 の満点の星が上限 ${capOf(K, 1)} でない`);
  const hi = quiet(env, c);
  const top = K["K-52"].capByLevel[K["K-52"].capByLevel.length - 1][0];
  hi.xp = {...hi.xp, gourmet: xpFor(K, top)};
  const m = meal(env, hi, c, "right");
  need(m.dined.star === capOf(K, top) && m.e.s.play.gourmet.plan.lv === top, `Lv${top} の満点の星が ${capOf(K, top)} でない`);
  const half = meal(env, quiet(env, ctx({now: T0 + H})), ctx({now: T0 + H}), (qq) => [rightOf(qq)[0], wrongOf(qq)[0]]);
  need(half.dined.pts === 0 && half.dined.star === 1, "正しい1つと誤り1つを選んだ問いの点が 0 でない");
  return true;
});

add("QZ-12 はじめての1軒は、皿を見れば分かる問いから始まり、どの問いも3つから1つを選び、時間を数えない。2軒目からは K-34 のとおり（V-C05-12）", (env) => {
  const {go} = env;
  const K = env.K;
  for (const d of env.qg.QUIZ_DISHES4) {
    if (!env.qg.QUIZ_STOCK4.some((q) => q.id === `${d.id}-a1`)) continue;
    for (let seed = 1; seed <= 12; seed++) {
      const qs = go.makePlan(seed, d.id, [], env.qg.QUIZ_STOCK4, true);
      need(qs.length === K["K-34"].questions && qs[0].qid === `${d.id}-a1`, `${d.id} 種${seed}: はじめの問いが皿の問いでない（${qs[0].qid}）`);
      need(new Set(qs.map((q) => q.qid)).size === qs.length, `${d.id} 種${seed}: 問いが重なる`);
      const own = go.FIRST_MEAL4[d.id];
      need(own ? qs.every((q, i) => q.qid === own[i].id && q.q === own[i].q) : qs.every((q) => q.kind === "A"), `${d.id} 種${seed}: 皿から答えられない問い（その回の雑談）が出る（${qs.map((q) => q.qid)}）`);
      need(qs.every((q) => q.opts.length === 3 && rightOf(q).length === 1), `${d.id} 種${seed}: 3つから1つでない`);
    }
  }
  /* 書き直した問いも、正誤は在庫に在る事実だけ。物語で受け取る最初の料理には、必ず在る */
  need(!!go.FIRST_MEAL4.sufllaqe, "最初の料理に、皿から答えられる問いの表が無い");
  for (const [dish, fs] of Object.entries(go.FIRST_MEAL4)) {
    need(fs.length === K["K-34"].questions, `${dish}: はじめての問いが ${fs.length} 問`);
    for (const f of fs) {
      const src = env.qg.QUIZ_STOCK4.find((q) => q.id === f.id && q.dish === dish);
      need(src && src.right.some((t) => t.includes(f.ok)), `${f.id}: 正しい項目「${f.ok}」が在庫の事実に無い`);
      need(f.no.every((t) => src.wrong.some((w) => w.endsWith(t)) && !src.right.some((w) => w.endsWith(t))), `${f.id}: ちがう項目が在庫に無い`);
      need(!/すべて|ぜんぶ|正しいもの/.test(f.q), `${f.id}: 1つを選ぶ問いの文でない`);
    }
  }
  const c = ctx();
  const s0 = quiet(env, c);
  need(view(env, s0, c).sec === 0, "はじめての1軒で時間を数えている");
  const one = act(env, s0, enterBody(firstFree(view(env, s0, c))), c).s;
  need(view(env, one, c).sec === 0 && view(env, one, c).play.next.pick === 1, "席に着いたら時間を数え始めた・いくつ選ぶかが違う");
  const m = meal(env, quiet(env, c), c, "right");
  need(m.dined.pts === m.dined.max && m.dined.star > 1, "はじめての1軒で全部正しくても、星が上がらない");
  need(view(env, m.s, c).sec === K["K-34"].secPerQuestion, "2軒目からの時間が K-34 でない");
  return true;
});

add("QZ-4 全部まちがえても、いちばん低い星の動画素材を1つ得る（V-C05-4）", (env) => {
  for (const how of ["wrong", "none"]) {
    const c = ctx();
    const s0 = quiet(env, c);
    const m = meal(env, s0, c, how);
    const key = `v:${m.dined.dish}:1`;
    need(m.dined.star === 1 && m.dined.pts === 0 && m.s.bag[key] === (s0.bag[key] ?? 0) + 1,
      `${how}: 星1の動画素材が入らない（${m.dined.star}・${m.s.bag[key]}）`);
    need(m.s.dex[`o:${m.dined.dish}`] === c.now, `${how}: 全部まちがえた料理が図鑑に載らない`);
  }
  return true;
});

add("QZ-5 出題は在庫からランダムに選び、本人が直近に解いた K-36 の数の問いを避ける。決まりは試作の台（quiz.ts の quizPlan）と同じで、同じ種で同じ並び（V-C05-5）", (env) => {
  const K = env.K;
  const {go, qg} = env;
  const avoid = K["K-36"].avoidRecent;
  const kq = {questions: K["K-34"].questions, choices: K["K-34"].choices, correct: K["K-34"].correct,
    secPerQuestion: K["K-34"].secPerQuestion, starAt: K["K-35"].starAt.slice(1),
    minStock: K["K-36"].minStock, avoidRecent: avoid};
  const toProto = (qs) => qs.map((q) => ({qid: q.qid, kind: q.kind, q: q.q, hint: q.hint,
    opts: q.opts.map((o) => ({text: o.t, ok: o.ok}))}));
  for (const d of qg.QUIZ_DISHES4) {
    const ids = qg.QUIZ_STOCK4.filter((q) => q.dish === d.id).map((q) => q.id);
    const recents = [[], ids.slice(0, avoid), ids.slice(2, 2 + avoid + 2), ids.slice().reverse()];
    for (let seed = 1; seed <= 25; seed++) {
      for (const recent of recents) {
        const mine = go.makePlan(seed * 7919, d.id, recent);
        const proto = SITE_QUIZ.quizPlan(seed * 7919, d.id, qg.QUIZ_STOCK4, recent, kq);
        need(same(toProto(mine), proto), `${d.id} 種${seed}: 試作の台と出題が違う`);
        const fresh = ids.filter((x) => !recent.slice(-avoid).includes(x));
        if (fresh.length >= K["K-34"].questions) {
          need(mine.every((q) => !recent.slice(-avoid).includes(q.qid)), `${d.id}: 直近に解いた問いをまた出した`);
        }
        /* 配信で起きたこと・本人の言葉を聞く問いが先。ガイドの説明を聞く問いは、同じ種類の配信の問いが残っていないときだけ、うしろに出す */
        const of = (id) => qg.QUIZ_STOCK4.find((q) => q.id === id);
        const live = mine.map((q) => of(q.qid).src.some((x) => x.file.startsWith("streams/")));
        need(live.indexOf(false) < 0 || live.lastIndexOf(true) < live.indexOf(false), `${d.id} 種${seed}: ガイドの問いが、配信の問いより先に出た`);
        mine.forEach((q, i) => need(live[i] || !fresh.some((x) => of(x).kind === q.kind && !mine.some((y) => y.qid === x) && of(x).src.some((y) => y.file.startsWith("streams/"))),
          `${d.id} 種${seed}: 配信の問いが残っているのに、ガイドの問い（${q.qid}）を出した`));
      }
    }
    const plans = new Set(Array.from({length: 20}, (_, i) => go.makePlan(i + 1, d.id, []).map((q) => q.qid).join()));
    need(plans.size > 5, `${d.id}: 種が違っても同じ問いばかり出る`);
  }
  /* 口を通して: 終えると直近に解いた問いを K-36 の数だけ控え、次の同じ料理ではそれを避ける */
  const c = ctx();
  const m = meal(env, quiet(env, c), c, "right");
  const solved = m.e.s.play.gourmet.plan.qs.map((q) => q.qid);
  need(same(m.s.quizRecent[m.dined.dish], solved.slice(-avoid)), "直近に解いた問いを控えない");
  const s = structuredClone(m.s);
  for (const d of qg.QUIZ_DISHES4) {
    s.quizRecent = {...s.quizRecent, [d.id]: qg.QUIZ_STOCK4.filter((q) => q.dish === d.id).map((q) => q.id).slice(0, avoid)};
  }
  const c2 = ctx({now: T0 + H, seed: 5});
  const e = act(env, s, enterBody(firstFree(view(env, s, c2))), c2);
  const avoided = s.quizRecent[planIn(e.s).dish];
  need(e.ok && avoided.length === avoid && planIn(e.s).qs.every((q) => !avoided.includes(q.qid)),
    "控えた問いを避けずに出した");
  return true;
});

add("QZ-6 出す問いは全部、根拠（ファイルと節。島の中に在る）と正しい項目・誤りの項目・ヒントを持ち、機械の検査を通る。検査は試作の台の auditQuestion と同じ答え（V-C05-6・V-C05-7）", (env) => {
  const z = env.K["K-34"];
  const {go, qg} = env;
  const kq = {choices: z.choices, correct: z.correct};
  for (const q of qg.QUIZ_STOCK4) {
    need(go.usable(q), `${q.id}: 在庫の問いが検査を通らない`);
    need(q.src.length && q.src.every((x) => existsSync(join(REPO, x.file))), `${q.id}: 根拠のファイルが島に無い`);
  }
  /* 壊した問い: どれも出さない。試作の台の検査と同じ答え */
  const base = qg.QUIZ_STOCK4[0];
  const broken = {
    "根拠が無い": {...base, src: []},
    "根拠の節が無い": {...base, src: [{...base.src[0], sec: ""}]},
    "正しい項目が足りない": {...base, right: base.right.slice(0, 1)},
    "誤りの項目が足りない": {...base, wrong: base.wrong.slice(0, 1)},
    "選択肢が重なる": {...base, wrong: [...base.wrong.slice(1), base.right[0]]},
    "ヒントが無い": {...base, hint: " "},
    "視聴者さんを指す字": {...base, hint: `${base.hint} @someone`},
  };
  for (const [why, q] of Object.entries(broken)) {
    need(!go.usable(q), `${why}: 検査を通った`);
    need(SITE_QUIZ.auditQuestion(q, kq).length > 0, `${why}: 見本が壊れていない`);
  }
  for (const q of qg.QUIZ_STOCK4) need(SITE_QUIZ.auditQuestion(q, kq).length === 0, `${q.id}: 試作の台の検査と違う`);
  /* 検査を通らない問いは出題に入らない */
  const dish = base.dish;
  const stock = qg.QUIZ_STOCK4.map((q) => (q.dish === dish && q.id !== base.id ? {...q, src: []} : q));
  for (let seed = 1; seed <= 10; seed++) {
    need(go.makePlan(seed, dish, [], stock).every((q) => q.qid === base.id), "検査を通らない問いを出した");
  }
  return true;
});

add("QZ-7 問題の在庫が K-36 の下限に届かない料理は、店に出さない（V-C05-8）", (env) => {
  const K = env.K;
  const {go, qg} = env;
  const min = K["K-36"].minStock;
  for (const d of qg.QUIZ_DISHES4) need(go.servable(d.id), `${d.id}: 在庫が下限に届いているのに出さない`);
  /* 在庫を下限の1つ下まで減らした料理は、どの席にも出ない（下限ちょうどなら出る） */
  const st = go.STREETS4[0];
  const lv = K["K-51"].cap;
  const target = go.poolOf(st, lv)[0].d.id;
  const all = qg.QUIZ_STOCK4;
  const saved = all.slice();
  try {
    const mine = all.filter((q) => q.dish === target);
    const keep = (n) => {
      all.length = 0;
      all.push(...saved.filter((q) => q.dish !== target), ...mine.slice(0, n));
    };
    keep(min);
    need(go.poolOf(st, lv).some((p) => p.d.id === target), "下限ちょうどの料理を出さない");
    keep(min - 1);
    need(!go.servable(target) && !go.poolOf(st, lv).some((p) => p.d.id === target), "下限に届かない料理を出会いに入れた");
    for (let i = 0; i < 400; i++) {
      need(go.seatDish(ISL, ME, st, i % 2, T0 + i * 7919, lv)?.id !== target, "下限に届かない料理が席に出た");
    }
    const s = quiet(env);
    s.xp = {...s.xp, gourmet: xpFor(K, lv)};
    const g = view(env, s);
    need(g.streets.every((x) => x.seats.every((y) => y.dish?.id !== target)), "下限に届かない料理が画面の席に出た");
  } finally {
    all.length = 0;
    all.push(...saved);
  }
  return true;
});

add("QZ-8 出したあとで在庫から外した問いがあっても、遊んでいる1回は最後まで終えられ、得た動画素材と図鑑の記録は残る（V-C05-9）", (env) => {
  const all = env.qg.QUIZ_STOCK4;
  const saved = all.slice();
  try {
    const c = ctx();
    const s0 = quiet(env, c);
    const e = act(env, s0, enterBody(firstFree(view(env, s0, c))), c);
    const plan = planIn(e.s);
    const a0 = act(env, e.s, {type: "gourmet.answer", i: 0, picked: rightOf(plan.qs[0])}, c);
    /* 残りの問いを在庫から外す（料理ごと下限を割る） */
    const gone = new Set(plan.qs.slice(1).map((q) => q.qid));
    const left = saved.filter((q) => !gone.has(q.id));
    all.length = 0;
    all.push(...left);
    need(!env.go.servable(plan.dish), "見本の前提が崩れた（外しても下限を割らない）");
    const v = view(env, a0.s, c).play;
    need(v && v.next.q === plan.qs[1].q, "外した問いが、遊んでいる1回の画面から消えた");
    const s1 = answerAll(env, a0.s, c, "right");
    const f = act(env, s1, {type: "gourmet.finish"}, c);
    need(f.ok && f.got.dined.dish === plan.dish, `外した問いのある1回を終えられない（${f.why}）`);
    need(f.s.bag[f.got.dined.item] === 1 && f.s.dex[`o:${plan.dish}`] === c.now, "動画素材・図鑑の記録が残らない");
    const later = me(env, f.s, ctx({now: T0 + DAY}));
    need(later.bag[f.got.dined.item] === 1 && later.dex[`o:${plan.dish}`] === c.now, "あとで開くと、記録が消えた");
  } finally {
    all.length = 0;
    all.push(...saved);
  }
  return true;
});

add("QZ-9 答えはサーバーが判定し、正しい項目は画面に先に渡さない。口が返すのは、いまの問いの字と選択肢の字と、判定の済んだ問いの答え合わせだけ。確かめ台は在庫を読まない（V-C05-11・V-X08-1）", async (env) => {
  const f = seedDb(env, [UID.t]);
  const {call} = v4Caller(env, f);
  const doc = () => f.docs.get(TR(UID.t)).v;
  const bodies = await httpMeal(call, "Bearer t", doc);
  /* 返った本文を全部、種・控え・正しい項目の印・まだの問いの字が無いかで見る */
  const bad = (o, path = "") => {
    if (Array.isArray(o)) return o.flatMap((x, i) => bad(x, `${path}[${i}]`));
    if (o && typeof o === "object") {
      return Object.entries(o).flatMap(([k, v]) =>
        (["ok", "seed", "plan", "paid", "qs", "qid", "wrong"].includes(k) ? [`${path}.${k}`] : bad(v, `${path}.${k}`)));
    }
    return [];
  };
  /* 美食家の欄だけでなく、口が返した本文の全体（ほかの欄も）を見る */
  for (const b of bodies) {
    const leak = bad(b.me);
    need(!leak.length, `口が返した本文に、正しい項目・種・控えがある: ${leak.join(" ")}`);
  }
  /* 入った直後: いまの問いは字だけ、まだの問いは字も無い、答え合わせはまだ無い */
  const entered = bodies[1].me.gourmet.play;
  need(same(Object.keys(entered.next).sort(), ["hint", "i", "kind", "opts", "pick", "q"]) &&
    Number.isInteger(entered.next.pick) && entered.next.pick >= 1 &&
    entered.next.opts.every((x) => typeof x === "string") && entered.steps.length === 0,
  `いまの問いに字の外のものがある: ${JSON.stringify(entered.next)}`);
  /* 1問答えたあと: その問いだけ答え合わせ（正しい項目の番号）が付き、次の問いには付かない */
  const one = bodies[2].me.gourmet.play;
  need(one.steps.length === 1 && Array.isArray(one.steps[0].right) && one.steps[0].right.length > 0 &&
    one.next.i === 1 && !("right" in one.next), "答え合わせが、判定の前に出た・判定の後に出ない");
  const f2 = seedDb(env, [UID.t]);
  const c2 = v4Caller(env, f2);
  const g = (await c2.call("GET", "/game/v4/me", "Bearer t")).body.me.gourmet;
  const w = firstFree(g);
  const e = await c2.call("POST", "/game/v4/act", "Bearer t", {...enterBody(w), op: newOp()});
  const text = JSON.stringify(e.body);
  const qs = f2.docs.get(TR(UID.t)).v.play.gourmet.plan.qs;
  for (const q of qs.slice(1)) need(!text.includes(q.q), "まだの問いの字を、先に返した");
  /* 確かめ台の部品は、在庫も試作の出題も読まない（正しい項目を端末に配らない） */
  for (const file of ["GourmetBench.tsx", "LevelBench.tsx"]) {
    const p = join(REPO, "site/components/game/v4", file);
    need(existsSync(p), `確かめ台の部品が無い: ${file}`);
    const src = readFileSync(p, "utf8");
    need(!/from\s+["']\.\/(quizStock|quiz|Quiz)["']/.test(src) && !/quiz\.gen/.test(src),
      `${file} が在庫・試作の出題を読む`);
  }
  return true;
});

/* ---------------- 数値の試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_KS = ["K-12", "K-15", "K-34", "K-35", "K-36", "K-37", "K-38", "K-44", "K-51", "K-52", "K-53", "K-55"];

add("SIM-1 星・経験値・編集の処理時間の式は試算と同じ: 試算の quizStar と同じ乱数の並びで選んだ答えから、同じ星になる。習熟度・星の上限・経験値・編集所の処理時間も一致する", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const {go} = env;
  for (const id of SIM_KS) need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  const z = K["K-34"];
  let n = 0;
  for (const q of [0, 0.15, 0.4, 0.7, 0.9, 1]) {
    for (let lv = 1; lv <= K["K-51"].cap; lv++) {
      for (let seed = 1; seed <= 60; seed++) {
        const sim = SIM.quizStar(k, lv, q, SIM.rng(seed));
        /* 試算と同じ並びで、問いごとに選ぶ項目を決め、実装の採点に渡す */
        const R = SIM.rng(seed);
        let pts = 0;
        for (let i = 0; i < z.questions; i++) {
          const opts = [...Array(z.correct).fill({ok: true}), ...Array(z.choices - z.correct).fill({ok: false})];
          const picked = [];
          for (let c = 0; c < z.correct; c++) if (R() < q) picked.push(c);
          for (let w = 0; w < z.choices - z.correct; w++) if (R() < (1 - q) * 0.3) picked.push(z.correct + w);
          pts += go.questionPts(opts, picked);
        }
        const impl = go.quizStar4(pts, z.questions * z.correct, lv);
        need(impl === sim, `答えの確からしさ ${q}・Lv${lv}・種${seed}: 実装 星${impl} / 試算 星${sim}`);
        n += 1;
      }
    }
  }
  for (let lv = 1; lv <= K["K-51"].cap + 2; lv++) {
    need(go.starCapOf(lv) === SIM.starCap(k, lv), `Lv${lv} の星の上限が試算と違う`);
    need(Math.abs(go.editMs4(lv) / 1000 - SIM.editSec(k, lv)) < 1e-6, `Lv${lv} の編集の処理時間が試算と違う`);
  }
  for (let xp = 0; xp <= 12_000; xp += 7) {
    need(go.gourmetLevel({xp: {gourmet: xp}}) === SIM.hobbyLevel(k, xp), `経験値 ${xp} の習熟度が試算と違う`);
  }
  /* 試算の doDine の経験値: 初めての料理は K-55、毎回 K-38.base + perStar × (星 − 1) */
  const x = k["K-38"].value;
  for (let star = 1; star <= K["K-53"]; star++) {
    need(go.dineXp(star, false) === x.base + x.perStar * (star - 1) &&
      go.dineXp(star, true) === x.base + x.perStar * (star - 1) + k["K-55"].value, `星${star} の経験値が試算と違う`);
  }
  need(n > 3000, "見本の前提が崩れた");
  return true;
});

add("SIM-2 出会いの式は試算と同じ: 試算の dishPool と、通り・習熟度ごとに出会える料理と重みが一致し、重みで引く決まりも同じ", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const {go} = env;
  for (let s = 0; s < CONTENT.STREETS.length; s++) {
    for (let lv = 1; lv <= K["K-51"].cap; lv++) {
      const sim = SIM.dishPool(k, s, lv);
      const impl = CONTENT.STREETS[s].dishes.map((d) => ({d, w: go.weightOf(d.rarity, lv)})).filter((p) => p.w > 0);
      need(same(impl.map((p) => p.d.id), sim.map((p) => p.d.id)), `通り${s + 1} Lv${lv}: 出会える料理が試算と違う`);
      impl.forEach((p, i) => need(Math.abs(p.w - sim[i].w) < 1e-9, `${p.d.id} Lv${lv}: 重みが試算と違う`));
      /* 重みで引く: 0 以上 1 未満の x に重みの合計を掛け、頭から引いていく（試算の pick） */
      const ws = sim.map((p) => p.w);
      const tot = ws.reduce((a, b) => a + b, 0);
      for (let j = 0; j < 500; j++) {
        const xx = j / 500;
        let y = xx * tot;
        let want = ws.length - 1;
        for (let i = 0; i < ws.length; i++) {
          if (y < ws[i]) {
            want = i;
            break;
          }
          y -= ws[i];
        }
        need(go.pickIndex(ws, xx) === want, `通り${s + 1} Lv${lv} x=${xx}: 引く料理が試算と違う`);
      }
    }
  }
  return true;
});

add("SIM-3 空席とスタミナの式は試算と同じ: 試算の席（K-15 の数を、使ってから recoverMin のあとに戻す）と stamina() で、乱数の並び400手の入れる・入れないと残りが一致する", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const f15 = k["K-15"].value;
  const cost = k["K-12"].value.dine;
  /* 試算の状態（`sim.mjs` の initState の seats と doDine の使い方） */
  const sim = {k, sta: k["K-11"].value, staT: 0, t: 0, seats: new Array(f15.streets * f15.seatsPerStreet).fill(0)};
  let s = quiet(env);
  const R = SIM.rng(31);
  let entered = 0;
  let refused = 0;
  for (let i = 0; i < 400; i++) {
    sim.t += Math.floor(R() * 300);
    const now = T0 + sim.t * 1000;
    const c = ctx({now});
    const g = view(env, s, c);
    const free = sim.seats.findIndex((x) => x <= sim.t);
    const canSim = SIM.stamina(sim) >= cost && free >= 0;
    const w = firstFree(g);
    const idx = w ? g.streets.findIndex((x) => x.id === w.street) * f15.seatsPerStreet + w.seat : -1;
    need(idx === free, `${i} 手目: 空いている1つ目の席が試算と違う（実装 ${idx} / 試算 ${free}）`);
    need(g.canPay === SIM.stamina(sim) >= cost, `${i} 手目: 払えるかが試算と違う`);
    if (w) {
      const r = act(env, s, enterBody(w), c);
      need(r.ok === canSim, `${i} 手目: 入れるかが試算と違う（実装 ${r.ok}・${r.why} / 試算 ${canSim}）`);
      if (r.ok) {
        s = act(env, answerAll(env, r.s, c, "none"), {type: "gourmet.finish"}, c).s;
        entered += 1;
      } else {
        refused += 1;
      }
    }
    if (canSim) {
      sim.seats[free] = sim.t + f15.recoverMin * 60;
      sim.sta = SIM.stamina(sim) - cost;
      sim.staT = sim.t;
    }
    need(env.st.staminaNow(s, now) === Math.floor(SIM.stamina(sim) + 1e-9),
      `${i} 手目: 残りのスタミナが試算と違う（実装 ${env.st.staminaNow(s, now)} / 試算 ${SIM.stamina(sim)}）`);
    /* 席ごとの戻る時刻（秒。空いていれば 0）が試算と同じ */
    const after = view(env, s, c);
    const backs = after.streets.flatMap((x) => x.seats.map((y) => (y.free ? 0 : (y.backAt - T0) / 1000)));
    const simBacks = sim.seats.map((x) => (x > sim.t ? x : 0));
    need(same(backs, simBacks), `${i} 手目: 席の戻る時刻が試算と違う（実装 [${backs}] / 試算 [${simBacks}]）`);
  }
  need(entered > 20 && refused > 5, `見本の前提が崩れた（入れた ${entered}・断った ${refused}）`);
  need(K["K-12"].dine === cost, "見本の前提が崩れた");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "gm-street": {why: "ブカレストの料理を、どの飲食店街にも入れない（3つ目の通りから普通の店が消え、始めた人の席が空かない）",
    patches: B("game/v4/gourmet", "cities: [\"ソフィア\", \"ブカレスト\"]", "cities: [\"ソフィア\"]"),
    red: ["GM-1", "GM-2", "SIM-3"]},
  "gm-seatms": {why: "席が戻るまでの時間を K-15 の倍にする",
    patches: B("game/v4/gourmet", "return (0, cooldown_1.recoverMs)(\"seat\");", "return (0, cooldown_1.recoverMs)(\"seat\") * 2;"),
    red: ["GM-2", "GM-3", "GM-14", "SIM-3"]},
  "gm-reroll": {why: "席に出る料理を、決まった種でなく呼ぶたびに変わる数で引く",
    /* Math.random だと、まれに GM-2 が偶然そろって赤にならない（2026-12-13 に1回）。
     * 呼ぶたびに進む決まった列なら、毎回同じ赤になる */
    patches: B("game/v4/gourmet", "const r = (0, seed_1.rng)((0, seed_1.seedOf)(",
      "const r = (0, seed_1.rng)((globalThis.__gmRe = (Math.imul(globalThis.__gmRe ?? 0x9e3779b9, 1103515245) + 12345) >>> 0) + 0 * (0, seed_1.seedOf)("),
    red: ["GM-3", "GM-12", "GM-14"]},
  "gm-samedish": {why: "同じ通りの席の料理を、先の席に出た料理と重なっても引き直さない",
    patches: B("game/v4/gourmet", "if (!taken.has(first.id))\n        return first;", "return first;"),
    red: ["GM-12", "GM-14"]},
  "gm-fresh": {why: "直す前: 受け取ったばかりの料理を先に出さない（珍しい料理が抽選で出ない）",
    patches: B("game/v4/gourmet", "const lines = [fresh, want].map((ids) => pool.filter((x) => ids === null || ids === void 0 ? void 0 : ids.has(x.d.id)));", "const lines = [want].map((ids) => pool.filter((x) => ids === null || ids === void 0 ? void 0 : ids.has(x.d.id)));"),
    red: ["GM-13"]},
  "gm-want": {why: "頼まれている料理を、席に先に出さない",
    patches: B("game/v4/gourmet", "const lines = [fresh, want].map((ids)", "const lines = [fresh].map((ids)"),
    red: ["GM-16"]},
  "gm-place": {why: "はじめて食べる料理も、店でなく屋台に出ることがある",
    patches: B("game/v4/gourmet", "const atShop = free && (!a.eaten(o.dish) || ", "const atShop = free && ("),
    red: ["GM-15"]},
  "gm-anyat": {why: "画面の送った「入った所」を、確かめずに受ける",
    patches: B("game/v4/gourmet", "req.at && placeFits4(req.at, street, d.id)", "req.at"),
    red: ["GM-15"]},
  "gm-hold": {why: "直す前: 席に出た料理を覚えず、空いた席だけを相手に毎回引き直す（片方に入ると、もう片方の店が替わる）",
    patches: B("game/v4/gourmet", "const raw = (_a = l === null || l === void 0 ? void 0 : l.seatDish) === null || _a === void 0 ? void 0 : _a[street];",
      "const raw = undefined;"),
    red: ["GM-14"]},
  "gm-unlock": {why: "習熟度で開く希少度（K-37 の unlockLv）を見ない",
    patches: B("game/v4/gourmet", "if (lv < g.unlockLv[rarity])\n        return 0;", ""),
    red: ["GM-4", "GM-7", "SIM-2"]},
  "gm-fee": {why: "入店でコインを取る",
    patches: B("game/v4/gourmet", "const l = (0, bag_1.localOf)(s, island);", "s.coins -= 10; const l = (0, bag_1.localOf)(s, island);"),
    red: ["GM-5"]},
  "gm-noseat": {why: "空いていない席にも入れる",
    /* 入る側の席の確かめと、席の料理を引く側の「空いた席だけ引く」の両方を外す（どちらか一方でも入れない） */
    patches: {"game/v4/gourmet": [
      ["if ((0, cooldown_1.slotWait)(times[req.seat], seatMs(), now) > 0)\n            return { why: \"seat\" };", ""],
      [".filter((o) => (0, cooldown_1.slotWait)(o.t, ms, now) <= 0)", ""],
    ]},
    red: ["GM-5", "GM-10"]},
  "gm-redraw": {why: "続きから戻ると、1回を作り直す（出題を引き直す）",
    patches: B("game/v4/gourmet", "return (0, stamina_1.beginPaid)(s, \"gourmet\", \"dine\", now, () => {",
      "(0, play_1.endPlay)(s, \"gourmet\"); return (0, stamina_1.beginPaid)(s, \"gourmet\", \"dine\", now, () => {"),
    red: ["GM-6"]},
  "gm-paytwice": {why: "続きから戻るたびにスタミナを払う",
    patches: B("game/v4/stamina", "return (0, play_1.beginPlay)(s, slot, now, () => {",
      "if (s.play && s.play[slot]) payStamina(s, act, now); return (0, play_1.beginPlay)(s, slot, now, () => {"),
    red: ["GM-6"]},
  "gm-best": {why: "図鑑の最高品質を、いまの星で上書きする",
    /* 図鑑と最高品質の入口は book.ts の1本（段10。#1771） */
    patches: B("game/v4/book", "if (star > was)", "if (star !== was)"),
    red: ["GM-7"]},
  "gm-census": {why: "動画素材の鍵を、Ver.4 の一覧で読めない鍵にする",
    patches: B("game/v4/catalog", "if (kind === \"d\" || kind === \"v\" || kind === \"f\") {", "if (kind === \"d\" || kind === \"f\") {"),
    red: ["GM-7"]},
  "gm-dishview": {why: "画面の料理に配信を付けない",
    patches: B("game/v4/gourmet", "v: d.v, photo: d.photo,", "v: \"\", photo: d.photo,"),
    red: ["GM-8"]},
  "gm-early": {why: "入っただけで、行動 dine を数える",
    patches: B("game/v4/parts/gourmet", "return { ok: true, got: { entered: { resumed: r.resumed, id: r.play.id } } };",
      "return { ok: true, got: { entered: { resumed: r.resumed, id: r.play.id } }, did: [{ ev: \"dine\", on: `o:${r.play.plan.dish}` }] };"),
    red: ["GM-9"]},
  "gm-quota": {why: "答える・終えるを、始める呼び出しと同じ game4-act の枠で数える",
    patches: B("game/v4/parts/gourmet", "inPlay: true,", ""),
    red: ["GM-11"]},
  "gm-twice": {why: "終えたあとも1回を外さない（報酬を二度取れる）",
    patches: B("game/v4/gourmet", "(0, play_1.endPlay)(s, \"gourmet\");\n    const item", "const item"),
    red: ["GM-2", "GM-5", "GM-6", "GM-7", "GM-9", "GM-10", "GM-14", "QZ-5", "QZ-12", "SIM-3"]},
  "qz-copy": {why: "サーバーの在庫の料理の名前を、島の画面と違えて写す",
    patches: B("game/v4/quiz.gen", "\"name\": \"ほうれん草のパイ（ビュレク）\",", "\"name\": \"ほうれん草のパイ\","),
    red: ["QZ-0"]},
  "qz-ab": {why: "A と B を両方入れる決まりを外す",
    patches: B("game/v4/gourmet", "if (n >= 2) {", "if (false) {"),
    red: ["QZ-1", "QZ-5"]},
  "qz-hint": {why: "画面の問いにヒントを返さない",
    patches: B("game/v4/gourmet", "next: q ? { i, kind: q.kind, q: q.q, hint: q.hint,", "next: q ? { i, kind: q.kind, q: q.q, hint: \"\","),
    red: ["QZ-2"]},
  "qz-binary": {why: "問いの点を、全部正しいときだけの二値にする",
    patches: B("game/v4/gourmet", "return Math.min(max, Math.max(0, right - wrong));",
      "return right === max && wrong === 0 ? max : 0;"),
    red: ["QZ-3", "SIM-1"]},
  "qz-cap": {why: "星を習熟度の上限で頭打ちにしない",
    patches: B("game/v4/gourmet", "return Math.max(1, Math.min(star, starCapOf(lv)));", "return Math.max(1, star);"),
    red: ["QZ-3", "SIM-1"]},
  "qz-floor": {why: "全部まちがえたら、動画素材を出さない",
    patches: B("game/v4/gourmet", "(0, bag_1.addItem4)(s, island, item, 1, now);", "if (pts > 0) (0, bag_1.addItem4)(s, island, item, 1, now);"),
    red: ["GM-7", "QZ-4"]},
  "qz-recent": {why: "直近に解いた問いを避けない",
    patches: B("game/v4/gourmet", "const avoid = new Set(avoidN > 0 ? recent.slice(-avoidN) : []);", "const avoid = new Set([]);"),
    red: ["QZ-5"]},
  "qz-easy": {why: "はじめての1軒から、5つから2つを選ばせて時間を数える",
    patches: B("game/v4/gourmet", "const easy = (0, exports.firstMeal4)(s);", "const easy = false;"),
    red: ["QZ-12"]},
  "qz-first": {why: "はじめての1軒でも、在庫の問い（その回の雑談を含む）をそのまま出す",
    patches: B("game/v4/gourmet", "const dishOnly = easy ? all.filter((q) => q.kind === \"A\") : all;", "const dishOnly = all;"),
    red: ["QZ-12"]},
  "qz-guide": {why: "ガイドの説明を聞く問いを、配信の問いと同じに引く",
    patches: B("game/v4/gourmet", "const streamFirst = (qs) => [...qs.filter(exports.fromStream4), ...qs.filter((q) => !(0, exports.fromStream4)(q))];", "const streamFirst = (qs) => qs;"),
    red: ["QZ-5"]},
  "qz-audit": {why: "根拠の無い問いも出す",
    patches: B("game/v4/gourmet", "return q.src.length > 0 && q.src.every((x) => !!x.file && !!x.sec) &&", "return true &&"),
    red: ["QZ-6"]},
  "qz-minstock": {why: "在庫が K-36 の下限に届かない料理も店に出す",
    patches: B("game/v4/gourmet", "return stockOf4(dish, stock).length >= k_gen_1.K[\"K-36\"].minStock;",
      "return stockOf4(dish, stock).length >= 1;"),
    red: ["QZ-7", "QZ-8"]},
  "qz-gone": {why: "判定のときに在庫を引き直す（外した問いのある1回を終えられない）",
    patches: B("game/v4/gourmet", "const q = planOf({ plan }).qs[j];\n        if (!q)\n            return null;",
      "const q = planOf({ plan }).qs[j];\n        if (!q || !quiz_gen_1.QUIZ_STOCK4.some((x) => x.id === q.qid))\n            return null;"),
    red: ["QZ-8"]},
  "qz-leak": {why: "いまの問いの選択肢を、正しい項目の印つきで返す",
    patches: B("game/v4/gourmet", "opts: q.opts.map((o) => o.t),", "opts: q.opts,"),
    red: ["QZ-9"]},
  "sim-rare": {why: "珍しい店の重みを、レベルで上げない",
    patches: B("game/v4/gourmet", "(rarity === \"rare\" ? 1 + g.rarePerLevel * (lv - g.unlockLv.rare) : 1)", "1"),
    red: ["GM-4", "SIM-2"]},
  "sim-cost": {why: "入店で使うスタミナを K-12 と違えて画面に出し、払えるかも違えて読む",
    patches: B("game/v4/gourmet", "canPay: (0, stamina_1.canPay)(s, \"dine\", now),", "canPay: true,"),
    red: ["SIM-3"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`GM-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の美食家（段6）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
