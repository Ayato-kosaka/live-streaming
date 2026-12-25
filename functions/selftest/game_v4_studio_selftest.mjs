/**
 * **島のくらし Ver.4 のショート編集所と、ショートの提案の付せんの特典が、仕様（`docs/island-game-v4.md`
 * 14章 V-B08-1〜V-B08-10・V-F03-1・V-F03-2、23章 V-A06-3〜V-A06-5）どおりか。**（段8。#1769）
 *
 *     node functions/selftest/game_v4_studio_selftest.mjs
 *     BREAK=ed-wait node functions/selftest/game_v4_studio_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値は、この見張りが K と仕様の条から別に組む（受け口の関数の答えを写さない）。
 * **列・枠・1本の時間・美食家での短縮は、数値の試算（`tools/game/v4sim/`）の進め方と突き合わせる**
 * （SIM-1〜SIM-4。BAL-19・BAL-20・BAL-21・BAL-41）。**ログアウトして時刻だけ進めても、列が正しく
 * 捌けて受け取れる**ことは LO-1。**改造したクライアントが言い張れるものが無い**ことは LK-1。
 *
 * 足（確かめ）は条ごと。名前の頭は 編集所 ED（V-B08-n が ED-n）・共同と個人 FT（V-F03-n が FT-n）・
 * 付せんの特典 TP（V-A06-n が TP-n。TP-6 は空のとき・TP-7 は書き先・TP-8 は同時）・付せんの口 API・行動の数え EV・ログアウト LO・言い張り LK・試算 SIM・
 * 画面に返す素材の絵 VW。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {readFileSync, readdirSync} from "node:fs";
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
  task4,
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
  /** 美食家の在庫（料理の写真。VW-1 が素材の絵の参照を、受け口と別に引く） */
  const dishes = qg.QUIZ_DISHES4;
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg, ...stubs}});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    go: one("game/v4/gourmet"),
    ph: one("game/v4/photo"),
    sh: one("game/v4/shop"),
    bag: one("game/v4/bag"),
    tp: one("game/v4/tip4"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
    dishes,
  };
  /* 編集所の一式は、受け口（parts）と同じ読み込みの中の1枚を使う（細工が同じものに当たるように） */
  env.ed = load("game/v4/studio", {holder,
    patches: only(patches, closure("game/v4/studio")), stubs: {[STOCK]: qg}});
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/**
 * `lib/` の1枚の字を、細工を当てて読む（読み込まずに字だけを見る確かめのため）。
 * @param {object} env 一式
 * @param {string} rel `islandApi` など
 * @return {string} 字
 */
function srcOf(env, rel) {
  let src = readFileSync(join(LIB, `${rel}.js`), "utf8");
  for (const [from, to] of env.patches[rel] ?? []) src = src.split(from).join(to);
  return src;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTSTUDIOEDITSTUDIO";
const W1 = {island: ISL, landmarks: 1, tripSlots: 3};
const TR = (uid) => `gameTrial/${ISL}_${uid}`;

let opN = 0;
const newOp = () => `op-studio-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** 時刻の比べ（短縮の掛け算で 1ms 未満の端数が出る） */
const near = (a, b) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 1;

/**
 * 操作の文脈。
 * @param {object} over 上書き（`lanes` は島の同時処理枠）
 * @return {object} 文脈
 */
function ctx({lanes, ...over} = {}) {
  const world = lanes ? {...W1, editLanes: lanes} : W1;
  return {uid: ME, now: T0, world, seed: 7, op: "", place: "trial", ...over};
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
/** 取引の頭を通した書類（読み出しのあと） */
const me = (env, raw, c = ctx()) => env.en.me4(raw, c, env.reg).s;
/** 画面に返す形の編集所の欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).edit;

/**
 * 遊んでいる人の書類。導入クエストは終えた形・その日のデイリーは空。
 * @param {object} env 一式
 * @param {object} o `{open: 開く趣味, coins, c: 文脈, lv: 美食家のレベル, media: {鍵: 個数}}`
 * @return {object} 書類
 */
function quiet(env, {open = ["travel", "gourmet", "photo"], coins = 0, c = ctx(), lv = 1, media = {}} = {}) {
  const K = env.K;
  const s = env.en.fresh4(c.uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  s.coins = coins;
  s.xp = {...s.xp, gourmet: K["K-51"].cum[lv - 1]};
  const out = me(env, s, c);
  out.hobbies = Object.fromEntries(open.map((h) => [h, {at: c.now, by: "level"}]));
  for (const [key, n] of Object.entries(media)) env.bag.addItem4(out, out.island, key, n, c.now);
  return out;
}
const add1 = (items) => ({type: "edit.add", items});
const back = (key, n = 1) => ({type: "edit.back", key, n});
const take = () => ({type: "edit.take"});
const bagOf = (s, key) => Number(s.bag?.[key]) || 0;
/** 受け取りで増えた、編集の報酬のコイン（デイリーなど、同じ操作で進んだ別の報酬を除く） */
const editCoins = (before, r) => r.s.coins - before - (Number(r.got?.progress?.coins) || 0);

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

/* ---------------------------------------------------------------- 素材 */

/**
 * 素材の鍵の見本（料理の動画は希少度ごとに1つ・名所の写真は希少度ごとに1つ）。
 * @param {object} env 一式
 * @return {object} `{v: {common, uncommon, rare}, f: {...}, all: [{key, kind, rarity}]}`
 */
function samples(env) {
  const v = {};
  for (const [dish, rar] of Object.entries(env.go.RARITY4)) v[rar] ??= dish;
  const f = {};
  for (const l of env.ph.landmarks4()) f[l.rarity] ??= l.plot.id;
  need(Object.keys(v).length === 3 && Object.keys(f).length === 3, "希少度ごとの素材の見本が揃わない");
  return {v, f};
}
const V = (env, star = 3, rar = "common") => `v:${samples(env).v[rar]}:${star}`;
const F = (env, star = 2, rar = "common") => `f:${samples(env).f[rar]}:${star}`;
/** 1本の時間（K-44 から、この見張りが組む。分） */
const editMin = (K, lv) => K["K-44"].baseMin * (1 - Math.min(K["K-44"].cutMax, K["K-44"].cutPerLevel * (lv - 1)));
/** 報酬（K-45 × K-54 × 希少度。この見張りが組む） */
const rewardK = (K, kind, star, rar) => Math.round(K["K-45"].base[kind] * K["K-54"][star - 1] * K["K-45"].rarityMult[rar]);

/* ---------------------------------------------------------------- 口 */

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

/* ---------------- ショート編集所（14章 V-B08） ---------------- */

add("ED-1 編集所は1つで、動画素材と写真素材を同じ列で受け、時間がたつとコインに換える。趣味にしない（経験値・習熟度・スタミナを動かさず、ゲームの中だけで閉じる）（V-B08-1）", (env) => {
  const vk = V(env);
  const fk = F(env);
  let s = quiet(env, {media: {[vk]: 1, [fk]: 1}});
  s = ok(act(env, s, add1({[vk]: 1, [fk]: 1})), "動画と写真を入れる");
  const v = view(env, s);
  need(same(v.busy.map((x) => x.kind), ["video", "photo"]), `動画と写真が同じ列の枠に並ばない（${v.busy.map((x) => x.kind)}）`);
  for (const t of ["edit.add", "edit.back", "edit.take"]) {
    const d = env.reg.ops[t];
    need(d && d.hobby === undefined && d.stamina === undefined, `${t} が趣味かスタミナに結びついている`);
  }
  const xp = JSON.stringify(s.xp);
  const hobbies = Object.keys(s.hobbies).sort().join();
  const later = ctx({now: T0 + env.K["K-44"].baseMin * MIN});
  const t = act(env, s, take(), later);
  s = ok(t, "受け取る");
  need(t.got.edit.taken.n === 2 && t.got.edit.taken.coins > 0, "時間がたっても、コインに換わらない");
  need(JSON.stringify(s.xp) === xp && !("edit" in s.xp), "編集所で経験値が動く（趣味になっている）");
  need(Object.keys(s.hobbies).sort().join() === hobbies, "編集所で趣味が開く");
  const outside = [...closure("game/v4/parts/studio")].filter((x) => !x.startsWith("game/"));
  need(!outside.length, `編集所がゲームの外を読む（本物のショートの仕組みと混ざる）: ${outside}`);
  return true;
});

add("ED-2 予約の列は K-42 本ぶん（いま動いている分を含む）で、同時処理枠と別に持つ。まとめて1回で入れられ、超える分は断る（V-B08-2）", (env) => {
  const K = env.K;
  const cap = K["K-42"];
  const vk = V(env);
  for (const lanes of [K["K-43"].initial, Math.max(...K["K-43"].tiers)]) {
    const c = ctx({lanes});
    let s = quiet(env, {media: {[vk]: cap + 10}, c});
    s = ok(act(env, s, add1({[vk]: cap}), c), `枠${lanes}で ${cap} 本をまとめて入れる`);
    const v = view(env, s, c);
    need(v.cap === cap && v.used === cap, `列の数が K-42 と違う（${v.used}/${v.cap}）`);
    need(v.busy.length === lanes && v.queue.reduce((a, x) => a + x.n, 0) === cap - lanes, `枠${lanes}: 動いている分と待ちの分が違う`);
    const over = act(env, s, add1({[vk]: 1}), c);
    need(!over.ok && over.why === "queue-full", `枠${lanes}: K-42 を超えて入る（${over.why}）`);
    need(bagOf(over.s, vk) === 10, "断ったのに、持ち物が減る");
    /* できた分は列から出る（受け取る前でも、空いた分だけ入れられる） */
    const c2 = ctx({lanes, now: T0 + K["K-44"].baseMin * MIN});
    const again = act(env, s, add1({[vk]: lanes}), c2);
    need(again.ok, `枠${lanes}: できた分のぶん、入れ直せない（${again.why}）`);
    need(view(env, again.s, c2).used === cap, "できた分が列の数に残る");
  }
  need(refusedByShape(env, add1({[vk]: cap + 1})), "K-42 を超える数を、1回でまとめて送れる");
  const half = Math.ceil((cap + 1) / 2);
  const [a, b] = [V(env, 1), V(env, 2)];
  const two = act(env, quiet(env, {media: {[a]: half, [b]: half}}), add1({[a]: half, [b]: half}));
  need(!two.ok && two.why === "queue-full" && bagOf(two.s, a) === half, "2種類に分けると、K-42 を超えて入る");
  return true;
});

add("ED-3 同時処理枠は島の書類から読み（K-43 の初め2・`lane-<n>` で増える・上限あり）、一人ずつ使ってほかの人と取り合わない（V-B08-3）", (env) => {
  const K = env.K;
  const k43 = K["K-43"];
  const max = Math.max(k43.initial, ...k43.tiers);
  need(env.ed.editLanesOf({}) === k43.initial && env.ed.editLanesOf(undefined) === k43.initial, "島に何も無いときの枠が K-43 の初めと違う");
  const open = Object.fromEntries(k43.tiers.map((n) => [`lane-${n}`, {at: T0}]));
  need(env.ed.editLanesOf(open) === max, `lane-3〜lane-${max} が開いた島の枠が ${max} にならない`);
  need(env.ed.editLanesOf({"lane-3": {at: T0}, "trip-4": {at: T0}, "stove-3": {at: T0}}) === k43.initial + 1, "ほかの施設を同時処理枠に数える");
  need(env.ed.editLanesOf({...open, "lane-7": {at: T0}, "lane-8": {at: T0}}) === max, "K-43 の上限を超えて枠が増える");
  need(/editLanes: \(0, studio_1\.editLanesOf\)\(open\)/.test(srcOf(env, "game/v4/serve")), "島の書類を読むところが、同時処理枠を世界に入れない");
  const vk = V(env);
  for (const lanes of [undefined, 4]) {
    const c = ctx({lanes});
    const s = ok(act(env, quiet(env, {media: {[vk]: 9}, c}), add1({[vk]: 9}), c), "入れる");
    need(view(env, s, c).busy.length === (lanes ?? k43.initial), `島の枠 ${lanes ?? "なし"} で、動く本数が違う`);
  }
  /* 一人ずつ: Aが列を埋めても、Bは自分の枠で始まる */
  const a = ok(act(env, quiet(env, {media: {[vk]: K["K-42"]}}), add1({[vk]: K["K-42"]})), "Aが埋める");
  const cB = ctx({uid: "uidSELFTESTSTUDIOOTHERPLAYER"});
  const b = ok(act(env, quiet(env, {media: {[vk]: 1}, c: cB}), add1({[vk]: 1}), cB), "Bが入れる");
  need(view(env, b, cB).busy.length === 1 && view(env, a).busy.length === k43.initial, "ほかの人と枠を取り合う");
  return true;
});

add("ED-4 列の先頭から空いた枠へ自動で移り、ログアウト中も進む。前の1本が終わった時刻に次が始まる。持つのは始めた時刻と終わる時刻だけ（V-B08-4）", (env) => {
  const K = env.K;
  const m = K["K-44"].baseMin;
  const keys = [1, 2, 3, 4, 5].map((star) => V(env, star));
  let s = quiet(env, {media: Object.fromEntries(keys.map((k) => [k, 1]))});
  s = ok(act(env, s, add1(Object.fromEntries(keys.map((k) => [k, 1])))), "5本入れる");
  /* 操作なしで時刻だけ進めて読む */
  const c = ctx({now: T0 + 2.5 * m * MIN});
  const r = me(env, s, c);
  need(same(r.edit.done.map((d) => d.key), keys.slice(0, 4)), `列の先頭から順に上がらない（${r.edit.done.map((d) => d.key)}）`);
  need(same(r.edit.done.map((d) => d.at), [T0 + m * MIN, T0 + m * MIN, T0 + 2 * m * MIN, T0 + 2 * m * MIN]), "上がった時刻が、前の1本の終わりからの時刻にならない");
  const lanes = Object.values(r.edit.lanes);
  need(lanes.length === 1 && lanes[0].key === keys[4], "5本目が空いた枠に移らない");
  need(lanes[0].startedAt === T0 + 2 * m * MIN && lanes[0].endsAt === T0 + 3 * m * MIN, `5本目が読んだ時刻から始まる（始め ${(lanes[0].startedAt - T0) / MIN}分）`);
  need(same(Object.keys(lanes[0]).sort(), ["endsAt", "key", "startedAt"]), `枠に時刻のほかの数（進み具合など）を持つ: ${Object.keys(lanes[0])}`);
  need(view(env, r, c).lastAt === T0 + 3 * m * MIN, "読んだ画面の、最後の1本の時刻が違う");
  return true;
});

add("ED-5 1本の時間は種類と星によらず K-44 の基礎で、美食家のレベルで縮む。縮む量は枠に入ったときのレベルで決め、処理中にレベルが上がっても変えない（V-B08-5）", (env) => {
  const K = env.K;
  const cap = K["K-51"].cap;
  for (const lv of [1, 2, 5, 9, cap]) {
    const s = quiet(env, {lv});
    need(near(view(env, s).min * MIN, editMin(K, lv) * MIN), `Lv${lv} の1本の時間が K-44 の式と違う（${view(env, s).min}分）`);
  }
  const keys = [V(env, 1, "common"), F(env, 5, "rare"), V(env, 5, "rare")];
  let s = quiet(env, {media: Object.fromEntries(keys.map((k) => [k, 1]))});
  s = ok(act(env, s, add1(Object.fromEntries(keys.map((k) => [k, 1])))), "3本入れる");
  const m1 = editMin(K, 1) * MIN;
  need(Object.values(s.edit.lanes).every((l) => l.endsAt - l.startedAt === m1), "種類か星で、1本の時間が変わる");
  /* 処理中にレベルが上がる */
  const c5 = ctx({now: T0 + m1 / 2});
  s = me(env, s, c5);
  s.xp = {...s.xp, gourmet: K["K-51"].cum[8]};
  s = me(env, s, c5);
  need(Object.values(s.edit.lanes).every((l) => l.endsAt === T0 + m1), "処理中の1本の終わる時刻が、レベルが上がって書き換わる");
  const after = me(env, s, ctx({now: T0 + m1 + MIN}));
  const third = Object.values(after.edit.lanes)[0];
  need(third && third.startedAt === T0 + m1 && near(third.endsAt - third.startedAt, editMin(K, 9) * MIN), "上がったあとに枠に入った1本が、上がったレベルで縮まない");
  return true;
});

add("ED-6 できた分はまとめて受け取れ、受け取るまでいつまでも待って失われない。2回は受け取れない（V-B08-6）", (env) => {
  const vk = V(env);
  let s = ok(act(env, quiet(env, {media: {[vk]: 3}}), add1({[vk]: 3})), "3本入れる");
  const late = ctx({now: T0 + 400 * DAY});
  s = me(env, s, late);
  need(s.edit.done.length === 3 && view(env, s, late).done.n === 3, "長く置いたら、できた分が消える");
  const t = act(env, s, take(), late);
  need(t.ok && t.got.edit.taken.n === 3 && editCoins(s.coins, t) === 3 * env.ed.rewardOf(vk), `まとめて受け取った数かコインが違う（${JSON.stringify(t.got).slice(0, 200)}）`);
  s = t.s;
  const again = act(env, s, take(), late);
  need(!again.ok && again.why === "no-done" && again.s.coins === s.coins, "受け取ったものを、もう一度受け取れる");
  return true;
});

add("ED-7 報酬はコインで、K-45 の基礎 × 星（K-54）× 希少度。星を引き継ぎ、直接売るより高い（V-B08-7）", (env) => {
  const K = env.K;
  const {v, f} = samples(env);
  let total = 0;
  const media = {};
  for (const [kind, ids, pre] of [["video", v, "v"], ["photo", f, "f"]]) {
    for (const [rar, id] of Object.entries(ids)) {
      for (let star = 1; star <= K["K-53"]; star++) {
        const key = `${pre}:${id}:${star}`;
        const want = rewardK(K, kind, star, rar);
        need(env.ed.rewardOf(key) === want, `${key} の報酬が式と違う（${env.ed.rewardOf(key)} / ${want}）`);
        need(want > env.sh.mediaPrice(key), `${key} を直接売るほうが高い`);
        media[key] = 1;
        total += want;
      }
    }
  }
  const c = ctx({lanes: 6});
  let s = quiet(env, {media, c});
  s = ok(act(env, s, add1(media), c), "全部入れる");
  const t = act(env, s, take(), ctx({lanes: 6, now: T0 + DAY}));
  need(t.ok && editCoins(s.coins, t) === total && t.got.edit.taken.coins === total, `まとめて受け取ったコインが式の合計と違う（${t.got?.edit?.taken?.coins} / ${total}）`);
  return true;
});

add("ED-8 列に入れた素材は持ち物から出て売れない。始まる前なら列から外して戻せ、始まったものは戻せない（V-B08-8）", (env) => {
  const vk = V(env);
  let s = ok(act(env, quiet(env, {media: {[vk]: 3}}), add1({[vk]: 3})), "3本入れる");
  need(bagOf(s, vk) === 0, "列に入れても、持ち物に残る");
  const sell = act(env, s, {type: "shop.sell", key: vk, n: 1});
  need(!sell.ok, "列に入れた素材を売店で売れる（直接売ると編集の両方を受け取れる）");
  const two = act(env, s, back(vk, 2));
  need(!two.ok && two.why === "started" && bagOf(two.s, vk) === 0, "始まった素材まで、列から戻せる");
  const one = act(env, s, back(vk, 1));
  s = ok(one, "始まる前の1本を戻す");
  need(bagOf(s, vk) === 1 && view(env, s).used === 2 && view(env, s).busy.length === 2, "戻した1本が持ち物に戻らないか、動いている分が減る");
  const sold = act(env, s, {type: "shop.sell", key: vk, n: 1});
  need(sold.ok, `戻した素材が売れない（${sold.why}）`);
  return true;
});

add("ED-9 時間の短縮は編集に効き、縮めても報酬は変えない（V-B08-9）", (env) => {
  const K = env.K;
  const m = editMin(K, 1) * MIN;
  const vk = V(env, 4, "uncommon");
  let s = ok(act(env, quiet(env, {media: {[vk]: 2}}), add1({[vk]: 1})), "1本入れる");
  env.ed.boostEdit(s, 4 * MIN, 2, T0 + MIN);
  need(Object.values(s.edit.lanes)[0].endsAt === T0 + m - 4 * MIN, "時間の短縮で、終わる時刻が早まらない");
  env.ed.boostEdit(s, m, 2, T0 + 2 * MIN);
  need(s.edit.done.length === 1 && !Object.keys(s.edit.lanes).length, "残りより長い短縮で、上がらない");
  need(s.edit.boost === 6 * MIN, `余った短縮が残らない（${s.edit.boost}）`);
  s = ok(act(env, s, add1({[vk]: 1}), ctx({now: T0 + 3 * MIN})), "もう1本入れる");
  const l = Object.values(s.edit.lanes)[0];
  need(l && l.endsAt === T0 + 3 * MIN + m - 6 * MIN && !s.edit.boost, "余った短縮が、次の1本に効かない");
  const t = act(env, s, take(), ctx({now: T0 + DAY}));
  need(t.ok && t.got.edit.taken.coins === 2 * rewardK(K, "video", 4, "uncommon"), "縮めた分の報酬が変わる");
  return true;
});

add("ED-10 処理の能力は試算の線に収まる: 2時間集めた分が入りきり、閉じてから K-64 の時間内に全部上がる（V-B08-10。BAL-19 の実装側）", (env) => {
  const K = env.K;
  /* 2時間で20個（オーナーの目安）を、集めたその場で入れていく */
  const vk = V(env);
  let s = quiet(env, {media: {[vk]: 20}});
  for (let i = 0; i < 20; i++) s = ok(act(env, s, add1({[vk]: 1}), ctx({now: T0 + i * 6 * MIN})), `${i + 1} 個目を入れる`);
  const close = T0 + 2 * H;
  const v = view(env, s, ctx({now: close}));
  need(v.lastAt !== null && v.lastAt - close <= K["K-64"].editDoneMaxHours * H, `閉じてから最後の1本まで K-64 を超える（${((v.lastAt - close) / H).toFixed(1)}時間）`);
  return true;
});

/* ---------------- 共同の並列と個人の能力（14章 V-F03） ---------------- */

add("FT-1 同時処理枠（島の全員で増やす）と、1本の時間（美食家の習熟度）を分けて持つ: 枠を増やしても1本の時間は同じ、レベルを上げても枠は同じ（V-F03-1）", (env) => {
  const K = env.K;
  for (const lv of [1, 9]) {
    const mins = [2, 6].map((lanes) => view(env, quiet(env, {lv, c: ctx({lanes})}), ctx({lanes})).min);
    need(mins[0] === mins[1], `Lv${lv}: 枠の数で1本の時間が変わる（${mins}）`);
  }
  for (const lanes of [2, 6]) {
    const ls = [1, 9].map((lv) => view(env, quiet(env, {lv, c: ctx({lanes})}), ctx({lanes})).lanes);
    need(ls[0] === lanes && ls[1] === lanes, `枠${lanes}: 美食家のレベルで枠の数が変わる（${ls}）`);
  }
  need(K["K-43"].initial === 2, "K-43 の初めの枠が 2 でない（試算の前提）");
  return true;
});

add("FT-2 美食家を開いていない人・レベルの低い人も、基礎の時間で写真素材を処理できる（V-F03-2）", (env) => {
  const K = env.K;
  const fk = F(env, 3, "rare");
  let s = quiet(env, {open: ["photo"], media: {[fk]: 3}});
  need(!s.hobbies.gourmet, "見本の前提が崩れた（美食家が開いている）");
  s = ok(act(env, s, add1({[fk]: 3})), "美食家を開いていない人が写真素材を入れる");
  need(view(env, s).min === K["K-44"].baseMin, "美食家を開いていない人の1本の時間が、基礎でない");
  const t = act(env, s, take(), ctx({now: T0 + 2 * K["K-44"].baseMin * MIN}));
  need(t.ok && t.got.edit.taken.n === 3, "美食家を開いていない人の写真素材が滞る");
  return true;
});

/* ---------------- 行動の数え ---------------- */

add("EV-1 入れると導入クエストの「列に入れる」、受け取ると1本ごとに「受け取る」とデイリーの編集を数える", (env) => {
  const K = env.K;
  const vk = V(env);
  let s = quiet(env, {media: {[vk]: 2}});
  const done = {...s.intro.done};
  delete done.enqueue;
  delete done.receiveEdit;
  s.intro = {done, seen: {}};
  s.daily = {day: env.day.day4(T0), at: T0, tasks: [task4("edit", `o:${vk.split(":")[1]}`, {need: 3})]};
  const a = act(env, s, add1({[vk]: 2}));
  s = ok(a, "入れる");
  need((s.intro.seen?.enqueue ?? 0) >= 1 || s.intro.done.enqueue, "導入クエストの「列に入れる」を数えない");
  const t = act(env, s, take(), ctx({now: T0 + K["K-44"].baseMin * MIN}));
  s = ok(t, "受け取る");
  need(s.daily.tasks[0].n === 2, `デイリーの編集を、受け取った本数ぶん数えない（${s.daily.tasks[0].n}）`);
  need((s.intro.seen?.receiveEdit ?? 0) >= 1 || s.intro.done.receiveEdit, "導入クエストの「受け取る」を数えない");
  return true;
});

/* ---------------- ログアウトして時刻だけ進める ---------------- */

add("LO-1 列を K-42 本で埋めてログアウトし、時刻だけ進めても列が正しく捌け、まとめて受け取れる。途中で読んでも読まなくても、同じところに着く", (env) => {
  const K = env.K;
  const cap = K["K-42"];
  const {v, f} = samples(env);
  const media = {};
  let want = 0;
  for (let i = 0; i < cap; i++) {
    const key = i % 2 ? `v:${v.rare}:${1 + (i % 5)}` : `f:${f.uncommon}:${1 + (i % 5)}`;
    media[key] = (media[key] ?? 0) + 1;
    want += env.ed.rewardOf(key);
  }
  const s0 = ok(act(env, quiet(env, {media}), add1(media)), `${cap} 本入れる`);
  const m = editMin(K, 1) * MIN;
  const end = T0 + Math.ceil(cap / K["K-43"].initial) * m;
  need(view(env, s0).lastAt === end, `最後の1本の時刻が、枠と1本の時間から組んだ値と違う（${(view(env, s0).lastAt - T0) / MIN}分）`);
  /* 途中で何度か読む人と、一度も読まない人 */
  let peek = structuredClone(s0);
  for (const t of [T0 + 37 * MIN, T0 + 2 * H, T0 + 2 * H + 1, T0 + 5 * H]) peek = me(env, peek, ctx({now: t}));
  const lateC = ctx({now: end + DAY});
  const a = me(env, peek, lateC);
  const b = me(env, structuredClone(s0), lateC);
  need(same(a.edit, b.edit), "途中で読んだ人と読まなかった人で、列の行き先が違う");
  need(b.edit.done.length === cap && !b.edit.queue.length && !Object.keys(b.edit.lanes).length, "時刻だけ進めても、列が捌けない");
  need(Math.max(...b.edit.done.map((d) => d.at)) === end, "最後の1本の上がった時刻が違う");
  const t = act(env, b, take(), lateC);
  need(t.ok && t.got.edit.taken.n === cap && editCoins(b.coins, t) === want, `まとめて受け取った数かコインが違う（${t.got?.edit?.taken?.n}本・${t.got?.edit?.taken?.coins} / ${want}）`);
  return true;
});

/* ---------------- 言い張れないこと ---------------- */

add("VW-1 画面に返す素材の行（持ち物の素材・編集中・つぎに編集・できあがり）は、持ち物と図鑑と同じ素材の絵の参照（料理の写真・名所の写真と、動画か写真かの印）を持ち、それ以外の欄（クイズの答えなど）を持たない（V-H03-1・VU-60・Q-11）", (env) => {
  const {v: vs, f: fs} = samples(env);
  const keys = [1, 2, 3, 4, 5].map((star) => V(env, star));
  const fk = F(env);
  /* 動画5本と写真1本を入れ、動画1本と写真1本を持ち物に残す */
  let s = quiet(env, {media: {...Object.fromEntries(keys.map((k) => [k, 2])), [fk]: 2}});
  s = ok(act(env, s, add1({...Object.fromEntries(keys.map((k) => [k, 1])), [fk]: 1})), "動画5本と写真1本を入れる");
  /* 初めの2本が上がった直後に読む（時刻は口が返した終わる時刻から。2本が上がり、2本が編集中、2本が待ち） */
  const first = Math.min(...view(env, s).busy.map((b) => b.endsAt));
  const c = ctx({now: first + MIN});
  const v = view(env, me(env, s, c), c);
  const parts = {media: v.media, busy: v.busy, queue: v.queue, done: v.done.items};
  for (const [k, xs] of Object.entries(parts)) need(xs.length > 0, `見本に ${k} の行が無い（見張れない）`);
  const all = Object.values(parts).flat();
  need(all.some((x) => x.key === fk), "写真素材の行が、編集所の画面に出ない");
  /* 期待する絵は、受け口を通さずに引く（料理は美食家の在庫の写真・名所は名所の見え方の写真） */
  const dish = env.dishes.find((d) => d.id === vs.common);
  const lm = env.ph.landmarks4().find((l) => l.plot.id === fs.common);
  need(dish && dish.photo && lm, "見本の料理か名所が引けない（見張れない）");
  const want = {v: {photo: dish.photo, mark: "video"}, f: {photo: env.ph.landmarkView(lm).photo, mark: "camera"}};
  for (const [k, xs] of Object.entries(parts)) {
    for (const x of xs) {
      const w = want[x.key.split(":")[0]];
      need(x.media && x.media.photo === w.photo, `${k} の ${x.key} に素材の絵が無い・違う（${x.media && x.media.photo}）`);
      need(x.media.mark === w.mark, `${k} の ${x.key} の印が違う（${x.media.mark}）`);
      const extra = Object.keys(x.media).filter((f) => !["photo", "card", "v", "date", "mark"].includes(f));
      need(!extra.length, `${k} の ${x.key} の絵の参照に、ほかの欄がある: ${extra}`);
    }
  }
  return true;
});

add("LK-1 改造した画面が、終わる時刻・報酬・特典の数を言い張れない（口から余計な欄を送っても無視・形の違う本文は断る・付せんの特典を書く操作が無い）", async (env) => {
  const K = env.K;
  const vk = V(env, 2, "rare");
  const f = makeDb();
  f.docs.set(TR(UID.t), {v: structuredClone(quiet(env, {media: {[vk]: 3}, c: ctx({uid: UID.t})})), ver: 0});
  const {call, clock} = v4Caller(env, f);
  const lie = {endsAt: 0, startedAt: 0, lanes: {"lane-1": {key: vk, endsAt: 0}}, done: [{key: vk, at: 0}],
    boost: 9e9, tips: {[env.day.day4(T0)]: 99}, tip: {day: "2099-01-01", n: 0}, coins: 1e6, n: 99, lv: 99};
  const a = await call("POST", "/game/v4/act", "Bearer t", {...add1({[vk]: 2}), ...lie, op: newOp()});
  need(a.status === 200 && a.body.ok, `口から入れられない（${a.status}・${a.body?.why}）`);
  const doc = () => f.docs.get(TR(UID.t)).v;
  const m = editMin(K, 1) * MIN;
  need(Object.values(doc().edit.lanes).every((l) => l.endsAt === T0 + m), "送った終わる時刻が書類に入る");
  need(!doc().edit.boost && !doc().edit.tips && !doc().edit.tip && !doc().edit.done.length && doc().coins === 0, "送った特典・できた分・コインが書類に入る");
  const early = await call("POST", "/game/v4/act", "Bearer t", {...take(), ...lie, op: newOp()});
  need(!early.body?.ok, "終わる前に、言い張って受け取れる");
  clock.t = T0 + m;
  const t = await call("POST", "/game/v4/act", "Bearer t", {...take(), ...lie, op: newOp()});
  need(t.body?.ok && doc().coins === 2 * rewardK(K, "video", 2, "rare"), `受け取ったコインが、言い張った値になる（${doc().coins}）`);
  const bad = [{[vk.replace(/:2$/, ":9")]: 1}, {[vk]: 0}, {[vk]: 1.5}, {[vk]: "1"}, {[vk]: K["K-42"] + 1}, {}, [vk],
    Object.fromEntries(Array.from({length: 65}, (_, i) => [`v:x${i}:1`, 1]))];
  for (const items of bad) need(refusedByShape(env, add1(items)), `形の違う本文を受ける: ${JSON.stringify(items).slice(0, 60)}`);
  need(refusedByShape(env, back(vk, 0)) && refusedByShape(env, {type: "edit.back", key: "m:flour", n: 1}), "形の違う戻しを受ける");
  const none = await call("POST", "/game/v4/act", "Bearer t", {...add1({[V(env, 5)]: 1}), op: newOp()});
  need(!none.body?.ok, "持っていない素材を入れられる");
  /* 時間短縮（`boost.*`）は、ジュエルか広告で払って、縮める量をサーバーが K-65 から決める3つだけ
     （表8-6。言い張れないことは game_v4_boost_selftest の LK-1）。
     `story.tip` は物語の「初めて起きたときの1行」を出したと書くだけで、付せんの特典（`edit.tips`）にも
     時刻の言い張りにも触らない（書く時刻はサーバーの時計。game_v4_tip_selftest の TP-4） */
  const types = Object.keys(env.reg.ops).filter((x) => /^edit\.|tip|note|sticky|boost/.test(x));
  need(same(types.sort(), ["boost.ad", "boost.jewel", "boost.ticket", "edit.add", "edit.back", "edit.take", "story.tip"]),
    `画面から特典や時刻を書ける操作がある: ${types}`);
  return true;
});

/* ---------------- 付せんの特典（23章 V-A06） ---------------- */

/**
 * 島の書類を偽の置き場に置き、付せんの特典を使う道具を返す。
 * @param {object} env 一式
 * @param {object} s 書類
 * @return {object} `{f, mark(theme, now, worth), doc()}`
 */
function tipDb(env, s) {
  const f = makeDb();
  f.docs.set(TR(ME), {v: structuredClone(s), ver: 0});
  return {
    f,
    mark: (theme, now, worth = true) => env.tp.markTip4(f.db, ME, theme, now, worth),
    doc: () => structuredClone(f.docs.get(TR(ME)).v),
    put: (x) => f.docs.set(TR(ME), {v: structuredClone(x), ver: 1}),
  };
}
/** 本番の書類と、切り替えの目印（V-T の移行。`shape.ts` の `switchOf`） */
const PL = (uid) => `gamePlayers/${ISL}_${uid}`;
const SWITCH = "gameConfig/switch";
/** 本番で立っているショートのテーマ（`GET /notes/themes` の id。2026-12-22 に本番で確かめた） */
const SHORTS = "shorts-idea";
const SHORTS2 = "shorts-improvement-idea";
/* TS の表は字で読まない。島じゅうで1本の読み方（`tools/sprites/tsread.mjs`）を通す */
const THEMES = must(readArray(readFileSync(join(REPO, "site/content/themes.ts"), "utf8"), "THEME_ROWS",
  {keys: ["id"], idKey: "id"}), "themes.ts の THEME_ROWS").map((x) => x.id);
/** 日本時間の日時 */
const jst = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 9, mi);

add("TP-3 ゲームの報酬に結びつく意見は、ショートのテーマの付せんだけ。ほかのテーマの付せんでは何も書かない。付せんの字や名前をゲームに写さない（V-A06-3）", async (env) => {
  need(THEMES.length > 10 && !THEMES.some((x) => x.startsWith("shorts")), `見本の前提が崩れた（テーマ ${THEMES.length} 件）`);
  for (const x of [SHORTS, SHORTS2, "shorts"]) need(env.tp.isShortTheme4(x), `ショートのテーマ「${x}」を特典の対象にしない`);
  const vk = V(env);
  const s = ok(act(env, quiet(env, {media: {[vk]: 5}}), add1({[vk]: 3})), "入れる");
  const t = tipDb(env, s);
  for (const theme of [...THEMES, "", "Shorts", "shorts-", "shortstory", "my-shorts"]) {
    need(await t.mark(theme, T0) === null, `「${theme}」の付せんで特典が付く`);
  }
  need(same(t.doc(), s), "ほかのテーマの付せんで、島の書類が書き換わる");
  need(same(await t.mark(SHORTS, T0), {n: 3}), "ショートのテーマの付せんで特典が付かない");
  const d = t.doc();
  need(same(d.edit.tip, {day: env.day.day4(T0), n: 1}), `特典を付けた日と回数だけでない: ${JSON.stringify(d.edit.tip)}`);
  need(same(Object.keys(d.edit).sort(), ["done", "lanes", "queue", "swept", "tip"]), `書類に知らない欄が付く: ${Object.keys(d.edit)}`);
  d.edit = s.edit;
  need(same(d, s), "編集所のほかに、書類が書き換わる");
  need(env.tp.markTip4.length === 5 && /tip\.markTip4\(db, uid, theme, now, tip\.tipWorth4\(text\)\)/.test(srcOf(env, "islandApi")),
    "付せんの特典の道具が、字や名前を受け取る");
  return true;
});

add("TP-4 ショートのテーマに貼ると、編集中と順番待ちの素材の編集がぜんぶ終わり、すぐ受け取れる。特典は1人1日1回で、日本時間0時に戻る。2枚目からも貼れて、特典は付かない（V-A06-4。BAL-41 の実装側）", async (env) => {
  const K = env.K;
  const per = K["K-73"].perDay;
  const vk = V(env);
  const fk = F(env);
  /* 日本時間 12/20 23:50 に、枠より多く入れる（貼る前: 1本もできていない） */
  const t1 = jst(2026, 12, 20, 23, 50);
  const c1 = ctx({now: t1});
  const s = ok(act(env, quiet(env, {media: {[vk]: 14, [fk]: 6}, c: c1}), add1({[vk]: 6, [fk]: 2}), c1), "入れる");
  const v0 = view(env, s, c1);
  need(v0.done.n === 0 && v0.used === 8 && v0.queue.length > 0, "見本の前提が崩れた（待ちが無い）");
  need(same(v0.tip, {today: 0, perDay: per, held: false, swept: null}), `貼る前の特典の欄が違う: ${JSON.stringify(v0.tip)}`);
  const t = tipDb(env, s);
  /* 23:59 に付せんを3枚 */
  const late = jst(2026, 12, 20, 23, 59);
  const marks = [];
  for (let i = 0; i < 3; i++) marks.push(await t.mark(SHORTS, late + i * 1000));
  need(same(marks, Array.from({length: 3}, (_, i) => (i < per ? {n: 8} : {miss: "used"}))), `1日の特典が ${per} 回で止まらない（${JSON.stringify(marks)}）`);
  need(t.doc().edit.done.length === 8 && !t.doc().edit.queue.length, "貼ったその場で、編集が終わっていない（ゲームを開くまで待つ）");
  const cL = ctx({now: late + 5000});
  const r1 = me(env, t.doc(), cL);
  const v1 = view(env, r1, cL);
  need(v1.used === 0 && !v1.busy.length && !v1.queue.length && v1.done.n === 8, `編集が全部は終わらない（できた ${v1.done.n}・残り ${v1.used}）`);
  need(r1.edit.done.every((d) => d.at === late), "できた時刻が、特典を使った時刻でない");
  need(same(v1.tip, {today: per, perDay: per, held: false, swept: {at: late, n: 8}}), `使ったあとの特典の欄が違う: ${JSON.stringify(v1.tip)}`);
  /* 受け取りは1回だけで、量は待って上がったときと同じ（V-B08-9） */
  const g = act(env, r1, take(), cL);
  const want = 6 * rewardK(K, "video", 3, "common") + 2 * rewardK(K, "photo", 2, "common");
  need(g.ok && g.got.edit.taken.n === 8 && g.got.edit.taken.coins === want, `特典で上がった分の報酬が変わる（${g.got?.edit?.taken?.coins} / ${want}）`);
  need(view(env, g.s, cL).tip.swept === null, "受け取ったあとも、特典で上がった印が残る");
  need(act(env, g.s, take(), cL).why === "no-done", "特典で上がった分を、2回受け取れる");
  /* 同じ日に入れ直しても、2回目は終わらない（日をまたぐ前の2枚目） */
  const again = ok(act(env, g.s, add1({[vk]: 3}), cL), "入れ直す");
  t.put(again);
  need((await t.mark(SHORTS2, late + 59_999 - 1000)).miss === "used", "同じ日に、もう1つのショートのテーマで2回目の特典が付く");
  const r1b = me(env, t.doc(), ctx({now: late + 59_999}));
  need(r1b.edit.done.length === 0 && view(env, r1b, ctx({now: late + 59_999})).used === 3, "同じ日の2枚目で、編集が終わる");
  /* 日本時間0時で戻る（朝4時ではない） */
  t.put(r1b);
  need((await t.mark(SHORTS, jst(2026, 12, 20, 23, 59) + 59_999)).miss === "used", "0時の前に、次の日の特典が付く");
  const m0 = jst(2026, 12, 21, 0, 0);
  need((await t.mark(SHORTS, m0)).n === 3, "日本時間0時で、特典の数が戻らない");
  const r2 = me(env, t.doc(), ctx({now: m0 + 1000}));
  need(r2.edit.done.length === 3 && !r2.edit.queue.length, "次の日の特典で、編集が終わらない");
  need(r2.edit.tip?.day === env.day.day4(m0) && r2.edit.tip.n === per, "次の日の特典が、書類に残らない");
  t.put(r2);
  need((await t.mark(SHORTS, jst(2026, 12, 21, 3, 59))).miss === "used" && (await t.mark(SHORTS, jst(2026, 12, 21, 4, 1))).miss === "used", "朝4時の区切りで、もう一度特典が付く");
  /* 付せんの口: 貼れたあとに特典を使い、しくじっても貼れたまま。付いた本数か、付かない訳を答えに足す */
  const api = srcOf(env, "islandApi");
  const p = api.indexOf("const ref = NOTES.doc();");
  const setAt = api.indexOf("await ref.set(", p);
  const hookAt = api.indexOf("await noteShortTip(theme, who.uid, now, text)", p);
  const jsonAt = api.indexOf("res.json(", setAt);
  need(p > 0 && setAt > p && hookAt > setAt && hookAt < jsonAt, "付せんの口が、貼る前に特典の印を書く（印がしくじると付せんが貼れない）");
  need(/const perk = !priv && who \? await noteShortTip\(theme, who\.uid, now, text\) : \{\};/.test(api), "付せんの口が、公開の付せんでログインした人にだけ印を書く形でない");
  need(/Object\.assign\(\{\}, perk\)/.test(api.slice(jsonAt, jsonAt + 300)), "特典が付いたことを、付せんの口が返さない");
  const body = api.slice(api.indexOf("async function noteShortTip("), api.indexOf("async function privateStickies("));
  need(/try \{[\s\S]*await tip\.markTip4\([\s\S]*\}\s*catch \(e\) \{[\s\S]*logger\.warn[\s\S]*return \{\};/.test(body), "特典のしくじりが、付せんの口まで投げる");
  need(body.includes('return "miss" in got ? { perkWhy: got.miss } : { perk: true, perkN: got.n };'), "付いた本数と、付かない訳を、付せんの口が返さない");
  return true;
});

add("TP-5 付せんの特典に重複を防ぐ仕組みを置かない: 同じ中身を毎日貼っても、毎日1回ずつ付く。配信中かどうかで変えない（V-A06-5）", async (env) => {
  const vk = V(env);
  let s = quiet(env, {media: {[vk]: 9}});
  const t = tipDb(env, s);
  const days = [jst(2026, 12, 20, 12), jst(2026, 12, 21, 12), jst(2026, 12, 22, 9)];
  for (const d of days) {
    const c = ctx({now: d});
    s = ok(act(env, t.doc(), add1({[vk]: 3}), c), "入れる");
    t.put(s);
    need((await t.mark(SHORTS, d + 1000)).n === 3, `${new Date(d).toISOString()} の付せんで特典が付かない`);
    const c2 = ctx({now: d + 2000});
    const r = me(env, t.doc(), c2);
    need(r.edit.done.length === 3, `${new Date(d).toISOString()} の特典で、編集が終わらない`);
    t.put(ok(act(env, r, take(), c2), "受け取る"));
  }
  for (const name of ["game/v4/tip4", "game/v4/studio", "game/v4/parts/studio"]) {
    need(!/live|stream|配信中/i.test(srcOf(env, name).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), `${name} が配信中かどうかを見る`);
  }
  return true;
});

add("TP-6 編集所が空のときに貼っても、特典は付かず、その日の1回は残る（取り置かない）。入れてから貼れば、同じ日に効く。前の版が取り置いた1回と印は消さず、次に入れた素材の全部に使う（V-A06-4・決定の記録 0135）", async (env) => {
  const vk = V(env);
  const s0 = quiet(env, {media: {[vk]: 30}});
  const t = tipDb(env, s0);
  const d1 = jst(2026, 12, 20, 12);
  need(same(await t.mark(SHORTS, d1), {miss: "empty"}), "空のときに貼ると、付いたことになる");
  need(same(t.doc(), s0), "空のときに貼ると、書類が書き換わる（その日の1回が減る）");
  const c1 = ctx({now: d1 + MIN});
  t.put(ok(act(env, t.doc(), add1({[vk]: 4}), c1), "入れる"));
  const v1 = view(env, t.doc(), c1);
  need(v1.used === 4 && v1.done.n === 0 && v1.tip.today === 0 && !v1.tip.held, `空のときの1枚が、あとから効く: ${JSON.stringify(v1.tip)}`);
  need(same(await t.mark(SHORTS, d1 + 2 * MIN), {n: 4}), "入れてから貼っても、同じ日に効かない");
  /* 書類には残っていても、もうできあがっている時刻なら空（仕上がりを待つだけの人の1回を使わない） */
  const d2 = jst(2026, 12, 21, 12);
  t.put(ok(act(env, act(env, t.doc(), take(), c1).s, add1({[vk]: 1}), ctx({now: d2})), "1本だけ入れる"));
  const late = d2 + editMin(env.K, 1) * MIN + 1;
  need(same(await t.mark(SHORTS, late), {miss: "empty"}), "もうできあがっている素材に、特典を使ってしまう");
  /* 前の版が取り置いた1回（`sweep`）: 空のまま貼っても消えず、次に入れた全部に使い、使えば無くなる */
  const old = quiet(env, {media: {[vk]: 30}});
  old.edit = {...old.edit, sweep: env.day.day4(d1), tip: {day: env.day.day4(d1), n: 1}};
  t.put(old);
  need(view(env, t.doc(), ctx({now: d1 + MIN})).tip.held === true, "取り置いてある1回が、画面に出ない");
  need((await t.mark(SHORTS, d2)).miss === "empty" && same(t.doc(), old), "取り置いてある人が空のまま貼ると、取り置きが変わる");
  const c3 = ctx({now: jst(2026, 12, 22, 9)});
  const a = ok(act(env, t.doc(), add1({[vk]: 7}), c3), "入れる");
  const va = view(env, a, c3);
  need(va.done.n === 7 && va.used === 0 && !va.tip.held && va.tip.swept?.n === 7, `取り置いてある1回で、入れた全部が上がらない（${va.done.n}本・${JSON.stringify(va.tip)}）`);
  need(va.tip.today === 0, "取り置いてある1回を使うと、今日の分まで使ったことになる");
  t.put(ok(act(env, a, add1({[vk]: 5}), c3), "もう一度入れる"));
  need(view(env, t.doc(), c3).used === 5, "使ったはずの1回が、もう一度効く");
  need(same(await t.mark(SHORTS, c3.now + MIN), {n: 5}), "取り置きを使った日に、その日の1回が付かない");
  /* 前の版が書いた印（まだ取引の頭を通っていない）: 1回だけ効き、同じ日にもう1回は付かない */
  const pend = quiet(env, {media: {[vk]: 9}});
  pend.edit = {...pend.edit, tips: {[env.day.day4(d1)]: 1}};
  t.put(pend);
  need((await t.mark(SHORTS, d1 + MIN)).miss === "used", "前の版の印がある日に、2回目の特典が付く");
  need(view(env, me(env, t.doc(), c1), c1).tip.held === true, "前の版の印の1回が、消える");
  const p1 = ok(act(env, t.doc(), add1({[vk]: 3}), c1), "入れる");
  need(view(env, p1, c1).done.n === 3, "前の版の印の1回が、次に入れた素材に効かない");
  need(view(env, ok(act(env, p1, add1({[vk]: 2}), c1), "もう一度入れる"), c1).used === 2, "前の版の印が、同じ日に2回効く");
  return true;
});

add("TP-9 ひとことだけの付せんには特典が付かず、その日の1回は残る。線は、かな・漢字・英数字で30字と、2つのこと（読点では分けない）。記号・リンク・書く板の見出しでは届かない（V-A06-7・決定の記録 0135）", async (env) => {
  const vk = V(env);
  const s = ok(act(env, quiet(env, {media: {[vk]: 3}}), add1({[vk]: 3})), "入れる");
  const t = tipDb(env, s);
  need(same(await t.mark(SHORTS, T0, false), {miss: "thin"}) && same(t.doc(), s), "ひとことだけの付せんで、特典か、その日の1回が動く");
  need(same(await t.mark(SHORTS, T0 + MIN), {n: 3}), "書き足して貼り直しても、特典が付かない");
  const w = env.tp.tipWorth4;
  const x = (n) => "あ".repeat(n);
  for (const [text, want] of [
    [`${x(15)}\n${x(15)}`, true], [`${x(14)}\n${x(15)}`, false], [x(80), false], [`${x(26)}。${x(4)}`, true], [`${x(27)}。${x(3)}`, false],
    [`${x(15)}\n見せ場：${x(15)}`, true], [`${x(15)}\n見せ場：${x(12)}`, false], [`${x(15)}\n気になったところ：${x(8)}`, false],
    [`${x(10)}\n${x(10)}\nhttps://www.youtube.com/watch?v=abcdefghijklmno`, false], [`${x(10)}！！！！！！！！！！\n${x(10)}……………………`, false],
    [`${x(20)}\n※${x(20)}`, true], ["", false],
    /* 読点では分けない: 長いだけの1文を、2つのことと数えない */
    [`${x(20)}、${x(20)}`, false], [`${x(12)}、${x(12)},${x(12)}、${x(12)}`, false], [`${x(12)}、${x(12)}。${x(12)}`, true],
  ]) need(w(text) === want, `「${text.slice(0, 40)}」を${want ? "足りない" : "足りる"}と答える`);
  return true;
});

add("TP-7 特典は、ゲームの口と同じ書類に使う: 本番に切り替わったあと（v4・check）は本番の書類、まだなら試しの書類。保守中と、目印が読めないときは使わない。始めていない人の書類は作らない。枠の数は、いまの章の島で開いている分（V-A06-4）", async (env) => {
  const vk = V(env);
  const s = ok(act(env, quiet(env, {media: {[vk]: 3}}), add1({[vk]: 3})), "入れる");
  const cases = [
    ["目印なし", null, "trial"], ["v3", {mode: "v3"}, "trial"], ["check", {mode: "check"}, "players"],
    ["v4", {mode: "v4"}, "players"], ["stop", {mode: "stop"}, null], ["読めない", {mode: "?"}, null],
  ];
  for (const [name, sw, want] of cases) {
    const f = makeDb();
    if (sw) f.docs.set(SWITCH, {v: sw, ver: 0});
    f.docs.set(TR(ME), {v: structuredClone(s), ver: 0});
    f.docs.set(PL(ME), {v: structuredClone(s), ver: 0});
    const put = await env.tp.markTip4(f.db, ME, SHORTS, T0, true);
    const got = {trial: !!f.docs.get(TR(ME)).v.edit?.tip, players: !!f.docs.get(PL(ME)).v.edit?.tip};
    need(same(put, want ? {n: 3} : null), `${name}: 答えが違う（${JSON.stringify(put)}）`);
    need(got.trial === (want === "trial") && got.players === (want === "players"), `${name}: 書き先が違う（${JSON.stringify(got)}）`);
  }
  const f = makeDb();
  f.docs.set(SWITCH, {v: {mode: "v4"}, ver: 0});
  need(await env.tp.markTip4(f.db, ME, SHORTS, T0, true) === null && !f.docs.has(PL(ME)) && !f.docs.has(TR(ME)), "始めていない人の書類を、付せんのために作る");
  /* 枠4つの島で8本。2本ずつ進めた時刻には、もう全部できあがっている（枠2つで数えると、4本残って見える） */
  const lanes = {"lane-3": 1, "lane-4": 1};
  const c4 = ctx({lanes: 4});
  const s4 = ok(act(env, quiet(env, {media: {[vk]: 8}, c: c4}), add1({[vk]: 8}), c4), "枠4つで8本入れる");
  const all = T0 + 2 * editMin(env.K, 1) * MIN + 1;
  for (const [name, mode, doc, isle] of [
    ["本番の島", "v4", PL(ME), `gameIsland/${ISL}`], ["試しの島", "v3", TR(ME), `gameTrial/island/gameIsland/${ISL}`],
  ]) {
    const g = makeDb();
    g.docs.set(SWITCH, {v: {mode}, ver: 0});
    g.docs.set(doc, {v: structuredClone(s4), ver: 0});
    g.docs.set(isle, {v: {v: 4, open: lanes}, ver: 0});
    need(same(await env.tp.markTip4(g.db, ME, SHORTS, all, true), {miss: "empty"}), `${name}で開いた同時処理枠を数えない`);
  }
  return true;
});

add("TP-8 同時に来ても特典は1回: 2台から同時に貼っても1回だけ、貼るのと受け取りが重なっても、編集は1回だけ上がり、受け取りも1回だけ（V-A06-4）", async (env) => {
  const K = env.K;
  const vk = V(env);
  const f = makeDb();
  const mine = ctx({uid: UID.t});
  const s = ok(act(env, quiet(env, {media: {[vk]: 12}, c: mine}), add1({[vk]: 6}), mine), "入れる");
  f.docs.set(TR(UID.t), {v: structuredClone(s), ver: 0});
  const {call, clock} = v4Caller(env, f);
  clock.t = T0 + MIN;
  const marks = await Promise.all(Array.from({length: 4}, (_, i) => env.tp.markTip4(f.db, UID.t, i % 2 ? SHORTS : SHORTS2, T0 + MIN, true)));
  need(marks.filter((x) => x.n === 6).length === K["K-73"].perDay, `同時に貼ると、特典が ${marks.filter((x) => x.n).length} 回付く`);
  const doc = () => f.docs.get(TR(UID.t)).v;
  need(doc().edit.tip.n === K["K-73"].perDay && doc().edit.done.length === 6, "同時に貼ると、仕上がりが増える");
  const takes = await Promise.all(Array.from({length: 3}, () => call("POST", "/game/v4/act", "Bearer t", {...take(), op: newOp()})));
  need(takes.filter((r) => r.body?.ok).length === 1, `同時に受け取ると、${takes.filter((r) => r.body?.ok).length} 回通る`);
  need(doc().coins === 6 * rewardK(K, "video", 3, "common"), `同時に受け取ったコインが違う（${doc().coins}）`);
  /* 貼るのと、入れるのが重なる: 入れるのが先なら全部上がり、貼るのが先なら1回は減らず、もう1枚で上がる */
  clock.t = T0 + DAY;
  const [m, a] = await Promise.all([env.tp.markTip4(f.db, UID.t, SHORTS, clock.t, true),
    call("POST", "/game/v4/act", "Bearer t", {...add1({[vk]: 6}), op: newOp()})]);
  need((m.n === 6 || m.miss === "empty") && a.body?.ok, "貼るのと入れるのが重なると、どちらかが通らない");
  if (m.miss) need(same(await env.tp.markTip4(f.db, UID.t, SHORTS, clock.t, true), {n: 6}), "入れるより先に貼った1枚で、その日の1回が減る");
  const got = await call("POST", "/game/v4/act", "Bearer t", {...take(), op: newOp()});
  const tk = got.body?.got?.edit?.taken;
  need(got.body?.ok && tk?.n === 6 && tk.coins === 6 * rewardK(K, "video", 3, "common") && !doc().edit.queue.length, `貼るのと入れるのが重なると、特典が消えるか二重になる（${JSON.stringify(tk)}）`);
  return true;
});

/* ---------------- 付せんの口 ---------------- */

add("API-1 付せんの口は、ショートのテーマの特典を書くために、ゲームのその人の書類（目印が指すほう）を1件だけ取引で書く。ゲームの口から、特典の印を書く道は無い", (env) => {
  const tip = srcOf(env, "game/v4/tip4");
  need(/db\.doc\(`\$\{place\}\/\$\{\(0, shape_1\.playerDocId\)\(uid\)\}`\)/.test(tip), "特典の印の書き先が、目印の指す、その人の書類でない");
  need(/tx\.update\(ref, \{ edit: got\.edit \}\)/.test(tip) && !/tx\.set\(/.test(tip), "特典を、書類の丸ごとで書く（ほかの欄を消す）");
  const users = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, {withFileTypes: true})) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith(".js") && readFileSync(p, "utf8").includes("tip4\")")) users.push(p.slice(LIB.length + 1));
    }
  };
  walk(LIB);
  need(same(users, ["islandApi.js"]), `特典の印を書く道具を、付せんの口のほかが読む: ${users}`);
  return true;
});

/* ---------------- 試算との突き合わせ ---------------- */

const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/sim.mjs")).href);
const KSRC = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const CHECKS = await import(pathToFileURL(join(REPO, "tools/game/v4sim/checks.mjs")).href);
const balOk = (k, id) => {
  const got = CHECKS.CHECKS.find((x) => x.id === id).measure(CHECKS.makeCtx(k));
  need(got.ok, `${id} が通らない（${got.value}）`);
};

add("SIM-1 列 K-42 本・初めの枠2・1本 K-44 の基礎・美食家での短縮が、試算の進め方と同じ: 乱数の並び400手で、上がった本数・待ち・枠の終わる時刻・最後の1本までが一致する。BAL-19 が通る", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  for (const id of ["K-42", "K-43", "K-44", "K-45", "K-46", "K-51", "K-54", "K-64", "K-65", "K-73"]) {
    need(same(k[id].value, K[id]), `${id} の写しが正本と違う`);
  }
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    need(near(env.go.editMs4(lv), SIM.editSec(k, lv) * 1000), `Lv${lv} の1本の時間が試算と違う`);
  }
  const cap = k["K-42"].value;
  const lanes = k["K-43"].value.initial;
  /* 試算の advanceEdits・enqueue と同じ進め方（秒） */
  const ref = {k, xp: {gourmet: 0}, edit: {queue: [], slots: new Array(lanes).fill(null)}, done: 0};
  const lv = () => SIM.hobbyLevel(k, ref.xp.gourmet);
  const advance = (t) => {
    for (;;) {
      let i = -1;
      let e = Infinity;
      ref.edit.slots.forEach((x, j) => {
        if (x && x.end <= t && x.end < e) {
          e = x.end;
          i = j;
        }
      });
      if (i < 0) break;
      ref.done += 1;
      ref.edit.slots[i] = ref.edit.queue.length ? {item: ref.edit.queue.shift(), end: e + SIM.editSec(k, lv())} : null;
    }
  };
  const vk = V(env);
  let s = quiet(env, {media: {[vk]: 2000}});
  const R = SIM.rng(19);
  let t = 0;
  let fulls = 0;
  let leveled = 0;
  for (let i = 0; i < 400; i++) {
    t += Math.floor(R() * 240);
    const now = T0 + t * 1000;
    const c = ctx({now});
    advance(t);
    s = me(env, s, c);
    if (R() < 0.03 && lv() < 9) {
      ref.xp.gourmet = k["K-51"].value.cum[lv()];
      s.xp = {...s.xp, gourmet: ref.xp.gourmet};
      leveled += 1;
    }
    const n = 1 + Math.floor(R() * 6);
    const busy = ref.edit.queue.length + ref.edit.slots.filter(Boolean).length;
    const r = act(env, s, add1({[vk]: n}), c);
    need(r.ok === (busy + n <= cap), `${i} 手目: 入れられるかが試算の K-42 と違う（実装 ${r.ok} / 試算 ${busy}+${n}）`);
    if (r.ok) {
      s = r.s;
      for (let j = 0; j < n; j++) {
        const free = ref.edit.slots.indexOf(null);
        if (free >= 0) ref.edit.slots[free] = {item: vk, end: t + SIM.editSec(k, lv())};
        else ref.edit.queue.push(vk);
      }
    } else {
      fulls += 1;
    }
    if (R() < 0.1 && s.edit.done.length) s = ok(act(env, s, take(), c), "受け取る");
    const ends = [];
    for (let j = 1; j <= lanes; j++) ends.push(s.edit.lanes[`lane-${j}`]?.endsAt ?? null);
    const want = ref.edit.slots.map((x) => (x ? T0 + x.end * 1000 : null));
    need(ends.every((x, j) => (x === null ? want[j] === null : near(x, want[j]))), `${i} 手目: 枠の終わる時刻が試算と違う（実装 ${ends.map((x) => x && (x - T0) / 1000)} / 試算 ${want.map((x) => x && (x - T0) / 1000)}）`);
    need(s.edit.queue.length === ref.edit.queue.length, `${i} 手目: 待ちの本数が試算と違う`);
    const fromS = (now - T0) / 1000;
    const drain = SIM.editDrainSec(k, ref, fromS);
    const last = view(env, s, c).lastAt;
    need(drain === 0 ? last === null : near(last, now + drain * 1000), `${i} 手目: 最後の1本までが試算の editDrainSec と違う（${last && (last - now) / 1000} / ${drain}）`);
  }
  need(fulls > 5 && leveled > 3 && ref.done > 200, `見本の前提が崩れた（満杯 ${fulls}・レベル ${leveled}・上がった ${ref.done}）`);
  balOk(k, "BAL-19");
  return true;
});

add("SIM-2 枠を増やす値打ちと美食家での短縮が、試算と同じ: 満杯の列が枠2 → 枠6 で縮む割合と、Lv9 で1本が縮む割合が BAL-20 の式と一致する", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const q = 40;
  const vk = V(env);
  const drain = (lanes) => {
    const c = ctx({lanes});
    const s = ok(act(env, quiet(env, {media: {[vk]: q}, c}), add1({[vk]: q}), c), `枠${lanes}で入れる`);
    return view(env, s, c).lastAt - T0;
  };
  const lo = K["K-43"].initial;
  const hi = Math.max(...K["K-43"].tiers);
  const a = 1 - drain(hi) / drain(lo);
  const aSim = 1 - Math.ceil(q / hi) / Math.ceil(q / lo);
  need(Math.abs(a - aSim) < 1e-9 && a >= 0.4, `枠を増やして縮む割合が試算と違う（${a} / ${aSim}）`);
  const b = 1 - view(env, quiet(env, {lv: 9})).min / view(env, quiet(env, {lv: 1})).min;
  const bSim = 1 - SIM.editSec(k, 9) / SIM.editSec(k, 1);
  need(Math.abs(b - bSim) < 1e-9 && b >= 0.3, `Lv9 で縮む割合が試算と違う（${b} / ${bSim}）`);
  balOk(k, "BAL-20");
  return true;
});

add("SIM-3 報酬と直接売る値が試算と同じ（全料理・全名所×全星）で、待つ価値の差が BAL-21 の 2〜4倍に収まる", (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  const keys = [];
  for (const [dish, rar] of Object.entries(env.go.RARITY4)) keys.push(["video", `v:${dish}`, rar]);
  for (const l of env.ph.landmarks4()) keys.push(["photo", `f:${l.plot.id}`, l.rarity]);
  for (const [kind, pre, rar] of keys) {
    for (let star = 1; star <= K["K-53"]; star++) {
      const key = `${pre}:${star}`;
      const edit = env.ed.rewardOf(key);
      const direct = env.sh.mediaPrice(key);
      need(edit === SIM.editReward(k, kind, star, rar), `${key} の報酬が試算と違う（${edit} / ${SIM.editReward(k, kind, star, rar)}）`);
      need(direct === SIM.directSale(k, kind, star, rar), `${key} の直接売る値が試算と違う`);
      need(edit / direct >= 2 - 0.2 && edit / direct <= 4 + 0.2, `${key} の差が 2〜4倍から外れる（${(edit / direct).toFixed(2)}）`);
    }
  }
  balOk(k, "BAL-21");
  return true;
});

add("SIM-4 付せんの特典（1日 K-73 回・編集所の中身の全部がすぐ上がる）の進め方が、試算の useSticky と同じ。BAL-41 が通る", async (env) => {
  const k = KSRC.cloneK();
  const K = env.K;
  need(same(k["K-73"].value, K["K-73"]) && same(Object.keys(K["K-73"]), ["perDay"]), "K-73 の写しが正本と違う");
  const src = readFileSync(join(REPO, "tools/game/v4sim/sim.mjs"), "utf8");
  need(src.includes("E.done = [...(E.done ?? []), ...E.slots.filter(Boolean).map((x) => x.item), ...E.queue];") &&
    src.includes("if (st.sticky.used >= v(st.k, \"K-73\").perDay || !editBusy(st)) return false;"), "試算の特典の進め方が変わった（見張りを直す）");
  const vk = V(env);
  const cap = K["K-42"];
  const t = tipDb(env, ok(act(env, quiet(env, {media: {[vk]: cap}}), add1({[vk]: cap})), "満杯まで入れる"));
  for (let i = 0; i < 6; i++) await t.mark(SHORTS, T0 + MIN + i * 1000);
  const c = ctx({now: T0 + 2 * MIN});
  const r = me(env, t.doc(), c);
  need(r.edit.done.length === cap && view(env, r, c).used === 0 && r.edit.tip.n === K["K-73"].perDay, `満杯の ${cap} 本が全部は上がらない（${r.edit.done.length}本）`);
  balOk(k, "BAL-41");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "ed-photo": {why: "写真素材を列に入れない（動画だけ）",
    patches: B("game/v4/studio", "const m = /^[vf]:[a-z0-9-]{1,60}:(\\d{1,2})$/.exec(key);",
      "const m = /^[v]:[a-z0-9-]{1,60}:(\\d{1,2})$/.exec(key);"),
    red: ["ED-1", "ED-5", "ED-7", "FT-2", "LO-1", "VW-1", "TP-4"]},
  "ed-hobby": {why: "編集所を美食家の趣味にする",
    patches: B("game/v4/parts/studio", "type: \"edit.add\",", "type: \"edit.add\", hobby: \"gourmet\","),
    red: ["ED-1", "FT-2"]},
  "ed-cap": {why: "予約の列の上限（K-42）を置かない",
    patches: B("game/v4/studio", "if (used(e) + total > k_gen_1.K[\"K-42\"])", "if (false)"),
    red: ["ED-2", "SIM-1"]},
  "ed-lanes": {why: "島の書類の lane-<n> を同時処理枠に数えない",
    patches: B("game/v4/studio", "const m = /^lane-(\\d{1,3})$/.exec(id);", "const m = null;"),
    red: ["ED-3", "TP-7"]},
  "ed-wait": {why: "次の1本を、前の1本の終わった時刻でなく読んだ時刻から始める",
    patches: B("game/v4/studio", "refill(e, id, lanes, l.endsAt, ms);", "refill(e, id, lanes, now, ms);"),
    red: ["ED-4", "ED-5", "ED-6", "ED-7", "FT-2", "LO-1", "SIM-1", "TP-7"]},
  "ed-level": {why: "処理中の1本の終わる時刻を、いまのレベルで書き直す",
    patches: B("game/v4/studio", "const ms = (0, gourmet_1.editMs4)((0, gourmet_1.gourmetLevel)(s));\n    for (let guard",
      "const ms = (0, gourmet_1.editMs4)((0, gourmet_1.gourmetLevel)(s));\n    for (const l of Object.values(e.lanes)) if (l && typeof l.startedAt === \"number\") l.endsAt = l.startedAt + ms;\n    for (let guard"),
    red: ["ED-5", "ED-9", "SIM-1"]},
  "ed-cut": {why: "美食家のレベルで1本の時間を縮めない",
    patches: B("game/v4/gourmet", "const cut = Math.min(e.cutMax, e.cutPerLevel * (Math.max(1, lv) - 1));", "const cut = 0;"),
    red: ["ED-5", "SIM-1", "SIM-2"]},
  "ed-keep": {why: "受け取ったあとも、できた分を消さない（何度も受け取れる）",
    patches: B("game/v4/studio", "const n = e.done.length;\n    e.done = [];", "const n = e.done.length;"),
    red: ["ED-6", "TP-4", "TP-5", "TP-8"]},
  "ed-expire": {why: "できた分を、上がってから30日で消す",
    patches: B("game/v4/studio", "    takeTips(e, now);\n", "    e.done = e.done.filter((d) => now - d.at < 30 * 86400000);\n    takeTips(e, now);\n"),
    red: ["ED-6"]},
  "ed-star": {why: "報酬に素材の星を引き継がない（いつも星1）",
    patches: B("game/v4/shop", "return Math.round(e.base[kind] * (0, quality_1.starMult)(star) * e.rarityMult[rarity]);",
      "return Math.round(e.base[kind] * (0, quality_1.starMult)(1) * e.rarityMult[rarity]);"),
    red: ["ED-7", "ED-9", "LK-1", "SIM-3", "TP-4", "TP-8"]},
  "ed-bag": {why: "列に入れても、持ち物から出さない（直接売ると編集の両方を受け取れる）",
    patches: B("game/v4/studio", "(0, bag_1.takeItem4)(s, s.island, key, n);\n", ""),
    red: ["ED-2", "ED-8"]},
  "ed-back": {why: "始まった素材も、列から戻せる",
    patches: B("game/v4/studio", "if (at.length < n)\n        return { why: \"started\" };",
      "if (at.length < n) {\n        for (const [id, l] of Object.entries(e.lanes)) if (at.length < n && l.key === key) { delete e.lanes[id]; at.push(-1); }\n    }"),
    red: ["ED-8"]},
  "ed-boost": {why: "時間の短縮や付せんの特典で上がった1本は、報酬を星1にする",
    patches: B("game/v4/studio", "e.done.push({ key: l.key, at: now });",
      "e.done.push({ key: l.key.replace(/:\\d+$/, \":1\"), at: now });"),
    red: ["ED-9", "TP-4", "TP-8"]},
  "vw-noart": {why: "画面に返す素材の行に、素材の絵の参照を付けない",
    patches: B("game/v4/studio", "const media = (0, bookview_1.mediaRef4)(key);", "const media = null;"),
    red: ["VW-1"]},
  "vw-extra": {why: "素材の絵の参照に、絵のほかの欄を足す（画面に、絵のほかの手がかりが出る）",
    patches: B("game/v4/studio", "const media = (0, bookview_1.mediaRef4)(key);", "const media = Object.assign({ key }, (0, bookview_1.mediaRef4)(key));"),
    red: ["VW-1"]},
  "ed-noboost": {why: "時間の短縮を、編集に効かせない",
    patches: B("game/v4/studio", "function useBoost(e, lanes, now, ms) {\n", "function useBoost(e, lanes, now, ms) {\n    return;\n"),
    red: ["ED-9"]},
  "ed-slow": {why: "1本の基礎の時間を K-44 の6倍にする（閉じてから上がるまでが K-64 を超える）",
    patches: B("game/v4/gourmet", "return e.baseMin * 60000 * (1 - cut);", "return 6 * e.baseMin * 60000 * (1 - cut);"),
    red: ["ED-1", "ED-2", "ED-4", "ED-5", "ED-9", "ED-10", "EV-1", "FT-2", "LK-1", "LO-1", "SIM-1", "TP-6", "TP-7"]},
  "ft-mix": {why: "同時処理枠の数で、1本の時間を変える",
    patches: B("game/v4/studio", "const ms = (0, gourmet_1.editMs4)(lv);\n    const queue = [];",
      "const ms = (0, gourmet_1.editMs4)(lv + lanes - 2);\n    const queue = [];"),
    red: ["FT-1", "SIM-2"]},
  "ft-gate": {why: "美食家を開いていない人は、写真素材を入れられない",
    patches: B("game/v4/studio", "    settleEdit(s, lanes, now);\n    const e = editOf(s);\n    const total",
      "    if (!(s.hobbies && s.hobbies.gourmet))\n        return { why: \"locked\" };\n    settleEdit(s, lanes, now);\n    const e = editOf(s);\n    const total"),
    red: ["FT-2"]},
  "ev-none": {why: "受け取っても、行動を数えない",
    patches: B("game/v4/parts/studio", "did: r.items.flatMap((x) => Array.from({ length: x.n }, () => ({ ev: \"receiveEdit\", on: (0, did_1.sourceOf4)(x.key) }))) };", "did: [] };"),
    red: ["EV-1"]},
  "lk-claim": {why: "受け取るとき、画面が送ったコインを信じる",
    patches: {"game/v4/parts/studio": [
      ["parse: () => ({}),", "parse: (b) => b,"],
      ["const r = (0, studio_1.takeEdit)(s);", "const r = (0, studio_1.takeEdit)(s);\n        if (!(\"why\" in r) && typeof b.coins === \"number\") { s.coins += b.coins - r.coins; r.coins = b.coins; }"],
      ["run(s) {", "run(s, b) {"],
    ]},
    red: ["LK-1"]},
  "tp-theme": {why: "どのテーマの付せんにも、特典を付ける",
    patches: B("game/v4/tip4", "return SHORT_THEME.test(theme);", "return typeof theme === \"string\";"),
    red: ["TP-3"]},
  "tp-oldid": {why: "ショートのテーマを `shorts` の1つだけにする（2026-12-22 まで。本番のテーマに当たらない）",
    patches: B("game/v4/tip4", "return SHORT_THEME.test(theme);", "return theme === \"shorts\";"),
    red: ["TP-3", "TP-4", "TP-5", "TP-6", "TP-7", "TP-8", "SIM-4", "TP-9"]},
  "tp-trial": {why: "特典を、いつも試しの書類に書く（2026-12-22 まで。公開のあと誰にも届かない）",
    patches: B("game/v4/tip4", "return sw.mode === \"v3\" ? shape_1.NAMES.trial : shape_1.NAMES.players;", "return shape_1.NAMES.trial;"),
    red: ["TP-7"]},
  "tp-lanes": {why: "特典で、編集中の分だけを終わらせる（順番待ちは残す）",
    patches: B("game/v4/studio", "    e.lanes = {};\n    e.queue = [];\n", "    e.lanes = {};\n    e.done.length -= e.queue.length;\n"),
    red: ["TP-4", "TP-5", "TP-6", "TP-8", "SIM-4"]},
  "tp-bank": {why: "空のときに貼った1回を使ったことにする（2026-12-24 まで。取り置き）",
    patches: B("game/v4/studio", "    if (!n)\n        return { miss: \"empty\" };\n", ""),
    red: ["TP-6", "TP-7", "TP-8"]},
  "tp-lost": {why: "前の版が取り置いた1回を、使わずに捨てる",
    patches: B("game/v4/studio", "    if (!n)\n        return;\n    for (const [, l] of lanes)", "    if (!n) {\n        delete e.sweep;\n        return;\n    }\n    for (const [, l] of lanes)"),
    red: ["TP-6"]},
  "tp-stale": {why: "もうできあがっている素材も、編集中と数える（取引の頭の片付けをしない）",
    patches: B("game/v4/studio", "const t = structuredClone(s);\n    settleEdit(t, lanes, now);", "const t = structuredClone(s);"),
    red: ["TP-6", "TP-7"]},
  "tp-isle": {why: "島で開いた同時処理枠を数えない",
    patches: B("game/v4/tip4", "}, place === shape_1.NAMES.trial), now)", "}, place === shape_1.NAMES.trial) && 2, now)"),
    red: ["TP-7"]},
  "tp-thin": {why: "ひとことだけの付せんにも、特典を付ける",
    patches: B("game/v4/tip4", "if (!worth)", "if (false)"),
    red: ["TP-9"]},
  "tp-label": {why: "書く板の見出しを、書いた字に数える",
    patches: B("game/v4/tip4", ".replace(LABEL, \"\")", ""),
    red: ["TP-9"]},
  "tp-parts": {why: "長いだけの一続きの文でも、足りると答える",
    patches: B("game/v4/tip4", "&& parts.length >= exports.TIP_PARTS4", ""),
    red: ["TP-9"]},
  "tp-comma": {why: "読点でも分け、長いだけのひとことを2つのことと数える（2026-12-25 の審査で付いた）",
    patches: B("game/v4/tip4", "[\\n。!?※→]", "[\\n。、,!?※→]"),
    red: ["TP-9"]},
  "tp-stay": {why: "使った特典を消さない（入れるたびにぜんぶ終わる）",
    patches: B("game/v4/studio", "    delete e.sweep;\n}", "}"),
    red: ["TP-4", "TP-6", "TP-3", "TP-5", "TP-8"]},
  "tp-race": {why: "特典を、取引で読み直さずに書く（同時に貼ると何回も付く）",
    patches: B("game/v4/tip4", "return db.runTransaction(async (tx) => {", "return ((run) => run({ get: async (r) => { const d = await r.get(); await new Promise((f) => setTimeout(f, 5)); return d; }, update: (r, v) => r.update(v) }))(async (tx) => {"),
    red: ["TP-8"]},
  "tp-cap": {why: "付せんの特典に、1日の上限を置かない",
    patches: B("game/v4/studio", "if (had >= k_gen_1.K[\"K-73\"].perDay)\n        return { miss: \"used\" };", ""),
    red: ["TP-4", "TP-6"]},
  "tp-twice": {why: "同じ日の印を、読むたびに特典にする",
    patches: B("game/v4/studio", "const give = closed ? 0 : Math.max(0, Math.min(posted, t.perDay) - had);",
      "const give = closed ? 0 : Math.max(0, Math.min(posted, t.perDay));"),
    red: ["TP-6"]},
  "tp-4am": {why: "付せんの特典の日の区切りを、日本時間の朝4時にする",
    patches: B("game/v4/day", "const d = new Date(now + JST_MS - k_gen_1.K[\"K-76\"].hourJst * 3600000);",
      "const d = new Date(now + JST_MS - 4 * 3600000);"),
    red: ["TP-4"]},
  "tp-dedupe": {why: "前の日に特典が付いていると、次の日の特典を付けない（連投を止める）",
    patches: B("game/v4/studio", "const had = e.tip && e.tip.day === day ? e.tip.n : 0;\n    if (had", "const had = e.tip ? e.tip.n : 0;\n    if (had"),
    red: ["TP-4", "TP-5", "TP-6", "TP-8"]},
  "tp-write": {why: "特典を書類の丸ごとで書く",
    patches: B("game/v4/tip4", "tx.update(ref, { edit: got.edit });", "tx.set(ref, { edit: got.edit }, { merge: true });"),
    red: ["API-1", "TP-4", "TP-5", "TP-8", "SIM-4"]},
  "api-before": {why: "付せんを貼る前に、特典を使う",
    patches: {islandApi: [
      ["            const perk = !priv && who ? await noteShortTip(theme, who.uid, now, text) : {};\n", ""],
      ["const ref = NOTES.doc();", "const perk = !priv && who ? await noteShortTip(theme, who.uid, now, text) : {};\n            const ref = NOTES.doc();"],
    ]},
    red: ["TP-4"]},
  "api-throw": {why: "特典のしくじりを、付せんの口まで投げる",
    patches: B("islandApi", "    catch (e) {\n        firebase_functions_1.logger.warn(\"short tip mark failed\", String(e));\n        return {};\n    }",
      "    finally { }"),
    red: ["TP-4"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`ED-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 のショート編集所と、ショートの提案の付せんの特典（段8）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
