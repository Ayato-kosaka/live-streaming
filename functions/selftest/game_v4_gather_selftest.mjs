/**
 * **島のくらし Ver.4 の基本採集・スタミナ・採集ポイントのクールダウンが、仕様（`docs/island-game-v4.md`
 * 6章・7章・8章）どおりか。**（段3。#1764）
 *
 *     node functions/selftest/game_v4_gather_selftest.mjs
 *     BREAK=ga-twice node functions/selftest/game_v4_gather_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **採集とスタミナの式は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1・SIM-2。試算と実装で
 * 数が違うと、試算の制約が通っても本番で崩れるため）。
 *
 * 足（確かめ）は条ごと。名前の頭は 基本採集 GA・スタミナ ST（島の休む場所で休む K-75 を含む）・
 * あとの段が払う口 PAY・試算との突き合わせ SIM。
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
    cd: one("game/v4/cooldown"),
    st: one("game/v4/stamina"),
    ga: one("game/v4/gather"),
    lv: one("game/v4/level"),
    pl: one("game/v4/play"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    cat: one("game/v4/catalog"),
    rules: one("game/rules.gen"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
    /** 見本の部品の `make` を呼んだ回数 */
    made: {n: 0},
  };
  env.real = env.en.registry(env.parts.PARTS);
  env.reg = env.en.registry([...env.parts.PARTS, samplePart(env)]);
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
const ME = "uidSELFTESTGATHERGATHERGATH";
const OTHER = "uidSELFTESTOTHEROTHEROTHERO";
const W1 = {island: ISL, landmarks: 1, eats: EATS};
const KINDS = ["pick", "shake"];

let opN = 0;
const newOp = () => `op-gather-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 種つきの乱数（mulberry32。見張りの遊び方を回すたびに同じにする）。
 * @param {number} seed 種
 * @return {Function} 0 以上 1 未満
 */
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
/** 始めた人の書類（その日のデイリーは空にして、採集の数えだけを見る） */
function quiet(env, c = ctx()) {
  const s = env.en.fresh4(c.uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  return me(env, s, c);
}
/** 料理を覚え終えた人（覚えているあいだは、拾う食材ごとに1つは必ず出ているので、戻りの時間が変わる。GA-12） */
const grown = (env, s) => {
  const count = env.lv.introSteps().find((x) => {
    const k = env.lv.condOf(x.ev);
    return k.kind === "count" && k.hobby === "cook";
  });
  s.intro.done[count.ev] = T0;
  need(env.lv.learnCook4(s) === null, "見本の前提: 料理を覚え終えていない");
  return s;
};
/** 画面に返す形の採集の欄。画面ぜんぶ（`view4`）を何百回も作ると重いので、その欄を直に読む。同じことは GA-1 が確かめる */
const view = (env, s, c = ctx()) => env.ga.gatherView(s, c.world.island, c.uid, c.now);
const gather = (p) => ({type: "gather", point: p.id ?? p});
/** 同時に出ているポイントの数（K-08 から、この見張りが組む） */
const wantN = (K, kind) => {
  const g = K["K-08"];
  return Math.max(1, Math.round((kind === "pick" ? g.pickSpots : g.shakeSpots) * g.activeShare));
};
const spotsN = (K, kind) => (kind === "pick" ? K["K-08"].pickSpots : K["K-08"].shakeSpots);
const cdMs = (K, kind) => (kind === "pick" ? K["K-09"].pickMin : K["K-09"].shakeMin) * MIN;
const stepMs = (K) => K["K-13"].secPerPoint * 1000;

/**
 * 見張りだけの部品（あとの段の美食家・名所写真家が `beginPaid` を使う形の見本と、スタミナの見張りを
 * 確かめる行儀の悪い操作）。
 * @param {object} env 一式
 * @return {object} 部品
 */
function samplePart(env) {
  const {en, st, pl, cd} = env;
  const start = (type, slot, use) => en.defineOp({
    type, stamina: use,
    parse: () => ({}),
    run(s, _b, c) {
      const r = st.beginPaid(s, slot, use, c.now, () => {
        env.made.n += 1;
        /* 品の表に在る料理と名所（無いものは、取引の頭が続けられない1回として終わらせる。`repair4.ts`） */
        return {id: c.op, seed: c.seed >>> 0, plan: {answer: 1, dish: "byrek", lm: "white-stairs"}, paid: {seat: 1}};
      });
      if ("why" in r) return {ok: false, why: r.why};
      return {ok: true, got: {resumed: r.resumed,
        play: pl.publicPlay(r.play, 1, () => ({choices: 3}))}};
    },
  });
  const end = (type, slot) => en.defineOp({
    type, parse: () => ({}),
    run(s) {
      return pl.endPlay(s, slot) ? {ok: true, got: {}} : {ok: false, why: "no-play"};
    },
  });
  /* スタミナを書いていないのに減らす・量を違えて減らす・コインで戻す（どれも受け口が断るはず） */
  const drain = (type, use, n) => en.defineOp({
    type, ...(use ? {stamina: use} : {}),
    parse: () => ({}),
    run(s, _b, c) {
      const m = cd.meterUse(s.stamina, n, cd.staminaRule(), c.now);
      if (!m) return {ok: false, why: "stamina"};
      s.stamina = m;
      return {ok: true};
    },
  });
  const buy = en.defineOp({
    type: "bad.buy", parse: () => ({}),
    run(s, _b, c) {
      s.coins -= 10;
      s.stamina = cd.meterAdd(s.stamina, 20, cd.staminaRule(), c.now);
      return {ok: true};
    },
  });
  /* 休み始めた時刻を前にずらして書く（休んだことにして戻す。受け口が断るはず） */
  const rest = en.defineOp({
    type: "bad.rest", parse: () => ({}),
    run(s, _b, c) {
      s.rest = {at: c.now - H};
      return {ok: true};
    },
  });
  const eat = en.defineOp({
    type: "good.eat", stamina: "eat", parse: () => ({}),
    run(s, _b, c) {
      return st.eatStamina(s, st.eatGain(3, 1), c.now) ? {ok: true} : {ok: false, why: "full"};
    },
  });
  return {
    name: "sample",
    next: en.NEVER4,
    ops: [start("paid.dine", "gourmet", "dine"), start("paid.photo", "photo", "photo"),
      end("paid.dineEnd", "gourmet"), end("paid.photoEnd", "photo"),
      drain("bad.drain", null, 5), drain("bad.wrong", "dine", 5), buy, rest, eat],
  };
}

/* ---------------------------------------------------------------- 口 */

/**
 * 偽の置き場を作る。
 * @return {object} 偽の置き場
 */
function seedDb() {
  return makeDb();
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

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 基本採集（6章） ---------------- */

add("GA-1 押すと採れて持ち物に入る。1操作で終わり、ミニゲームも道具も持たない（V-D01-1・V-D01-7・V-D02-1）", (env) => {
  const c = ctx();
  const s0 = quiet(env, c);
  const g = view(env, s0, c);
  need(same(env.en.view4(s0, c, env.reg).gather, g), "画面ぜんぶ（view4）の採集の欄が、その欄だけの読み出しと違う");
  for (const kind of KINDS) {
    const p = g.points.find((x) => x.kind === kind);
    need(p, `${kind} のポイントが1つも出ていない`);
    const r = act(env, s0, gather(p), c);
    need(r.ok, `${kind} を採れない（${r.why}）`);
    const got = r.got.gathered;
    const key = `m:${p.food}`;
    need(got.food === p.food && got.point === p.id, "画面に出した食材と、採れた食材が違う");
    need(got.n > 0 && (r.s.bag[key] ?? 0) - (s0.bag[key] ?? 0) === got.n && r.s.bagAt[key] === c.now,
      `${kind}: 持ち物に入らない`);
    need(view(env, r.s, c).have[p.food] - g.have[p.food] === got.n, `${kind}: 画面の持ち物の数が増えない`);
    need(!Object.keys(r.s.play ?? {}).length, `${kind}: ミニゲームの1回を作った`);
    const added = Object.keys(r.s).filter((k) => !(k in s0));
    need(!added.length, `書類に欄が増えた（道具・耐久など）: ${added.join(",")}`);
    const lk = Object.keys(r.s.local[ISL]).filter((k) => !["points", "seats", "shots", "spots"].includes(k));
    need(!lk.length, `採集の待ちに欄が増えた: ${lk.join(",")}`);
  }
  const part = env.parts.PARTS.find((x) => x.name === "gather");
  need(part && part.ops.length === 1 && part.ops[0].type === "gather" && !part.ops[0].hobby,
    "採集の操作が1つでない・趣味に縛られている");
  const id = g.points[0].id;
  const pr = env.en.parseAct4({type: "gather", op: newOp(), point: id, tool: "axe", durability: 3}, env.reg);
  need(pr && same(pr.act.body, {point: id}), "本文の point の外（道具など）を読んだ");
  need(env.en.parseAct4({type: "gather", op: newOp()}, env.reg) === null, "point の無い本文を受けた");
  need(env.en.parseAct4({type: "gather", op: newOp(), point: "pick-99"}, env.reg) === null,
    "無いポイントの番号を受けた");
  return true;
});

add("GA-2 拾うはスタミナを使わず、揺する・掘るは K-12 だけ使う。どちらかはポイントで決まる（V-D01-2）", (env) => {
  const K = env.K;
  const c = ctx();
  need(K["K-12"].pick === 0, "K-12 の拾うが 0 でない（仕様は 0 で固定）");
  const zero = quiet(env, c);
  zero.stamina = {v: 0, at: c.now};
  const g = view(env, zero, c);
  const pick = g.points.find((x) => x.kind === "pick");
  const shake = g.points.find((x) => x.kind === "shake");
  need(pick.cost === 0 && shake.cost === K["K-12"].shake, "画面に出す使う量が K-12 と違う");
  const a = act(env, zero, gather(pick), c);
  need(a.ok && env.st.staminaNow(a.s, c.now) === 0 && a.got.gathered.stamina === 0,
    `スタミナ 0 で拾えない・拾うでスタミナを使った（${a.why}）`);
  const b = act(env, zero, gather(shake), c);
  need(!b.ok && b.why === "stamina", `スタミナ 0 で揺する・掘るを断らない（${b.why}）`);
  const full = quiet(env, c);
  const d = act(env, full, gather(shake), c);
  need(d.ok && env.st.staminaNow(d.s, c.now) === K["K-11"] - K["K-12"].shake &&
    d.got.gathered.stamina === K["K-12"].shake, "揺する・掘るで使う量が K-12 と違う");
  for (const p of g.points) {
    need(p.id.startsWith(`${p.kind}-`), `種類がポイントの番号で決まらない: ${p.id}`);
    need(p.kind === "pick" ? p.verb === "pick" : ["shake", "dig"].includes(p.verb),
      `見分けの札が種類と合わない: ${p.id} ${p.verb}`);
  }
  return true;
});

add("GA-3 ポイントは本人だけのもので、同時に出るのは K-08 の割合。戻る場所は入れ替わり、重ならず、開き直しても変わらない（V-D01-3）", async (env) => {
  const K = env.K;
  const run = (uid) => {
    let s = quiet(env, ctx({uid}));
    const R = rand(11);
    const seen = {pick: new Set(), shake: new Set()};
    const trace = [];
    let t = T0;
    for (let k = 0; k < 500; k++) {
      t += Math.floor(R() * 4 * MIN);
      const c = ctx({uid, now: t});
      const g = view(env, s, c);
      for (const kind of KINDS) {
        const vis = g.points.filter((p) => p.kind === kind);
        need(vis.length + g.waiting[kind].n === wantN(K, kind),
          `${kind}: 出ている ${vis.length} と待ち ${g.waiting[kind].n} の和が K-08 の ${wantN(K, kind)} でない`);
        const at = vis.map((p) => p.spot);
        need(new Set(at).size === at.length, `${kind}: 同じ場所に2つ出た（${at.join(",")}）`);
        need(at.every((x) => Number.isInteger(x) && x >= 0 && x < spotsN(K, kind)), `${kind}: 場所の数の外に出た`);
        for (const x of at) seen[kind].add(x);
      }
      need(same(view(env, me(env, s, c), c).points, g.points), "開き直すと場所が変わった");
      trace.push(g.points.map((p) => `${p.id}@${p.spot}`).join(" "));
      const can = g.points.filter((p) => p.kind === "pick" || g.canShake);
      if (can.length && R() < 0.7) {
        const r = act(env, s, gather(can[Math.floor(R() * can.length)]), c);
        need(r.ok, `出ているポイントを採れない（${r.why}）`);
        s = r.s;
      }
    }
    return {trace, seen};
  };
  const a1 = run(ME);
  const a2 = run(ME);
  const b = run(OTHER);
  need(same(a1.trace, a2.trace), "同じ人が同じ順で遊んで、出る場所が変わった（決まっていない）");
  need(a1.trace[0] !== b.trace[0], "人が違っても始めの場所の並びが同じ");
  for (const kind of KINDS) {
    need(a1.seen[kind].size === spotsN(K, kind),
      `${kind}: 隠れていた場所に1度も出ない（場所が入れ替わらない。出た場所 ${a1.seen[kind].size}）`);
  }
  /* 口を通して: テスターが出ているポイントを全部採っても、あやとのポイントは1つも減らない */
  const f = seedDb();
  const {call} = v4Caller(env, f);
  const first = await call("GET", "/game/v4/me", "Bearer owner");
  const mine = await call("GET", "/game/v4/me", "Bearer t");
  for (const p of mine.body.me.gather.points) {
    const r = await call("POST", "/game/v4/act", "Bearer t", {...gather(p), op: newOp()});
    need(r.status === 200, `テスターが採れない（${r.status}・${r.body.why}）`);
  }
  const after = await call("GET", "/game/v4/me", "Bearer owner");
  need(same(after.body.me.gather.points, first.body.me.gather.points),
    "ほかの人が採ると、自分のポイントが減った・動いた");
  need(f.stats.writes.every((p) => p.startsWith("gameTrial/")), "採集で人ごとの書類の外に書いた");
  return true;
});

add("GA-4 出るのは料理に使う基本の食材だけで、星を持たない。種類と1回の量は K-10（V-D01-4）", (env) => {
  const K10 = env.K["K-10"];
  const pools = env.ga.GATHER_FOODS;
  const kinds = {pick: K10.pickKinds, shake: K10.shakeKinds};
  const per = {pick: K10.perPick, shake: K10.perShake};
  const used = new Set(env.rules.GAME_RECIPES.flatMap((r) => Object.keys(r.uses)));
  const known = new Set(env.cat.FOODS4);
  const rares = new Set(env.cat.RARES4);
  const all = [];
  for (const kind of KINDS) {
    const foods = pools[kind].map((x) => x.food);
    need(new Set(foods).size === foods.length && foods.length === kinds[kind],
      `${kind}: 食材の種類が K-10 の ${kinds[kind]} でない（${foods.length}）`);
    for (const fd of foods) {
      need(known.has(fd) && used.has(fd) && !rares.has(fd), `${kind}: 料理に使う基本の食材でない: ${fd}`);
    }
    const onSpots = new Set(Array.from({length: spotsN(env.K, kind)}, (_, x) => env.ga.foodAt(kind, x).food));
    need(onSpots.size === kinds[kind], `${kind}: 場所に出ない食材がある`);
    all.push(...foods);
  }
  need(new Set(all).size === all.length, "拾う食材と揺する・掘る食材が重なる");
  /* 採ってみる: 持ち物に入るのは m:<食材> だけ。量は K-10、珍品・図鑑・料理は動かない */
  let s = quiet(env);
  const R = rand(5);
  let t = T0;
  for (let k = 0; k < 300; k++) {
    t += Math.floor(R() * 3 * MIN);
    const c = ctx({now: t});
    const g = view(env, s, c);
    const can = g.points.filter((p) => p.kind === "pick" || g.canShake);
    if (!can.length) continue;
    const p = can[Math.floor(R() * can.length)];
    const r = act(env, s, gather(p), c);
    const x = r.got.gathered;
    need(x.n === per[p.kind], `${p.kind}: 1回の量が K-10 の ${per[p.kind]} でない（${x.n}）`);
    need(pools[p.kind].some((y) => y.food === x.food), `${p.kind}: 種類の外の食材が出た: ${x.food}`);
    const diff = Object.keys(r.s.bag).filter((key) => r.s.bag[key] !== s.bag[key]);
    need(same(diff, [`m:${x.food}`]), `持ち物の動きが食材1つでない（${diff.join(",")}。星や料理を持たない）`);
    need(same(r.s.rares, s.rares) && same(r.s.dex, s.dex) && same(r.s.best, s.best), "珍品・図鑑が動いた");
    s = r.s;
  }
  return true;
});

add("GA-5 採集は趣味の経験値を生まず、導入クエストとデイリーの「素材の採集」に数える（V-D01-6）", (env) => {
  const c = ctx();
  const s0 = quiet(env, c);
  const g = view(env, s0, c);
  const food = (kind) => `m:${g.points.find((p) => p.kind === kind).food}`;
  s0.daily = {day: env.day.day4(c.now), at: c.now, tasks: [
    task4("gather", food("pick"), {need: 2}),
    task4("gather", food("shake"), {id: "t1"})]};
  const a = act(env, s0, gather(g.points.find((p) => p.kind === "pick")), c);
  need(a.ok && a.s.daily.tasks[0].n === 1 && a.s.intro.done.pick !== undefined,
    "拾うがデイリー・導入クエストに数えられない");
  const b = act(env, a.s, gather(g.points.find((p) => p.kind === "shake")), c);
  need(b.ok && b.s.daily.tasks[1].done !== null && b.s.intro.done.shake !== undefined,
    "揺する・掘るがデイリー・導入クエストに数えられない");
  need(same(b.s.xp, s0.xp), `趣味の経験値が動いた: ${JSON.stringify(b.s.xp)}`);
  return true;
});

add("GA-6 採ったポイントは、K-09 の時刻より前に同じ点から二度取れない。戻るのは1つずつ（V-D01-3・V-D06-2）", (env) => {
  const K = env.K;
  for (const kind of KINDS) {
    const ms = cdMs(K, kind);
    const s0 = quiet(env);
    const [p1, p2] = view(env, s0).points.filter((p) => p.kind === kind);
    const op1 = newOp();
    const a = act(env, s0, {...gather(p1), op: op1}, ctx());
    const b = act(env, a.s, gather(p2), ctx({now: T0 + MIN}));
    need(a.ok && b.ok, `${kind}: 出ているポイントを採れない`);
    for (const dt of [1, MIN, ms - 1]) {
      const r = act(env, b.s, gather(p1), ctx({now: T0 + dt}));
      need(!r.ok && r.why === "not-now" && same(r.s.bag, b.s.bag),
        `${kind}: 戻る ${Math.round((ms - dt) / 1000)} 秒前に同じ点から採れた（${r.why}）`);
    }
    const again = act(env, a.s, {...gather(p1), op: op1}, ctx({now: T0 + 2}));
    need(again.again && same(again.s.bag, a.s.bag), `${kind}: 同じ操作の番号の2度目で、もう1つ入った`);
    const at = (now) => view(env, b.s, ctx({now})).points.map((p) => p.id);
    need(at(T0 + ms).includes(p1.id) && !at(T0 + ms).includes(p2.id),
      `${kind}: 1つずつ、それぞれの時間のあとに戻らない`);
    need(at(T0 + MIN + ms).includes(p2.id), `${kind}: 2つ目が、その時間のあとに戻らない`);
    const r2 = act(env, b.s, gather(p1), ctx({now: T0 + ms}));
    need(r2.ok, `${kind}: K-09 のあとに採れない（${r2.why}）`);
  }
  return true;
});

add("GA-12 料理を覚えているあいだは、拾う食材ごとに1つは必ず出ている（続けて採っても無くならない）。覚え終えたら K-09 で戻るのを待つ（V-D01-3・V-C03-14）", (env) => {
  const foods = env.ga.GATHER_FOODS.pick.map((f) => f.food);
  const out = (s, t) => new Set(view(env, s, ctx({now: t})).points.filter((p) => p.kind === "pick").map((p) => p.food));
  let s = quiet(env);
  need(env.lv.learnCook4(s) !== null, "見本の前提: 始めた人が料理を覚えているあいだでない");
  for (const food of foods) {
    for (let k = 0; k < 12; k++) {
      const p = view(env, s, ctx()).points.find((x) => x.food === food);
      need(p, `${food} を ${k} 回採ったら、島から無くなった`);
      const r = act(env, s, gather(p), ctx());
      need(r.ok, `出ている ${food} を採れない（${r.why}）`);
      s = r.s;
    }
  }
  need(out(s, T0).size === foods.length, "どれかの食材が1つも出ていない");
  need(!out(grown(env, structuredClone(s)), T0).has("flour"), "覚え終えても、待たずに出る");
  return true;
});

add("GA-7 戻る時間は種類（拾う・揺する）だけで決まり、食材で変わらない。時間短縮を受けない（V-D06-4・V-D06-6）", (env) => {
  const K = env.K;
  let s = grown(env, quiet(env));
  const R = rand(9);
  const foods = {pick: new Set(), shake: new Set()};
  let t = T0;
  for (let k = 0; k < 400; k++) {
    t += Math.floor(R() * 3 * MIN);
    const c = ctx({now: t});
    const g = view(env, s, c);
    const can = g.points.filter((p) => p.kind === "pick" || g.canShake);
    if (!can.length) continue;
    const p = can[Math.floor(R() * can.length)];
    /* 時間短縮らしい字を本文に足しても、戻りは同じ（本文は point だけを読む） */
    const body = R() < 0.5 ? gather(p) : {...gather(p), skip: true, jewel: 3, ad: 1};
    const r = act(env, s, body, c);
    need(r.ok, `採れない（${r.why}）`);
    const wait = env.ga.pointsOf(r.s, ISL, ME, t).find((x) => x.id === p.id).wait;
    need(wait === cdMs(K, p.kind), `${p.food}（${p.kind}）の戻りが K-09 と違う: ${wait / MIN} 分`);
    foods[p.kind].add(p.food);
    s = r.s;
  }
  for (const kind of KINDS) {
    need(foods[kind].size === env.ga.GATHER_FOODS[kind].length, `${kind}: 確かめていない食材がある`);
  }
  return true;
});

add("GA-8 ログインしていない人の採集は signin で断り、何も書かず1日の枠も使わない（V-D01-8）", async (env) => {
  const f = seedDb();
  const {call, quota} = v4Caller(env, f);
  const r = await call("POST", "/game/v4/act", undefined, {type: "gather", point: "pick-0", op: newOp()});
  need(r.status === 401 && r.body?.why === "signin", `ログインしていない人を断らない（${r.status}）`);
  need(!f.stats.writes.length && quota.size === 0, "断ったのに書いた・枠を使った");
  const m = await call("GET", "/game/v4/me", "Bearer t");
  const p = m.body.me.gather.points[0];
  const ok = await call("POST", "/game/v4/act", "Bearer t", {...gather(p), op: newOp()});
  need(ok.status === 200 && ok.body.ok, `ログインした人が同じ本文で採れない（${ok.status}）`);
  return true;
});

/* ---------------- スタミナ（7章） ---------------- */

add("ST-1 スタミナの上限は K-11（島民 Lv1）に、島民レベルで K-74 ずつ足した値（足す分の上限つき）。始めた人は満タン。上がった瞬間には満タンにしない（V-D03-1）", (env) => {
  const K = env.K;
  const g = K["K-74"];
  const cap = (lv) => K["K-11"] + Math.min(g.maxBonus, g.perLevel * (lv - 1));
  const s = quiet(env);
  need(env.cd.staminaRule().max === K["K-11"], "上限が K-11 でない");
  need(env.st.staminaNow(s, T0) === K["K-11"], "始めた人が満タンでない");
  const lvUp = structuredClone(s);
  lvUp.residentXp = 50_000;
  lvUp.stamina = {v: 0, at: T0};
  const late = T0 + 30 * DAY;
  const lv = env.lv.residentLevel(lvUp.residentXp);
  const v = env.en.view4(me(env, lvUp, ctx({now: late})), ctx({now: late}), env.reg).stamina;
  need(lv > 10 && v.max === cap(lv) && v.v === cap(lv) && cap(lv) === K["K-11"] + g.maxBonus,
    `島民 Lv${lv} の上限が K-11＋K-74 でない（${v.v}/${v.max}）`);
  /* 上限で長く止まっていた人が、導入クエストの手順で Lv2 に上がる: 上がった瞬間は前の上限のまま、
     そこから時間で1つずつ戻る（止まっていた時間を、新しい上限の分の戻りに数えない） */
  const full = structuredClone(s);
  full.stamina = {v: K["K-11"], at: T0 - 10 * H};
  const step = stepMs(K);
  let t = full;
  for (const e of ["pick", "shake", "dispatch"]) t = act(env, t, {type: "trial.event", ev: e}).s;
  need(env.lv.residentLevel(t.residentXp) === 2, "見本の前提: Lv2 に上がらない");
  need(env.st.staminaNow(t, T0) === K["K-11"] && env.st.staminaNow(t, T0 + step) === K["K-11"] + 1 &&
    env.st.staminaNow(t, T0 + 10 * step) === cap(2), `上がった瞬間に満タンにした（${env.st.staminaNow(t, T0)}）`);
  return true;
});

add("ST-2 スタミナが減るのは、揺する・掘る・入店・撮影の機会の3つだけで、量は K-12。書いていない操作が減らしたら受け口が断る（V-D03-2）", (env) => {
  const K = env.K;
  const declared = Object.values(env.real.ops).filter((o) => o.stamina).map((o) => `${o.type}:${o.stamina}`);
  /* スタミナに触ってよい本物の操作（段ごとに1行足す。段5で料理を食べる dish.eat（回復する側）、
     段6で美食家の入店、段7で名所写真家の撮影を足した） */
  const spends = ["gather:shake", "dish.eat:eat", "gourmet.enter:dine",
    "photo.start:photo"];
  need(same([...declared].sort(), [...spends].sort()), `スタミナに触る本物の操作が表と違う: ${declared.join(",")}`);
  /* 減らす側は K-12 の行動だけ（eat は回復する側） */
  const uses = declared.filter((d) => !d.endsWith(":eat"));
  need(uses.includes("gather:shake") &&
    uses.every((d) => Object.keys(K["K-12"]).includes(d.split(":")[1])),
  `スタミナを減らす本物の操作に K-12 の行動でないものがある: ${declared.join(",")}`);
  need(same([...env.st.STAMINA_ACTS].sort(), Object.keys(K["K-12"]).filter((k) => k !== "pick").sort()),
    "スタミナを使う行動が K-12 の3つでない");
  const c = ctx();
  const s0 = quiet(env, c);
  const shake = view(env, s0, c).points.find((p) => p.kind === "shake");
  const cases = [[gather(shake), "shake"], [{type: "paid.dine"}, "dine"], [{type: "paid.photo"}, "photo"]];
  for (const [body, use] of cases) {
    const r = act(env, s0, body, c);
    need(r.ok && K["K-11"] - env.st.staminaNow(r.s, c.now) === K["K-12"][use],
      `${use}: 減る量が K-12 の ${K["K-12"][use]} でない（${r.why ?? ""}）`);
  }
  for (const type of ["bad.drain", "bad.wrong"]) {
    const r = act(env, s0, {type}, c);
    need(!r.ok && r.why === "stamina-guard" && env.st.staminaNow(r.s, c.now) === K["K-11"] && !r.write,
      `${type}: 書いていない動き・違う量でスタミナを減らす操作を通した（${r.why}）`);
  }
  return true;
});

add("ST-3 スタミナ 0 でも、拾う・読む・選ぶ・作る・食べる・旅・売り買いなどは全部できる。断るのは減る3つだけ（V-D03-3・V-D03-5）", (env) => {
  const K = env.K;
  const c = ctx();
  const s0 = quiet(env, c);
  s0.stamina = {v: 0, at: c.now};
  s0.residentXp = env.lv.levelFloor(K["K-03"].choice);
  const s = me(env, s0, c);
  const g = view(env, s, c);
  need(env.en.view4(s, c, env.reg).stamina.v === 0, "読み出しで 0 にならない");
  const pick = act(env, s, gather(g.points.find((p) => p.kind === "pick")), c);
  need(pick.ok, `0 で拾えない（${pick.why}）`);
  const ch = act(env, s, {type: "choose", hobby: "gourmet"}, c);
  need(ch.ok, `0 で選べない（${ch.why}）`);
  const open = structuredClone(s);
  for (const h of ["travel", "cook", "gourmet", "photo", "pet"]) open.hobbies[h] = {at: c.now, by: "level"};
  const events = env.parts.PARTS.find((x) => x.name === "trial").view(open, c).events;
  for (const e of events) {
    const r = act(env, open, {type: "trial.event", ev: e}, c);
    need(r.ok, `0 で「${e}」ができない（${r.why}）`);
  }
  for (const body of [gather(g.points.find((p) => p.kind === "shake")), {type: "paid.dine"}, {type: "paid.photo"}]) {
    const r = act(env, open, body, c);
    need(!r.ok && r.why === "stamina" && !r.write && same(r.s.daily, open.daily) && !r.s.playDay,
      `0 で ${body.type} を stamina で断らない・断ったのに書いた（${r.why}）`);
  }
  const later = ctx({now: T0 + K["K-12"].shake * stepMs(K)});
  const back = act(env, open, gather(g.points.find((p) => p.kind === "shake")), later);
  need(back.ok, `時間で戻ったあとに揺する・掘るができない（${back.why}）`);
  /* 歩くは口を通らない（近景の位置の印はブラウザが書く。決まりにスタミナの字が無い） */
  need(!Object.keys(env.real.ops).some((t) => /walk|move/i.test(t)), "歩く操作が口に在る");
  const rules = readFileSync(join(REPO, "firestore.rules"), "utf8");
  const walk = rules.slice(rules.indexOf("gameWalk"), rules.indexOf("gameWalk") + 2000);
  need(rules.includes("gameWalk") && !/stamina/i.test(walk), "歩く位置の決まりにスタミナが絡む");
  return true;
});

add("ST-4 スタミナは時間で K-13 ごとに1つ戻り、ログアウト中も進み、K-11 で止まる。端数の時間を失わず、時間で減らない（V-D03-4・V-D06-3・V-G06-1）", (env) => {
  const K = env.K;
  const step = stepMs(K);
  const s = quiet(env);
  s.stamina = {v: 10, at: T0};
  for (let k = 0; k <= K["K-11"]; k++) {
    const want = Math.min(K["K-11"], 10 + k);
    need(env.st.staminaNow(s, T0 + k * step) === want, `${k} 回ぶんの時間で ${want} にならない`);
    if (k > 0 && 10 + k <= K["K-11"]) {
      need(env.st.staminaNow(s, T0 + k * step - 1) === want - 1, "戻る時刻より前に戻った");
    }
  }
  const away = env.en.view4(s, ctx({now: T0 + 40 * DAY}), env.reg).stamina;
  need(away.v === K["K-11"] && away.nextAt === null, "ログアウト中に上限を超えた・止まらない");
  /* 端数: 1.5 回ぶんで揺すると、残りの半分は失わず、次の1つは元の刻みで戻る */
  const half = T0 + 1.5 * step;
  const shake = view(env, s, ctx({now: half})).points.find((p) => p.kind === "shake");
  const r = act(env, s, gather(shake), ctx({now: half}));
  need(r.ok && env.st.staminaNow(r.s, T0 + 2 * step) === 11 - K["K-12"].shake + 1,
    "揺すったときに端数の時間を捨てた");
  const R = rand(3);
  let prev = -1;
  for (let t = T0; t < T0 + 2 * DAY; t += Math.floor(R() * 20 * MIN)) {
    const v = env.st.staminaNow(r.s, t);
    need(v >= prev, "時間がたってスタミナが減った");
    prev = v;
  }
  return true;
});

add("ST-5 料理を食べると K-14 だけ戻り、上限を超えず、上限のときは断る。揺するで集めた食材の料理は、使った量を上回らない（V-D03-6・V-D03-9）", (env) => {
  const K = env.K;
  const e = K["K-14"];
  for (let n = 0; n <= 6; n++) {
    e.starMult.forEach((m, i) => {
      need(Math.abs(env.st.eatGain(n, i + 1) - e.perIngredient * n * m) < 1e-9,
        `材料 ${n}・星 ${i + 1} の戻りが K-14 と違う`);
    });
  }
  const s = quiet(env);
  need(!env.st.eatStamina(s, 10, T0) && env.st.staminaNow(s, T0) === K["K-11"], "上限で食べられた");
  s.stamina = {v: K["K-11"] - 2, at: T0};
  need(env.st.eatStamina(s, 19.8, T0) && env.st.staminaNow(s, T0) === K["K-11"], "上限を超えて戻った");
  s.stamina = {v: 50, at: T0};
  need(env.st.eatStamina(s, 19.8, T0) && env.st.staminaNow(s, T0) === 69 && Number.isInteger(s.stamina.v),
    "戻る量が違う・量に端数を持った");
  need(env.st.staminaNow(s, T0 + 0.2 * stepMs(K) - 1) === 69 && env.st.staminaNow(s, T0 + 0.2 * stepMs(K)) === 70,
    "食べた端数（0.8）を、次の1つまでの時間に持たない");
  const top = e.starMult.length;
  need(env.st.eatGain(1, top) <= K["K-12"].shake + 1e-9,
    "揺するで集めた食材1つの料理（いちばん高い星）が、揺する1回より多く戻す（スタミナが増え続ける）");
  return true;
});

add("ST-6 コイン・ジュエル・広告でスタミナを戻さない。戻すのは料理を食べる操作（eat）だけで、書いていない操作は受け口が断る（V-D03-8）", (env) => {
  const K = env.K;
  const s = quiet(env);
  s.stamina = {v: 10, at: T0};
  const buy = act(env, s, {type: "bad.buy"});
  need(!buy.ok && buy.why === "stamina-guard" && buy.s.coins === s.coins && !buy.write,
    `コインでスタミナを戻す操作を通した（${buy.why}）`);
  const eat = act(env, s, {type: "good.eat"});
  need(eat.ok && env.st.staminaNow(eat.s, T0) > 10, `食べる操作が断られた（${eat.why}）`);
  const up = Object.values(env.real.ops).filter((o) => o.stamina === "eat").map((o) => o.type);
  /* 戻すのは料理を食べる操作（段5の dish.eat）だけ */
  need(up.every((t) => t === "dish.eat"), `料理を食べる操作でないのにスタミナを戻すものがある: ${up.join(",")}`);
  need(K["K-11"] > 10, "見本の前提が崩れた");
  return true;
});

add("ST-7 島の休む場所で休むと、時間の戻り（K-13）に K-75 の速さが足され、上限で止まる。休み始め・立つ瞬間に読んだ値は変わらず、上限のときは休み始めない（V-D03-4・K-75）", (env) => {
  const K = env.K;
  const s13 = stepMs(K);
  const s75 = K["K-75"].secPerPoint * 1000;
  const s0 = quiet(env);
  /* 上限のときは休み始めない・休んでいないのに立てない */
  const f = act(env, s0, {type: "rest.start"});
  need(!f.ok && f.why === "full" && !f.write, `上限で休み始めた（${f.why}）`);
  const nn = act(env, s0, {type: "rest.stop"});
  need(!nn.ok && nn.why === "not-now", `休んでいないのに立てた（${nn.why}）`);
  const low = structuredClone(s0);
  low.stamina = {v: 10, at: T0};
  const r = act(env, low, {type: "rest.start"});
  need(r.ok && r.s.rest?.at === T0 && env.st.staminaNow(r.s, T0) === 10, `休み始めで値が変わった（${r.why}）`);
  const v0 = env.en.view4(r.s, ctx(), env.reg).stamina;
  need(v0.restAt === T0 && v0.nextAt === T0 + Math.ceil(1 / (1 / s13 + 1 / s75)),
    `休んでいるあいだの次の1つの時刻が違う（${v0.nextAt - T0} ms）`);
  /* 休んでいるあいだは、K-13 と K-75 の速さを足して戻り、上限で止まる */
  const cap = K["K-11"];
  for (let ms = 0; ms <= 3 * H; ms += 37_000) {
    const cont = 10 + ms / s13 + ms / s75;
    const lo = Math.min(cap, Math.floor(cont - 1e-6));
    const hi = Math.min(cap, Math.floor(cont + 1e-6));
    const got = env.st.staminaNow(r.s, T0 + ms);
    need(got >= lo && got <= hi, `休んで ${ms / 1000} 秒で ${got}（${lo} のはず）`);
  }
  /* 読み出しでは立たない。立つ瞬間に値は変わらず、立ったあとは K-13 だけで戻る */
  const t1 = T0 + 60_000;
  const read = me(env, r.s, ctx({now: t1}));
  need(read.rest?.at === T0, "読み出しで立った");
  const at1 = env.st.staminaNow(r.s, t1);
  const st1 = act(env, r.s, {type: "rest.stop"}, ctx({now: t1}));
  need(st1.ok && st1.s.rest === undefined && env.st.staminaNow(st1.s, t1) === at1 &&
    env.st.staminaNow(st1.s, t1 + 2 * s13 - 1) <= at1 + 2 && env.st.staminaNow(st1.s, t1 + 10 * s75) <= at1 + 1,
  `立ったあとも休む速さで戻る・立つ瞬間に値が変わった（${at1} → ${env.st.staminaNow(st1.s, t1)}）`);
  /* ほかの操作をしたら、その操作の前に立つ。断られた操作では立たない */
  const pick = view(env, r.s, ctx({now: t1})).points.find((p) => p.kind === "pick");
  const g1 = act(env, r.s, gather(pick), ctx({now: t1}));
  need(g1.ok && g1.s.rest === undefined && env.st.staminaNow(g1.s, t1) === at1, "ほかの操作で立たない・値が変わった");
  const bad = act(env, r.s, {type: "bad.drain"}, ctx({now: t1}));
  need(!bad.ok && bad.s.rest?.at === T0, "断られた操作で立った");
  /* 休み始めた時刻を前にずらして書く操作は、受け口の見張りが断る */
  const forged = act(env, low, {type: "bad.rest"});
  need(!forged.ok && forged.why === "stamina-guard" && !forged.write, `休んだことにして戻す操作を通した（${forged.why}）`);
  return true;
});

/* ---------------- あとの段が払う口（V-X08-4・V-C04-5・V-C07-2） ---------------- */

add("PAY-1 入店・撮影の機会は、新しい1回を始めるときに1度だけ払う。続きから戻っても・同じ番号の2度目でも・開き直しても払わない", (env) => {
  const K = env.K;
  const step = stepMs(K);
  for (const [type, end, slot, use] of [["paid.dine", "paid.dineEnd", "gourmet", "dine"],
    ["paid.photo", "paid.photoEnd", "photo", "photo"]]) {
    env.made.n = 0;
    const s0 = quiet(env);
    s0.stamina = {v: 40, at: T0};
    const op1 = newOp();
    const a = act(env, s0, {type, op: op1});
    const paid = 40 - K["K-12"][use];
    need(a.ok && !a.got.resumed && env.st.staminaNow(a.s, T0) === paid && env.made.n === 1,
      `${use}: 始めるときに1度払わない（${a.why}）`);
    need(a.s.play[slot].paid.stamina === K["K-12"][use], `${use}: 払った量を1回に控えない`);
    const shown = JSON.stringify([a.got, env.en.view4(a.s, ctx(), env.reg)]);
    need(!shown.includes("\"paid\"") && !shown.includes("\"seed\""), `${use}: 払った控え・種を画面に返した`);
    const again = act(env, a.s, {type, op: op1}, ctx({now: T0 + 1}));
    need(again.again && env.st.staminaNow(again.s, T0 + 1) === paid, `${use}: 同じ番号の2度目で払った`);
    /* 離れて30分後に開き直し、続きから戻る。払っていなければ、時間で戻った分だけ多い */
    const t1 = T0 + 30 * MIN;
    const opened = me(env, a.s, ctx({now: t1}));
    const back = act(env, opened, {type}, ctx({now: t1}));
    const want = Math.min(K["K-11"], paid + Math.floor((t1 - T0) / step));
    need(back.ok && back.got.resumed && env.st.staminaNow(back.s, t1) === want && env.made.n === 1,
      `${use}: 続きから戻ったときに払った・作り直した（${env.st.staminaNow(back.s, t1)}／${want}）`);
    need(back.s.play[slot].id === a.s.play[slot].id, `${use}: 続きが同じ1回でない`);
    const done = act(env, back.s, {type: end}, ctx({now: t1}));
    const next = act(env, done.s, {type}, ctx({now: t1}));
    need(next.ok && !next.got.resumed && env.st.staminaNow(next.s, t1) === want - K["K-12"][use] &&
      env.made.n === 2, `${use}: 終えたあとの新しい1回で払わない`);
  }
  return true;
});

add("PAY-2 足りなければ始めない: make を呼ばず、1回を作らず、始めた回数（K-63）にも数えない", (env) => {
  const K = env.K;
  for (const [type, slot, use] of [["paid.dine", "gourmet", "dine"], ["paid.photo", "photo", "photo"]]) {
    env.made.n = 0;
    const s = quiet(env);
    s.stamina = {v: K["K-12"][use] - 1, at: T0};
    const r = act(env, s, {type});
    need(!r.ok && r.why === "stamina" && env.made.n === 0 && !r.s.play?.[slot] && !r.s.playDay && !r.write,
      `${use}: 足りないのに始めた・作った・数えた（${r.why}）`);
    const lim = structuredClone(s);
    lim.stamina = {v: K["K-11"], at: T0};
    lim.playDay = {day: env.day.day4(T0), n: K["K-63"]};
    const l = act(env, lim, {type});
    need(!l.ok && l.why === "quota" && env.st.staminaNow(l.s, T0) === K["K-11"],
      `${use}: 1日の上限で断ったのにスタミナを使った（${l.why}）`);
  }
  return true;
});

/* ---------------- 数値の試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CONTENT = await import(pathToFileURL(join(REPO, "tools/game/v4sim/content.mjs")).href);
const SIM_KS = ["K-08", "K-09", "K-10", "K-11", "K-12", "K-13", "K-14", "K-74", "K-78"];

add("SIM-1 採集とスタミナの式は試算と同じ: 食材の組（場所・食材・ポイントの数）が同じで、試算と同じ遊び方（採集だけ）で、回ごとに採れた数と最後のスタミナが一致する", (env) => {
  const k = KSRC.cloneK();
  for (const id of SIM_KS) need(same(k[id].value, env.K[id]), `${id} の写しが正本と違う`);
  /* 試算の食材の組（場所・食材・ポイントの数）は実装の poolsOf と同じ（試算は walk.gen.mjs の場所ごとの食材から組む） */
  for (const kind of ["pick", "shake"]) {
    const real = env.ga.poolsOf(kind);
    const n = real.reduce((a, p) => a + p.points.length, 0);
    const got = SIM.poolsOf(kind, n).map((p) => [p.food, p.spots.join(","), p.n]);
    need(same(got, real.map((p) => [p.food, p.spots.join(","), p.points.length])),
      `${kind}: 試算の食材の組が実装と違う: 試算 ${JSON.stringify(got)}`);
  }
  /* 旅枠と編集の枠を 0 にして、試算の「採集だけを回す人」を採集だけにする。開き方の違う3つの回を2日。
     歩く秒は決め打ち（fixedWalk: ASSUME.walkPick）にし、ここも同じ秒歩いてから採る（戻りは着いて採った時刻から数える） */
  const persona = {label: "採集だけ（見張り）", days: 2, policy: "gatherMax", start: "allOpen", fixedWalk: true,
    island: {tripSlots: 0, stoves: 1, editSlots: 0, landmarks: 1},
    sessions: [{at: 480, len: 45}, {at: 600, len: 120}, {at: 1290, len: 20}]};
  const sim = SIM.simulate(k, persona, 1);
  const A = SIM.ASSUME;
  const take = Math.max(A.tick, Math.ceil(A.walkPick + A.actPick));
  let s = grown(env, quiet(env, ctx()));
  /* 試算の「趣味を全部開いた人」と同じ島民経験値にする（スタミナの上限は島民レベルで決まる。K-74） */
  s.residentXp = sim.st.ixp;
  need(env.lv.residentLevel(s.residentXp) === sim.st.ilv && sim.st.ilv > 1,
    `見本の前提: 島民レベルが試算と違う・Lv1（実装 ${env.lv.residentLevel(s.residentXp)} / 試算 ${sim.st.ilv}）`);
  const got = [];
  let lastT = 0;
  for (let d = 0; d < persona.days; d++) {
    for (const S of persona.sessions) {
      let t = d * 86400 + S.at * 60;
      const t1 = t + S.len * 60;
      let n = 0;
      while (t < t1) {
        const now = T0 + t * 1000;
        const g = env.ga.gatherView(s, ISL, ME, now);
        /* 揺する・掘るのスタミナは、着いたときに足りるかで見る（試算の take と同じ） */
        const at = env.ga.gatherView(s, ISL, ME, now + A.walkPick * 1000);
        const p = g.points.find((x) => x.kind === "pick") ?? (at.canShake ? g.points.find((x) => x.kind === "shake") : null);
        if (!p) {
          t += A.tick;
          continue;
        }
        const r = act(env, s, gather(p), ctx({now: now + A.walkPick * 1000}));
        need(r.ok, `採れない（${r.why}）`);
        s = r.s;
        n += 1;
        t += take;
      }
      got.push(n);
      lastT = t;
    }
  }
  const want = sim.sessions.map((m) => m.picks);
  need(same(got, want), `回ごとの採れた数が試算と違う: 実装 [${got}] / 試算 [${want}]`);
  const simSta = SIM.stamina({k, sta: sim.st.sta, staT: sim.st.staT, t: lastT, ilv: sim.st.ilv});
  const implSta = env.st.staminaNow(s, T0 + lastT * 1000);
  need(implSta === Math.floor(simSta + 1e-9), `最後のスタミナが試算と違う: 実装 ${implSta} / 試算 ${simSta}`);
  return true;
});

add("SIM-2 スタミナの読み・使う・食べる式は試算と同じ: 試算の stamina()・eatRestore() と、乱数の並び2000手で一致する", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  for (const r of CONTENT.RECIPES) {
    for (let star = 1; star <= K["K-14"].starMult.length; star++) {
      const n = r.pick + r.shake + r.reg;
      need(Math.abs(env.st.eatGain(n, star) - SIM.eatRestore(k, r, star)) < 1e-9,
        `${r.id} 星${star} の食べた戻りが試算と違う`);
    }
  }
  /* 試算の状態（`sim.mjs` の setStamina は sta と staTを置き直すだけ）と、実装の書類を並べて進める（どちらも島民 Lv1） */
  const sim = {k, sta: K["K-11"], staT: 0, t: 0};
  const s = quiet(env);
  const R = rand(21);
  const acts = ["shake", "dine", "photo"];
  for (let i = 0; i < 2000; i++) {
    sim.t += Math.floor(R() * 900);
    const now = T0 + sim.t * 1000;
    const sv = SIM.stamina(sim);
    const iv = env.st.staminaNow(s, now);
    need(iv === Math.floor(sv + 1e-9), `${i} 手目: 実装 ${iv} / 試算 ${sv}`);
    const cont = Math.min(K["K-11"], s.stamina.v + (now - s.stamina.at) / stepMs(K));
    need(Number.isInteger(s.stamina.v) && Math.abs(cont - sv) < 1e-6,
      `${i} 手目: 端数（時間に持つ）が試算と違う: 実装 ${cont} / 試算 ${sv}`);
    if (R() < 0.8) {
      const a = acts[Math.floor(R() * acts.length)];
      const okSim = sv >= K["K-12"][a];
      const okImpl = env.st.payStamina(s, a, now);
      need(okSim === okImpl, `${i} 手目: ${a} を払えるかが試算と違う`);
      if (okSim) {
        sim.sta = sv - K["K-12"][a];
        sim.staT = sim.t;
      }
    } else {
      const r = CONTENT.RECIPES[Math.floor(R() * CONTENT.RECIPES.length)];
      const star = 1 + Math.floor(R() * K["K-14"].starMult.length);
      const gain = SIM.eatRestore(k, r, star);
      if (sv + gain <= K["K-11"] + 0.001) {
        need(env.st.eatStamina(s, env.st.eatGain(r.pick + r.shake + r.reg, star), now), `${i} 手目: 食べられない`);
        sim.sta = sv + gain;
        sim.staT = sim.t;
      }
    }
  }
  return true;
});

add("GA-9 出る食材は場所ごとの表（VU-58）で、番号の余りで決めない。保存済みの場所の番号が表の外（K-08 を減らした前の書類）や、ポイントの食材と違う場所（場所ごとの表を直す前の書類）でも、読むと同じ食材の空いた場所に置き直し、同じ食材の番号はそのまま残す", (env) => {
  for (const kind of KINDS) {
    const rows = env.ga.SPOT_FOODS[kind];
    const n = spotsN(env.K, kind);
    need(rows.length === n, `${kind}: 場所ごとの表 ${rows.length} 行（K-08 は ${n}）`);
    rows.forEach((r, i) => {
      need(env.ga.GATHER_FOODS[kind].some((y) => y.food === r.food && y.verb === r.verb), `${kind} ${i}: 種類の外の食材 ${r.food}`);
      need(same(env.ga.foodAt(kind, i), r), `${kind} ${i}: foodAt が表と違う（${env.ga.foodAt(kind, i).food}・表は ${r.food}）`);
    });
    for (const bad of [-1, n, n + 7, 2.5]) {
      need(rows.some((r) => same(r, env.ga.foodAt(kind, bad))), `${kind}: 表の外の番号 ${bad} で表に無い食材`);
    }
  }
  /* 番号の余りでは決めていない: 菜園のトマトの並び（0・2）と、余りの並び（0・5・10…が同じ食材）が違う */
  const mod = (kind, i) => env.ga.GATHER_FOODS[kind][i % env.ga.GATHER_FOODS[kind].length].food;
  need(KINDS.some((kind) => env.ga.SPOT_FOODS[kind].some((r, i) => r.food !== mod(kind, i))), "場所ごとの表が、番号の余りの並びと同じ");
  /*
   * 置き直し（移行）: 表の外・負・端数・重なり・ポイントの食材と違う場所は置き直し、同じ食材の番号は残す。
   * ポイント a と b は同じ食材の組（場所が2つ以上）、c は別の食材の組。a に組の場所 x を書き、b にも x を書く（重なり）、
   * c にも x を書く（食材の違う場所。保存済みの書類で、前の表では同じ食材だった・空いていれば移れた場所）
   */
  for (const kind of KINDS) {
    const n = spotsN(env.K, kind);
    const id = (i) => env.ga.pointId(kind, i);
    const pools = env.ga.poolsOf(kind);
    const two = pools.find((p) => p.points.length >= 2);
    need(Boolean(two), `${kind}: ポイントが2つ以上の食材の組が無い（見本の前提）`);
    const other = pools.find((p) => p.food !== two.food);
    const [a, b] = two.points;
    const c = other.points[0];
    const x = two.spots[two.spots.length - 1];
    const rest = pools.flatMap((p) => p.points).filter((i) => ![a, b, c].includes(i));
    const l = {spots: {[id(a)]: x, [id(b)]: x, [id(c)]: x,
      [id(rest[0])]: n + 3, [id(rest[1])]: -1, [id(rest[2])]: 1.5}};
    const lay = env.ga.layout(l, ME, ISL, kind);
    need(lay.length === wantN(env.K, kind), `${kind}: 置いた数 ${lay.length}`);
    need(lay.every((v) => Number.isInteger(v) && v >= 0 && v < n), `${kind}: 表の外の場所が残った（${lay.join(",")}）`);
    need(new Set(lay).size === lay.length, `${kind}: 置き直しで重なった（${lay.join(",")}）`);
    need(lay[a] === x, `${kind}: 同じ食材の番号 ${x} を残さない（${lay[a]}）`);
    need(lay[b] !== x, `${kind}: 同じ番号 ${x} を2つに残した`);
    lay.forEach((v, i) => need(env.ga.foodAt(kind, v).food === env.ga.poolOf(kind, i).food,
      `${kind}: ポイント ${i} が食材の違う場所 ${v}（${env.ga.foodAt(kind, v).food}・組は ${env.ga.poolOf(kind, i).food}）に置かれた`));
  }
  return true;
});

add("GA-10 ポイントは同じ食材の場所のあいだでだけ移り、食材ごとの数は K-08 の割合を場所の数に比べて配る（どの食材も1つ以上。V-D01-3・料理の40回の分析 2026-12-16）", (env) => {
  const K = env.K;
  for (const kind of KINDS) {
    const pools = env.ga.poolsOf(kind);
    const n = wantN(K, kind);
    const total = spotsN(K, kind);
    /* 組は表の食材ごと。場所は全部どこかの組に1度ずつ、ポイントは 0〜n-1 を1度ずつ */
    const spots = pools.flatMap((p) => p.spots).sort((x, y) => x - y);
    need(same(spots, Array.from({length: total}, (_, x) => x)), `${kind}: 組の場所が表の全部を1度ずつでない（${spots.join(",")}）`);
    const pts = pools.flatMap((p) => p.points).sort((x, y) => x - y);
    need(same(pts, Array.from({length: n}, (_, x) => x)), `${kind}: 組のポイントが 0〜${n - 1} を1度ずつでない（${pts.join(",")}）`);
    for (const p of pools) {
      need(p.spots.every((x) => env.ga.foodAt(kind, x).food === p.food), `${kind}: 組 ${p.food} に別の食材の場所`);
      need(p.points.length >= 1 && p.points.length <= p.spots.length, `${kind}: 組 ${p.food} のポイント ${p.points.length}（場所 ${p.spots.length}）`);
      /* 配り方は場所の数に比べて（最大剰余）: 比べた値との差は1より小さい */
      const quota = (p.spots.length * n) / total;
      need(Math.abs(p.points.length - quota) < 1 || p.points.length === 1, `${kind}: 組 ${p.food} のポイント ${p.points.length}（比べた値 ${quota.toFixed(2)}）`);
    }
  }
  /* 採って移っても、ポイントの食材は変わらず、どの場所にも1度は出る */
  let s = quiet(env, ctx());
  const R = rand(31);
  const foodOf = {};
  const seen = {pick: new Set(), shake: new Set()};
  let t = T0;
  let moved = 0;
  for (let k = 0; k < 700; k++) {
    t += Math.floor(R() * 4 * MIN);
    const c = ctx({now: t});
    const g = view(env, s, c);
    for (const p of g.points) {
      foodOf[p.id] ??= p.food;
      need(foodOf[p.id] === p.food, `${p.id} の食材が ${foodOf[p.id]} から ${p.food} に変わった（別の食材の場所へ移った）`);
      seen[p.kind].add(p.spot);
    }
    const can = g.points.filter((p) => p.kind === "pick" || g.canShake);
    if (can.length) {
      const p = can[Math.floor(R() * can.length)];
      const r = act(env, s, gather(p), c);
      need(r.ok, `出ているポイントを採れない（${r.why}）`);
      s = r.s;
      const back = env.ga.layout(s.local[ISL], ME, ISL, p.kind)[Number(p.id.split("-")[1])];
      if (back !== p.spot) moved += 1;
    }
  }
  need(moved > 50, `採ったポイントがほとんど移らない（${moved} 回）`);
  for (const kind of KINDS) need(seen[kind].size === spotsN(K, kind), `${kind}: 1度も出ない場所がある（出た場所 ${seen[kind].size}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "ga-learn": {why: "料理を覚えているあいだも、全部の実りの戻りを待たせる（直す前）",
    patches: B("game/v4/gather", "if (kind !== \"pick\" || (0, level_1.learnCook4)(s) === null)", "if (true)"),
    red: ["GA-12"]},
  "ga-bag": {why: "採った食材を持ち物に入れない",
    patches: B("game/v4/gather", "(0, bag_1.addItem4)(s, island, `m:${f.food}`, n, now);", ""),
    red: ["GA-1", "GA-4"]},
  "ga-pickfree": {why: "拾うにもスタミナを使う",
    patches: B("game/v4/gather", "if (p.kind === \"shake\" && !(0, stamina_1.payStamina)(s, \"shake\", now)) {",
      "if (!(0, stamina_1.payStamina)(s, \"shake\", now)) {"),
    red: ["GA-12", "GA-2", "GA-3", "GA-4", "GA-7", "ST-3", "SIM-1", "ST-7", "GA-10"]},
  "ga-overlap": {why: "戻る場所を、ほかのポイントの居る場所からも選び、読むときも重なりを直さない",
    patches: {"game/v4/gather": [["spots.filter((x) => !others.has(x));", "spots.filter((x) => true);"],
      ["if (Number.isInteger(v) && poolOf(kind, i).spots.includes(v) &&\n            !used.has(v)) {",
        "if (Number.isInteger(v) && poolOf(kind, i).spots.includes(v)) {"]]},
    red: ["GA-3", "GA-9"]},
  "ga-anyfood": {why: "戻る場所を、同じ食材の場所でなく、空いた場所の全部から選び、読むときも食材の違う場所を残す（前の移り方）",
    patches: {"game/v4/gather": [["const free = poolOf(kind, i).spots.filter((x) => !others.has(x));",
      "const free = Array.from({ length: spotCount(kind) }, (_, x) => x).filter((x) => !others.has(x));"],
    ["if (Number.isInteger(v) && poolOf(kind, i).spots.includes(v) &&\n            !used.has(v)) {",
      "if (Number.isInteger(v) && v >= 0 && v < spotCount(kind) && !used.has(v)) {"]]},
    red: ["GA-12", "GA-10"]},
  "ga-reroll": {why: "戻る場所を、決まった種でなく呼ぶたびに変わる数で選ぶ",
    /* Math.random だと、まれに偶然そろって赤にならない。呼ぶたびに進む決まった列にする（2026-12-13） */
    patches: B("game/v4/gather",
      "const seed = (0, seed_1.seedOf)(`gather:${island}:${uid}:${pointId(kind, i)}:${backAt}`);",
      "const seed = (globalThis.__gaRe = (Math.imul(globalThis.__gaRe ?? 0x9e3779b9, 1103515245) + 12345) >>> 0);"),
    red: ["GA-3"]},
  "ga-yield": {why: "1回の量を K-10 でなく2つにする",
    patches: B("game/v4/gather", "return kind === \"shake\" ? k.perShake : k.perPick;", "return 2;"),
    red: ["GA-4"]},
  "ga-xp": {why: "採集で旅歩きの経験値を足す",
    patches: B("game/v4/parts/gather", "return { ok: true, got: { gathered: r },\n",
      "s.xp.travel += 5; return { ok: true, got: { gathered: r },\n"),
    red: ["GA-5"]},
  "ga-twice": {why: "戻る前の採集ポイントからも採れる",
    patches: B("game/v4/gather", "!== 0) {\n        return { why: \"not-now\" };", "!== 0 && false) {\n        return { why: \"not-now\" };"),
    red: ["GA-6"]},
  "ga-food": {why: "小麦の出る場所だけ、戻りが1分遅い",
    patches: B("game/v4/gather", "l.points = Object.assign(Object.assign({}, l.points), { [id]: now });",
      "l.points = Object.assign(Object.assign({}, l.points), { [id]: now + (f.food === \"flour\" ? 60000 : 0) });"),
    /*
     * 拾う採集の戻りを 9分にしてから（K-09。2026-12-16）、試算と同じ遊び方の回の中で1分の遅れが数に出る。
     * ポイントの食材が組で決まってから（GA-10）、GA-6 が採る拾うのポイントは小麦粉の組なので、GA-6 も赤くなる
     */
    red: ["GA-7", "SIM-1", "GA-6"]},
  "ga-signin": {why: "ログインしていない人の操作も通す",
    patches: B("game/v4/http4", "if (!who) {", "if (false) {"), red: ["GA-8"]},
  "st-max": {why: "スタミナの上限を K-11 と違う値で読む",
    patches: B("game/v4/cooldown", "return k_gen_1.K[\"K-11\"] + Math.min(", "return k_gen_1.K[\"K-11\"] + 10 + Math.min("),
    red: ["ST-1", "ST-4", "ST-5", "SIM-1", "SIM-2", "ST-7"]},
  "st-grow": {why: "スタミナの上限を島民レベルで増やさない（K-74 を読まない）",
    patches: B("game/v4/cooldown", "return k_gen_1.K[\"K-11\"] + Math.min(g.maxBonus, g.perLevel * (lv - 1));",
      "return k_gen_1.K[\"K-11\"];"),
    red: ["ST-1", "SIM-1"]},
  "st-pin": {why: "島民レベルが上がった瞬間に、新しい上限で読む（止まっていた時間を戻りに数える）",
    patches: B("game/v4/engine", "(0, stamina_1.pinStamina)(s, lv0, c.now);", ""),
    red: ["ST-1"]},
  "st-rest-rate": {why: "休んで戻る速さを K-75 の半分で読む",
    patches: B("game/v4/stamina", "k_gen_1.K[\"K-75\"].secPerPoint * 1000", "k_gen_1.K[\"K-75\"].secPerPoint * 2000"),
    red: ["ST-7"]},
  "st-rest-full": {why: "上限のときも休み始める",
    patches: B("game/v4/stamina", "if (staminaNow(s, now) >= staminaRuleOf(s).max)\n        return \"full\";", ""),
    red: ["ST-7"]},
  "st-rest-stand": {why: "休んでいる人がほかの操作をしても立たせない",
    patches: B("game/v4/parts/rest", "if (!REST_OPS.has(type))", "if (false)"),
    red: ["ST-7"]},
  "st-guard": {why: "受け口のスタミナの見張りを外す",
    patches: B("game/v4/engine", "if (guard)\n        return headOnly(false, { why: guard });", ""),
    red: ["ST-2", "ST-6", "ST-7"]},
  "st-zero": {why: "スタミナが 0 のとき、全部の操作を断る",
    patches: B("game/v4/engine", "const work = clone(s);",
      "if ((0, stamina_1.staminaNow)(s, c.now) < 1) return headOnly(false, { why: \"stamina\" }); const work = clone(s);"),
    /* 揺する・掘るの戻りを 8分にしてから（K-09。2026-12-16）、試算と同じ遊び方の回は揺するでスタミナが 0 まで下がる（SIM-1 も赤くなる。
       15分のあいだは下がらなかった） */
    red: ["GA-2", "GA-3", "GA-4", "GA-7", "ST-3", "GA-10", "SIM-1"]},
  "st-rate": {why: "時間の戻りを K-13 の倍の速さで読む",
    patches: B("game/v4/cooldown", "stepMs: k_gen_1.K[\"K-13\"].secPerPoint * 1000", "stepMs: k_gen_1.K[\"K-13\"].secPerPoint * 500"),
    red: ["ST-4", "ST-5", "PAY-1", "SIM-1", "SIM-2", "ST-1", "ST-7"]},
  "st-eatfull": {why: "上限のときも食べられる",
    patches: B("game/v4/stamina", "if ((0, cooldown_1.meterRead)(s.stamina, rule, now).v >= rule.max)\n        return false;", ""),
    red: ["ST-5"]},
  "st-eatk": {why: "食べた戻りを K-14 より多く読む",
    patches: B("game/v4/stamina", "return e.perIngredient * Math.max(0, ingredients) * mult;",
      "return (e.perIngredient + 1) * Math.max(0, ingredients) * mult;"),
    red: ["ST-5", "SIM-2"]},
  "st-up": {why: "書いていない操作がスタミナを戻しても通す",
    patches: B("game/v4/stamina", "return use === \"eat\" ? null : \"stamina-guard\";", "return null;"),
    red: ["ST-6", "ST-7"]},
  "pay-twice": {why: "続きから戻るたびにも払う",
    patches: B("game/v4/stamina", "return (0, play_1.beginPlay)(s, slot, now, () => {",
      "if (s.play && s.play[slot]) payStamina(s, act, now); return (0, play_1.beginPlay)(s, slot, now, () => {"),
    red: ["PAY-1"]},
  "pay-short": {why: "足りるかを見ずに始める",
    patches: B("game/v4/stamina", "if (!canPay(s, act, now))\n            return { why: \"stamina\" };", ""),
    red: ["ST-3", "PAY-2"]},
  "ga-modulo": {why: "出る食材を、場所ごとの表でなく番号の余りで決める（前の決め方）",
    patches: B("game/v4/gather", "return rows[Math.min(Math.max(Math.trunc(spot) || 0, 0), rows.length - 1)];",
      "return exports.GATHER_FOODS[kind][spot % exports.GATHER_FOODS[kind].length];"),
    /* 試算の食材の組（島の場所ごとの食材から組む）とも合わなくなる（SIM-1） */
    red: ["GA-9", "SIM-1"]},
  "ga-migrate": {why: "保存済みの場所の番号を、表の外や食材の違う場所でも読んだまま使う（置き直さない）",
    patches: B("game/v4/gather", "if (Number.isInteger(v) && poolOf(kind, i).spots.includes(v) &&\n            !used.has(v)) {",
      "if (Number.isInteger(v) && !used.has(v)) {"),
    red: ["GA-9"]},
  "sim-share": {why: "同時に出るポイントを、場所の全部にする（K-08 の割合を見ない）",
    patches: B("game/v4/gather", "return Math.max(1, Math.round(spotCount(kind) * k_gen_1.K[\"K-08\"].activeShare));", "return spotCount(kind);"),
    red: ["GA-3", "SIM-1", "GA-9", "GA-10"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`GA-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の基本採集・スタミナ（段3）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
