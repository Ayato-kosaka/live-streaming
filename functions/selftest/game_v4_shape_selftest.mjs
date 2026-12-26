/**
 * **書類の中が壊れていても・品の表から消えた番号が残っていても、口が落ちず、変な字を返さないか。**（RU-5。2026-12-23 の総点検 R12）
 *
 *     node functions/selftest/game_v4_shape_selftest.mjs
 *     BREAK=nulldone node functions/selftest/game_v4_shape_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 遊び込んだ人の書類（旅・編集・3つの遊びの途中・ペットあり）を土台に、欄と中の欄を 消す・null・空・字 に替えた形と、
 * 知らない番号の形を1つずつ（SH-one）と、番号を固定した乱数で2つ重ねた形（どの形も1度は1つ目になる）（SH-two）を当てる。欄の欠けだけは
 * `game_v4_blank_selftest.mjs` も見る。
 */

import {EATS, blind, build, load, runAll} from "./game_harness.mjs";

build();
const cache = new Map();
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const parts = load("game/v4/parts", {holder, patches});
  /* 部品の表と口の本体は別々に組むので、本体には本体が読む2枚の細工だけを渡す */
  const core = Object.fromEntries(Object.entries(patches).filter(([k]) => ["game/v4/engine", "game/v4/repair4"].includes(k)));
  const en = load("game/v4/engine", {holder, patches: core});
  const env = {en, reg: parts.REG4, K: load("game/v4/k.gen", {holder}).K, rep: load("game/v4/repair4", {holder}),
    cook: load("game/v4/cook", {holder}), items: load("game/v4/items", {holder}), photo: load("game/v4/photo", {holder}),
    q: load("game/v4/quiz.gen", {holder})};
  cache.set(key, env);
  return env;
}

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const UID = "uidSELFTESTSHAPESHAPESHAPESH";
const ISL = "balkans";
const W = {island: ISL, landmarks: 3, eats: EATS};
/** 品の表に無い番号 */
const Z = "no-such-thing";
const ctx = (now = T0, op = "") => ({uid: UID, now, world: W, seed: 7, op, place: "live", ads: false});
const clone = (v) => JSON.parse(JSON.stringify(v));
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const H5 = ["travel", "cook", "gourmet", "photo", "pet"];

/** 遊び込んだ人の書類（3つの遊びは、本物の口で始める） */
function rich(env) {
  if (env.rich) return clone(env.rich);
  let s = env.en.fresh4(UID, T0, ISL);
  s.hobbies = Object.fromEntries(H5.map((h) => [h, {at: T0, by: "level"}]));
  s.residentXp = 1e5;
  s.xp = Object.fromEntries(H5.map((h) => [h, 5000]));
  s.coins = 9000;
  s.recipes = env.cook.RECIPES4.slice(0, 6).map((r) => r.id);
  const uses = Object.keys(env.cook.RECIPES4[0].uses);
  s.bag = {...Object.fromEntries(uses.map((f) => [`m:${f}`, 9])), "m:tomato": 7, [`d:${s.recipes[1]}:3`]: 2, "f:river-galleon:3": 2, "b:nanikore": 1};
  s.bagAt = Object.fromEntries(Object.keys(s.bag).map((k) => [k, T0]));
  s.dex = {[`d:${s.recipes[1]}`]: T0, "t:skopje": T0, "m:tomato": T0};
  s.best = {[`d:${s.recipes[1]}`]: 3};
  s.cooked = {[s.recipes[1]]: 4};
  s.fails = {[s.recipes[2]]: 1};
  s.pets = ["kuro"];
  s.petState = {kuro: {bond: 12, energy: 60, energyAt: T0, full: 50, fullAt: T0, care: {pet: T0}, tricks: {}}};
  const dish = env.q.QUIZ_DISHES4.slice(0, 40).map((d) => env.items.storyId4("dish", d.id));
  const mark = env.photo.landmarks4().slice(0, 3).map((m) => env.items.storyId4("landmark", m.plot.id));
  s.story = {done: Object.fromEntries([...dish, ...mark].map((x) => [x, T0])), items: ["trip:skopje"]};
  s.stamina = {v: 1e6, at: T0};
  s.edit = {queue: [{key: "f:river-galleon:2", at: T0}], lanes: {"lane-1": {key: "f:river-galleon:3", startedAt: T0 - MIN, endsAt: T0 + 25 * MIN}}, done: [{key: "f:river-galleon:1", at: T0}]};
  s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: T0 - MIN, endsAt: T0 + 20 * MIN, haul: {items: {"m:tomato": 2}, coins: 5}, rare: null, hit: false, xp: 3, buff: null, old: false}};
  s = env.en.me4(s, ctx(), env.reg).s;
  let n = 0;
  const act = (body) => {
    const op = `op-shape-${String(++n).padStart(4, "0")}`;
    const p = env.en.parseAct4({op, ...body}, env.reg);
    const r = p && env.en.act4(s, p.act, p.def, ctx(T0, op), env.reg);
    if (!r?.out?.ok && !r?.ok) blind(`見本の操作が通らない: ${JSON.stringify(body)} ${JSON.stringify(r?.out ?? r).slice(0, 200)}`);
    s = r.s;
  };
  act({type: "cook.start", stove: 1, recipe: env.cook.RECIPES4[0].id});
  const v = env.en.view4(s, ctx(), env.reg);
  const st = v.gourmet.streets.find((x) => x.seats.some((y) => y.free && y.dish)) ?? blind("見本の人に、食べられる席が無い");
  act({type: "gourmet.enter", street: st.id, seat: st.seats.find((y) => y.free && y.dish).seat});
  act({type: "photo.start"});
  env.rich = clone(s);
  return clone(s);
}

/** 欄を欠く・替える形 */
function holes(doc) {
  const out = [];
  const sub = (path) => {
    const at = path.reduce((o, k) => o[k], doc);
    for (const k of Object.keys(at).slice(0, 12)) {
      const p = [...path, k];
      out.push([p, "なし"], [p, "null"], [p, "空"], [p, "字"]);
    }
  };
  for (const k of Object.keys(doc)) if (!["made", "v", "uid", "island", "ops"].includes(k)) out.push([[k], "なし"], [[k], "null"], [[k], "空"], [[k], "字"]);
  for (const k of ["hobbies", "story", "edit", "wear", "stamina", "intro", "xp", "petState", "trips", "daily", "stall", "play", "local", "decks"]) if (doc[k]) sub([k]);
  sub(["petState", "kuro"]);
  sub(["trips", "trip-1"]);
  sub(["edit", "lanes"]);
  sub(["edit", "lanes", "lane-1"]);
  sub(["play", "cook", "1"]);
  sub(["play", "gourmet"]);
  sub(["play", "photo"]);
  sub(["local", ISL]);
  return out.map(([path, how]) => [`${path.join(".")} ${how}`, (d) => {
    const box = path.slice(0, -1).reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), d);
    if (!box || typeof box !== "object") return;
    const k = path.at(-1);
    if (how === "なし") delete box[k];
    else box[k] = how === "null" ? null : how === "字" ? "x" : Array.isArray(box[k]) ? [] : box[k] && typeof box[k] === "object" ? {} : 0;
  }]);
}
/** 知らない番号・読めない1件 */
const GHOSTS = [
  ["bag 食材", (d) => (d.bag[`m:${Z}`] = 3)], ["bag 料理", (d) => (d.bag[`d:${Z}:3`] = 2)], ["bag 動画", (d) => (d.bag[`v:${Z}:3`] = 2)],
  ["bag 写真", (d) => (d.bag[`f:${Z}:3`] = 2)], ["bag アプリ", (d) => (d.bag[`b:${Z}`] = 2)], ["bag 種類", (d) => (d.bag[`q:${Z}`] = 2)],
  ["bag 数が字", (d) => (d.bag["m:tomato"] = "x")], ["bag 数が null", (d) => (d.bag["m:tomato"] = null)],
  ["rares", (d) => (d.rares[Z] = 1)], ["recipes", (d) => d.recipes.push(Z)], ["recipes null", (d) => d.recipes.push(null)],
  ["pets", (d) => d.pets.push(Z)], ["pets null", (d) => d.pets.push(null)],
  ["trips 街", (d) => (d.trips["trip-1"].city = Z)], ["trips 乗り物", (d) => (d.trips["trip-1"].ride = Z)],
  ["edit.queue 素材", (d) => (d.edit.queue = [{key: `v:${Z}:3`, at: T0}])], ["edit.queue null", (d) => (d.edit.queue = [null])],
  ["edit.done 素材", (d) => (d.edit.done = [{key: `v:${Z}:3`, at: T0}])], ["edit.done null", (d) => (d.edit.done = [null])],
  ["edit.lanes 素材", (d) => (d.edit.lanes = {"lane-1": {key: `f:${Z}:2`, startedAt: T0, endsAt: T0 + 9e6}})],
  ["dex", (d) => Object.assign(d.dex, {[`d:${Z}`]: 1, [`l:${Z}`]: 1, [`r:${Z}`]: 1, [`zz:${Z}`]: 1})], ["best", (d) => (d.best[`d:${Z}`] = 5)],
  ["cooked・fails", (d) => (d.cooked[Z] = d.fails[Z] = 1)],
  ["wear.item", (d) => (d.wear.item = `d:${Z}`)], ["wear.pet", (d) => (d.wear.pet = Z)],
  ["story.items", (d) => d.story.items.push(...["recipe", "trip", "dish", "pet", "landmark"].map((k) => `${k}:${Z}`))],
  ["story.items 形", (d) => (d.story.items = [null, 3])], ["story.done", (d) => (d.story.done[Z] = 1)],
  ["buffs", (d) => (d.buffs = {[Z]: {at: T0, left: 1, trip: null}})], ["buffs 数", (d) => (d.buffs = {nanikore: 9})],
  ["play 料理", (d) => d.play.cook?.["1"]?.plan && (d.play.cook["1"].plan.recipe = Z)], ["play 店", (d) => d.play.gourmet?.plan && (d.play.gourmet.plan.dish = Z)],
  ["play 名所", (d) => d.play.photo?.plan && (d.play.photo.plan.lm = Z)],
  ["daily 型", (d) => d.daily?.tasks?.[0] && (d.daily.tasks[0].type = Z)], ["daily null", (d) => d.daily?.tasks && (d.daily.tasks[0] = null)],
  ["daily 控え null", (d) => d.daily && (d.daily.recent = [null, { on: 3 }])], ["daily 控え 形", (d) => d.daily && (d.daily.recent = { a: 1 })], ["daily 替えた時刻", (d) => d.daily && (d.daily.swapped = "x")],
  ["away", (d) => (d.away = Z)], ["residentXp 極大", (d) => (d.residentXp = 1e9)], ["residentXp 負", (d) => (d.residentXp = -5)],
  ["coins 負", (d) => (d.coins = -10)], ["coins 小数", (d) => (d.coins = 10.5)], ["quizRecent", (d) => (d.quizRecent = {[Z]: null})],
  ["playDay", (d) => (d.playDay = null)], ["rest", (d) => (d.rest = {at: null})],
];

/** 返す形の、NaN・知らない番号・空の時刻の道 */
function ugly(v, pre = "", out = []) {
  if (typeof v === "number" && !Number.isFinite(v)) out.push(`${pre} が数でない`);
  if (typeof v === "string" && v.includes(Z)) out.push(`${pre} に知らない番号`);
  if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      const at = pre ? `${pre}.${k}` : k;
      if (k.includes(Z)) out.push(`${at} が知らない番号`);
      if ((k === "endsAt" || k === "startedAt") && typeof x !== "number") out.push(`${at} が時刻でない`);
      ugly(x, at, out);
    }
  }
  return out;
}

/** 1つの形を、読み出し → 画面の形 → 操作4つに通す。変なところの並び */
function hit(env, doc) {
  const before = clone(doc);
  let out;
  try {
    out = env.en.me4(clone(doc), ctx(T0 + MIN), env.reg);
    if (out.kind !== "done") return [`読み出しが ${out.kind}`];
    const v = env.en.view4(out.s, ctx(T0 + MIN), env.reg);
    /* 翌日も開ける（日が替わると、前の日の依頼の控えを読んで新しい依頼を組む） */
    const next = env.en.me4(clone(doc), ctx(T0 + 26 * 60 * MIN), env.reg);
    if (next.kind !== "done" || !next.s.daily?.tasks?.length) return ["翌日の依頼が組めない"];
    const bad = ugly(v);
    for (const k of Object.keys(env.keys ??= env.en.view4(rich(env), ctx(), env.reg))) if (v[k] === undefined) bad.push(`欄 ${k} が無い`);
    /* 持ち物は減らない（知らない品も、書類に残る） */
    for (const [k, n] of Object.entries(before.bag && typeof before.bag === "object" ? before.bag : {})) {
      if (typeof n === "number" && !((out.s.bag[k] ?? 0) >= n)) bad.push(`持ち物 ${k} が ${n} → ${out.s.bag[k]}`);
    }
    for (const id of Array.isArray(before.story?.items) ? before.story.items : []) if (typeof id === "string" && !out.s.story.items.includes(id)) bad.push(`始めた物語 ${id} が書類から消えた`);
    for (const body of [{type: "gather", point: v.gather.points?.[0]?.id}, {type: "edit.take"}, {type: "trip.take", slot: "trip-1"}, {type: "pet.care", pet: "kuro", kind: "bath"}]) {
      const p = env.en.parseAct4({op: "op-shape-hit1", ...body}, env.reg);
      if (p) env.en.act4(clone(doc), p.act, p.def, ctx(T0 + 60 * MIN, "op-shape-hit1"), env.reg);
    }
    return bad;
  } catch (e) {
    return [`落ちた: ${String(e?.message ?? e).slice(0, 90)}`];
  }
}
const shapes = (env) => (env.shapes ??= [...holes(rich(env)), ...GHOSTS]);

const checks = [
  {name: "SH-keep", run(env) {
    const d = rich(env);
    const was = JSON.stringify(d);
    const n = env.rep.repair4(d, T0) + env.rep.settlePlays4(d, ISL, T0);
    need(n === 0 && JSON.stringify(d) === was, `壊れていない書類を ${n} か所直した`);
    const bad = hit(env, d);
    return bad.length ? `土台がもう変: ${bad.slice(0, 3)}` : true;
  }},
  {name: "SH-one", run(env) {
    const bad = [];
    for (const [name, f] of shapes(env)) {
      const d = rich(env);
      f(d);
      const x = hit(env, d);
      if (x.length) bad.push(`${name} → ${x[0]}`);
    }
    run1(shapes(env).length);
    return bad.length ? `${shapes(env).length} 通りのうち ${bad.length}: ${bad.slice(0, 6).join(" / ")}` : true;
  }},
  {name: "SH-two", run(env) {
    /* どの形も1度は必ず1つ目になる（くじだけで組むと、形を足すたびに、対照の形がくじから落ちる）。相手は番号を固定した乱数 */
    let r = 20261223;
    const rnd = (n) => ((r = (r * 48271) % 2147483647) % n);
    const all = shapes(env);
    const bad = [];
    for (const a of all) {
      const b = all[rnd(all.length)];
      const d = rich(env);
      try {
        a[1](d);
        b[1](d);
      } catch {
        /* 1つ目で消えた欄に、2つ目は書けない。1つ目だけの形になる */
      }
      const x = hit(env, d);
      if (x.length) bad.push(`${a[0]} ＋ ${b[0]} → ${x[0]}`);
    }
    return bad.length ? `${all.length} 通りのうち ${bad.length}: ${bad.slice(0, 4).join(" / ")}` : true;
  }},
  {name: "SH-play", run(env) {
    for (const [slot, f] of [["cook", (d) => (d.play.cook["1"].plan.recipe = Z)], ["gourmet", (d) => (d.play.gourmet.plan.dish = Z)], ["photo", (d) => (d.play.photo.plan.lm = Z)]]) {
      const d = rich(env);
      const max = d.stamina.v;
      d.stamina = {v: 1, at: T0};
      const paid = (slot === "cook" ? d.play.cook["1"] : d.play[slot]).paid;
      const was = clone(d);
      f(d);
      const s = env.en.me4(d, ctx(), env.reg).s;
      const left = slot === "cook" ? s.play.cook["1"] : s.play[slot];
      need(!left, `${slot}: 続けられない1回が残る（開くたびに同じ所へ戻る）`);
      const others = ["cook", "gourmet", "photo"].filter((k) => k !== slot);
      need(others.every((k) => (k === "cook" ? s.play.cook?.["1"] : s.play[k])), `${slot}: ほかの遊びの途中まで消した`);
      need(s.stamina.v === 1 + (paid.stamina ?? 0) && max > 1, `${slot}: 元気 ${s.stamina.v}（1 に ${paid.stamina ?? 0} を返すはず）`);
      for (const [k, n] of Object.entries(paid.items ?? {})) need(s.bag[k] === (was.bag[k] ?? 0) + n, `${slot}: 食材 ${k} が返らない`);
      if (paid.chance !== undefined) need(was.local[ISL].shots[paid.chance] && !s.local[ISL].shots[paid.chance], `${slot}: 撮れる回数が返らない`);
      if (paid.street) need(was.local[ISL].seats[paid.street][paid.seat] && !s.local[ISL].seats[paid.street][paid.seat], `${slot}: 席が空かない`);
    }
    return true;
  }},
];
const run1 = (n) => {
  if (!run1.said) console.log(`       1つずつの形 ${n} 通り・2つ重ね ${n} 通り`);
  run1.said = true;
};

const breaks = {
  nulldone: {why: "できた分の中の null を捨てない（直す前。その人は何も開けない）", red: ["SH-one", "SH-two"],
    patches: {"game/v4/repair4": [["pick(b.done, keyed) +", ""]]}},
  noend: {why: "帰る時刻の読めない旅を、そのまま返す（直す前）", red: ["SH-one", "SH-two"],
    patches: {"game/v4/repair4": [["/* 帰る時刻が読めない旅は、もう着いていることにする（待たせ続けない） */\n        endsAt: [num, () => now],", ""]]}},
  ghost: {why: "品の表に無い素材を、編集所がそのまま返す（直す前）", red: ["SH-one", "SH-two"],
    patches: {"game/v4/studio": [["const known = (x) => (0, shop_1.parseMediaKey)(x.key) !== null;", "const known = (x) => !!x;"]]}},
  stuck: {why: "続けられない1回を、終わらせない（直す前。塔が開けない）", red: ["SH-one", "SH-two", "SH-play"],
    patches: {"game/v4/engine": [["(0, repair4_1.settlePlays4)(s, c.world.island, c.now);", ""]]}},
  keepit: {why: "使ったものを返さずに終わらせる", red: ["SH-play"],
    patches: {"game/v4/repair4": [["giveBack(s, island, p, now);\n        n++;", "n++;"]]}},
};

await runAll({title: "Ver.4 の書類: 中の壊れと、知らない番号", checks, breaks, envOf, mustPass: 4});
