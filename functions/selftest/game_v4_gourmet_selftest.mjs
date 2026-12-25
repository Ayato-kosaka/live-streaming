/**
 * **島のくらし Ver.4 の美食家（店の出現の時刻表・入れる店・のぞく・食事のクイズ）が、仕様（`docs/island-game-v4.md`
 * 12章 V-C04・V-C05、16章の美食家の行、18章 V-E01-4、V-X08）どおりか。**（段6。#1767）
 *
 *     node functions/selftest/game_v4_gourmet_selftest.mjs
 *     BREAK=gm-swap node functions/selftest/game_v4_gourmet_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **星・経験値・スタミナ・時刻表の式は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1〜SIM-4）。
 * **出題の決まりは、試作の台（`site/components/game/v4/quiz.ts`）と突き合わせる**（QZ-5。同じ種で同じ並び）。
 *
 * 足（確かめ）は条ごと。名前の頭は 店の出現と入店 GM・食事のクイズ QZ・試算との突き合わせ SIM。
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
  EATS,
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
    tt: one("game/v4/timetable"),
    sh: one("game/v4/shelf"),
    bv: one("game/v4/bookview"),
    lv: one("game/v4/level"),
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

const H = 3_600_000;
const MIN = 60_000;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTGOURMETGOURMETGO";
const OTHER = "uidSELFTESTOTHEROTHEROTHERO";
const W1 = {island: ISL, landmarks: 1, eats: EATS};
/**
 * 見本の時刻: 2026-12-20 12:00 日本時間のあとで、その時刻・30分あと・1時間あとのどれにも、別々の通りの店が
 * 2分より長く開いている最初の分（店は時刻表で現れるので、食事を回す見本の時刻は時刻表から選ぶ）
 */
const T0 = (() => {
  const {tt, go} = envOf({});
  const at = (t) => go.STREETS4.flatMap((st) => tt.eats4(EATS, ISL, st, t, t + 1))
    .filter((e) => e.openAt + MIN < t && e.closeAt - t > 2 * MIN);
  for (let t = Date.UTC(2026, 11, 20, 3, 0, 0), i = 0; i < 600; i++, t += MIN) {
    const [a, b, c] = [at(t), at(t + 30 * MIN), at(t + H)];
    if (a.length === 1 && b.some((x) => x.street !== a[0].street) && c.length) return t;
  }
  return blind("見本の時刻が見つからない");
})();
const ISLAND_DOC = `gameTrial/island/gameIsland/${ISL}`;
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
  return me(env, s, c);
}
/**
 * 画面に返す形の美食家の欄。画面ぜんぶ（`view4`）は1回の確かめで何百回も作ると重い（31周で300秒の上限に届いた。
 * 2026-12-23）ので、その欄を作る `gourmetView` を直に読む。`view4` の欄と同じことは GM-1 が確かめる
 */
function view(env, s, c = ctx()) {
  const g = env.go.gourmetView(s, c.world.island, c.world.eats, c.now);
  SEEN_AT.set(g, c.now);
  return g;
}
/** 画面の欄 → 読んだ時刻（口から読んだ欄は `T0`） */
const SEEN_AT = new WeakMap();
/** その人が、いま入れる店 */
const freeIn = (g, now = SEEN_AT.get(g) ?? T0) => g.shops.filter((x) =>
  x.own && !x.ate && x.openAt <= now && (x.closeAt === null || now < x.closeAt));
/** いま入れる店の1つ目（`skip` の通りは除く） */
const firstFree = (g, skip = null) => freeIn(g).find((x) => x.street !== skip) ?? null;
const enterBody = (w, extra = {}) => ({type: "gourmet.enter", street: w.street, eat: w.id, ...extra});
const planIn = (s) => s.play.gourmet.plan;
const rightOf = (q) => q.opts.flatMap((o, j) => (o.ok ? [j] : []));
const wrongOf = (q) => q.opts.flatMap((o, j) => (o.ok ? [] : [j]));
/** 店じまいのあと、口が入店を受ける時間（K-15 から、この見張りが組む） */
const holdMs = (K) => (K["K-15"].holdSec + K["K-15"].graceSec) * 1000;
/** 書類の写しに、レシピを持つ料理を決め直す */
const withOwn = (env, s, ids) => {
  const n = structuredClone(s);
  for (const d of env.qg.QUIZ_DISHES4) delete n.story.done[`dish:${d.id}`];
  for (const id of ids) n.story.done[`dish:${id}`] = 1;
  return n;
};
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
 * @param {object} where 店（無ければ、いま入れる1つ目）
 * @return {object} `{e, f, s, dined, where}`
 */
function meal(env, s, c, how = "right", where = null) {
  const w = where ?? firstFree(view(env, s, c));
  need(w, "いま入れる店が無い");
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
  /* 店の時刻表の種は、島の書類に在る */
  f.docs.set(ISLAND_DOC, {v: {island: ISL, eats: EATS, v: 4}, ver: 0});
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
  need(w, "口から見て入れる店が無い");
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

/* ---------------- 店の出現（12.1） ---------------- */

const spans = (env, fn) => {
  for (const st of env.go.STREETS4) fn(st);
};
const DAYS = 14;
/** その通りの時刻表（`DAYS` 日ぶん） */
const table = (env, st, from = T0, days = DAYS, seed = EATS) => env.tt.eats4(seed, ISL, st, from, from + days * DAY);

add("GM-1 店と料理は在庫の料理と同じ並びで、どの料理も1つの通り・希少度・店・匂いの種類を持ち、どの通りにも普通の店と、時刻表の枠・ひと回りの枚数がある（V-C04-1・V-C04-3・K-15・K-37）", (env) => {
  const K = env.K;
  const {go, qg} = env;
  const doc = quiet(env, ctx());
  need(same(env.en.view4(doc, ctx(), env.reg).gourmet, view(env, doc)), "画面ぜんぶ（view4）の美食家の欄が、その欄だけの読み出しと違う");
  const ids = qg.QUIZ_DISHES4.map((d) => d.id);
  need(ids.length > 0 && new Set(ids).size === ids.length, "料理が無い・重なる");
  for (const [name, t] of [["希少度", go.RARITY4], ["店", go.SHOP_OF4], ["匂い", go.SCENT4]]) {
    need(same([...ids].sort(), Object.keys(t).sort()), `${name}の表と在庫の料理が違う`);
  }
  const lanes = go.STREETS4.map((x) => x.id);
  for (const t of [K["K-15"].slotMin, K["K-15"].lateRate, K["K-15"].phaseMin, K["K-37"].cards]) {
    need(same(Object.keys(t).sort(), [...lanes].sort()), "飲食店街と、K-15・K-37 の通りが違う");
  }
  need(env.tt.lanesReady4(), "枠かひと回りの枚数の無い通りがある");
  const cities = go.STREETS4.flatMap((s) => s.cities);
  need(new Set(cities).size === cities.length, "1つの街が2つの通りに入る");
  for (const d of qg.QUIZ_DISHES4) {
    need(go.streetOf(d), `${d.id}（${d.city}）がどの通りにも入らない`);
    need(go.RARITIES4.includes(go.RARITY4[d.id]), `${d.id} の希少度が K-37 の鍵でない`);
  }
  for (const st of go.STREETS4) {
    const mine = qg.QUIZ_DISHES4.filter((d) => st.cities.includes(d.city));
    need(mine.some((d) => go.RARITY4[d.id] === "common"), `${st.name} に普通の店が無い（始めた人が入れない）`);
    for (const r of go.RARITIES4) {
      const n = mine.filter((d) => go.RARITY4[d.id] === r).length;
      need(K["K-37"].cards[st.id][r] >= n && (n > 0 || !K["K-37"].cards[st.id][r]), `${st.name} の ${r}: ひと回りの枚数が、料理の数に足りない`);
    }
  }
  return true;
});

add("GM-2 何が・いつ・どこに現れるかは、遊ぶ人と関係しない。レシピを1つも持たない人・全部の人・依頼のある人・食べたことのある人の画面に、同じ時刻に同じ料理の店が出る（持っていない料理を、持っている料理に差し替えない。V-C04-3・決定の記録 0136）", (env) => {
  const base = quiet(env);
  const none = withOwn(env, base, []);
  const one = withOwn(env, base, ["sufllaqe"]);
  one.uid = OTHER;
  const asked = withOwn(env, base, ["kebapi"]);
  asked.daily = {day: env.day.day4(T0), at: T0, tasks: [task4("dine", "s:s2")]};
  asked.dex = {...asked.dex, "o:kebapi": T0 - DAY};
  asked.met = {kebapi: T0 - DAY};
  const who = [base, none, one, asked];
  /* 時刻表に出ている料理（この見張りは、時刻表の答えを直に読む） */
  let foreign = 0;
  for (let i = 0; i < 24 * 12; i++) {
    const now = T0 + i * 5 * MIN;
    const want = env.go.STREETS4.flatMap((st) => env.tt.eats4(EATS, ISL, st, now, now + 1)).map((e) => `${e.id} ${e.dish} ${e.at} ${e.openAt} ${e.closeAt}`);
    for (const s of who) {
      const open = env.go.STREETS4.flatMap((st) => env.go.openNow4(s, ISL, EATS, st, now));
      need(same(open.map((e) => `${e.id} ${e.dish} ${e.at} ${e.openAt} ${e.closeAt}`), want), `${new Date(now).toISOString()}: その人だけ、開いている店が時刻表と違う（${open.map((e) => e.dish)} / ${want}）`);
      foreign += open.filter((e) => !env.go.owns4(s, e.dish)).length;
    }
    /* 画面の欄でも、番号・所・時刻が同じ */
    const rows = who.map((s) => view(env, s, ctx({now})).shops.map((x) => [x.id, x.at, x.rarity, x.scent, x.openAt, x.closeAt]));
    need(rows.every((r) => same(r, rows[0])), "持っている料理で、画面に出る店が変わった");
  }
  need(foreign > 100, `見本の前提: レシピの無い店が ${foreign} 回しか出ない`);
  return true;
});

add("GM-3 時刻表は、島の種・通り・時刻だけで決まり、どの時刻から計算しても同じ。種が違えば違う並びで、種が読めなければ空（決まった並びに倒れない）。1つの番号は1度だけ現れる（V-C04-3）", (env) => {
  const {tt} = env;
  need(tt.eats4.length === 5, `時刻表の引数が ${tt.eats4.length} 個（種・島・通り・いつから・いつまで の5つだけのはず。遊ぶ人を渡せる）`);
  spans(env, (st) => {
    const all = table(env, st);
    need(new Set(all.map((e) => e.id)).size === all.length && all.length > 100, `${st.id}: 番号が重なる・少ない（${all.length}）`);
    need(all.every((e, i) => !i || e.openAt >= all[i - 1].openAt), `${st.id}: 開く順でない`);
    for (let i = 0; i < 40; i++) {
      const from = T0 + i * 7 * H + i * 13_000;
      const part = tt.eats4(EATS, ISL, st, from, from + 3 * H);
      need(same(part, all.filter((e) => e.closeAt > from && e.openAt < from + 3 * H)), `${st.id}: 途中から計算すると、違う店が出る`);
    }
    for (const e of all.slice(0, 30)) need(same(tt.eatOf4(EATS, ISL, e.id), e), `${e.id}: 番号から引いた店が違う`);
    const other = table(env, st, T0, 2, "0".repeat(32));
    need(!same(other.map((e) => [e.dish, e.openAt]), table(env, st, T0, 2).map((e) => [e.dish, e.openAt])), `${st.id}: 種が違っても同じ時刻表`);
    for (const bad of [undefined, "", "abc", null]) need(tt.eats4(bad, ISL, st, T0, T0 + DAY).length === 0, "種が読めないのに、時刻表が出た");
  });
  need(tt.eatOf4(EATS, ISL, "s9:1") === null && tt.eatOf4(EATS, ISL, "first") === null && tt.eatOf4(undefined, ISL, "s1:1") === null, "知らない番号の店が出た");
  return true;
});

add("GM-4 店はしばらくで消え、どの通りにも1軒も開いていない間がある（通りごとに 30〜80%）。使っても使わなくても、次が早く来ない。同時に2軒まで・同じ所は間を空ける・24の時間帯で軒数が偏らない・ひと回りに顔ぶれの全部が1度は出る（V-C04-2・V-C04-10・K-15・K-37）", (env) => {
  const K = env.K["K-15"];
  const s = quiet(env);
  spans(env, (st) => {
    const all = table(env, st);
    for (const e of all) {
      const min = (e.closeAt - e.openAt) / MIN;
      need(min >= K.openMin[0] - 1e-3 && min <= K.openMin[1] + 1e-3, `${e.id}: 開いている長さが ${min.toFixed(1)}分`);
    }
    /* 静かな間は、その人に見える店（食べた店・はじめの1軒を足したあと）で数える */
    let shut = 0;
    let n = 0;
    for (let t = T0; t < T0 + 6 * DAY; t += 30_000) {
      const open = env.go.openNow4(s, ISL, EATS, st, t);
      need(open.length <= K.maxOpen, `${st.id}: 同時に ${open.length} 軒開いた`);
      if (!open.length) shut += 1;
      n += 1;
    }
    need(shut / n >= 0.3 && shut / n <= 0.8, `${st.id}: 1軒も開いていない間が ${(100 * shut / n).toFixed(0)}%（常に開いている・いつも静か）`);
    for (const e of all) {
      const next = all.find((x) => x.at === e.at && x.openAt > e.openAt);
      if (next) need(next.openAt - e.closeAt >= K.gapSec * 1000 - 2, `${st.id}: 同じ所 ${e.at} に、続けて開いた`);
    }
    const byHour = Array(24).fill(0);
    for (const e of table(env, st, T0, 120)) byHour[Math.floor(e.openAt / H) % 24] += 1;
    const mean = byHour.reduce((a, b) => a + b, 0) / 24;
    need(byHour.every((x) => Math.abs(x / mean - 1) < 0.15), `${st.id}: 時間帯で軒数が偏る（${byHour.map((x) => (x / mean).toFixed(2))}）`);
    const size = Object.values(env.K["K-37"].cards[st.id]).reduce((a, b) => a + b, 0);
    const cast = env.go.castOf4(st).map((d) => d.id);
    const round = {};
    for (const e of all) (round[Math.floor(Number(e.id.split(":")[1]) / size)] ??= []).push(e.dish);
    for (const r of Object.values(round).filter((x) => x.length === size)) {
      need(cast.every((id) => r.includes(id)), `${st.id}: ひと回りに出ない料理がある（${cast.filter((id) => !r.includes(id))}）`);
    }
    need(all.every((e, i) => i < 2 || !(e.dish === all[i - 1].dish && e.dish === all[i - 2].dish)), `${st.id}: 同じ料理が3回続いた`);
    if (st.id !== "s1") need(all.every((e, i) => !i || e.dish !== all[i - 1].dish), `${st.id}: 同じ料理が続いた`);
    for (const e of all) {
      const cart = env.go.CARTS4.find((c) => `cart:${c.id}` === e.at);
      need(e.at === `shop:${env.go.SHOP_OF4[e.dish]}` || (cart && cart.street === st.id && !!cart.back === (env.go.RARITY4[e.dish] === "rare")), `${e.dish} が ${e.at} に開いた`);
    }
  });
  return true;
});

add("GM-5 入店は無料で、スタミナを K-12 の dine だけ使い、その出現で食べたことになる。同じ1軒には2度入れず、次の1軒は時刻表のまま（V-C04-5・V-C04-12）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  const w = firstFree(view(env, s0, c));
  const e = act(env, s0, enterBody(w), c);
  need(e.ok && !e.got.entered.resumed, `開いている店に入れない（${e.why}）`);
  need(e.s.coins === s0.coins && same(e.s.bag, s0.bag), "入店でコイン・食材を使った");
  need(env.st.staminaNow(e.s, c.now) === K["K-11"] - K["K-12"].dine, "入店で使うスタミナが K-12 と違う");
  need(planIn(e.s).dish === w.dish.id && view(env, e.s, c).play.at === w.at && view(env, e.s, c).play.eat === w.id, "入った店と違う料理・所になった");
  need(view(env, e.s, c).cost === K["K-12"].dine, "画面に出す入店のスタミナが K-12 と違う");
  const done = act(env, answerAll(env, e.s, c), {type: "gourmet.finish"}, c).s;
  const g = view(env, done, c);
  need(g.shops.find((x) => x.id === w.id)?.ate === true && !freeIn(g).some((x) => x.id === w.id), "食べ終えた店が、まだ開いている");
  const again = act(env, done, enterBody(w), c);
  need(!again.ok && again.why === "gone" && !again.write, `同じ1軒に2度入れた（${again.why}）`);
  /* 食べても、ほかの店の時刻は1つも変わらない */
  const key = (x) => [x.id, x.at, x.openAt, x.closeAt];
  for (let i = 0; i < 40; i++) {
    const at = ctx({now: T0 + i * 3 * MIN});
    need(same(view(env, done, at).shops.map(key), view(env, s0, at).shops.map(key)), "食べたら、店の現れかたが変わった");
  }
  return true;
});

add("GM-6 入れないとき（レシピが無い・まだ開いていない・店じまいした・歩いている通りと違う通りの店・食べ終えた店）は断り、スタミナも書類も動かさない。戸を押さえているあいだ（K-15）は入れる（V-C04-11・V-C04-12・V-C04-15）", (env) => {
  const K = env.K;
  const c = ctx();
  const s = quiet(env, c);
  const w = firstFree(view(env, s, c));
  const refuse = (doc, body, cc, why, when) => {
    const r = act(env, doc, body, cc);
    need(!r.ok && r.why === why && !r.write && !r.s.play?.gourmet &&
      env.st.staminaNow(r.s, cc.now) === env.st.staminaNow(doc, cc.now), `${when}: ${r.ok ? "入れた" : `断る理由が ${r.why}`}（${why} のはず）`);
  };
  /* レシピの無い料理の店 */
  const poor = withOwn(env, s, env.qg.QUIZ_DISHES4.map((d) => d.id).filter((id) => id !== w.dish.id));
  refuse(poor, enterBody(w), c, "no-recipe", "レシピの無い店");
  /* ほかの通りに居るのに、その通りの店の番号を送る */
  for (const st of env.go.STREETS4) {
    if (st.id !== w.street) refuse(s, {...enterBody(w), street: st.id}, c, "gone", `${st.id} を歩いている人が ${w.street} の店`);
  }
  /* 開く前・店じまいのあと */
  const slack = K["K-15"].graceSec * 1000;
  refuse(s, enterBody(w), ctx({now: w.openAt - slack - 1}), "gone", "開く前");
  const own = act(env, s, enterBody(w), ctx({now: w.closeAt + holdMs(K) - 1}));
  need(own.ok, `戸を押さえているのに入れない（${own.why}）`);
  refuse(s, enterBody(w), ctx({now: w.closeAt + holdMs(K)}), "gone", "店じまいのあと");
  refuse(s, enterBody({...w, id: `${w.street}:1`}), c, "gone", "とっくに店じまいした番号");
  refuse(s, enterBody({...w, id: env.go.FIRST_EAT4}), c, "gone", "はじめの1軒の人でない");
  /* スタミナが足りない・美食家を開いていない */
  const tired = structuredClone(s);
  tired.stamina = {v: K["K-12"].dine - 1, at: c.now};
  refuse(tired, enterBody(w), c, "stamina", "スタミナが足りない");
  refuse(quiet(env, c, false), enterBody(w), c, "locked", "美食家を開いていない");
  return true;
});

add("GM-12 途中で離れて戻っても、出題と判定済みの問いを引き直さず、二度払わない。店じまいしても・日が替わっても・別の店を押しても、同じ1回の続きで、最後まで終えられる（V-C04-6・V-X08-4）", (env) => {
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
  /* 30分離れて（入った店はもう閉まっている）開き直し、別の通りの店を押す（口の種は取引ごとに変わる） */
  const t1 = T0 + 30 * MIN;
  const c1 = ctx({now: t1, seed: 99});
  const opened = me(env, b.s, c1);
  const v1 = view(env, opened, c1);
  need(v1.play && v1.play.id === a.got.entered.id && v1.play.next.i === 1 && v1.play.steps.length === 1 && v1.play.at === w.at,
    "開き直すと、続きの問い・同じ店から出ない");
  const other = firstFree(v1, w.street);
  for (const body of [enterBody(other), enterBody(w)]) {
    const r = act(env, opened, body, c1);
    need(r.ok && r.got.entered.resumed && r.got.entered.id === a.got.entered.id, `続きにならない（${r.why}）`);
    need(same(planIn(r.s), plan0), "続きで、問いと選択肢の並びを引き直した");
    need(same(r.s.play.gourmet.steps, b.s.play.gourmet.steps), "続きで、判定の済んだ問いが変わった");
    need(env.st.staminaNow(r.s, t1) === env.st.staminaNow(opened, t1), "続きでスタミナを二度払った");
    need(same(r.s.local[ISL].ate, b.s.local[ISL].ate), "続きで、別の店を食べたことにした");
  }
  const again = act(env, opened, {type: "gourmet.answer", i: 0, picked: wrongOf(q0)}, c1);
  need(again.ok && again.got.answered.already && again.got.answered.pts === pts0 &&
    same(again.s.play.gourmet.steps, b.s.play.gourmet.steps), "判定の済んだ問いを判定し直した");
  const skip = act(env, opened, {type: "gourmet.answer", i: 2, picked: []}, c1);
  need(!skip.ok && skip.why === "bad-request", `問いを飛ばして答えられた（${skip.why}）`);
  /* 3日あとに、続きを終える */
  const c3 = ctx({now: T0 + 3 * DAY});
  const late = act(env, answerAll(env, me(env, b.s, c3), c3), {type: "gourmet.finish"}, c3);
  need(late.ok && late.got.dined.dish === w.dish.id, `日が替わると、続きを終えられない（${late.why}）`);
  /* 終えたあとは、新しい1回 */
  const done = act(env, answerAll(env, opened, c1, "right"), {type: "gourmet.finish"}, c1);
  need(done.ok, `続きを終えられない（${done.why}）`);
  const next = act(env, done.s, enterBody(other), c1);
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
  const shown = g.shops.map((x) => x.dish).filter(Boolean);
  need(shown.length, "店に料理が出ていない");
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
    task4("dine", `s:${env.go.STREETS4.find((x) => x.id !== firstFree(view(env, s0, c)).street).id}`),
    task4("dine", `s:${firstFree(view(env, s0, c)).street}`, {id: "t1"})]};
  const e = act(env, s0, enterBody(firstFree(view(env, s0, c))), c);
  need(e.ok && same(e.s.xp, s0.xp) && e.s.daily.tasks.every((t) => t.n === 0), "入っただけで経験値・デイリーが動いた");
  const s1 = answerAll(env, e.s, c, "right");
  need(same(s1.xp, s0.xp) && s1.daily.tasks.every((t) => t.n === 0), "答えただけで経験値・デイリーが動いた");
  const f = act(env, s1, {type: "gourmet.finish"}, c);
  const x = K["K-38"];
  const star = f.got.dined.star;
  const want = x.base + x.perStar * (star - 1) + K["K-55"];
  need(f.ok && f.s.xp.gourmet - (s0.xp.gourmet ?? 0) === want && f.got.dined.xp === want,
    `初めての料理の経験値が K-38＋K-55 の ${want} でない（${f.s.xp.gourmet}）`);
  need(same(f.s.daily.tasks.map((t) => t.done !== null), [false, true]), "食事を終えても、その通りの依頼に数えない・ほかの通りの依頼に数えた");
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
  need(same(mark, {"gourmet.enter": false, "gourmet.answer": true, "gourmet.finish": true,
    "gourmet.peek": false, "gourmet.call": false}),
    `段の呼び出しの印が違う: ${JSON.stringify(mark)}`);
  need(calls <= env.h4.PLAY_CALLS && env.h4.V4_QUOTA["game4-play"] === env.K["K-63"] * env.h4.PLAY_CALLS,
    `1回の段の呼び出し ${calls} が上限 ${env.h4.PLAY_CALLS} に収まらない`);
  return true;
});

add("GM-13 レシピの無い店はのぞける。スタミナもコインも経験値も品も動かず、店も閉まらず、料理を「見かけた」と1度だけ控える。看板の面・図鑑・レシピ屋の並びが変わり、図鑑の載った数は変わらない（V-C04-13・V-E03-1）", (env) => {
  const c = ctx();
  const w = firstFree(view(env, quiet(env, c), c));
  const s = withOwn(env, quiet(env, c), []);
  s.xp = {...s.xp, gourmet: xpFor(env.K, 10)};
  const id = w.dish.id;
  const row = view(env, s, c).shops.find((x) => x.id === w.id);
  need(row.face === "new" && row.dish === null && !row.own, "まだ会っていない店の料理を、先に見せた");
  const sign = (doc) => view(env, doc, c).streets.flatMap((x) => x.signs).filter((x) => x.at === `shop:${env.go.SHOP_OF4[id]}`);
  need(sign(s).every((x) => x.face === "new" && x.dish === null), "まだ会っていない看板に、料理が出ている");
  const peek = (doc, over = {}, cc = c) => act(env, doc, {type: "gourmet.peek", street: w.street, eat: w.id, ...over}, cc);
  const r = peek(s);
  need(r.ok && r.got.peeked.first && r.got.peeked.dish.id === id && /^\d{4}-/.test(r.got.peeked.dish.date), `のぞけない（${r.why}）`);
  const moved = Object.keys(r.s).filter((k) => !same(r.s[k], s[k]) && !["ops", "rev", "updatedAt"].includes(k));
  need(same(moved, ["met"]) && same(r.s.met, {[id]: c.now}), `のぞいて動いたのは ${moved}（見かけた記録だけのはず）`);
  const after = view(env, r.s, c);
  need(after.shops.find((x) => x.id === w.id).face === "met" && !after.shops.find((x) => x.id === w.id).ate, "のぞいた店の面が変わらない・店が閉まった");
  need(sign(r.s).some((x) => x.face === "met" && x.dish?.id === id), "のぞいた料理の看板に、影絵が出ない");
  const two = peek(r.s, {}, ctx({now: c.now + 1000}));
  need(two.ok && !two.got.peeked.first && two.s.met[id] === c.now, "2度目にのぞくと、見かけた日が変わった");
  /* のぞけるのも、その通りを歩いている人が、開いている店だけ */
  for (const [over, cc] of [[{street: env.go.STREETS4.find((x) => x.id !== w.street).id}, c], [{}, ctx({now: w.closeAt + holdMs(env.K)})]]) {
    const no = peek(s, over, cc);
    need(!no.ok && no.why === "gone" && !no.write, `ほかの通り・閉まった店をのぞけた（${no.why}）`);
  }
  /* 図鑑: まだ → 見かけた。載った数は変わらない。「まだ」も通りの名前は持つ */
  const dine = (doc) => env.bv.bookView4(doc, c.world).parts.find((p) => p.id === "dine");
  need(dine(s).items.every((x) => x.street && !x.met && !x.name && x.key === null), "まだ会っていない料理の行に、通りの名前が無い・料理が見える");
  const met = dine(r.s).items.filter((x) => x.met);
  need(met.length === 1 && met[0].met.id === id && met[0].met.at === c.now && dine(r.s).got === dine(s).got, "見かけた料理が図鑑に出ない・載った数に入った");
  /* レシピ屋: 見かけた料理が前に並び、値段と並ぶ品は変わらない */
  const shelf = (doc) => env.sh.dishShelf4(doc);
  const a = shelf(s);
  const b = shelf(r.s);
  need(a.length > 2 && b[0].id === id && b[0].met && !b[1].met, "見かけた料理が、レシピ屋の前のほうに並ばない");
  need(same(a.map((x) => [x.id, x.price]).sort(), b.map((x) => [x.id, x.price]).sort()), "見かけただけで、棚の品か値段が変わった");
  const low = structuredClone(r.s);
  low.xp = {...low.xp, gourmet: 0};
  const rare = env.qg.QUIZ_DISHES4.find((d) => env.go.RARITY4[d.id] === "rare").id;
  low.met = {[rare]: c.now};
  need(!shelf(low).some((x) => x.id === rare), "まだ並ばない料理が、見かけただけで買える");
  return true;
});

add("GM-14 レシピを開いても店は増えず・早まらず、看板に色がつき、次に出会ったときから入れる（V-C04-12・V-C04-13）", (env) => {
  const c = ctx();
  const s = withOwn(env, quiet(env, c), []);
  const id = "kebapi";
  const own = withOwn(env, s, [id]);
  const times = (doc) => env.go.STREETS4.flatMap((st) => env.go.shopsOf4(doc, ISL, EATS, st, T0, T0 + DAY)).map((e) => [e.id, e.dish, e.at, e.openAt]);
  need(same(times(s), times(own)), "レシピを開いたら、店の現れかたが変わった");
  const face = (doc) => view(env, doc, c).streets.flatMap((x) => x.signs).find((x) => x.dish?.id === id)?.face;
  need(face(s) === undefined && face(own) === "own", "レシピを開いても、看板に色がつかない");
  const n = nextEat(env.go, own, W1, T0);
  need(n.dish === id && n.street === "s2", "見本の前提: 次に入れる店が違う");
  const cc = ctx({now: n.now});
  const no = act(env, s, n.body, cc);
  const yes = act(env, own, n.body, cc);
  need(!no.ok && no.why === "no-recipe" && yes.ok, `レシピの有無で、入れる・入れないが決まらない（${no.why}・${yes.why}）`);
  return true;
});

add("GM-15 はじめの1軒: 美食家の章の食事の手順がいまの手順で、まだ1度も店で食べていない人にだけ、スフラキの店が開き、食べ終えるまで閉まらない。ほかの店は差し替えず、レシピの有無では開かず、食べ終えたら灯りが落ちて全員と同じ時刻表になる（V-C04-14・VS-14-2）", (env) => {
  const c = ctx();
  const intro = (doc, media) => {
    const n = structuredClone(doc);
    const done = {};
    for (const st of env.lv.introSteps()) {
      if (st.ev === media) break;
      done[st.ev] = 1;
    }
    n.intro = {done, seen: {}};
    return n;
  };
  const base = withOwn(env, quiet(env, c), ["sufllaqe"]);
  const me1 = intro(base, "media1");
  me1.hobbies = {...me1.hobbies, gourmet: {at: 1, by: "choice"}};
  const me2 = intro(base, "media2");
  me2.hobbies = {...me2.hobbies, photo: {at: 1, by: "choice"}};
  const firsts = (doc, cc = c) => view(env, doc, cc).shops.filter((x) => x.first);
  for (const doc of [me1, me2]) {
    for (let i = 0; i < 48; i++) {
      const f = firsts(doc, ctx({now: T0 + i * 31 * MIN}));
      need(f.length === 1 && f[0].at === "shop:sufllaqe" && f[0].closeAt === null && f[0].own, "はじめの1軒が開いていない・閉まる");
    }
  }
  /* ほかの店は、時刻表のまま（同じ所の店だけが、その1軒に重なる） */
  const rest = (doc) => view(env, doc, c).shops.filter((x) => !x.first && x.at !== "shop:sufllaqe").map((x) => [x.id, x.at, x.openAt]);
  need(same(rest(me1), rest(base)), "はじめの1軒のために、ほかの店が替わった");
  /* 手順がちがう・もう食べた・レシピだけある人には開かない */
  const ate = structuredClone(me1);
  ate.dex = {...ate.dex, "o:qofte": 1};
  for (const [why, doc] of [["レシピだけの人", base], ["もう食べた人", ate], ["もう1つの趣味の番の人", (() => { const n = intro(base, "media2"); n.hobbies.gourmet = {at: 1, by: "choice"}; return n; })()]]) {
    need(!firsts(doc).length, `${why}に、はじめの1軒が開いた`);
  }
  /* 静かなときに入り、店じまいの無いまま食べ終えると、灯りが落ちる。同じ所の時刻表の店も、その人には閉まっている */
  const st = env.go.STREETS4[0];
  const same1 = env.tt.eats4(EATS, ISL, st, T0, T0 + DAY).find((e) => e.at === "shop:sufllaqe" && e.openAt > T0);
  const cc = ctx({now: same1.openAt + MIN});
  const w = firsts(me1, cc)[0];
  need(!view(env, me1, cc).shops.some((x) => x.id === same1.id), "同じ戸口に、2軒が重なって見える");
  const m = meal(env, me1, cc, "right", w);
  need(m.dined.dish === "sufllaqe" && !firsts(m.s, cc).length, "食べ終えても、はじめの1軒が開いている");
  need(!freeIn(view(env, m.s, cc)).some((x) => x.at === "shop:sufllaqe"), "食べ終えた目の前で、同じ店がまた開いている");
  const next = nextEat(env.go, m.s, W1, cc.now + 10 * MIN);
  need(next.eat !== env.go.FIRST_EAT4, "2食目も、はじめの1軒が開いた");
  /* 種が読めなくても、はじめの1軒は開く（章が止まらない） */
  need(env.go.shopsOf4(me1, ISL, undefined, st, T0, T0 + H).length === 1, "時刻表が読めないと、はじめの1軒も開かない");
  return true;
});

add("GM-16 なに食べよ: 1軒も開いていない通りで、時刻表の次の1軒に、その人にだけすぐ火が入る。どの店が来るかは変えず、一度に1軒で、早く来た店に入ったときだけ回数が減る。食べれば元の時刻のその1軒は閉まった店、食べなければ元の時刻にも開く（V-D04-4・V-D04-6）", (env) => {
  const {go, tt, K} = env;
  const st = go.STREETS4[1];
  const lit = K["K-15"].litSec * 1000;
  const quietAt = (() => {
    for (let t = T0; ; t += MIN) {
      const l = tt.eats4(EATS, ISL, st, t, t + 90 * MIN);
      if (l[0].openAt - t > 12 * MIN) return {t, e: l[0], next: l[1]};
    }
  })();
  const c = ctx({now: quietAt.t});
  const s = quiet(env, c);
  s.dex = {...s.dex, "o:kebapi": 1};
  const call = (doc, cc = c, street = st.id) => act(env, doc, {type: "gourmet.call", street}, cc);
  const none = call(s);
  need(!none.ok && none.why === "no-item" && !none.write, `効いていないのに呼べた（${none.why}）`);
  s.buffs = {nanitabeyo: {at: c.now, left: 2, trip: null}};
  const r = call(s);
  need(r.ok && r.s.buffs.nanitabeyo.left === 2 && r.got.called.at === quietAt.e.at, `静かな通りで呼べない・呼んだだけで減った（${r.why}）`);
  const row = view(env, r.s, c).shops.filter((x) => x.early);
  need(row.length === 1 && row[0].id === quietAt.e.id && row[0].litAt === c.now && row[0].openAt === c.now + lit, "次の1軒でない店が来た・すぐ火が入らない");
  need(!view(env, s, c).shops.some((x) => x.id === quietAt.e.id && x.openAt < quietAt.e.openAt), "呼んでいない人にも早く開いた");
  const second = call(r.s);
  need(!second.ok && second.why === "active", `一度に2軒呼べた（${second.why}）`);
  /* レシピの無い店が来ることもある（持っている料理を選んで出さない）。入れないので減らない */
  const bare = withOwn(env, s, []);
  const b = call(bare);
  need(b.ok && view(env, b.s, c).shops.find((x) => x.early).id === quietAt.e.id && !view(env, b.s, c).shops.find((x) => x.early).own, "レシピで、来る店が変わった");
  const c2 = ctx({now: c.now + lit + 1000});
  const no = act(env, b.s, {type: "gourmet.enter", street: st.id, eat: quietAt.e.id}, c2);
  need(!no.ok && no.why === "no-recipe" && no.s.buffs.nanitabeyo.left === 2, "入れない店で、回数が減った");
  /* 入ると減る。元の時刻のその1軒は、その人には閉まった店 */
  const m = meal(env, r.s, c2, "right", {street: st.id, id: quietAt.e.id});
  need(m.dined.dish === quietAt.e.dish && m.s.buffs.nanitabeyo.left === 1 && !m.s.buffs.nanitabeyo.early, "早く来た店に入っても減らない・控えが残る");
  const late = ctx({now: quietAt.e.openAt + 1000});
  need(!freeIn(view(env, m.s, late)).some((x) => x.id === quietAt.e.id), "早く食べた1軒が、元の時刻にもう一度開いた");
  need(freeIn(view(env, r.s, late)).some((x) => x.id === quietAt.e.id), "食べなかった1軒が、元の時刻に開かない");
  /* 次に呼ぶと、その次の1軒 */
  const c3 = ctx({now: c2.now + 2 * MIN});
  const r3 = call(m.s, c3);
  need(r3.ok && r3.s.buffs.nanitabeyo.early.id === quietAt.next.id, `続けて呼ぶと、次の1軒が来ない（${r3.why}）`);
  /* 開いている通りでは効かない */
  const open = ctx({now: quietAt.e.openAt + 1000});
  const busy = call(s, open);
  need(!busy.ok && busy.why === "not-now", `開いている通りで呼べた（${busy.why}）`);
  return true;
});

add("GM-17 珍しい店は、珍しい料理が並ぶ習熟度より上の人を、1つ上がるごとに K-37 の秒だけ長く待つ。ほかの店と、開く時刻は変わらない（V-C04-4）", (env) => {
  const G = env.K["K-37"];
  const top = env.K["K-51"].cap;
  const at = (lv) => {
    const s = quiet(env);
    s.xp = {...s.xp, gourmet: xpFor(env.K, lv)};
    return env.go.STREETS4.flatMap((st) => env.go.shopsOf4(s, ISL, EATS, st, T0, T0 + 2 * DAY));
  };
  const base = at(1);
  let grew = 0;
  for (let lv = 2; lv <= top; lv++) {
    const want = Math.min(G.stayMaxSec, Math.max(0, lv - G.unlockLv.rare) * G.stayPerLevelSec) * 1000;
    for (const e of at(lv)) {
      const b = base.find((x) => x.id === e.id);
      if (!b) continue;
      const rare = env.go.RARITY4[e.dish] === "rare";
      need(e.openAt === b.openAt && e.closeAt - b.closeAt === (rare ? want : 0), `Lv${lv} ${e.dish}: 待つ長さが K-37 と違う`);
      if (rare && want) grew += 1;
    }
  }
  need(grew > 20, "見本の前提: 珍しい店が出ない");
  return true;
});

add("GM-18 前の画面が送る形（席の番号・料理）も受ける。返す席には、いまその人が入れる店だけを当て、残りは準備中（時刻は言わない）。料理の店が閉まっていれば、閉まったとだけ返してスタミナを使わない（V-F01-6・決定の記録 0136）", (env) => {
  const c = ctx();
  const s = quiet(env, c);
  const w = firstFree(view(env, s, c));
  const seats = (doc, cc) => view(env, doc, cc).streets.map((x) => ({id: x.id, on: x.seats.filter((y) => y.free), all: x.seats}));
  for (let i = 0; i < 60; i++) {
    const cc = ctx({now: T0 + i * 7 * MIN});
    const g = view(env, s, cc);
    for (const st of seats(s, cc)) {
      const mine = freeIn(g).filter((x) => x.street === st.id);
      need(st.all.length === 2 && same(st.on.map((y) => [y.dish.id, y.at]), mine.map((x) => [x.dish.id, x.at])), "前の形の席が、いま入れる店と違う");
      need(st.all.every((y) => y.backAt === null), "準備中の席に、時刻を出した");
    }
  }
  const bare = withOwn(env, s, []);
  need(seats(bare, c).every((x) => !x.on.length), "レシピの無い店が、前の画面で入れる席に見える");
  const old = {type: "gourmet.enter", street: w.street, seat: 0};
  const a = act(env, s, {...old, dish: w.dish.id, at: w.at}, c);
  const b = act(env, s, {...old, seat: 1, dish: w.dish.id}, c);
  const d = act(env, s, old, c);
  need([a, b, d].every((r) => r.ok && planIn(r.s).dish === w.dish.id && planIn(r.s).at === w.at), `前の形で入れない（${a.why}・${b.why}・${d.why}）`);
  const other = env.go.castOf4(env.go.STREETS4.find((x) => x.id === w.street)).find((x) => x.id !== w.dish.id).id;
  const cost = (r) => env.st.staminaNow(r.s, c.now) === env.st.staminaNow(s, c.now);
  for (const r of [act(env, s, {...old, dish: other}, c), act(env, bare, {...old, dish: w.dish.id}, c), act(env, s, {...old, seat: 1}, c)]) {
    need(!r.ok && r.why === "gone" && !r.write && cost(r), `閉まっている店に、前の形で入れた・使った（${r.why}）`);
  }
  /* 前の版の書類: 食べかけの1回（所・出現の番号なし）・席の欄・料理の名指しの依頼が残り、続きから終えられる */
  const was = act(env, s, {...old, dish: w.dish.id}, c).s;
  const p = was.play.gourmet;
  p.plan = {dish: p.plan.dish, street: p.plan.street, seat: 1, lv: p.plan.lv, qs: p.plan.qs};
  p.paid = {street: w.street, seat: 1, stamina: 1};
  was.local[ISL] = {points: {}, seats: {[w.street]: [T0 - MIN, 0]}, seatDish: {[w.street]: ["", w.dish.id]}, shots: {}};
  was.daily = {day: env.day.day4(T0), at: T0, tasks: [task4("dine", `o:${w.dish.id}`)]};
  const c1 = ctx({now: T0 + 40 * MIN});
  const read = me(env, was, c1);
  need(view(env, read, c1).play?.at === `shop:${env.go.SHOP_OF4[w.dish.id]}` && same(read.local[ISL].seats, was.local[ISL].seats), "前の版の書類を読むと、食べかけ・席の欄が消えた");
  const f = act(env, answerAll(env, read, c1), {type: "gourmet.finish"}, c1);
  need(f.ok && f.s.daily.tasks[0].done !== null, `前の版で始めた1回を終えられない・依頼が進まない（${f.why}）`);
  return true;
});

add("GM-19 画面に返すのは、匂わせてよい先（K-15 の近いうち）までの店だけで、時刻表の種はどこにも出ない。口を通して1周できる: 気配 → のぞく → レシピを開く → 看板に色 → 次に会って入る（V-C04-3・V-C04-13・V-C04-15）", async (env) => {
  const K = env.K["K-15"];
  const s = quiet(env);
  for (let i = 0; i < 80; i++) {
    const now = T0 + i * 11 * MIN;
    for (const x of view(env, s, ctx({now})).shops) need(x.litAt - now <= K.soonMin * MIN + 1, `${x.id}: ${((x.litAt - now) / MIN).toFixed(1)}分も先の店を返した`);
  }
  const f = seedDb(env, [UID.t]);
  const doc = () => f.docs.get(TR(UID.t)).v;
  const {call, clock} = v4Caller(env, f);
  const start = withOwn(env, doc(), []);
  f.docs.set(TR(UID.t), {v: start, ver: 0});
  const get = async () => (await call("GET", "/game/v4/me", "Bearer t")).body;
  const post = async (body) => (await call("POST", "/game/v4/act", "Bearer t", {...body, op: newOp()})).body;
  const texts = [];
  let g = await get();
  const w = g.me.gourmet.shops.find((x) => x.openAt <= clock.t && clock.t < x.closeAt);
  need(w && w.face === "new", "口から、開いている店が見えない");
  const no = await post({type: "gourmet.enter", street: w.street, eat: w.id});
  need(!no.ok && no.why === "no-recipe", `レシピの無い店に、口から入れた（${no.why}）`);
  const p = await post({type: "gourmet.peek", street: w.street, eat: w.id});
  need(p.ok && p.got.peeked.first, `口からのぞけない（${p.why}）`);
  texts.push(JSON.stringify([g, no, p]));
  const id = p.got.peeked.dish.id;
  f.docs.set(TR(UID.t), {v: withOwn(env, doc(), [id]), ver: 0});
  g = await get();
  need(g.me.gourmet.streets.flatMap((x) => x.signs).some((x) => x.dish?.id === id && x.face === "own"), "レシピを開いても、看板に色がつかない");
  const n = nextEat(env.go, doc(), W1, clock.t + 20 * MIN);
  clock.t = n.now + 1000;
  const e = await post(n.body);
  need(e.ok && e.got.entered && n.dish === id, `次に会った店に入れない（${e.why}）`);
  texts.push(JSON.stringify([g, e]));
  need(!texts.join("").includes(EATS) && !/"eats"/.test(texts.join("")), "時刻表の種が、口の返事に出た");
  need(f.docs.get(ISLAND_DOC).v.eats === EATS, "島の書類の種が変わった");
  need(f.stats.writes.every((x) => x.startsWith("gameTrial/")), "美食家が、試しの入れ物の外に書いた");
  return true;
});

add("GM-20 時刻表の種が島の書類に無ければ、口が1度だけ作って書き、次からは同じ種を読む（ほかの人が開いても変わらない）", async (env) => {
  const f = seedDb(env, [UID.t, UID.owner]);
  f.docs.set(ISLAND_DOC, {v: {island: ISL, v: 4, rolledAt: T0}, ver: 0});
  const {call} = v4Caller(env, f);
  await call("GET", "/game/v4/me", "Bearer t");
  const seed = f.docs.get(ISLAND_DOC).v.eats;
  need(env.tt.eatSeedOk4(seed), `種が書かれない（形が違う）`);
  const {call: again, clock} = v4Caller(env, f);
  clock.t = T0 + H;
  const r = await again("GET", "/game/v4/me", "Bearer owner");
  need(f.docs.get(ISLAND_DOC).v.eats === seed, "種が書き換わった");
  need(r.status === 200 && !JSON.stringify(r.body).includes(seed), "口の返事に種が出た");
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
  /* 在庫を下限の1つ下まで減らした料理は、店にも看板にも出ない（下限ちょうどなら出る）。空いた1枚を、ほかの料理で埋めない */
  const st = go.STREETS4[0];
  const target = go.castOf4(st)[0].id;
  const all = qg.QUIZ_STOCK4;
  const saved = all.slice();
  const s = quiet(env);
  const list = () => env.go.shopsOf4(s, ISL, EATS, st, T0, T0 + 3 * DAY);
  const signs = () => view(env, s).streets[0].signs.map((x) => x.dish?.id);
  const before = list();
  try {
    const mine = all.filter((q) => q.dish === target);
    const keep = (n) => {
      all.length = 0;
      all.push(...saved.filter((q) => q.dish !== target), ...mine.slice(0, n));
    };
    keep(min);
    need(same(list(), before) && before.some((e) => e.dish === target) && signs().includes(target), "下限ちょうどの料理を出さない");
    keep(min - 1);
    need(!go.servable(target) && !signs().includes(target), "下限に届かない料理の看板が出ている");
    need(same(list(), before.filter((e) => e.dish !== target)), "下限に届かない料理が店に出た・ほかの料理で埋めた");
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
const EATSIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/eats.mjs")).href);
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

add("SIM-2 店の出現の式は試算と同じ: 試算の layRound と、同じ乱数の並びで、どの通り・どのひと回りも、同じ料理が同じ所に同じ秒に出る。通りの顔ぶれ・屋台・店も試算の表と同じ（K-15・K-37）", (env) => {
  const {go, tt} = env;
  const k = KSRC.cloneK();
  need(same(CONTENT.STREETS.map((x) => x.id), go.STREETS4.map((x) => x.id)), "試算の通りが違う");
  let n = 0;
  for (const st of go.STREETS4) {
    const sim = CONTENT.STREETS.find((x) => x.id === st.id);
    const lane = {id: st.id, dishes: go.castOf4(st).map((d) => ({id: d.id, rarity: go.RARITY4[d.id], shop: go.SHOP_OF4[d.id]})),
      carts: go.CARTS4.filter((c) => c.street === st.id)};
    need(same(sim.dishes.map((d) => [d.id, d.rarity, d.shop]), lane.dishes.map((d) => [d.id, d.rarity, d.shop])), `${st.id}: 顔ぶれが試算と違う`);
    need(same(sim.carts.map((c) => [c.id, !!c.back]), lane.carts.map((c) => [c.id, !!c.back])), `${st.id}: 屋台が試算と違う`);
    for (let b = -3; b < 60; b++) {
      const mine = tt.layRound4(SIM.rng(b * 31 + 5), b, lane);
      const their = EATSIM.layRound(SIM.rng(b * 31 + 5), b, sim, k["K-15"].value, k["K-37"].value);
      need(same(mine, their), `${st.id} ${b}: ひと回りの店が試算と違う`);
      n += mine.length;
    }
  }
  need(n > 1500, "見本の前提が崩れた");
  return true;
});

add("SIM-3 入店とスタミナの式は試算と同じ: 試算の stamina() と、時刻表の店（1つの出現に1度だけ）で、乱数の並び400手の入れる・入れないと残りが一致する", (env) => {
  const k = KSRC.cloneK();
  const cost = k["K-12"].value.dine;
  const sim = {k, sta: k["K-11"].value, staT: 0, t: 0};
  const eaten = new Set();
  let s = quiet(env);
  const R = SIM.rng(31);
  let entered = 0;
  let tired = 0;
  let shut = 0;
  for (let i = 0; i < 400; i++) {
    sim.t += Math.floor(R() * 300);
    const now = T0 + sim.t * 1000;
    const c = ctx({now});
    const g = view(env, s, c);
    /* 開いていて、まだその出現で食べていない店（時刻表の答えを直に読む） */
    const open = env.go.STREETS4.flatMap((st) => env.tt.eats4(EATS, ISL, st, now, now + 1))
      .filter((e) => !eaten.has(e.id));
    const rich = SIM.stamina(sim) >= cost;
    need(g.canPay === rich, `${i} 手目: 払えるかが試算と違う`);
    const w = firstFree(g);
    need(same(freeIn(g).filter((x) => x.rarity !== "rare").map((x) => x.id), open.filter((e) => env.go.RARITY4[e.dish] !== "rare").map((e) => e.id)), `${i} 手目: 入れる店が時刻表と違う`);
    if (!w) shut += 1;
    if (w) {
      const r = act(env, s, enterBody(w), c);
      need(r.ok === rich, `${i} 手目: 入れるかが試算と違う（実装 ${r.ok}・${r.why} / 試算 ${rich}）`);
      if (r.ok) {
        eaten.add(w.id);
        s = act(env, answerAll(env, r.s, c, "none"), {type: "gourmet.finish"}, c).s;
        entered += 1;
        sim.sta = SIM.stamina(sim) - cost;
        sim.staT = sim.t;
      } else {
        tired += 1;
      }
    }
    need(env.st.staminaNow(s, now) === Math.floor(SIM.stamina(sim) + 1e-9),
      `${i} 手目: 残りのスタミナが試算と違う（実装 ${env.st.staminaNow(s, now)} / 試算 ${SIM.stamina(sim)}）`);
  }
  need(entered > 20 && tired > 5 && shut > 50, `見本の前提が崩れた（入れた ${entered}・断った ${tired}・静か ${shut}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "gm-street": {why: "ブカレストの料理を、どの飲食店街にも入れない（3つ目の通りから普通の店が消える）",
    patches: B("game/v4/streets", "cities: [\"ソフィア\", \"ブカレスト\"]", "cities: [\"ソフィア\"]"),
    red: ["GM-1", "GM-13", "GM-4", "SIM-2"]},
  "gm-swap": {why: "レシピを持っていない料理の店を、持っている料理の店に差し替える（オーナーの指摘。野鳥 A を撮れない人の前に、E が代わりに来る）",
    patches: B("game/v4/gourmet", "const list = (0, timetable_1.eats4)(seed, island, st, from - back, to).map((e) => (Object.assign(Object.assign({}, e), {",
      "const list = (0, timetable_1.eats4)(seed, island, st, from - back, to).map((e) => (Object.assign(Object.assign(Object.assign({}, e), (() => { const mine = (0, streets_1.castOf4)(st).filter((d) => (0, exports.owns4)(s, d.id)); return (0, exports.owns4)(s, e.dish) || !mine.length ? {} : { dish: mine[0].id }; })()), {"),
    red: ["GM-14", "GM-2", "GM-6"]},
  "gm-hide": {why: "レシピを持っていない料理の店を、その人には出さない",
    patches: B("game/v4/gourmet", ".filter((e) => Number(e.closeAt) > from &&", ".filter((e) => (0, exports.owns4)(s, e.dish) && Number(e.closeAt) > from &&"),
    red: ["GM-13", "GM-14", "GM-16", "GM-19", "GM-2", "GM-6"]},
  "gm-seed": {why: "種が読めないとき、決まった並びの時刻表を出す",
    patches: B("game/v4/timetable", "if (!(0, exports.eatSeedOk4)(seed))\n        return [];", "if (!(0, exports.eatSeedOk4)(seed))\n        seed = \"0\";"),
    red: ["GM-15", "GM-3"]},
  "gm-always": {why: "通りにいつも1軒、閉まらない店を置く（常に開いている席が戻る）",
    patches: B("game/v4/gourmet", "if (first && first.street === st.id)", "list.push({ id: `always:${st.id}`, street: st.id, dish: (0, streets_1.castOf4)(st)[0].id, at: `cart:${st.id}`, openAt: 0, closeAt: null, ate: false });\n    if (first && first.street === st.id)"),
    red: ["GM-12", "GM-13", "GM-15", "GM-16", "GM-17", "GM-18", "GM-2", "GM-4", "GM-5", "GM-6", "QZ-7", "SIM-3"]},
  "gm-round": {why: "ひと回りの札を、料理ごとに配らず、希少度の1品目だけで埋める",
    patches: B("game/v4/timetable", "Array.from({ length: each + ((((i + b) % n) + n) % n < more ? 1 : 0) }, () => d)", "Array.from({ length: each + ((((i + b) % n) + n) % n < more ? 1 : 0) }, () => ds[0])"),
    red: ["GM-10", "GM-11", "GM-12", "GM-13", "GM-18", "GM-19", "GM-4", "GM-5", "GM-6", "GM-7", "GM-8", "GM-9", "QZ-12", "QZ-2", "QZ-3", "QZ-4", "QZ-5", "QZ-8", "QZ-9", "SIM-2"]},
  "gm-again": {why: "食べた出現を控えない（同じ1軒に、店じまいまで何度でも入れる）",
    patches: B("game/v4/gourmet", "if (src)\n            eatUp(s, island, [src], now);", ""),
    red: ["GM-12", "GM-16", "GM-5", "SIM-3"]},
  "gm-anystreet": {why: "画面が言う通りと違う通りの店にも入れる（ほかの通りに居るのに、画面の切り替えで入れる）",
    patches: B("game/v4/gourmet", "const open = openNow4(s, island, seed, street, now, true);", "const open = (0, streets_1.streetsOf4)(island).flatMap((x) => openNow4(s, island, seed, x, now, true));"),
    red: ["GM-13", "GM-6"]},
  "gm-norecipe": {why: "レシピを持っていない料理の店にも入れる",
    patches: B("game/v4/gourmet", "if (!(0, exports.owns4)(s, e.dish))\n            return { why: \"no-recipe\" };", ""),
    red: ["GM-14", "GM-16", "GM-19", "GM-6"]},
  "gm-shut": {why: "店じまいした店にも、ずっと入れる",
    patches: B("game/v4/gourmet", "const holdMs4 = () => ", "const holdMs4 = () => 60 * "),
    red: ["GM-13", "GM-16", "GM-18", "GM-6"]},
  "gm-peekpay": {why: "のぞいただけで、店が閉まる",
    patches: B("game/v4/gourmet", "const first = !(0, exports.met4)(s, d.id);", "const first = !(0, exports.met4)(s, d.id); eatUp(s, island, [e], now);"),
    red: ["GM-13"]},
  "gm-sign": {why: "看板の面を、レシピを持っているかで変えない",
    patches: B("game/v4/gourmet", "const face = faceOf(s, d.id);", "const face = (0, exports.met4)(s, d.id) ? \"met\" : \"new\";"),
    red: ["GM-14", "GM-19", "QZ-7"]},
  "gm-first": {why: "はじめの1軒を、章の手順でなくレシピの有無で開く",
    patches: B("game/v4/gourmet", "if (!step || (0, level_1.mediaOf4)(s, step.ev) !== \"gourmet\")\n        return null;", ""),
    red: ["GM-12", "GM-13", "GM-15", "GM-2", "GM-4", "GM-5", "GM-6", "SIM-3"]},
  "gm-callpick": {why: "なに食べよで、その人が入れる店を選んで早める（どの店が来るかが、レシピで変わる）",
    patches: B("game/v4/gourmet", "const next = coming[0];", "const next = coming.find((e) => (0, exports.owns4)(s, e.dish) && e.dish !== \"bakery\") || coming.find((e) => (0, exports.owns4)(s, e.dish));"),
    red: ["GM-16"]},
  "gm-stay": {why: "珍しい店が、習熟度の高い人を長く待たない",
    patches: B("game/v4/gourmet", "if (rarity !== \"rare\")\n        return 0;", "return 0;"),
    red: ["GM-17"]},
  "gm-old": {why: "前の画面の形（料理・席の番号）で入る頼みを受けない",
    patches: B("game/v4/gourmet", "const mine = open.filter((e) => (0, exports.owns4)(s, e.dish));", "const mine = [];"),
    red: ["GM-18"]},
  "gm-ahead": {why: "匂わせる範囲より先の店まで返す（いつ・どこに出るかを、先に全部読める）",
    patches: B("game/v4/gourmet", "const ahead = (0, exports.aheadMs4)() + k_gen_1.K[\"K-15\"].litSec * SEC;\n    const streets", "const ahead = 3 * 3600 * SEC;\n    const streets"),
    red: ["GM-19"]},
  "gm-reseed": {why: "時刻表の種を、読むたびに作り直す",
    patches: B("game/v4/serve", "(0, timetable_1.eatSeedOk4)(raw.eats) ? raw.eats : undefined", "false ? raw.eats : undefined"),
    red: ["GM-19", "GM-20"]},
  "gm-fee": {why: "入店でコインを取る",
    patches: B("game/v4/gourmet", "const easy = (0, exports.firstMeal4)(s);", "s.coins -= 10; const easy = (0, exports.firstMeal4)(s);"),
    red: ["GM-5"]},
  "gm-redraw": {why: "続きから戻ると、1回を作り直す（出題を引き直す）",
    patches: B("game/v4/gourmet", "return (0, stamina_1.beginPaid)(s, \"gourmet\", \"dine\", now, () => {",
      "(0, play_1.endPlay)(s, \"gourmet\"); return (0, stamina_1.beginPaid)(s, \"gourmet\", \"dine\", now, () => {"),
    red: ["GM-12"]},
  "gm-paytwice": {why: "続きから戻るたびにスタミナを払う",
    patches: B("game/v4/stamina", "return (0, play_1.beginPlay)(s, slot, now, () => {",
      "if (s.play && s.play[slot]) payStamina(s, act, now); return (0, play_1.beginPlay)(s, slot, now, () => {"),
    red: ["GM-12"]},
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
    patches: B("game/v4/gourmet", "(0, play_1.endPlay)(s, \"gourmet\");", ""),
    red: ["GM-5", "GM-7", "GM-9", "GM-10", "GM-12", "QZ-5", "QZ-12", "SIM-3"]},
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
    patches: B("game/v4/streets", "return q.src.length > 0 && q.src.every((x) => !!x.file && !!x.sec) &&", "return true &&"),
    red: ["QZ-6"]},
  "qz-minstock": {why: "在庫が K-36 の下限に届かない料理も店に出す",
    patches: B("game/v4/streets", "return stockOf4(dish, stock).length >= k_gen_1.K[\"K-36\"].minStock;",
      "return stockOf4(dish, stock).length >= 1;"),
    red: ["QZ-7", "QZ-8"]},
  "qz-gone": {why: "判定のときに在庫を引き直す（外した問いのある1回を終えられない）",
    patches: B("game/v4/gourmet", "const q = planOf({ plan }).qs[j];\n        if (!q)\n            return null;",
      "const q = planOf({ plan }).qs[j];\n        if (!q || !quiz_gen_1.QUIZ_STOCK4.some((x) => x.id === q.qid))\n            return null;"),
    red: ["QZ-8"]},
  "qz-leak": {why: "いまの問いの選択肢を、正しい項目の印つきで返す",
    patches: B("game/v4/gourmet", "opts: q.opts.map((o) => o.t),", "opts: q.opts,"),
    red: ["QZ-9"]},
  "sim-lay": {why: "店の間の空けかたを、試算と違える",
    patches: B("game/v4/timetable", "if (x.at === at)", "if (false)"),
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
