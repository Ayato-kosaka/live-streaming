/**
 * **島のくらし Ver.4 の共同クエストと島の発展・配信との連動が、仕様（`docs/island-game-v4.md` 20章
 * V-F01-1〜V-F01-3・V-F02-1〜V-F02-5、23章 V-A06-1・V-A06-2・V-G07-1・V-G07-2・V-G03-1、
 * K-43・K-59・K-60・K-67・K-70、移行の仕様 VM-38）どおりか。**（段13。#1774）
 *
 *     node functions/selftest/game_v4_coop_selftest.mjs
 *     BREAK=co-race node functions/selftest/game_v4_coop_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`。取引は読んだ書類と問いが
 * 書き換わっていたらやり直す）で回す。本番にも資格情報にも触らない。数えの6種は、各段の本物の操作を
 * 成功と失敗の両方で通し、口（`/game/v4/act`）を2人で同時に叩いて、島の数え札が抜けない・重ならないことを
 * 見る。開く日は、試算（`tools/game/v4sim/coop.mjs`）と同じ遊びを実装のまとめ（`step4`）に流し、BAL-20・BAL-32・
 * BAL-33・BAL-43 の値が同じになることを見る。期待する段と台数は、
 * この見張りが K の表から別に組む（受け口の関数の答えを写さない）。
 *
 * 足（確かめ）の名前の頭は CO。どの足にも、守りを1本外すと赤くなる対照（`BREAK=`）が1本以上ある
 * （`docs/island-standards.md` §15）。
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {
  CHANNELS,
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
} from "./game_harness.mjs";

build();

/* 試算（数え方と開く日の式の正本）。実装の細工は試算に届かない */
const SIM = await import(pathToFileURL(join(REPO, "tools/game/v4sim/checks.mjs")).href);
const SIMK = await import(pathToFileURL(join(REPO, "tools/game/v4sim/k.mjs")).href);
const COOP = await import(pathToFileURL(join(REPO, "tools/game/v4sim/coop.mjs")).href);
let simCtx = null;
/** 試算の文脈（型を回した結果は1回だけ作り、どの細工でも同じものを使う） */
const sim = () => (simCtx ??= SIM.makeCtx(SIMK.cloneK()));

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
    rules: one("game/rules.gen"),
    day: one("game/v4/day"),
    gather: one("game/v4/gather"),
    co: one("game/v4/coop"),
    cat: one("game/v4/catalog"),
    ck: one("game/v4/cook"),
    ph: one("game/v4/photo"),
    studio: one("game/v4/studio"),
    mg: one("game/v4/migrate"),
    sh: one("game/v4/shop"),
    al: one("game/v4/alert4"),
    sv: one("game/v4/serve"),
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
const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
const ISL = "balkans";
const ME = "uidSELFTESTCOOPCOOPCOOPCOOP";
/** 試しの島の書類と数え札（この見張りが VM-38 と表1-3 から組む） */
const TRIAL_ISLAND = `gameTrial/island/gameIsland/${ISL}`;
const SHARDS = `${TRIAL_ISLAND}/shards/`;
const PROD_ISLAND = `gameIsland/${ISL}`;
/** 試しの道でない、キャラクターの書類（この見張りが置く） */
const CHAR = "islandCharacter/selftestCoopChar";

let opN = 0;
const newOp = () => `op-coop-${++opN}`;

/** 売店が売る食材の1つ目 */
const SALE = (env) => env.sh.saleFoods4()[0];

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (v) => structuredClone(v);

/**
 * 操作の文脈（名所3つが建った島。旅枠2）。
 * @param {object} env 一式
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(env, over = {}) {
  const built = env.rules.plotOrder().slice(0, 3).map((p) => p.id);
  return {uid: ME, now: T0, world: {island: ISL, landmarks: 3, tripSlots: 2, built},
    seed: 7, op: "", place: "trial", ...over};
}

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object} raw 書類
 * @param {object} body 本文（`op` が無ければ付ける）
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx(env)) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}

/**
 * 5つの趣味が開いた人の書類（デイリーは空。読み出しのあと）。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @return {object} 書類
 */
function life(env, c = ctx(env)) {
  const s = ownAll(env.en.fresh4(c.uid, c.now, ISL), c.now);
  s.residentXp = 5000;
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  for (const h of ["travel", "cook", "gourmet", "photo", "pet"]) s.hobbies[h] = {at: c.now, by: "level"};
  s.coins = 1000;
  /* 料理を覚え終えた人（覚えているあいだはこげない。K-84） */
  s.intro = {...s.intro, done: {...s.intro.done, cook: c.now - 1000, [env.K["K-77"].find((x) => x.ev.startsWith("n:cook:")).ev]: c.now - 1000}};
  return env.en.me4(s, c, env.reg).s;
}

/* ---------------------------------------------------------- 各段の操作 */

/**
 * クッキング: はじめのレシピをコンロ1で作る。`taps` は合図ごとの押し方（ずれの ms か、押さない null）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {Array<number | null>} taps 押し方
 * @return {object} 受け取る操作の結果
 */
function cookOnce(env, s, taps) {
  const c = ctx(env);
  const start = act(env, s, {type: "cook.start", stove: 1, recipe: env.ck.starterRecipe().id}, c);
  need(start.ok, `調理を始められない（${start.why}）`);
  let cur = start.s;
  let p = start.got.cook.play;
  let now = c.now;
  for (let j = 0; j < 40 && !p.done && p.next; j++) {
    const tap = taps[Math.min(j, taps.length - 1)];
    const i = p.next.i;
    now += Math.max(0, p.next.at - p.clock);
    const sh = act(env, cur, {type: "cook.show", stove: 1, i}, {...c, now});
    need(sh.ok, `合図 ${i} を出せない（${sh.why}）`);
    now += 100;
    const r = act(env, sh.s, {type: "cook.step", stove: 1, i, t: tap === null ? null : p.next.at + tap}, {...c, now});
    need(r.ok, `合図 ${i} を送れない（${r.why}）`);
    cur = r.s;
    p = r.got.cook.play;
  }
  if (!p.done) now += Math.max(0, p.durMs - p.clock);
  return act(env, cur, {type: "cook.end", stove: 1}, {...c, now});
}

/**
 * 旅歩き: ティラナへ徒歩で出し、`after` ms あとに受け取る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {number} after 出してから受け取るまで
 * @return {object} `{go, take}`
 */
function tripOnce(env, s, after) {
  const go = act(env, s, {type: "trip.go", city: "tirana", ride: "walk"});
  need(go.ok, `旅に出せない（${go.why}）`);
  const take = act(env, go.s, {type: "trip.take", slot: go.got.sent.slot}, ctx(env, {now: T0 + after}));
  return {go, take};
}

/**
 * 美食家: 1軒目の通りの1席に入り、`answers` 問だけ答えて食べ終える。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {number} answers 答える問の数
 * @return {object} `{enter, finish}`
 */
function dineOnce(env, s, answers) {
  const v = env.en.view4(s, ctx(env), env.reg).gourmet;
  const enter = act(env, s, {type: "gourmet.enter", street: v.streets[0].id, seat: 0});
  need(enter.ok, `入店できない（${enter.why}）`);
  let cur = enter.s;
  let now = T0;
  for (let i = 0; i < answers; i++) {
    now += 5000;
    const a = act(env, cur, {type: "gourmet.answer", i, picked: [1]}, ctx(env, {now}));
    need(a.ok, `答えられない（${a.why}）`);
    cur = a.s;
  }
  const finish = act(env, cur, {type: "gourmet.finish"}, ctx(env, {now: now + 1000}));
  return {enter, finish};
}

/**
 * 名所写真家: 撮影を始め、回ごとに星がいちばん高い（`best`）か低い時刻で押して、撮り終える。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {boolean} best 星の高い時刻で押すか
 * @return {object} 撮り終える操作の結果
 */
function photoOnce(env, s, best) {
  const start = act(env, s, {type: "photo.start"});
  need(start.ok, `撮影を始められない（${start.why}）`);
  let cur = start.s;
  const at = cur.play.photo.startedAt;
  const total = env.en.view4(cur, ctx(env), env.reg).photo.play.total;
  let last = 0;
  for (let i = 0; i < total; i++) {
    let pick = null;
    for (let t = last + 100; t < last + 20_000; t += 50) {
      const r = act(env, cur, {type: "photo.shoot", i, t}, ctx(env, {now: at + t}));
      if (!r.ok) continue;
      const star = r.got.shot.star ?? 0;
      if (!pick || (best ? star > pick.star : star < pick.star)) pick = {star, r, t};
    }
    need(pick, `回 ${i} を撮れない`);
    cur = pick.r.s;
    last = pick.t;
  }
  return act(env, cur, {type: "photo.finish"}, ctx(env, {now: at + last + 1000}));
}

/**
 * 基本採集: ポイント1つを採る。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {string} kind `pick`・`shake`
 * @return {object} 結果
 */
const gatherOnce = (env, s, kind) => act(env, s, {type: "gather", point: env.gather.pointId(kind, 0)});

/**
 * ショート編集所: 外食で得た動画素材1本を列に入れ、`after` ms あとに受け取る。
 * @param {object} env 一式
 * @param {object} s 書類（動画素材を持つ）
 * @param {number} after 入れてから受け取るまで
 * @return {object} `{add, take}`
 */
function editOnce(env, s, after) {
  const media = Object.keys(s.bag).find((k) => /^v:/.test(k));
  need(media, "動画素材が無い");
  const add = act(env, s, {type: "edit.add", items: {[media]: 1}});
  need(add.ok, `列に入れられない（${add.why}）`);
  const take = act(env, add.s, {type: "edit.take"}, ctx(env, {now: T0 + after}));
  return {add, take};
}

/* ---------------------------------------------------------- 口 */

/**
 * 本物の口を叩く場（偽の置き場・時計・1日の枠）。関所はテスター `t`・`a` と、あやと。
 * @param {object} env 一式
 * @return {object} 道具
 */
function place(env) {
  const f = makeDb();
  env.holder.db = f.db;
  const clock = {t: T0};
  const gate = {open: false, testers: new Set([UID.t, UID.a])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const {call} = caller(http, clock);
  const post = async (tok, body) => {
    const r = await call("POST", "/game/v4/act", tok, {op: newOp(), ...body});
    return {status: r.status, ...r.body};
  };
  const me = async (tok) => (await call("GET", "/game/v4/me", tok)).body;
  const shards = () => [...f.docs].filter(([p]) => p.startsWith(SHARDS)).map(([, d]) => d.v);
  const sumOf = (kind) => shards().reduce((a, d) => a + (Number(d.counts?.[kind]) || 0), 0);
  return {f, clock, post, me, shards, sumOf};
}

/**
 * 取引に渡すもの（口を通さず、`serve4` を直に呼ぶ）。
 * @param {object} env 一式
 * @param {object} o `{uid, route, body, seed, now, card, tester}`
 * @return {object} 取引に渡すもの
 */
function job(env, {uid, route = "trial", body = null, seed = 3, now = T0, card, world}) {
  const p = body ? env.en.parseAct4({op: newOp(), ...body}, env.reg) : null;
  if (body && !p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return {uid, who: {operator: false, tester: true, open: false}, now, seed,
    world: world ?? {island: ISL, landmarks: 0, tripSlots: 1, open: {}}, route, act: p,
    ...(card !== undefined ? {card} : {})};
}

/* ---------------------------------------------------------- 島の発展 */

/** 数えの種類（表1-6） */
const KINDS = ["cook", "trip", "dine", "shot", "gather", "edit"];
const zero = () => Object.fromEntries(KINDS.map((k) => [k, 0]));
/**
 * 数え札を足し合わせたもの（まとめに渡す形）。`plays` に無い分は、対象の無い数えとして種類だけの鍵に入れる。
 * @param {object} counts 数え
 * @param {number} active 人数
 * @param {object} plays 種類と対象の鍵 → 回数
 * @return {object} 形
 */
const sumOf = (counts, active = 1, plays = {}) => {
  const all = {...zero(), ...counts};
  const named = (k) => Object.entries(plays).reduce((a, [key, n]) => a + (key.startsWith(`${k}:`) ? n : 0), 0);
  return {counts: all, plays: {...plays, ...Object.fromEntries(KINDS.map((k) => [k, all[k] - named(k)]))}, active};
};

/**
 * 計画の id（試算の id → 実装の id）。この見張りが表1-6 と VM-26 から組む: 施設は `旅枠`→`trip-`・
 * `コンロ`→`stove-`・`同時処理枠`→`lane-` に段の番号、名所は見た日の順の k 番目の予定地。
 * @param {object} env 一式
 * @return {Map<string, string>} 試算の id → 実装の id
 */
function idMap(env) {
  const out = new Map();
  const head = {tripSlot: "trip", stove: "stove", editSlot: "lane"};
  for (const p of env.K["K-60"].projects) {
    if (p.kind !== "landmark") out.set(p.id, `${head[p.kind]}-${Number(/(\d+)$/.exec(p.id)[1])}`);
  }
  env.rules.plotOrder().forEach((p, i) => out.set(`名所${i + 1}`, p.id));
  return out;
}

/**
 * 島の様子（島の書類の `open` から。口と同じ組み方）。
 * @param {object} env 一式
 * @param {object} b 島の書類
 * @return {object} 様子
 */
const worldOf = (env, b) => env.sv.worldOf4(ISL, b.open, b);

/** 試算の遊びの種類 → 実装の数えの鍵（種類と対象の頭） */
const keyOf = (env, e) => {
  const mark = env.rules.PLOTS.some((p) => p.id === e.id);
  return {cook: `cook:d:${e.id}`, trip: `trip:t:${e.id}`, dine: `dine:o:${e.id}`, photo: `shot:l:${e.id}`,
    gather: `gather:m:${e.id}`, edit: `edit:${mark ? "l" : "o"}:${e.id}`}[e.k];
};

/**
 * 試算の遊びの控え（時刻・種類・対象・人数の重み）を、そのまま実装のまとめに流して、計画が開いた日を測る。遊びをまとめて
 * 流し、何かが開いた塊だけを1回ずつ流し直すので、1回ずつまとめたのと同じ時刻になる。
 * @param {object} env 一式
 * @param {object} isle 試算の島（`coop.mjs` の `community` の答え）
 * @return {Record<string, number>} 実装の id → 開いた日
 */
function implDays(env, isle) {
  const counts = zero();
  const plays = {};
  const put = (e) => {
    const key = keyOf(env, e);
    counts[key.slice(0, key.indexOf(":"))] += e.w;
    plays[key] = (plays[key] ?? 0) + e.w;
  };
  const roll = (b, e) => env.co.step4(b, sumOf(counts, isle.n, plays), T0 + e.t * 1000);
  let b = env.co.bookOf4(null);
  const SIZE = 200;
  for (let i = 0; i < isle.log.length; i += SIZE) {
    const part = isle.log.slice(i, i + SIZE);
    const was = [{...counts}, {...plays}];
    part.forEach(put);
    const next = roll(b, part.at(-1));
    if (i > 0 && Object.keys(next.open).length === Object.keys(b.open).length) {
      b = next;
      continue;
    }
    Object.assign(counts, was[0]);
    for (const k of Object.keys(plays)) delete plays[k];
    Object.assign(plays, was[1]);
    for (const e of part) {
      put(e);
      b = roll(b, e);
    }
  }
  return Object.fromEntries(Object.entries(b.open).map(([id, t]) => [id, (t - T0) / DAY]));
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

add("CO-1 数えは6種で、各段の本物の操作が成功したときだけ、その種類が1つ増える（成功した調理・受け取った旅・終えた外食・写真を得た撮影・拾う・揺する・受け取ったショート1本。V-F01-2）", (env) => {
  const s = life(env);
  /* 対象（食材・街・料理・お店の料理・名所の鍵）も、同じ1回の `plays` に入る */
  const HEAD = {gather: "m:", trip: "t:tirana", cook: `d:${env.ck.starterRecipe().id}`, dine: "o:", shot: "l:", edit: "o:"};
  const want = (out, kind, label) => {
    need(out.ok, `${label}: 成功しない（${out.why}）`);
    const plays = Object.entries(out.tally?.plays ?? {});
    need(plays.length === 1 && plays[0][1] === 1 && plays[0][0].startsWith(`${kind}:${HEAD[kind]}`),
      `${label}: 対象つきの数えが ${JSON.stringify(out.tally?.plays)}`);
    need(same(out.tally?.counts, {[kind]: 1}), `${label}: 数えが ${JSON.stringify(out.tally?.counts)}（${kind} が1つのはず）`);
  };
  want(gatherOnce(env, s, "pick"), "gather", "拾う");
  want(gatherOnce(env, s, "shake"), "gather", "揺する");
  const cook = cookOnce(env, s, [0]);
  want(cook, "cook", "調理");
  need(cook.got.cooked.failed === false, "調理が成功していない");
  want(tripOnce(env, s, H).take, "trip", "旅の受け取り");
  const dine = dineOnce(env, s, 3).finish;
  want(dine, "dine", "外食");
  const shot = photoOnce(env, s, true);
  want(shot, "shot", "撮影");
  need(shot.got.photo.star > 0, "写真を得ていない");
  want(editOnce(env, dine.s, 3 * H).take, "edit", "ショートの受け取り");
  return true;
});

add("CO-2 失敗・取り消し・同じ番号の2度目・試しだけの操作・買い物では数えない（失敗した調理・星の無い撮影・早すぎる受け取り・答えずに食べ終える・採れないポイント。市場や売店で買った品も数えない）。口を通しても、断った操作は数え札を書かない（V-F01-2）", async (env) => {
  const s = life(env);
  const none = (out, label) => need(!out.tally, `${label}: 数えた（${JSON.stringify(out.tally)}）`);
  const g = gatherOnce(env, s, "pick");
  none(gatherOnce(env, g.s, "pick"), "採ったばかりのポイント");
  const failed = cookOnce(env, s, [null]);
  need(failed.ok && failed.got.cooked.failed === true, "調理が失敗していない");
  none(failed, "失敗した調理");
  none(tripOnce(env, s, MIN).take, "帰る前の旅の受け取り");
  none(tripOnce(env, s, H).go, "旅に出しただけ");
  none(dineOnce(env, s, 0).finish, "答えずに食べ終える");
  const dark = photoOnce(env, s, false);
  need(dark.ok && !(dark.got.photo.star > 0), "星の無い撮影にならない");
  none(dark, "星の無い撮影");
  const dine = dineOnce(env, s, 3).finish;
  none(editOnce(env, dine.s, 2000).take, "できる前のショートの受け取り");
  none(editOnce(env, dine.s, 3 * H).add, "列に入れただけ");
  const b = {op: newOp(), type: "gather", point: env.gather.pointId("shake", 0)};
  const p = env.en.parseAct4(b, env.reg);
  const one = env.en.act4(s, p.act, p.def, {...ctx(env), op: b.op}, env.reg);
  need(one.tally, "1度目を数えない");
  none(env.en.act4(one.s, p.act, p.def, {...ctx(env), op: b.op}, env.reg), "同じ番号の2度目");
  none(act(env, s, {type: "trial.event", ev: "cook"}), "試しだけの操作");
  none(act(env, s, {type: "shop.buy", key: `m:${SALE(env)}`, n: 1}), "売店で買う");
  /* 口を通しても、断った操作は数え札を書かない */
  const pl = place(env);
  need((await pl.post("Bearer t", {type: "gather", point: env.gather.pointId("pick", 0)})).ok, "口で採れない");
  const before = JSON.stringify(pl.shards());
  const again = await pl.post("Bearer t", {type: "gather", point: env.gather.pointId("pick", 0)});
  need(!again.ok, "採ったばかりのポイントを採れた");
  need(JSON.stringify(pl.shards()) === before, "断った操作で数え札を書いた");
  return true;
});

add("CO-3 口（`/game/v4/act`）で遊ぶと、試しの島の数え札（`gameTrial/island/gameIsland/{島}/shards/{n}`）に同じ取引で足され、1分たったまとめで試しの島の書類が進む。本番の島の書類と、試しの外には1つも書かない（VM-38・いまの G-93）", async (env) => {
  const pl = place(env);
  const r = await pl.post("Bearer t", {type: "gather", point: env.gather.pointId("pick", 0)});
  need(r.ok, `採れない（${r.why}）`);
  need(pl.sumOf("gather") === 1, `数え札の採集が ${pl.sumOf("gather")}`);
  need(pl.shards().every((d) => d.v === 4 && Object.keys(d.active ?? {}).length === 1), "数え札の形が違う");
  need(!pl.f.docs.has(TRIAL_ISLAND), "1分たつ前に島の書類をまとめた");
  pl.clock.t = T0 + 2 * MIN;
  const me = await pl.me("Bearer t");
  need(me.ok, "読めない");
  const isl = pl.f.docs.get(TRIAL_ISLAND)?.v;
  need(isl?.counts?.gather === 1 && isl.first === T0 + 2 * MIN, `試しの島の書類がまとまらない: ${JSON.stringify(isl?.counts)}`);
  need(me.me.coop.counts.gather === 1, "島の発展の板に数えが出ない");
  /* 名所の点と、どこまで入れたかの控えも、同じ書類に残る（落とすと、まとめのたびに引き継ぎが走る） */
  need(Object.keys(isl.works ?? {}).length === 4 && Object.values(isl.works).every((w) => w.n >= 1) &&
    Object.values(isl.seen ?? {}).some((n) => n === 1), `名所の点が書類に残らない: ${JSON.stringify([isl.works, isl.seen])}`);
  need(me.me.coop.plots.length === 4 && me.me.coop.plots.every((p) => p.need > 0 && p.likes.length >= 7),
    `建設中の名所が板に4軒出ない: ${JSON.stringify(me.me.coop.plots)}`);
  /* 遊んだその場の答えに、建設中の名所ごとの点が入る */
  const r2 = await pl.post("Bearer a", {type: "gather", point: env.gather.pointId("shake", 0)});
  need(r2.ok && same(r2.got.quest?.map((x) => x.id), me.me.coop.plots.map((p) => p.id)) &&
    r2.got.quest.every((x) => x.add === (x.hot ? 5 : 1)), `遊んだその場の点が ${JSON.stringify(r2.got?.quest)}`);
  need(!pl.f.docs.has(PROD_ISLAND), "本番の島の書類を書いた");
  const out = pl.f.stats.writes.filter((p) => !p.startsWith("gameTrial/"));
  need(!out.length, `試しの外に書いた: ${out}`);
  return true;
});

add("CO-4 2人が同時に同じ数え札を増やしても、数が抜けない・重ならない（取引の中で読み直して足す。5人でも同じ）", async (env) => {
  for (const n of [2, 5]) {
    const f = makeDb();
    const uids = [UID.t, UID.a, UID.b, UID.c, UID.owner].slice(0, n);
    await Promise.all(uids.map((uid) =>
      env.sv.serve4(f.db, job(env, {uid, body: {type: "gather", point: env.gather.pointId("pick", 0)}}), env.reg)));
    const docs = [...f.docs].filter(([p]) => p.startsWith(SHARDS)).map(([, d]) => d.v);
    need(docs.length === 1, `数え札が ${docs.length} 枚（同じ種なので1枚のはず）`);
    need(docs[0].counts.gather === n, `${n}人で ${docs[0].counts.gather}（抜けたか重なった）`);
    need(Object.keys(docs[0].active).length === n, "遊んだ人の数が合わない");
    need(f.stats.retries >= 1, "同時に書いていない（見張りが壊れている）");
  }
  return true;
});

add("CO-5 段を越えると、コンロ（K-70: 1→2→4→6台）・同時処理枠（K-43: 2→3〜6枠）・旅枠（1→2→3）が増え、一度開いたら、数えが減っても・人が増えても・時間がたっても閉じない（V-F02-1・V-F02-3・T-13）", (env) => {
  const K = env.K;
  const byTier = K["K-70"].byTier;
  const cum = (kind) => {
    let a = 0;
    return env.K["K-60"].projects.filter((p) => p.kind === kind).map((p) => (a += p.base));
  };
  let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0);
  const w0 = worldOf(env, b);
  need(env.ck.stovesOpen(w0) === byTier[0], `はじめのコンロが ${env.ck.stovesOpen(w0)}台`);
  need(env.studio.lanesOf(w0) === K["K-43"].initial, `はじめの同時処理枠が ${env.studio.lanesOf(w0)}`);
  need(w0.tripSlots === 1, "はじめの旅枠が1でない");
  const steps = [
    ["cook", cum("stove"), (w) => env.ck.stovesOpen(w), byTier],
    ["edit", K["K-43"].need.map((_, i) => K["K-43"].need.slice(0, i + 1).reduce((x, y) => x + y, 0)),
      (w) => env.studio.lanesOf(w), [K["K-43"].initial, ...K["K-43"].tiers]],
    ["trip", cum("tripSlot"), (w) => w.tripSlots, [1, 2, 3]],
  ];
  let t = T0;
  for (const [kind, needs, read, nums] of steps) {
    const counts = {gather: 1};
    for (let i = 0; i < needs.length; i++) {
      counts[kind] = needs[i] - 1;
      b = env.co.step4(b, sumOf(counts), (t += MIN));
      need(read(worldOf(env, b)) === nums[i], `${kind} ${needs[i] - 1} で ${read(worldOf(env, b))}（${nums[i]} のはず）`);
      counts[kind] = needs[i];
      b = env.co.step4(b, sumOf(counts), (t += MIN));
      need(read(worldOf(env, b)) === nums[i + 1], `${kind} ${needs[i]} で ${read(worldOf(env, b))}（${nums[i + 1]} のはず）`);
    }
  }
  const open = clone(b.open);
  for (const [c, n, dt] of [[{}, 1, DAY], [{}, 200, 30 * DAY], [{gather: 1}, 1, 400 * DAY]]) {
    b = env.co.step4(b, sumOf(c, n), (t += dt));
    need(same(b.open, open), "開いたものが閉じた・時刻が動いた");
  }
  const w = worldOf(env, b);
  need(env.ck.stovesOpen(w) === Math.max(...byTier) && env.studio.lanesOf(w) === Math.max(...K["K-43"].tiers),
    "閉じたあとの台数・枠が減った");
  return true;
});

add("CO-6 試算と同じ遊び（時刻・種類・対象）を実装のまとめに流すと、名所も施設も、開く日が試算と同じになる（5人・1人・200人の島。42日ぶん。K-59・K-60・K-85・超えた分の持ち越し。数値の仕様 BAL-32・BAL-33・BAL-43 の値が、そのまま実装の値になる）", (env) => {
  const ids = idMap(env);
  const c = sim();
  for (const name of ["small", "solo", "large"]) {
    const isle = c.isle(name);
    const want = COOP.daysOf(c.k, isle);
    const got = implDays(env, isle);
    let hit = 0;
    for (const [id, day] of Object.entries(want)) {
      const mine = got[ids.get(id)] ?? Infinity;
      need(day === mine || Math.abs(day - mine) < 1e-6, `${name} の ${id}: 実装 ${mine.toFixed(3)}日・試算 ${day.toFixed(3)}日`);
      if (Number.isFinite(day)) hit += 1;
    }
    need(hit >= 15, `${name} で開いた計画が ${hit} だけ（見張りが壊れている）`);
  }
  return true;
});

add("CO-7 同時処理枠は K-43 の初めの数（2）から最大の段（6）まで、K-60 の同時処理枠の計画（段と条件の量が K-43 と同じ）で増え、BAL-20（枠2 → 枠6 で最後の1本までが縮む割合）が実装の枠の数で同じ値になる", (env) => {
  const K = env.K;
  const lanes = env.co.FACILITY_KINDS4.includes("editSlot") ?
    env.cat.projects4().filter((p) => p.kind === "editSlot") : [];
  need(same(lanes.map((p) => p.tier), K["K-43"].tiers), `同時処理枠の段が ${lanes.map((p) => p.tier)}`);
  need(same(lanes.map((p) => p.base), K["K-43"].need), `同時処理枠の条件の量が ${lanes.map((p) => p.base)}`);
  const none = env.studio.editLanesOf({});
  const all = env.studio.editLanesOf(Object.fromEntries(lanes.map((p) => [p.id, T0])));
  need(none === K["K-43"].initial && all === Math.max(...K["K-43"].tiers), `枠が ${none} → ${all}`);
  const c = sim();
  const q = Math.max(...c.run("P3").flatMap((r) => r.sessions.map((m) => m.queueAtClose)), 1);
  const a = 1 - Math.ceil(q / all) / Math.ceil(q / none);
  const v20 = SIM.CHECKS.find((x) => x.id === "BAL-20").measure(c).value.split("・")[0];
  need(`${(a * 100).toFixed(1)}%` === v20, `BAL-20: 試算 ${v20}・実装 ${(a * 100).toFixed(1)}%`);
  return true;
});

add("CO-8 名所の予定地は、旅で実際に見た建物（見た配信つき）だけを、見た日の順に、同時に K-85 の軒数まで置く。建っただけでは誰の図鑑にも載らず、撮れる対象が増える（V-F01-1・V-F01-3）", (env) => {
  const order = env.rules.plotOrder().map((p) => p.id);
  need(env.rules.PLOTS.every((p) => /^[\w-]{11}$/.test(p.seen?.videoId ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(p.seen?.date ?? "")),
    "見た配信の無い予定地がある");
  let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0);
  const placed = [];
  let t = T0;
  /* 1時間ごとに足す量は、1段の量（K-85）より小さく、1回のまとめで2軒開かない幅 */
  for (let i = 1; i <= 300 && placed.length < order.length; i++) {
    const building = order.filter((id) => b.works[id]);
    need(building.length === Math.min(env.K["K-85"].parallel, order.filter((id) => b.open[id] === undefined).length),
      `建設中の名所が ${building.length} 軒`);
    for (const id of building) if (!placed.includes(id)) placed.push(id);
    b = env.co.step4(b, sumOf({cook: i * 50, gather: 1}), (t += H));
  }
  const all = Object.keys(b.works);
  need(all.every((id) => order.includes(id)), "絵の無い予定地・表に無い建物を置いた");
  need(same(placed, order.slice(0, placed.length)) && placed.length >= 8, `置いた順が見た日の順と違う: ${placed.slice(0, 5)}`);
  const w = worldOf(env, b);
  need(w.built.length >= 8 && env.ph.builtOf(w).length === w.built.length, "建った名所が撮れる対象にならない");
  const s = env.en.me4(life(env), ctx(env, {world: w}), env.reg).s;
  need(!Object.keys(s.dex).some((k) => k.startsWith("l:")), "建っただけで図鑑に載った");
  return true;
});

/** 運営が配信の中身から足した名所（V-A06-2 の見本。正本の表の末尾に足したのと同じ形） */
const FRESH = "selftest-fresh-hall";
const freshPatches = {
  "game/rules.gen": [
    ["exports.PLOTS_DRAWN = [\n", `exports.PLOTS_DRAWN = [\n    "${FRESH}",\n`],
    ["exports.PLOTS = [\n", `exports.PLOTS = [\n    { id: "${FRESH}", name: "見本の建物", country: "serbia", seen: { videoId: "AAAAAAAAAAA", date: "2099-01-05", t: 60 }, article: "/travel", memory: "見本", stars: 1, needs: [], likes: { food: ["onion"], city: ["sofia"], dish: ["ajillo"], eat: ["byrek"] } },\n`],
  ],
};

add("CO-9 配信の中身から運営が名所を足すと、遊びに出る（予定地の順の末尾に入り、共同クエストで建ち、撮れる対象になる）。共同クエストの側に手を入れる必要が無い（V-A06-2）", (env) => {
  const e2 = envOf({...env.patches, ...Object.fromEntries(Object.entries(freshPatches).map(([k, v]) => [k, [...(env.patches[k] ?? []), ...v]]))});
  const order = e2.rules.plotOrder().map((p) => p.id);
  need(order.at(-1) === FRESH, "足した名所が予定地の順に入らない");
  need(e2.cat.landmark4(FRESH), "足した名所が計画にならない");
  let b = e2.co.step4(e2.co.bookOf4(null), sumOf({gather: 1}), T0);
  for (let i = 1; i <= order.length + 5 && b.open[FRESH] === undefined; i++) {
    b = e2.co.step4(b, sumOf({cook: 1e6 * i, gather: 1}), T0 + i * H);
  }
  need(b.open[FRESH] !== undefined, "足した名所が共同クエストで建たない");
  const w = e2.sv.worldOf4(ISL, b.open, b);
  need(e2.ph.builtOf(w).some((m) => m.plot.id === FRESH), "足した名所が撮れる対象にならない");
  return true;
});

add("CO-10 ペットの施設は共同クエストで開かない。園芸の区画（畑の区画）で開いていたものは、K-67 で旅枠（溢れたらコンロ）に振り替え、同時処理枠には回さない。作物の数えは使わない（V-C09-6・V-F02-5・K-67・T-13）", (env) => {
  const kinds = new Set(env.cat.projects4().map((p) => p.kind));
  need(same([...kinds].sort(), ["editSlot", "landmark", "stove", "tripSlot"]), `計画の種類が ${[...kinds]}`);
  need(!env.cat.projects4().some((p) => /pet|hen|field|farm/.test(p.id)), "ペットか園芸の計画がある");
  need(!KINDS.includes("crop") && !Object.keys(env.K["K-60"].weights).some((k) => /crop|farm|field/.test(k)), "作物の数えがある");
  const fields = env.rules.FIELDS.map((f) => f.id);
  const old = Object.fromEntries(fields.map((id, i) => [id, T0 + i]));
  const {open, legacy} = env.mg.openOf4(old);
  const ids = Object.keys(open);
  need(ids.length && ids.every((id) => /^(trip|stove)-\d+$/.test(id)), `振り替え先が ${ids}`);
  need(!ids.some((id) => id.startsWith("lane-")), "同時処理枠に回した");
  const r = env.K["K-67"];
  const initial = fields.filter((id) => env.cat.INITIAL_OLD.has(id));
  need(!r.skipInitial || initial.every((id) => legacy[id] !== undefined), "はじめから在る区画を振り替えた");
  need(ids.some((id) => id.startsWith(`${({tripSlot: "trip", stove: "stove"})[r.to]}-`)), "K-67 の振り替え先に入らない");
  return true;
});

add("CO-11 投げ銭のアラートに写す札は、着せ替え（`wear.set`）の品と連れているペット。写すのは本番の行き先で、キャラクターを持つ人の書類だけ（`wearing.item`・`wearing.pet`。いまのアラートが読む `wearing.dish` は書かない）。切り替えの前の試しと、キャラクターを持たない人は、キャラクターの書類に1つも書かない。同じなら書き直さない（V-A06-1・V-A02-4・VM-38・R55）", async (env) => {
  const s0 = life(env);
  const dish = `d:${env.ck.starterRecipe().id}`;
  s0.dex = {...s0.dex, [dish]: T0};
  const pet = env.cat.PETS4[0];
  s0.pets = [pet];
  const card = env.al.alertCard4(act(env, s0, {type: "wear.set", item: dish, pet: env.cat.PETS4[1] ?? pet}).s);
  need(!(env.cat.PETS4[1] && card.pet === env.cat.PETS4[1]), "迎えていないペットを札に写した");
  const held = {slug: "x", x: 0.5, y: 0.5, s: 0.3, at: "2026-12-01T00:00:00.000Z", by: "u"};
  const worn = act(env, s0, {type: "wear.set", item: dish, pet}).s;
  const setup = (f, route = "live") => {
    if (route === "live") f.docs.set("gameConfig/switch", {v: {mode: "v4"}, ver: 0});
    /* 試しのときは、本番の書類が着せ替えを持っていても写さない（写すと札が変わる形で置く） */
    f.docs.set(`gamePlayers/${ISL}_${ME}`, {v: clone(route === "live" ? s0 : worn), ver: 0});
    f.docs.set(`gameTrial/${ISL}_${ME}`, {v: clone(s0), ver: 0});
    f.docs.set(CHAR, {v: {channelId: "UCx", wearing: {dish: held, outfit: "o1"}}, ver: 0});
  };
  const wear = {type: "wear.set", item: dish, pet};
  /* 本番の行き先・キャラクターを持つ人 */
  const f = makeDb();
  setup(f);
  const r1 = await env.sv.serve4(f.db, job(env, {uid: ME, route: "live", body: wear, card: CHAR}), env.reg);
  need(r1.ok, `付けられない（${r1.why}）`);
  const c1 = f.docs.get(CHAR).v;
  need(c1.wearing.item?.key === dish && c1.wearing.item.hold?.kind === "dish" && c1.wearing.pet === pet,
    `札に写らない: ${JSON.stringify(c1.wearing)}`);
  need(same(c1.wearing.dish, held) && c1.wearing.outfit === "o1", "いまのアラートの欄を書き換えた");
  const n1 = f.stats.writes.filter((p) => p === CHAR).length;
  await env.sv.serve4(f.db, job(env, {uid: ME, route: "live", body: wear, card: CHAR, now: T0 + MIN}), env.reg);
  need(f.stats.writes.filter((p) => p === CHAR).length === n1, "同じ札を書き直した");
  /* 外すと、札も外れる */
  await env.sv.serve4(f.db, job(env, {uid: ME, route: "live", body: {type: "wear.set", item: null, pet: null},
    card: CHAR, now: T0 + 2 * MIN}), env.reg);
  const c2 = f.docs.get(CHAR).v;
  need(c2.wearing.item === null && c2.wearing.pet === null && same(c2.wearing.dish, held), "外した札が残った");
  /* キャラクターを持たない人・切り替えの前の試し */
  for (const [route, cardPath] of [["live", null], ["live", undefined], ["trial", CHAR]]) {
    const g = makeDb();
    setup(g, route);
    const r = await env.sv.serve4(g.db, job(env, {uid: ME, route, body: wear, card: cardPath}), env.reg);
    need(r.ok, `${route}: 付けられない（${r.why}）`);
    need(!g.stats.writes.some((p) => p.startsWith("islandCharacter/")), `${route}・${cardPath}: キャラクターの書類を書いた`);
  }
  return true;
});

add("CO-12 島の発展の板は人を指す字（uid・チャンネル）を返さない。視聴者さん同士の会話・訪問・贈りものの操作は無く、共同クエストの部品は操作を持たない（届ける操作も無い）（V-G07-1・V-F01-2）", async (env) => {
  const pl = place(env);
  need((await pl.post("Bearer a", {type: "gather", point: env.gather.pointId("pick", 0)})).ok, "a が採れない");
  need((await pl.post("Bearer t", {type: "gather", point: env.gather.pointId("pick", 0)})).ok, "t が採れない");
  pl.clock.t = T0 + 2 * MIN;
  const me = await pl.me("Bearer t");
  const text = JSON.stringify(me.me.coop);
  for (const x of [UID.a, UID.t, ...Object.values(CHANNELS)]) need(!text.includes(x), "板に人を指す字が出た");
  need(me.me.coop.counts.gather === 2, "2人の数えが板に出ない");
  const part = env.parts.PARTS.find((p) => p.name === "coop");
  need(part && part.ops.length === 0, "共同クエストの部品が操作を持つ");
  const bad = Object.keys(env.reg.ops).filter((t) => /visit|message|chat|friend|gift|mail|send|deliver|donate/i.test(t));
  need(!bad.length, `交流か納品の操作がある: ${bad}`);
  return true;
});

add("CO-13 長く遊ばなくても失うものが無い（進んでいた計画の進みと開いたものは、何か月たっても減らない。共同クエストに期限は無い）（V-G07-2）", (env) => {
  let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0);
  b = env.co.step4(b, sumOf({cook: 300, trip: 60, gather: 1}), T0 + DAY);
  const v0 = env.co.coopView4(b, {landmarks: 0, tripSlots: 1, stoves: 3, lanes: 2});
  const base = clone(b.base);
  const open = clone(b.open);
  const works = clone(b.works);
  for (const days of [40, 120, 400]) {
    b = env.co.step4(b, sumOf({cook: 300, trip: 60, gather: 1}, 0), T0 + days * DAY);
    need(same(b.base, base) && same(b.open, open) && same(b.works, works), `${days}日あとに進みか開いたものが変わった`);
    const v = env.co.coopView4(b, {landmarks: 0, tripSlots: 1, stoves: 3, lanes: 2});
    need(same(v.rows.map((r) => r.ratio), v0.rows.map((r) => r.ratio)), `${days}日あとに進みが減った`);
  }
  need(!/endsAt|deadline|until|expire/i.test(JSON.stringify(env.co.coopView4(b, {landmarks: 0, tripSlots: 1, stoves: 3, lanes: 2}))),
    "板に期限がある");
  return true;
});

add("CO-14 季節の催しは無い（同じ遊びの量なら、6月でも12月でも同じだけ開く）（V-G03-1）", (env) => {
  const run = (t0) => {
    let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), t0);
    for (let d = 1; d <= 20; d++) b = env.co.step4(b, sumOf({cook: 90 * d, trip: 20 * d, dine: 10 * d, gather: 30 * d}, 5), t0 + d * DAY);
    return {open: Object.fromEntries(Object.entries(b.open).map(([k, v]) => [k, v - t0])), base: b.base, people: b.people};
  };
  const june = run(Date.UTC(2027, 5, 10, 3));
  const dec = run(Date.UTC(2026, 11, 10, 3));
  need(Object.keys(dec.open).length >= 3, "見本で何も開かない（見張りが壊れている）");
  need(same(june, dec), "季節で開き方が変わる");
  return true;
});

add("CO-15 島の発展の板（画面に返す `coop`）は、名所・旅枠・コンロ・同時処理枠の、いまの数・次の数・次までの進み。コンロは K-70 の台数、同時処理枠は K-43 の枠の数で数える", async (env) => {
  const K = env.K;
  const pl = place(env);
  const me = await pl.me("Bearer t");
  const rows = Object.fromEntries(me.me.coop.rows.map((r) => [r.kind, r]));
  need(same(Object.keys(rows).sort(), ["editSlot", "landmark", "stove", "tripSlot"]), `板の行が ${Object.keys(rows)}`);
  need(rows.stove.now === K["K-70"].byTier[0] && rows.stove.next === K["K-70"].byTier[1], `コンロの行が ${JSON.stringify(rows.stove)}`);
  need(rows.editSlot.now === K["K-43"].initial && rows.editSlot.next === K["K-43"].tiers[0], `同時処理枠の行が ${JSON.stringify(rows.editSlot)}`);
  need(rows.tripSlot.now === 1 && rows.tripSlot.next === 2, `旅枠の行が ${JSON.stringify(rows.tripSlot)}`);
  need(me.me.coop.rows.every((r) => r.ratio >= 0 && r.ratio <= 1), "進みが 0〜1 の外");
  let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0);
  /* コンロの最初の段（K-60 の1人あたりの量・1人の島）にちょうど届く数。超えた分は次の段へ持ち越すので、ちょうどにする */
  b = env.co.step4(b, sumOf({cook: Math.ceil(K["K-60"].projects.find((p) => p.kind === "stove").base), gather: 1}), T0 + MIN);
  const v = worldOf(env, b).coop;
  const stove = v.rows.find((r) => r.kind === "stove");
  need(stove.now === K["K-70"].byTier[1] && stove.next === K["K-70"].byTier[2] && stove.ratio === 0,
    `コンロの段を越えたあとの行が ${JSON.stringify(stove)}`);
  return true;
});

add("CO-16 島の発展の板の4種（旅枠・コンロ・同時処理枠・名所）は、どの段でも「次の数」が、その段を開いたあとの「いまの数」と同じで、「いまの数」は上限を超えない。旅の受け取りの数えで、旅枠の行の進みが同じ数だけ増える（2026-12-21 の指摘: 板の数がずれる・旅の帯が 0 のまま）", (env) => {
  let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0);
  let counts = {gather: 1};
  let t = T0;
  /* 旅を5回受け取ると、旅枠の行の進みが5つ増える */
  const trip0 = worldOf(env, b).coop.rows.find((r) => r.kind === "tripSlot");
  counts = {...counts, trip: 5};
  b = env.co.step4(b, sumOf(counts), (t += MIN));
  const trip1 = worldOf(env, b).coop.rows.find((r) => r.kind === "tripSlot");
  need(trip1.have - trip0.have === 5 && trip1.need > 5, `旅を5回受け取って、旅枠の進みが ${trip0.have} → ${trip1.have}`);
  const by = {tripSlot: "trip", stove: "cook", editSlot: "edit", landmark: "dine"};
  for (const kind of ["tripSlot", "stove", "editSlot", "landmark"]) {
    for (let guard = 0; guard < 12; guard++) {
      const row = worldOf(env, b).coop.rows.find((r) => r.kind === kind);
      need(row.now <= row.max, `${kind} のいまの数 ${row.now} が上限 ${row.max} を超えた`);
      if (row.next === null) break;
      need(row.next > row.now, `${kind} の次の数 ${row.next} が、いまの数 ${row.now} より大きくない`);
      /* その行の計画にちょうど届くだけ遊ぶ（超えた分は次へ持ち越すので、足りない分だけ足す） */
      const k = by[kind];
      /* 名所の行だけ、量が点（遊び1回の点 K-85） */
      const unit = kind === "landmark" ? env.K["K-85"].unit[k] : 1;
      counts = {...counts, [k]: (counts[k] ?? 0) + Math.ceil((row.need - row.have) / unit)};
      b = env.co.step4(b, sumOf(counts), (t += MIN));
      const after = worldOf(env, b).coop.rows.find((r) => r.kind === kind);
      need(after.now === row.next, `${kind} の板が「次は ${row.next}」と言ったのに、開いたら ${after.now}`);
    }
  }
  return true;
});

add("CO-17 いまの版の誰でも読む島の開き（`GET /game/island` の `islandNow`）は、Ver.4 の形の島の書類を書かない（書けば Ver.4 の印と数えが消え、Ver.4 のまとめが島を進めなくなる。2026-12-21 に本番で起きた）。いまの版の形の書類は、これまでどおりまとめる", async (env) => {
  const f = makeDb();
  const st = load("game/store", {holder: {db: f.db}, patches: only(env.patches, closure("game/store"))});
  const path = `gameIsland/${env.rules.GAME_ISLAND}`;
  const v4 = {v: 4, island: env.rules.GAME_ISLAND, counts: {...zero(), cook: 40, trip: 7}, cooks: {}, open: {"stove-2": T0},
    works: {}, seen: {cook: 40, trip: 7}, base: {"trip-2": {trip: 2}}, people: {"trip-2": 3}, first: T0, rolledAt: T0};
  f.docs.set(path, {v: clone(v4), ver: 1});
  await st.islandNow(T0 + 5 * MIN);
  await st.islandNow(T0 + 10 * MIN);
  need(same(f.docs.get(path)?.v, v4), `Ver.4 の形の島の書類を書き換えた: ${JSON.stringify(f.docs.get(path)?.v)}`);
  const old = {island: env.rules.GAME_ISLAND, cooks: {}, errands: {}, harvests: {}, open: {}, base: {}, people: {}, first: null, rolledAt: T0};
  f.docs.set(path, {v: clone(old), ver: 2});
  await st.islandNow(T0 + 20 * MIN);
  need(f.docs.get(path)?.v?.rolledAt === T0 + 20 * MIN, "いまの版の形の島の書類を、まとめなくなった");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const join2 = (...ps) => {
  const out = {};
  for (const p of ps) for (const [k, v] of Object.entries(p)) out[k] = [...(out[k] ?? []), ...v];
  return out;
};
const breaks = {
  "co-ev": {why: "外食を数えの種類から外す",
    patches: B("game/v4/did", "    dine: \"dine\",\n", "    dine: null,\n"),
    red: ["CO-1"]},
  "co-fail": {why: "断った操作でも数え札に足す",
    patches: join2(
      B("game/v4/engine", "if (!r.ok)\n        return headOnly(false, { why: r.why,",
        "if (!r.ok)\n        return headOnly(false, { tally: (0, coop_1.tallyOf4)([{ kind: \"gather\", on: \"m:flour\" }]), why: r.why,"),
      B("game/v4/serve", "const shard = out.ok && out.tally ?", "const shard = out.tally ?")),
    red: ["CO-2"]},
  "co-path": {why: "試しの島の書類を、本番の島の書類の道に書く",
    patches: B("game/v4/serve", "`${shape_1.NAMES.trial}/${shape_1.NAMES.trialIsland}/${shape_1.NAMES.islands}/${island}` :",
      "`${shape_1.NAMES.islands}/${island}` :"),
    red: ["CO-3", "CO-4"]},
  "co-race": {why: "数え札を取引の外で読む（同時に書くと抜ける）",
    patches: B("game/v4/serve", "const d = await tx.get(ref);\n    const had = d.exists",
      "const d = await ref.get();\n    const had = d.exists"),
    red: ["CO-4"]},
  "co-close": {why: "まとめのたびに、開いたものを読み直さない",
    patches: B("game/v4/coop", "const open = Object.assign({}, prev.open);", "const open = {};"),
    red: ["CO-5", "CO-13"]},
  /* 2026-12-20 に K-59 を 1.0 にしたので（決定の記録 0102）、読まない形は前の平方根（0.5）に置く */
  "co-alpha": {why: "人数の係数 K-59 を読まず、人数の平方根で数える",
    patches: B("game/v4/catalog", "Math.pow(n, k_gen_1.K[\"K-59\"].alpha)", "Math.pow(n, 0.5)"),
    red: ["CO-6"]},
  "co-carry": {why: "届いた量を超えた分を、次の計画に持ち越さない",
    patches: B("game/v4/coop", "if (carry > 0) {", "if (carry > 0 && false) {"),
    red: ["CO-6"]},
  "co-lane": {why: "同時処理枠の計画の id を、編集所が読む `lane-` と違う名前にする",
    patches: B("game/v4/catalog", "editSlot: \"lane\",", "editSlot: \"edit\","),
    red: ["CO-5", "CO-6", "CO-7", "CO-16"]},
  "co-plot": {why: "名所の予定地を、見た日の逆の順に置く",
    patches: B("game/v4/coop", "const order = plotsOf(island);", "const order = [...plotsOf(island)].reverse();"),
    red: ["CO-6", "CO-8"]},
  "co-fresh": {why: "名所の予定地の表を、読み込んだ時点の写しで持ち続ける（足した名所が出ない）",
    patches: B("game/v4/coop", "const order = plotsOf(island);",
      "const order = (globalThis.__coopPlots || (globalThis.__coopPlots = plotsOf(island)));"),
    red: ["CO-9"]},
  "co-field": {why: "園芸の区画の振り替え先を、同時処理枠にする",
    patches: B("game/v4/migrate", "return (_a = nextTier(r.to, open)) !== null && _a !== void 0 ? _a : nextTier(r.overflow, open);",
      "return nextTier(\"editSlot\", open);"),
    red: ["CO-10"]},
  "co-card-trial": {why: "切り替えの前の試しでも、キャラクターの書類に写す",
    patches: B("game/v4/serve", "if (job.route !== \"live\")\n        return { ok: false, why: \"trial\" };", ""),
    red: ["CO-11"]},
  "co-card-dish": {why: "いまのアラートが読む `wearing.dish` を、Ver.4 の札で消す",
    patches: B("game/v4/alert4", "return { \"wearing.item\": item, \"wearing.pet\": card.pet, updatedAt: at };",
      "return { \"wearing.item\": item, \"wearing.pet\": card.pet, \"wearing.dish\": null, updatedAt: at };"),
    red: ["CO-11"]},
  "co-uid": {why: "島の発展の板に、本人の uid を付ける",
    patches: B("game/v4/parts/coop", "{ card: (0, alert4_1.alertCard4)(s) }", "{ card: (0, alert4_1.alertCard4)(s), uid: s.uid }"),
    red: ["CO-12"]},
  "co-decay": {why: "30日たった計画の進みを捨てる",
    patches: B("game/v4/coop", "base[id] = Object.assign({}, b);",
      "{ if (now - (prev.first === null ? now : prev.first) < 2592000000) base[id] = Object.assign({}, b); }"),
    red: ["CO-13", "CO-6"]},
  "co-season": {why: "6月だけ条件の量を2倍にする",
    patches: B("game/v4/coop", "const need = (0, catalog_1.goal4)(p, (_b = people[p.id]) !== null && _b !== void 0 ? _b : who);",
      "const need = (0, catalog_1.goal4)(p, (_b = people[p.id]) !== null && _b !== void 0 ? _b : who) * (new Date(now).getUTCMonth() === 5 ? 2 : 1);"),
    red: ["CO-14"]},
  "co-old-roll": {why: "いまの版の島の開きが、Ver.4 の形の島の書類も丸ごと書き換える",
    patches: B("game/store", "return d.v === 4;", "return false;"),
    red: ["CO-17"]},
  "co-trip-view": {why: "板の旅枠の次の数を、いまの数の2つ先にする",
    patches: B("game/v4/coop", "facility(\"tripSlot\", now.tripSlots, (p) => p.tier);",
      "facility(\"tripSlot\", now.tripSlots, (p) => p.tier + 1);"),
    red: ["CO-15", "CO-16"]},
  "co-view": {why: "板のコンロの次の台数を、1段ずらして読む",
    patches: B("game/v4/coop", "(p) => byTier[Math.min(p.tier - 1, byTier.length - 1)]",
      "(p) => byTier[Math.min(p.tier, byTier.length - 1)]"),
    red: ["CO-15", "CO-16"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`CO-1` など）で書き、ここで確かめの名前に直す */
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
  title: "島のくらし Ver.4 の共同クエストと島の発展・配信との連動（段13）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
