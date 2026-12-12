/**
 * **島のくらし Ver.4 のクッキングが、仕様（`docs/island-game-v4.md` 11章・18章・7章 V-D03-6・
 * 19章 V-B07・23章 V-X08）どおりか。**（段5。#1766）
 *
 *     node functions/selftest/game_v4_cook_selftest.mjs
 *     BREAK=jd-k29 node functions/selftest/game_v4_cook_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **判定と星の式は、数値の試算（`tools/game/v4sim/`）と試作（`site/components/game/v4/cook.ts`）の
 * 両方と突き合わせる**（SIM・PROTO。式が違うと、試算の制約が通っても・試作で触った手触りでも、本番で崩れるため）。
 *
 * 足（確かめ）は条ごと。名前の頭は 調理 CK・判定と星 JD・続きから RS・レシピ屋 RC・食べる EAT・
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
const W1 = {island: ISL, landmarks: 1};
/** いまの表の最初のレシピ（はじめの配りもの）と、段1のもう1品 */
const STARTER = "hottarakashi-bread";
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
const SECOND = "raisin-walnut-bread";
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
/** 出来 → 星（K-30。この見張りが組む） */
function starOf(K, perfect, ok, n) {
  const score = (2 * perfect + ok) / (2 * n);
  let star = 0;
  K["K-30"].starAt.forEach((at, i) => {
    if (score >= at) star = i + 1;
  });
  return star;
}
/** 料理の持ち物の鍵（V-E01-6。この見張りが組む） */
const dk = (dish, star) => `d:${dish}:${star}`;

/**
 * クッキングが開いた人の書類（持ち物・レシピ・習熟度・コインを決めて渡す。デイリーは空）。
 * @param {object} env 一式
 * @param {object} o 決めるもの
 * @return {object} 書類（読み出しのあと）
 */
function cook(env, {xp = 0, bag = {}, coins = 1000, recipes = [STARTER], c = ctx()} = {}) {
  const s = env.en.fresh4(c.uid, c.now, c.world.island);
  s.residentXp = OPEN_XP;
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.xp = {...s.xp, cook: xp};
  s.bag = {...bag};
  s.bagAt = Object.fromEntries(Object.keys(bag).map((k) => [k, c.now]));
  s.coins = coins;
  s.recipes = [...recipes];
  return me(env, s, c);
}

/** 1皿ぶんの材料を n 皿ぶん */
function stock(env, id, n) {
  const r = env.cook.recipe4(id);
  return Object.fromEntries(Object.entries(r.uses).map(([f, k]) => [`m:${f}`, k * n]));
}

/**
 * 1回を遊ぶ。`taps[j]` は j 番目の合図の押し方: 数（合図の時刻からの差 ms）か、`null`（押さずに過ぎた）。
 * 合図ごとに `cook.show` → `cook.step` を送り、最後に `cook.end` を送る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} body 始める本文
 * @param {Array<number | null>} taps 押し方
 * @param {object} c 文脈
 * @return {object} `{start, s, before, play, end}`
 */
function play(env, s, body, taps, c = ctx()) {
  const start = act(env, s, {type: "cook.start", ...body}, c);
  need(start.ok, `始められない（${start.why}）`);
  let cur = start.s;
  let p = start.got.cook.play;
  let now = c.now;
  for (const tap of taps) {
    if (p.done) break;
    const i = p.next.i;
    const sh = act(env, cur, {type: "cook.show", i}, {...c, now});
    need(sh.ok, `合図 ${i} を出せない（${sh.why}）`);
    now += 100;
    const t = tap === null ? null : p.next.at + tap;
    const r = act(env, sh.s, {type: "cook.step", i, t}, {...c, now});
    need(r.ok, `合図 ${i} を送れない（${r.why}）`);
    cur = r.s;
    p = r.got.cook.play;
  }
  const end = act(env, cur, {type: "cook.end"}, {...c, now});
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

add("CK-1 始めると材料が皿数ぶん減り、取り消しは無い。スタミナを使わず、スタミナ 0 でも作れる。材料が足りなければ何も書かない（V-C03-1・V-C03-11・V-D03-2・V-D03-3）", (env) => {
  const s0 = cook(env, {bag: {"m:flour": 9}});
  s0.stamina = {v: 0, at: T0};
  const r = act(env, s0, {type: "cook.start", recipe: STARTER});
  need(r.ok && !r.got.cook.resumed, `始められない（${r.why}）`);
  need(r.s.bag["m:flour"] === 7, `材料が1皿ぶん（2）減らない（${r.s.bag["m:flour"]}）`);
  need(same(r.s.play.cook.paid, {items: {"m:flour": 2}}), "使った材料を1回に控えない");
  need(env.st.staminaNow(r.s, T0) === 0 && r.s.stamina.v === 0, "調理でスタミナが動いた");
  need(!Object.keys(env.reg.ops).some((t) => /^cook\.(cancel|undo|abort|quit)/.test(t)), "調理を取り消す操作がある");
  const decl = env.part.cookPart.ops.filter((o) => o.stamina).map((o) => `${o.type}:${o.stamina}`);
  need(same(decl, ["dish.eat:eat"]), `スタミナに触ると書いた操作が、食べる1つでない: ${decl.join(",")}`);
  const poor = cook(env, {bag: {"m:flour": 1}});
  const no = act(env, poor, {type: "cook.start", recipe: STARTER});
  need(!no.ok && no.why === "no-material" && !no.write && same(no.s.bag, poor.bag) && !no.s.play?.cook,
    `材料が足りないのに始めた・書いた（${no.why}）`);
  const nr = act(env, s0, {type: "cook.start", recipe: "biryani"});
  need(!nr.ok && nr.why === "no-recipe" && !nr.write, `持っていないレシピで始めた（${nr.why}）`);
  return true;
});

add("CK-2 皿数は開いたコンロの数まで（K-31）で本人が選び、材料は皿数ぶん使い、できた皿は全部同じ星（V-C03-8）", (env) => {
  const K = env.K;
  const s0 = cook(env, {bag: {"m:flour": 20}});
  need(env.cook.stovesOpen(W1) === K["K-31"].tiers[0], "はじめのコンロの数が K-31 の最初の段でない");
  const w1 = act(env, s0, {type: "cook.start", recipe: STARTER, plates: 2});
  need(!w1.ok && w1.why === "stove" && !w1.write, `コンロより多い皿数で始めた（${w1.why}）`);
  const c3 = ctx({world: {...W1, stoves: 3}});
  const v = view(env, s0, c3);
  need(v.stoves === 3 && v.recipes[0].can === 3, `画面の作れる皿数がコンロの数と材料から決まらない（${v.recipes[0].can}）`);
  const p = play(env, s0, {recipe: STARTER, plates: 3}, [0, 0, 0], c3);
  const star = p.end.got.cooked.star;
  need(p.end.ok && p.end.got.cooked.plates === 3 && p.s.bag[dk(STARTER, star)] === 3,
    `3皿でできた皿が3つにならない（${JSON.stringify(p.s.bag)}）`);
  need(p.s.bag["m:flour"] === 20 - 6, `材料が皿数ぶん（6）減らない（${p.s.bag["m:flour"]}）`);
  need(Object.keys(p.s.bag).filter((k) => k.startsWith("d:")).length === 1, "皿ごとに星が分かれた");
  const max = Math.max(...K["K-31"].tiers);
  need(env.en.parseAct4({type: "cook.start", op: newOp(), recipe: STARTER, plates: max + 1}, env.reg) === null &&
    env.en.parseAct4({type: "cook.start", op: newOp(), recipe: STARTER, plates: 0}, env.reg) === null,
  "K-31 の外の皿数を受けた");
  return true;
});

/* ---------------- 判定と星（11章・18章） ---------------- */

add("JD-1 合図は1つずつサーバーが判定する: 押した時刻と合図の時刻の差を K-28 の幅で、ちょうど・間に合った・逃した。画面が送る判定・星は読まない（V-C03-3・V-X08-1）", (env) => {
  const w = env.K["K-28"].windowMs;
  const cases = [[0, "perfect"], [w.perfect, "perfect"], [-w.perfect, "perfect"], [w.perfect + 1, "ok"],
    [-(w.perfect + 1), "ok"], [w.ok, "ok"], [-w.ok, "ok"], [w.ok + 1, "miss"], [-(w.ok + 1), "miss"]];
  for (const [dt, want] of cases) {
    const s0 = cook(env, {bag: {"m:flour": 2}});
    const a = act(env, s0, {type: "cook.start", recipe: STARTER});
    const at = a.got.cook.play.next.at;
    const b = act(env, a.s, {type: "cook.show", i: 0});
    const r = act(env, b.s, {type: "cook.step", i: 0, t: at + dt, judge: "perfect", grade: "perfect", star: 5});
    need(r.ok && r.got.cook.step.judge === want, `差 ${dt}ms が ${want} にならない（${r.got?.cook?.step?.judge ?? r.why}）`);
    need(same(r.s.play.cook.steps[0].input, {t: at + dt}), "入力の外（画面の判定など）を書類に残した");
  }
  /* 全部「間に合った」の端で押し、終えるときに星5 を名乗っても、星は出来から決まる */
  const p = play(env, cook(env, {bag: {"m:flour": 2}}), {recipe: STARTER}, [w.ok, w.ok, -w.ok]);
  const want = starOf(env.K, 0, 3, 3);
  need(p.end.ok && p.end.got.cooked.star === want, `星が出来から決まらない（${p.end.got.cooked.star}／${want}）`);
  return true;
});

add("JD-2 判定の幅はクッキングの習熟度で広がる（K-28 の widenPerLevel）。幅は始めたときの習熟度で決まり、画面には出す合図の幅だけを返す（V-C03-3・16章）", (env) => {
  const k = env.K["K-28"];
  for (const lv of [1, 3, 6, 10]) {
    const f = 1 + k.widenPerLevel * (lv - 1);
    const okW = k.windowMs.ok * f;
    const pfW = k.windowMs.perfect * f;
    for (const [dt, want] of [[Math.floor(pfW), "perfect"], [Math.floor(okW), "ok"], [Math.floor(okW) + 1, "miss"]]) {
      const s0 = cook(env, {xp: xpOf(env.K, lv), bag: {"m:flour": 2}});
      const a = act(env, s0, {type: "cook.start", recipe: STARTER});
      const nx = a.got.cook.play.next;
      need(a.got.cook.play.lv === lv && Math.abs(nx.win.ok - okW) < 1e-9 && Math.abs(nx.win.perfect - pfW) < 1e-9,
        `Lv${lv}: 返した幅が K-28 から組んだ幅と違う（${JSON.stringify(nx.win)}）`);
      const b = act(env, a.s, {type: "cook.show", i: 0});
      const r = act(env, b.s, {type: "cook.step", i: 0, t: nx.at + dt});
      need(r.ok && r.got.cook.step.judge === want, `Lv${lv}: 差 ${dt}ms が ${want} にならない（${r.got?.cook?.step?.judge}）`);
    }
  }
  /* 途中で習熟度が上がっても、始めたときの幅のまま */
  const s0 = cook(env, {xp: 0, bag: {"m:flour": 2}});
  const a = act(env, s0, {type: "cook.start", recipe: STARTER});
  const up = structuredClone(a.s);
  up.xp.cook = xpOf(env.K, 10);
  const b = act(env, up, {type: "cook.show", i: 0});
  const r = act(env, b.s, {type: "cook.step", i: 0, t: a.got.cook.play.next.at + k.windowMs.ok + 1});
  need(r.ok && r.got.cook.step.judge === "miss", "途中で上がった習熟度で幅を広げた");
  return true;
});

add("JD-3 逃した合図が K-29 に届いたら失敗: そのあとの合図は出さず、材料は戻らず、料理も経験値も無く、失敗の記録を1度だけ残す。1つ少なければ成功（V-C03-4）", (env) => {
  const K = env.K;
  const k29 = K["K-29"];
  const n = K["K-27"].signalsByTier[0];
  need(k29 >= 1 && k29 <= n, "見本の前提（K-29 が段1の合図の数以下）が崩れた");
  const almost = Array.from({length: n}, (_, j) => (j < k29 - 1 ? null : 0));
  const ok = play(env, cook(env, {bag: {"m:flour": 2}}), {recipe: STARTER}, almost);
  need(ok.end.ok && !ok.end.got.cooked.failed && ok.end.got.cooked.star >= 1,
    `逃した数が K-29 より1つ少ないのに失敗にした（${JSON.stringify(ok.end.got?.cooked)}）`);
  const s0 = cook(env, {bag: {"m:flour": 2}});
  const fl = play(env, s0, {recipe: STARTER}, Array(n).fill(null));
  need(fl.play.failed && fl.play.done && fl.play.next === null && fl.play.steps.length === k29,
    `K-29 に届いたあとも合図を出した（${fl.play.steps.length} 個）`);
  const more = act(env, fl.before, {type: "cook.show", i: k29});
  need(!more.ok && more.why === "bad-request", "失敗に届いたあとの合図を出せた");
  const got = fl.end.got.cooked;
  need(fl.end.ok && got.failed && got.star === null && got.xp === 0 && got.miss === k29, `失敗にならない（${JSON.stringify(got)}）`);
  need(!Object.keys(fl.s.bag).some((key) => key.startsWith("d:")) && (fl.s.bag["m:flour"] ?? 0) === 0,
    "失敗で料理ができた・材料が戻った");
  need((fl.s.xp.cook ?? 0) === 0 && !fl.s.dex?.[`d:${STARTER}`] && !fl.s.cooked?.[STARTER], "失敗が経験値・図鑑・作った数になった");
  need(fl.s.fails?.[STARTER] === fl.now && !fl.s.play?.cook, "失敗の記録を残さない・1回を消さない");
  const later = ctx({now: T0 + DAY});
  const fl2 = play(env, me(env, {...fl.s, bag: {"m:flour": 2}, bagAt: {"m:flour": T0}}, later), {recipe: STARTER},
    Array(n).fill(null), later);
  need(fl2.s.fails[STARTER] === fl.now, "2度目の失敗で、最初の失敗の記録を書き換えた");
  need(same(view(env, fl2.s, later).fails, [{dish: STARTER, at: fl.now}]), "画面に失敗の記録を返さない");
  return true;
});

add("JD-4 星は出来（K-30）の段で決まり、クッキングの習熟度の星の上限（K-52）で頭打ちになる（V-C03-5・V-E01-4）", (env) => {
  const K = env.K;
  const w = K["K-28"].windowMs;
  const n = K["K-27"].signalsByTier[0];
  for (const lv of [1, 3, 4, 5, 6, 10]) {
    const p = play(env, cook(env, {xp: xpOf(K, lv), bag: {"m:flour": 2}}), {recipe: STARTER}, Array(n).fill(0));
    const want = Math.min(starOf(K, n, 0, n), capOf(K, lv));
    need(p.end.got.cooked.star === want && p.play.cap === capOf(K, lv),
      `Lv${lv}: 全部ちょうどの星が上限で頭打ちにならない（${p.end.got.cooked.star}／${want}）`);
  }
  const lv = 10;
  const kinds = {p: 0, o: w.ok, m: null};
  for (const pat of ["ppp", "ppo", "poo", "ooo", "ppm", "oom", "pom"]) {
    const taps = [...pat].map((ch) => kinds[ch === "p" ? "p" : ch === "o" ? "o" : "m"]);
    const p = play(env, cook(env, {xp: xpOf(K, lv), bag: {"m:flour": 2}}), {recipe: STARTER}, taps);
    const pf = [...pat].filter((ch) => ch === "p").length;
    const ok = [...pat].filter((ch) => ch === "o").length;
    const want = Math.min(starOf(K, pf, ok, n), capOf(K, lv));
    need(p.end.got.cooked.star === want, `${pat}: 星が K-30 の段と違う（${p.end.got.cooked.star}／${want}）`);
  }
  return true;
});

add("JD-5 成功した調理ごとに経験値（K-32。星が高いほど多い）と、初めての料理に上乗せ（K-55）。図鑑・最高品質・作った回数を付け、皿数では増やさない（V-C03-10・V-E01-3）", (env) => {
  const K = env.K;
  const w = K["K-28"].windowMs;
  const c2 = ctx({world: {...W1, stoves: 2}});
  const s0 = cook(env, {bag: {"m:flour": 6}, c: c2});
  const a = play(env, s0, {recipe: STARTER}, [0, 0, 0], c2);
  const star1 = Math.min(starOf(K, 3, 0, 3), capOf(K, 1));
  const xp1 = K["K-32"].base + K["K-32"].perStar * (star1 - 1) + K["K-55"];
  need(a.end.got.cooked.xp === xp1 && a.s.xp.cook === xp1 && a.end.got.cooked.first, `初めての経験値が K-32 + K-55 でない（${a.s.xp.cook}／${xp1}）`);
  need(a.s.dex[`d:${STARTER}`] === a.now && a.s.best[`d:${STARTER}`] === star1 && a.s.cooked[STARTER] === 1,
    "図鑑・最高品質・作った回数を付けない");
  const c2b = ctx({world: c2.world, now: T0 + H});
  const b = play(env, me(env, a.s, c2b), {recipe: STARTER, plates: 2}, [w.ok, w.ok, w.ok], c2b);
  const star2 = Math.min(starOf(K, 0, 3, 3), capOf(K, 1));
  const xp2 = K["K-32"].base + K["K-32"].perStar * (star2 - 1);
  need(star2 < star1 && b.end.got.cooked.xp === xp2 && b.s.xp.cook === xp1 + xp2 && !b.end.got.cooked.first,
    `2度目の経験値が K-32 だけでない・皿数で増えた（${b.s.xp.cook - xp1}／${xp2}）`);
  need(b.s.dex[`d:${STARTER}`] === a.now && b.s.best[`d:${STARTER}`] === star1 && b.s.cooked[STARTER] === 2,
    "最高品質が下がった・図鑑の初めての時刻を書き換えた・作った回数が1回ずつでない");
  return true;
});

add("JD-6 合図の数と長さはレシピの難しさで決まり（K-27）、どの料理も同じ操作。並びは始めたときに種で決まり、まだ出していない合図の時刻と種は画面に返さない（V-C03-2・V-C03-6・表1-7）", (env) => {
  const K = env.K;
  const k27 = K["K-27"];
  need(same(env.part.cookPart.ops.map((o) => o.type),
    ["cook.start", "cook.show", "cook.step", "cook.end", "recipe.buy", "dish.eat", "shop.sell"]), "料理ごとの操作がある・操作が足りない");
  const all = env.cook.RECIPES4;
  need(same(all.map((r) => r.id), dishIds(env)), "レシピの表が、いまの料理の表と足した皿の並びでない");
  for (const r of all) {
    const tier = Math.min(k27.signalsByTier.length, Math.max(1, levelOf(env, r.id)));
    const s0 = cook(env, {recipes: [r.id], bag: stock(env, r.id, 1)});
    const a = act(env, s0, {type: "cook.start", recipe: r.id});
    need(a.ok, `${r.id}: 始められない（${a.why}）`);
    const n = k27.signalsByTier[tier - 1];
    const dur = (k27.baseSec + k27.secPerSignal * n) * 1000;
    const pl = a.got.cook.play;
    need(pl.n === n && pl.durMs === dur && dur <= 60_000, `${r.id}: 合図の数・長さが K-27 と違う（${pl.n}・${pl.durMs}）`);
    const at = a.s.play.cook.plan.at;
    need(at.length === n && at.every((x, j) => x > 0 && x < dur && (j === 0 || x > at[j - 1])), `${r.id}: 合図の並びが1回の中に順に収まらない`);
    let s = a.s;
    let p = pl;
    for (let i = 0; i < n; i++) {
      const shown = JSON.stringify([p, view(env, s)]);
      need(!/"(seed|plan|paid)"/.test(shown) && same(Object.keys(p.next).sort(), ["at", "i", "lead", "win"]) &&
        p.next.i === i && p.next.at === at[i], `${r.id}: 画面に種・控え・先の合図を返した（合図 ${i}）`);
      const b = act(env, s, {type: "cook.show", i});
      const st = act(env, b.s, {type: "cook.step", i, t: at[i]});
      s = st.s;
      p = st.got.cook.play;
    }
    need(p.done && p.next === null, `${r.id}: 全部押しても終えられない`);
  }
  const s0 = cook(env, {bag: {"m:flour": 4}});
  const x = act(env, s0, {type: "cook.start", recipe: STARTER}, ctx({seed: 11}));
  const y = act(env, s0, {type: "cook.start", recipe: STARTER}, ctx({seed: 11}));
  const z = act(env, s0, {type: "cook.start", recipe: STARTER}, ctx({seed: 12}));
  need(same(x.s.play.cook.plan.at, y.s.play.cook.plan.at) && !same(x.s.play.cook.plan.at, z.s.play.cook.plan.at),
    "合図の並びが種で決まらない");
  return true;
});

/* ---------------- 続きから（V-X08-4） ---------------- */

add("RS-1 途中で離れて戻っても、判定の済んだ合図を引き直さず、合図の並びも変えず、材料を重ねて使わない。K-63 の始めた回数にも数えない（V-X08-4・V-C03-11）", (env) => {
  const w = env.K["K-28"].windowMs;
  const s0 = cook(env, {bag: {"m:flour": 9}});
  const a = act(env, s0, {type: "cook.start", recipe: STARTER});
  const plan = structuredClone(a.s.play.cook.plan);
  const at = plan.at;
  const b = act(env, a.s, {type: "cook.show", i: 0});
  const r0 = act(env, b.s, {type: "cook.step", i: 0, t: at[0] + w.ok});
  need(r0.got.cook.step.judge === "ok", "見本の前提（間に合った）が崩れた");
  const c2 = ctx({now: T0 + 2 * H, seed: 999});
  const back = act(env, me(env, r0.s, c2), {type: "cook.start", recipe: STARTER}, c2);
  need(back.ok && back.got.cook.resumed && back.s.play.cook.id === a.s.play.cook.id, `続きから戻らない（${back.why}）`);
  need(same(back.s.play.cook.plan, plan), "戻ったら合図の並びを引き直した");
  need(back.s.bag["m:flour"] === 7 && same(back.s.playDay, a.s.playDay), "戻ったら材料を重ねて使った・始めた回数に数えた");
  need(same(back.got.cook.play.steps, [{i: 0, judge: "ok"}]), "判定の済んだ合図を保たない");
  const again = act(env, back.s, {type: "cook.step", i: 0, t: at[0]}, c2);
  need(again.ok && again.got.cook.already && again.got.cook.step.judge === "ok" && again.s.play.cook.steps[0].judge === "ok",
    "判定の済んだ合図を、送り直しで引き直した");
  const other = act(env, again.s, {type: "cook.start", recipe: STARTER, plates: 1}, c2);
  need(other.got.cook.resumed && other.s.play.cook.id === a.s.play.cook.id && other.s.bag["m:flour"] === 7,
    "終える前に、同じ趣味の次の1回を始めた");
  return true;
});

add("RS-2 合図が出ていたあいだに離れて戻ると、その合図は逃した扱い。まだ出していない合図は、戻ってから出す（離れているあいだ時間を進めない）（V-X08-4）", (env) => {
  const s0 = cook(env, {bag: {"m:flour": 2}});
  const a = act(env, s0, {type: "cook.start", recipe: STARTER});
  const at = a.s.play.cook.plan.at;
  const win = a.s.play.cook.plan.win;
  const b = act(env, a.s, {type: "cook.show", i: 0});
  const r0 = act(env, b.s, {type: "cook.step", i: 0, t: at[0]});
  /* 合図1を出したまま離れ、締め切りの前に開き直す */
  const shown = act(env, r0.s, {type: "cook.show", i: 1});
  const c1 = ctx({now: T0 + 1000});
  const back = act(env, me(env, shown.s, c1), {type: "cook.start"}, c1);
  const p = back.got.cook.play;
  need(back.ok && same(p.steps, [{i: 0, judge: "perfect"}, {i: 1, judge: "miss"}]), `出ていた合図を逃した扱いにしない（${JSON.stringify(p.steps)}）`);
  need(p.next.i === 2 && !p.shown && p.clock === at[1] + win.ok, `続きの時計が、逃した合図の幅の終わりでない（${p.clock}）`);
  /* 合図1を出さずに3時間離れる: 時間を進めず、合図1から出す */
  const c3 = ctx({now: T0 + 3 * H});
  const idle = act(env, me(env, r0.s, c3), {type: "cook.start"}, c3);
  const q = idle.got.cook.play;
  need(idle.ok && same(q.steps, [{i: 0, judge: "perfect"}]) && q.next.i === 1 && !q.shown && q.clock === at[0],
    `まだ出していない合図を、離れているあいだに逃した扱いにした（${JSON.stringify(q.steps)}）`);
  return true;
});

add("RS-3 出した合図の締め切り（出した時刻 + 押すまで + 間に合った幅 + 通信の幅）を過ぎたら、次の呼び出しの頭で逃した扱いにする。締め切りまでは待つ（VM-10）", (env) => {
  const s0 = cook(env, {bag: {"m:flour": 2}});
  const a = act(env, s0, {type: "cook.start", recipe: STARTER});
  const plan = a.s.play.cook.plan;
  const b = act(env, a.s, {type: "cook.show", i: 0});
  need(b.s.play.cook.shownAt === T0, "出した時刻をサーバーの時計で控えない");
  const due = T0 + plan.lead + plan.win.ok + env.cook.COOK_PROTO.netMs;
  const onDue = me(env, b.s, ctx({now: due}));
  need(onDue.play.cook.steps.length === 0 && onDue.play.cook.shownAt === T0, "締め切りの前に逃した扱いにした");
  const after = me(env, b.s, ctx({now: due + 1}));
  need(same(after.play.cook.steps.map((x) => x.judge), ["miss"]) && after.play.cook.shownAt === null,
    "締め切りを過ぎた合図を逃した扱いにしない");
  const late = act(env, b.s, {type: "cook.step", i: 0, t: plan.at[0]}, ctx({now: due + 1}));
  need(late.ok && late.got.cook.already && late.got.cook.step.judge === "miss", "締め切りのあとに届いた「ちょうど」を通した");
  return true;
});

add("RS-4 押した時刻の言い分には限りを置く: 出していない合図は押せず、順番を飛ばせず、見える前・前に押した時刻より前の時刻は断る。出し直しで締め切りを延ばせない（V-X08-2）", (env) => {
  const s0 = cook(env, {bag: {"m:flour": 2}});
  const a = act(env, s0, {type: "cook.start", recipe: STARTER});
  const plan = a.s.play.cook.plan;
  const at = plan.at;
  const unseen = act(env, a.s, {type: "cook.step", i: 0, t: at[0]});
  need(!unseen.ok && unseen.why === "bad-request" && !unseen.write, `出していない合図を押せた（${unseen.why}）`);
  const skip = act(env, a.s, {type: "cook.show", i: 1});
  need(!skip.ok && skip.why === "bad-request", "順番を飛ばして合図を出せた");
  const b = act(env, a.s, {type: "cook.show", i: 0});
  const early = act(env, b.s, {type: "cook.step", i: 0, t: at[0] - plan.lead - 1});
  need(!early.ok && early.why === "bad-request", "合図が見える前の時刻を受けた");
  const jump = act(env, b.s, {type: "cook.step", i: 1, t: at[1]});
  need(!jump.ok && jump.why === "bad-request", "順番を飛ばして押せた");
  const r0 = act(env, b.s, {type: "cook.step", i: 0, t: at[0] + 100});
  const c1 = act(env, r0.s, {type: "cook.show", i: 1});
  const back = act(env, c1.s, {type: "cook.step", i: 1, t: at[0] + 99});
  need(!back.ok && back.why === "bad-request", "前に押した時刻より前の時刻を受けた");
  const re = act(env, c1.s, {type: "cook.show", i: 1}, ctx({now: T0 + 4000}));
  need(re.s.play.cook.shownAt === T0, "出し直しで、出した時刻（締め切り）を延ばした");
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
    const want = dishIds(env).filter((id) => id !== STARTER && tierOf(id) <= lv);
    need(same(shelf.map((x) => x.id).sort(), [...want].sort()), `Lv${lv}: 並ぶレシピが違う（${shelf.map((x) => x.id)}）`);
    need(shelf.every((x) => x.price === K["K-33"].byTier[tierOf(x.id) - 1]), `Lv${lv}: 値段が K-33 でない`);
    need(shelf.length >= prev, `Lv${lv}: 習熟度が上がって並ぶ幅が狭くなった`);
    prev = shelf.length;
  }
  const s = cook(env, {coins: 1000});
  const price = K["K-33"].byTier[tierOf(SECOND) - 1];
  const r = act(env, s, {type: "recipe.buy", recipe: SECOND});
  need(r.ok && r.s.coins === 1000 - price && r.s.recipes.includes(SECOND), `買えない・コインが K-33 だけ減らない（${r.why}）`);
  need(!view(env, r.s).shelf.some((x) => x.id === SECOND), "買ったレシピがまだ並ぶ");
  const own = act(env, r.s, {type: "recipe.buy", recipe: SECOND});
  need(!own.ok && own.why === "owned", "持っているレシピを買えた");
  const hi = env.rules.GAME_RECIPES.find((x) => tierOf(x.slug) > 1).slug;
  const ny = act(env, s, {type: "recipe.buy", recipe: hi});
  need(!ny.ok && ny.why === "not-yet" && !ny.write, `習熟度より難しいレシピを買えた（${ny.why}）`);
  const poor = cook(env, {coins: price - 1});
  const pc = act(env, poor, {type: "recipe.buy", recipe: SECOND});
  need(!pc.ok && pc.why === "coins" && pc.s.coins === price - 1 && !pc.write, "コインが足りないのに買えた・書いた");
  return true;
});

/* ---------------- 食べる（V-D03-6） ---------------- */

add("EAT-1 料理を食べると K-14（材料の数 × 星の倍率）だけ戻り、1皿減る。上限のときは断って料理を減らさない。食材は食べられない（V-D03-6・V-C03-9）", (env) => {
  const K = env.K;
  const e = K["K-14"];
  const star = 3;
  const s0 = cook(env, {bag: {[dk(STARTER, star)]: 2}});
  s0.stamina = {v: 10, at: T0};
  const r = act(env, s0, {type: "dish.eat", key: dk(STARTER, star)});
  const gain = e.perIngredient * 2 * e.starMult[star - 1];
  need(r.ok && Math.abs(r.got.ate.gain - gain) < 1e-9 && env.st.staminaNow(r.s, T0) === Math.floor(10 + gain),
    `戻りが K-14 と違う（${r.got?.ate?.gain}／${gain}）`);
  need(r.s.bag[dk(STARTER, star)] === 1, "食べても料理が減らない");
  const full = cook(env, {bag: {[dk(STARTER, star)]: 1}});
  /* 上限は島民レベルで増える（K-11 ＋ K-74）ので、その人の上限で満タンにしておく */
  full.stamina = {v: env.st.staminaRuleOf(full).max, at: T0};
  const f = act(env, full, {type: "dish.eat", key: dk(STARTER, star)});
  need(!f.ok && f.why === "full" && f.s.bag[dk(STARTER, star)] === 1 && !f.write, `上限で食べた・料理を減らした（${f.why}）`);
  const none = act(env, s0, {type: "dish.eat", key: dk(STARTER, 5)});
  need(!none.ok && none.why === "no-item", "持っていない料理を食べた");
  need(env.en.parseAct4({type: "dish.eat", op: newOp(), key: "m:flour"}, env.reg) === null, "食材を食べる本文を受けた");
  return true;
});

/* ---------------- 売店（V-B07） ---------------- */

add("SH-1 売店に食材・料理を売ると K-57 の買い取り値（料理は K-56 × 材料 × K-54）が入り、星ごとに分けて持つ。1日の上限（K-57）を超える売りは断り、日が替われば戻る（V-B07-1・V-B07-3・V-E01-6）", (env) => {
  const K = env.K;
  const bb = K["K-57"].buyback;
  const bag = {"m:flour": 5, "m:chicken": 2, [dk(STARTER, 1)]: 3, [dk(STARTER, 4)]: 1};
  let s = cook(env, {bag, coins: 0});
  const v = view(env, s);
  need(same(v.dishes.map((d) => d.key), [dk(STARTER, 4), dk(STARTER, 1)]), "星ごとに分けて持たない");
  const dish = (star) => Math.round(K["K-56"].factor * bb.basic * 2 * K["K-54"][star - 1]);
  const sales = [["m:flour", 5, 5 * bb.basic], ["m:chicken", 1, bb.regional], [dk(STARTER, 1), 2, 2 * dish(1)],
    [dk(STARTER, 4), 1, dish(4)]];
  let total = 0;
  for (const [key, n, coins] of sales) {
    const r = act(env, s, {type: "shop.sell", key, n});
    total += coins;
    need(r.ok && r.got.sold.coins === coins && r.s.coins === total, `${key}×${n}: 買い取り値が違う（${r.got?.sold?.coins}／${coins}）`);
    s = r.s;
  }
  need(s.bag[dk(STARTER, 1)] === 1 && !s.bag[dk(STARTER, 4)] && !s.bag["m:flour"], "売った数だけ持ち物から減らない");
  need(view(env, s).stall.coins === total, "その日の買い取りの合計を数えない");
  const over = act(env, s, {type: "shop.sell", key: dk(STARTER, 1), n: 5});
  need(!over.ok && over.why === "no-item", "持っている数より多く売れた");
  need(env.en.parseAct4({type: "shop.sell", op: newOp(), key: "m:nothing", n: 1}, env.reg) === null, "無い食材を売る本文を受けた");
  /* 1日の上限 */
  const cap = K["K-57"].buybackCapPerDay;
  const near = cook(env, {bag: {"m:flour": 10}, coins: 0});
  near.stall = {day: env.day.day4(T0), n: 0, sold: 0, coins: cap - 2 * bb.basic};
  const two = act(env, near, {type: "shop.sell", key: "m:flour", n: 3});
  need(!two.ok && two.why === "limit" && !two.write, `1日の上限を超えて買い取った（${two.why}）`);
  const fit = act(env, near, {type: "shop.sell", key: "m:flour", n: 2});
  need(fit.ok && fit.s.stall.coins === cap, "上限ちょうどまでの売りを断った");
  const next = ctx({now: T0 + DAY});
  const tmr = act(env, me(env, fit.s, next), {type: "shop.sell", key: "m:flour", n: 3}, next);
  need(tmr.ok && tmr.s.stall.coins === 3 * bb.basic, "日が替わっても上限が戻らない");
  return true;
});

add("SH-2 売店で買った食材で星5 の料理を作って売っても、コインは増えない（BAL-10 の形。V-B07-3・V-B09-3）", (env) => {
  const K = env.K;
  const sale = K["K-57"].sale.basic;
  const top = K["K-53"];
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
      const p = play(env, me(env, s, c), {recipe: r.id}, Array(8).fill(0), c);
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

add("GIFT-1 始めた人に1度だけ、最初のレシピ（拾う食材だけで作れる、いまの表の最初の1品）と、それを作れる材料（K-66）を渡す（V-B04-3）", (env) => {
  const K = env.K;
  const s = env.en.fresh4(ME, T0, ISL);
  const first = env.rules.GAME_RECIPES.find((r) => r.starter);
  need(first && first.slug === STARTER && same(s.recipes, [STARTER]), `最初のレシピを渡さない（${s.recipes}）`);
  const r = env.cook.recipe4(STARTER);
  const pick = new Set(env.ga.GATHER_FOODS.pick.map((f) => f.food));
  need(Object.keys(r.uses).every((f) => pick.has(f)), "最初のレシピに、拾う食材でないものが要る");
  const foods = Object.entries(s.bag).filter(([key]) => key.startsWith("m:"));
  const sum = foods.reduce((a, [, n]) => a + n, 0);
  need(sum === K["K-66"].pick + K["K-66"].shake, `材料の数が K-66 と違う（${sum}）`);
  need(foods.every(([key]) => r.uses[key.slice(2)]), "最初のレシピに使わない材料を渡した");
  const plates = Math.min(...Object.entries(r.uses).map(([f, n]) => Math.floor((s.bag[`m:${f}`] ?? 0) / n)));
  need(plates >= 1, "渡した材料で最初のレシピを1皿も作れない");
  need(s.coins === K["K-66"].coins, "はじめのコインが K-66 と違う");
  const again = me(env, me(env, s));
  need(same(again.bag, s.bag) && same(again.recipes, s.recipes), "読み出しのたびに配り直した");
  return true;
});

/* ---------------- 行動の数え（K-04・V-G02） ---------------- */

add("EV-1 成功した調理は cook（最初のレシピでなければ cook2 も）として数え、失敗は数えない。買う・食べる・売るも、その行動として数える（K-04）", (env) => {
  const seen = (s, ev) => s.intro?.seen?.[ev] ?? 0;
  const s0 = cook(env, {bag: {"m:flour": 6, "m:honey": 1}, recipes: [STARTER, SECOND]});
  const fl = play(env, s0, {recipe: STARTER}, [null, null, null]);
  need(seen(fl.s, "cook") === 0, "失敗した調理を cook に数えた");
  const c1 = ctx({now: T0 + H});
  const a = play(env, me(env, fl.s, c1), {recipe: STARTER}, [0, 0, 0], c1);
  need(seen(a.s, "cook") === 1 && seen(a.s, "cook2") === 0, "最初のレシピの調理を cook だけに数えない");
  const c2 = ctx({now: T0 + 2 * H});
  const b = play(env, me(env, a.s, c2), {recipe: SECOND}, [0, 0, 0], c2);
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
  const doc = cook(env, {bag: {"m:flour": 2}, c: tc});
  const f = makeDb();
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
  const st = await post({type: "cook.start", recipe: STARTER});
  const nx = st.got.cook.play.next;
  need(same(Object.keys(nx).sort(), ["at", "i", "lead", "win"]), "出す合図の外を返した");
  await post({type: "cook.show", i: 0});
  clock.t += 200;
  const step = await post({type: "cook.step", i: 0, t: nx.at + 5000, judge: "perfect", star: 5});
  need(step.got.cook.step.judge === "miss", "画面の判定を信じた");
  const m = await call("GET", "/game/v4/me", "Bearer t");
  need(m.status === 200 && same(m.body.me.cook.play.steps, [{i: 0, judge: "miss"}]) &&
    !/"(seed|plan|paid)"/.test(JSON.stringify(m.body)), "読み出しが判定を返さない・種や控えを返した");
  const saved = f.docs.get(`gameTrial/${ISL}_${UID.t}`).v;
  need(same(saved.play.cook.steps[0].input, {t: nx.at + 5000}), "書類に入力の外を残した");
  return true;
});

add("QT-1 1日の枠は始めた1回で数える: 合図を出した・押した・終えるの段の呼び出しは game4-act を使わず、game4-play（K-63 × 1回の段の呼び出しの上限）で数える。始める呼び出しは game4-act（V-X08-2・K-63）", async (env) => {
  const tc = ctx({uid: UID.t});
  const doc = cook(env, {bag: {"m:flour": 2}, c: tc});
  const f = makeDb();
  f.docs.set(`gameTrial/${ISL}_${UID.t}`, {v: structuredClone(doc), ver: 0});
  const {call, quota, clock} = v4Caller(env, f);
  const post = async (body) => {
    const r = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...body});
    need(r.status === 200 && r.body.ok, `${body.type} が通らない（${r.status} ${r.body?.why}）`);
    return r.body;
  };
  const st = await post({type: "cook.start", recipe: STARTER});
  let nx = st.got.cook.play.next;
  let n = 0;
  while (nx) {
    await post({type: "cook.show", i: nx.i});
    clock.t += 100;
    const r = await post({type: "cook.step", i: nx.i, t: nx.at});
    n++;
    nx = r.got.cook.play?.next ?? null;
  }
  await post({type: "cook.end"});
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
  need(cap === env.K["K-63"] * env.h4.PLAY_CALLS && env.h4.PLAY_CALLS >= 2 * Math.max(...env.K["K-27"].signalsByTier) + 1,
    `game4-play の上限が K-63 × 1回の段の呼び出しでない（${cap}）`);
  /* 1日の枠を使い切っても、始めた1回の続きは game4-act の残りと関係なく進む（逆に段の枠は始める枠を使わない） */
  quota.set(`game4-act_${UID.t}`, env.h4.V4_QUOTA["game4-act"]);
  const more = cook(env, {bag: {"m:flour": 2}, c: tc});
  f.docs.set(`gameTrial/${ISL}_${UID.t}`, {v: structuredClone(more), ver: 1});
  const no = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), type: "cook.start", recipe: STARTER});
  need(no.status === 429, `game4-act を使い切ったのに始められた（${no.status}）`);
  return true;
});

/* ---------------- 数値の試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_KS = ["K-14", "K-27", "K-29", "K-30", "K-51", "K-52", "K-53", "K-54", "K-56", "K-57"];

/**
 * 判定の並び（"p"・"o"・"m"）を全部。
 * @param {number} n 合図の数
 * @return {string[][]} 並び
 */
function allSeqs(n) {
  let out = [[]];
  for (let i = 0; i < n; i++) out = out.flatMap((xs) => ["p", "o", "m"].map((g) => [...xs, g]));
  return out;
}
const GRADE = {p: "perfect", o: "ok", m: "miss"};

add("SIM-1 出来と星・1回の長さ・星の上限・習熟度の式は試算と同じ（試算の cookOutcome・cookSec・starCap・hobbyLevel と、全部の判定の並び・Lv1〜12 で一致する）", (env) => {
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, env.K[id]), `${id} の写しが正本と違う`);
  /* 試算は判定を確率で引く（K-28 の確率の欄）。その欄だけを「ちょうど 0.3・逃す 0.2」に固定し、
     引く値を選んで、決まった判定の並びを試算に渡す（判定から星を決める式は触らない） */
  k["K-28"].value = {...k["K-28"].value, perfectBase: 0.3, perfectPerLevel: 0, perfectMax: 1,
    missBase: 0.2, missPerLevel: 0, missMin: 0};
  const draw = {m: 0.1, p: 0.35, o: 0.9};
  const tiers = env.K["K-27"].signalsByTier;
  for (let tier = 1; tier <= tiers.length; tier++) {
    const n = tiers[tier - 1];
    need(SIM.cookSec(k, tier) * 1000 === env.cook.cookDurMs(env.cook.signalsOf(tier)), `段${tier}: 1回の長さが試算と違う`);
    for (let lv = 1; lv <= 12; lv++) {
      for (const seq of allSeqs(n)) {
        let j = 0;
        const sim = SIM.cookOutcome(k, lv, tier, 0.6, () => draw[seq[j++]]);
        const impl = env.cook.cookOutcome(seq.map((g) => GRADE[g]), n, lv);
        const got = impl.failed ? 0 : impl.star;
        need(sim === got, `段${tier} Lv${lv} ${seq.join("")}: 試算 ${sim} / 実装 ${got}`);
      }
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

add("PROTO-1 合図の並び・判定の幅・判定・出来と星は、試作（site/components/game/v4/cook.ts）と同じ式（種300・Lv1〜10・全部の判定の並び）", (env) => {
  const K = env.K;
  const P = PROTO;
  const ck = P.COOK_K;
  need(ck.baseSec === K["K-27"].baseSec && ck.secPerSignal === K["K-27"].secPerSignal &&
    same(ck.signalsByTier, K["K-27"].signalsByTier) && ck.perfectMs === K["K-28"].windowMs.perfect &&
    ck.okMs === K["K-28"].windowMs.ok && ck.widenPerLevel === K["K-28"].widenPerLevel && ck.failAt === K["K-29"] &&
    same([0, ...ck.starAt], K["K-30"].starAt) && ck.leadMs === env.cook.COOK_PROTO.leadMs, "試作の値が K と違う");
  for (const n of new Set(K["K-27"].signalsByTier)) {
    const dur = P.cookDurMs(ck, n);
    need(dur === env.cook.cookDurMs(n), `合図 ${n}: 1回の長さが試作と違う`);
    for (let seed = 0; seed < 300; seed++) {
      need(same(P.planSignals(seed, ck, n, dur), env.cook.planSignals(seed, n, dur)), `種 ${seed}・合図 ${n}: 並びが試作と違う`);
    }
  }
  for (let lv = 1; lv <= 10; lv++) {
    const a = P.windows(ck, lv);
    const b = env.cook.windows(lv);
    need(same(a, b), `Lv${lv}: 判定の幅が試作と違う`);
    for (let dt = -1200; dt <= 1200; dt += 7) {
      need(P.judgeDt(dt, a) === env.cook.judgeDt(dt, b), `Lv${lv} 差 ${dt}: 判定が試作と違う`);
    }
    for (const n of new Set(K["K-27"].signalsByTier)) {
      for (const seq of allSeqs(n)) {
        const marks = seq.map((g) => ({g: GRADE[g], dt: 0, by: "tap"}));
        const a2 = P.cookResult(marks, ck, lv);
        const b2 = env.cook.cookOutcome(seq.map((g) => GRADE[g]), n, lv);
        need(a2.failed === b2.failed && a2.star === b2.star && Math.abs(a2.score - b2.score) < 1e-12,
          `Lv${lv} ${seq.join("")}: 出来と星が試作と違う（試作 ${a2.star} / 実装 ${b2.star}）`);
      }
    }
  }
  return true;
});

/* ================================================================ 対照 */

/** 1つのファイルに1つの細工 */
const B = (name, from, to) => ({[name]: [[from, to]]});

const breaks = {
  "ck-pay": {why: "始めても材料を使わない",
    patches: B("game/v4/parts/cook", "(0, bag_1.takeItem4)(s, isl, `m:${f}`, n * b.plates);", ""),
    red: ["CK-1", "CK-2", "JD-3", "RS-1"]},
  "ck-stove": {why: "コンロの数より多い皿数でも始める",
    patches: B("game/v4/parts/cook", "if (b.plates > (0, cook_1.stovesOpen)(c.world))", "if (false)"),
    red: ["CK-2"]},
  "jd-win": {why: "「間に合った」の幅を K-28 の倍で読む",
    patches: B("game/v4/cook", "if (a <= w.ok)", "if (a <= w.ok * 2)"),
    red: ["JD-1", "JD-2", "PROTO-1"]},
  "trust-client": {why: "画面が送った判定を信じる",
    patches: {"game/v4/parts/cook": [
      ["return okI && okT ? { i: b.i, t: b.t } : null;", "return okI && okT ? { i: b.i, t: b.t, judge: b.judge } : null;"],
      ["(q, i, input) => (0, cook_1.judgeInput)(q, i, input)", "(q, i, input) => b.judge || (0, cook_1.judgeInput)(q, i, input)"]]},
    red: ["JD-1", "H-1"]},
  "jd-widen": {why: "習熟度で判定の幅を広げない",
    patches: B("game/v4/cook", "const f = 1 + k.widenPerLevel * (Math.max(1, lv) - 1);", "const f = 1;"),
    red: ["JD-2", "PROTO-1"]},
  "jd-k29": {why: "逃した数が K-29 を「超えたら」失敗にする（届いただけでは失敗にしない）",
    patches: B("game/v4/cook", "const failed = miss >= k_gen_1.K[\"K-29\"];", "const failed = miss > k_gen_1.K[\"K-29\"];"),
    red: ["JD-3", "EV-1", "SIM-1", "PROTO-1"]},
  "jd-cap": {why: "星の上限（K-52）で頭打ちにしない",
    patches: B("game/v4/quality", "return Math.min(cap, exports.STARS);", "return exports.STARS;"),
    red: ["JD-4", "JD-5", "SIM-1", "PROTO-1"]},
  "jd-first": {why: "初めての料理に K-55 を上乗せしない",
    patches: B("game/v4/cook", "(first ? Number(k_gen_1.K[\"K-55\"]) : 0)", "0"),
    red: ["JD-5"]},
  "jd-reveal": {why: "画面に、まだ出していない合図の時刻も返す",
    patches: B("game/v4/parts/cook", "return { i, at: q.at[i], lead: q.lead, win: q.win };",
      "return { i, at: q.at[i], lead: q.lead, win: q.win, plan: q.at };"),
    red: ["JD-6", "H-1"]},
  "jd-plan": {why: "合図の並びのずらし幅を試作の倍にする",
    patches: B("game/v4/cook", "(r() - 0.5) * slot * 0.5", "(r() - 0.5) * slot"),
    red: ["PROTO-1"]},
  "rs-replan": {why: "続きから戻らず、新しい1回を始め直す",
    patches: B("game/v4/play", "if (cur)\n        return { play: cur, resumed: true };",
      "if (cur && false)\n        return { play: cur, resumed: true };"),
    red: ["RS-1", "RS-2"]},
  "rs-rejudge": {why: "判定の済んだ合図を、送り直しで判定し直す",
    patches: B("game/v4/play", "if (i < p.steps.length)\n        return { step: p.steps[i], already: true };",
      "if (i < p.steps.length)\n        p.steps = p.steps.slice(0, i);"),
    red: ["RS-1", "RS-3"]},
  "rs-leave": {why: "出ていた合図のあいだに離れても、逃した扱いにしない",
    patches: B("game/v4/parts/cook",
      "if (p.shownAt === null || (0, cook_1.failedOf)(p) || p.steps.length >= plan.n)", "if (true)"),
    red: ["RS-2"]},
  "rs-deadline": {why: "出した合図に締め切りを置かない",
    patches: B("game/v4/cook", "return shownAt + x.lead + x.win.ok + exports.COOK_PROTO.netMs;", "return null;"),
    red: ["RS-3"]},
  "rs-noshow": {why: "出していない合図も押せる",
    patches: B("game/v4/parts/cook", "if (p.shownAt === null || b.t < floor || early) {", "if (b.t < floor || early) {"),
    red: ["RS-4"]},
  "rs-reshow": {why: "出し直すたびに、出した時刻（締め切り）を延ばす",
    patches: B("game/v4/play", "if (p && p.shownAt === null)\n        p.shownAt = now;", "if (p)\n        p.shownAt = now;"),
    red: ["RS-4"]},
  "rc-shelf": {why: "習熟度に関わらず、全部のレシピを並べる",
    patches: B("game/v4/cook", "!own.has(r.id) && r.tier <= lv)", "!own.has(r.id))"),
    red: ["RC-1"]},
  "eat-take": {why: "食べても料理を減らさない",
    patches: B("game/v4/parts/cook", "(0, bag_1.takeItem4)(s, c.world.island, b.key, 1);", ""),
    red: ["EAT-1"]},
  "sh-cap": {why: "売店の1日の上限を見ない",
    patches: B("game/v4/parts/cook", "if (paid + coins > k_gen_1.K[\"K-57\"].buybackCapPerDay) {", "if (false) {"),
    red: ["SH-1"]},
  "sh-star8": {why: "星5 の倍率を、調査の魚の値（8倍）にする",
    patches: B("game/v4/quality", "const m = k_gen_1.K[\"K-54\"][star - 1];",
      "const m = star === 5 ? 8 : k_gen_1.K[\"K-54\"][star - 1];"),
    red: ["SH-2", "SIM-2"]},
  "gift-none": {why: "始めた人に最初のレシピと材料を渡さない",
    patches: B("game/v4/engine", "(0, cook_1.giveStarter)(s, island, now);", ""),
    red: ["GIFT-1"]},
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
