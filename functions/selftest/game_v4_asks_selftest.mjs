/**
 * **名指しのデイリー（決定の記録 0126）が、どの状態の人にも、終えられる依頼だけを出すか**
 * （`docs/island-game-v4.md` V-G02-4〜V-G02-9・V-F01-6、数値の仕様 BAL-44）。
 *
 *     node functions/selftest/game_v4_asks_selftest.mjs
 *     BREAK=as-bag node functions/selftest/game_v4_asks_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 決まった筋書きを1つ通すのではなく、状態の組み合わせの全部（建った名所の数 × 持っているレシピ × 手持ち ×
 * 開いた趣味 × 旅枠 × 時刻 ×〈スタミナ・コイン・もう食べた店・編集所・ペット〉）で依頼を作り、**本物の操作を順に送って、
 * その日のうちに終える**（`game_v4_play.mjs`）。出してよいかの判定（`canDo4`）は使わない。同じ状態と同じ依頼の
 * 組は1度だけ遊ぶ。
 *
 * 対照は、名前の並びの1つおきに、これと `game_v4_asks_rest_selftest.mjs` の2本で回す（1本だと混んだ箱で上限に届く）。
 *
 * 足の名前の頭は QA（依頼書の番号）。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）がある。
 */

import {existsSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {EATS, LIB, UID, blind, build, caller, didFor, load, loadAll, makeDb, nextEat, ownAll, runAll, task4} from "./game_harness.mjs";
import * as play from "./game_v4_play.mjs";

build();
const need = createRequire(import.meta.url);

/* ================================================================ 読み込み */

const STOCK = "game/v4/quiz.gen";
const quiz = need(join(LIB, `${STOCK}.js`));
const NAMES = ["game/rules.gen", "game/v4/k.gen", "game/v4/catalog", "game/v4/content4", "game/v4/cook", "game/v4/daily", "game/v4/day",
  "game/v4/engine", "game/v4/gather", "game/v4/gourmet", "game/v4/level", "game/v4/parts", "game/v4/photo", "game/v4/studio", "game/v4/http4"];
const cache = new Map();
/**
 * 細工を当てた一式（同じ細工なら控えを返す）。
 * @param {object} patches 細工（`today` は、期限を見る足に渡す「きょう」）
 * @return {object} 一式
 */
function envOf({today, ...patches}) {
  const key = JSON.stringify([today, patches]);
  if (!cache.has(key)) {
    const holder = {};
    const [rules, k, cat, c4, ck, dl, day, en, gather, gr, lv, parts, ph, st, h4] =
      loadAll(NAMES, {holder, patches, stubs: {[STOCK]: quiz}});
    cache.set(key, {today, broken: today !== undefined || Object.keys(patches).length > 0, rules, K: k.K, cat, c4, ck, dl, day, en, gather, gr, streets: gr.STREETS4, lv, ph, st, h4, holder,
      reg: en.registry(parts.PARTS)});
  }
  return cache.get(key);
}

/* ================================================================ 見本 */

const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
/** 2026-12-20 0:00 日本時間 */
const D0 = Date.UTC(2026, 11, 19, 15, 0, 0);
const ISL = "balkans";
const ME = "uidSELFTESTASKSASKSASKSASKS";
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => structuredClone(v);
let opN = 0;

/** 落とす */
function must(ok, why) {
  if (!ok) throw new Error(why);
}

/** 決まった並びの乱数 */
function dice(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 依頼の対象の鍵（食事は、書類の `street` に通りだけを持つ。前の版の口が `on` を料理の鍵として読まないように） */
const onOf = (t) => t.type === "dine" && t.street ? `s:${t.street}` : t.on;

/** その日の終わり（日本時間0時。この見張りが別に組む） */
const endOf = (t) => D0 + (Math.floor((t - D0) / DAY) + 1) * DAY;
const dayOf = (t) => new Date(t + 9 * H).toISOString().slice(0, 10);

/**
 * 1操作ずつ通す手（`game_v4_play.mjs` が受け取る形）。
 * @param {object} env 一式
 * @param {object} world 島の様子
 * @param {string} uid 本人
 * @return {object} `{act, me, view, ctx}`
 */
function hand(env, world, uid = ME) {
  const ctx = (now, seed = 7) => ({uid, now, world, seed, op: "", place: "trial"});
  return {
    ctx,
    act(s, body, now, seed) {
      const p = env.en.parseAct4({op: `op-asks-${++opN}`, ...body}, env.reg);
      if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
      return env.en.act4(s, p.act, p.def, {...ctx(now, seed), op: p.act.op}, env.reg);
    },
    me: (s, now) => env.en.me4(s, ctx(now), env.reg).s,
    view: (s, now) => env.en.view4(s, ctx(now), env.reg),
  };
}

/* ---------------------------------------------------------- 状態 */

/** 開いた趣味の段階（V-A05 の順） */
const STAGES = ["旅だけ", "＋料理", "＋美食家", "＋名所写真家", "4つ", "ペットまで"];
/** 時刻（日本時間の0時からの分。0時を過ぎたばかり・昼・夜・日が替わる前） */
const HOURS = [5, 12 * 60, 21 * 60, 23 * 60];
/** 旅枠の様子 */
const TRIPS = ["空き", "ふさがり（今日届く）", "ふさがり（明日届く）"];
/** 手持ち */
const BAGS = ["空", "島の食材だけ", "旅の素材もある", "いっぱい"];
/** 迎えた子（2匹） */
const petsOf = (env) => env.cat.PETS4.slice(0, 2);

/**
 * 持っているレシピの組（はじめの1品・段ごと・全部・でたらめ）。
 * @param {object} env 一式
 * @return {string[][]} 組
 */
function recipeSets(env) {
  const all = env.ck.RECIPES4;
  const first = env.ck.starterRecipe().id;
  const by = (n) => all.filter((r) => r.tier <= n).map((r) => r.id);
  const r = dice(11);
  const some = () => [...new Set([first, ...all.filter(() => r() < 0.4).map((x) => x.id)])];
  return [[first], by(1), by(2), all.map((x) => x.id), some(), some()];
}

/** 旅で持ち帰る食材（島で採れないもの） */
const regional = (env) => [...new Set(env.c4.CITIES4.flatMap((c) => c.regional))];
const islandFoods = (env) => [...new Set(Object.values(env.gather.SPOT_FOODS).flat().map((x) => x.food))];

/**
 * 状態から、書類と島を作る。
 * @param {object} env 一式
 * @param {object} o `{built, recipes, bag, stage, trips, at, mix}`（番号。`mix` はほかの欄を決める数）
 * @return {{s: object, world: object, now: number, name: string}} 状態
 */
function stateOf(env, o) {
  const {K} = env;
  const now = D0 + HOURS[o.at] * MIN;
  const r = dice(o.mix * 7919 + 3);
  const u = K["K-03"];
  const built = env.rules.plotOrder().slice(0, o.built).map((p) => p.id);
  const wide = r() < 0.5;
  const world = {island: ISL, eats: EATS, landmarks: built.length, built, tripSlots: wide ? 3 : 1, stoveTier: wide ? 3 : 0,
    editLanes: wide ? 6 : K["K-43"].initial, open: Object.fromEntries(built.map((id) => [id, 1]))};
  let s = env.en.fresh4(ME, now - 3 * DAY, ISL);
  s.residentXp = env.lv.levelFloor([1, u.cook, u.choice, u.choice, u.remaining, u.pet][o.stage]);
  env.lv.syncUnlocks(s, world, now - DAY);
  if (o.stage >= 2) env.lv.choose(s, o.stage === 2 ? "gourmet" : "photo", world, now - DAY);
  env.lv.syncUnlocks(s, world, now - DAY);
  /* 物語を終えて受け取った中身（行き先・料理・名所）。4人に1人は、まだ1つも受け取っていない */
  if (r() < 0.75) ownAll(s, now - DAY);
  if (r() < 0.3) {
    for (const id of Object.keys(s.story?.done ?? {})) {
      if (/^(dish|landmark|trip):/.test(id) && r() < 0.6) delete s.story.done[id];
    }
  }
  const lv = [1, 4, 10][Math.floor(r() * 3)];
  for (const h of Object.keys(s.hobbies)) s.xp[h] = K["K-51"].cum[lv - 1];
  s.recipes = [...recipeSets(env)[o.recipes]];
  s.coins = r() < 0.5 ? 0 : 1000;
  s.stamina = {v: r() < 0.5 ? 0 : 1000, at: now};
  s.intro.done = Object.fromEntries(K["K-77"].map((x) => [x.ev, now - DAY]));
  s.bag = {};
  const give = (list, n) => list.forEach((f) => (s.bag[`m:${f}`] = n));
  if (o.bag >= 1) give(islandFoods(env), o.bag === 3 ? 99 : 2);
  if (o.bag === 2) give(regional(env).filter(() => r() < 0.5), 1);
  if (o.bag === 3) give(regional(env), 99);
  const mark = env.rules.plotOrder()[0].id;
  const media = [`v:${quiz.QUIZ_DISHES4[0].id}:2`, `v:${quiz.QUIZ_DISHES4[5].id}:1`, `f:${mark}:3`];
  if (r() < 0.5) media.forEach((key) => r() < 0.6 && (s.bag[key] = 1));
  if (r() < 0.5) s.recipes.forEach((id) => (s.bag[`d:${id}:1`] = 1, s.dex[`d:${id}`] = now - DAY));
  if (r() < 0.4) {
    /* 列は K-42 いっぱいまで（枠が少ない島の夜は、今日のうちに仕上がらない） */
    const lanes = {"lane-1": {key: media[0], startedAt: now - MIN, endsAt: now + 9 * MIN}};
    s.edit = {queue: Array.from({length: Math.floor(r() * K["K-42"])}, () => ({key: media[1], at: now - MIN})), lanes, done: []};
  }
  if (o.stage === 5) {
    s.pets = petsOf(env).slice(0, 1 + Math.floor(r() * 2));
    for (const id of s.pets) {
      s.petState[id] = {bond: 0, energy: r() < 0.5 ? 0 : 100, energyAt: now, full: r() < 0.5 ? 0 : 100, fullAt: now,
        care: Object.fromEntries(["pet", "bath", "play", "trick", "walk"].filter(() => r() < 0.5).map((c) => [c, now - MIN]))};
    }
  }
  /* いま開いている店も、このあと1時間の店の半分も、もう食べた */
  if (r() < 0.4) {
    const near = env.streets.flatMap((st) => env.gr.shopsOf4(s, ISL, EATS, st, now, now + H));
    s.local[ISL] = {...s.local[ISL], points: {}, shots: {},
      ate: Object.fromEntries(near.filter((e) => e.openAt <= now || r() < 0.5).map((e) => [e.id, now + DAY]))};
  }
  if (o.trips > 0) {
    const cities = ["tirana", "skopje", "sofia"];
    const endsAt = o.trips === 1 ? Math.min(now + 30 * MIN, endOf(now) - MIN) : endOf(now) + H;
    for (let i = 1; i <= world.tripSlots; i++) {
      s.trips[`trip-${i}`] = {city: cities[(i + o.mix) % 3], ride: "walk", startedAt: now - H, endsAt,
        haul: {items: {"m:tomato": 1}, coins: 1}, rare: null, hit: false, xp: 1, buff: null, old: false};
    }
  }
  return {o, s, world, now, name: `名所${o.built}・レシピ組${o.recipes}・手持ち${BAGS[o.bag]}・${STAGES[o.stage]}・旅枠${TRIPS[o.trips]}・${
    HOURS[o.at] / 60}時・${o.mix}`};
}

/**
 * 状態の全部（建った名所 × レシピ × 手持ち × 趣味 × 旅枠 × 時刻）。細工を当てた回は間引く。
 * @param {object} env 一式
 * @param {Function} f 1つずつ呼ぶ
 * @param {number} [every] 何人に1人を呼ぶか（呼ばない状態は組まない。組むだけで1周に数十秒かかる）
 * @return {number} 数
 */
function everyState(env, f, every = 1) {
  const total = env.rules.plotOrder().length;
  const step = env.broken ? 127 : 1;
  let n = 0;
  let at = 0;
  for (let built = 0; built <= total; built++) {
    for (let recipes = 0; recipes < 6; recipes++) {
      for (let bag = 0; bag < BAGS.length; bag++) {
        for (let stage = 0; stage < STAGES.length; stage++) {
          for (let trips = 0; trips < TRIPS.length; trips++) {
            for (let h = 0; h < HOURS.length; h++) {
              at += 1;
              if (at % step) continue;
              n += 1;
              if (n % every) continue;
              f(stateOf(env, {built, recipes, bag, stage, trips, at: h, mix: at}));
            }
          }
        }
      }
    }
  }
  return n;
}

/* ---------------------------------------------------------- 本物の操作で終える */

/**
 * スタミナが足りるまで休む（休む場所。時間は進む）。
 * @param {object} h 手
 * @param {object} s 書類
 * @param {number} now いま
 * @param {number} cost 要る量
 * @return {{s: object, now: number}} 休んだあと
 */
function rest(h, s, now, cost) {
  let t = now;
  /* 減るのは使ったときだけなので、書類の値で足りれば、画面の値を組まずに済む */
  if (s.stamina.v >= cost || h.view(s, t).stamina.v >= cost) return {s, now: t};
  const r = h.act(s, {type: "rest.start"}, t);
  const cur = r.ok ? r.s : s;
  for (let v = h.view(cur, t).stamina.v; v < cost; v = h.view(cur, t).stamina.v) t += Math.max(MIN, (cost - v) * 5000);
  return {s: cur, now: t};
}

/**
 * 島でその食材を採る（出ているポイントから。無ければ、戻るまで待つ）。
 * @param {object} h 手
 * @param {object} s 書類
 * @param {number} now いま
 * @param {string} food 食材
 * @return {{s: object, now: number}} 採ったあと
 */
function pickFood(h, s, now, food) {
  let t = now;
  for (let guard = 0; guard < 200; guard++) {
    const v = h.view(s, t).gather;
    const p = v.points.find((x) => x.food === food);
    if (!p) {
      t = Math.max(t + 1000, Math.min(...Object.values(v.waiting).map((x) => x?.nextAt ?? Infinity).filter((x) => x > t), t + 10 * MIN));
      continue;
    }
    const w = rest(h, s, t, p.cost);
    const r = h.act(w.s, {type: "gather", point: p.id}, w.now);
    must(r.ok, `${food} を採れない（${r.why}）`);
    return {s: r.s, now: w.now + 10_000};
  }
  throw new Error(`${food} がどこにも出ない`);
}

/** 依頼の型ごとの、終える手（対象の字は、この見張りが別に読む） */
const FINISH = {
  gather(env, h, s, now, t) {
    let cur = {s, now};
    for (let i = t.n; i < t.need; i++) cur = pickFood(h, cur.s, cur.now, t.on.slice(2));
    return cur;
  },
  trip(env, h, s, now, t) {
    const city = t.on.slice(2);
    const on = Object.entries(s.trips).find(([, x]) => x.city === city && x.endsAt < endOf(now));
    if (on) {
      const at = Math.max(now, on[1].endsAt);
      const r = h.act(s, {type: "trip.take", slot: on[0]}, at);
      must(r.ok, `荷物を受け取れない（${r.why}）`);
      return {s: r.s, now: at};
    }
    const x = play.trip(h, s, {city, ride: "walk"}, now);
    must(x.take.ok, `荷物を受け取れない（${x.take.why}）`);
    return {s: x.take.s, now: x.now};
  },
  cook(env, h, s, now, t) {
    const id = t.on.slice(2);
    let cur = {s, now};
    for (const [f, n] of Object.entries(env.ck.recipe4(id).uses)) {
      while ((cur.s.bag[`m:${f}`] ?? 0) < n) {
        must(islandFoods(env).includes(f), `${id} の ${f} は島で採れず、手元に無い`);
        cur = pickFood(h, cur.s, cur.now, f);
      }
    }
    const r = play.cook(h, cur.s, id, cur.now);
    must(r.ok, `料理を受け取れない（${r.why}）`);
    return r;
  },
  dine(env, h, s, now, t) {
    const w = rest(h, s, now, env.K["K-12"].dine);
    const {world} = h.ctx(w.now);
    const r = play.dine(h, w.s, {go: env.gr, world, want: (e) => onOf(t) === "s:any" || `s:${e.street}` === onOf(t)}, w.now, env.K["K-34"].questions);
    must(r.finish.ok, `食べ終えられない（${r.finish.why}）`);
    return {s: r.finish.s, now: r.now};
  },
  photo(env, h, s, now, t) {
    let cur = {s, now};
    for (let i = 0; i < 4 && !done(cur.s, t); i++) {
      cur = rest(h, cur.s, cur.now, env.K["K-12"].photo);
      let start = h.act(cur.s, {type: "photo.start"}, cur.now, 31 + i);
      while (!start.ok && start.why === "no-chance") {
        cur.now += MIN;
        start = h.act(cur.s, {type: "photo.start"}, cur.now, 31 + i);
      }
      must(start.ok, `撮影を始められない（${start.why}）`);
      cur = shoot(env, h, start.s);
    }
    return cur;
  },
  edit(env, h, s, now, t) {
    const from = (key) => `${key[0] === "v" ? "o" : "l"}:${key.split(":")[1]}`;
    const e = s.edit;
    const inside = [...e.done, ...e.queue, ...Object.values(e.lanes)].some((x) => from(x.key) === t.on);
    let cur = {s, now};
    if (!inside) {
      const key = Object.keys(s.bag).find((k) => /^[vf]:/.test(k) && from(k) === t.on && s.bag[k] > 0);
      must(key, `${t.on} の素材が、手元にも編集所にも無い`);
      const r = h.act(s, {type: "edit.add", items: {[key]: 1}}, now);
      must(r.ok, `列に入れられない（${r.why}）`);
      cur = {s: r.s, now};
    }
    /* 依頼が途中で替わったら、いくら待っても終わらない（その日の終わりまで1秒ずつ読まない） */
    while (cur.s.daily.tasks.some((x) => x.id === t.id) && !done(cur.s, t) && cur.now < endOf(now)) {
      /* 全部が今日のうちに仕上がるならその時刻に、だめなら次に仕上がる時刻ちょうどに受け取る */
      const v = h.view(cur.s, cur.now).edit;
      const next = v.busy.map((x) => x.endsAt).sort((x, y) => x - y)[0];
      cur.now = Math.max(cur.now + 1000, v.lastAt && v.lastAt < endOf(now) ? v.lastAt : next ?? 0);
      const r = h.act(cur.s, {type: "edit.take"}, cur.now);
      if (r.ok) cur.s = r.s;
    }
    return cur;
  },
  pet(env, h, s, now, t) {
    const [, pet, kind] = t.on.split(":");
    if (kind !== "feed") {
      const r = h.act(s, {type: "pet.care", pet, kind}, now);
      must(r.ok, `世話ができない（${kind}・${r.why}）`);
      return {s: r.s, now};
    }
    for (const key of Object.keys(s.bag).filter((k) => k.startsWith("d:"))) {
      const r = h.act(s, {type: "pet.feed", pet, key}, now);
      if (r.ok) return {s: r.s, now};
    }
    throw new Error("あげられる料理が無い");
  },
};

/** その依頼を終えたか */
const done = (s, t) => (s.daily.tasks.find((x) => x.id === t.id)?.done ?? null) !== null;

/**
 * 始めた撮影を、枠が対象の真ん中を通る時刻で3回押して終える。
 * @param {object} env 一式
 * @param {object} h 手
 * @param {object} s 書類（撮影の途中）
 * @return {{s: object, now: number}} 終えたあと
 */
function shoot(env, h, s) {
  const p = s.play.photo;
  let cur = s;
  let last = 0;
  for (let i = 0; i < 3; i++) {
    const t = Math.max(last + 700, Math.round(env.ph.passAt(p.plan.cam, last + 1500)));
    const r = h.act(cur, {type: "photo.shoot", i, t}, p.startedAt + t);
    must(r.ok, `回 ${i} を撮れない（${r.why}）`);
    cur = r.s;
    last = t;
  }
  const now = p.startedAt + last + 1000;
  const r = h.act(cur, {type: "photo.finish"}, now);
  must(r.ok, `撮り終えられない（${r.why}）`);
  return {s: r.s, now};
}

/**
 * 依頼1件を、本物の操作だけで、その日のうちに終える。
 * @param {object} env 一式
 * @param {object} h 手
 * @param {object} s 書類
 * @param {number} now いま
 * @param {object} t 依頼
 * @return {{s: object, now: number}} 終えたあと（終えられなければ投げる）
 */
function finish(env, h, s, now, t) {
  const r = FINISH[t.type](env, h, s, now, t);
  must(done(r.s, t), `${t.type} ${onOf(t)} を遊んでも、依頼が終わらない`);
  must(r.now < endOf(now), `${t.type} ${onOf(t)} が、その日のうちに終わらない`);
  return r;
}

/**
 * その依頼を終えられるかに効く分だけを抜いた鍵（同じ鍵の組は1度だけ遊ぶ）。編集の列は16本ごとにまとめる
 * （何本待っていても正しいかは QA-1d が1本ずつ見る）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object} w 島
 * @param {number} now いま
 * @param {object} t 依頼
 * @return {string} 鍵
 */
function keyOf(env, s, w, now, t) {
  const hour = Math.floor((now - D0) / H);
  const low = s.stamina.v > 0 ? "満" : "0";
  const base = [t.type, onOf(t), t.need, hour];
  switch (t.type) {
  case "gather": return [...base, low].join("|");
  case "trip": return [...base, w.tripSlots, JSON.stringify(Object.values(s.trips).map((x) => [x.city, x.endsAt])),
    s.xp.travel, !!s.story?.done?.[t.on.replace("t:", "trip:")]].join("|");
  case "cook": return [...base, low, s.xp.cook, w.stoveTier,
    Object.entries(env.ck.recipe4(t.on.slice(2)).uses).map(([f, n]) => (s.bag[`m:${f}`] ?? 0) >= n ? 1 : 0).join("")].join("|");
  case "dine": return [...base, low, s.xp.gourmet, Object.keys(s.story?.done ?? {}).filter((x) => x.startsWith("dish:")).join(","), Object.keys(s.local[ISL]?.ate ?? {}).join(",")].join("|");
  case "photo": return [...base, low, s.xp.photo].join("|");
  case "edit": return [...base, w.editLanes, s.xp.gourmet ?? 0, Math.ceil(s.edit.queue.length / 16), Object.keys(s.edit.lanes).length,
    Object.keys(s.bag).some((k) => /^[vf]:/.test(k) && k.includes(`:${t.on.slice(2)}:`))].join("|");
  default: {
    const p = s.petState[t.on.split(":")[1]];
    return [...base, p.energy, p.full, JSON.stringify(p.care), Object.keys(s.bag).filter((k) => k[0] === "d").length > 0].join("|");
  }
  }
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/** 書類の依頼の種類（この見張りが対象の頭から別に決める） */
const slotOf = (env, t) => t.type !== "gather" ? t.type :
  env.gather.SPOT_FOODS.pick.some((x) => `m:${x.food}` === t.on) ? "拾う" : "揺する・掘る";

add("QA-1a どの状態で作った依頼も、対象が1つ名指しされ、本物の操作だけで、その日のうちに終えられる（建った名所の数の全部 × レシピ × 手持ち × 趣味の段階 × 旅枠 × 時刻 ×〈スタミナ・コイン・もう食べた店・編集所・ペット〉。V-G02-5・V-G02-7）", (env) => {
  const D = env.K["K-07"];
  const seen = new Map();
  const kinds = new Map();
  const n = everyState(env, ({o, s, world, now, name}) => {
    const h = hand(env, world);
    const cur = h.me(s, now);
    const {tasks} = cur.daily;
    /* 採集の2種類と旅（枠が明日まで空かない人だけは無い）と、開いた趣味の分は、必ず出る */
    const least = 2 + (o.trips < 2 ? 1 : 0) + (o.stage > 0 ? 1 : 0);
    must(tasks.length >= least && tasks.length <= env.K["K-05"], `${name}: ${tasks.length}件（${least}件は出るはず）`);
    must(new Set(tasks.map((t) => slotOf(env, t))).size === tasks.length, `${name}: 同じ種類が2件`);
    for (const t of tasks) {
      must(/^[mtdolps]:./.test(onOf(t) ?? ""), `${name}: ${t.type} に対象が無い（${onOf(t)}）`);
      const [lo, hi] = D.types[t.type];
      must(t.need >= lo && t.need <= hi, `${name}: ${t.type} の量 ${t.need} が幅の外`);
      kinds.set(slotOf(env, t), (kinds.get(slotOf(env, t)) ?? 0) + 1);
      const key = keyOf(env, cur, world, now, t);
      if (seen.has(key)) continue;
      try {
        const r = finish(env, h, cur, now, t);
        seen.set(key, r.now - now);
      } catch (e) {
        throw new Error(`${name}: ${t.type} ${onOf(t)} ×${t.need} — ${e.message}`);
      }
    }
  });
  const total = env.rules.plotOrder().length;
  must(env.broken || (n === (total + 1) * 6 * 4 * 6 * 3 * 4 && kinds.size === 8 && seen.size > 1000),
    `見ている範囲が狭い（状態 ${n}・種類 ${kinds.size}・遊んだ組 ${seen.size}）`);
  if (!env.broken) console.log(`       （状態 ${n}・依頼の種類 ${kinds.size}・本物の操作で終えた組 ${seen.size}）`);
  return true;
});

add("QA-1b その日の依頼を上から順に全部やり切れる（1件を終えても、残りが終えられなくならない）。はじめの日は 拾う・揺する掘る・旅 の3件（V-G02-5・V-G02-8）", (env) => {
  let n = 0;
  everyState(env, ({s, world, now, name}) => {
    if (now > D0 + 13 * H) return;
    const h = hand(env, world);
    let cur = {s: h.me(s, now), now};
    const {tasks} = cur.s.daily;
    for (const t of tasks) {
      if (done(cur.s, t)) continue;
      /* 同じ物を取り合うのは、持ち物を使う依頼どうしだけ。読み出しで替わったら、替わった依頼を終える */
      const v = h.me(cur.s, cur.now);
      const now2 = v.daily.tasks[tasks.indexOf(t)];
      try {
        cur = finish(env, h, v, cur.now, now2);
      } catch (e) {
        throw new Error(`${name}: ${tasks.map(onOf).join("・")} を順にやると ${onOf(now2)} — ${e.message}`);
      }
    }
    n += 1;
  }, env.broken ? 3 : 211);
  must(env.broken || n > 80, `やり切った日が ${n} だけ`);
  for (let d = 0; d < 20; d++) {
    const now = D0 + d * DAY + 10 * H;
    const w = {island: ISL, landmarks: 0, built: [], open: {}};
    const s = hand(env, w, `uidFIRSTDAY${d}`).me(env.en.fresh4(`uidFIRSTDAY${d}`, now, ISL), now);
    must(same(s.daily.tasks.map((t) => slotOf(env, t)).sort(), ["trip", "拾う", "揺する・掘る"].sort()),
      `はじめの日が3件でない: ${s.daily.tasks.map((t) => t.on)}`);
  }
  return true;
});

add("QA-1c 料理の候補は、持っているレシピの全部の組み合わせ（15品の部分集合の全部 × 手持ち3通り）で、いま作れる料理とちょうど同じ。1品でも作れるなら、料理の依頼が出せる（V-G02-5）", (env) => {
  const all = env.ck.RECIPES4;
  const near = new Set(islandFoods(env));
  const now = D0 + 12 * H;
  const {s, world} = stateOf(env, {built: 3, recipes: 0, bag: 0, stage: 1, trips: 0, at: 1, mix: 5});
  const far = regional(env);
  const bags = [{}, Object.fromEntries(far.map((f) => [`m:${f}`, 1])), Object.fromEntries(far.slice(0, 3).map((f) => [`m:${f}`, 9]))];
  let some = 0;
  for (const bag of bags) {
    const can = all.map((r) => Object.entries(r.uses).every(([f, n]) => near.has(f) || (bag[`m:${f}`] ?? 0) >= n));
    for (let bits = 0; bits < 2 ** all.length; bits += env.broken ? 61 : 1) {
      const doc = {...s, bag, recipes: all.filter((_, i) => bits & (1 << i)).map((r) => r.id)};
      const got = env.dl.asksOf4("cook", doc, world, now).map((a) => a.on).sort();
      const want = all.filter((r, i) => can[i] && bits & (1 << i)).map((r) => `d:${r.id}`).sort();
      must(same(got, want), `持っているレシピ ${doc.recipes}: 候補 ${got}（作れるのは ${want}）`);
      some += got.length > 0;
    }
  }
  must(all.length === 15 && some > 1000, `レシピ ${all.length} 品・候補のある組 ${some}`);
  return true;
});

/**
 * 全部開いた人（60日の並び・替え・望む名所に使う）。
 * @param {object} env 一式
 * @param {number} now いま
 * @param {object} over 上書き
 * @return {{s: object, world: object}} 書類と島
 */
function rich(env, now, over = {}) {
  const {s, world} = stateOf(env, {built: 12, recipes: 3, bag: 3, stage: 5, trips: 0, at: 1, mix: 1, ...over});
  ownAll(s, now - DAY);
  for (const h of Object.keys(s.hobbies)) s.xp[h] = env.K["K-51"].cum[9];
  s.edit = {queue: [], lanes: {}, done: []};
  s.stamina = {v: 1000, at: now};
  s.pets = petsOf(env);
  for (const id of s.pets) s.petState[id] = {bond: 0, energy: 100, energyAt: now, full: 0, fullAt: now, care: {}};
  for (const id of s.recipes) {
    s.bag[`d:${id}:1`] = 9;
    s.dex[`d:${id}`] = now - DAY;
  }
  for (const d of quiz.QUIZ_DISHES4.slice(0, 8)) s.bag[`v:${d.id}:2`] = 9;
  return {s, world};
}

add("QA-1d 編集の依頼は、列に何本待っていても、今日のうちに仕上がる素材にだけ出る（枠の数の全部 × 待ちの本数 0〜K-42 の1つ手前の全部 × 夜の時刻3つ。見張りが別に計算した仕上がりの時刻と同じ。間に合う端は、本物の操作で終わる。V-G02-5）", (env) => {
  const {K} = env;
  const mark = env.rules.plotOrder()[0].id;
  const dish = quiz.QUIZ_DISHES4[5].id;
  const base = stateOf(env, {built: 12, recipes: 0, bag: 0, stage: 5, trips: 0, at: 1, mix: 1}).s;
  const ends = {yes: 0, no: 0};
  for (const lanes of [K["K-43"].initial, ...K["K-43"].tiers]) {
    const world = {island: ISL, landmarks: 0, built: [], tripSlots: 1, stoveTier: 0, editLanes: lanes, open: {}};
    const h = hand(env, world);
    for (const before of env.broken ? [120] : [120, 55, 5]) {
      const now = D0 + DAY - before * MIN;
      const ms = env.gr.editMs4(env.gr.gourmetLevel(base));
      let last = null;
      for (let q = 0; q < K["K-42"]; q++) {
        const s = clone(base);
        s.bag = {[`f:${mark}:3`]: 1};
        s.edit = {queue: Array.from({length: q}, () => ({key: `v:${dish}:1`, at: now})), lanes: {}, done: []};
        const want = now + (Math.floor(q / lanes) + 1) * ms < endOf(now);
        const got = env.dl.asksOf4("edit", s, world, now).some((a) => a.on === `l:${mark}`);
        must(got === want, `枠${lanes}・待ち${q}本・${before}分前: 出せる ${got}（正しくは ${want}）`);
        ends[want ? "yes" : "no"] += 1;
        if (want) last = s;
      }
      if (!last) continue;
      const t = task4("edit", `l:${mark}`, {id: "e-0"});
      last.daily = {day: dayOf(now), at: now, tasks: [t]};
      finish(env, h, last, now, t);
    }
  }
  must(ends.yes > 100 && ends.no > 100, `端を見ていない（出せる ${ends.yes}・出せない ${ends.no}）`);
  return true;
});

add("QA-2 同じ対象が続かない: 60日のどの日も、候補が2つ以上ある種類で、きのうと同じ対象を出さない。直近3日に出した対象は、ほかに候補があるうちは出さない。人が違えば中身も違う（V-G02-6）", (env) => {
  const {s, world} = rich(env, D0);
  const people = [ME, "uidOTHER1", "uidOTHER2"];
  const days = people.map(() => []);
  people.forEach((uid, i) => {
    let cur = clone(s);
    cur.uid = uid;
    const log = [];
    for (let d = 0; d < 60; d++) {
      const now = D0 + d * DAY + 12 * H;
      const h = hand(env, world, uid);
      cur = h.me(cur, now);
      const pools = new Map(env.dl.ASK_KINDS4.map((k) => [k, env.dl.asksOf4(k, cur, world, now)
        .map((a) => a.care ? `${a.on}:${a.care}` : a.on)]));
      const today = cur.daily.tasks.map(onOf);
      for (const target of today) {
        const pool = [...pools.values()].find((p) => p.includes(target)) ?? [];
        const past = log.slice(-3);
        must(pool.length < 2 || !past.at(-1)?.includes(target), `${d + 1}日目: ${target} がきのうと同じ（候補 ${pool.length}）`);
        const free = pool.filter((x) => !past.some((y) => y.includes(x)));
        must(!free.length || !past.some((y) => y.includes(target)), `${d + 1}日目: ${target} が3日のうちに続いた（ほかに ${free.length}）`);
      }
      must(cur.daily.recent.length <= 40, `控えが ${cur.daily.recent.length} 件`);
      log.push(today);
      days[i].push(today.join(","));
    }
    must(new Set(log.flat()).size > 25, `60日で出た対象が ${new Set(log.flat()).size} だけ`);
  });
  const alike = days[0].filter((x, d) => x === days[1][d] || x === days[2][d]).length;
  must(alike <= 1, `人が違っても同じ依頼の日が ${alike}`);
  return true;
});

/** 作って（替えて）から替えない間（島の様子が口ごとに古い1分の、2つ分） */
const REST = 2 * MIN;

add("QA-3 替え: 1つも進んでいない依頼が終えられなくなったら、作って2分たったあとの読み出しで、終えられる別の依頼に替わる（番号も新しい）。操作の頭では替わらない。進めた・終えた依頼、前の形の依頼は替わらない（V-G02-9）", (env) => {
  let n = 0;
  for (let d = 0; d < 40; d++) {
    const now = D0 + d * DAY + 10 * H;
    const {s, world} = rich(env, now);
    s.uid = `uidSWAP${d}`;
    const h = hand(env, world, s.uid);
    const cur = h.me(s, now);
    const i = cur.daily.tasks.findIndex((t) => t.type === "cook" &&
      Object.keys(env.ck.recipe4(t.on.slice(2)).uses).some((f) => regional(env).includes(f)));
    if (i < 0) continue;
    n += 1;
    const lost = clone(cur);
    for (const f of regional(env)) delete lost.bag[`m:${f}`];
    /* 操作の頭では替わらない */
    const p = h.view(lost, now).gather.points[0];
    const g = h.act(lost, {type: "gather", point: p.id}, now);
    must(g.ok && g.s.daily.tasks[i].id === cur.daily.tasks[i].id, "操作の頭で依頼が替わった");
    /* 次の読み出しで替わり、ほかの依頼は動かない */
    const at = now + REST;
    must(same(h.me(lost, at - 1000).daily, cur.daily), "作ったばかりの依頼が替わった");
    const next = h.me(lost, at);
    const t = next.daily.tasks[i];
    must(t.id !== cur.daily.tasks[i].id && t.on !== cur.daily.tasks[i].on && t.n === 0, "終えられない依頼が替わらない");
    must(new Set(next.daily.tasks.map((x) => x.id)).size === next.daily.tasks.length, "番号が重なった");
    must(new Set(next.daily.tasks.map((x) => slotOf(env, x))).size === next.daily.tasks.length, "替えたら同じ種類が2件になった");
    next.daily.tasks.forEach((x, j) => must(j === i || same(x, cur.daily.tasks[j]), "終えられる依頼まで替わった"));
    must(same(h.me(next, at + REST).daily, next.daily), "替えたあとも、読み出すたびに替わる");
    finish(env, h, next, at, t);
    /* 進めた・終えた・前の形の依頼は、そのまま */
    for (const over of [{n: 1, need: 2}, {n: 1, done: now, op: "x"}, {on: undefined}]) {
      const kept = clone(lost);
      Object.assign(kept.daily.tasks[i], over);
      must(same(h.me(kept, at).daily, kept.daily), `替えてはいけない依頼が替わった: ${JSON.stringify(over)}`);
    }
    /* 前の章の島を訪ねているあいだは替えない（行き来で引き直せない） */
    const away = {...clone(lost), away: "nordic"};
    must(same(h.me(away, at).daily.tasks, away.daily.tasks), "訪ねているあいだに替わった");
  }
  must(n >= 8, `旅先の食材を使う料理の依頼が ${n} 日だけ`);
  return true;
});

add("QA-21 待てば終えられる依頼は替わらない: 旅の依頼があるのに別の街へ出して旅枠がふさがっても、荷物が届いて出直せば今日届くなら替えない（届いたまま受け取っていなくても同じ）。出直しても今日届かなければ替わる。世話の依頼は、ほかの世話で元気が無くなっても替えない（V-G02-9。別の街へ出すだけで依頼を引き直せた）", (env) => {
  const ride = {ride: "walk"};
  let trips = 0;
  let pets = 0;
  for (let d = 0; d < 40; d++) {
    const now = D0 + d * DAY + 10 * H;
    const {s, world} = rich(env, now);
    s.uid = `uidWAIT${d}`;
    const h = hand(env, {...world, tripSlots: 1}, s.uid);
    const cur = h.me(s, now);
    const at = now + REST + MIN;
    const end = D0 + (d + 1) * DAY;
    const i = cur.daily.tasks.findIndex((t) => t.type === "trip");
    if (i >= 0) {
      const t = cur.daily.tasks[i];
      const city = h.view(cur, now).travel.cities.find((c) => c.open && `t:${c.id}` !== t.on).id;
      const go = h.act(cur, {type: "trip.go", city, ...ride}, at);
      must(go.ok, `旅に出られない（${go.why}）`);
      const [away] = Object.values(go.s.trips);
      must(away.endsAt < end - 5 * H, "戻る前に日が替わる旅で確かめている");
      for (const later of [at + 1000, away.endsAt + MIN]) {
        const next = h.me(go.s, later);
        must(next.daily.tasks[i].id === t.id, `別の街へ旅に出したら、旅の依頼が替わった（${t.on}）`);
      }
      /* 枠が今日のうちに空かなければ、終えられないので替わる */
      const late = clone(go.s);
      for (const x of Object.values(late.trips)) x.endsAt = end + H;
      must(h.me(late, at + 1000).daily.tasks[i].id !== t.id, "今日のうちに枠が空かないのに、旅の依頼が残った");
      trips += 1;
    }
    const j = cur.daily.tasks.findIndex((t) => t.type === "pet" && !t.on.endsWith(":feed"));
    if (j >= 0) {
      const tired = clone(cur);
      for (const id of tired.pets) Object.assign(tired.petState[id], {energy: 0, energyAt: at});
      must(h.me(tired, at).daily.tasks[j].id === cur.daily.tasks[j].id, "元気が減っただけで、世話の依頼が替わった");
      pets += 1;
    }
  }
  must(trips >= (env.broken ? 1 : 5) && pets >= (env.broken ? 1 : 5), `旅 ${trips}・世話 ${pets} 日だけ`);
  return true;
});

add("QA-4 撮影の依頼の名所は、次の1回で必ず撮れる（撮れる名所の全部 × 習熟度の全部 × 乱数）。撮り終えたあとと、撮れない名所の依頼では、いつもの抽選に戻る（V-G02-9）", (env) => {
  const marks = env.rules.plotOrder().map((p) => p.id);
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now, {built: marks.length});
  const h = hand(env, world);
  const base = h.me(s, now);
  const ask = (lm, over = {}) => ({...base, daily: {...base.daily, tasks: [
    task4("photo", `l:${lm}`, {id: "x-0", ...over})]}});
  /* 影は、撮り始めの種ではなく、本人・島・枠・その枠を何回撮ったかで決まる（決定の記録 0135）。枠の回数を替えて、抽選を回す */
  const stir = (doc, n) => {
    const at = doc.local[world.island] ??= {};
    at.shade = Object.fromEntries([0, 1, 2].map((i) => [String(i), {lm: "", n}]));
    return doc;
  };
  let hit = 0;
  for (let lv = 1; lv <= env.K["K-51"].cap; lv++) {
    marks.forEach((lm, order) => {
      const open = lv >= env.ph.unlockLv(order);
      const free = new Set();
      for (const seed of env.broken ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]) {
        const doc = stir(structuredClone(ask(lm)), seed);
        doc.xp = {...doc.xp, photo: env.K["K-51"].cum[lv - 1]};
        const r = h.act(doc, {type: "photo.start"}, now, seed * 97);
        must(r.ok, `始められない（${r.why}）`);
        const got = r.s.play.photo.plan.lm;
        must(!open || got === lm, `Lv${lv}: ${lm} の依頼があるのに ${got} が出た`);
        if (open) hit += 1;
        else free.add(got);
        const over = h.act(stir({...structuredClone(ask(lm, {n: 1, done: now, op: "y"})), xp: doc.xp}, seed), {type: "photo.start"}, now, seed * 97);
        free.add(over.s.play.photo.plan.lm);
      }
      must(free.size > 1, `Lv${lv}: 依頼が無いのに、いつも同じ名所が出る`);
    });
  }
  must(hit > (env.broken ? 100 : 500), `見た組が ${hit} だけ`);
  return true;
});

add("QA-9 切り替えの日: 前の版が作った種類だけの依頼（対象が null・拾う・揺する）は、その日の終わりまで種類だけで進み、報酬が付き、作り直さない。次の日から名指しになる（V-F01-6）", (env) => {
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now);
  const h = hand(env, world);
  const old = [["gather", "pick"], ["gather", "shake"], ["trip", null], ["cook", null], ["dine", null], ["photo", null],
    ["edit", null], ["pet", null]];
  const DO = {pick: ["gather", "m:tomato"], shake: ["gather", "m:carrot"], trip: ["trip", "t:sofia"], cook: ["cook", "d:ajillo"], dine: ["dine", "o:bakery"],
    photo: ["photo", "l:white-stairs"], edit: ["edit", "o:bakery"], pet: ["pet", `p:${petsOf(env)[0]}:bath`]};
  const doc = {...clone(s), daily: {day: dayOf(now), at: now - H, tasks: old.map(([type, target], i) =>
    ({id: `${dayOf(now)}-${i}`, type, target, need: 1, n: 0, done: null, op: null}))}};
  let cur = h.me(doc, now);
  must(same(cur.daily, doc.daily), "前の版の依頼を、読み出しで替えた");
  must(h.view(cur, now).daily.tasks.every((t, i) => t.on === undefined && t.target === old[i][1]), "前の形の依頼に、対象が付いた");
  old.forEach(([type, target], i) => {
    const kind = target ?? type;
    const x0 = cur.residentXp;
    const did = didFor(task4(...DO[kind]));
    const p = {uid: ME, now, world, seed: 1, op: `op-old-${i}`, place: "trial"};
    env.en.credit(cur, [kind === "shake" ? {...did, ev: "shake"} : did], p);
    must(cur.daily.tasks[i].done === now, `${kind}: 前の形の依頼が進まない`);
    must(cur.daily.tasks.slice(i + 1).every((t) => t.n === 0), `${kind}: 別の種類の依頼まで進んだ`);
    must(cur.residentXp - x0 === env.K["K-06"].xp, `${kind}: 報酬が付かない`);
  });
  cur = h.me(cur, now + DAY);
  must(cur.daily.day === dayOf(now + DAY) && cur.daily.tasks.every((t) => /^[mtdolps]:./.test(onOf(t) ?? "")), "次の日も種類だけの依頼が出た");
  return true;
});

add("QA-9b 名指しの依頼は、違う対象では進まない（トマトの依頼は、小麦を拾っても進まない）。画面には、対象の鍵 `on`・採集の動き・世話を返し、前の画面が読む `target` は前の値のまま（V-G02-4）", (env) => {
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now);
  const h = hand(env, world);
  const rows = [["gather", "m:tomato", "m:flour", "pick"], ["gather", "m:carrot", "m:olive", "shake"], ["trip", "t:sofia", "t:tirana", null],
    ["cook", "d:ajillo", "d:biryani", null], ["dine", "s:s1", "s:s2", null], ["dine", "s:any", null, null],
    ["photo", "l:white-stairs", `l:${env.rules.plotOrder()[1].id}`, null], ["edit", "o:bakery", "l:white-stairs", null],
    ["pet", `p:${petsOf(env)[0]}:bath`, `p:${petsOf(env)[0]}:walk`, null], ["pet", `p:${petsOf(env)[0]}:pet`, `p:${petsOf(env)[1]}:pet`, null]];
  for (const [type, target, other, was] of rows) {
    const cur = {...clone(s), daily: {day: dayOf(now), at: now, tasks: [task4(type, target, {id: "z-0"})]}};
    const c = {uid: ME, now, world, seed: 1, op: "op-named", place: "trial"};
    if (other) env.en.credit(cur, [didFor(task4(type, other))], c);
    must(cur.daily.tasks[0].n === 0, `${target} の依頼が、${other} で進んだ`);
    env.en.credit(cur, [didFor(task4(type, target))], c);
    must(cur.daily.tasks[0].done === now, `${target} の依頼が、その対象で進まない`);
    const [v] = h.view(cur, now).daily.tasks;
    must(v.target === was && `${v.on}${v.care ? `:${v.care}` : ""}` === target, `画面に返す形: ${JSON.stringify(v)}`);
    must((v.verb !== undefined) === (type === "gather") && (v.care !== undefined) === (type === "pet"), `動き・世話: ${JSON.stringify(v)}`);
  }
  /* 切り替えの日にもう出ている、料理を名指しした食事の依頼は、その料理の通りの依頼として読む（どの店で食べても終わる） */
  const [one, two, far] = ["s1", "s1", "s2"].map((id, i) => env.gr.castOf4(env.streets.find((x) => x.id === id))[i % 2].id);
  const cur = {...clone(s), daily: {day: dayOf(now), at: now, tasks: [{id: "z-1", type: "dine", target: null, need: 1, n: 0, done: null, op: null, on: `o:${one}`}]}};
  const c = {uid: ME, now, world, seed: 1, op: "op-olddish", place: "trial"};
  must(h.view(cur, now).daily.tasks[0].on === "s:s1", `料理の名指しを、通りの依頼として見せない（${JSON.stringify(h.view(cur, now).daily.tasks[0])}）`);
  env.en.credit(cur, [{ev: "dine", on: `o:${far}`}], c);
  must(cur.daily.tasks[0].n === 0, "ほかの通りの料理で進んだ");
  env.en.credit(cur, [{ev: "dine", on: `o:${two}`}], c);
  must(cur.daily.tasks[0].done === now, "同じ通りの別の料理で終わらない");
  return true;
});

add("QA-22 食事の依頼は、通り1つか「どこかの通り」だけを名指しし、料理を名指ししない。出すのは、その通りのレシピを2つ以上（ティラナの通りはスフラキ1つでよい）持ち、その日の終わりまでに入れる店があと K-07 の回数より多く現れるときだけ。依頼があっても、現れる店は変わらない（V-G02-5・V-G02-6・V-G02-9）", (env) => {
  const {s, world} = rich(env, D0);
  const souvlaki = quiz.QUIZ_DISHES4.find((d) => d.name.includes("スフラキ")).id;
  const all = quiz.QUIZ_DISHES4.map((d) => d.id);
  const cast = Object.fromEntries(env.streets.map((st) => [st.id, env.gr.castOf4(st).map((d) => d.id)]));
  const r = dice(22);
  const got = {yes: 0, no: 0, any: 0};
  const shops = (doc, now) => env.streets.map((st) => env.gr.shopsOf4(doc, ISL, EATS, st, now, now + 2 * H).map((e) => `${e.id} ${e.dish} ${e.openAt} ${e.closeAt}`));
  for (let i = 0; i < 160; i++) {
    /* 日が替わる前の3時間を多めに見る（回数が足りるかの境目がある） */
    const now = D0 + i * DAY + (i % 2 ? 21 * H + Math.floor(r() * 175) * MIN : Math.floor(r() * 20 * H));
    const own = i % 5 === 0 ? [souvlaki] : all.filter(() => r() < 0.3);
    const doc = clone(s);
    for (const id of all) delete doc.story.done[`dish:${id}`];
    for (const id of own) doc.story.done[`dish:${id}`] = now - DAY;
    /* この見張りが別に数える: その日の終わりまでに現れる、入れる店 */
    const meets = (st) => env.gr.shopsOf4(doc, ISL, EATS, st, now, endOf(now)).filter((e) => own.includes(e.dish)).length;
    const want = env.streets.filter((st) => {
      const mine = cast[st.id].filter((id) => own.includes(id));
      return (mine.length >= 2 || mine.includes(souvlaki)) && meets(st) >= env.K["K-07"].dineMeets;
    }).map((st) => `s:${st.id}`);
    const total = env.streets.reduce((n, st) => n + meets(st), 0);
    const ok = want.length ? want : total >= env.K["K-07"].dineMeets ? ["s:any"] : [];
    const asks = env.dl.asksOf4("dine", doc, world, now).map((a) => a.on);
    must(same([...asks].sort(), [...ok].sort()), `${i}: 持っている ${own}・${new Date(now + 9 * H).toISOString().slice(11, 16)}: 出せる ${asks}（正しくは ${ok}）`);
    got[want.length ? "yes" : ok.length ? "any" : "no"] += 1;
    const asked = {...clone(doc), daily: {day: dayOf(now), at: now, tasks: ok.slice(0, 1).map((on) => task4("dine", on, {id: "d-0"}))}};
    must(same(shops(asked, now), shops(doc, now)), "依頼があると、現れる店が変わった");
  }
  must(env.broken || Object.values(got).every((n) => n >= 5), `端を見ていない（${JSON.stringify(got)}）`);
  return true;
});

add("QA-14 導入クエストの手順にも、対象を1つ名指しして返す（遊びの手順の全部。遊びでない手順は null）。名指しどおりに遊べば終わる。「料理を10回」は、作るたびに別の料理の名前になる（物語の仕様 VS-12-1）", (env) => {
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now);
  const PLAY = {pick: "m", shake: "m", dispatch: "t", receiveTrip: "t", trip2city: "t", dispatch2: "t", cook: "d", cook2: "d", "n:cook:10": "d",
    media1: "[sl]", media2: "[sl]", enqueue: "[ol]", receiveEdit: "[ol]", petCare: "p", sellShop: "[mdvf]", sellMedia: "[ol]", eat: "d"};
  const h = hand(env, world);
  const steps = env.K["K-77"].map((x) => x.ev);
  must(Object.keys(PLAY).every((ev) => steps.includes(ev)), "K-77 に無い手順を見ている");
  for (const ev of steps) {
    const doc = clone(s);
    doc.intro = {done: Object.fromEntries(steps.filter((x) => x !== ev).map((x) => [x, now - DAY])), seen: {}};
    /* 2つ目の街・2回目の旅は、もう1つの街へ旅に出た人の手順 */
    if (/2/.test(ev)) doc.decks = {tirana: {seed: 1, drawn: 0, count: 1}};
    const view = h.view(doc, now);
    const ask = view.asks.ev[ev] ?? null;
    /* 島クエスト・選ぶ所の印が読む種類ごとの一覧に、名指しした対象が必ず入っている */
    must(!ask || ask.type === "sell" || ask.type === "eat" || Object.values(view.asks.can).some((keys) => keys.includes(ask.on)), `${ev} の ${ask?.on} が asks.can に無い`);
    must((ask !== null) === (ev in PLAY), `${ev}: ${JSON.stringify(ask)}`);
    if (!ask) continue;
    must(new RegExp(`^${PLAY[ev]}:.`).test(ask.on), `${ev} の対象が ${ask.on}`);
    if (ask.type === "sell" || ask.type === "eat") {
      /* 名指しした品を、手持ちから1つ */
      const key = Object.keys(doc.bag).find((k) => k === ask.on || `${{v: "o", f: "l"}[k[0]] ?? k[0]}:${k.split(":")[1]}` === ask.on);
      doc.stamina = {v: 0, at: now};
      const r = h.act(doc, ask.type === "sell" ? {type: "shop.sell", key, n: 1} : {type: "dish.eat", key}, now);
      must(r.ok && r.s.intro.done[ev], `${ev}: ${ask.on} を使っても手順が終わらない（${r.why}）`);
      continue;
    }
    const t = task4(ask.type, ask.care ? `${ask.on}:${ask.care}` : ask.on, {id: "s-0"});
    doc.daily = {day: dayOf(now), at: now, tasks: [t]};
    const r = finish(env, h, doc, now, t);
    must(ev.startsWith("n:") || r.s.intro.done[ev], `${ev}: ${ask.on} を遊んでも手順が終わらない`);
  }
  const doc = clone(s);
  doc.intro = {done: Object.fromEntries(steps.slice(0, steps.indexOf("n:cook:10")).map((x) => [x, now - DAY])), seen: {}};
  doc.recipes = doc.recipes.slice(0, 5);
  let cur = {s: doc, now};
  const names = [];
  for (let i = 0; i < 9; i++) {
    const ask = h.view(cur.s, cur.now).asks.ev["n:cook:10"];
    names.push(ask.on);
    cur = play.cook(h, cur.s, ask.on.slice(2), cur.now);
    must(cur.ok, `${ask.on} を作れない（${cur.why}）`);
  }
  must(new Set(names).size === 5 && names.every((x, i) => x !== names[i - 1]), `同じ料理が続いた: ${names}`);
  return true;
});

/* 1つの状態で操作を何度も流す足は、状態をさらに間引く（どちらも、状態の並びの約数でない素数。細工を当てた回は、間引いた並びの中から） */
const THIN = (env) => env.broken ? 5 : 211;

/**
 * 1操作ごとに、画面の読み出し（`me`）を挟む手。人が途中で画面を開き直したり、2分ごとの読み直しが入ったりするのと同じ。
 * @param {object} h 手
 * @return {object} 手
 */
const reload = (h) => ({...h, act(s, body, now, seed) {
  const r = h.act(h.me(s, now), body, now, seed);
  return r.ok ? {...r, s: h.me(r.s, now)} : r;
}});

add("QA-15 始めた1回の途中で画面を開き直しても、依頼は替わらず、終えれば報酬が付く（8つの種類の全部。1操作ごとに読み出しを挟む。材料は1回分だけ。コンロの上の料理は、物語と島クエストの名指しからも消えない。V-G02-9）", (env) => {
  const kinds = new Map();
  everyState(env, ({s, world, now, name}) => {
    const h = hand(env, world);
    const cur = h.me(s, now);
    /* 作ってから時間がたった依頼（替えてよい間に入っている） */
    cur.daily.at = now - H;
    for (const t of cur.daily.tasks) {
      const doc = clone(cur);
      if (t.type === "cook") {
        for (const [f, n] of Object.entries(env.ck.recipe4(t.on.slice(2)).uses)) doc.bag[`m:${f}`] = n;
      }
      const xp = doc.residentXp;
      let r;
      try {
        r = finish(env, reload(h), doc, now, t);
      } catch (e) {
        throw new Error(`${name}: ${t.type} ${onOf(t)} の途中で開き直すと — ${e.message}`);
      }
      must(r.s.residentXp >= xp + env.K["K-06"].xp, `${name}: ${onOf(t)} を終えても、報酬が付かない`);
      kinds.set(slotOf(env, t), (kinds.get(slotOf(env, t)) ?? 0) + 1);
    }
  }, THIN(env));
  must(env.broken || (kinds.size === 8 && Math.min(...kinds.values()) >= 5), `見た種類が足りない: ${JSON.stringify([...kinds])}`);
  /* コンロの上の料理は、材料を使い切っても「いまできる」に残る */
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now);
  const h = hand(env, world);
  for (const id of s.recipes) {
    const doc = {...clone(s), bag: Object.fromEntries(Object.entries(env.ck.recipe4(id).uses).map(([f, n]) => [`m:${f}`, n]))};
    const r = h.act(doc, {type: "cook.start", stove: 1, recipe: id}, now);
    must(r.ok, `${id} を火にかけられない（${r.why}）`);
    must(h.view(r.s, now + 1000).asks.can.cook.includes(`d:${id}`), `火にかけている ${id} が、いまできるものから消えた`);
  }
  return true;
});

add("QA-16 新しい依頼を、前の版のサーバーでも終えられる（前の版は、種類と `target` の字〈拾う・揺する・ほかは空〉だけを見る。版を戻した日・混ざるあいだに、進まない依頼を残さない。8つの種類の全部。V-F01-6）", (env) => {
  const kinds = new Set();
  everyState(env, ({s, world, now, name}) => {
    for (const t of hand(env, world).me(s, now).daily.tasks) {
      const slot = slotOf(env, t);
      const was = {拾う: "pick", "揺する・掘る": "shake"}[slot] ?? null;
      must((t.target ?? null) === was, `${name}: ${onOf(t)} の依頼が、前の版で進まない（target が ${t.target}）`);
      kinds.add(slot);
    }
  }, THIN(env));
  must(env.broken || kinds.size === 8, `見た種類が ${kinds.size}`);
  return true;
});

add("QA-17 建ったばかりの名所の依頼は、島の様子がまだ古い口で読んでも替わらない（口ごとの古さは1分まで。作った直後と、替えた直後の1分59秒まで。V-G02-9）", (env) => {
  const now = D0 + 12 * H;
  const all = env.rules.plotOrder().map((p) => p.id);
  const {s, world} = rich(env, now, {built: all.length});
  const last = all.at(-1);
  const old = {...world, built: all.slice(0, -1), landmarks: all.length - 1};
  const base = hand(env, world).me(s, now);
  for (const [name, d] of [["作った", {at: now}], ["替えた", {at: now - 5 * H, swapped: now}]]) {
    const doc = {...clone(base), daily: {...base.daily, swapped: undefined, ...d, tasks: [task4("photo", `l:${last}`, {id: `${dayOf(now)}-0`})]}};
    for (const ms of [0, 30_000, MIN, REST - 1000]) {
      const v = hand(env, old).me(doc, now + ms);
      must(v.daily.tasks[0].on === `l:${last}`, `${name}${ms / 1000}秒あとに、別の口で読むと替わった`);
    }
    must(hand(env, world).me(doc, now + REST).daily.tasks[0].on === `l:${last}`, "新しい様子で読んでも替わった");
  }
  return true;
});

add("QA-18 前の画面からの操作（本文に印 `named` が無い）は、依頼を種類だけで数える。いまの画面からの操作（印つき）は、対象も合わせる。口を通して見る（前の画面は「食材を拾う」としか見えない。日をまたいで開いたままでも、遊びを無効にしない。V-F01-6）", async (env) => {
  const now = D0 + 12 * H;
  const f = makeDb();
  env.holder.db = f.db;
  const gate = {open: false, testers: new Set([UID.t])};
  const {call} = caller({handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)}, {t: now});
  const path = `gameTrial/${ISL}_${UID.t}`;
  const {s} = rich(env, now);
  s.uid = UID.t;
  const other = (food) => food === "m:tomato" ? "m:flour" : "m:tomato";
  for (const [body, want] of [[{}, 1], [{named: 1}, 0], [{named: 2}, 1]]) {
    f.docs.set(path, {v: {...clone(s), daily: {day: dayOf(now), at: now, tasks: []}}, ver: 0});
    const me = (await call("GET", "/game/v4/me", "Bearer t")).body.me ?? (await call("GET", "/game/v4/me", "Bearer t")).body;
    const p = me.gather.points.find((x) => x.kind === "pick");
    f.docs.get(path).v.daily.tasks = [task4("gather", other(`m:${p.food}`))];
    const r = (await call("POST", "/game/v4/act", "Bearer t", {op: `op-named-${++opN}`, type: "gather", point: p.id, ...body})).body;
    must(r.ok, `採れない（${r.why}）`);
    must(f.docs.get(path).v.daily.tasks[0].n === want, `印 ${JSON.stringify(body)}: 違う対象の遊びで ${f.docs.get(path).v.daily.tasks[0].n} 進んだ（${want} のはず）`);
  }
  return true;
});

add("QA-19 待つだけの時間が1時間より長い依頼は、ほかに出せる依頼が5件あれば出ない。ほかに無ければ出る（件数は減らさない。帰りの遠い旅を持って日をまたいだ人。V-G02-6）", (env) => {
  const now = D0 + 9 * H;
  const w = {island: ISL, landmarks: 0, built: [], tripSlots: 1, stoveTier: 0, editLanes: 2, open: {}};
  const away = (s, ms) => {
    s.trips = {"trip-1": {city: "sofia", ride: "walk", startedAt: now - H, endsAt: now + ms, haul: {items: {"m:tomato": 1}, coins: 1}, rare: null, hit: false, xp: 1, buff: null, old: false}};
    return s;
  };
  let near = 0;
  for (let i = 0; i < 40; i++) {
    const uid = `uidFAR${i}`;
    const {s, world} = rich(env, now);
    s.uid = uid;
    const far = {...world, tripSlots: 1};
    const kinds = (ms) => hand(env, far, uid).me(away(clone(s), ms), now).daily.tasks.map((t) => t.type);
    must(!kinds(4 * H).includes("trip"), "4時間あとに届く旅を、先に出した");
    near += kinds(30 * MIN).includes("trip") ? 1 : 0;
    const first = env.en.fresh4(uid, now, ISL);
    must(hand(env, w, uid).me(away(first, 4 * H), now).daily.tasks.some((t) => t.on === "t:sofia"), "ほかに出せる依頼が無いのに、件数を減らした");
  }
  must(near > 10, `30分で届く旅まで出ない（40人のうち ${near}人）`);
  return true;
});

add("QA-20 編集の候補を数える手間は、素材の数で増えない（書類の写しは2回まで。素材をたくさん持つ人の返事が、4倍遅かった）", (env) => {
  const now = D0 + 12 * H;
  const {s, world} = rich(env, now);
  const real = JSON.parse;
  const all = [...quiz.QUIZ_DISHES4.map((d) => `v:${d.id}:2`), ...env.ph.landmarks4().map((m) => `f:${m.plot.id}:2`)];
  const count = (n) => {
    const doc = clone(s);
    doc.bag = Object.fromEntries(all.slice(0, n).map((k) => [k, 1]));
    let copies = 0;
    JSON.parse = (...a) => ((copies += 1), real(...a));
    let got;
    try {
      got = env.st.editReady4(doc, world, now, now + 20 * DAY);
    } finally {
      JSON.parse = real;
    }
    must(got.size === n, `素材 ${n} 種のうち ${got.size} 種だけ`);
    return copies;
  };
  must(all.length > 30, `素材が ${all.length} 種しか無い`);
  must(count(2) === 2 && count(all.length) === 2, `写しが ${count(2)} → ${count(all.length)} 回`);
  return true;
});

add("QA-23 食事の通りは、入れる店が30分のうちに現れる通りがほかに在れば、待つだけの通りを名指ししない（短く遊ぶ日に終わらない。V-G02-5）", (env) => {
  const {s, world} = rich(env, D0 + 12 * H);
  /* スコピエの通りと、ソフィアとブカレストの通りを2品ずつで名指しできる人（やや珍しい料理だけ持つ通りは、待ちが長い日がある） */
  const own = ["kebapi", "doner", "banitsa", "papanasi"];
  const asks = {soon: 0, slow: 0, none: 0};
  for (let i = 0; i < 160; i++) {
    const now = D0 + (i % 40) * DAY + 9 * H + i * 7 * MIN;
    const doc = clone(s);
    doc.daily = undefined;
    for (const id of quiz.QUIZ_DISHES4.map((d) => d.id)) delete doc.story.done[`dish:${id}`];
    for (const id of own) doc.story.done[`dish:${id}`] = now - DAY;
    const wait = (st) => env.gr.shopsOf4(doc, ISL, EATS, st, now, now + 30 * MIN).some((e) => own.includes(e.dish) && e.openAt < now + 30 * MIN);
    const can = env.dl.asksOf4("dine", doc, world, now).map((a) => a.on.slice(2));
    const near = env.streets.filter((st) => can.includes(st.id) && wait(st)).map((st) => st.id);
    const got = env.dl.makeDaily(doc, world, `uidDINE${i}`, now).tasks.find((t) => t.type === "dine")?.street;
    if (near.length && near.length < can.length) {
      asks.slow += 1;
      must(!got || near.includes(got), `${i}: 30分のうちに入れる店の来ない ${got} を名指しした（来る通りは ${near}）`);
    }
    asks[got ? "soon" : "none"] += 1;
  }
  must(env.broken || (asks.slow >= 5 && asks.soon >= 40), `端を見ていない（${JSON.stringify(asks)}）`);
  return true;
});

/** 前の形の依頼を読む道（`daily.ts` の `hitTask4` の後ろ半分と `byKind`）を消す期限（日本時間） */
const LEGACY_UNTIL = "2027-01-31";

add(`QA-13 前の形の依頼を読む道は、${LEGACY_UNTIL} までに消す（消す条件は「名指しの依頼を本番に出した翌日の0時を過ぎたら」。V-F01-6。過ぎたら、hitTask4 の前の形の分岐・byKind・target の欄と、QA-9・QA-16・QA-18 とこの足を消す）`, (env) => {
  const legacy = env.dl.hitTask4({type: "cook", target: null}, {kind: "cook", on: "d:ajillo"}) ||
    env.dl.hitTask4(task4("cook", "d:biryani"), {kind: "cook", on: "d:ajillo"}, true);
  const today = env.today ?? dayOf(Date.now());
  must(!legacy || today <= LEGACY_UNTIL, `期限 ${LEGACY_UNTIL} を過ぎた（きょう ${today}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, ...pairs) => ({[rel]: pairs});
const DAILY = "game/v4/daily";
const breaks = {
  "as-bag": {why: "旅先の食材が手元に無くても、料理の依頼を出す",
    patches: B(DAILY, [">= n);", ">= 0);"]), red: ["QA-1a", "QA-1b", "QA-1c", "QA-3"]},
  "as-level": {why: "撮影の依頼で、名所が建っているか・布・習熟度を見ない",
    patches: B(DAILY, [".some((x) => x.m.plot.id === id)", ".length >= 0"]), red: ["QA-1a", "QA-1b", "QA-15"]},
  "as-trip": {why: "旅枠と、荷物が今日届くかを見ない",
    patches: B(DAILY, ["return (0, travel_1.tripReady4)(s, id, (_a = world.tripSlots) !== null && _a !== void 0 ? _a : 1, now, keep) < end;",
      "return !!((_a = s.hobbies) === null || _a === void 0 ? void 0 : _a.travel);"]), red: ["QA-1a", "QA-1b", "QA-15", "QA-19", "QA-21"]},
  "as-edit": {why: "編集が今日のうちに仕上がるかを見ない",
    patches: B("game/v4/studio", ["settleEdit(t, lanes, end - 1);", "settleEdit(t, lanes, end + 1e10);"]), red: ["QA-1d"]},
  "as-care": {why: "その世話がいまできるかを見ない",
    patches: B(DAILY, ["return !!a.care &&\n                (0, pet_1.careOpen4)(s, id, a.care, world.island, keep ? end - 1 : now);", "return !!a.care;"]), red: ["QA-1a", "QA-1b", "QA-15"]},
  "as-order": {why: "開いた種類を、1つおきにしか出さない（はじめの日が3件にならない）",
    patches: B(DAILY, ["const rows = o.kinds.map(", "const rows = o.kinds.filter((k) => k !== \"trip\").map("]), red: ["QA-1a", "QA-1b", "QA-19", "QA-21"]},
  "as-recent": {why: "出した対象の控えを読まない",
    patches: B(DAILY, ["(_b = (_a = s.daily) === null || _a === void 0 ? void 0 : _a.recent) !== null && _b !== void 0 ? _b : []", "[]"]), red: ["QA-2"]},
  "as-head": {why: "操作で使ったあと、数える前に依頼を替える",
    patches: B("game/v4/engine", ["for (const d of did) {\n        (0, level_1.noteEvent)(s, d.ev);",
      "for (const d of did) {\n        (0, daily_1.swapDaily4)(s, c.world, c.uid, c.now);\n        (0, level_1.noteEvent)(s, d.ev);"]), red: ["QA-1a", "QA-1b", "QA-1d", "QA-15"]},
  "as-keep": {why: "進めた依頼も替える",
    patches: B(DAILY, ["if (!a || t.n > 0 || t.done !== null ||", "if (!a ||"]), red: ["QA-3", "QA-15"]},
  "as-wait": {why: "旅枠がふさがった・元気が減っただけで、待てば終えられる依頼を替える",
    patches: B(DAILY, ["canDo4(a, s, world, now, (0, day_1.dayEnd4)(now), true)", "canDo4(a, s, world, now)"]), red: ["QA-21"]},
  "as-wish": {why: "撮影が、望む名所を受け取らない",
    patches: B("game/v4/photo", ["`l:${x.m.plot.id}` === wish", "false"]),
    /* 物語の手順に、名所を撮る手順は無い（QA-14 は、望む名所に掛からない） */
    red: ["QA-1a", "QA-1b", "QA-4", "QA-15"]},
  "as-old": {why: "前の版の、種類だけの依頼を数えない",
    patches: B(DAILY, ["return ((_c = t.target) !== null && _c !== void 0 ? _c : null) === ((_d = d.spot) !== null && _d !== void 0 ? _d : null);",
      "return false;"]), red: ["QA-9", "QA-18"]},
  "as-intro": {why: "導入クエストの料理を、作った回数で替えない",
    patches: B(DAILY, ["if (kind === \"cook\")", "if (false)"]), red: ["QA-14"]},
  "as-play": {why: "始めた1回を「終えられる」に数えない",
    patches: B(DAILY, ["if (playing4(s).some((p) => p.type === a.type &&\n        (p.on === a.on || a.on === ANY_STREET)))", "if (false)"]), red: ["QA-15"]},
  "as-field": {why: "名指しの対象を、前の版が種類を読む欄 `target` に書く",
    patches: B(DAILY, ["target: a.type === \"gather\" ? kindOf4(a) : null", "target: targetOf4(a)"]), red: ["QA-3", "QA-16"]},
  "as-stale": {why: "作った直後・替えた直後でも依頼を替える",
    patches: B(DAILY, ["const SWAP_REST_MS = 2 * coop_1.ROLL_MS4;", "const SWAP_REST_MS = 0;"]), red: ["QA-3", "QA-17"]},
  "as-bykind": {why: "前の画面からの操作も、対象まで合わせる",
    patches: B(DAILY, ["const a = byKind ? null : askOf4(t);", "const a = askOf4(t);"]), red: ["QA-18"]},
  "as-mark": {why: "いまの画面の印を見ずに、いつも種類だけで数える",
    patches: B("game/v4/http4", ["q.body[engine_1.NAMED_MARK4] === 1", "false"]), red: ["QA-18"]},
  "as-long": {why: "長く待つ旅を、先に出す",
    patches: B(DAILY, ["const LONG_WAIT_MS = 60 * 60000;", "const LONG_WAIT_MS = Infinity;"]), red: ["QA-19"]},
  "as-far": {why: "入れる店が長く来ない通りも、同じ順で名指しする",
    patches: B(DAILY, ["const DINE_WAIT_MS = 30 * 60000;", "const DINE_WAIT_MS = 24 * 60 * 60000;"]), red: ["QA-23"]},
  "as-copy": {why: "素材ごとに書類の全部を写す",
    patches: B("game/v4/studio", ["for (const key of held)", "for (const key of held.map((k) => (copy(), k)))"]), red: ["QA-20"]},
  "as-late": {why: "期限を過ぎても、前の形の依頼を読む道が残っている",
    patches: {today: "2027-02-01"}, red: ["QA-13"]},
  "as-meet": {why: "食事の依頼を、その日のうちにあと1回しか会えなくても出す",
    patches: B(DAILY, ["return n >= most;", "return n >= 1;"]), red: ["QA-22"]},
  "as-one": {why: "その通りのレシピが1つでも、通りを名指しする",
    patches: B(DAILY, ["return own.length >= 2 ||", "return own.length >= 1 ||"]), red: ["QA-22"]},
  "as-any": {why: "名指しの依頼を、種類だけで数える",
    patches: B(DAILY, ["return a.on === d.on && ", "return "]), red: ["QA-1a", "QA-3", "QA-9b", "QA-15", "QA-18"]},
};

const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
if (!existsSync(new URL("./game_v4_asks_rest_selftest.mjs", import.meta.url))) blind("残りの対照を回す game_v4_asks_rest_selftest.mjs が無い");
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({title: "島のくらし Ver.4 の名指しのデイリー（決定の記録 0126）", checks, breaks, envOf, mustPass: checks.length,
  /* 1周が7〜10秒で対照が22本。1本ずつだと、混んだ箱で回し役の上限（300秒）に当たった（2026-12-25）。3本ずつ並べても
     GitHub の箱で 294秒かかったので、対照を2つの見張りに分ける */
  jobs: 3, part: [Number(process.env.ASKS_PART ?? 1), 2]});
