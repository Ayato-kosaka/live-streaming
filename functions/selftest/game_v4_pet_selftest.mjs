/**
 * **島のくらし Ver.4 のペットが、仕様（`docs/island-game-v4.md` 15章 V-C08-1〜V-C08-9・
 * V-C09-1〜V-C09-6）どおりか。**（段9。#1770。移行の文書 表8-1 T-09）
 *
 *     node functions/selftest/game_v4_pet_selftest.mjs
 *     BREAK=pc-gap node functions/selftest/game_v4_pet_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を回す。本番にも資格情報にも触らない。期待する値は、この見張りが K と仕様の条から
 * 別に組む（受け口の関数の答えを写さない）。
 * - **満腹度の減り方と、機嫌の線を下回る時刻は、数値の試算（`tools/game/v4sim/`）と突き合わせる**（SIM-1。BAL-37）
 * - **ペットでコインが増える道が無いことは、操作の一覧の全部から機械で確かめる**（PA-3。V-C09-3）
 * - **改造した端末が名乗れるもの（満腹度・親密度・元気・時刻など）が無いことは、本文に足して確かめる**（TM-1）
 *
 * 足（確かめ）は条ごと。名前の頭は 世話 PC（V-C08-n が PC-n）・迎える PA（V-C09-n が PA-n）・改造した端末 TM・
 * 試算との突き合わせ SIM。V-C09-4（着せ替えで連れて歩く・アラートに出る）は、図鑑と着せ替えの段（#1771）が
 * 着せ替えの操作と一緒に確かめる（この段に着せ替えの操作は無い）。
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
  LIB,
  REPO,
  blind,
  build,
  load,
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
  const one = (name) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg}});
  const env = {
    patches,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    lv: one("game/v4/level"),
    cd: one("game/v4/cooldown"),
    ck: one("game/v4/cook"),
    c4: one("game/v4/content4"),
    pet: one("game/v4/pet"),
    it: one("game/v4/items"),
    pc: one("game/v4/parts/cook"),
    M: one("game/v4/migrate"),
    R: one("game/rules.gen"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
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
const ME = "uidSELFTESTPETPETPETPETPET";
const W1 = {island: ISL, landmarks: 1, tripSlots: 3};
const P1 = "pipo-castle";
const P2 = "kuro";
const P3 = "kuro-bell";
const BREAD = "hottarakashi-bread";
const BREAD1 = `d:${BREAD}:1`;
/** 印の無い料理（玉ねぎとスパイス） */
const NG = "biryani";
const TIMED = ["pet", "bath", "play", "trick", "walk"];

let opN = 0;
const newOp = () => `op-pet-${++opN}`;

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
/** 取引の頭を通した書類 */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/** 画面に返す形のペットの欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).pet;
/** 操作の控えと書いた回数を除いた書類（同じ操作を別の番号で送った2つを比べる） */
const strip = (s) => {
  const o = structuredClone(s);
  delete o.ops;
  return o;
};
/** ペットの経験値でレベル `lv` の頭に置く */
const xpAt = (env, lv) => env.K["K-51"].cum[lv - 1];

/**
 * ペットの開いた書類。導入クエストは終えた形（進みを見ない）・その日のデイリーは空・コインは多め。
 * @param {object} env 一式
 * @param {object} o `{pets, coins, lv, c, open, dishes}`
 * @return {object} 書類
 */
function petDoc(env, {pets = [], coins = 5000, lv = 1, c = ctx(), open = ["travel", "cook", "pet"],
  dishes = 0} = {}) {
  const K = env.K;
  const s = env.en.fresh4(c.uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  s.coins = coins;
  const out = me(env, s, c);
  out.hobbies = Object.fromEntries(open.map((h) => [h, {at: c.now, by: "level"}]));
  out.xp = {...out.xp, pet: xpAt(env, lv)};
  out.pets = [...pets];
  out.petState = Object.fromEntries(pets.map((id) => [id, env.pet.newPet4(c.now)]));
  for (const id of pets) out.dex[`p:${id}`] = c.now;
  if (dishes) {
    out.bag = {...out.bag, [BREAD1]: dishes};
    out.dex[`d:${BREAD}`] = c.now;
  }
  return out;
}
/** その子の満腹度を、時刻 `at` に `v` と書く */
function setFull(s, id, v, at = T0) {
  s.petState[id] = {...s.petState[id], full: v, fullAt: at};
  return s;
}
/** ペットのデイリーを1件置く（その子の、その世話） */
function petTask(env, s, kind, c = ctx()) {
  s.daily = {day: env.day.day4(c.now), at: c.now,
    tasks: [{id: "d-pet", type: "pet", target: `p:${P1}:${kind}`, need: 2, n: 0, done: null, op: null}]};
  return s;
}

const care = (pet, kind) => ({type: "pet.care", pet, kind});
const feed = (pet, key = BREAD1) => ({type: "pet.feed", pet, key});
const adopt = (pet) => ({type: "pet.adopt", pet});

/**
 * 迎えた子の物語を、本物の操作（`story.step`）で最後まで進めて、連れて帰る（決定の記録 0092。迎えると
 * その子の物語が始まり、終えると連れて帰る。V-C09-1）。
 * @param {object} env 一式
 * @param {object} s 書類（迎えたあと）
 * @param {string} pet 子
 * @param {object} c 文脈
 * @return {object} 連れて帰ったあとの書類
 */
function bring(env, s, pet, c = ctx()) {
  let cur = s;
  for (const step of env.it.itemSteps4(`pet:${pet}`)) {
    const r = act(env, cur, {type: "story.step", step}, c);
    if (!r.ok) throw new Error(`連れて帰れない（${step}・${r.why}）`);
    cur = r.s;
  }
  return cur;
}
/** 迎えて、連れて帰る */
const home = (env, s, pet, c = ctx()) => bring(env, act(env, s, adopt(pet), c).s, pet, c);

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/* ---------------- 世話（V-C08） ---------------- */

add("PC-1 世話は6つ（なでる・ご飯・お風呂・遊ぶ・芸・散歩）で、どれもその子の親密度と、飼い主のペットの経験値が K-49 のとおり入る。どれも世話としてデイリーと導入クエストに数える（V-C08-1）", (env) => {
  const K = env.K;
  const six = ["pet", "feed", "bath", "play", "trick", "walk"];
  need(same([...env.pet.CARES4], six), `世話の種類が6つでない: ${env.pet.CARES4}`);
  need(same(Object.keys(K["K-49"].intimacy).sort(), [...six].sort()) &&
    same(Object.keys(K["K-49"].xp).sort(), [...six].sort()), "K-49 の鍵が6つの世話でない");
  for (const kind of six) {
    const s = petTask(env, petDoc(env, {pets: [P1], dishes: 3}), kind);
    if (kind === "feed") setFull(s, P1, 0);
    const body = kind === "feed" ? feed(P1) : care(P1, kind);
    const r = act(env, s, body);
    need(r.ok, `${kind}: できない（${r.why}）`);
    const g = r.got.cared ?? r.got.fed;
    need(r.s.petState[P1].bond === K["K-49"].intimacy[kind] && g.bond === K["K-49"].intimacy[kind],
      `${kind}: 親密度が K-49 でない（${r.s.petState[P1].bond}）`);
    need(r.s.xp.pet - s.xp.pet === K["K-49"].xp[kind] && g.xp === K["K-49"].xp[kind],
      `${kind}: ペットの経験値が K-49 でない（${r.s.xp.pet - s.xp.pet}）`);
    need(r.s.daily.tasks[0].n === 1, `${kind}: デイリーのペットの世話に数えない`);
  }
  /* 導入クエスト: 迎える → 世話をする（K-77 の adoptPet・petCare）。島民レベルはペットの段まで届いている */
  const c = ctx();
  const s = petDoc(env, {coins: 5000});
  s.residentXp = env.lv.levelFloor(K["K-03"].pet);
  s.intro.done = Object.fromEntries(K["K-77"].filter((x) => !["adoptPet", "petCare"].includes(x.ev))
    .map((x) => [x.ev, c.now]));
  const a = act(env, me(env, s, c), adopt(P1), c);
  need(a.ok && a.got.progress?.intro?.includes("adoptPet"), `迎えても導入クエストが進まない（${JSON.stringify(a.got)}）`);
  const b = act(env, bring(env, a.s, P1, c), care(P1, "pet"), c);
  need(b.ok && b.got.progress?.intro?.includes("petCare"), "世話をしても導入クエストが進まない");
  return true;
});

add("PC-2 親密度は子ごとに分けて持ち、ペットの経験値は飼い主に1つ。習熟度で飼える数が増える（V-C08-2）", (env) => {
  const K = env.K;
  const s = petDoc(env, {pets: [P1, P2]});
  const r = act(env, s, care(P1, "bath"));
  need(r.ok && r.s.petState[P1].bond === K["K-49"].intimacy.bath && r.s.petState[P2].bond === 0,
    `ほかの子の親密度も動いた（${r.s.petState[P2].bond}）`);
  const r2 = act(env, r.s, care(P2, "bath"));
  need(r2.ok && r2.s.xp.pet === s.xp.pet + 2 * K["K-49"].xp.bath && r2.s.petState[P1].bond === K["K-49"].intimacy.bath,
    "ペットの経験値が飼い主に1つでない・子の親密度が混ざった");
  need(!("xp" in r2.s.petState[P1]) && !("level" in r2.s.petState[P1]), "子ごとに経験値・レベルを持った");
  /* 飼える数（K-48 の段に届いた数）は、ペットの習熟度で増える */
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const v = view(env, petDoc(env, {pets: [P1], lv}));
    const want = K["K-48"].atLevel.filter((x) => lv >= x).length;
    need(v.level === lv && v.cap === want, `Lv${lv}: 飼える数 ${v.cap}（K-48 では ${want}）`);
  }
  return true;
});

add("PC-3 遊ぶ・芸は元気（K-17）を使い、元気は時間で戻る。元気が足りなくても、なでる・ご飯・お風呂・散歩はできる。世話はスタミナを使わない（V-C08-3・V-D03-3）", (env) => {
  const K = env.K;
  const E = K["K-17"];
  const s = petDoc(env, {pets: [P1], dishes: 3});
  const p = act(env, s, care(P1, "play"));
  need(p.ok && p.s.petState[P1].energy === E.max - E.play, `遊ぶで元気が ${E.play} 減らない（${p.s.petState[P1].energy}）`);
  const t = act(env, p.s, care(P1, "trick"));
  need(t.ok && t.s.petState[P1].energy === E.max - E.play - E.trick, "芸で元気が K-17 の trick 減らない");
  /* 時間で1つずつ戻る（K-17 の secPerPoint） */
  const later = ctx({now: T0 + 10 * E.secPerPoint * 1000});
  need(view(env, t.s, later).pets[0].energy.v === E.max - E.play - E.trick + 10, "元気が時間で戻らない");
  /* 元気 0: 遊ぶ・芸は断る（書かない）。ほかの4つはできる */
  const z = structuredClone(s);
  z.petState[P1] = {...z.petState[P1], energy: 0, energyAt: T0};
  setFull(z, P1, 0);
  for (const kind of ["play", "trick"]) {
    const r = act(env, z, care(P1, kind));
    need(!r.ok && r.why === "energy" && !r.write, `元気 0 で ${kind} ができた・書いた（${r.why}）`);
  }
  for (const body of [care(P1, "pet"), care(P1, "bath"), care(P1, "walk"), feed(P1)]) {
    const r = act(env, z, body);
    need(r.ok, `元気 0 で ${body.kind ?? "feed"} ができない（${r.why}）`);
  }
  /* 戻ったら遊べる */
  const back = act(env, z, care(P1, "play"), ctx({now: T0 + E.play * E.secPerPoint * 1000}));
  need(back.ok, `元気が戻っても遊べない（${back.why}）`);
  /* スタミナを使わない（V-D03-3）: どの世話のあとも、読んだスタミナが同じ */
  const st = env.en.view4(s, ctx(), env.reg).stamina.v;
  for (const body of [...TIMED.map((k) => care(P1, k)), adopt(P2)]) {
    const r = act(env, petDoc(env, {pets: [P1], lv: 3, dishes: 1}), body);
    need(r.ok && env.en.view4(r.s, ctx(), env.reg).stamina.v === st, `${body.type} がスタミナを動かした`);
  }
  const pp = env.parts.PARTS.find((x) => x.name === "pet");
  need(pp.ops.every((o) => !o.stamina && !o.inPlay), "ペットの操作に stamina か inPlay の印がある");
  return true;
});

add("PC-4 ご飯のほかの世話は、種類ごとに K-18 の間隔で区切り、日の区切りで戻さない。ご飯は間隔で区切らず満腹度で区切る（1皿ぶんの空きがあるときだけ）。K-18 の feed を読まない（V-C08-4・T-09）", (env) => {
  const K = env.K;
  const s = petDoc(env, {pets: [P1]});
  for (const kind of TIMED) {
    const gap = K["K-18"][kind] * MIN;
    const a = act(env, s, care(P1, kind));
    need(a.ok, `${kind}: はじめにできない（${a.why}）`);
    const early = act(env, a.s, care(P1, kind), ctx({now: T0 + gap - 1}));
    need(!early.ok && early.why === "not-now" && !early.write, `${kind}: K-18 の ${K["K-18"][kind]} 分より前にできた`);
    const on = act(env, a.s, care(P1, kind), ctx({now: T0 + gap + 60 * E17sec(env)}));
    need(on.ok, `${kind}: K-18 の間隔のあとにできない（${on.why}）`);
    /* ほかの種類は区切られない */
    const other = TIMED.find((k) => k !== kind && !["play", "trick"].includes(k));
    need(act(env, a.s, care(P1, other)).ok, `${kind} のあとに ${other} ができない（種類ごとでない）`);
  }
  /* 日の区切りで戻さない: 23:50 にお風呂、翌日 0:10 はまだ、0:50 にできる（日本時間） */
  const lateNight = Date.UTC(2026, 11, 20, 14, 50);
  const b = act(env, petDoc(env, {pets: [P1], c: ctx({now: lateNight})}), care(P1, "bath"), ctx({now: lateNight}));
  need(b.ok, "夜にお風呂に入れない");
  const after0 = act(env, b.s, care(P1, "bath"), ctx({now: lateNight + 20 * MIN}));
  need(env.day.day4(lateNight) !== env.day.day4(lateNight + 20 * MIN) && !after0.ok && after0.why === "not-now",
    "日が変わったら間隔の途中で戻った");
  need(!Object.keys(b.s.petState[P1]).some((k) => /day|count|daily/i.test(k)), "日ごとの数えを持った");
  /* ご飯: 間隔なし・満腹度で区切る */
  const f = setFull(petDoc(env, {pets: [P1], dishes: 5}), P1, 0);
  const f1 = act(env, f, feed(P1));
  const f2 = act(env, f1.s, feed(P1), ctx({now: T0 + MIN}));
  need(f1.ok && f2.ok, `満腹度に空きがあるのに、ご飯を間隔（1分）で区切った（${f2.why}）`);
  const F = K["K-72"];
  const room = F.max - F.perDish;
  const atRoom = act(env, setFull(petDoc(env, {pets: [P1], dishes: 2}), P1, room), feed(P1));
  need(atRoom.ok && atRoom.s.petState[P1].full === F.max, `空きがちょうど1皿のときにあげられない（${atRoom.why}）`);
  const over = act(env, setFull(petDoc(env, {pets: [P1], dishes: 2}), P1, room + 0.5), feed(P1));
  need(!over.ok && over.why === "full" && !over.write, "1皿で上限を超えるのにあげられた");
  const wait = act(env, setFull(petDoc(env, {pets: [P1], dishes: 2}), P1, room + 0.5), feed(P1),
    ctx({now: T0 + Math.ceil((0.5 / F.lossPerHour) * H)}));
  need(wait.ok, "時間で満腹度が下がったのにあげられない");
  /* 間隔の部品は、ご飯の間隔を持たない */
  let threw = false;
  try {
    env.cd.recoverMs("care", "feed");
  } catch {
    threw = true;
  }
  need(threw, "クールダウンの部品が、ご飯の間隔（K-18 の feed）を返す");
  need(!view(env, f).pets[0].cares.some((x) => x.kind === "feed"), "画面にご飯の間隔を出した");
  return true;
});

/** 元気が戻りきる秒の目安を、分の単位で渡す小さな余白（遊ぶ・芸の2回目に元気を足りさせる） */
function E17sec(env) {
  const E = env.K["K-17"];
  return Math.ceil((E.trick * E.secPerPoint) / 60);
}

add("PC-5 満腹度は時間で減り（K-72）、0 で止まる。機嫌の線より下のあいだは親密度と経験値が growthMult 倍（切り捨て）。ほかは時間で下がらず、逃げない（V-C08-5）", (env) => {
  const K = env.K;
  const F = K["K-72"];
  const G = K["K-49"];
  const s = petDoc(env, {pets: [P1], dishes: 3});
  for (const h of [0, 1, 10, 27.9]) {
    const want = F.max - h * F.lossPerHour;
    const got = env.pet.fullNow(s.petState[P1], T0 + h * H);
    need(Math.abs(got - want) < 1e-9, `${h}時間で ${got}（K-72 では ${want}）`);
  }
  need(env.pet.fullNow(s.petState[P1], T0 + 60 * DAY) === 0, "0 より下がった・0 で止まらない");
  need(view(env, s, ctx({now: T0 + 10 * H})).pets[0].full.v === Math.floor(F.max - 10 * F.lossPerHour), "画面の満腹度が時間で減らない");
  /* 線の上は満ちた育ち、線の下は growthMult 倍の切り捨て */
  const hi = act(env, setFull(structuredClone(s), P1, F.moodLine), care(P1, "bath"));
  need(hi.ok && hi.got.cared.bond === G.intimacy.bath && hi.got.cared.xp === G.xp.bath && !hi.got.cared.low,
    "機嫌の線ちょうどで、育ちが遅くなった");
  const lo = act(env, setFull(structuredClone(s), P1, F.moodLine - 0.01), care(P1, "bath"));
  need(lo.ok && lo.got.cared.bond === Math.floor(G.intimacy.bath * F.growthMult) &&
    lo.got.cared.xp === Math.floor(G.xp.bath * F.growthMult) && lo.got.cared.low &&
    lo.s.xp.pet - s.xp.pet === Math.floor(G.xp.bath * F.growthMult),
  `機嫌の線の下で、育ちが growthMult 倍にならない（${JSON.stringify(lo.got.cared)}）`);
  /* ご飯は、食べたあとの満腹度で見る（数値の試算と同じ） */
  const fed = act(env, setFull(structuredClone(s), P1, 0), feed(P1));
  const lowAfter = F.perDish < F.moodLine;
  need(fed.ok && fed.got.fed.low === lowAfter && fed.got.fed.xp === Math.floor(G.xp.feed * (lowAfter ? F.growthMult : 1)),
    "ご飯の育ちを、食べたあとの満腹度で見ない");
  /* 60日放っておく: 子はいる。親密度・覚えた芸・元気は下がらない。書類のペットの欄は時間では書き換わらない */
  const grown = structuredClone(s);
  grown.petState[P1] = {...grown.petState[P1], bond: 40, energy: 30, energyAt: T0,
    tricks: {sit: 12, paw: 3}};
  grown.dex[`k:${P1}.sit`] = T0;
  const far = ctx({now: T0 + 60 * DAY});
  const back = me(env, grown, far);
  need(same(back.pets, [P1]) && same(back.petState, grown.petState) && back.dex[`k:${P1}.sit`] === T0,
    "時間がたつと、子・親密度・芸・様子が変わった");
  const v = view(env, back, far).pets[0];
  need(v.bond === 40 && v.energy.v === K["K-17"].max && v.full.v === 0 && v.full.low && same(v.tricks.learned, ["sit"]),
    `60日のあとの様子が違う（${JSON.stringify(v)}）`);
  need(act(env, back, care(P1, "pet"), far).ok, "60日のあとに世話ができない");
  return true;
});

add("PC-6 病気・病院代・散歩の時刻を置かない。満腹度は歩いた距離で減らさない（V-C08-6）", (env) => {
  const names = Object.keys(env.reg.ops);
  need(!names.some((t) => /heal|vet|sick|hospital|cure|walkAt/i.test(t)), `病院の操作が在る: ${names.join(",")}`);
  const ok = new Set(["bond", "energy", "energyAt", "full", "fullAt", "care", "tricks"]);
  let s = petDoc(env, {pets: [P1], dishes: 5, lv: 3});
  s = home(env, s, P2);
  let t = T0;
  for (let i = 0; i < 40; i++) {
    t += 2 * H;
    for (const body of [care(P1, "walk"), care(P2, "walk"), care(P1, "play"), feed(P1)]) {
      const r = act(env, s, body, ctx({now: t}));
      if (r.ok) s = r.s;
    }
  }
  s = me(env, s, ctx({now: t + 30 * DAY}));
  for (const [id, p] of Object.entries(s.petState)) {
    const bad = Object.keys(p).filter((k) => !ok.has(k));
    need(!bad.length, `${id} の様子に表1-3 の外の欄: ${bad.join(",")}`);
  }
  need(!("walkAt" in s) && !JSON.stringify(view(env, s)).match(/sick|heal|vet/), "散歩の時刻・病気の欄を書いた・出した");
  /* 散歩は満腹度を動かさない（時間で減る分だけ）。距離を送っても読まない */
  const w = petDoc(env, {pets: [P1]});
  const at = ctx({now: T0 + 5 * H});
  const before = env.pet.fullNow(w.petState[P1], at.now);
  const r = act(env, w, {...care(P1, "walk"), units: 99999, dist: 99999}, at);
  need(r.ok && Math.abs(env.pet.fullNow(r.s.petState[P1], at.now) - before) < 1e-9, "散歩で満腹度が減った");
  const quiet = env.pet.fullNow(w.petState[P1], T0 + 9 * H);
  need(Math.abs(env.pet.fullNow(r.s.petState[P1], T0 + 9 * H) - quiet) < 1e-9, "散歩したあと、減り方が変わった");
  return true;
});

add("PC-7 ご飯にできるのは、図鑑に載った料理の皿で、料理の表に「ご飯にできる」の印があるもの。玉ねぎ・にんにくを使う料理には印が無い（V-C08-7）", (env) => {
  const {ck, c4, R} = env;
  const marks = c4.PET_FOOD4;
  /* 印は料理の表（RECIPES4）が料理ごとに持つ。印の表の鍵は、どれも在る料理 */
  for (const id of Object.keys(marks)) need(ck.recipe4(id), `印の表に無い料理: ${id}`);
  for (const r of ck.RECIPES4) {
    need(typeof r.pet === "boolean" && r.pet === (marks[r.id]?.ok === true), `${r.id}: 料理の表の印が印の表と違う`);
  }
  /* 現実に与えてはいけない食材（玉ねぎ・にんにく）を使う料理は、印が無い（いまの表の材料と、足した料理の材料） */
  for (const g of R.GAME_RECIPES) {
    if (g.uses.onion || g.uses.garlic) need(!ck.recipe4(g.slug).pet, `${g.slug}: 玉ねぎ・にんにくを使うのに印がある`);
  }
  /* ご飯が遠くない: コインもクッキングの習熟度も要らずに手に入るレシピ（はじめの配りもの・物語で開くレシピ）か、
     Lv1 のレシピ屋に並ぶレシピに、印のあるものがある。はじめの配りもの（レーズンとくるみのパン。物語の仕様
     VS-16）はレーズンで印が無いので、第3話のあとのレシピの物語で開くほったらかしパンがこれに当たる */
  const near = ck.RECIPES4.filter((r) => r.pet && (r.starter || r.story || r.tier === 1)).map((r) => r.id);
  need(near.includes(BREAD), `ペットが開く前に手が届くご飯が無い（ご飯が遠い。${near}）`);
  // はじめのレシピは章が渡すレシピ（印あり）、ほったらかしパンは第3話のあとレシピ屋で買う（印なし。決定の記録 0092）
  need(!ck.starterRecipe().pet && ck.starterRecipe().story && !ck.recipe4(BREAD).story,
    "はじめのレシピと物語で開くパンの印が、物語の仕様 VS-16 の形でない");
  need(ck.RECIPES4.filter((r) => r.pet).length === Object.values(marks).filter((m) => m.ok).length,
    "印の表に無い料理に印が付いた");
  /* 作ったことのある料理（図鑑に載った）だけ */
  const s = setFull(petDoc(env, {pets: [P1]}), P1, 0);
  s.bag = {...s.bag, [BREAD1]: 2, [`d:${NG}:1`]: 2};
  const notDex = act(env, s, feed(P1));
  need(!notDex.ok && notDex.why === "not-dex" && !notDex.write, `図鑑に無い料理（買っただけ）であげられた（${notDex.why}）`);
  s.dex = {...s.dex, [`d:${BREAD}`]: T0, [`d:${NG}`]: T0};
  const ng = act(env, s, feed(P1, `d:${NG}:1`));
  need(!ng.ok && ng.why === "not-food" && !ng.write, `印の無い料理であげられた（${ng.why}）`);
  const ok = act(env, s, feed(P1));
  need(ok.ok && ok.s.bag[BREAD1] === 1, `印のある料理であげられない・皿が減らない（${ok.why}）`);
  need(!act(env, ok.s, feed(P1, BREAD1), ctx({now: T0 + 30 * DAY})).ok === false, "皿が残っているのにあげられない");
  const none = structuredClone(s);
  none.bag = {...none.bag, [BREAD1]: 0};
  delete none.bag[BREAD1];
  need(act(env, none, feed(P1)).why === "no-item", "持っていない皿であげられた");
  /* 動画素材・食材は、形で断る */
  for (const key of ["v:shopska-salad:3", "m:flour", `p:${P1}`, "d:no-such-dish:1"]) {
    need(refusedByShape(env, feed(P1, key)), `${key} をご飯の形で受けた`);
  }
  /* 画面は、あげられる皿だけを並べる */
  const v = view(env, s);
  need(same(v.dishes.map((d) => d.key), [BREAD1]), `画面のご飯の皿が違う: ${JSON.stringify(v.dishes)}`);
  return true;
});

add("PC-8 遊ぶ・芸の練習を K-50 の回数重ねると、芸を1つ覚えて図鑑（k:）に載る。回数はペットの習熟度で減り、下限で止まる（V-C08-8・V-C08-2）", (env) => {
  const K = env.K;
  const k50 = K["K-50"];
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const want = Math.max(k50.min, k50.base - k50.perLevel * (lv - 1));
    need(env.pet.trickNeed(lv) === want, `Lv${lv}: 芸の回数が ${env.pet.trickNeed(lv)}（K-50 では ${want}）`);
  }
  const run = (lv) => {
    let s = petDoc(env, {pets: [P1], lv});
    const need0 = env.pet.trickNeed(lv);
    const first = env.c4.PET_TRICKS4[0].id;
    let t = T0;
    for (let i = 1; i <= need0; i++) {
      t += H;
      const kind = i % 2 ? "play" : "trick";
      const r = act(env, s, care(P1, kind), ctx({now: t}));
      need(r.ok, `Lv${lv}: ${i} 回目の${kind}ができない（${r.why}）`);
      s = r.s;
      const learned = s.dex[`k:${P1}.${first}`] !== undefined;
      need(learned === (i === need0) && (r.got.cared.trick === (i === need0 ? first : null)),
        `Lv${lv}: ${i} 回目で覚えた／覚えない（要るのは ${need0} 回）`);
    }
    /* 次の練習は次の芸へ */
    const next = act(env, s, care(P1, "play"), ctx({now: t + H}));
    need(next.ok && next.s.petState[P1].tricks[env.c4.PET_TRICKS4[1].id] === 1, "覚えたあと、次の芸へ進まない");
    return next.s;
  };
  run(1);
  const s7 = run(7);
  const v = view(env, s7, ctx({now: T0 + 30 * H}));
  need(same(v.pets[0].tricks.learned, [env.c4.PET_TRICKS4[0].id]) && v.pets[0].tricks.next.need === env.pet.trickNeed(7),
    "画面に覚えた芸が出ない");
  /* なでる・お風呂・散歩・ご飯は練習に数えない */
  let s = setFull(petDoc(env, {pets: [P1], dishes: 3}), P1, 0);
  for (const body of [care(P1, "pet"), care(P1, "bath"), care(P1, "walk"), feed(P1)]) s = act(env, s, body).s;
  need(same(s.petState[P1].tricks, {}), `練習でない世話を練習に数えた: ${JSON.stringify(s.petState[P1].tricks)}`);
  return true;
});

add("PC-9 ペットに品質の星を付けない（V-C08-9）", (env) => {
  let s = petDoc(env, {lv: 7, coins: 9000, dishes: 2});
  s = home(env, s, P1);
  let t = T0;
  for (let i = 0; i < env.K["K-50"].base; i++) {
    t += H;
    s = act(env, s, care(P1, i % 2 ? "trick" : "play"), ctx({now: t})).s;
  }
  need(s.dex[`k:${P1}.sit`] !== undefined, "見本の前提: 芸を覚えない");
  need(!Object.keys(s.best ?? {}).some((k) => /^[pk]:/.test(k)), "ペット・芸に最高品質（星）を書いた");
  const v = JSON.stringify(view(env, s, ctx({now: t})));
  need(!/star/i.test(v.replace(/"dishes":\[[^\]]*\]/, "")), "画面のペットに星を出した");
  return true;
});

/* ---------------- 迎える（V-C09） ---------------- */

add("PA-1 配信で出会った動物を、コインで、迎える順の値段（K-47）で迎える。1匹ずつ1度だけ。迎えた子は図鑑に載る（V-C09-1）", (env) => {
  const K = env.K;
  const shop = view(env, petDoc(env)).shop;
  need(same(shop.map((x) => x.id), env.R.PETS.map((p) => p.id)) && shop.every((x) => x.from && x.name),
    "迎えられる子が、配信で出会った動物（いまのペット屋の一覧）でない");
  const order = [P2, P3, P1, "pipo-xmas"];
  let s = petDoc(env, {lv: 10, coins: 100_000});
  let paid = 0;
  order.forEach((id, i) => {
    const r = act(env, s, adopt(id));
    const price = K["K-47"].byOrder[Math.min(i, K["K-47"].byOrder.length - 1)];
    need(r.ok && r.got.adopted.price === price && s.coins - r.s.coins === price,
      `${i + 1} 匹目の値段が K-47 でない（${r.got?.adopted?.price} / ${price}・${r.why}）`);
    /* 迎えるとその子の物語が始まり、まだ連れていない。物語を終えると連れて帰り、図鑑に載る（決定の記録 0092） */
    need(!(r.s.pets ?? []).includes(id) && r.s.dex[`p:${id}`] === undefined &&
      (r.s.story.items ?? []).includes(`pet:${id}`) && r.got.adopted.story === `pet:${id}`,
    `${id}: 迎えたのに物語が始まらない・物語の前に連れて帰った`);
    const h = bring(env, r.s, id);
    need(h.dex[`p:${id}`] === T0 && same(h.petState[id], env.pet.newPet4(T0)), `${id}: 図鑑に載らない・様子が違う`);
    paid += price;
    s = h;
  });
  need(same(s.pets, order) && 100_000 - s.coins === paid, "迎えた順・払った額が違う");
  const again = act(env, s, adopt(P2));
  need(!again.ok && again.why === "already" && !again.write, "同じ子を2度迎えた");
  need(refusedByShape(env, adopt("no-such-cat")) && refusedByShape(env, {type: "pet.adopt"}), "知らない子を形で断らない");
  const poor = petDoc(env, {coins: K["K-47"].byOrder[0] - 1});
  const p = act(env, poor, adopt(P1));
  need(!p.ok && p.why === "coins" && !p.write, "コインが足りないのに迎えた");
  const closed = act(env, petDoc(env, {open: ["travel", "cook"]}), adopt(P1));
  need(!closed.ok && closed.why === "locked", "ペットが開いていないのに迎えた");
  return true;
});

add("PA-2 飼える数はペットの習熟度で増える（K-48）。届いていなければ迎えない（V-C09-2）", (env) => {
  const K = env.K;
  const lvs = K["K-48"].atLevel;
  let s = petDoc(env, {coins: 100_000});
  const ids = env.R.PETS.map((p) => p.id);
  for (let n = 0; n < ids.length; n++) {
    const lvNeed = lvs[n];
    if (lvNeed > 1) {
      s.xp = {...s.xp, pet: xpAt(env, lvNeed - 1)};
      const r = act(env, s, adopt(ids[n]));
      need(!r.ok && r.why === "cap" && !r.write, `Lv${lvNeed - 1} で ${n + 1} 匹目を迎えた`);
      need(view(env, s).price === null && view(env, s).capAt === lvNeed, "飼える数に届いているのに、値段か次の段が出る");
      s.xp = {...s.xp, pet: xpAt(env, lvNeed)};
    }
    const r = act(env, s, adopt(ids[n]));
    need(r.ok, `Lv${lvNeed} で ${n + 1} 匹目を迎えられない（${r.why}）`);
    s = r.s;
  }
  need(view(env, s).capAt === null, "全部の段に届いたのに、次の段が出る");
  return true;
});

add("PA-3 ペットは売れない・手放せない・コインを生まない: 操作の一覧の全部が、ペットを品として受けず、ペットを減らさず、ペットの操作でコインを増やさない（V-C09-3）", (env) => {
  const names = Object.keys(env.reg.ops);
  const pp = env.parts.PARTS.find((x) => x.name === "pet");
  need(same(pp.ops.map((o) => o.type).sort(), ["pet.adopt", "pet.care", "pet.feed"]),
    `ペットの操作が迎える・世話・ご飯の3つでない: ${pp.ops.map((o) => o.type)}`);
  need(!names.some((t) => /release|abandon|dispose|give|sell.*pet|pet.*sell|pet.*(drop|remove)/i.test(t)),
    `手放す・売る操作が在る: ${names.join(",")}`);
  /* どの操作も、ペット（p:）と芸（k:）を品として受けない（売る・出品する・入れる道が無い） */
  const petKeys = [`p:${P1}`, `k:${P1}.sit`, `p:${P2}`];
  const carries = (v) => typeof v === "string" ? /^[pk]:/.test(v) :
    v && typeof v === "object" ? Object.values(v).some(carries) : false;
  for (const type of names) {
    for (const key of petKeys) {
      for (const extra of [{}, {n: 1}, {n: 1, price: 100}, {qty: 1, price: 100}]) {
        for (const b of [{key, ...extra}, {item: key, ...extra}, {keys: [key], ...extra}]) {
          const p = env.en.parseAct4({op: newOp(), type, ...b}, env.reg);
          need(!p || !carries(p.act.body), `${type} がペットを品として受ける（${JSON.stringify(b)}）`);
        }
      }
    }
  }
  need(env.pc.sellPrice(`p:${P1}`) === null && env.pc.sellPrice(`k:${P1}.sit`) === null, "売店がペットの値を返す");
  /* 一覧の全部の操作を、ペットを指す本文で回す（本番の書類として。試しだけの操作は外れる） */
  const base = petTask(env, setFull(petDoc(env, {pets: [P1, P2], lv: 6, coins: 3000, dishes: 5,
    open: ["travel", "cook", "gourmet", "photo", "pet"]}), P1, 20), 2);
  const live = ctx({place: "live"});
  const bodies = [{pet: P1}, {pet: P3}, {pet: P1, key: BREAD1}, {pet: P1, key: BREAD1, n: 1},
    {key: `p:${P1}`, n: 1}, {key: `p:${P1}`, n: 1, price: 100},
    ...TIMED.map((kind) => ({pet: P1, kind})), ...TIMED.map((kind) => ({pet: P2, kind}))];
  /* 同じ書類からペットだけを抜いた写し。ペットの操作でないものは、ペットが居ても居なくてもコインの動きが同じ */
  const bare = structuredClone(base);
  bare.pets = [];
  bare.petState = {};
  for (const k of Object.keys(bare.dex)) if (/^[pk]:/.test(k)) delete bare.dex[k];
  const petOps = new Set(pp.ops.map((o) => o.type));
  let ran = 0;
  for (const type of names) {
    for (const b of bodies) {
      const p = env.en.parseAct4({op: newOp(), type, ...b}, env.reg);
      if (!p) continue;
      const r = env.en.act4(base, p.act, p.def, {...live, op: p.act.op}, env.reg);
      if (r.kind !== "done") continue;
      need(base.pets.every((id) => r.s.pets.includes(id)), `${type} でペットが減った`);
      need(!Object.keys(r.s.bag ?? {}).some((k) => /^[pk]:/.test(k)), `${type} でペットが持ち物に入った`);
      const gained = (Number(r.s.coins) || 0) - base.coins;
      const what = `${type} ${JSON.stringify(b)}`;
      if (petOps.has(type)) {
        ran += r.ok ? 1 : 0;
        const prog = r.got?.progress?.coins ?? 0;
        need(gained <= prog, `${what} でコインが増えた（+${gained}・デイリーと島民レベルの分 ${prog}）`);
        continue;
      }
      const r2 = env.en.act4(bare, p.act, p.def, {...live, op: p.act.op}, env.reg);
      const gained2 = r2.kind === "done" ? (Number(r2.s.coins) || 0) - bare.coins : null;
      need(gained2 === gained, `${what}: ペットが居るとコインの動きが変わる（${gained} / ペット無しで ${gained2}）`);
    }
  }
  need(ran >= 1 + 1 + 2 * TIMED.length, `見本の前提: ペットの操作が回らない（${ran}）`);
  /* 乱数の並び 400手: ペットの操作だけを乱数の時刻で。コインが増えるのはデイリーと島民レベルの分だけ */
  let s = petDoc(env, {pets: [P1], lv: 3, coins: 2000, dishes: 50});
  let t = T0;
  let seed = 11;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let moved = 0;
  for (let i = 0; i < 400; i++) {
    t += Math.floor(rnd() * 3 * H);
    const c = ctx({now: t});
    const pick = Math.floor(rnd() * 8);
    const body = pick === 0 ? adopt([P2, P3][Math.floor(rnd() * 2)]) : pick === 1 ? feed(P1) :
      care(P1, TIMED[pick % TIMED.length]);
    const r = act(env, me(env, s, c), body, c);
    const gained = (Number(r.s.coins) || 0) - (Number(me(env, s, c).coins) || 0);
    const prog = r.got?.progress?.coins ?? 0;
    need(gained <= prog, `${i} 手目 ${body.type}: コインが増えた（+${gained}・進みの分 ${prog}）`);
    need(s.pets.every((id) => r.s.pets.includes(id)), `${i} 手目: ペットが減った`);
    if (r.ok) moved += 1;
    s = r.s;
  }
  need(moved > 100, `見本の前提: 回った操作が少ない（${moved}）`);
  return true;
});

add("PA-5 切り替えの時点で迎えていたペットは、解放の順に関わらずそのまま残る。移行の形（full・fullAt ほか）は、迎えたときの形と同じで、そのまま世話ができる（V-C09-5・VM-28）", (env) => {
  const K = env.K;
  const raw = {
    island: ISL, uid: ME, made: T0 - 100 * H, coins: 100,
    bag: {"m:flour": 2}, bagAt: {"m:flour": T0 - 50 * H}, recipes: [], seen: [],
    cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0}, dex: {},
    seeds: ["flour"], fert: 0, farmN: 0, hens: {}, stoves: {}, farm: {},
    wear: {dish: null, x: 0.5, y: 0.5, s: 1, pet: P1}, pets: [P1, P2],
    petState: {[P1]: {full: 0, sick: true}, [P2]: {full: 64}}, walkAt: T0 - H,
    rares: {}, tutorial: {cook: false, errand: false},
    deck: {seed: 777, drawn: 0, count: 0}, ads: {day: "2026-12-19", n: 1},
    stall: {day: "2026-12-19", n: 2, sold: 0, coins: 0}, jewelDebt: 0,
    ops: [], rev: 3, updatedAt: T0 - H,
  };
  const r = env.M.migratePlayer(structuredClone(raw), {now: T0});
  need(r.kind === "write", `移行で写らない（${r.kind}）`);
  const doc = r.doc;
  need(doc.hobbies.pet?.by === "switch" && same(doc.pets, [P1, P2]), "迎えていた子・ペットの趣味が残らない");
  for (const id of doc.pets) {
    need(same(doc.petState[id], env.pet.newPet4(T0)),
      `${id}: 移行の形が、迎えたときの形と違う（${JSON.stringify(doc.petState[id])}）`);
  }
  /* Ver.4 の取引で読む: 島民レベルはペットの段に届いていない（解放の順に関わらず、開いたまま） */
  const c = ctx();
  const s = me(env, doc, c);
  need(env.lv.residentLevel(s.residentXp) < K["K-03"].pet && s.hobbies.pet && same(s.pets, [P1, P2]),
    "島民レベルが届いていない人のペットが閉じた・減った");
  const v = view(env, s, c);
  need(v.pets.length === 2 && v.have === 2 && v.cap === 1 && v.price === null,
    `飼える数を超えて迎えていた子が並ばない（${v.pets.length}・${v.cap}）`);
  for (const id of [P1, P2]) {
    const cr = act(env, s, care(id, "pet"), c);
    need(cr.ok, `移行で残った ${id} の世話ができない（${cr.why}）`);
  }
  need(act(env, s, adopt(P3), c).why === "cap", "飼える数を超えているのに迎えた");
  const later = T0 + 10 * H;
  need(Math.abs(env.pet.fullNow(s.petState[P1], later) - (K["K-72"].max - 10 * K["K-72"].lossPerHour)) < 1e-9,
    "移行した子の満腹度が、移行の時刻から減らない");
  return true;
});

add("PA-6 ペットの施設を共同クエストで開かない。ペットは島の様子（建った施設・名所・旅枠）を読まない（V-C09-6）", (env) => {
  const K = env.K;
  for (const p of K["K-60"].projects) {
    need(!/pet|ペット/i.test(`${p.id} ${p.kind}`), `共同クエストにペットの施設: ${p.id}`);
  }
  const worlds = [W1, {island: ISL, landmarks: 0, tripSlots: 1}, {island: ISL, landmarks: 3}];
  const outs = worlds.map((w) => {
    let s = setFull(petDoc(env, {pets: [P1], lv: 3, dishes: 2, c: ctx({world: w})}), P1, 0);
    const got = [];
    for (const body of [adopt(P2), care(P1, "play"), feed(P1), care(P2, "bath")]) {
      const r = act(env, s, body, ctx({world: w}));
      got.push([r.ok, r.why ?? null, r.got?.adopted ?? r.got?.cared ?? r.got?.fed ?? null]);
      s = r.ok && body.type === "pet.adopt" ? bring(env, r.s, body.pet, ctx({world: w})) : r.s;
    }
    return [got, s.petState, s.coins, view(env, s, ctx({world: w}))];
  });
  need(outs[0][0].every((x) => x[0]), `見本の前提: できない操作がある（${JSON.stringify(outs[0][0])}）`);
  need(outs.every((o) => same(o, outs[0])), "島の様子でペットの結果が変わった");
  return true;
});

/* ---------------- 改造した端末 ---------------- */

add("TM-1 画面が送れるのは「どの子に、何をするか」だけ。満腹度・親密度・元気・時刻・経験値・値段・星を本文に足しても、読む本文も結果も同じ", (env) => {
  const extra = {full: 100, fullAt: T0 + 10 * DAY, bond: 999, energy: 100, energyAt: T0 + DAY, at: T0 + DAY,
    now: T0 + DAY, t: T0 + DAY, xp: 9999, price: 0, coins: 0, star: 5, n: 99, care: {}, tricks: {sit: 99},
    level: 10, low: false, mult: 1, units: 5000};
  const s0 = setFull(petDoc(env, {pets: [P1], lv: 3, coins: 5000, dishes: 3}), P1, 10, T0 - 3 * H);
  s0.petState[P1] = {...s0.petState[P1], energy: 0, energyAt: T0};
  const cases = [
    [care(P1, "bath"), ["kind", "pet"]],
    [care(P1, "play"), ["kind", "pet"]],
    [feed(P1), ["key", "pet"]],
    [adopt(P2), ["pet"]],
  ];
  for (const [body, keys] of cases) {
    const p = env.en.parseAct4({op: newOp(), ...body, ...extra}, env.reg);
    need(p && same(Object.keys(p.act.body).sort(), keys), `${body.type}: 本文から ${keys} のほかを読んだ（${Object.keys(p?.act?.body ?? {})}）`);
    const a = act(env, s0, body);
    const b = act(env, s0, {...body, ...extra});
    need(a.ok === b.ok && a.why === b.why && same(strip(a.s), strip(b.s)) && same(a.got, b.got),
      `${body.type}: 足した欄で結果が変わった（${a.ok}/${b.ok} ${a.why ?? ""}/${b.why ?? ""}）`);
  }
  return true;
});

/* ---------------- 試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CHECKS = await import(pathToFileURL(join(REPO, "tools/game/v4sim/checks.mjs")).href);

add("SIM-1 満腹度の減り方と、機嫌の線を下回る時刻が、数値の試算（BAL-37）と一致する。乱数の並び300手で、満腹度・ご飯をあげられたか・育ちの倍率が、試算の式と同じ", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  for (const id of ["K-17", "K-18", "K-47", "K-48", "K-49", "K-50", "K-72"]) {
    need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  }
  const F = K["K-72"];
  /* 減り方: 試算の fullness と同じ値 */
  for (const [v, h] of [[100, 0], [100, 1], [100, 13.37], [100, 28], [100, 40], [100, 48], [57.3, 5.5], [0, 3], [35, 100]]) {
    const got = env.pet.fullNow({full: v, fullAt: T0}, T0 + h * H);
    const sim = SIM.fullness(k, {full: v, fT: 0}, h * 3600);
    need(Math.abs(got - sim) < 1e-9, `${v} から ${h} 時間: 実装 ${got} / 試算 ${sim}`);
  }
  /* BAL-37 の ①（1日の皿数）と ②（満腹から機嫌の線まで） */
  const bal = CHECKS.CHECKS.find((x) => x.id === "BAL-37");
  const m = bal.measure(CHECKS.makeCtx(k));
  const mm = /① ([\d.]+)皿 ② ([\d.]+)時間/.exec(m.value);
  need(m.ok && mm, `BAL-37 が通らない（${m.value}）`);
  const fresh = env.pet.newPet4(T0);
  const low = env.pet.lowAt(fresh, T0);
  const hours = (low - T0) / H;
  need(hours.toFixed(1) === mm[2] && hours >= 24, `機嫌の線を下回るまで 実装 ${hours} 時間 / 試算 ${mm[2]} 時間`);
  const s = petDoc(env, {pets: [P1]});
  const before = act(env, s, care(P1, "bath"), ctx({now: low - MIN}));
  const after = act(env, s, care(P1, "bath"), ctx({now: low + MIN}));
  need(!before.got.cared.low && after.got.cared.low &&
    after.got.cared.xp === Math.floor(K["K-49"].xp.bath * F.growthMult),
  "機嫌の線を下回る時刻の前後で、育ちが変わらない");
  const lostPerDay = F.max - env.pet.fullNow(fresh, T0 + DAY);
  const fed = act(env, setFull(petDoc(env, {pets: [P1], dishes: 1}), P1, 10), feed(P1));
  const perDish = fed.s.petState[P1].full - 10;
  const dishes = lostPerDay / perDish;
  need(dishes.toFixed(2) === mm[1] && dishes <= 2, `1日の皿数 実装 ${dishes} / 試算 ${mm[1]}`);
  /* 乱数の並び 300手: 試算の形（ご飯は満腹 > 上限 − 1皿 なら飛ばす・あげたら 上限で止めて時刻を置く・
     育ちは あげたあとの満腹度か いまの満腹度が線の下なら growthMult） */
  let doc = petDoc(env, {pets: [P1], dishes: 1000});
  const model = {full: F.max, fT: 0};
  const R = SIM.rng(37);
  let t = 0;
  let fedN = 0;
  let lowN = 0;
  for (let i = 0; i < 300; i++) {
    t += Math.floor(R() * 9 * 3600) + 3600;
    const now = T0 + t * 1000;
    const full = SIM.fullness(k, model, t);
    need(Math.abs(env.pet.fullNow(doc.petState[P1], now) - full) < 1e-9, `${i} 手目: 満腹度が試算と違う`);
    const tryFeed = R() < 0.6;
    if (tryFeed) {
      const can = !(full > F.max - F.perDish);
      const r = act(env, doc, feed(P1), ctx({now}));
      need(r.ok === can, `${i} 手目: あげられるかが試算と違う（実装 ${r.ok}・${r.why} / 試算 ${can}）`);
      if (can) {
        model.full = Math.min(F.max, full + F.perDish);
        model.fT = t;
        need(r.got.fed.low === model.full < F.moodLine, `${i} 手目: ご飯の育ちの倍率が試算と違う`);
        doc = r.s;
        fedN += 1;
      }
    } else {
      const r = act(env, doc, care(P1, "bath"), ctx({now}));
      need(r.ok && r.got.cared.low === full < F.moodLine, `${i} 手目: お風呂の育ちの倍率が試算と違う`);
      if (r.got.cared.low) lowN += 1;
      doc = r.s;
    }
  }
  need(fedN > 50 && lowN > 5, `見本の前提が崩れた（ご飯 ${fedN}・線の下 ${lowN}）`);
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const B2 = (rel, pairs) => ({[rel]: pairs});
const breaks = {
  "pc-bond": {why: "散歩の親密度を、なでるの K-49 で入れる",
    patches: B("game/v4/pet", "const bond = Math.floor(g.intimacy[kind] * mult);",
      "const bond = Math.floor(g.intimacy[kind === \"walk\" ? \"pet\" : kind] * mult);"),
    red: ["PC-1"]},
  "pc-feedev": {why: "ご飯をデイリー・導入クエストの世話に数えない",
    patches: B("game/v4/parts/pet", "did: [{ ev: \"petCare\", on: `p:${b.pet}`, care: \"feed\" }] };",
      "did: [] };"),
    red: ["PC-1"]},
  "pc-shared": {why: "世話の親密度を、ほかの子にも入れる",
    patches: B("game/v4/pet", "p.bond = (Number(p.bond) || 0) + bond;",
      "p.bond = (Number(p.bond) || 0) + bond; for (const o of Object.values(s.petState)) if (o !== p) o.bond = (Number(o.bond) || 0) + bond;"),
    red: ["PC-2"]},
  "pc-energy": {why: "遊ぶで元気を使わない",
    patches: B("game/v4/pet", "if (kind === \"play\")\n        return k.play;", "if (kind === \"play\")\n        return 0;"),
    red: ["PC-3"]},
  "pc-energy-all": {why: "なでる・お風呂・散歩にも元気を1つ使わせる",
    patches: B("game/v4/pet", "const cost = energyCost(kind);", "const cost = energyCost(kind) || 1;"),
    red: ["PC-3"]},
  "pc-gap": {why: "世話の間隔（K-18）で区切らない",
    patches: B("game/v4/pet", "if ((0, cooldown_1.slotWait)(last, (0, cooldown_1.recoverMs)(\"care\", kind), now) > 0)",
      "if (false)"),
    red: ["PC-4"]},
  "pc-day": {why: "日が変わったら、世話の間隔を戻す",
    patches: B("game/v4/pet", "const last = (_c = (_b = (_a = s.petState) === null || _a === void 0 ? void 0 : _a[id]) === null || _b === void 0 ? void 0 : _b.care) === null || _c === void 0 ? void 0 : _c[kind];",
      "const last0 = (_c = (_b = (_a = s.petState) === null || _a === void 0 ? void 0 : _a[id]) === null || _b === void 0 ? void 0 : _b.care) === null || _c === void 0 ? void 0 : _c[kind]; const last = Math.floor((last0 + 32400000) / 86400000) === Math.floor((now + 32400000) / 86400000) ? last0 : undefined;"),
    red: ["PC-4"]},
  "pc-feedgap": {why: "ご飯も、ほかの世話のように間隔（30分）で区切る",
    patches: B2("game/v4/pet", [
      ["if (!feedRoom(cur))\n        return { why: \"full\" };",
        "if (!feedRoom(cur) || now - Number((((s.petState || {})[id] || {}).care || {}).feed || 0) < 30 * 60000)\n        return { why: \"full\" };"],
      ["p.fullAt = now;\n    return", "p.fullAt = now;\n    p.care = Object.assign(Object.assign({}, p.care), { feed: now });\n    return"],
    ]),
    red: ["PC-4"]},
  "pc-room": {why: "満腹度に空きが無くても、ご飯をあげる",
    patches: B("game/v4/pet", "return !(full > F.max - F.perDish);", "return full < F.max;"),
    red: ["PC-4", "SIM-1"]},
  "pc-decay": {why: "満腹度を時間で減らさない",
    patches: B("game/v4/pet", "const lost = (Math.max(0, now - f.at) / H) * k_gen_1.K[\"K-72\"].lossPerHour;", "const lost = 0;"),
    red: ["PC-4", "PC-5", "PA-5", "SIM-1"]},
  "pc-mood": {why: "機嫌の線より下でも、育ちを遅くしない",
    patches: B("game/v4/pet", "return moodLow(full) ? k_gen_1.K[\"K-72\"].growthMult : 1;", "return 1;"),
    red: ["PC-5", "SIM-1"]},
  "pc-bonddecay": {why: "親密度を、満腹度の時刻から1日ごとに1つ下げて見せる",
    patches: B("game/v4/pet", "bond: Number(p === null || p === void 0 ? void 0 : p.bond) || 0,",
      "bond: Math.max(0, (Number(p === null || p === void 0 ? void 0 : p.bond) || 0) - Math.floor((now - Number(p === null || p === void 0 ? void 0 : p.fullAt)) / 86400000)),"),
    red: ["PC-5"]},
  "pc-walk": {why: "散歩で満腹度を減らす（いまの G-125 の形）",
    patches: B("game/v4/pet", "p.care = Object.assign(Object.assign({}, p.care), { [kind]: now });",
      "p.care = Object.assign(Object.assign({}, p.care), { [kind]: now }); if (kind === \"walk\") { p.full = Math.max(0, fullNow(p, now) - 10); p.fullAt = now; }"),
    red: ["PC-6"]},
  "pc-sick": {why: "満腹度が 0 の子を病気にする",
    patches: B("game/v4/pet", "p.care = Object.assign(Object.assign({}, p.care), { [kind]: now });",
      "p.care = Object.assign(Object.assign({}, p.care), { [kind]: now }); if (fullNow(p, now) <= 0) p.sick = true;"),
    red: ["PC-6"]},
  "pc-notdex": {why: "図鑑に無い料理（買っただけ）でもご飯にできる",
    patches: B("game/v4/pet", "if (((_a = s.dex) === null || _a === void 0 ? void 0 : _a[`d:${d.dish}`]) === undefined)\n        return { why: \"not-dex\" };", ""),
    red: ["PC-7"]},
  "pc-mark": {why: "ご飯にできるかの印を読まない",
    patches: B("game/v4/pet", "if (!r.pet)\n        return { why: \"not-food\" };", ""),
    red: ["PC-7"]},
  "pc-onion": {why: "ビリヤニ（玉ねぎとスパイス）に、ご飯にできる印を付ける",
    patches: B("game/v4/content4", "\"biryani\": { ok: false,", "\"biryani\": { ok: true,"),
    red: ["PC-7"]},
  "pc-trickneed": {why: "芸の回数を、習熟度で減らさない",
    patches: B("game/v4/pet", "return Math.max(k.min, k.base - k.perLevel * (level - 1));", "return k.base;"),
    red: ["PC-8"]},
  "pc-practice": {why: "なでる・お風呂・散歩・ご飯も、芸の練習に数える",
    patches: B("game/v4/pet", "const trick = kind === \"play\" || kind === \"trick\" ?", "const trick = true ?"),
    red: ["PC-8"]},
  "pc-star": {why: "迎えた子に、図鑑の最高品質（星）を書く",
    patches: B("game/v4/pet", "    return { pet: id };\n}\nexports.bringPet4 = bringPet4;",
      "    s.best = Object.assign(Object.assign({}, s.best), { [`p:${id}`]: 1 });\n    return { pet: id };\n}\nexports.bringPet4 = bringPet4;"),
    red: ["PC-9"]},
  "pa-price": {why: "迎える値段を、何匹目でもはじめの1匹の値にする",
    patches: B("game/v4/pet", "const price = adoptPrice(n);", "const price = adoptPrice(0);"),
    red: ["PA-1"]},
  "pa-twice": {why: "同じ子を2度迎えられる",
    patches: B("game/v4/pet", "if (pets.includes(id) || (0, items_1.itemStarted4)(s, story))\n        return { why: \"already\" };", ""),
    red: ["PA-1"]},
  "pa-cap": {why: "飼える数を、K-48 の段より1つ多くする",
    patches: B("game/v4/pet", "return k_gen_1.K[\"K-48\"].atLevel.filter((lv) => level >= lv).length;",
      "return k_gen_1.K[\"K-48\"].atLevel.filter((lv) => level >= lv).length + 1;"),
    red: ["PC-2", "PA-2", "PA-5"]},
  "pa-release": {why: "ペットを手放してコインを受け取る操作を足す",
    patches: B("game/v4/parts/pet", "ops: [adoptOp, careOp, feedOp],",
      "ops: [adoptOp, careOp, feedOp, (0, engine_1.defineOp)({ type: \"pet.release\", hobby: \"pet\", parse: (b) => typeof b.pet === \"string\" ? { pet: b.pet } : null, run(s, b) { s.pets = s.pets.filter((x) => x !== b.pet); s.coins = s.coins + 100; return { ok: true }; } })],"),
    red: ["PA-3"]},
  "pa-coin": {why: "世話のたびに、コインを1つ渡す",
    patches: B("game/v4/pet", "p.bond = (Number(p.bond) || 0) + bond;",
      "p.bond = (Number(p.bond) || 0) + bond; s.coins = (Number(s.coins) || 0) + 1;"),
    red: ["PA-3"]},
  "pa-sell": {why: "売店で、ペットを品として買い取る",
    patches: B("game/v4/parts/cook", "function sellPrice(key) {", "function sellPrice(key) {\n    if (key.startsWith(\"p:\"))\n        return 500;"),
    red: ["PA-3"]},
  "pa-mig": {why: "移行で、満腹度を上限でなく 0 で置く（迎えたときの形と食い違う）",
    patches: B("game/v4/migrate", "full: Number(k_gen_1.K[\"K-72\"].max), fullAt: now,", "full: 0, fullAt: now,"),
    red: ["PA-5"]},
  "pa-capview": {why: "飼える数を超えて迎えていた子を、画面に出さない",
    patches: B("game/v4/pet", "pets.filter((id) => (0, catalog_1.isPet)(id)).map(one) : [],",
      "pets.filter((id) => (0, catalog_1.isPet)(id)).slice(0, cap).map(one) : [],"),
    red: ["PA-5"]},
  "pa-facility": {why: "共同クエストに、ペットの施設を足す",
    patches: B("game/v4/k.gen", "\"projects\": [{ \"id\": \"名所1\"",
      "\"projects\": [{ \"id\": \"ペットの家\", \"kind\": \"petHouse\", \"count\": \"all\", \"base\": 100 }, { \"id\": \"名所1\""),
    red: ["PA-6"]},
  "pa-world": {why: "名所が無い島では、ペットの元気を半分の速さで使う",
    patches: B("game/v4/parts/pet", "const r = (0, pet_1.care4)(s, b.pet, b.kind, c.now);",
      "const r = (0, pet_1.care4)(s, b.pet, b.kind, c.world.landmarks > 0 ? c.now : c.now + 1);"),
    red: ["PA-6"]},
  "tm-full": {why: "本文の満腹度を読む",
    patches: B2("game/v4/parts/pet", [
      ["{ pet: b.pet, key: b.key } : null;", "{ pet: b.pet, key: b.key, full: b.full } : null;"],
      ["const r = (0, pet_1.feed4)(s, b.pet, b.key, c.world.island, c.now);",
        "if (typeof b.full === \"number\") s.petState[b.pet] = Object.assign(Object.assign({}, s.petState[b.pet]), { full: b.full, fullAt: c.now }); const r = (0, pet_1.feed4)(s, b.pet, b.key, c.world.island, c.now);"],
    ]),
    red: ["TM-1"]},
  "tm-time": {why: "本文の時刻を、世話の時刻に使う",
    patches: B2("game/v4/parts/pet", [
      ["{ pet: b.pet, kind: b.kind } : null,", "{ pet: b.pet, kind: b.kind, at: b.at } : null,"],
      ["const r = (0, pet_1.care4)(s, b.pet, b.kind, c.now);", "const r = (0, pet_1.care4)(s, b.pet, b.kind, typeof b.at === \"number\" ? b.at : c.now);"],
    ]),
    red: ["TM-1"]},
  "sim-loss": {why: "満腹度の減りを、K-72 より 5% 速くする",
    patches: B("game/v4/pet", "const lost = (Math.max(0, now - f.at) / H) * k_gen_1.K[\"K-72\"].lossPerHour;",
      "const lost = (Math.max(0, now - f.at) / H) * k_gen_1.K[\"K-72\"].lossPerHour * 1.05;"),
    red: ["PC-5", "PA-5", "SIM-1"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`PC-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 のペット（段9）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
